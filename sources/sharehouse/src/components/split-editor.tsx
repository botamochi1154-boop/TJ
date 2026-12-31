import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { Money, PersonAvatar, Segmented, YenInput } from "@/components/bits";
import { Card } from "@/components/ui/card";
import { SPLIT_METHODS } from "@/lib/constants";
import { formatMoney, moneyInputValue, parseMoney } from "@/lib/money";
import { computeShares, type SplitError, type SplitResult } from "@/lib/split";
import type { Category, Expense, Profile, SplitMethod } from "@/lib/types";
import { cn } from "@/lib/utils";

import { t } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
/** 割り方のエラー文（言語を切り替えても追従するよう、呼ぶたびに訳す） */
export function splitError(e: SplitError): string {
  return {
    INVALID_AMOUNT: t("金額を入力してください"),
    NO_PARTICIPANTS: t("対象者を1人以上選んでください"),
    DUPLICATE_PARTICIPANT: t("対象者が重なっています"),
    INVALID_SPLIT: t("割り方の入力を確認してください"),
    SPLIT_SUM_MISMATCH: t("金額指定の合計が支出額と合っていません"),
  }[e];
}

export interface SplitInit {
  paidBy: string;
  method: SplitMethod;
  users: string[];
  /** users と同じ並びの入力（金額指定＝円、比率＝重み） */
  inputs?: (number | null)[] | null;
}

/** 立て替えた人・対象者・割り方の状態。支出の入力と固定費の登録で共通 */
export function useSplit(memberIds: string[], init: SplitInit) {
  const toMap = (m: SplitMethod) =>
    init.method === m && init.inputs
      ? Object.fromEntries(init.users.map((u, i) => [u, m === "exact" ? moneyInputValue(init.inputs?.[i]) : String(init.inputs?.[i] ?? "")]))
      : {};
  const [paidBy, setPaidBy] = useState(init.paidBy);
  const [method, setMethod] = useState<SplitMethod>(init.method);
  const [targets, setTargets] = useState<Set<string>>(() => new Set(init.users.length ? init.users : memberIds));
  const [exact, setExact] = useState<Record<string, string>>(() => toMap("exact"));
  const [ratio, setRatio] = useState<Record<string, string>>(() => toMap("ratio"));
  const users = memberIds.filter((u) => targets.has(u));
  const inputs =
    method === "exact"
      ? users.map((u) => parseMoney(exact[u] ?? ""))
      : method === "ratio"
        ? users.map((u) => {
            const s = (ratio[u] ?? "").trim();
            return /^\d{1,6}$/.test(s) ? Number(s) : null;
          })
        : null;
  return { paidBy, setPaidBy, method, setMethod, targets, setTargets, exact, setExact, ratio, setRatio, users, inputs };
}
export type Split = ReturnType<typeof useSplit>;

/** 金額（未定なら仮の金額）での負担額の計算結果 */
export function useSplitResult(amount: number | null, split: Split): SplitResult | null {
  return useMemo(
    () => (amount ? computeShares(amount, split.method, split.users, split.inputs, split.paidBy) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [amount, split.method, split.users.join(), JSON.stringify(split.inputs), split.paidBy],
  );
}

export function SplitEditor({
  split,
  amount,
  result,
  memberIds,
  me,
  person,
  expenses,
  category,
  allowExact = true,
  previewNote,
}: {
  split: Split;
  amount: number | null;
  result: SplitResult | null;
  memberIds: string[];
  me: string;
  person: (id: string) => Profile;
  expenses: Expense[];
  category: Category;
  allowExact?: boolean;
  previewNote?: string;
}) {
  const { paidBy, setPaidBy, method, setMethod, targets, setTargets, exact, setExact, ratio, setRatio, users } = split;
  const shareOf = (u: string) => (result?.ok ? result.shares.find((s) => s.userId === u)?.share : undefined);
  const exactSum = method === "exact" ? users.reduce((s, u) => s + (parseMoney(exact[u] ?? "") ?? 0), 0) : 0;
  const many = memberIds.length > 4;

  function chooseMethod(m: SplitMethod) {
    setMethod(m);
    if (m === "ratio" && users.every((u) => !ratio[u])) {
      // 前回の比率（同じカテゴリ）を引き継ぐ。家賃の部屋割りなどを毎回入れなくて済むように
      const last = expenses.find((e) => e.kind !== "transfer" && e.split_method === "ratio" && e.category === category);
      setRatio(Object.fromEntries(memberIds.map((u) => [u, String(last?.expense_shares.find((s) => s.user_id === u)?.input ?? 1)])));
    }
    if (m === "exact" && amount && users.every((u) => !exact[u])) {
      const r = computeShares(amount, "equal", users, null, paidBy);
      if (r.ok) setExact(Object.fromEntries(r.shares.map((s) => [s.userId, moneyInputValue(s.share)])));
    }
  }
  const toggle = (u: string) =>
    setTargets((tr) => {
      const n = new Set(tr);
      if (n.has(u)) n.delete(u);
      else n.add(u);
      return n;
    });

  return (
    <>
      <Card className="p-5">
        <p className="mb-2 text-[13px] font-semibold text-ink-soft">{t("払った人")}</p>
        <div className={cn("grid gap-2", many ? "grid-cols-4" : "grid-cols-3")}>
          {memberIds.map((u) => {
            const p = person(u);
            const on = paidBy === u;
            return (
              <button
                key={u}
                type="button"
                onClick={() => setPaidBy(u)}
                aria-pressed={on}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-1.5 py-3 transition",
                  on ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/15" : "border-line bg-white",
                )}
              >
                <PersonAvatar p={p} size={many ? 30 : 36} />
                <span className={cn("max-w-full line-clamp-2 break-all text-center text-[12px] font-semibold leading-tight", on ? "text-brand-800" : "text-ink-soft")}>
                  {u === me ? t("自分") : p.display_name}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
      <Card className="p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-[13px] font-semibold text-ink-soft">
            {t("割り勘の対象")}{" "}
            <span className="font-normal text-muted">{tt("（{n}/{total}人）", { n: users.length, total: memberIds.length })}</span>
          </p>
          <div className="-mr-2 flex text-[12.5px] font-semibold text-brand-700">
            <button type="button" className="rounded-lg px-2 py-2" onClick={() => setTargets(new Set(memberIds))}>
              {t("全員")}
            </button>
            <button type="button" className="rounded-lg px-2 py-2" onClick={() => setTargets(new Set(memberIds.filter((u) => u !== paidBy)))}>
              {t("払った人以外")}
            </button>
          </div>
        </div>
        {/* 割り方は先に選ぶ（選ぶと下の行に入力欄が出る） */}
        <Segmented
          value={method}
          onChange={chooseMethod}
          options={(Object.keys(SPLIT_METHODS) as SplitMethod[])
            .filter((m) => allowExact || m !== "exact")
            .map((m) => ({ value: m, label: SPLIT_METHODS[m].label }))}
        />
        {previewNote || SPLIT_METHODS[method].hint ? (
          <p className="mb-3 mt-2 text-[12px] leading-[1.6] text-muted">{previewNote ?? SPLIT_METHODS[method].hint}</p>
        ) : (
          <div className="mb-3" />
        )}
        <div className="space-y-2">
          {memberIds.map((u) => {
            const p = person(u);
            const on = targets.has(u);
            const share = on ? shareOf(u) : undefined;
            return (
              <div
                key={u}
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2.5",
                  on ? "border-brand-200 bg-white" : "border-line bg-canvas/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(u)}
                  className={cn("-my-1.5 flex min-h-11 min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left", method !== "equal" && on && "min-w-[8.5rem]")}
                  aria-pressed={on}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md border-2",
                      on ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white",
                    )}
                  >
                    {on && <Check className="size-4" strokeWidth={3} />}
                  </span>
                  <PersonAvatar p={p} size={28} />
                  <span className={cn("break-words text-[14px] font-semibold leading-snug", on ? "text-ink" : "text-muted")}>{u === me ? t("自分") : p.display_name}</span>
                </button>
                {on && (
                  <div className="ml-auto flex shrink-0 items-center gap-3">
                    {method === "exact" && (
                      <div className="w-32">
                        <YenInput
                          value={exact[u] ?? ""}
                          onChange={(v) => setExact((x) => ({ ...x, [u]: v }))}
                          ariaLabel={t("{0}の金額", { 0: u === me ? t("自分") : p.display_name })}
                          noHint
                        />
                      </div>
                    )}
                    {method === "ratio" && (
                      <input
                        inputMode="numeric"
                        value={ratio[u] ?? ""}
                        onChange={(e) => setRatio((x) => ({ ...x, [u]: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
                        aria-label={t("{0}の比率", { 0: u === me ? t("自分") : p.display_name })}
                        className="h-11 w-16 rounded-xl border border-line bg-white text-center text-[15px] font-semibold num focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
                      />
                    )}
                    <Money value={share ?? 0} className={cn("min-w-[4.5rem] text-right text-[14px] font-bold", share === undefined && "text-muted")} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {users.length === 1 && (
          <p className="mt-2 text-[12px] text-muted">
            {t("{name}の個人支出（共有予算の対象外）", { name: users[0] === me ? t("自分") : person(users[0]).display_name })}
          </p>
        )}

        {method === "exact" && amount && (
          <p className={cn("mt-1 text-[12px] font-semibold num", exactSum === amount ? "text-plus" : "text-minus")}>
            {t("合計")} {formatMoney(exactSum)} / {formatMoney(amount)}
            {exactSum !== amount && t("（あと {0}）", { 0: formatMoney(amount - exactSum) })}
          </p>
        )}
        {result && !result.ok && <p className="mt-1 text-[12px] font-semibold text-minus">{splitError(result.error)}</p>}
      </Card>
    </>
  );
}
