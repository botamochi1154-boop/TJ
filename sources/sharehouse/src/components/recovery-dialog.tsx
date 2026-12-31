import { useState } from "react";
import { Copy, EyeOff, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Points } from "@/components/bits";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { t } from "@/lib/i18n";
import { clearPendingRecovery, groupDigits, usePendingRecovery } from "@/lib/recovery";

/** 作ったばかりの復旧コードを1回だけ見せる（どの画面の上にも出る） */
export function RecoveryCodeDialog({ onDone }: { onDone?: () => void }) {
  const code = usePendingRecovery();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  if (!code) return null;
  const close = () => {
    clearPendingRecovery();
    setCopied(false);
    onDone?.();
  };
  return (
    <Dialog
      open
      // 閉じるともう見られないので、「保存しました」を押したときだけ閉じる
      dismissible={false}
      onClose={close}
      title={t("復旧コード")}
      description={t("パスワードを忘れたときに使います。表示は今だけです")}
      footer={<Button onClick={close}>{t("保存しました")}</Button>}
    >
      <div className="rounded-2xl bg-brand-50 px-4 py-5 text-center">
        <ShieldCheck className="mx-auto mb-2 size-6 text-brand-700" />
        <p className="select-all text-[24px] font-extrabold tracking-[0.08em] text-ink num" aria-label={code.split("").join(" ")}>
          {groupDigits(code)}
        </p>
      </div>
      <Button
        variant="outline"
        className="mt-3 w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            toast.success(t("コピーしました"));
          } catch {
            toast.error(t("コピーできませんでした。書き写してください"));
          }
        }}
      >
        <Copy /> {copied ? t("コピーしました") : t("コードをコピー")}
      </Button>
      <Points
        className="mt-4"
        items={[
          { icon: <Save />, text: t("パスワード管理アプリやメモに保存（スクショでもOK）") },
          { icon: <EyeOff />, text: t("人に見せない（パスワードを変えられてしまいます）") },
          { icon: <RefreshCw />, text: t("1回使うと無効。設定から作り直せます") },
        ]}
      />
    </Dialog>
  );
}
