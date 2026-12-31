import { Fragment, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, ChevronRight, Clock, Repeat } from "lucide-react";
import { CategoryBadge, Money, PersonAvatar } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { SPLIT_METHODS } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { formatMoney } from "@/lib/money";
import { useHouse } from "@/lib/store";
import type { Currency, Expense, Transfer } from "@/lib/types";
import { cn, expenseTitle } from "@/lib/utils";

import { dot, t } from "@/lib/i18n";
export function ExpenseRow({ e, showDate, inClosing }: { e: Expense; showDate?: boolean; inClosing?: boolean }) {
  const { me, nameOf } = useHouse();
  const date = showDate ? <span className="whitespace-nowrap">{formatDate(e.spent_on)}</span> : null;
  if (e.kind === "transfer") {
    const to = e.expense_shares[0]?.user_id ?? "";
    // 自分の目線で書く（「みくから返済」「さくらに返済」）
    const title =
      to === me ? t("{name}から返済", { name: nameOf(e.paid_by) }) : e.paid_by === me ? t("{name}に返済", { name: nameOf(to) }) : `${nameOf(e.paid_by)} → ${nameOf(to)}`;
    return (
      <button onClick={() => navigate(`/edit/${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700" aria-hidden>
          <ArrowRight className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[14px] font-semibold leading-snug text-ink">{title}</p>
          <p className="mt-0.5 break-words text-[12px] leading-[1.5] text-muted">
            {date}
            {date && dot()}
            {t("返済")}
            {e.memo && `${dot()}${e.memo}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Money value={e.amount} currency={e.currency} className="block text-[15px] font-bold text-ink" />
          {e.closing_id && !inClosing && <Badge className="mt-0.5">{t("精算済み")}</Badge>}
        </div>
      </button>
    );
  }
  const targets = e.expense_shares.filter((s) => s.share > 0).map((s) => s.user_id);
  const n = targets.length;
  const mine = e.expense_shares.find((s) => s.user_id === me)?.share ?? 0;
  // 2行目：誰がいくら払い、誰で割ったか（総額はここに。右の列は「自分にとっていくらか」）
  const paid = t("{name}が{amount}払った", { name: nameOf(e.paid_by), amount: formatMoney(e.amount, { currency: e.currency }) });
  const how =
    n === 1 && targets[0] === e.paid_by
      ? t("個人の支出")
      : n === 1
        ? t("{name}の分", { name: nameOf(targets[0]) })
        : t("{0}人で{1}", { 0: n, 1: SPLIT_METHODS[e.split_method].label });
  const parts: ReactNode[] = date ? [date, paid, how] : [paid, how];
  // 右の列：自分の貸し・借り（Splitwise と同じ考え方）。関係ない記録は「対象外」
  const lent = e.paid_by === me ? e.amount - mine : 0;
  const impact =
    e.paid_by === me && lent > 0
      ? { label: t("貸し"), value: lent, cls: e.closing_id ? "text-ink-soft" : "text-plus" }
      : e.paid_by !== me && mine > 0
        ? { label: t("借り"), value: mine, cls: e.closing_id ? "text-ink-soft" : "text-minus" }
        : null;
  return (
    <button onClick={() => navigate(`/edit/${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
      <CategoryBadge category={e.category} />
      <div className="min-w-0 flex-1">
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
        {impact ? (
          <>
            <span className={cn("block text-[11.5px] font-semibold leading-tight", impact.cls)}>{impact.label}</span>
            <Money value={impact.value} currency={e.currency} className={cn("block text-[15px] font-bold", impact.cls)} />
          </>
        ) : (
          <span className="block text-[12px] text-muted">{e.paid_by === me ? t("自分だけ") : t("対象外")}</span>
        )}
        {e.closing_id && !inClosing && <Badge className="mt-1">{t("精算済み")}</Badge>}
      </div>
    </button>
  );
}

/** 精算方法の1行：「けんた → 自分　¥28,992」（Walica の「精算方法」と同じ形） */
export function PairLine({
  from,
  to,
  amount,
  size = 28,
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
  const { me, person, nameOf } = useHouse();
  const mine = from === me || to === me;
  return (
    <>
      {mine ? (
        <PersonAvatar p={person(from === me ? to : from)} size={size + 4} />
      ) : (
        <span className="flex shrink-0 items-center gap-1">
          <PersonAvatar p={person(from)} size={size} />
          <ArrowRight className="size-3.5 text-muted" />
          <PersonAvatar p={person(to)} size={size} />
        </span>
      )}
      <span className={cn("min-w-0 flex-1 break-words font-semibold leading-snug text-ink", big ? "text-[14px]" : "text-[13px]")}>
        {to === me ? t("{name}から受け取る", { name: nameOf(from) }) : from === me ? t("{name}に払う", { name: nameOf(to) }) : `${nameOf(from)} → ${nameOf(to)}`}
      </span>
      <Money dual value={amount} currency={currency} className={cn("shrink-0 text-right font-extrabold text-ink", big ? "text-[17px]" : "text-[15px]")} />
    </>
  );
}

/**
 * 精算で決まった支払い1件。自分の目線の言葉で出す（「けんたから受け取る」「さくらに払う」）。
 * 状態と押せるボタンが食い違わないようにする（受け取る側に「未払い」と出しながら「受け取った」を出さない）。
 */
export function TransferRow({ t: tr, linkToClosing = true }: { t: Transfer; linkToClosing?: boolean }) {
  const { me, call, offline, data, person, nameOf } = useHouse();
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
  const toMe = tr.to_user === me;
  const fromMe = tr.from_user === me;
  const title = toMe
    ? t("{name}から受け取る", { name: nameOf(tr.from_user) })
    : fromMe
      ? t("{name}に払う", { name: nameOf(tr.to_user) })
      : `${nameOf(tr.from_user)} → ${nameOf(tr.to_user)}`;
  const chip =
    status === "done" ? (
      <Badge tone="brand">
        <Check className="size-3" /> {t("完了")}
      </Badge>
    ) : status === "sent" ? (
      <Badge tone="info">
        <Clock className="size-3" /> {toMe ? t("払ったと連絡あり") : t("確認待ち")}
      </Badge>
    ) : (
      <Badge tone="warn">{toMe ? t("受け取り待ち") : t("未払い")}</Badge>
    );
  const head = (
    <>
      {toMe || fromMe ? (
        <PersonAvatar p={person(toMe ? tr.from_user : tr.to_user)} size={36} />
      ) : (
        <span className="flex shrink-0 items-center gap-1">
          <PersonAvatar p={person(tr.from_user)} size={28} />
          <ArrowRight className="size-3.5 text-muted" />
          <PersonAvatar p={person(tr.to_user)} size={28} />
        </span>
      )}
      <span className="min-w-0 flex-1 break-words text-left text-[14px] font-bold leading-snug text-ink">{title}</span>
      <Money dual value={tr.amount} currency={tr.currency} className="shrink-0 text-right text-[17px] font-extrabold text-ink" />
    </>
  );
  return (
    <div className={cn("rounded-2xl border border-line p-3.5", status === "done" ? "bg-canvas/50" : "bg-white")}>
      {linkToClosing ? (
        <button onClick={() => navigate(`/closing/${tr.closing_id}`)} className="flex w-full items-center gap-2.5">
          {head}
          <span className="sr-only">{t("第{0}回の精算を見る", { 0: seq ?? "" })}</span>
        </button>
      ) : (
        <div className="flex items-center gap-2.5">{head}</div>
      )}
      <div className="mt-2.5 flex min-h-9 flex-wrap items-center justify-between gap-2">
        {chip}
        <div className="ml-auto flex gap-1.5">
          {fromMe && status === "todo" && (
            <Button size="sm" onClick={() => act("sent", t("「払った」にしました"))} loading={busy} disabled={offline}>
              {t("払った")}
            </Button>
          )}
          {fromMe && status === "sent" && (
            <Button size="sm" variant="ghost" onClick={() => act("unsent", t("「払った」を取り消しました"))} loading={busy} disabled={offline}>
              {t("取り消す")}
            </Button>
          )}
          {toMe && status !== "done" && (
            <Button size="sm" onClick={() => act("received", t("受け取りを記録しました"))} loading={busy} disabled={offline}>
              {t("受け取った")}
            </Button>
          )}
          {toMe && status === "done" && (
            <Button size="sm" variant="ghost" onClick={() => act("unreceived", t("受け取りを取り消しました"))} loading={busy} disabled={offline}>
              {t("取り消す")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * メンバーの残高（Tricount と同じ形）。名前と金額は1行、その下に左右へ伸びるバー（受け取る人は右へ緑、払う人は左へ赤）。
 * 払った額・負担などの内訳は、行を押すと開く（常に出すと狭い画面で重なるため）。
 */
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
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
  return (
    <div className="divide-y divide-line">
      {rows.map((r) => (
        <BalanceRow key={r.userId} r={r} max={max} linkable={linkable} currency={currency} />
      ))}
    </div>
  );
}

function BalanceRow({
  r,
  max,
  linkable,
  currency,
}: {
  r: { userId: string; paid: number; owed: number; transfer?: number; net: number };
  max: number;
  linkable: boolean;
  currency?: Currency;
}) {
  const { me, person, nameOf } = useHouse();
  const [open, setOpen] = useState(false);
  const width = `${Math.max(r.net === 0 ? 0 : 3, Math.round((Math.abs(r.net) / max) * 50))}%`;
  const money = (v: number) => formatMoney(v, { currency });
  return (
    <div className="py-3">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <PersonAvatar p={person(r.userId)} size={32} />
        <span className="min-w-0 flex-1 break-words text-[14px] font-bold leading-snug text-ink">{nameOf(r.userId)}</span>
        <span className="shrink-0 text-right">
          <Money value={r.net} sign tone="auto" currency={currency} className="block text-[16px] font-extrabold" />
          <span className="block text-[12px] leading-tight text-muted">
            {r.net > 0 ? t("受け取る") : r.net < 0 ? t("払う") : t("貸し借りなし")}
          </span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition", open && "rotate-180")} />
      </button>
      {/* 中央が0。受け取る人は右へ、払う人は左へ伸びる */}
      <div className="relative ml-11 mr-7 mt-2 h-2 rounded-full bg-[#edf1ee]" aria-hidden>
        <span className="absolute inset-y-[-2px] left-1/2 w-px bg-[#c9d2cd]" />
        {r.net > 0 && <span className="absolute inset-y-0 left-1/2 rounded-r-full bg-plus" style={{ width }} />}
        {r.net < 0 && <span className="absolute inset-y-0 right-1/2 rounded-l-full bg-minus" style={{ width }} />}
      </div>
      {open && (
        <div className="mt-3 rounded-xl bg-canvas px-3.5 py-2.5 text-[13px]">
          <dl className="space-y-1.5">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">{t("払った額")}</dt>
              <dd className="whitespace-nowrap font-semibold text-ink num">{money(r.paid)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">{t("負担額")}</dt>
              <dd className="whitespace-nowrap font-semibold text-ink num">{money(-r.owed)}</dd>
            </div>
            {r.transfer ? (
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">{r.transfer > 0 ? t("返済で払った") : t("返済で受け取った")}</dt>
                <dd className="whitespace-nowrap font-semibold text-ink num">{formatMoney(r.transfer, { currency, sign: true })}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5">
              <dt className="font-bold text-ink">{t("差し引き")}</dt>
              <dd className="whitespace-nowrap">
                <Money value={r.net} sign tone="auto" currency={currency} className="font-extrabold" />
              </dd>
            </div>
          </dl>
          {linkable && (
            <button onClick={() => navigate(`/expenses?who=${r.userId}`)} className="mt-1 flex min-h-10 w-full items-center gap-1 text-[12.5px] font-semibold text-brand-700">
              {r.userId === me ? t("自分の記録を見る") : t("{name}の記録を見る", { name: nameOf(r.userId) })}
              <ChevronRight className="ml-auto size-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
