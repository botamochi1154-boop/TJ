import { monthKey, shiftMonth } from "./budget";
import { todayJST } from "./dates";
import type { Category, Expense, Recurring, RecurringSkip } from "./types";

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

/** 名前からカテゴリを推し量る（固定費の登録で、電気代が「家賃」のまま登録されないように）。分からなければ null */
export function guessCategory(title: string): Category | null {
  const s = title.toLowerCase();
  if (/家賃|賃料|管理費|共益費|loyer|rent|charges locatives/.test(s)) return "rent";
  if (/電気|ガス|水道|光熱|電力|électricité|electricite|gaz|eau|edf|engie/.test(s)) return "utilities";
  if (/食費|食材|米|お米|courses|alimentation|nourriture/.test(s)) return "food";
  if (/日用品|洗剤|消耗品|ménage|menage|produits/.test(s)) return "daily";
  if (/ネット|インターネット|wi-?fi|携帯|スマホ|サブスク|netflix|spotify|保険|internet|box|téléphone|telephone|abonnement|assurance/.test(s)) return "other";
  return null;
}

/** 開始月の支払日がもう過ぎていれば、その日（登録するとすぐ記録される）。過ぎていなければ null */
export function firstDueIfPast(startMonth: string, day: number, today = todayJST()): string | null {
  const d = dueDate(startMonth, day);
  return d <= today ? d : null;
}
