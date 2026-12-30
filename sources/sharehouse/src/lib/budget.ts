import type { Budget, BudgetScope, Expense } from "./types";

/** "2026-12-15" → "2026-12-01" */
export const monthKey = (date: string) => `${date.slice(0, 7)}-01`;

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

/**
 * その月に効いている予算。その月に設定が無ければ、いちばん近い前の月の設定を引き継ぐ。
 * 金額 0 は「予算なし」。
 */
export function effectiveBudget(budgets: Budget[], month: string, scope: BudgetScope): { amount: number; from: string } | null {
  let best: Budget | null = null;
  for (const b of budgets) {
    if (b.scope !== scope || b.month > month) continue;
    if (!best || b.month > best.month) best = b;
  }
  if (!best || best.amount <= 0) return null;
  return { amount: best.amount, from: best.month };
}

/** 一人だけが負担する支出（「Bさんの個人立替」など）は共同費ではないので予算に数えない */
export function isPersonal(e: Expense): boolean {
  return e.expense_shares.filter((s) => s.share > 0).length <= 1;
}

/** 予算に数える支出か（返金と個人立替は数えない） */
export const countsForBudget = (e: Expense) => e.kind !== "transfer" && !isPersonal(e);

/** 月の使用額（立替の日付で数える。締めた支出も含む） */
export function spentInMonth(expenses: Expense[], month: string, scope: BudgetScope): number {
  const ym = month.slice(0, 7);
  let sum = 0;
  for (const e of expenses) {
    if (e.spent_on.slice(0, 7) !== ym || !countsForBudget(e)) continue;
    if (scope !== "total" && e.category !== scope) continue;
    sum += e.amount;
  }
  return sum;
}
