import { useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CopyCheck, Pencil, UserMinus } from "lucide-react";
import { CategoryBadge, Money, PageHeader, Points, ProgressBar, YenInput } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { BUDGET_SCOPES, CATEGORIES, scopeLabel } from "@/lib/constants";
import { effectiveBudget, monthKey, shiftMonth, spentByCurrency, spentInMonth } from "@/lib/budget";
import { formatMonth, todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { formatMoney, formatTotals, moneyInputValue, parseMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { BudgetScope } from "@/lib/types";

import { dot, t } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
const monthLabel = (m: string) => formatMonth(m);

export function BudgetPage() {
  const { data, call, offline } = useHouse();
  const toast = useToast();
  const thisMonth = monthKey(todayJST());
  const [month, setMonth] = useState(thisMonth);
  const [editing, setEditing] = useState<BudgetScope | null>(null);
  const [amountText, setAmountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const staleCount = BUDGET_SCOPES.filter((s) => effectiveBudget(data.budgets, month, s, data.house)?.stale).length;
  const ownRow = (scope: BudgetScope) => data.budgets.find((b) => b.scope === scope && b.month === month);
  const open = (scope: BudgetScope) => {
    const eff = effectiveBudget(data.budgets, month, scope, data.house);
    // 通貨を変えたあとの前の通貨の金額は、入れ直してもらうので入れておかない
    setAmountText(eff && !eff.stale && eff.currency === data.house.currency ? moneyInputValue(eff.amount) : "");
    setError(null);
    setEditing(scope);
  };
  async function save(amount: number | null) {
    if (!editing) return;
    setBusy(true);
    try {
      await call("set_budget", { p_house: data.house.id, p_month: month, p_scope: editing, p_amount: amount });
      toast.success(amount === null ? t("この月の設定を削除しました") : amount === 0 ? t("この月は予算なしにしました") : t("予算を保存しました"));
      setEditing(null);
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title={t("予算")} />
      <div className="mb-4 flex items-center justify-between rounded-2xl bg-white px-2 py-1.5 shadow-card">
        <button className="rounded-xl p-2 text-ink-soft hover:bg-canvas" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t("前の月")}>
          <ChevronLeft className="size-5" />
        </button>
        <div className="text-center">
          <p className="text-[15px] font-bold text-ink">{monthLabel(month)}</p>
          {month !== thisMonth && (
            <button className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700" onClick={() => setMonth(thisMonth)}>
              {t("今月に戻る")}
            </button>
          )}
        </div>
        <button className="rounded-xl p-2 text-ink-soft hover:bg-canvas" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t("次の月")}>
          <ChevronRight className="size-5" />
        </button>
      </div>
      {staleCount > 0 && (
        <Alert tone="warn" className="mb-4" title={t("予算を入力し直してください")} />
      )}
      <div className="space-y-3">
        {BUDGET_SCOPES.map((scope) => {
          const found = effectiveBudget(data.budgets, month, scope, data.house);
          const stale = !!found?.stale;
          const eff = found && !stale ? found : null;
          // 予算があればその通貨の支出だけを数える。なければ通貨ごとに並べる
          const used = eff ? spentInMonth(data.expenses, month, scope, eff.currency) : 0;
          const usedText = eff ? null : formatTotals(spentByCurrency(data.expenses, month, scope), data.house.currency);
          const inherited = eff && eff.from !== month;
          const big = scope === "total";
          return (
            <Card key={scope} className={big ? "p-5" : "px-4 py-3.5"}>
              <div className="flex items-center gap-3">
                {scope !== "total" && <CategoryBadge category={scope} size={34} />}
                <div className="min-w-0 flex-1">
                  <p className={big ? "text-[15px] font-bold text-ink" : "text-[14px] font-semibold text-ink"}>{scopeLabel(scope)}</p>
                  {inherited && <p className="text-[12px] text-muted">{tt("{month}から継続", { month: monthLabel(eff.from) })}</p>}
                </div>
                <button
                  onClick={() => open(scope)}
                  className="-my-1.5 -mr-1.5 flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-brand-700 hover:bg-brand-50"
                >
                  <Pencil className="size-3.5" />
                  {eff ? t("変更") : t("設定する")}
                </button>
              </div>
              <button
                className="block w-full text-left"
                onClick={() => navigate(`/expenses?month=${month.slice(0, 7)}${scope === "total" ? "" : `&cat=${scope}`}`)}
              >
                <span className="sr-only">{t("{0}の記録を見る", { 0: scopeLabel(scope) })}</span>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
                  {eff ? (
                    <Money value={used} currency={eff.currency} className={big ? "text-[22px] font-extrabold text-ink" : "text-[16px] font-bold text-ink"} />
                  ) : (
                    <span className={cn("num", big ? "text-[22px] font-extrabold text-ink" : "text-[16px] font-bold text-ink")}>{usedText}</span>
                  )}
                  {eff ? (
                    <span className="text-[12px] text-muted num">/ {formatMoney(eff.amount, { currency: eff.currency })}</span>
                  ) : stale ? (
                    <span className="text-[12px] font-semibold text-warn">{t("入力し直してください")}</span>
                  ) : (
                    <span className="text-[12px] text-muted">{t("予算なし")}</span>
                  )}
                </div>
                {eff && (
                  <>
                    <ProgressBar value={used} max={eff.amount} color={scope === "total" ? undefined : CATEGORIES[scope].color} className="mt-2" label={scopeLabel(scope)} />
                    <p className="mt-1 text-right text-[12px] text-muted num">
                      {Math.round((used / eff.amount) * 100)}%{dot()}
                      {used <= eff.amount
                        ? t("残り {amount}", { amount: formatMoney(eff.amount - used, { currency: eff.currency }) })
                        : t("{amount} オーバー", { amount: formatMoney(used - eff.amount, { currency: eff.currency }) })}
                    </p>
                  </>
                )}
              </button>
            </Card>
          );
        })}
      </div>
      {/* 数え方は常に出さず、畳んでおく */}
      <details className="group mt-5 rounded-xl px-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-[13px] font-semibold text-ink-soft [&::-webkit-details-marker]:hidden">
          {t("数え方")}
          <ChevronDown className="size-4 text-muted transition group-open:rotate-180" />
        </summary>
        <Points
          tone="muted"
          className="pb-2"
          items={[
            { icon: <CalendarDays />, text: t("立て替えた日の月に数えます（精算済みも含む）") },
            { icon: <UserMinus />, text: t("1人だけの支出と返済は数えません") },
            { icon: <CopyCheck />, text: t("設定がない月は、前の月を引き継ぎます") },
          ]}
        />
      </details>
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? t("{0}の予算（{1}〜）", { 0: scopeLabel(editing), 1: monthLabel(month) }) : ""}
        description={t("翌月以降も続きます")}
        footer={
          <>
            {editing && ownRow(editing) && (
              <Button variant="ghost" onClick={() => save(null)} loading={busy}>
                {t("この月の設定を削除")}
              </Button>
            )}
            <Button variant="outline" onClick={() => save(0)} loading={busy} disabled={offline}>
              {t("予算なしにする")}
            </Button>
            <Button
              onClick={() => {
                const n = parseMoney(amountText);
                if (!n) return setError(t("金額を入力してください"));
                save(n);
              }}
              loading={busy}
              disabled={offline}
            >
              {t("保存")}
            </Button>
          </>
        }
      >
        {error && (
          <Alert tone="danger" className="mb-3">
            {error}
          </Alert>
        )}
        <YenInput large value={amountText} onChange={setAmountText} ariaLabel={t("予算の金額")} />
      </Dialog>
    </div>
  );
}
