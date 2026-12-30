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

/**
 * 最小回数の送金ルート（グループの上限の20人まで厳密に最小）。
 * 20人だと計算に十数ミリ秒かかるので、残高が同じなら前の結果を使い回す（画面を描き直すたびに計算しない）。
 */
let lastKey = "";
let lastPlan: PlannedTransfer[] = [];
export function planTransfers(rows: BalanceRow[]): PlannedTransfer[] {
  const entries = rows.map((r) => ({ userId: r.userId, balance: r.net }));
  const key = entries.map((e) => `${e.userId}:${e.balance}`).join(",");
  if (key !== lastKey) {
    lastPlan = planSettlements(entries);
    lastKey = key;
  }
  return lastPlan;
}

/**
 * 返金（直接返した）フォームの初期値。
 * 未精算の残高から「自分が払う送金」→「自分が受け取る送金」→ ほかの送金の順に選び、払う人・受け取る人・金額を入れておく。
 * 送金が要らない（全員 0）ときは「自分 → ほかの人」、金額は空。
 */
export function suggestRepayment(rows: BalanceRow[], me: string, memberIds: string[]): { from: string; to: string; amount: number | null } {
  const plan = planTransfers(rows);
  const pick = plan.find((p) => p.from === me) ?? plan.find((p) => p.to === me) ?? plan[0];
  if (pick) return { from: pick.from, to: pick.to, amount: pick.amount };
  const from = memberIds.includes(me) ? me : (memberIds[0] ?? "");
  return { from, to: memberIds.find((u) => u !== from) ?? "", amount: null };
}

/** 返金を記録したあとの2人の残高（正＝受け取る、負＝支払う）。返しすぎ（符号が逆になる）も分かる */
export function afterRepayment(rows: BalanceRow[], from: string, to: string, amount: number) {
  const net = (u: string) => rows.find((r) => r.userId === u)?.net ?? 0;
  const fromBefore = net(from);
  const toBefore = net(to);
  const fromAfter = fromBefore + amount;
  const toAfter = toBefore - amount;
  return { fromBefore, fromAfter, toBefore, toAfter, overpaid: fromBefore < 0 && fromAfter > 0 };
}
