import { useState } from "react";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { CategoryBadge, Money, PageHeader, ProgressBar, YenInput } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { BUDGET_SCOPES, CATEGORIES, scopeLabel } from "@/lib/constants";
import { effectiveBudget, monthKey, shiftMonth, spentInMonth } from "@/lib/budget";
import { todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { parseYen } from "@/lib/money";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { BudgetScope } from "@/lib/types";

const monthLabel = (m: string) => `${Number(m.slice(0, 4))}年${Number(m.slice(5, 7))}月`;

export function BudgetPage() {
  const { data, call, offline } = useHouse();
  const toast = useToast();
  const thisMonth = monthKey(todayJST());
  const [month, setMonth] = useState(thisMonth);
  const [editing, setEditing] = useState<BudgetScope | null>(null);
  const [amountText, setAmountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ownRow = (scope: BudgetScope) => data.budgets.find((b) => b.scope === scope && b.month === month);
  const open = (scope: BudgetScope) => {
    const eff = effectiveBudget(data.budgets, month, scope);
    setAmountText(eff ? String(eff.amount) : "");
    setError(null);
    setEditing(scope);
  };
  async function save(amount: number | null) {
    if (!editing) return;
    setBusy(true);
    try {
      await call("set_budget", { p_house: data.house.id, p_month: month, p_scope: editing, p_amount: amount });
      toast.success(amount === null ? "この月の設定を消しました" : amount === 0 ? "この月は予算なしにしました" : "予算を保存しました");
      setEditing(null);
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="共同予算" />
      <div className="mb-4 flex items-center justify-between rounded-2xl bg-white px-2 py-1.5 shadow-card">
        <button className="rounded-xl p-2 text-ink-soft hover:bg-canvas" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="前の月">
          <ChevronLeft className="size-5" />
        </button>
        <div className="text-center">
          <p className="text-[15px] font-bold text-ink">{monthLabel(month)}</p>
          {month !== thisMonth && (
            <button className="text-[11px] font-semibold text-brand-700" onClick={() => setMonth(thisMonth)}>
              今月に戻る
            </button>
          )}
        </div>
        <button className="rounded-xl p-2 text-ink-soft hover:bg-canvas" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="次の月">
          <ChevronRight className="size-5" />
        </button>
      </div>

      <div className="space-y-3">
        {BUDGET_SCOPES.map((scope) => {
          const eff = effectiveBudget(data.budgets, month, scope);
          const used = spentInMonth(data.expenses, month, scope);
          const inherited = eff && eff.from !== month;
          const big = scope === "total";
          return (
            <Card key={scope} className={big ? "p-5" : "px-4 py-3.5"}>
              <div className="flex items-center gap-3">
                {scope !== "total" && <CategoryBadge category={scope} size={34} />}
                <div className="min-w-0 flex-1">
                  <p className={big ? "text-[15px] font-bold text-ink" : "text-[14px] font-semibold text-ink"}>{scopeLabel(scope)}</p>
                  {inherited && <p className="text-[11px] text-muted">{monthLabel(eff.from)}の設定を引き継ぎ</p>}
                </div>
                <button onClick={() => open(scope)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-brand-700 hover:bg-brand-50">
                  <Pencil className="size-3.5" /> {eff ? "変更" : "設定"}
                </button>
              </div>
              <button
                className="block w-full text-left"
                onClick={() => navigate(`/expenses?month=${month.slice(0, 7)}${scope === "total" ? "" : `&cat=${scope}`}`)}
                aria-label={`${scopeLabel(scope)}の記録を見る`}
              >
              <div className="mt-2 flex items-baseline justify-between">
                <Money value={used} className={big ? "text-[22px] font-extrabold text-ink" : "text-[16px] font-bold text-ink"} />
                <span className="text-[12px] text-muted num">{eff ? `/ ${eff.amount.toLocaleString("ja-JP")}円` : "予算なし"}</span>
              </div>
              {eff && (
                <>
                  <ProgressBar value={used} max={eff.amount} color={scope === "total" ? undefined : CATEGORIES[scope].color} className="mt-2" />
                  <p className="mt-1 text-right text-[11px] text-muted num">
                    {Math.round((used / eff.amount) * 100)}%・
                    {used <= eff.amount ? `残り ${(eff.amount - used).toLocaleString("ja-JP")}円` : `${(used - eff.amount).toLocaleString("ja-JP")}円 オーバー`}
                  </p>
                </>
              )}
              </button>
            </Card>
          );
        })}
      </div>
      <p className="mt-4 px-1 text-[11px] leading-relaxed text-muted">
        使用額は立て替えた日の月で数えます（精算済みも含む）。1人だけが負担する個人立替と、返金は数えません。金額をタップすると、その月の記録が見られます。設定がない月は、前の月の予算を引き継ぎます。
      </p>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `${scopeLabel(editing)}の予算（${monthLabel(month)}〜）` : ""}
        description="翌月以降も、変えるまでこの金額を引き継ぎます。"
        footer={
          <>
            {editing && ownRow(editing) && (
              <Button variant="ghost" onClick={() => save(null)} loading={busy}>
                この月の設定を消す
              </Button>
            )}
            <Button variant="outline" onClick={() => save(0)} loading={busy} disabled={offline}>
              予算なしにする
            </Button>
            <Button
              onClick={() => {
                const n = parseYen(amountText);
                if (!n) return setError("金額を入れてください");
                save(n);
              }}
              loading={busy}
              disabled={offline}
            >
              保存
            </Button>
          </>
        }
      >
        {error && <Alert tone="danger" className="mb-3">{error}</Alert>}
        <YenInput large value={amountText} onChange={setAmountText} ariaLabel="予算の金額" />
      </Dialog>
    </div>
  );
}
