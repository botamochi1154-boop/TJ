import { test } from "node:test";
import assert from "node:assert/strict";
import { afterRepayment, suggestRepayment } from "../src/lib/balance";
import { firstDueIfPast, guessCategory } from "../src/lib/recurring";
import { parseMoney } from "../src/lib/money";

const rows = (nets: Record<string, number>) => Object.entries(nets).map(([userId, net]) => ({ userId, paid: 0, owed: 0, transfer: 0, net }));

test("返金の初期値：自分が払う側なら「自分 → 相手」と金額を入れておく", () => {
  // 自分(me)が 2,140 払う側、あおと(a)が受け取る側
  assert.deepEqual(suggestRepayment(rows({ me: -2140, a: 2140 }), "me", ["me", "a"]), { from: "me", to: "a", amount: 2140 });
});

test("返金の初期値：自分が受け取る側なら「相手 → 自分」（逆向きに記録しないように）", () => {
  assert.deepEqual(suggestRepayment(rows({ me: 2140, a: -2140 }), "me", ["me", "a"]), { from: "a", to: "me", amount: 2140 });
});

test("返金の初期値：送金が要らないときは「自分 → ほかの人」で金額は空", () => {
  assert.deepEqual(suggestRepayment(rows({ me: 0, a: 0 }), "me", ["me", "a"]), { from: "me", to: "a", amount: null });
});

test("返金の初期値：自分が関わらないときは、ほかの送金を入れておく", () => {
  const s = suggestRepayment(rows({ me: 0, a: 500, b: -500 }), "me", ["me", "a", "b"]);
  assert.deepEqual(s, { from: "b", to: "a", amount: 500 });
});

test("返金のあとの残高：向きの間違いと返しすぎが分かる", () => {
  const r = rows({ me: -2140, a: 2140 });
  assert.deepEqual(afterRepayment(r, "me", "a", 1000), { fromBefore: -2140, fromAfter: -1140, toBefore: 2140, toAfter: 1140, overpaid: false });
  assert.equal(afterRepayment(r, "me", "a", 3000).overpaid, true);
  // 逆向き（受け取る側が払う側に払う）にすると、払う側の支払いが増えることが見える
  assert.deepEqual(afterRepayment(r, "a", "me", 1000), { fromBefore: 2140, fromAfter: 3140, toBefore: -2140, toAfter: -3140, overpaid: false });
});

test("固定費のカテゴリを名前から推し量る", () => {
  assert.equal(guessCategory("電気代"), "utilities");
  assert.equal(guessCategory("ガス・水道"), "utilities");
  assert.equal(guessCategory("家賃"), "rent");
  assert.equal(guessCategory("Électricité"), "utilities");
  assert.equal(guessCategory("Loyer"), "rent");
  assert.equal(guessCategory("ネット代"), "other");
  assert.equal(guessCategory("ジム"), null);
});

test("開始月の支払日が過ぎていれば、その日（登録するとすぐ記録される）", () => {
  assert.equal(firstDueIfPast("2026-12-01", 25, "2026-12-31"), "2026-12-25");
  assert.equal(firstDueIfPast("2026-12-01", 31, "2026-12-30"), null);
  assert.equal(firstDueIfPast("2027-01-01", 25, "2026-12-31"), null);
});

test("円に小数は入れられない（「42,50」をユーロのつもりで入れても 4250円 にならない）", () => {
  assert.equal(parseMoney("42,50", "JPY"), null);
  assert.equal(parseMoney("42.5", "JPY"), null);
  assert.equal(parseMoney("4,250", "JPY"), 4250);
  assert.equal(parseMoney("12,000", "JPY"), 12000);
  assert.equal(parseMoney("1,234,567", "JPY"), 1234567);
  assert.equal(parseMoney("1,23,4", "JPY"), null);
  assert.equal(parseMoney("１２，０００", "JPY"), 12000);
});
