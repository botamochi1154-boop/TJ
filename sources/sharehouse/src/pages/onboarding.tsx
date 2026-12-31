import { useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, DoorOpen, House, LogOut } from "lucide-react";
import { ModeSwitch, Logo, Segmented } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { supabase } from "@/lib/supabase";
import { useStore } from "@/lib/store";

import { t, useLang, type Currency } from "@/lib/i18n";
/**
 * グループを作る・招待コードで参加する画面。
 * mode を指定したら（グループ切り替えの「新しく作る」「コードで参加」から来たとき）その片方だけを出す。
 */
export function OnboardingPage({ inviteCode, adding, mode }: { inviteCode?: string; adding?: boolean; mode?: "create" | "join" }) {
  const { call, profile } = useStore();
  const toast = useToast();
  const [houseName, setHouseName] = useState("");
  const lang = useLang();
  const [picked, setCurrencyChoice] = useState<Currency | null>(null);
  // 自分で選ぶまでは、表示の言語に合わせる（フランス語に切り替えたらユーロ）
  const currency: Currency = picked ?? (lang === "fr" ? "EUR" : "JPY");
  const [code, setCode] = useState(inviteCode ?? "");
  const [preview, setPreview] = useState<{ house_name: string; member_count: number; is_full: boolean } | null>(null);
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = code.trim().toUpperCase();
    setPreview(null);
    if (c.length !== 8) return;
    let alive = true;
    supabase.rpc("house_preview", { p_code: c }).then(({ data }) => {
      if (alive && Array.isArray(data) && data[0]) setPreview(data[0]);
    });
    return () => {
      alive = false;
    };
  }, [code]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("create");
    try {
      await call("create_house", { p_name: houseName, p_currency: currency });
      // ホームへ（いちばん上に「メンバーを招待しましょう」が出る）
      toast.success(t("「{name}」を作りました", { name: houseName.trim() }));
      navigate("/", { replace: true });
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(null);
    }
  }
  async function join(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("join");
    try {
      await call("join_house", { p_code: code.trim().toUpperCase() });
      navigate("/", { replace: true });
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const showJoin = mode !== "create";
  const showCreate = mode !== "join";
  // 招待リンクから来たときは参加を先に、それ以外は作るほうを先に出す
  const joinFirst = !!inviteCode || mode === "join";
  const joinCard = (
    <Card className="p-5">
      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-ink">
        <DoorOpen className="size-5 text-brand-600" /> {t("招待コードで参加")}
      </h2>
      <form onSubmit={join} className="space-y-3">
        <Input
          value={code}
          onChange={(e) =>
            setCode(
              e.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, "")
                .slice(0, 8),
            )
          }
          placeholder={t("8文字のコード")}
          className="text-center text-lg font-bold tracking-[0.3em] num"
          aria-label={t("招待コード")}
          autoCapitalize="characters"
        />
        {preview && (
          <p className="text-center text-[13px] text-ink-soft">
            <b>{t("「{name}」", { name: preview.house_name })}</b>
            {preview.is_full ? t("は満員です") : t("（いま{n}人）", { n: preview.member_count })}
          </p>
        )}
        <Button type="submit" className="w-full" loading={busy === "join"} disabled={code.trim().length !== 8 || preview?.is_full}>
          {t("参加する")}
        </Button>
      </form>
    </Card>
  );
  const createCard = (
    <Card className="p-5">
      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-ink">
        <House className="size-5 text-brand-600" /> {t("新しくグループを作る")}
      </h2>
      <form onSubmit={create} className="space-y-3">
        <Field label={t("グループの名前")} htmlFor="hn">
          <Input
            id="hn"
            value={houseName}
            onChange={(e) => setHouseName(e.target.value)}
            maxLength={40}
            placeholder={t("例：さくら荘")}
            required
          />
        </Field>
        <Field label={t("通貨")} hint={t("あとで変更できます")}>
          <Segmented
            value={currency}
            onChange={setCurrencyChoice}
            options={[
              { value: "JPY", label: t("円（¥）") },
              { value: "EUR", label: t("ユーロ（€）") },
            ]}
          />
        </Field>
        <Button type="submit" className="w-full" loading={busy === "create"} disabled={!houseName.trim()}>
          {t("グループを作る")}
        </Button>
      </form>
    </Card>
  );

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 py-10">
      <div className="mb-2 flex items-center">
        {adding && (
          <button onClick={() => history.back()} className="-ml-2 flex items-center gap-1 rounded-xl p-2 text-[13px] font-semibold text-ink-soft">
            <ChevronLeft className="size-5" /> {t("戻る")}
          </button>
        )}
        <ModeSwitch className="ml-auto" />
      </div>
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo />
        {/* 説明は出さない。はじめての人にだけ、ひとこと挨拶 */}
        {!adding && mode !== "create" && mode !== "join" && (
          <p className="mt-3 text-[14px] font-semibold text-ink-soft">{t("ようこそ、{0}さん", { 0: profile?.display_name ?? "" })}</p>
        )}
      </div>
      {error && (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      )}
      <div className="space-y-4">
        {joinFirst ? (
          <>
            {showJoin && joinCard}
            {showCreate && createCard}
          </>
        ) : (
          <>
            {showCreate && createCard}
            {showJoin && joinCard}
          </>
        )}
      </div>
      {!adding && (
        <button onClick={() => supabase.auth.signOut()} className="mx-auto mt-6 flex items-center gap-1.5 text-[13px] text-muted">
          <LogOut className="size-4" /> {t("ログアウト")}
        </button>
      )}
    </div>
  );
}
