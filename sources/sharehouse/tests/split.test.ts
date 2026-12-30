import { test } from "node:test";
import assert from "node:assert/strict";
import { computeShares } from "../src/lib/split.ts";
import { openBalances, planTransfers } from "../src/lib/balance.ts";
import { effectiveBudget, isPersonal, shiftMonth, spentInMonth } from "../src/lib/budget.ts";
import { dueDate, nextDue, pendingInputs } from "../src/lib/recurring.ts";
import type { Recurring } from "../src/lib/types.ts";
import type { Budget, Expense, Member } from "../src/lib/types.ts";

const A = "a", B = "b", C = "c";
const ok = (r: ReturnType<typeof computeShares>) => {
  assert.ok(r.ok, JSON.stringify(r));
  return Object.fromEntries(r.shares.map((s) => [s.userId, s.share]));
};

// 期待値は Supabase の DB 関数 private.compute_shares を実際に動かした結果（2026-12-30 のテスト）
test("均等：端数は立替者へ（DB と同じ）", () => {
  assert.deepEqual(ok(computeShares(1000, "equal", [A, B, C], null, A)), { a: 334, b: 333, c: 333 });
  assert.deepEqual(ok(computeShares(1000, "equal", [A, B, C], null, B)), { a: 333, b: 334, c: 333 });
  assert.deepEqual(ok(computeShares(1001, "equal", [A, B, C], null, C)), { a: 334, b: 333, c: 334 });
});

test("比率：余りの大きい順に1円（DB と同じ：家賃 100001円 40:35:25 → A 40001）", () => {
  assert.deepEqual(ok(computeShares(100001, "ratio", [A, B, C], [40, 35, 25], B)), { a: 40001, b: 35000, c: 25000 });
  // 余りが同じなら立替者 → 並び順
  assert.deepEqual(ok(computeShares(100, "ratio", [A, B, C], [1, 1, 1], C)), { a: 33, b: 33, c: 34 });
});

test("金額指定：合計が違えばエラー", () => {
  assert.deepEqual(ok(computeShares(3000, "exact", [A, B], [1000, 2000], C)), { a: 1000, b: 2000 });
  assert.deepEqual(computeShares(3000, "exact", [A, B], [1000, 1999], C), { ok: false, error: "SPLIT_SUM_MISMATCH" });
});

test("入力の検証", () => {
  assert.equal(computeShares(0, "equal", [A], null, A).ok, false);
  assert.equal(computeShares(100, "equal", [], null, A).ok, false);
  assert.equal(computeShares(100, "equal", [A, A], null, A).ok, false);
  assert.equal(computeShares(100, "ratio", [A, B], [0, 0], A).ok, false);
  assert.equal(computeShares(100, "ratio", [A, B], [1, null], A).ok, false);
});

test("負担額の合計は必ず支出額（ランダム 2,000 件）", () => {
  let seed = 7;
  const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
  for (let i = 0; i < 2000; i++) {
    const amount = 1 + rnd(1_000_000);
    const users = [A, B, C].slice(0, 1 + rnd(3));
    const payer = [A, B, C][rnd(3)];
    const method = (["equal", "ratio"] as const)[rnd(2)];
    const inputs = method === "ratio" ? users.map(() => 1 + rnd(100)) : null;
    const r = computeShares(amount, method, users, inputs, payer);
    assert.ok(r.ok);
    assert.equal(r.shares.reduce((s, x) => s + x.share, 0), amount);
  }
});

const members: Member[] = [A, B, C].map((u, i) => ({ house_id: "h", user_id: u, role: i ? "member" : "owner", joined_at: `2026-12-0${i + 1}T00:00:00Z` }));
let n = 0;
function exp(paid: string, amount: number, shares: Record<string, number>, extra: Partial<Expense> = {}): Expense {
  const id = `e${++n}`;
  return {
    id, house_id: "h", spent_on: "2026-12-10", category: "food", amount, memo: "", paid_by: paid, split_method: "exact",
    closing_id: null, created_by: paid, created_at: "", updated_at: "", version: 1, kind: "expense", recurring_id: null, recurring_month: null, currency: "JPY",
    expense_shares: Object.entries(shares).map(([user_id, share]) => ({ expense_id: id, user_id, input: share, share })),
    ...extra,
  };
}

test("残高と最小送金（DB の締めと同じ：A→B 40335、C→B 22333）", () => {
  const list = [
    exp(A, 1000, { a: 334, b: 333, c: 333 }),
    exp(B, 100001, { a: 40001, b: 35000, c: 25000 }),
    exp(C, 3000, { a: 1000, b: 2000 }),
    exp(A, 5000, { a: 5000, b: 0 }, { closing_id: "old" }), // 精算済みは数えない
  ];
  const rows = openBalances(list, members);
  assert.deepEqual(rows.map((r) => r.net), [-40335, 62668, -22333]);
  const plan = planTransfers(rows);
  assert.equal(plan.length, 2);
  assert.deepEqual(
    plan.map((t) => `${t.from}>${t.to}:${t.amount}`).sort(),
    ["a>b:40335", "c>b:22333"],
  );
});

test("1人の差額が0なら送金は1回", () => {
  const rows = openBalances([exp(A, 3000, { a: 1000, b: 1000, c: 1000 }), exp(B, 1000, { b: 1000 }), exp(C, 1000, { a: 0, c: 1000 })], members);
  // A +2000, B -1000+... 計算: A paid3000 owed1000 → +2000 / B paid1000 owed2000 → -1000 / C paid1000 owed2000 → -1000
  assert.deepEqual(rows.map((r) => r.net), [2000, -1000, -1000]);
  assert.equal(planTransfers(rows).length, 2);
  const rows2 = openBalances([exp(A, 2000, { a: 1000, b: 1000 })], members);
  assert.equal(planTransfers(rows2).length, 1);
});

test("予算：前の月を引き継ぐ・0は予算なし・個人立替は数えない", () => {
  const b: Budget[] = [
    { house_id: "h", month: "2026-10-01", scope: "total", amount: 100000, currency: "JPY" },
    { house_id: "h", month: "2026-12-01", scope: "total", amount: 150000, currency: "JPY" },
    { house_id: "h", month: "2026-11-01", scope: "food", amount: 30000, currency: "JPY" },
    { house_id: "h", month: "2027-01-01", scope: "food", amount: 0, currency: "JPY" },
  ];
  assert.deepEqual(effectiveBudget(b, "2026-11-01", "total"), { amount: 100000, from: "2026-10-01", currency: "JPY", stale: false });
  assert.deepEqual(effectiveBudget(b, "2027-02-01", "total"), { amount: 150000, from: "2026-12-01", currency: "JPY", stale: false });
  assert.equal(effectiveBudget(b, "2027-01-01", "food"), null);
  assert.equal(effectiveBudget(b, "2026-09-01", "total"), null);

  const shared = exp(A, 3000, { a: 1000, b: 1000, c: 1000 });
  const personal = exp(A, 800, { b: 800 });
  const rent = exp(B, 90000, { a: 30000, b: 30000, c: 30000 }, { category: "rent", closing_id: "x" });
  const other = exp(B, 500, { a: 250, b: 250 }, { spent_on: "2026-11-30" });
  assert.equal(isPersonal(personal), true);
  assert.equal(spentInMonth([shared, personal, rent, other], "2026-12-01", "total"), 93000);
  assert.equal(spentInMonth([shared, personal, rent, other], "2026-12-01", "food"), 3000);
  assert.equal(shiftMonth("2026-12-01", 1), "2027-01-01");
  assert.equal(shiftMonth("2026-01-01", -1), "2025-12-01");
});

test("返金：立替・負担とは分けて数え、差額に反映（DB と同じ）", () => {
  // 家賃 100000（A立替、4:3:3）＋電気代 9000（B立替、均等）＋返金 C→A 20000
  const list = [
    exp(A, 100000, { a: 40000, b: 30000, c: 30000 }),
    exp(B, 9000, { a: 3000, b: 3000, c: 3000 }),
    exp(C, 20000, { a: 20000 }, { kind: "transfer" }),
  ];
  const rows = openBalances(list, members);
  assert.deepEqual(rows.map((r) => [r.paid, r.owed, r.transfer, r.net]), [
    [100000, 43000, -20000, 37000],
    [9000, 33000, 0, -24000],
    [0, 33000, 20000, -13000],
  ]);
  // 返金は予算に数えない
  assert.equal(spentInMonth(list, "2026-12-01", "total"), 109000);
});

test("人数が多くても最小回数（6人：2組に分かれる場合は 6−2=4 回）", () => {
  const six: Member[] = ["p", "q", "r", "s", "t", "u"].map((u, i) => ({ house_id: "h", user_id: u, role: "member", joined_at: `2026-12-0${i + 1}T00:00:00Z` }));
  // p+5000 q-5000 は2人で完結、r+3000 s+1000 t-2500 u-1500 は4人で完結
  const list = [exp("p", 5000, { q: 5000 }), exp("r", 3000, { t: 2500, u: 500 }), exp("s", 1000, { u: 1000 })];
  const plan = planTransfers(openBalances(list, six));
  assert.equal(plan.length, 4);
  const net = new Map<string, number>();
  for (const t of plan) { net.set(t.from, (net.get(t.from) ?? 0) + t.amount); net.set(t.to, (net.get(t.to) ?? 0) - t.amount); }
  assert.deepEqual(Object.fromEntries(net), { q: 5000, p: -5000, t: 2500, r: -3000, u: 1500, s: -1000 });
});

test("固定費：支払日（月末は丸める）と入力待ち", () => {
  assert.equal(dueDate("2026-02-01", 31), "2026-02-28");
  assert.equal(dueDate("2028-02-01", 30), "2028-02-29");
  assert.equal(dueDate("2026-12-01", 25), "2026-12-25");
  const r: Recurring = { id: "r1", house_id: "h", title: "電気代", category: "utilities", amount: null, paid_by: A, split_method: "equal", users: [A, B, C], inputs: null, day_of_month: 20, start_month: "2026-10-01", active: true, currency: "JPY" };
  assert.equal(nextDue(r, "2026-12-21"), "2027-01-20");
  assert.equal(nextDue(r, "2026-12-20"), "2026-12-20");
  const done = exp(A, 9000, { a: 3000, b: 3000, c: 3000 }, { recurring_id: "r1", recurring_month: "2026-11-01" });
  const pend = pendingInputs([r], [done], [{ recurring_id: "r1", month: "2026-10-01" }], "2026-12-25");
  assert.deepEqual(pend.map((p) => p.month), ["2026-12-01"]);
  assert.deepEqual(pendingInputs([{ ...r, amount: 5000 }], [], [], "2026-12-25"), []); // 金額が決まっているものは自動で記録される
});
