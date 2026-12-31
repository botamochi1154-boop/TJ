import { Fragment, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronRight, Clock, Repeat } from "lucide-react";
import { CategoryBadge, Money, PersonAvatar } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { SPLIT_METHODS } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { formatMoney } from "@/lib/money";
import { useHouse } from "@/lib/store";
import type { Currency, Expense, Transfer } from "@/lib/types";
import { cn, expenseTitle } from "@/lib/utils";

import { dot, t } from "@/lib/i18n";
export function ExpenseRow({ e, showDate }: { e: Expense; showDate?: boolean }) {
  const { me, nameOf } = useHouse();
  if (e.kind === "transfer") {
    const to = e.expense_shares[0]?.user_id ?? "";
    return (
      <button onClick={() => navigate(`/edit/${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700" aria-hidden>
          <ArrowRight className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          {/* 見切れないよう、名前も説明も折り返す */}
          <p className="break-words text-[14px] font-semibold leading-snug text-ink">
            {nameOf(e.paid_by)} → {nameOf(to)}
          </p>
          <p className="mt-0.5 break-words text-[12px] leading-[1.5] text-muted">
            {showDate && (
              <>
                <span className="whitespace-nowrap">{formatDate(e.spent_on)}</span>
                {dot()}
              </>
            )}
            {t("返済")}
            {e.memo && `${dot()}${e.memo}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Money value={e.amount} currency={e.currency} className="block text-[15px] font-bold text-ink" />
          {e.closing_id && <Badge className="mt-0.5">{t("精算済み")}</Badge>}
        </div>
      </button>
    );
  }
  const targets = e.expense_shares.filter((s) => s.share > 0).map((s) => s.user_id);
  const n = targets.length;
  const mine = e.expense_shares.find((s) => s.user_id === me)?.share ?? 0;
  // 1行目の説明：個人支出なら「〇〇が支払い・個人支出」（「立て替え」と「〇〇だけの支出」が並ぶと不自然なため）
  const parts: ReactNode[] =
    n === 1 && targets[0] === e.paid_by
      ? [t("{name}が支払い", { name: nameOf(e.paid_by) }), t("個人支出")]
      : n === 1
        ? [t("{name}が立て替え", { name: nameOf(e.paid_by) }), t("{name}の分", { name: nameOf(targets[0]) })]
        : [t("{name}が立て替え", { name: nameOf(e.paid_by) }), t("{0}人で{1}", { 0: n, 1: SPLIT_METHODS[e.split_method].label })];
  // 日付は途中で折り返さない（「12/30(水」と「)」に分かれないように）
  if (showDate) parts.splice(1, 0, <span className="whitespace-nowrap">{formatDate(e.spent_on)}</span>);
  return (
    <button onClick={() => navigate(`/edit/${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
      <CategoryBadge category={e.category} />
      <div className="min-w-0 flex-1">
        {/* 見切れないよう、タイトルは2行まで・説明は折り返す */}
        <p className="flex items-start gap-1 text-[14px] font-semibold leading-snug text-ink">
          {e.recurring_id && <Repeat className="mt-[3px] size-3.5 shrink-0 text-brand-600" aria-label={t("固定費")} />}
          <span className="min-w-0 break-words">{expenseTitle(e)}</span>
        </p>
        <p className="mt-0.5 break-words text-[12px] leading-[1.5] text-muted">
          {parts.map((x, i) => (
            <Fragment key={i}>
              {i > 0 && dot()}
              {x}
            </Fragment>
          ))}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <Money value={e.amount} currency={e.currency} className="block text-[15px] font-bold text-ink" />
        {e.closing_id ? (
          <Badge className="mt-0.5">{t("精算済み")}</Badge>
        ) : (
          // 狭い画面では「自分の分」と金額を2行に分けて、右の列を細くする（左のタイトルが途中で切れないように）
          <span className="flex max-w-16 flex-wrap justify-end gap-x-1 text-[12px] leading-[1.45] text-muted num min-[400px]:max-w-none">
            <span className="whitespace-nowrap">{t("自分の分")}</span>
            <span className="whitespace-nowrap">{formatMoney(mine, { currency: e.currency })}</span>
          </span>
        )}
      </div>
    </button>
  );
}

/** 「Aさん → Bさん  ¥1,000」。アイコンを並べ、名前はその下に1行で出す（狭い画面でも名前が潰れない） */
export function PairLine({
  from,
  to,
  amount,
  size = 26,
  big,
  currency,
}: {
  from: string;
  to: string;
  amount: number;
  size?: number;
  big?: boolean;
  currency?: Currency;
}) {
  const { person, nameOf } = useHouse();
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
        <span className="flex items-center gap-1.5">
          <PersonAvatar p={person(from)} size={size} />
          <ArrowRight className="size-3.5 shrink-0 text-muted" />
          <PersonAvatar p={person(to)} size={size} />
        </span>
        <span className={cn("break-words font-semibold leading-snug text-ink-soft", big ? "text-[13px]" : "text-[12px]")}>
          {nameOf(from)} → {nameOf(to)}
        </span>
      </span>
      <Money dual value={amount} currency={currency} className={cn("shrink-0 text-right font-extrabold text-ink", big ? "text-[17px]" : "text-[15px]")} />
    </>
  );
}

/** 送金1件。上の行をタップするとその精算回へ。払う人は「送金した」、受け取る人は「受け取った」を押す */
export function TransferRow({ t: tr, linkToClosing = true }: { t: Transfer; linkToClosing?: boolean }) {
  const { me, call, offline, data } = useHouse();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const act = async (action: string, msg: string) => {
    setBusy(true);
    try {
      await call("mark_transfer", { p_transfer: tr.id, p_action: action });
      toast.success(msg);
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const status = tr.received_at ? "done" : tr.sent_at ? "sent" : "todo";
  const seq = data.closings.find((c) => c.id === tr.closing_id)?.seq;
  const head = <PairLine from={tr.from_user} to={tr.to_user} amount={tr.amount} currency={tr.currency} size={30} big />;
  return (
    <div className={cn("rounded-2xl border p-3.5", status === "done" ? "border-line bg-canvas/50" : "border-line bg-white")}>
      {linkToClosing ? (
        <button
          onClick={() => navigate(`/closing/${tr.closing_id}`)}
          className="flex w-full items-center gap-2"
        >
          {head}
          {/* 読み上げの名前は「見えている文字＋補足」にする（WCAG 2.5.3） */}
          <span className="sr-only">{t("第{0}回の精算を見る", { 0: seq ?? "" })}</span>
          <ChevronRight className="size-4 shrink-0 text-line" />
        </button>
      ) : (
        <div className="flex items-center gap-2">{head}</div>
      )}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        {status === "done" ? (
          <Badge tone="brand">
            <Check className="size-3" /> {t("受け取り済み")} {formatDateTime(tr.received_at!)}
          </Badge>
        ) : status === "sent" ? (
          <Badge tone="info">
            <Clock className="size-3" /> {t("受け取り待ち")}
          </Badge>
        ) : (
          <Badge tone="warn">
            {t("未払い")}
            {linkToClosing && seq ? `${dot()}${t("第{n}回", { n: seq })}` : ""}
          </Badge>
        )}
        <div className="flex gap-1.5">
          {me === tr.from_user && status === "todo" && (
            <Button size="sm" onClick={() => act("sent", t("「払った」にしました"))} loading={busy} disabled={offline}>
              {t("払った")}
            </Button>
          )}
          {me === tr.from_user && status === "sent" && (
            <Button size="sm" variant="ghost" onClick={() => act("unsent", t("「払った」を取り消しました"))} loading={busy} disabled={offline}>
              {t("取り消す")}
            </Button>
          )}
          {me === tr.to_user && status !== "done" && (
            <Button size="sm" onClick={() => act("received", t("受け取りを記録しました"))} loading={busy} disabled={offline}>
              {t("受け取った")}
            </Button>
          )}
          {me === tr.to_user && status === "done" && (
            <Button size="sm" variant="ghost" onClick={() => act("unreceived", t("受け取りを取り消しました"))} loading={busy} disabled={offline}>
              {t("取り消す")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 各人の立替・負担・返金・差額。行をタップするとその人の支出一覧へ（linkable=false なら表示だけ） */
export function BalanceTable({
  rows,
  linkable = true,
  currency,
}: {
  rows: { userId: string; paid: number; owed: number; transfer?: number; net: number }[];
  linkable?: boolean;
  /** 過去の精算回など、いまのグループの通貨と違うかもしれないとき */
  currency?: Currency;
}) {
  const { person, nameOf } = useHouse();
  return (
    <div className="divide-y divide-line">
      {rows.map((r) => {
        const inner = (
          <>
            <PersonAvatar p={person(r.userId)} size={36} />
            <div className="min-w-0 flex-1 text-left">
              <p className="break-words text-[14px] font-bold leading-snug text-ink">
                {nameOf(r.userId)}
              </p>
              {/* 「立替 ¥75,000」などはひとかたまりで折り返す（金額だけ次の行に落ちないように） */}
              <p className="mt-0.5 flex flex-wrap gap-x-2.5 text-[12.5px] leading-[1.6] text-muted num">
                <span className="whitespace-nowrap">{t("立て替え {amount}", { amount: formatMoney(r.paid, { currency }) })}</span>
                <span className="whitespace-nowrap">{t("割り勘分 {amount}", { amount: formatMoney(r.owed, { currency }) })}</span>
                {r.transfer ? (
                  // 1行に収まらないほど長いとき（仏語など）だけ中で折り返し、右の列に重ならないようにする
                  <span className="min-w-0">
                    {r.transfer > 0
                      ? t("返した {amount}", { amount: formatMoney(r.transfer, { currency }) })
                      : t("返してもらった {amount}", { amount: formatMoney(-r.transfer, { currency }) })}
                  </span>
                ) : null}
              </p>
            </div>
            <div className="text-right">
              <Money dual value={r.net} sign tone="auto" currency={currency} className="block text-right text-[17px] font-extrabold" />
              <span className="text-[12px] text-muted">{r.net > 0 ? t("受け取る") : r.net < 0 ? t("支払う") : t("貸し借りなし")}</span>
            </div>
          </>
        );
        return linkable ? (
          <button
            key={r.userId}
            onClick={() => navigate(`/expenses?who=${r.userId}`)}
            className="flex w-full items-center gap-3 py-3"
            aria-label={t("{0}の支出を見る", { 0: nameOf(r.userId) })}
          >
            {inner}
          </button>
        ) : (
          <div key={r.userId} className="flex items-center gap-3 py-3">
            {inner}
          </div>
        );
      })}
    </div>
  );
}
