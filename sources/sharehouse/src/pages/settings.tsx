import { useState, type FormEvent } from "react";
import { Check, Copy, House, KeyRound, LogOut, MessageCircle, Plus, RefreshCw, UserMinus } from "lucide-react";
import { PageHeader, PersonAvatar, SectionTitle } from "@/components/bits";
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
    if (!n || n.length > 30) return toast.error("表示名は1〜30文字で入力してください");
    await run(
      "profile",
      async () => {
        const { error } = await supabase.from("profiles").update({ display_name: n, avatar_color: color }).eq("id", me);
        if (error) throw error;
        await refresh();
      },
      "プロフィールを保存しました",
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("コピーできませんでした。コードを直接伝えてください");
    }
  }

  const target = removing ? person(removing) : null;
  return (
    <div>
      <PageHeader title="設定" back="/" />

      <SectionTitle>グループ</SectionTitle>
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
            {h.id === data.house.id ? <Badge tone="brand">表示中</Badge> : <span className="text-[12px] font-semibold text-brand-700">切り替える</span>}
          </button>
        ))}
        <button onClick={() => navigate("/groups/new")} className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-semibold text-brand-700 hover:bg-canvas/60">
          <span className="inline-flex size-9 items-center justify-center rounded-xl border border-dashed border-brand-300">
            <Plus className="size-[18px]" />
          </span>
          グループを作る・招待コードで入る
        </button>
      </Card>

      <SectionTitle>招待</SectionTitle>
      <Card className="p-5">
        <p className="text-[12px] text-muted">{full ? `満員です（${MAX_MEMBERS}人まで）。` : `いま${data.members.length}人（${MAX_MEMBERS}人まで）。このコードかリンクを送ってください。`}</p>
        <p className="my-3 text-center text-[28px] font-extrabold tracking-[0.25em] text-ink num">{data.house.invite_code}</p>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Button variant="outline" onClick={copyLink}>
            {copied ? <Check /> : <Copy />} {copied ? "コピーしました" : "リンクをコピー"}
          </Button>
          <a
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#06C755] text-sm font-semibold text-white"
            href={`https://line.me/R/msg/text/?${encodeURIComponent(`「${data.house.name}」の立て替え・精算のグループに招待します。\n${link}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="size-[18px]" /> LINEで送る
          </a>
        </div>
        {isOwner && (
          <button
            className="mx-auto mt-3 flex items-center gap-1 text-[12px] font-semibold text-muted"
            onClick={() => run("code", () => call("regenerate_invite_code", { p_house: data.house.id }), "新しいコードにしました（古いコードは使えません）")}
            disabled={busy === "code" || offline}
          >
            <RefreshCw className="size-3.5" /> コードを作り直す
          </button>
        )}
      </Card>

      <SectionTitle>メンバー</SectionTitle>
      <Card className="divide-y divide-line">
        {data.members.map((m) => {
          const p = person(m.user_id);
          const canRemove = m.user_id === me || isOwner;
          return (
            <div key={m.user_id} className="flex items-center gap-3 px-4 py-3">
              <button
                onClick={() => (m.user_id === me ? document.getElementById("profile")?.scrollIntoView({ behavior: "smooth" }) : navigate(`/expenses?who=${m.user_id}`))}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-label={m.user_id === me ? "自分のプロフィールへ" : `${p.display_name}の記録を見る`}
              >
                <PersonAvatar p={p} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-ink">
                    {p.display_name}
                    {m.user_id === me && <span className="ml-1 text-[11px] font-normal text-muted">（自分）</span>}
                  </p>
                  {m.role === "owner" && <Badge tone="brand">作成者</Badge>}
                </div>
              </button>
              <div className="flex shrink-0 flex-col items-end gap-0.5">
                {m.user_id !== me && (
                  <Button size="sm" variant="ghost" onClick={() => issueCode(m.user_id)} loading={busy === `code-${m.user_id}`} disabled={offline}>
                    <KeyRound /> 再設定コード
                  </Button>
                )}
                {canRemove && (
                  <Button size="sm" variant="danger-ghost" onClick={() => setRemoving(m.user_id)} disabled={offline}>
                    <UserMinus /> {m.user_id === me ? "抜ける" : "外す"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </Card>

      <SectionTitle>グループの名前</SectionTitle>
      <Card className="p-5">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run("house", () => call("update_house", { p_house: data.house.id, p_name: houseName }), "グループの名前を変えました");
          }}
        >
          <Input value={houseName} onChange={(e) => setHouseName(e.target.value)} maxLength={40} aria-label="グループの名前" />
          <Button type="submit" variant="secondary" loading={busy === "house"} disabled={offline}>
            保存
          </Button>
        </form>
      </Card>

      <div id="profile" className="scroll-mt-20" />
      <SectionTitle>プロフィール</SectionTitle>
      <Card className="p-5">
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={name || "?"} color={color} size={52} />
            <Field label="表示名" htmlFor="dn" className="flex-1">
              <Input id="dn" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`色 ${c}`}
                aria-pressed={color === c}
                className={cn("flex size-8 items-center justify-center rounded-full ring-offset-2", color === c && "ring-2 ring-ink/70")}
                style={{ backgroundColor: c }}
              >
                {color === c && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
          <Button type="submit" loading={busy === "profile"} disabled={offline}>
            保存
          </Button>
        </form>
      </Card>

      <SectionTitle>パスワード</SectionTitle>
      <Card className="p-5">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (newPassword.length < 8) return toast.error("パスワードは8文字以上にしてください");
            run(
              "password",
              async () => {
                const { error } = await supabase.auth.updateUser({ password: newPassword });
                if (error) throw error;
                setNewPassword("");
              },
              "パスワードを変えました",
            );
          }}
        >
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="新しいパスワード（8文字以上）"
            aria-label="新しいパスワード"
          />
          <Button type="submit" variant="secondary" loading={busy === "password"} disabled={offline}>
            変更
          </Button>
        </form>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          忘れたときは、グループのほかのメンバーに「再設定コード」を出してもらい、ログイン画面の「パスワードを忘れたとき」から決め直せます。
        </p>
      </Card>

      <div className="mt-6 flex flex-col items-center gap-2">
        <Button variant="danger-ghost" onClick={() => supabase.auth.signOut()}>
          <LogOut /> ログアウト
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-muted">
          データは同じグループのメンバーだけが見られます（データベースの行単位のアクセス制御で保護）。
        </p>
      </div>

      <Dialog
        open={!!resetFor}
        onClose={() => setResetFor(null)}
        title={`${resetFor?.name}の再設定コード`}
        description="本人に伝えてください。ログイン画面の「パスワードを忘れたとき」で、このコードと新しいパスワードを入れます。30分有効で、1回使うと無効になります。"
        footer={<Button onClick={() => setResetFor(null)}>閉じる</Button>}
      >
        <p className="rounded-2xl bg-canvas py-4 text-center text-[34px] font-extrabold tracking-[0.3em] text-ink num">{resetFor?.code}</p>
      </Dialog>

      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing === me ? "このグループから抜けますか？" : `${target?.display_name}をグループから外しますか？`}
        description="未精算の支出や、受け取り確認が済んでいない送金が残っていると外せません。過去の精算の記録は残ります。"
        footer={
          <>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              やめる
            </Button>
            <Button
              variant="danger"
              loading={busy === "remove"}
              onClick={() =>
                run("remove", () => call("remove_member", { p_house: data.house.id, p_user: removing }), removing === me ? "グループから抜けました" : "外しました").then(() =>
                  setRemoving(null),
                )
              }
            >
              {removing === me ? "抜ける" : "外す"}
            </Button>
          </>
        }
      />
    </div>
  );
}
