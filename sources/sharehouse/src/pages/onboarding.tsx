import { useEffect, useState, type FormEvent } from "react";
import { DoorOpen, House, LogOut } from "lucide-react";
import { Logo } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { supabase } from "@/lib/supabase";
import { useStore } from "@/lib/store";

export function OnboardingPage({ inviteCode }: { inviteCode?: string }) {
  const { call, profile } = useStore();
  const [houseName, setHouseName] = useState("");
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
      await call("create_house", { p_name: houseName });
      navigate("/settings", { replace: true });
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

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 py-10">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo />
        <p className="mt-3 text-[13px] text-muted">ようこそ、{profile?.display_name}。まず家を作るか、招待コードで入ります。</p>
      </div>
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-ink">
          <DoorOpen className="size-5 text-brand-600" /> 招待コードで入る
        </h2>
        <form onSubmit={join} className="space-y-3">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
            placeholder="8文字のコード"
            className="text-center text-lg font-bold tracking-[0.3em] num"
            aria-label="招待コード"
            autoCapitalize="characters"
          />
          {preview && (
            <p className="text-center text-[13px] text-ink-soft">
              「<b>{preview.house_name}</b>」{preview.is_full ? "は3人そろっています" : `（いま${preview.member_count}人）`}
            </p>
          )}
          <Button type="submit" className="w-full" loading={busy === "join"} disabled={code.trim().length !== 8 || preview?.is_full}>
            この家に入る
          </Button>
        </form>
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-ink">
          <House className="size-5 text-brand-600" /> 新しく家を作る
        </h2>
        <form onSubmit={create} className="space-y-3">
          <Field label="家の名前" htmlFor="hn" hint="あとから変えられます。作ったら招待コードを2人に送ります">
            <Input id="hn" value={houseName} onChange={(e) => setHouseName(e.target.value)} maxLength={40} placeholder="〇〇ハウス" required />
          </Field>
          <Button type="submit" variant="secondary" className="w-full" loading={busy === "create"}>
            家を作る
          </Button>
        </form>
      </Card>

      <button onClick={() => supabase.auth.signOut()} className="mx-auto mt-6 flex items-center gap-1.5 text-[13px] text-muted">
        <LogOut className="size-4" /> ログアウト
      </button>
    </div>
  );
}
