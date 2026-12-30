import { test } from "node:test";
import assert from "node:assert/strict";
import { EXACT_LIMIT, applyTransfers, planSettlements, type BalanceEntry } from "../src/lib/settle";

/** 決まった種から作る乱数（毎回同じ結果になるように） */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function randomBalances(n: number, seed: number): BalanceEntry[] {
  const r = rng(seed);
  const out: BalanceEntry[] = [];
  let sum = 0;
  for (let i = 0; i < n - 1; i++) {
    const v = Math.round((r() - 0.5) * 2_000_000);
    out.push({ userId: `u${String(i).padStart(2, "0")}`, balance: v });
    sum += v;
  }
  out.push({ userId: `u${n - 1}`, balance: -sum });
  return out;
}

// スマホは手元のパソコンより数倍遅いことがあるので、ここでは半分の 100ms 以内を目安に確かめる
const PHONE_BUDGET_MS = 200;
const HERE_BUDGET_MS = PHONE_BUDGET_MS / 2;

test("最少の送金：厳密に求める上限は20人（グループの上限）", () => {
  assert.equal(EXACT_LIMIT, 20);
});

test("20人のランダムな残高でも、速く・正しく計算できる", () => {
  planSettlements(randomBalances(20, 0)); // 1回目は JIT の準備なので数えない
  for (let seed = 1; seed <= 5; seed++) {
    const balances = randomBalances(20, seed);
    const t0 = performance.now();
    const plan = planSettlements(balances);
    const ms = performance.now() - t0;
    assert.ok(ms < HERE_BUDGET_MS, `seed ${seed}: ${ms.toFixed(1)}ms（目安 ${HERE_BUDGET_MS}ms）`);
    // 全員の残高が 0 になり、回数は人数−1 以内
    for (const v of applyTransfers(balances, plan).values()) assert.equal(v, 0);
    assert.ok(plan.length <= 19);
  }
});

test("20人：3人組6つ＋2人組1つに分けられるなら、送金は 20−7＝13 回（貪欲法では多くなる形）", () => {
  const r = rng(42);
  const balances: BalanceEntry[] = [];
  let id = 0;
  const add = (v: number) => balances.push({ userId: `p${String(id++).padStart(2, "0")}`, balance: v });
  for (let g = 0; g < 6; g++) {
    // +a = b + c になる3人。値はばらばらにして、ほかの組み合わせで偶然 0 にならないようにする
    const b = 10_000 + Math.floor(r() * 900_000);
    const c = 10_000 + Math.floor(r() * 900_000);
    add(b + c);
    add(-b);
    add(-c);
  }
  const x = 123_457;
  add(x);
  add(-x);
  const t0 = performance.now();
  const plan = planSettlements(balances);
  const ms = performance.now() - t0;
  assert.equal(balances.length, 20);
  assert.equal(plan.length, 13);
  for (const v of applyTransfers(balances, plan).values()) assert.equal(v, 0);
  assert.ok(ms < HERE_BUDGET_MS, `${ms.toFixed(1)}ms`);
});
