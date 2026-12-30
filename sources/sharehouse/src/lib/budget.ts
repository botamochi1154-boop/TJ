import type { Budget, BudgetScope, Currency, Expense, House } from "./types";

/** "2026-12-15" → "2026-12-01" */
export const monthKey = (date: string) => `${date.slice(0, 7)}-01`;

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export interface EffectiveBudget {
  amount: number;
  /** どの月の設定か（その月でなければ引き継ぎ） */
  from: string;
  currency: Currency;
  /** 通貨を変えた月以降なのに、前の通貨のままの設定しかない（入れ直してもらう） */
  stale: boolean;
}

/** 通貨を変えた月（"2026-12-01"）。変えたことがなければ null */
export function currencyChangedMonth(house: Pick<House, "currency_changed_at"> | undefined): string | null {
  if (!house?.currency_changed_at) return null;
  // 日本時間の月で数える
  const d = new Date(new Date(house.currency_changed_at).getTime() + 9 * 3600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

/**
 * その月に効いている予算。その月に設定が無ければ、いちばん近い前の月の設定を引き継ぐ。
 * 金額 0 は「予算なし」。
 * house を渡すと、通貨を変えた月以降で前の通貨の設定しかないときに stale にする（換算はしない）。
 */
export function effectiveBudget(
  budgets: Budget[],
  month: string,
  scope: BudgetScope,
  house?: Pick<House, "currency" | "currency_changed_at">,
): EffectiveBudget | null {
  let best: Budget | null = null;
  for (const b of budgets) {
    if (b.scope !== scope || b.month > month) continue;
    if (!best || b.month > best.month) best = b;
  }
  if (!best || best.amount <= 0) return null;
  const changed = currencyChangedMonth(house);
  const stale = !!house && !!changed && month >= changed && best.currency !== house.currency;
  return { amount: best.amount, from: best.month, currency: best.currency, stale };
}

/** 一人だけが負担する支出（「Bさんの個人立替」など）は共同費ではないので予算に数えない */
export function isPersonal(e: Expense): boolean {
  return e.expense_shares.filter((s) => s.share > 0).length <= 1;
}

/** 予算に数える支出か（返金と個人立替は数えない） */
export const countsForBudget = (e: Expense) => e.kind !== "transfer" && !isPersonal(e);

/**
 * 月の使用額（立替の日付で数える。締めた支出も含む）。
 * currency を渡すとその通貨の支出だけを数える（通貨の違う金額は足さない）。
 */
export function spentInMonth(expenses: Expense[], month: string, scope: BudgetScope, currency?: Currency): number {
  const ym = month.slice(0, 7);
  let sum = 0;
  for (const e of expenses) {
    if (e.spent_on.slice(0, 7) !== ym || !countsForBudget(e)) continue;
    if (scope !== "total" && e.category !== scope) continue;
    if (currency && (e.currency ?? currency) !== currency) continue;
    sum += e.amount;
  }
  return sum;
}

/** 月の使用額を通貨ごとに（通貨を変えた月は円とユーロが混ざることがある） */
export function spentByCurrency(expenses: Expense[], month: string, scope: BudgetScope): Partial<Record<Currency, number>> {
  const out: Partial<Record<Currency, number>> = {};
  for (const c of ["JPY", "EUR"] as const) {
    const v = spentInMonth(expenses, month, scope, c);
    if (v) out[c] = v;
  }
  return out;
}
