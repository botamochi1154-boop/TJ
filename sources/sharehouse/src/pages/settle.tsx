import { useEffect, useState } from "react";
import { CalendarRange, ChevronDown, ChevronRight, CircleCheck, History, Lock, Send, Trash2, Undo2, Wallet } from "lucide-react";
import { Money, PageHeader, Points, SectionTitle } from "@/components/bits";
import { BalanceTable, ExpenseRow, PairLine, TransferRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { openBalances, planTransfers } from "@/lib/balance";
import { formatDate, formatDateTime } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/money";
import { navigate } from "@/lib/router";
import { supabase } from "@/lib/supabase";
import { CATEGORIES } from "@/lib/constants";
import { useHouse } from "@/lib/store";
import type { Expense } from "@/lib/types";

import { dot, t } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
export function SettlePage() {
  const { data, call, offline } = useHouse();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = data.expenses.filter((e) => !e.closing_id);
  const rows = openBalances(data.expenses, data.members);
  const plan = planTransfers(rows);
  const total = open.filter((e) => e.kind !== "transfer").reduce((s, e) => s + e.amount, 0);
  const dates = open.map((e) => e.spent_on).sort();
  const pending = data.transfers.filter((tr) => !tr.received_at);

  async function close() {
    setBusy(true);
    setError(null);
    try {
      const id = await call<string>("close_period", {
        p_house: data.house.id,
        p_expected_count: open.length,
        p_transfers: plan.map((tr) => ({ from: tr.from, to: tr.to, amount: tr.amount })),
      });
      toast.success(t("精算しました"));
      setConfirm(false);
      navigate(`/closing/${id}`);
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title={t("精算")} />
      {pending.length > 0 && (
        <>
          <SectionTitle>{t("支払い待ち")}</SectionTitle>
          <div className="space-y-2">
            {pending.map((tr) => (
              <TransferRow key={tr.id} t={tr} />
            ))}
          </div>
        </>
      )}
      <SectionTitle>{tt("精算前の記録 {n}件", { n: open.length })}</SectionTitle>
      <Card className="px-5 pb-5 pt-3">
        {open.length === 0 ? (
          <EmptyState
            icon={<CircleCheck />}
            title={t("精算前の記録はありません")}
          />
        ) : (
          <>
            {/* 答え（誰が誰にいくら）を先に。一人ずつの内訳は畳んでおく */}
            <p className="pt-1 text-[13px] font-semibold text-ink-soft">
              {plan.length === 0 ? tt("貸し借りはありません") : t("支払い {n}件", { n: plan.length })}
            </p>
            <div className="mt-1 divide-y divide-line">
              {plan.map((tr) => (
                <div key={`${tr.from}-${tr.to}`} className="flex items-center gap-2 py-2.5">
                  <PairLine from={tr.from} to={tr.to} amount={tr.amount} big />
                </div>
              ))}
            </div>
            {/* 払う人がいないときは、強いボタンにしない（記録を精算済みにするだけ） */}
            <Button
              size="lg"
              variant={plan.length ? "primary" : "outline"}
              className="mt-3 w-full"
              onClick={() => setConfirm(true)}
              disabled={offline}
            >
              <Lock /> {plan.length ? t("精算する") : t("精算済みにする")}
            </Button>
            {plan.length > 0 && (
              <button
                onClick={() => navigate("/new?mode=transfer")}
                className="mx-auto mt-1 flex min-h-11 items-center gap-1 rounded-lg px-3 text-[12.5px] font-semibold text-brand-700"
              >
                {t("返済を記録")}
                <ChevronRight className="size-4" />
              </button>
            )}
            <details className="group mt-2 rounded-xl bg-canvas">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 px-3.5 text-[13px] font-semibold text-ink-soft [&::-webkit-details-marker]:hidden">
                {t("内訳")}
                <ChevronDown className="ml-auto size-4 text-muted transition group-open:rotate-180" />
              </summary>
              <div className="px-3.5 pb-2">
                <BalanceTable rows={rows} />
              </div>
            </details>
          </>
        )}
      </Card>
      <SectionTitle>
        <span className="inline-flex items-center gap-1">
          <History className="size-3.5" /> {t("これまでの精算")}
        </span>
      </SectionTitle>
      {data.closings.length === 0 ? (
        <p className="px-1 text-[13px] text-muted">{t("まだありません")}</p>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {data.closings.map((c) => {
            const ts = data.transfers.filter((tr) => tr.closing_id === c.id);
            const left = ts.filter((tr) => !tr.received_at).length;
            return (
              <button
                key={c.id}
                onClick={() => navigate(`/closing/${c.id}`)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-[13px] font-extrabold text-brand-700">
                  {c.seq}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-ink">
                    {t("第{n}回", { n: c.seq })} <span className="whitespace-nowrap text-[12.5px] font-normal text-muted">{formatDateTime(c.closed_at)}</span>
                  </p>
                  <p className="text-[12px] text-muted">
                    {t("{from}〜{to}", { from: formatDate(c.period_from), to: formatDate(c.period_to) })}
                    {dot()}
                    {t("{n}件", { n: c.expense_count })}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <Money value={c.total} currency={c.currency} className="block text-[14px] font-bold text-ink" />
                  {left ? <Badge tone="warn">{t("支払い待ち {n}", { n: left })}</Badge> : <Badge tone="brand">{t("受け取り済み")}</Badge>}
                </div>
              </button>
            );
          })}
        </Card>
      )}
      <DeletionLogList />
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("精算しますか？")}
        description={t("精算後は記録を変更できません")}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              {t("やめる")}
            </Button>
            <Button onClick={close} loading={busy}>
              {t("精算する")}
            </Button>
          </>
        }
      >
        <Points
          items={[
            {
              icon: <CalendarRange />,
              text: t("{from}〜{to}の{n}件", {
                from: dates.length ? formatDate(dates[0]) : "",
                to: dates.length ? formatDate(dates[dates.length - 1]) : "",
                n: open.length,
              }),
            },
            { icon: <Wallet />, text: t("立て替え合計 {total}", { total: formatMoney(total) }) },
            { icon: <Send />, text: t("支払い {n}件", { n: plan.length }) },
          ]}
        />
        {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
      </Dialog>
    </div>
  );
}

/** 削除・取り消しの記録：支出・直接返した記録の削除と、締めの取り消しを、誰が・いつ（新しい順） */
function DeletionLogList() {
  const { data, person } = useHouse();
  const [all, setAll] = useState(false);
  // 前の版で端末に残したデータには reopens が無いことがある
  const rows = [
    ...data.deletions.map((d) => ({ at: d.deleted_at, d, r: null })),
    ...(data.reopens ?? []).map((r) => ({ at: r.reopened_at, d: null, r })),
  ].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
  if (!rows.length) return null;
  const list = all ? rows : rows.slice(0, 5);
  const who = (id: string | null) => (id ? person(id).display_name : t("退去した人"));
  return (
    <>
      <SectionTitle>
        <span className="inline-flex items-center gap-1">
          <Trash2 className="size-3.5" /> {t("削除・取り消しの記録")}
        </span>
      </SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {list.map(({ d, r }) =>
          r ? (
            <div key={r.id} className="flex items-start gap-3 px-4 py-3">
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-warn-soft text-warn">
                <Undo2 className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold leading-[1.5] text-ink">{t("第{n}回の精算を取り消し", { n: r.seq })}</p>
                <p className="mt-0.5 text-[12px] leading-[1.6] text-muted">
                  {tt("{name}が{time}に取り消し", { name: who(r.reopened_by), time: formatDateTime(r.reopened_at) })}
                  {dot()}
                  {t("{n}件は精算前に戻りました", { n: r.expense_count })}
                </p>
              </div>
              <Money value={r.total} currency={r.currency} className="shrink-0 text-[14px] font-bold text-muted" />
            </div>
          ) : d ? (
            <div key={d.id} className="flex items-start gap-3 px-4 py-3">
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-minus-soft text-minus">
                <Trash2 className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold leading-[1.5] text-ink">
                  {d.kind === "transfer"
                    ? tt("返済：{from} → {to}", { from: d.paid_by ? person(d.paid_by).display_name : "?", to: d.to_user ? person(d.to_user).display_name : "?" })
                    : d.memo || CATEGORIES[d.category].label}
                </p>
                <p className="mt-0.5 text-[12px] leading-[1.6] text-muted">
                  {tt("{name}が{time}に削除", { name: who(d.deleted_by), time: formatDateTime(d.deleted_at) })}
                  {d.kind === "expense" && d.paid_by ? (
                    <>
                      {dot()}
                      {t("{date}・{name}が立て替え", { date: formatDate(d.spent_on), name: person(d.paid_by).display_name })}
                    </>
                  ) : null}
                </p>
              </div>
              <Money value={d.amount} currency={d.currency} className="shrink-0 text-[14px] font-bold text-muted" />
            </div>
          ) : null,
        )}
        {rows.length > 5 && (
          <button className="min-h-11 w-full px-4 py-3 text-center text-[13px] font-semibold text-brand-700" onClick={() => setAll(!all)}>
            {all ? t("たたむ") : t("すべて見る（{n}件）", { n: rows.length })}
          </button>
        )}
      </Card>
    </>
  );
}

export function ClosingPage({ id }: { id: string }) {
  const { data, person, call, offline } = useHouse();
  const toast = useToast();
  const closing = data.closings.find((c) => c.id === id);
  const [items, setItems] = useState<Expense[] | null>(null);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [reopening, setReopening] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase
      .from("expenses")
      .select("*, expense_shares(*)")
      .eq("closing_id", id)
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false })
      .then(({ data: rows }) => alive && setItems((rows as Expense[] | null) ?? []));
    return () => {
      alive = false;
    };
  }, [id, closing?.expense_count]);

  if (!closing) {
    return (
      <>
        <PageHeader title={t("精算")} back="/settle" />
        <Alert tone="warn">{tt("この精算は見つかりませんでした。")}</Alert>
      </>
    );
  }
  const ts = data.transfers.filter((tr) => tr.closing_id === id);
  const rows = closing.summary.map((s) => ({ userId: s.user_id, paid: s.paid, owed: s.owed, transfer: s.transfer ?? 0, net: s.net }));
  // 取り消せるのは：いちばん新しい締め・送金がまだ1件も済んでいない・その後の未精算がない・通貨を変えていない（DB でも同じ条件）
  const latest = Math.max(...data.closings.map((c) => c.seq)) === closing.seq;
  const canReopen =
    latest &&
    ts.every((tr) => !tr.sent_at && !tr.received_at) &&
    !data.expenses.some((e) => !e.closing_id) &&
    closing.currency === data.house.currency;
  return (
    <div>
      <PageHeader title={t("第{0}回の精算", { 0: closing.seq })} back="/settle" />
      <Card className="p-5">
        <p className="text-[12px] text-muted">
          {tt("{time}に{name}が精算しました", { time: formatDateTime(closing.closed_at), name: person(closing.closed_by).display_name })}
        </p>
        <div className="mt-1 flex items-baseline justify-between">
          <p className="text-[13px] text-ink-soft">
            {t("{from}〜{to}", { from: formatDate(closing.period_from), to: formatDate(closing.period_to) })}
            {dot()}
            {t("{n}件", { n: closing.expense_count })}
          </p>
          <Money dual value={closing.total} currency={closing.currency} className="text-right text-[20px] font-extrabold text-ink" />
        </div>
        <div className="mt-2 border-t border-line">
          <BalanceTable rows={rows} linkable={false} currency={closing.currency} />
        </div>
      </Card>
      <SectionTitle>{t("支払い")}</SectionTitle>
      {ts.length === 0 ? (
        <p className="px-1 text-[13px] text-muted">{t("払う人はいませんでした。")}</p>
      ) : (
        <div className="space-y-2">
          {ts.map((tr) => (
            <TransferRow key={tr.id} t={tr} linkToClosing={false} />
          ))}
        </div>
      )}
      {canReopen && (
        <Button variant="outline" className="mt-4 w-full" disabled={offline} onClick={() => setConfirmReopen(true)}>
          <Undo2 /> {t("この精算を取り消す")}
        </Button>
      )}
      <Dialog
        open={confirmReopen}
        onClose={() => setConfirmReopen(false)}
        title={t("この精算を取り消しますか？")}
        description={tt("記録は精算前に戻ります")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReopen(false)}>
              {t("やめる")}
            </Button>
            <Button
              variant="danger"
              loading={reopening}
              onClick={async () => {
                setReopening(true);
                try {
                  await call("reopen_closing", { p_closing: id });
                  toast.success(t("精算を取り消しました"));
                  navigate("/settle", { replace: true });
                } catch (err) {
                  toast.error(toMessage(err));
                } finally {
                  setReopening(false);
                  setConfirmReopen(false);
                }
              }}
            >
              {t("取り消す")}
            </Button>
          </>
        }
      />
      <SectionTitle>{t("含まれる記録")}</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {items === null ? (
          <p className="px-4 py-6 text-center text-[13px] text-muted">{t("読み込み中…")}</p>
        ) : (
          items.map((e) => <ExpenseRow key={e.id} e={e} showDate />)
        )}
      </Card>
    </div>
  );
}
