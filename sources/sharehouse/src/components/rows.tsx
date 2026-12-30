import { ArrowRight, Check, Clock } from "lucide-react";
import { CategoryBadge, Money, PersonAvatar } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, SPLIT_METHODS } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { Expense, Transfer } from "@/lib/types";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function ExpenseRow({ e, showDate }: { e: Expense; showDate?: boolean }) {
  const { person, me } = useHouse();
  const n = e.expense_shares.filter((s) => s.share > 0).length;
  const mine = e.expense_shares.find((s) => s.user_id === me)?.share ?? 0;
  const who = n === 1 ? `${person(e.expense_shares.find((s) => s.share > 0)?.user_id ?? "").display_name}の個人立替` : `${n}人で${SPLIT_METHODS[e.split_method].label}`;
  return (
    <button onClick={() => navigate(`/edit/${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
      <CategoryBadge category={e.category} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-ink">{e.memo || CATEGORIES[e.category].label}</p>
        <p className="truncate text-[12px] text-muted">
          {showDate && `${formatDate(e.spent_on)}・`}
          {person(e.paid_by).display_name}が立替・{who}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <Money value={e.amount} className="block text-[15px] font-bold text-ink" />
        {e.closing_id ? (
          <Badge className="mt-0.5">精算済み</Badge>
        ) : (
          <span className="text-[11px] text-muted num">自分の分 {mine.toLocaleString("ja-JP")}円</span>
        )}
      </div>
    </button>
  );
}

/** 送金1件。払う人は「送金した」、受け取る人は「受け取った」を押す */
export function TransferRow({ t }: { t: Transfer }) {
  const { person, me, call, offline } = useHouse();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const act = async (action: string, msg: string) => {
    setBusy(true);
    try {
      await call("mark_transfer", { p_transfer: t.id, p_action: action });
      toast.success(msg);
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const status = t.received_at ? "done" : t.sent_at ? "sent" : "todo";
  return (
    <div className={cn("rounded-2xl border p-3.5", status === "done" ? "border-line bg-canvas/50" : "border-line bg-white")}>
      <div className="flex items-center gap-2">
        <PersonAvatar p={person(t.from_user)} size={30} />
        <span className="max-w-[5.5rem] truncate text-[13px] font-semibold text-ink">{person(t.from_user).display_name}</span>
        <ArrowRight className="size-4 shrink-0 text-muted" />
        <PersonAvatar p={person(t.to_user)} size={30} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{person(t.to_user).display_name}</span>
        <Money value={t.amount} className="text-[17px] font-extrabold text-ink" />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        {status === "done" ? (
          <Badge tone="brand">
            <Check className="size-3" /> 完了 {formatDateTime(t.received_at!)}
          </Badge>
        ) : status === "sent" ? (
          <Badge tone="info">
            <Clock className="size-3" /> 送金済み・受け取り待ち
          </Badge>
        ) : (
          <Badge tone="warn">未送金</Badge>
        )}
        <div className="flex gap-1.5">
          {me === t.from_user && status === "todo" && (
            <Button size="sm" onClick={() => act("sent", "送金済みにしました")} loading={busy} disabled={offline}>
              送金した
            </Button>
          )}
          {me === t.from_user && status === "sent" && (
            <Button size="sm" variant="ghost" onClick={() => act("unsent", "送金済みを取り消しました")} loading={busy} disabled={offline}>
              取り消す
            </Button>
          )}
          {me === t.to_user && status !== "done" && (
            <Button size="sm" onClick={() => act("received", "受け取りを記録しました")} loading={busy} disabled={offline}>
              受け取った
            </Button>
          )}
          {me === t.to_user && status === "done" && (
            <Button size="sm" variant="ghost" onClick={() => act("unreceived", "受け取りを取り消しました")} loading={busy} disabled={offline}>
              取り消す
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 精算シミュレーション：各人の立替・負担・差額 */
export function BalanceTable({ rows }: { rows: { userId: string; paid: number; owed: number; net: number }[] }) {
  const { person, me } = useHouse();
  return (
    <div className="divide-y divide-line">
      {rows.map((r) => (
        <div key={r.userId} className="flex items-center gap-3 py-3">
          <PersonAvatar p={person(r.userId)} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold text-ink">
              {person(r.userId).display_name}
              {r.userId === me && <span className="ml-1 text-[11px] font-normal text-muted">（自分）</span>}
            </p>
            <p className="text-[12px] text-muted num">
              立替 {r.paid.toLocaleString("ja-JP")}円・負担 {r.owed.toLocaleString("ja-JP")}円
            </p>
          </div>
          <div className="text-right">
            <Money value={r.net} sign tone="auto" className="block text-[17px] font-extrabold" />
            <span className="text-[11px] text-muted">{r.net > 0 ? "受け取る" : r.net < 0 ? "支払う" : "精算なし"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
