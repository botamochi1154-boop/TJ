import { type FormEvent, useEffect, useState } from "react";
import { Bell, Check, Clock, Copy, DoorOpen, Eye, House, KeyRound, LogIn, LogOut, MessageCircle, Plus, RefreshCw, Share2, ShieldCheck, UserMinus } from "lucide-react";
import { ModeSwitch, PageHeader, PersonAvatar, Points, SectionTitle, Segmented } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Avatar, Badge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { APP_URL } from "@/lib/config";
import { APP_NAME, AVATAR_COLORS, MAX_MEMBERS } from "@/lib/constants";
import { toMessage } from "@/lib/errors";
import { navigate, queryOf, usePath } from "@/lib/router";
import { supabase } from "@/lib/supabase";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";

import { getLang, plain, t, type Currency } from "@/lib/i18n";
import { formatDateLong } from "@/lib/dates";
import { tt } from "@/lib/phrase";
import { createRecoveryCode } from "@/lib/recovery";
export function SettingsPage() {
  const { data, me, profile, person, call, refresh, offline, switchHouse } = useHouse();
  const toast = useToast();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [color, setColor] = useState(profile?.avatar_color ?? AVATAR_COLORS[0]);
  const [houseName, setHouseName] = useState(data.house.name);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [resetFor, setResetFor] = useState<{ name: string; code: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");

  async function issueCode(userId: string) {
    setBusy(`code-${userId}`);
    try {
      const { data: code, error } = await supabase.rpc("issue_reset_code", { p_user: userId });
      if (error) throw error;
      setResetFor({ name: person(userId).display_name, code: String(code) });
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(null);
    }
  }
  const isOwner = data.members.some((m) => m.user_id === me && m.role === "owner");
  const link = `${APP_URL}#/join/${data.house.invite_code}`;
  const inviteText = t("「{0}」の立て替え・精算のグループに招待します。\n{1}", { 0: data.house.name, 1: link });
  /** 端末の共有メニュー。使えない端末（パソコンのブラウザなど）ではリンクをコピーする */
  async function shareInvite() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: APP_NAME, text: plain(inviteText) });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return; // 自分で閉じた
      }
    }
    await copyLink();
  }
  const full = data.members.length >= MAX_MEMBERS;
  // 通貨を変えられるのは、未精算の支出も、受け取り確認待ちの送金もないとき（DB でも同じ条件で止める）
  const openCount = data.expenses.filter((e) => !e.closing_id).length;
  const pendingCount = data.transfers.filter((tr) => !tr.received_at).length;
  const currencyBlocked = openCount > 0 || pendingCount > 0;
  const [currencyTo, setCurrencyTo] = useState<Currency | null>(null);
  const [recreate, setRecreate] = useState(false);
  // 「?to=recovery」などで来たら、その場所まで送る
  const path = usePath();
  const jumpTo = queryOf(path).get("to");
  useEffect(() => {
    if (jumpTo) requestAnimationFrame(() => document.getElementById(jumpTo)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [jumpTo]);
  const fixedRecurring = data.recurrings.filter((r) => r.amount !== null || r.split_method === "exact").length;

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(null);
    }
  };

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || n.length > 30) return toast.error(t("表示名は1〜30文字で入力してください"));
    await run(
      "profile",
      async () => {
        const { error } = await supabase.from("profiles").update({ display_name: plain(n), avatar_color: color }).eq("id", me);
        if (error) throw error;
        await refresh();
      },
      t("プロフィールを保存しました"),
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(plain(link));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("コピーできませんでした。コードを直接伝えてください"));
    }
  }

  const target = removing ? person(removing) : null;
  return (
    <div>
      <PageHeader title={t("設定")} back="/" />
      <SectionTitle>{t("グループ")}</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {data.houses.map((h) => (
          <button
            key={h.id}
            onClick={() => {
              if (h.id !== data.house.id) {
                switchHouse(h.id);
                navigate("/", { replace: true });
              }
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60"
          >
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <House className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug text-ink">{h.name}</span>
            {h.id === data.house.id ? (
              <Badge tone="brand">{t("表示中")}</Badge>
            ) : (
              <span className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700">{t("切り替える")}</span>
            )}
          </button>
        ))}
        <div className="grid grid-cols-2 gap-2 p-3">
          <Button variant="secondary" size="sm" onClick={() => navigate("/groups/new?mode=create")}>
            <Plus /> {t("新しく作る")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate("/groups/new?mode=join")}>
            <DoorOpen /> {t("コードで参加")}
          </Button>
        </div>
      </Card>
      <div id="invite" className="scroll-mt-20" />
      <SectionTitle>{t("招待")}</SectionTitle>
      <Card className="p-5">
        <p className="text-[12px] text-muted">
          {full
            ? t("満員です（{0}人まで）。", { 0: MAX_MEMBERS })
            : t("いま{0}人（{1}人まで）", { 0: data.members.length, 1: MAX_MEMBERS })}
        </p>
        <p className="my-3 text-center text-[28px] font-extrabold tracking-[0.25em] text-ink num">{data.house.invite_code}</p>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Button variant="outline" onClick={copyLink}>
            {copied ? <Check /> : <Copy />}
            {copied ? t("コピーしました") : t("リンクをコピー")}
          </Button>
          {getLang() === "fr" ? (
            // フランスでは LINE はあまり使われないので、端末の共有メニュー（WhatsApp・SMS・メールなど）を出す
            <Button onClick={shareInvite}>
              <Share2 /> {t("共有する")}
            </Button>
          ) : (
            <a
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#06C755] text-sm font-bold text-ink"
              href={`https://line.me/R/msg/text/?${encodeURIComponent(plain(inviteText))}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="size-[18px]" /> {t("LINEで送る")}
            </a>
          )}
        </div>
        {isOwner && (
          <button
            className="mx-auto mt-1.5 flex min-h-11 items-center gap-1 rounded-lg px-3 text-[12.5px] font-semibold text-muted"
            onClick={() =>
              run("code", () => call("regenerate_invite_code", { p_house: data.house.id }), t("新しいコードにしました（古いコードは使えません）"))
            }
            disabled={busy === "code" || offline}
          >
            <RefreshCw className="size-3.5" /> {t("コードを作り直す")}
          </button>
        )}
      </Card>
      <SectionTitle>{t("メンバー")}</SectionTitle>
      <Card className="divide-y divide-line">
        {data.members.map((m) => {
          const p = person(m.user_id);
          const canRemove = m.user_id === me || isOwner;
          return (
            <div key={m.user_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              <button
                onClick={() =>
                  m.user_id === me
                    ? document.getElementById("profile")?.scrollIntoView({ behavior: "smooth" })
                    : navigate(`/expenses?who=${m.user_id}`)
                }
                className="flex min-w-[9rem] flex-1 items-center gap-3 text-left"
              >
                <PersonAvatar p={p} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[14px] font-semibold leading-snug text-ink">
                    {p.display_name}
                    {m.user_id === me && <span className="ml-1 text-[12px] font-normal text-muted">{t("（自分）")}</span>}
                    <span className="sr-only">{m.user_id === me ? t("自分のプロフィールへ") : t("{0}の記録を見る", { 0: p.display_name })}</span>
                  </p>
                  {m.role === "owner" && <Badge tone="brand">{t("作成者")}</Badge>}
                </div>
              </button>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-0.5">
                {m.user_id !== me && (
                  <Button size="sm" variant="ghost" onClick={() => issueCode(m.user_id)} loading={busy === `code-${m.user_id}`} disabled={offline}>
                    <KeyRound /> {t("再設定コード")}
                  </Button>
                )}
                {canRemove && (
                  <Button size="sm" variant="danger-ghost" onClick={() => setRemoving(m.user_id)} disabled={offline}>
                    <UserMinus />
                    {m.user_id === me ? t("抜ける") : t("外す")}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </Card>
      <SectionTitle>{t("グループの名前")}</SectionTitle>
      <Card className="p-5">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run("house", () => call("update_house", { p_house: data.house.id, p_name: houseName }), t("グループの名前を変えました"));
          }}
        >
          <Input value={houseName} onChange={(e) => setHouseName(e.target.value)} maxLength={40} aria-label={t("グループの名前")} />
          <Button type="submit" variant="secondary" loading={busy === "house"} disabled={offline}>
            {t("保存")}
          </Button>
        </form>
      </Card>
      {/* 「見え方（この端末）」と「記録の通貨（全員）」は意味が違うので、カードを分ける */}
      <SectionTitle>{t("表示（この端末だけ）")}</SectionTitle>
      <Card className="p-5">
        <ModeSwitch className="w-full [&>button]:flex-1" />
        <p className="mt-2 text-[12.5px] leading-[1.6] text-muted">{t("この端末の見え方だけが変わります")}</p>
      </Card>
      <SectionTitle>{t("記録の通貨（グループの全員）")}</SectionTitle>
      <Card className="p-5">
        <Field
          label={t("通貨")}
          hint={
            currencyBlocked
              ? t("精算がすべて終わると変えられます（精算前 {open}件・受け取り待ち {pending}件）", {
                  open: openCount,
                  pending: pendingCount,
                })
              : t("グループの全員に反映されます。金額は換算しません。")
          }
        >
          <Segmented<Currency>
            value={data.house.currency ?? "JPY"}
            disabled={currencyBlocked || offline || busy === "currency"}
            onChange={(c) => {
              if (c !== data.house.currency) setCurrencyTo(c);
            }}
            options={[
              { value: "JPY", label: t("円（¥）") },
              { value: "EUR", label: t("ユーロ（€）") },
            ]}
          />
        </Field>
      </Card>
      <Dialog
        open={currencyTo !== null}
        onClose={() => setCurrencyTo(null)}
        title={currencyTo === "EUR" ? t("通貨をユーロにしますか？") : t("通貨を円にしますか？")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCurrencyTo(null)}>
              {t("やめる")}
            </Button>
            <Button
              loading={busy === "currency"}
              disabled={offline}
              onClick={async () => {
                const c = currencyTo!;
                await run(
                  "currency",
                  () => call("set_house_currency", { p_house: data.house.id, p_currency: c }),
                  c === "EUR" ? t("通貨をユーロにしました") : t("通貨を円にしました"),
                );
                setCurrencyTo(null);
              }}
            >
              {t("換算せずに変える")}
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 text-[13.5px] leading-[1.7] text-ink-soft">
          <p className="font-bold text-minus">{tt("金額は換算しません。数字はそのまま、通貨だけが変わります。")}</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>{tt("これまでの記録と精算は、記録したときの通貨のまま残ります。")}</li>
            {fixedRecurring > 0 && (
              <li>{tt("固定費{n}件は、金額を入れ直すまで自動で記録されません。", { n: fixedRecurring })}</li>
            )}
            <li>{tt("今月からの予算は入れ直してください。")}</li>
            <li>{tt("グループの全員に反映されます。")}</li>
          </ul>
        </div>
      </Dialog>
      <div id="profile" className="scroll-mt-20" />
      <SectionTitle>{t("プロフィール")}</SectionTitle>
      <Card className="p-5">
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={name || "?"} color={color} size={52} />
            <Field label={t("表示名")} htmlFor="dn" className="flex-1">
              <Input id="dn" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={t("色 {0}", { 0: c })}
                aria-pressed={color === c}
                className={cn("flex size-10 items-center justify-center rounded-full ring-offset-2", color === c && "ring-2 ring-ink/70")}
                style={{ backgroundColor: c }}
              >
                {color === c && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
          <Button type="submit" loading={busy === "profile"} disabled={offline}>
            {t("保存")}
          </Button>
        </form>
      </Card>
      <div id="password" className="scroll-mt-20" />
      <SectionTitle>{t("パスワード")}</SectionTitle>
      <Card className="p-5">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (newPassword.length < 8) return toast.error(t("パスワードは8文字以上にしてください"));
            run(
              "password",
              async () => {
                const { error } = await supabase.auth.updateUser({ password: newPassword });
                if (error) throw error;
                setNewPassword("");
                // ほかの人が出した再設定コードが残っていれば、もう使えないようにする（古いデータベースなら何もしない）
                await supabase.rpc("revoke_my_reset_code").then(
                  () => undefined,
                  () => undefined,
                );
                // 乗っ取られていた場合に備えて、ほかの端末のログインを切る（この端末はそのまま）
                await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
              },
              t("パスワードを変えました（ほかの端末はログアウト）"),
            );
          }}
        >
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            placeholder={t("新しいパスワード（8文字以上）")}
            aria-label={t("新しいパスワード")}
          />
          <Button type="submit" variant="secondary" loading={busy === "password"} disabled={offline}>
            {t("変更")}
          </Button>
        </form>
        <Points
          tone="muted"
          className="mt-3"
          items={[
            { icon: <LogIn />, text: t("忘れたら、ログイン画面の「パスワードを忘れたとき」へ") },
            { icon: <KeyRound />, text: t("復旧コードか、メンバーが出す再設定コードで戻せます") },
          ]}
        />
      </Card>
      <div id="recovery" className="scroll-mt-20" />
      <SectionTitle>{t("復旧コード")}</SectionTitle>
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className={cn("mt-0.5 size-5 shrink-0", data.recoveryAt ? "text-brand-600" : "text-warn")} />
          <div className="min-w-0 flex-1 text-[13.5px] leading-[1.7]">
            {data.recoveryAt ? (
              <p className="text-ink">{t("{date}に作りました", { date: formatDateLong(data.recoveryAt.slice(0, 10)) })}</p>
            ) : (
              <p className="font-semibold text-warn">{t("まだありません")}</p>
            )}
            <Points
              tone="muted"
              className="mt-2"
              items={[
                { icon: <KeyRound />, text: t("1人でもパスワードを戻せる、12桁のコード") },
                { icon: <Eye />, text: t("作ったときに1回だけ表示されます") },
              ]}
            />
          </div>
        </div>
        <Button
          variant={data.recoveryAt ? "outline" : "primary"}
          className="mt-3 w-full"
          loading={busy === "recovery"}
          disabled={offline}
          onClick={() => (data.recoveryAt ? setRecreate(true) : run("recovery", createRecoveryCode, t("復旧コードを作りました")))}
        >
          <KeyRound /> {data.recoveryAt ? t("作り直す") : t("復旧コードを作る")}
        </Button>
      </Card>
      <Dialog
        open={recreate}
        onClose={() => setRecreate(false)}
        title={t("復旧コードを作り直しますか？")}
        description={t("いまのコードは使えなくなります。")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRecreate(false)}>
              {t("やめる")}
            </Button>
            <Button
              loading={busy === "recovery"}
              onClick={async () => {
                await run("recovery", createRecoveryCode, t("復旧コードを作りました"));
                setRecreate(false);
              }}
            >
              {t("作り直す")}
            </Button>
          </>
        }
      />
      <div className="mt-6 flex flex-col items-center gap-2">
        <Button variant="danger-ghost" onClick={() => supabase.auth.signOut()}>
          <LogOut /> {t("ログアウト")}
        </Button>
        <p className="text-center text-[12px] leading-relaxed text-muted">{t("記録はグループのメンバーだけが見られます")}</p>
      </div>
      <Dialog
        open={!!resetFor}
        onClose={() => setResetFor(null)}
        title={t("{0}の再設定コード", { 0: resetFor?.name })}
        description={t("このコードを本人に伝えてください")}
        footer={<Button onClick={() => setResetFor(null)}>{t("閉じる")}</Button>}
      >
        <p className="rounded-2xl bg-canvas py-4 text-center text-[34px] font-extrabold tracking-[0.3em] text-ink num">{resetFor?.code}</p>
        <Points
          className="mt-4"
          items={[
            { icon: <LogIn />, text: t("ログイン画面の「パスワードを忘れたとき」で使います") },
            { icon: <Clock />, text: t("30分間・1回だけ使えます") },
            { icon: <Bell />, text: t("あなたが出したことは、本人に知らされます") },
          ]}
        />
      </Dialog>
      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing === me ? t("このグループから抜けますか？") : t("{0}をグループから外しますか？", { 0: target?.display_name })}
        description={t("精算がすべて終わっていると外せます。過去の記録は残ります。")}
        footer={
          <>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              {t("やめる")}
            </Button>
            <Button
              variant="danger"
              loading={busy === "remove"}
              onClick={() =>
                run(
                  "remove",
                  () => call("remove_member", { p_house: data.house.id, p_user: removing }),
                  removing === me ? t("グループから抜けました") : t("外しました"),
                ).then(() => setRemoving(null))
              }
            >
              {removing === me ? t("抜ける") : t("外す")}
            </Button>
          </>
        }
      />
    </div>
  );
}
