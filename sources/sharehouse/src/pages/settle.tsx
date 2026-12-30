import { useEffect, useState } from "react";
import { CircleCheck, History, Lock, Trash2 } from "lucide-react";
import { Money, PageHeader, SectionTitle } from "@/components/bits";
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
  const { data, person, call, offline } = useHouse();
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
      toast.success(t("締めました。送金をしたら「送金した」を押してください"));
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
          <SectionTitle>{t("送金待ち")}</SectionTitle>
          <div className="space-y-2">
            {pending.map((tr) => (
              <TransferRow key={tr.id} t={tr} />
            ))}
          </div>
        </>
      )}
      <SectionTitle>{tt("精算シミュレーション（未精算 {n}件）", { n: open.length })}</SectionTitle>
      <Card className="px-5 pb-5 pt-3">
        {open.length === 0 ? (
          <EmptyState
            icon={<CircleCheck />}
            title={t("未精算の記録はありません")}
            description={t("立て替えを記録すると、ここに誰が誰にいくら払えばよいかが出ます。")}
          />
        ) : (
          <>
            <BalanceTable rows={rows} />
            <div className="mt-2 rounded-xl bg-canvas p-3.5">
              <p className="mb-2 text-[12px] font-semibold text-ink-soft">
                {plan.length === 0 ? tt("送金は不要です（全員の差額が0）") : t("必要な送金は{n}回だけ", { n: plan.length })}
              </p>
              {plan.map((tr) => (
                <button
                  key={`${tr.from}-${tr.to}`}
                  onClick={() => navigate(`/new?mode=transfer&from=${tr.from}&to=${tr.to}&amount=${tr.amount}`)}
                  className="flex w-full items-center gap-2 py-1.5 text-left"
                  aria-label={t("{0}から{1}への返金を記録", { 0: person(tr.from).display_name, 1: person(tr.to).display_name })}
                >
                  <PairLine from={tr.from} to={tr.to} amount={tr.amount} big />
                </button>
              ))}
              {plan.length > 0 && (
                <p className="mt-1 text-[11px] text-muted">{tt("締めずに先に払ったときは、行をタップすると返金として記録できます。")}</p>
              )}
            </div>
            <Button size="lg" className="mt-4 w-full" onClick={() => setConfirm(true)} disabled={offline}>
              <Lock /> {t("ここまでで締める")}
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted">{tt("締めると、この内容で確定して残高は0から再スタートします。")}</p>
          </>
        )}
      </Card>
      <SectionTitle>
        <span className="inline-flex items-center gap-1">
          <History className="size-3.5" /> {t("精算の履歴")}
        </span>
      </SectionTitle>
      {data.closings.length === 0 ? (
        <p className="px-1 text-[13px] text-muted">{t("まだ精算していません。")}</p>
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
                  <p className="text-[14px] font-semibold text-ink">{t("第{n}回（{time}）", { n: c.seq, time: formatDateTime(c.closed_at) })}</p>
                  <p className="text-[12px] text-muted">
                    {t("{from}〜{to}", { from: formatDate(c.period_from), to: formatDate(c.period_to) })}
                    {dot()}
                    {t("{n}件", { n: c.expense_count })}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <Money value={c.total} currency={c.currency} className="block text-[14px] font-bold text-ink" />
                  {left ? <Badge tone="warn">{t("送金待ち {n}", { n: left })}</Badge> : <Badge tone="brand">{t("完了")}</Badge>}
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
        title={t("ここまでで締めますか？")}
        description={t(
          "{from}〜{to}の{n}件（立て替え合計 {total}）を精算済みにします。締めた記録は変更できなくなり、履歴に残ります。送金は{count}回です。",
          {
            from: dates.length ? formatDate(dates[0]) : "",
            to: dates.length ? formatDate(dates[dates.length - 1]) : "",
            n: open.length,
            total: formatMoney(total),
            count: plan.length,
          },
        )}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              {t("やめる")}
            </Button>
            <Button onClick={close} loading={busy}>
              {t("締める")}
            </Button>
          </>
        }
      >
        {error && <Alert tone="danger">{error}</Alert>}
      </Dialog>
    </div>
  );
}

/** 削除の記録：支出・返金を誰が・いつ・何を消したか（新しい順） */
function DeletionLogList() {
  const { data, person } = useHouse();
  const [all, setAll] = useState(false);
  if (!data.deletions.length) return null;
  const list = all ? data.deletions : data.deletions.slice(0, 5);
  return (
    <>
      <SectionTitle>
        <span className="inline-flex items-center gap-1">
          <Trash2 className="size-3.5" /> {t("削除の記録")}
        </span>
      </SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {list.map((d) => (
          <div key={d.id} className="flex items-start gap-3 px-4 py-3">
            <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-minus-soft text-minus">
              <Trash2 className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold leading-[1.5] text-ink">
                {d.kind === "transfer"
                  ? t("返金：{from} → {to}", { from: d.paid_by ? person(d.paid_by).display_name : "?", to: d.to_user ? person(d.to_user).display_name : "?" })
                  : d.memo || CATEGORIES[d.category].label}
              </p>
              <p className="mt-0.5 text-[12px] leading-[1.6] text-muted">
                {tt("{name}が{time}に削除", {
                  name: d.deleted_by ? person(d.deleted_by).display_name : t("退去した人"),
                  time: formatDateTime(d.deleted_at),
                })}
                {d.kind === "expense" && d.paid_by ? (
                  <>
                    {dot()}
                    {t("{date}・{name}が立替", { date: formatDate(d.spent_on), name: person(d.paid_by).display_name })}
                  </>
                ) : null}
              </p>
            </div>
            <Money value={d.amount} currency={d.currency} className="shrink-0 text-[14px] font-bold text-muted line-through" />
          </div>
        ))}
        {data.deletions.length > 5 && (
          <button className="w-full px-4 py-3 text-center text-[13px] font-semibold text-brand-700" onClick={() => setAll(!all)}>
            {all ? t("たたむ") : t("すべて見る（{n}件）", { n: data.deletions.length })}
          </button>
        )}
      </Card>
    </>
  );
}

export function ClosingPage({ id }: { id: string }) {
  const { data, person } = useHouse();
  const closing = data.closings.find((c) => c.id === id);
  const [items, setItems] = useState<Expense[] | null>(null);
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
  return (
    <div>
      <PageHeader title={t("第{0}回の精算", { 0: closing.seq })} back="/settle" />
      <Card className="p-5">
        <p className="text-[12px] text-muted">
          {tt("{time}に{name}が締めました", { time: formatDateTime(closing.closed_at), name: person(closing.closed_by).display_name })}
        </p>
        <div className="mt-1 flex items-baseline justify-between">
          <p className="text-[13px] text-ink-soft">
            {t("{from}〜{to}", { from: formatDate(closing.period_from), to: formatDate(closing.period_to) })}
            {dot()}
            {t("{n}件", { n: closing.expense_count })}
          </p>
          <Money value={closing.total} currency={closing.currency} className="text-[20px] font-extrabold text-ink" />
        </div>
        <div className="mt-2 border-t border-line">
          <BalanceTable rows={rows} linkable={false} currency={closing.currency} />
        </div>
      </Card>
      <SectionTitle>{t("送金")}</SectionTitle>
      {ts.length === 0 ? (
        <p className="px-1 text-[13px] text-muted">{t("送金は不要でした。")}</p>
      ) : (
        <div className="space-y-2">
          {ts.map((tr) => (
            <TransferRow key={tr.id} t={tr} linkToClosing={false} />
          ))}
        </div>
      )}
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
