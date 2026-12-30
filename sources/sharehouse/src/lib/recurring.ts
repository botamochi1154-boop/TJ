import { monthKey, shiftMonth } from "./budget";
import { todayJST } from "./dates";
import type { Expense, Recurring, RecurringSkip } from "./types";

/** その月の支払日（月末を超える日は月末日）。"2026-02-01", 31 → "2026-02-28" */
export function dueDate(month: string, day: number): string {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month.slice(0, 7)}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/** 次の支払日（今日以降） */
export function nextDue(r: Recurring, today = todayJST()): string {
  let m = monthKey(today) < r.start_month ? r.start_month : monthKey(today);
  for (let i = 0; i < 24; i++) {
    const d = dueDate(m, r.day_of_month);
    if (d >= today) return d;
    m = shiftMonth(m, 1);
  }
  return dueDate(m, r.day_of_month);
}

export interface PendingInput {
  recurring: Recurring;
  month: string;
  due: string;
}

/** 金額が毎月変わる固定費のうち、支払日を過ぎてまだ入力されていないもの（直近3か月まで） */
export function pendingInputs(recurrings: Recurring[], expenses: Expense[], skips: RecurringSkip[], today = todayJST()): PendingInput[] {
  const out: PendingInput[] = [];
  const done = new Set(expenses.filter((e) => e.recurring_id).map((e) => `${e.recurring_id}:${e.recurring_month}`));
  const skipped = new Set(skips.map((s) => `${s.recurring_id}:${s.month}`));
  for (const r of recurrings) {
    if (!r.active || r.amount !== null) continue;
    for (let i = 2; i >= 0; i--) {
      const m = shiftMonth(monthKey(today), -i);
      if (m < r.start_month) continue;
      const due = dueDate(m, r.day_of_month);
      if (due > today || done.has(`${r.id}:${m}`) || skipped.has(`${r.id}:${m}`)) continue;
      out.push({ recurring: r, month: m, due });
    }
  }
  return out.sort((a, b) => (a.due < b.due ? -1 : 1));
}
