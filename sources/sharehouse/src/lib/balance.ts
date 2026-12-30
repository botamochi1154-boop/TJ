import { planSettlements, type Transfer as PlannedTransfer } from "./settle";
import type { Expense, Member } from "./types";

export interface BalanceRow {
  userId: string;
  /** 立て替えた総額（返金は含まない） */
  paid: number;
  /** 本来の負担額（返金は含まない） */
  owed: number;
  /** 返金：送った額 − 受け取った額 */
  transfer: number;
  /** 差額（＋受取／−支払）= paid − owed + transfer */
  net: number;
}

/** 未精算の支出から、各人の立替・負担・返金・差額を出す。並びは参加順 */
export function openBalances(expenses: Expense[], members: Member[]): BalanceRow[] {
  const rows = new Map<string, BalanceRow>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) rows.set(id, (r = { userId: id, paid: 0, owed: 0, transfer: 0, net: 0 }));
    return r;
  };
  for (const m of members) row(m.user_id);
  for (const e of expenses) {
    if (e.closing_id) continue;
    if (e.kind === "transfer") {
      row(e.paid_by).transfer += e.amount;
      for (const s of e.expense_shares) row(s.user_id).transfer -= s.share;
      continue;
    }
    row(e.paid_by).paid += e.amount;
    for (const s of e.expense_shares) row(s.user_id).owed += s.share;
  }
  const order = new Map(members.map((m, i) => [m.user_id, i]));
  return [...rows.values()]
    .map((r) => ({ ...r, net: r.paid - r.owed + r.transfer }))
    .filter((r) => order.has(r.userId) || r.net !== 0 || r.paid !== 0 || r.owed !== 0)
    .sort((a, b) => (order.get(a.userId) ?? 999) - (order.get(b.userId) ?? 999));
}

/** 最小回数の送金ルート（n人なら最大 n−1 回。15人までは厳密に最小） */
export function planTransfers(rows: BalanceRow[]): PlannedTransfer[] {
  return planSettlements(rows.map((r) => ({ userId: r.userId, balance: r.net })));
}
