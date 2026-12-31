import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { STORAGE_PREFIX } from "@/lib/config";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { nw, tn } from "@/lib/phrase";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/ui/toast";

const KEY = `${STORAGE_PREFIX}seen-reset`;

function readSeen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

/**
 * 自分あての再設定コードがほかのメンバーに出されたら、本人のホームで知らせる。
 * 自分で頼んでいなければ、誰かがパスワードを変えようとしている可能性がある。
 */
export function ResetNotice() {
  const { data, refresh } = useHouse();
  const toast = useToast();
  const [seen, setSeen] = useState<string[]>(readSeen);
  const [busy, setBusy] = useState(false);
  // 前の版で端末に残したデータには resetEvents が無いことがある
  const fresh = (data.resetEvents ?? []).filter((e) => !seen.includes(e.id));
  if (!fresh.length) return null;
  const e = fresh[0];
  const name = e.issued_by_name ?? t("メンバー");
  const time = nw(formatDateTime(e.issued_at));
  const active = !e.used_at && !e.revoked_at && e.code_active !== false;
  const dismiss = () => {
    const next = [...seen, ...fresh.map((x) => x.id)];
    setSeen(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next.slice(-50)));
    } catch {
      // 保存できなくても、この画面では消える
    }
  };
  const toPassword = () => {
    dismiss();
    navigate("/settings?to=password");
  };
  const revoke = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("revoke_my_reset_code");
      if (error) throw error;
      dismiss();
      toast.success(t("無効にしました"));
      void refresh();
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Alert
      tone="warn"
      className="mb-4"
      title={e.used_at ? t("パスワードが変更されました") : t("再設定コードが発行されました")}
      action={
        <div className="flex flex-wrap gap-2">
          {active ? (
            <>
              <Button size="sm" onClick={revoke} loading={busy}>
                {t("無効にする")}
              </Button>
              <Button size="sm" variant="secondary" onClick={dismiss}>
                {t("自分で頼んだ")}
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="secondary" onClick={dismiss}>
                {e.used_at ? t("自分で頼んだ") : t("閉じる")}
              </Button>
              <Button size="sm" variant="outline" onClick={toPassword}>
                {t("パスワードを変更")}
              </Button>
            </>
          )}
        </div>
      }
    >
      {e.used_at
        ? tn("{name}が発行したコードで変更・{time}", { name, time })
        : active
          ? tn("{name}・{time}", { name, time })
          : tn("{name}・{time}（無効）", { name, time })}
    </Alert>
  );
}
