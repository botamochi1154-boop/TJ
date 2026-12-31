import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { STORAGE_PREFIX } from "./config";
import type { Budget, Closing, DeletionLog, Expense, House, Member, Profile, Recurring, RecurringSkip, ReopenLog, ResetEvent, Transfer } from "./types";
import { todayJST } from "./dates";
import { shiftMonth, monthKey } from "./budget";
import { avatarLabels } from "./utils";

import { plain, t } from "@/lib/i18n";
export interface HouseData {
  house: House;
  /** 自分が入っているグループ（切り替え用） */
  houses: House[];
  recurrings: Recurring[];
  skips: RecurringSkip[];
  members: Member[];
  people: Record<string, Profile>;
  expenses: Expense[];
  budgets: Budget[];
  closings: Closing[];
  transfers: Transfer[];
  /** 削除の記録（新しい順・最大100件） */
  deletions: DeletionLog[];
  /** 自分の復旧コードを作った日時（無ければ null） */
  recoveryAt: string | null;
  /** 自分あての再設定コードが出された記録（30日分） */
  resetEvents: ResetEvent[];
  /** 締めを取り消した記録（新しい順） */
  reopens: ReopenLog[];
}

type Status = "loading" | "signed-out" | "no-house" | "ready";

interface Store {
  status: Status;
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  data: HouseData | null;
  offline: boolean;
  recovery: boolean;
  clearRecovery: () => void;
  refresh: () => Promise<void>;
  /** 表示するグループを切り替える */
  switchHouse: (id: string) => void;
  /** RPC を呼び、成功したら最新を読み直す */
  call: <T = unknown>(fn: string, args: Record<string, unknown>) => Promise<T>;
}

const Ctx = createContext<Store | null>(null);
const cacheKey = (uid: string) => `${STORAGE_PREFIX}cache-v2-${uid}`;
const currentKey = (uid: string) => `${STORAGE_PREFIX}current-house-${uid}`;
function readCurrent(uid: string): string | null {
  try {
    return localStorage.getItem(currentKey(uid));
  } catch {
    return null;
  }
}
function writeCurrent(uid: string, id: string) {
  try {
    localStorage.setItem(currentKey(uid), id);
  } catch {
    /* 保存できなくても続ける */
  }
}

function readCache(uid: string): { profile: Profile; data: HouseData | null } | null {
  try {
    const raw = localStorage.getItem(cacheKey(uid));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeCache(uid: string, v: { profile: Profile; data: HouseData | null }) {
  try {
    localStorage.setItem(cacheKey(uid), JSON.stringify(v));
  } catch {
    /* 容量不足などは無視（表示には影響しない） */
  }
}

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw error;
  return data as T;
}

async function loadAll(uid: string): Promise<{ profile: Profile; data: HouseData | null }> {
  const profile = await must<Profile>(supabase.from("profiles").select("id, display_name, avatar_color").eq("id", uid).single());
  const mine = await must<Member[]>(supabase.from("house_members").select("*").eq("user_id", uid).order("joined_at"));
  if (!mine.length) return { profile, data: null };
  const wanted = readCurrent(uid);
  const hid = mine.some((m) => m.house_id === wanted) ? wanted! : mine[0].house_id;
  // 支払日を過ぎた固定費を先に記録しておく（何度呼んでも二重にはならない）
  await supabase.rpc("run_recurring", { p_house: hid });
  // 画面に使うのは「未精算すべて」と「直近13か月」。それより前の精算済みは精算回の画面で読む
  const since = shiftMonth(monthKey(todayJST()), -12);
  const [houses, members, people, expenses, budgets, closings, transfers, recurrings, skips, deletions, recoveryAt, resetEvents, reopens] = await Promise.all([
    must<House[]>(
      supabase
        .from("houses")
        .select("id, name, invite_code, created_by, currency, currency_changed_at")
        .in(
          "id",
          mine.map((m) => m.house_id),
        ),
    ),
    must<Member[]>(supabase.from("house_members").select("*").eq("house_id", hid).order("joined_at").order("user_id")),
    must<Profile[]>(supabase.from("profiles").select("id, display_name, avatar_color")),
    must<Expense[]>(
      supabase
        .from("expenses")
        .select("*, expense_shares(*)")
        .eq("house_id", hid)
        .or(`closing_id.is.null,spent_on.gte.${since}`)
        .order("spent_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(2000),
    ),
    must<Budget[]>(supabase.from("budgets").select("house_id, month, scope, amount, currency").eq("house_id", hid)),
    must<Closing[]>(supabase.from("closings").select("*").eq("house_id", hid).order("seq", { ascending: false })),
    must<Transfer[]>(supabase.from("closing_transfers").select("*").eq("house_id", hid)),
    must<Recurring[]>(supabase.from("recurring_expenses").select("*").eq("house_id", hid).order("created_at")),
    must<RecurringSkip[]>(supabase.from("recurring_skips").select("recurring_id, month")),
    must<DeletionLog[]>(supabase.from("deletion_logs").select("*").eq("house_id", hid).order("deleted_at", { ascending: false }).limit(100)),
    must<string | null>(supabase.rpc("recovery_code_created_at")),
    // 見られなくても画面は出す（古いデータベースでも動くように）
    supabase.rpc("my_reset_events").then((r) => (r.error ? [] : ((r.data ?? []) as ResetEvent[]))),
    supabase
      .from("reopen_logs")
      .select("*")
      .eq("house_id", hid)
      .order("reopened_at", { ascending: false })
      .limit(50)
      .then((r) => (r.error ? [] : ((r.data ?? []) as ReopenLog[]))),
  ]);
  const order = new Map(mine.map((m, i) => [m.house_id, i]));
  houses.sort((x, y) => (order.get(x.id) ?? 0) - (order.get(y.id) ?? 0));
  const house = houses.find((h) => h.id === hid)!;
  // 同じグループで頭文字が重なる人は2文字にする
  const inHouse = new Set(members.map((m) => m.user_id));
  const labels = avatarLabels(people.filter((p) => inHouse.has(p.id)));
  for (const p of people) p.avatar_label = labels[p.id];
  profile.avatar_label = labels[profile.id];
  return {
    profile,
    data: {
      house,
      houses,
      members,
      people: Object.fromEntries(people.map((p) => [p.id, p])),
      expenses,
      budgets,
      closings,
      transfers,
      recurrings,
      skips: skips.filter((k) => recurrings.some((r) => r.id === k.recurring_id)),
      deletions,
      recoveryAt,
      resetEvents,
      reopens,
    },
  };
}

/** 画面用の見えない区切り（文節の折り返し）を、送る値から取り除く */
function stripZwsp(v: unknown): unknown {
  if (typeof v === "string") return plain(v);
  if (Array.isArray(v)) return v.map(stripZwsp);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stripZwsp(x)]));
  return v;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loaded, setLoaded] = useState<{ uid: string; profile: Profile; data: HouseData | null } | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [recovery, setRecovery] = useState(false);
  const uid = session?.user.id ?? null;
  const uidRef = useRef(uid);
  uidRef.current = uid;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setLoaded(null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const id = uidRef.current;
    if (!id) return;
    try {
      const v = await loadAll(id);
      if (uidRef.current !== id) return;
      setLoaded({ uid: id, ...v });
      setOffline(false);
      writeCache(id, v);
    } catch (e) {
      const cached = readCache(id);
      if (cached) setLoaded((cur) => (cur && cur.uid === id ? cur : { uid: id, ...cached }));
      if (!navigator.onLine || /fetch|network|load failed/i.test(String((e as Error)?.message ?? e))) setOffline(true);
      else throw e;
    }
  }, []);

  // ログインしたら読み込み。保存済みがあれば先に表示する
  useEffect(() => {
    if (!uid) return;
    const cached = readCache(uid);
    if (cached) setLoaded({ uid, ...cached });
    refresh().catch(() => {});
  }, [uid, refresh]);

  // 他の人の入力をすぐ反映（同じグループの行だけ）
  const hid = loaded?.data?.house.id;
  useEffect(() => {
    if (!hid) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kick = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refresh().catch(() => {}), 300);
    };
    const ch = supabase.channel(`house-${hid}`);
    for (const table of ["expenses", "budgets", "closings", "closing_transfers", "house_members", "recurring_expenses", "deletion_logs", "reopen_logs"]) {
      ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `house_id=eq.${hid}` }, kick);
    }
    ch.on("postgres_changes", { event: "*", schema: "public", table: "houses", filter: `id=eq.${hid}` }, kick);
    ch.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [hid, refresh]);

  // 電波の回復・アプリに戻ってきたときに読み直す
  useEffect(() => {
    const on = () => refresh().catch(() => {});
    const off = () => setOffline(true);
    const vis = () => document.visibilityState === "visible" && on();
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [refresh]);

  const call = useCallback(
    async <T,>(fn: string, args: Record<string, unknown>): Promise<T> => {
      // 画面の文に入れている見えない区切り（文節の折り返し用）を、データベースには入れない
      const { data, error } = await supabase.rpc(fn, stripZwsp(args) as Record<string, unknown>);
      if (error) throw error;
      if ((fn === "create_house" || fn === "join_house") && typeof data === "string" && uidRef.current) writeCurrent(uidRef.current, data);
      await refresh().catch(() => {});
      return data as T;
    },
    [refresh],
  );

  const switchHouse = useCallback(
    (id: string) => {
      const u = uidRef.current;
      if (!u) return;
      writeCurrent(u, id);
      refresh().catch(() => {});
    },
    [refresh],
  );

  const current = loaded && loaded.uid === uid ? loaded : null;
  const status: Status = !authReady ? "loading" : !session ? "signed-out" : !current ? "loading" : current.data ? "ready" : "no-house";

  const value = useMemo<Store>(
    () => ({
      status,
      session,
      userId: uid,
      profile: current?.profile ?? null,
      data: current?.data ?? null,
      offline,
      recovery,
      clearRecovery: () => setRecovery(false),
      refresh,
      switchHouse,
      call,
    }),
    [status, session, uid, current, offline, recovery, refresh, switchHouse, call],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error(t("StoreProvider がありません"));
  return s;
}

/** グループのデータが必ずある画面用 */
export function useHouse() {
  const s = useStore();
  if (!s.data || !s.userId) throw new Error(t("グループのデータがありません"));
  const { data } = s;
  const person = (id: string): Profile => data.people[id] ?? { id, display_name: t("退去した人"), avatar_color: "#9aa5a0" };
  const me = s.userId;
  /** 画面での呼び方：自分は「自分」、ほかの人は表示名（同じ人が「自分」と「智也」で混ざらないように、記録まわりは全部これを使う） */
  const nameOf = (id: string | null | undefined): string => (!id ? t("退去した人") : id === me ? t("自分") : person(id).display_name);
  return { ...s, data, me, person, nameOf };
}
