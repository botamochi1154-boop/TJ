import { useState, type FormEvent } from "react";
import { Check, Copy, LogOut, MessageCircle, RefreshCw, UserMinus } from "lucide-react";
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
import { supabase } from "@/lib/supabase";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";

export function SettingsPage() {
  const { data, me, profile, person, call, refresh, offline } = useHouse();
  const toast = useToast();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [color, setColor] = useState(profile?.avatar_color ?? AVATAR_COLORS[0]);
  const [houseName, setHouseName] = useState(data.house.name);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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

      <SectionTitle>招待</SectionTitle>
      <Card className="p-5">
        <p className="text-[12px] text-muted">{full ? "3人そろっています。" : `あと${MAX_MEMBERS - data.members.length}人入れます。このコードかリンクを送ってください。`}</p>
        <p className="my-3 text-center text-[28px] font-extrabold tracking-[0.25em] text-ink num">{data.house.invite_code}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={copyLink}>
            {copied ? <Check /> : <Copy />} {copied ? "コピーしました" : "リンクをコピー"}
          </Button>
          <a
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#06C755] text-sm font-semibold text-white"
            href={`https://line.me/R/msg/text/?${encodeURIComponent(`シェアハウス精算の「${data.house.name}」に招待します。\n${link}`)}`}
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
              <PersonAvatar p={p} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink">
                  {p.display_name}
                  {m.user_id === me && <span className="ml-1 text-[11px] font-normal text-muted">（自分）</span>}
                </p>
                {m.role === "owner" && <Badge tone="brand">作成者</Badge>}
              </div>
              {canRemove && (
                <Button size="sm" variant="danger-ghost" onClick={() => setRemoving(m.user_id)} disabled={offline}>
                  <UserMinus /> {m.user_id === me ? "退去" : "外す"}
                </Button>
              )}
            </div>
          );
        })}
      </Card>

      <SectionTitle>家の名前</SectionTitle>
      <Card className="p-5">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run("house", () => call("update_house", { p_house: data.house.id, p_name: houseName }), "家の名前を変えました");
          }}
        >
          <Input value={houseName} onChange={(e) => setHouseName(e.target.value)} maxLength={40} aria-label="家の名前" />
          <Button type="submit" variant="secondary" loading={busy === "house"} disabled={offline}>
            保存
          </Button>
        </form>
      </Card>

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

      <div className="mt-6 flex flex-col items-center gap-2">
        <Button variant="danger-ghost" onClick={() => supabase.auth.signOut()}>
          <LogOut /> ログアウト
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-muted">
          データは家のメンバー3人だけが見られます（データベースの行単位のアクセス制御で保護）。
        </p>
      </div>

      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing === me ? "この家から退去しますか？" : `${target?.display_name}を家から外しますか？`}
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
                run("remove", () => call("remove_member", { p_house: data.house.id, p_user: removing }), removing === me ? "退去しました" : "外しました").then(() =>
                  setRemoving(null),
                )
              }
            >
              {removing === me ? "退去する" : "外す"}
            </Button>
          </>
        }
      />
    </div>
  );
}
