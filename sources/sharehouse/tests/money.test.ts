import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, moneyInputValue, parseMoney } from "../src/lib/money";
import { setCurrency, setLang, t } from "../src/lib/i18n";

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
  assert.equal(t("必要な送金は{n}回だけ", { n: 1 }), "1 seul paiement nécessaire");
  assert.equal(t("必要な送金は{n}回だけ", { n: 3 }), "Seulement 3 paiements nécessaires");
  assert.equal(t("{name}が立替", { name: "Léa" }), "Avancé par Léa");
  assert.equal(t("訳のない文"), "訳のない文");
  setLang("ja");
  assert.equal(t("必要な送金は{n}回だけ", { n: 3 }), "必要な送金は3回だけ");
});
