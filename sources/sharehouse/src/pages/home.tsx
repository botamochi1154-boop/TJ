import { ArrowRight, PiggyBank, Plus, ReceiptText } from "lucide-react";
import { Money, ProgressBar, SectionTitle } from "@/components/bits";
import { BalanceTable, ExpenseRow, TransferRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/misc";
import { MAX_MEMBERS, scopeLabel, CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";
import { openBalances, planTransfers } from "@/lib/balance";
import { effectiveBudget, monthKey, spentInMonth } from "@/lib/budget";
import { todayJST } from "@/lib/dates";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { PersonAvatar } from "@/components/bits";

export function HomePage() {
  const { data, person } = useHouse();
  const open = data.expenses.filter((e) => !e.closing_id);
  const rows = openBalances(data.expenses, data.members);
  const plan = planTransfers(rows);
  const openTotal = open.reduce((s, e) => s + e.amount, 0);
  const pending = data.transfers.filter((t) => !t.received_at);
  const month = monthKey(todayJST());
  const total = effectiveBudget(data.budgets, month, "total");
  const used = spentInMonth(data.expenses, month, "total");
  const catBudgets = CATEGORY_KEYS.map((k) => ({ k, b: effectiveBudget(data.budgets, month, k), used: spentInMonth(data.expenses, month, k) })).filter(
    (x) => x.b,
  );

  return (
    <div>
      {data.members.length < MAX_MEMBERS && (
        <Alert
          tone="info"
          className="mb-4"
          title={`いま${data.members.length}人です`}
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate("/settings")}>
              招待
            </Button>
          }
        >
          招待コードを送って、残りの人に入ってもらいましょう。
        </Alert>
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

      <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/settle")}>精算へ</button>}>
        未精算の残高
      </SectionTitle>
      <Card className="px-5 pb-4 pt-4">
        <div className="flex items-baseline justify-between">
          <p className="text-[12px] text-muted">{open.length}件の立て替え</p>
          <p className="text-[12px] text-muted">
            合計 <Money value={openTotal} className="text-[14px] font-bold text-ink" />
          </p>
        </div>
        <BalanceTable rows={rows} />
        {plan.length > 0 && (
          <div className="mt-1 rounded-xl bg-canvas px-3.5 py-3">
            <p className="mb-1.5 text-[12px] font-semibold text-ink-soft">いま締めると、送金はこの{plan.length}回</p>
            {plan.map((t) => (
              <div key={`${t.from}-${t.to}`} className="flex items-center gap-2 py-1 text-[13px]">
                <PersonAvatar p={person(t.from)} size={22} />
                <span className="font-semibold text-ink">{person(t.from).display_name}</span>
                <ArrowRight className="size-3.5 text-muted" />
                <PersonAvatar p={person(t.to)} size={22} />
                <span className="flex-1 font-semibold text-ink">{person(t.to).display_name}</span>
                <Money value={t.amount} className="font-bold text-ink" />
              </div>
            ))}
          </div>
        )}
      </Card>

      <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/budget")}>予算へ</button>}>
        今月の予算
      </SectionTitle>
      <Card className="p-5">
        {total ? (
          <>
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
          </>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-muted">
              今月の共同費 <Money value={used} className="font-bold text-ink" />（予算は未設定）
            </p>
            <Button size="sm" variant="secondary" onClick={() => navigate("/budget")}>
              <PiggyBank /> 設定
            </Button>
          </div>
        )}
        {catBudgets.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-line pt-4">
            {catBudgets.map(({ k, b, used }) => (
              <div key={k}>
                <div className="flex justify-between text-[12px]">
                  <span className="font-semibold text-ink-soft">{CATEGORIES[k].label}</span>
                  <span className="text-muted num">
                    {used.toLocaleString("ja-JP")} / {b!.amount.toLocaleString("ja-JP")}円
                  </span>
                </div>
                <ProgressBar value={used} max={b!.amount} color={CATEGORIES[k].color} className="mt-1 h-2" />
              </div>
            ))}
          </div>
        )}
      </Card>

      <SectionTitle action={<button className="text-[12px] font-semibold text-brand-700" onClick={() => navigate("/expenses")}>すべて</button>}>
        最近の支出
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
            description="下の＋から、買い物や光熱費を立て替えたときに記録します。"
            action={
              <Button onClick={() => navigate("/new")}>
                <Plus /> 支出を追加
              </Button>
            }
          />
        )}
      </Card>
    </div>
  );
}
