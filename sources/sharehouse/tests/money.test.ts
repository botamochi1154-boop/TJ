import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, formatTyping, moneyInputValue, parseMoney, reformatWithCaret } from "../src/lib/money";
import { plain, setCurrency, setLang, t } from "../src/lib/i18n";
import type { Expense } from "../src/lib/types";

test("円：入力の読み取り（全角・桁区切り・記号を許す）", () => {
  assert.equal(parseMoney("１２，０００", "JPY"), 12000);
  assert.equal(parseMoney("¥3,500", "JPY"), 3500);
  assert.equal(parseMoney("12.5", "JPY"), null);
});

test("ユーロ：セントの整数で持つ（, も . も小数点として読む）", () => {
  assert.equal(parseMoney("12,50", "EUR"), 1250);
  assert.equal(parseMoney("12.5", "EUR"), 1250);
  assert.equal(parseMoney("1.234,56", "EUR"), 123456);
  assert.equal(parseMoney("1 234,5 €", "EUR"), 123450);
  assert.equal(parseMoney("1,234", "EUR"), 123400); // 3桁なら桁区切り
  assert.equal(parseMoney("12,345", "EUR"), 1234500);
  assert.equal(parseMoney("12,5,0", "EUR"), null);
  assert.equal(parseMoney("", "EUR"), null);
  assert.equal(parseMoney(",", "EUR"), null);
  assert.equal(parseMoney("0,5", "EUR"), 50);
});

test("表示：言語と通貨に合わせる", () => {
  setLang("ja");
  setCurrency("JPY");
  assert.equal(formatMoney(12000), "¥12,000");
  assert.equal(formatMoney(-500, { sign: true }), "−¥500");
  setLang("fr");
  setCurrency("EUR");
  assert.match(formatMoney(1250).replace(/\s/g, " "), /^12,50 €$/);
  assert.equal(moneyInputValue(1250), "12,50");
  setLang("ja");
  assert.equal(moneyInputValue(1250), "12.50");
  setCurrency("JPY");
});

test("翻訳：差し込みと単数・複数", () => {
  setLang("fr");
  assert.equal(t("支払い {n}件", { n: 1 }), "1 paiement");
  assert.equal(t("支払い {n}件", { n: 3 }), "3 paiements");
  assert.equal(t("{name}から受け取る", { name: "Léa" }), "Recevoir de Léa");
  assert.equal(t("訳のない文"), "訳のない文");
  setLang("ja");
  assert.equal(plain(t("支払い {n}件", { n: 3 })), "支払い 3件");
});

test("通貨を変えたあと：前の通貨の予算は入れ直し（stale）・使用額は同じ通貨だけ・合計は通貨ごと", async () => {
  const { effectiveBudget, spentInMonth, spentByCurrency, currencyChangedMonth } = await import("../src/lib/budget");
  const { formatTotals, sumByCurrency } = await import("../src/lib/money");
  setLang("ja");
  setCurrency("EUR");
  // 2026-12-30 15:00 UTC = 日本時間 12/31 → 変えた月は 12月
  const house = { currency: "EUR" as const, currency_changed_at: "2026-12-30T15:00:00Z" };
  assert.equal(currencyChangedMonth(house), "2026-12-01");
  assert.equal(currencyChangedMonth({ currency_changed_at: "2026-12-31T15:30:00Z" }), "2027-01-01");
  const budgets = [
    { house_id: "h", month: "2026-10-01", scope: "total" as const, amount: 100000, currency: "JPY" as const },
  ];
  // 変える前の月は、記録したときの通貨のまま見られる
  assert.deepEqual(effectiveBudget(budgets, "2026-11-01", "total", house), { amount: 100000, from: "2026-10-01", currency: "JPY", stale: false });
  // 変えた月からは入れ直してもらう（換算しない）
  assert.equal(effectiveBudget(budgets, "2026-12-01", "total", house)?.stale, true);
  assert.equal(effectiveBudget(budgets, "2027-01-01", "total", house)?.stale, true);
  // 入れ直したら新しい通貨で効く
  const re = [...budgets, { house_id: "h", month: "2026-12-01", scope: "total" as const, amount: 120000, currency: "EUR" as const }];
  assert.deepEqual(effectiveBudget(re, "2027-01-01", "total", house), { amount: 120000, from: "2026-12-01", currency: "EUR", stale: false });

  const e = (amount: number, currency: "JPY" | "EUR"): Expense =>
    ({
      id: `${amount}${currency}`, house_id: "h", spent_on: "2026-12-10", category: "food", amount, memo: "", paid_by: "a", split_method: "equal",
      closing_id: null, created_by: "a", created_at: "", updated_at: "", version: 1, kind: "expense", recurring_id: null, recurring_month: null, currency,
      expense_shares: [{ expense_id: "x", user_id: "a", input: 0, share: amount / 2 }, { expense_id: "x", user_id: "b", input: 0, share: amount / 2 }],
    });
  const list = [e(3000, "JPY"), e(4550, "EUR"), e(1000, "EUR")];
  assert.equal(spentInMonth(list, "2026-12-01", "total", "EUR"), 5550);
  assert.equal(spentInMonth(list, "2026-12-01", "total", "JPY"), 3000);
  assert.deepEqual(spentByCurrency(list, "2026-12-01", "total"), { JPY: 3000, EUR: 5550 });
  assert.equal(formatTotals(sumByCurrency(list), "EUR").replace(/\s/g, " "), "€55.50 + ¥3,000");
  setCurrency("JPY");
});

test("表示だけの換算：フランス語・€ にすると円の記録を ≈ 付きで換算（記録の通貨そのものは exact で出せる）", async () => {
  const { setRateForTest, convertMinor } = await import("../src/lib/fx");
  const { formatTotals } = await import("../src/lib/money");
  const r = { jpyPerEur: 173.24, date: "2026-12-30", fetchedAt: Date.now() };
  // 円 ↔ ユーロ（セント）。セントに丸めるので、往復すると1円ほどずれることがある（表示の目安なので問題ない）
  assert.equal(convertMinor(75000, "JPY", "EUR", r), 43293); // 75,000円 ≒ 432,93 €
  assert.ok(Math.abs(convertMinor(43293, "EUR", "JPY", r)! - 75000) <= 1);
  assert.equal(convertMinor(500, "JPY", "JPY", r), 500);
  assert.equal(convertMinor(500, "JPY", "EUR", null), null);

  setCurrency("JPY"); // グループ（記録）の通貨は円
  setRateForTest(r);
  setLang("fr"); // 画面はユーロ
  assert.equal(formatMoney(75000).replace(/\s/g, " "), "≈432,93 €");
  assert.equal(formatMoney(-1500, { sign: true }).replace(/\s/g, " "), "≈−8,66 €");
  assert.equal(formatMoney(75000, { exact: true }).replace(/\s/g, " "), "75 000 ¥");
  // 円とユーロが混ざった合計は、画面の通貨に換算して1つに
  assert.equal(formatTotals({ JPY: 75000, EUR: 1000 }).replace(/\s/g, " "), "≈442,93 €");
  // 日本語・¥ に戻すと換算しない
  setLang("ja");
  assert.equal(formatMoney(75000), "¥75,000");
  // ユーロの記録は日本語のとき円に換算
  assert.equal(formatMoney(1000, { currency: "EUR" }), "≈¥1,732");
  // レートが取れていなければ換算せず、記録の通貨で出す
  setRateForTest(null);
  setLang("fr");
  assert.equal(formatMoney(75000).replace(/\s/g, " "), "75 000 ¥");
  setLang("ja");
});

test("日本語は文節の切れ目にだけ見えない区切りが入る（名前・金額の中には入らない）", () => {
  setLang("ja");
  const s = t("{name}さんが「払った」を押しました。届いたら押してください。", { name: "あおと" });
  assert.ok(s.includes("\u200B"), "区切りが入っていない");
  assert.ok(s.startsWith("あおとさんが"), "名前と助詞が離れている");
  assert.ok(!s.includes("押し\u200Bて"), "「押し／て」で切れる");
  assert.equal(plain(s), "あおとさんが「払った」を押しました。届いたら押してください。");
  const m = t("残り {amount}", { amount: "¥12,000" });
  assert.ok(m.includes("¥12,000"), "金額の中に区切りが入った");
  setLang("fr");
  assert.ok(!t("{name}さんに払う", { name: "Léa" }).includes("\u200B"), "フランス語に区切りが入った");
  setLang("ja");
});

test("「立て替え」「受け取り」などの複合語は途中で切れない", () => {
  setLang("ja");
  for (const key of ["立て替えを記録", "受け取り待ちの支払いがあるため変更できません", "払った人がいるため取り消せません", "貸し借りはありません"]) {
    const s = t(key, { name: "あおと" });
    for (const w of ["立て替え", "受け取り", "取り消せ", "貸し借り"]) {
      if (plain(s).includes(w)) assert.ok(s.includes(w), `「${w}」が切れている: ${JSON.stringify(s)}`);
    }
  }
});

test("入力中も桁区切りを入れる（打った数字がそのまま読める）", () => {
  setLang("ja");
  assert.equal(formatTyping("150000", "JPY"), "150,000");
  assert.equal(formatTyping("1,5000", "JPY"), "15,000");
  assert.equal(formatTyping("００１２", "JPY"), "12");
  assert.equal(formatTyping("", "JPY"), "");
  assert.equal(formatTyping("42.5", "JPY"), "42.5"); // 円に小数点：そのまま残して注意を出す
  assert.equal(parseMoney(formatTyping("150000", "JPY"), "JPY"), 150000);
  assert.equal(formatTyping("1234.56", "EUR"), "1,234.56");
  assert.equal(formatTyping("1,2345", "EUR"), "12,345");
  assert.equal(parseMoney(formatTyping("1234.5", "EUR"), "EUR"), 123450);
  setLang("fr");
  assert.equal(formatTyping("1234,5", "EUR"), "1\u00a0234,5");
  assert.equal(formatTyping("1\u00a02345", "EUR"), "12\u00a0345");
  assert.equal(formatTyping("12.", "EUR"), "12,");
  assert.equal(parseMoney(formatTyping("1234,56", "EUR"), "EUR"), 123456);
  assert.equal(moneyInputValue(150000, "JPY"), "150\u00a0000");
  setLang("ja");
  assert.equal(moneyInputValue(150000, "JPY"), "150,000");
});

test("入力中の書き直しでカーソルが末尾に飛ばない・カンマの直後で消すと前の数字が消える", () => {
  setLang("ja");
  // 「999」の1文字目の後ろに「1」→「9,199」、カーソルは「91」の後ろ
  assert.deepEqual(reformatWithCaret("9199", 2, "999", "JPY"), { value: "9,199", caret: 3 });
  // 末尾に打つ：そのまま末尾
  assert.deepEqual(reformatWithCaret("1,250", 5, "1,25", "JPY"), { value: "1,250", caret: 5 });
  // 「1,250」のカンマの直後で Backspace（カンマが消えた形で届く）→ 前の「1」を消して「250」
  assert.deepEqual(reformatWithCaret("1250", 1, "1,250", "JPY"), { value: "250", caret: 0 });
  // 「12,500」の「5」を消す → 「1,200」、カーソルは「12」の後ろ（「1,2」の後ろ）
  assert.deepEqual(reformatWithCaret("12,00", 3, "12,500", "JPY"), { value: "1,200", caret: 3 });
  // ユーロ（日本語の画面）
  assert.deepEqual(reformatWithCaret("1234.5", 4, "123.5", "EUR"), { value: "1,234.5", caret: 5 });
  setLang("fr");
  assert.deepEqual(reformatWithCaret("1250", 1, "1\u00a0250", "EUR"), { value: "250", caret: 0 });
  assert.deepEqual(reformatWithCaret("9199", 2, "999", "JPY"), { value: "9\u00a0199", caret: 3 });
  setLang("ja");
});
