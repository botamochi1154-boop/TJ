import type { ReactNode } from "react";
import { ArrowLeftRight, ArrowRight, ChevronRight, Lock, PiggyBank, Plus, ReceiptText, Repeat } from "lucide-react";
import { Money, PersonAvatar, ProgressBar, SectionTitle } from "@/components/bits";
import { BalanceTable, ExpenseRow, TransferRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/misc";
import { CATEGORIES, CATEGORY_KEYS, scopeLabel } from "@/lib/constants";
import { openBalances, planTransfers } from "@/lib/balance";
import { effectiveBudget, monthKey, spentInMonth } from "@/lib/budget";
import { todayJST } from "@/lib/dates";
import { pendingInputs } from "@/lib/recurring";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { PendingInputCard } from "@/pages/recurring";

export function HomePage() {
  const { data, person } = useHouse();
  const open = data.expenses.filter((e) => !e.closing_id);
  const rows = openBalances(data.expenses, data.members);
  const plan = planTransfers(rows);
  const openTotal = open.filter((e) => e.kind !== "transfer").reduce((s, e) => s + e.amount, 0);
  const pending = data.transfers.filter((t) => !t.received_at);
  const today = todayJST();
  const month = monthKey(today);
  const waiting = pendingInputs(data.recurrings, data.expenses, data.skips, today);
  const oldest = open.reduce<string | null>((m, e) => (!m || e.spent_on < m ? e.spent_on : m), null);
  const total = effectiveBudget(data.budgets, month, "total");
  const used = spentInMonth(data.expenses, month, "total");
  const catBudgets = CATEGORY_KEYS.map((k) => ({ k, b: effectiveBudget(data.budgets, month, k), used: spentInMonth(data.expenses, month, k) })).filter((x) => x.b);
  const ym = month.slice(0, 7);

  return (
    <div>
      {data.members.length < 2 && (
        <Alert
          tone="info"
          className="mb-4"
          title="メンバーを招待しましょう"
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate("/settings")}>
              招待
            </Button>
          }
        >
          招待コードやLINEで、いっしょに暮らす人に入ってもらいます。
        </Alert>
      )}

      <div className="mb-1 grid grid-cols-3 gap-2">
        <QuickAction icon={<Repeat />} label="固定費" onClick={() => navigate("/recurring")} badge={data.recurrings.filter((r) => r.active).length || undefined} />
        <QuickAction icon={<ArrowLeftRight />} label="返金を記録" onClick={() => navigate("/new?mode=transfer")} />
        <QuickAction icon={<Lock />} label="精算・締め" onClick={() => navigate("/settle")} />
      </div>

      {waiting.length > 0 && (
        <>
          <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/recurring")}>固定費へ</button>}>
            入力待ちの固定費
          </SectionTitle>
          <PendingInputCard items={waiting} />
        </>
      )}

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

      {oldest && oldest.slice(0, 7) < ym && (
        <button
          onClick={() => navigate("/settle")}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-left"
        >
          <Lock className="size-5 shrink-0 text-brand-700" />
          <span className="flex-1 text-[13px] text-brand-800">
            <b>{Number(oldest.slice(5, 7))}月</b>からの立て替えが残っています。月が変わったので、締めて精算しませんか？
          </span>
          <ChevronRight className="size-4 shrink-0 text-brand-700" />
        </button>
      )}

      <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/settle")}>精算へ</button>}>
        未精算の残高
      </SectionTitle>
      <Card className="px-5 pb-4 pt-4">
        <button onClick={() => navigate("/expenses")} className="flex w-full items-baseline justify-between">
          <p className="text-[12px] text-muted">{open.length}件の記録</p>
          <p className="text-[12px] text-muted">
            立て替え合計 <Money value={openTotal} className="text-[14px] font-bold text-ink" />
          </p>
        </button>
        <BalanceTable rows={rows} />
        {plan.length > 0 && (
          <button onClick={() => navigate("/settle")} className="mt-1 block w-full rounded-xl bg-canvas px-3.5 py-3 text-left">
            <p className="mb-1.5 flex items-center text-[12px] font-semibold text-ink-soft">
              いま締めると、送金はこの{plan.length}回
              <ChevronRight className="ml-auto size-4 text-muted" />
            </p>
            {plan.map((t) => (
              <div key={`${t.from}-${t.to}`} className="flex items-center gap-2 py-1 text-[13px]">
                <PersonAvatar p={person(t.from)} size={22} />
                <span className="font-semibold text-ink">{person(t.from).display_name}</span>
                <ArrowRight className="size-3.5 text-muted" />
                <PersonAvatar p={person(t.to)} size={22} />
                <span className="flex-1 truncate font-semibold text-ink">{person(t.to).display_name}</span>
                <Money value={t.amount} className="font-bold text-ink" />
              </div>
            ))}
          </button>
        )}
      </Card>

      <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/budget")}>予算へ</button>}>
        今月の予算
      </SectionTitle>
      <Card className="p-5">
        {total ? (
          <button onClick={() => navigate(`/expenses?month=${ym}`)} className="block w-full text-left">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold text-ink-soft">{scopeLabel("total")}</p>
              <p className="text-[13px] text-muted num">
                <Money value={used} className="text-[18px] font-extrabold text-ink" /> / {total.amount.toLocaleString("ja-JP")}円
              </p>
            </div>
            <ProgressBar value={used} max={total.amount} className="mt-2" />
            <p className="mt-1.5 text-right text-[12px] text-muted num">
              {used <= total.amount ? `残り ${(total.amount - used).toLocaleString("ja-JP")}円` : `${(used - total.amount).toLocaleString("ja-JP")}円 オーバー`}
            </p>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <button onClick={() => navigate(`/expenses?month=${ym}`)} className="text-left text-[13px] text-muted">
              今月の共同費 <Money value={used} className="font-bold text-ink" />（予算は未設定）
            </button>
            <Button size="sm" variant="secondary" onClick={() => navigate("/budget")}>
              <PiggyBank /> 設定
            </Button>
          </div>
        )}
        {catBudgets.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-line pt-4">
            {catBudgets.map(({ k, b, used: u }) => (
              <button key={k} onClick={() => navigate(`/expenses?cat=${k}&month=${ym}`)} className="block w-full text-left">
                <div className="flex justify-between text-[12px]">
                  <span className="font-semibold text-ink-soft">{CATEGORIES[k].label}</span>
                  <span className="text-muted num">
                    {u.toLocaleString("ja-JP")} / {b!.amount.toLocaleString("ja-JP")}円
                  </span>
                </div>
                <ProgressBar value={u} max={b!.amount} color={CATEGORIES[k].color} className="mt-1 h-2" />
              </button>
            ))}
          </div>
        )}
      </Card>

      <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/expenses?f=all")}>すべて</button>}>
        最近の記録
      </SectionTitle>
      <Card className="overflow-hidden">
        {data.expenses.length ? (
          <div className="divide-y divide-line">
            {data.expenses.slice(0, 5).map((e) => (
              <ExpenseRow key={e.id} e={e} showDate />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ReceiptText />}
            title="最初の立て替えを記録しましょう"
            description="買い物や光熱費を立て替えたら、下の＋から記録します。家賃などは「固定費」に登録すると毎月自動で記録されます。"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => navigate("/new")}>
                  <Plus /> 立て替えを記録
                </Button>
                <Button variant="secondary" onClick={() => navigate("/recurring/new")}>
                  <Repeat /> 固定費を登録
                </Button>
              </div>
            }
          />
        )}
      </Card>
    </div>
  );
}

function QuickAction({ icon, label, onClick, badge }: { icon: ReactNode; label: string; onClick: () => void; badge?: number }) {
  return (
    <button onClick={onClick} className="relative flex flex-col items-center gap-1 rounded-2xl border border-line bg-white px-2 py-3 text-[12px] font-semibold text-ink-soft shadow-card [&_svg]:size-5 [&_svg]:text-brand-600">
      {icon}
      {label}
      {badge ? <span className="absolute right-2 top-2 rounded-full bg-brand-50 px-1.5 text-[10px] font-bold leading-4 text-brand-700 num">{badge}</span> : null}
    </button>
  );
}
