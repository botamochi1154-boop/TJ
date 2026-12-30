import { useState, type FormEvent } from "react";
import { Check, Copy, House, KeyRound, LogOut, MessageCircle, Plus, RefreshCw, UserMinus } from "lucide-react";
import { PageHeader, PersonAvatar, SectionTitle, Segmented } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Avatar, Badge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { APP_URL } from "@/lib/config";
import { AVATAR_COLORS, MAX_MEMBERS } from "@/lib/constants";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { supabase } from "@/lib/supabase";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";

import { getLang, setLang, t, type Currency, type Lang } from "@/lib/i18n";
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
  const full = data.members.length >= MAX_MEMBERS;
  // 記録があると金額の意味が変わるので通貨は変えられない（DB でも同じ条件で止める）
  const hasRecords = data.expenses.length > 0 || data.recurrings.length > 0 || data.budgets.length > 0;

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
        const { error } = await supabase.from("profiles").update({ display_name: n, avatar_color: color }).eq("id", me);
        if (error) throw error;
        await refresh();
      },
      t("プロフィールを保存しました"),
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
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
            <span className="flex-1 truncate text-[14px] font-semibold text-ink">{h.name}</span>
            {h.id === data.house.id ? (
              <Badge tone="brand">{t("表示中")}</Badge>
            ) : (
              <span className="text-[12px] font-semibold text-brand-700">{t("切り替える")}</span>
            )}
          </button>
        ))}
        <button
          onClick={() => navigate("/groups/new")}
          className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-semibold text-brand-700 hover:bg-canvas/60"
        >
          <span className="inline-flex size-9 items-center justify-center rounded-xl border border-dashed border-brand-300">
            <Plus className="size-[18px]" />
          </span>
          {t("グループを作る・招待コードで入る")}
        </button>
      </Card>
      <SectionTitle>{t("招待")}</SectionTitle>
      <Card className="p-5">
        <p className="text-[12px] text-muted">
          {full
            ? t("満員です（{0}人まで）。", { 0: MAX_MEMBERS })
            : t("いま{0}人（{1}人まで）。このコードかリンクを送ってください。", { 0: data.members.length, 1: MAX_MEMBERS })}
        </p>
        <p className="my-3 text-center text-[28px] font-extrabold tracking-[0.25em] text-ink num">{data.house.invite_code}</p>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Button variant="outline" onClick={copyLink}>
            {copied ? <Check /> : <Copy />}
            {copied ? t("コピーしました") : t("リンクをコピー")}
          </Button>
          <a
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#06C755] text-sm font-semibold text-white"
            href={`https://line.me/R/msg/text/?${encodeURIComponent(t("「{0}」の立て替え・精算のグループに招待します。\n{1}", { 0: data.house.name, 1: link }))}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="size-[18px]" /> {t("LINEで送る")}
          </a>
        </div>
        {isOwner && (
          <button
            className="mx-auto mt-3 flex items-center gap-1 text-[12px] font-semibold text-muted"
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
                aria-label={m.user_id === me ? t("自分のプロフィールへ") : t("{0}の記録を見る", { 0: p.display_name })}
              >
                <PersonAvatar p={p} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-ink">
                    {p.display_name}
                    {m.user_id === me && <span className="ml-1 text-[11px] font-normal text-muted">{t("（自分）")}</span>}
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
      <SectionTitle>{t("言語と通貨")}</SectionTitle>
      <Card className="space-y-4 p-5">
        <Field label={t("言語")} hint={t("この端末だけに反映されます")}>
          <Segmented<Lang>
            value={getLang()}
            onChange={setLang}
            options={[
              { value: "ja", label: <span lang="ja">日本語</span> },
              { value: "fr", label: <span lang="fr">Français</span> },
            ]}
          />
        </Field>
        <Field
          label={t("通貨")}
          hint={
            hasRecords
              ? t("記録があるグループは通貨を変えられません。別の通貨で使うときは、新しいグループを作ってください。")
              : t("グループの全員に反映されます")
          }
        >
          <Segmented<Currency>
            value={data.house.currency ?? "JPY"}
            disabled={hasRecords || offline || busy === "currency"}
            onChange={(c) => {
              if (c === data.house.currency) return;
              run(
                "currency",
                () => call("set_house_currency", { p_house: data.house.id, p_currency: c }),
                c === "EUR" ? t("通貨をユーロにしました") : t("通貨を円にしました"),
              );
            }}
            options={[
              { value: "JPY", label: t("円（¥）") },
              { value: "EUR", label: t("ユーロ（€）") },
            ]}
          />
        </Field>
      </Card>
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
                className={cn("flex size-8 items-center justify-center rounded-full ring-offset-2", color === c && "ring-2 ring-ink/70")}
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
              },
              t("パスワードを変えました"),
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
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {t("忘れたときは、グループのほかのメンバーに「再設定コード」を出してもらい、ログイン画面の「パスワードを忘れたとき」から決め直せます。")}
        </p>
      </Card>
      <div className="mt-6 flex flex-col items-center gap-2">
        <Button variant="danger-ghost" onClick={() => supabase.auth.signOut()}>
          <LogOut /> {t("ログアウト")}
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-muted">
          {t("データは同じグループのメンバーだけが見られます（データベースの行単位のアクセス制御で保護）。")}
        </p>
      </div>
      <Dialog
        open={!!resetFor}
        onClose={() => setResetFor(null)}
        title={t("{0}の再設定コード", { 0: resetFor?.name })}
        description={t(
          "本人に伝えてください。ログイン画面の「パスワードを忘れたとき」で、このコードと新しいパスワードを入れます。30分有効で、1回使うと無効になります。",
        )}
        footer={<Button onClick={() => setResetFor(null)}>{t("閉じる")}</Button>}
      >
        <p className="rounded-2xl bg-canvas py-4 text-center text-[34px] font-extrabold tracking-[0.3em] text-ink num">{resetFor?.code}</p>
      </Dialog>
      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing === me ? t("このグループから抜けますか？") : t("{0}をグループから外しますか？", { 0: target?.display_name })}
        description={t("未精算の支出や、受け取り確認が済んでいない送金が残っていると外せません。過去の精算の記録は残ります。")}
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
