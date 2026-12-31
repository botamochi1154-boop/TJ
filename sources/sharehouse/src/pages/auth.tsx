import { type FormEvent, useEffect, useState } from "react";
import { KeyRound, Users } from "lucide-react";
import { ModeSwitch, Logo, Points } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { resetWithCode, signUp } from "@/lib/account";
import { toMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { useStore } from "@/lib/store";

import { t } from "@/lib/i18n";
import { ph, tt } from "@/lib/phrase";
import { groupDigits } from "@/lib/recovery";

/** 画面で作った（すでに訳してある）エラー文。そのまま出す */
class ShownError extends Error {}
type Mode = "login" | "signup" | "forgot";

function AuthFrame({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-6">
      {/* 言語の切り替えはロゴに重ならないよう、いちばん上に普通に置く */}
      <div className="mb-4 flex justify-end">
        <ModeSwitch />
      </div>
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo />
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          {sub ? (typeof sub === "string" ? ph(sub) : sub) : tt("いっしょに暮らす人との、立て替えと精算に。")}
        </p>
      </div>
      <Card className="p-5">{children}</Card>
    </div>
  );
}

export function AuthPage({ inviteCode }: { inviteCode?: string }) {
  const [mode, setMode] = useState<Mode>(inviteCode ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 招待リンクから来たら、どのグループへの招待かを見せる（ログイン前でも名前だけは見られる）
  const [inviteName, setInviteName] = useState<string | null>(null);
  useEffect(() => {
    if (!inviteCode) return;
    let alive = true;
    supabase.rpc("house_preview", { p_code: inviteCode.trim().toUpperCase() }).then(({ data }) => {
      if (alive && Array.isArray(data) && data[0]?.house_name) setInviteName(String(data[0].house_name));
    });
    return () => {
      alive = false;
    };
  }, [inviteCode]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (!name.trim()) throw new ShownError(t("表示名を入力してください。"));
        if (password.length < 8) throw new ShownError(t("パスワードは8文字以上にしてください。"));
        await signUp(email.trim(), password, name.trim().slice(0, 30));
      } else {
        if (!/^(\d{6}|\d{12})$/.test(code)) throw new ShownError(t("6桁の再設定コードか、12桁の復旧コードを入れてください。"));
        if (password.length < 8) throw new ShownError(t("新しいパスワードは8文字以上にしてください。"));
        await resetWithCode(email.trim(), code, password);
      }
    } catch (err) {
      setError(err instanceof ShownError ? err.message : toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "login" ? t("ログイン") : mode === "signup" ? t("新しく登録") : t("パスワードを決め直す");
  return (
    <AuthFrame
      sub={
        inviteCode
          ? inviteName
            ? tt("「{name}」に招待されています。登録かログインで、そのまま入れます。", { name: inviteName })
            : tt("招待されています。登録かログインで、そのまま入れます。")
          : undefined
      }
    >
      <h1 className="mb-4 text-[17px] font-bold text-ink">{title}</h1>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        {mode === "forgot" && (
          <div className="rounded-xl bg-canvas p-3.5">
            <p className="mb-2 text-[13px] font-bold text-ink">{t("次のどちらかのコードで戻せます")}</p>
            <Points
              items={[
                { icon: <KeyRound />, text: t("自分の復旧コード（12桁）") },
                { icon: <Users />, text: t("メンバーに出してもらう再設定コード（6桁・30分）") },
              ]}
            />
          </div>
        )}
        {mode === "signup" && (
          <Field label={t("表示名")} htmlFor="name" hint={t("グループのメンバーに表示されます")}>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="nickname" required />
          </Field>
        )}
        <Field label={t("メールアドレス")} htmlFor="email">
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </Field>
        {mode === "forgot" && (
          <Field label={t("コード")} htmlFor="code" hint={t("6桁か12桁")}>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code.length > 6 ? groupDigits(code) : code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 12))}
              className="text-center text-lg font-bold tracking-[0.2em] num"
              required
            />
          </Field>
        )}
        <Field
          label={mode === "forgot" ? t("新しいパスワード") : t("パスワード")}
          htmlFor="password"
          hint={mode !== "login" ? t("8文字以上") : undefined}
        >
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={mode === "login" ? undefined : 8}
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {mode === "login" ? (
            t("ログイン")
          ) : mode === "signup" ? (
            t("登録してはじめる")
          ) : (
            <>
              <KeyRound /> {t("パスワードを決め直す")}
            </>
          )}
        </Button>
      </form>
      <div className="mt-3 text-center text-[13px]">
        {mode !== "login" && (
          <button className="block min-h-11 w-full font-semibold text-brand-700" onClick={() => setMode("login")}>
            {t("登録済みの方はログイン")}
          </button>
        )}
        {mode !== "signup" && (
          <button className="block min-h-11 w-full font-semibold text-brand-700" onClick={() => setMode("signup")}>
            {t("はじめての方は新しく登録")}
          </button>
        )}
        {mode === "login" && (
          <button className="block min-h-11 w-full text-muted" onClick={() => setMode("forgot")}>
            {t("パスワードを忘れたとき")}
          </button>
        )}
      </div>
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const { clearRecovery } = useStore();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError(t("パスワードは8文字以上にしてください。"));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(toMessage(error));
    clearRecovery();
  }
  return (
    <AuthFrame>
      <h1 className="mb-4 text-[17px] font-bold text-ink">{t("新しいパスワード")}</h1>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t("新しいパスワード")} htmlFor="np" hint={t("8文字以上")}>
          <Input id="np" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t("保存してはじめる")}
        </Button>
      </form>
    </AuthFrame>
  );
}
