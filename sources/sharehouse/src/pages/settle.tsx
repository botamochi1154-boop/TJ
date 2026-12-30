import { useEffect, useState } from "react";
import { ArrowRight, CircleCheck, History, Lock } from "lucide-react";
import { Money, PageHeader, PersonAvatar, SectionTitle } from "@/components/bits";
import { BalanceTable, ExpenseRow, TransferRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { openBalances, planTransfers } from "@/lib/balance";
import { formatDate, formatDateTime } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { navigate } from "@/lib/router";
import { supabase } from "@/lib/supabase";
import { useHouse } from "@/lib/store";
import type { Expense } from "@/lib/types";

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
  const pending = data.transfers.filter((t) => !t.received_at);

  async function close() {
    setBusy(true);
    setError(null);
    try {
      const id = await call<string>("close_period", {
        p_house: data.house.id,
        p_expected_count: open.length,
        p_transfers: plan.map((t) => ({ from: t.from, to: t.to, amount: t.amount })),
      });
      toast.success("締めました。送金をしたら「送金した」を押してください");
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
      <PageHeader title="精算" />
      {pending.length > 0 && (
        <>
          <SectionTitle>送金待ち</SectionTitle>
          <div className="space-y-2">
            {pending.map((t) => (
              <TransferRow key={t.id} t={t} />
            ))}
          </div>
        </>
      )}

      <SectionTitle>精算シミュレーション（未精算 {open.length}件）</SectionTitle>
      <Card className="px-5 pb-5 pt-3">
        {open.length === 0 ? (
          <EmptyState icon={<CircleCheck />} title="未精算の記録はありません" description="立て替えを記録すると、ここに誰が誰にいくら払えばよいかが出ます。" />
        ) : (
          <>
            <BalanceTable rows={rows} />
            <div className="mt-2 rounded-xl bg-canvas p-3.5">
              <p className="mb-2 text-[12px] font-semibold text-ink-soft">
                {plan.length === 0 ? "送金は不要です（全員の差額が0円）" : `必要な送金は${plan.length}回だけ`}
              </p>
              {plan.map((t) => (
                <button
                  key={`${t.from}-${t.to}`}
                  onClick={() => navigate(`/new?mode=transfer&from=${t.from}&to=${t.to}&amount=${t.amount}`)}
                  className="flex w-full items-center gap-2 py-1.5 text-left"
                  aria-label={`${person(t.from).display_name}から${person(t.to).display_name}への返金を記録`}
                >
                  <PersonAvatar p={person(t.from)} size={26} />
                  <span className="text-[14px] font-semibold text-ink">{person(t.from).display_name}</span>
                  <ArrowRight className="size-4 text-muted" />
                  <PersonAvatar p={person(t.to)} size={26} />
                  <span className="flex-1 truncate text-[14px] font-semibold text-ink">{person(t.to).display_name}へ</span>
                  <Money value={t.amount} className="text-[16px] font-extrabold text-ink" />
                </button>
              ))}
              {plan.length > 0 && <p className="mt-1 text-[11px] text-muted">締めずに先に払ったときは、行をタップすると返金として記録できます。</p>}
            </div>
            <Button size="lg" className="mt-4 w-full" onClick={() => setConfirm(true)} disabled={offline}>
              <Lock /> ここまでで締める
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted">締めると、この内容で確定して残高は0から再スタートします。</p>
          </>
        )}
      </Card>

      <SectionTitle>
        <span className="inline-flex items-center gap-1">
          <History className="size-3.5" /> 精算の履歴
        </span>
      </SectionTitle>
      {data.closings.length === 0 ? (
        <p className="px-1 text-[13px] text-muted">まだ精算していません。</p>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {data.closings.map((c) => {
            const ts = data.transfers.filter((t) => t.closing_id === c.id);
            const left = ts.filter((t) => !t.received_at).length;
            return (
              <button key={c.id} onClick={() => navigate(`/closing/${c.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-[13px] font-extrabold text-brand-700">
                  {c.seq}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-ink">第{c.seq}回（{formatDateTime(c.closed_at)}）</p>
                  <p className="text-[12px] text-muted">
                    {formatDate(c.period_from)}〜{formatDate(c.period_to)}・{c.expense_count}件
                  </p>
                </div>
                <div className="text-right">
                  <Money value={c.total} className="block text-[14px] font-bold text-ink" />
                  {left ? <Badge tone="warn">送金待ち {left}</Badge> : <Badge tone="brand">完了</Badge>}
                </div>
              </button>
            );
          })}
        </Card>
      )}

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="ここまでで締めますか？"
        description={`${dates.length ? `${formatDate(dates[0])}〜${formatDate(dates[dates.length - 1])}の` : ""}${open.length}件（立て替え合計 ${total.toLocaleString("ja-JP")}円）を精算済みにします。締めた記録は変更できなくなり、履歴に残ります。送金は${plan.length}回です。`}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              やめる
            </Button>
            <Button onClick={close} loading={busy}>
              締める
            </Button>
          </>
        }
      >
        {error && <Alert tone="danger">{error}</Alert>}
      </Dialog>
    </div>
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
        <PageHeader title="精算" back="/settle" />
        <Alert tone="warn">この精算は見つかりませんでした。</Alert>
      </>
    );
  }
  const ts = data.transfers.filter((t) => t.closing_id === id);
  const rows = closing.summary.map((s) => ({ userId: s.user_id, paid: s.paid, owed: s.owed, transfer: s.transfer ?? 0, net: s.net }));
  return (
    <div>
      <PageHeader title={`第${closing.seq}回の精算`} back="/settle" />
      <Card className="p-5">
        <p className="text-[12px] text-muted">
          {formatDateTime(closing.closed_at)}に{person(closing.closed_by).display_name}が締めました
        </p>
        <div className="mt-1 flex items-baseline justify-between">
          <p className="text-[13px] text-ink-soft">
            {formatDate(closing.period_from)}〜{formatDate(closing.period_to)}・{closing.expense_count}件
          </p>
          <Money value={closing.total} className="text-[20px] font-extrabold text-ink" />
        </div>
        <div className="mt-2 border-t border-line">
          <BalanceTable rows={rows} linkable={false} />
        </div>
      </Card>

      <SectionTitle>送金</SectionTitle>
      {ts.length === 0 ? (
        <p className="px-1 text-[13px] text-muted">送金は不要でした。</p>
      ) : (
        <div className="space-y-2">
          {ts.map((t) => (
            <TransferRow key={t.id} t={t} linkToClosing={false} />
          ))}
        </div>
      )}

      <SectionTitle>含まれる記録</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {items === null ? (
          <p className="px-4 py-6 text-center text-[13px] text-muted">読み込み中…</p>
        ) : (
          items.map((e) => <ExpenseRow key={e.id} e={e} showDate />)
        )}
      </Card>
    </div>
  );
}
