import { planSettlements, type Transfer as PlannedTransfer } from "./settle";
import type { Expense, Member } from "./types";

export interface BalanceRow {
  userId: string;
  paid: number;
  owed: number;
  net: number;
}

/** 未精算の支出から、各人の立替総額・負担額・差額（＋受取／−支払）を出す。並びは入居順 */
export function openBalances(expenses: Expense[], members: Member[]): BalanceRow[] {
  const rows = new Map<string, BalanceRow>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) rows.set(id, (r = { userId: id, paid: 0, owed: 0, net: 0 }));
    return r;
  };
  for (const m of members) row(m.user_id);
  for (const e of expenses) {
    if (e.closing_id) continue;
    row(e.paid_by).paid += e.amount;
    for (const s of e.expense_shares) row(s.user_id).owed += s.share;
  }
  const order = new Map(members.map((m, i) => [m.user_id, i]));
  return [...rows.values()]
    .map((r) => ({ ...r, net: r.paid - r.owed }))
    .sort((a, b) => (order.get(a.userId) ?? 99) - (order.get(b.userId) ?? 99));
}

/** 最小回数の送金ルート（3人なら最大2回） */
export function planTransfers(rows: BalanceRow[]): PlannedTransfer[] {
  return planSettlements(rows.map((r) => ({ userId: r.userId, balance: r.net })));
}
