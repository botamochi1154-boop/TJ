/**
 * 金額ユーティリティ。金額は常に「通貨の最小単位の整数」（円＝1円、ユーロ＝1セント）で扱い、浮動小数点の演算はしない。
 */
import { convertMinor } from "./fx";
import { getCurrency, getDisplayCurrency, getLang, locale, type Currency } from "./i18n";

/** 1件の上限（最小単位）。円なら1億円、ユーロなら100万ユーロ */
export const MAX_AMOUNT = 100_000_000;

export const minorDigits = (c: Currency = getCurrency()) => (c === "EUR" ? 2 : 0);
export const currencySymbol = (c: Currency = getCurrency()) => (c === "EUR" ? "€" : "¥");

/**
 * 12000 → "¥12,000"（ユーロなら 1250 → "12,50 €" / "€12.50"）。sign=true で ＋／− を付ける。
 * currency は記録の通貨（省略時はいま開いているグループの通貨）。
 * 画面の通貨（言語と一緒に切り替える）と違えば、その日のレートで換算して「≈」を付ける（表示だけ）。
 * exact=true なら換算しない（入力の上限など、記録の通貨そのものを見せたいとき）。
 */
export function formatMoney(value: number, opts: { sign?: boolean; currency?: Currency; exact?: boolean } = {}): string {
  const from = opts.currency ?? getCurrency();
  const to = opts.exact ? from : getDisplayCurrency();
  if (to !== from) {
    const converted = convertMinor(value, from, to);
    if (converted !== null) return `≈${formatExact(converted, to, opts.sign)}`;
  }
  return formatExact(value, from, opts.sign);
}

/** 換算なしで、その通貨のまま書く */
function formatExact(value: number, c: Currency, sign?: boolean): string {
  const d = minorDigits(c);
  const abs = Math.abs(value);
  const body =
    c === "JPY" && getLang() === "ja"
      ? `¥${new Intl.NumberFormat("ja-JP").format(abs)}`
      : new Intl.NumberFormat(locale(), { style: "currency", currency: c, currencyDisplay: "narrowSymbol", minimumFractionDigits: d, maximumFractionDigits: d }).format(abs / 10 ** d);
  const b2 = nbsp(body);
  if (sign && value > 0) return `+${b2}`;
  if (value < 0) return `−${b2}`;
  return b2;
}

/** 記号なしの数字（入力欄から離れたときの表示）。1250 → "12,50"（フランス語）/ "12.50" */
export function formatPlain(value: number, c: Currency = getCurrency()): string {
  const d = minorDigits(c);
  return nbsp(new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(value / 10 ** d));
}

/** フランス語の桁区切り（U+202F）は iPhone で幅0になるので、ふつうの改行しない空白にする */
const nbsp = (s: string) => s.replace(/\u202f/g, "\u00a0");

/**
 * 入力中の書き直し（桁区切りを入れる）をしても、カーソルを同じ数字の後ろに保つ。
 * 区切りの直後で消したとき（区切りだけが消えた形で届く）は、その前の数字を消す（forward=true なら後ろの数字）。
 * こうしないと、書き直すたびにカーソルが末尾に飛び、カンマの直後の Backspace が効かない。
 */
export function reformatWithCaret(raw: string, caret: number, prev: string, c: Currency = getCurrency(), forward = false): { value: string; caret: number } {
  const isGroup = (ch: string | undefined) => !!ch && (getLang() === "fr" ? /[\s\u00a0\u202f]/ : /[,\s\u00a0\u202f]/).test(ch);
  if (raw.length === prev.length - 1 && isGroup(prev[caret]) && raw === prev.slice(0, caret) + prev.slice(caret + 1)) {
    if (forward) raw = raw.slice(0, caret) + raw.slice(caret + 1);
    else if (caret > 0) {
      raw = raw.slice(0, caret - 1) + raw.slice(caret);
      caret -= 1;
    }
  }
  const value = formatTyping(raw, c);
  if (value === raw) return { value, caret };
  const keep = [...raw.slice(0, caret)].filter((ch) => !isGroup(ch)).length;
  let i = 0;
  for (let n = 0; i < value.length && n < keep; i++) if (!isGroup(value[i])) n++;
  return { value, caret: i };
}

/**
 * 入力中の表示：打つたびに桁区切りを入れる（銀行アプリと同じ。「150000」ではなく「150,000」）。
 * 円に小数点を打ったとき（ユーロのつもり）は、そのまま残して注意を出す。
 */
export function formatTyping(raw: string, c: Currency = getCurrency()): string {
  const s = toHalfWidth(raw).replace(/[\s\u00a0\u202f¥￥円€]/g, "");
  const fr = getLang() === "fr";
  if (c === "JPY") {
    // フランス語では「,」も小数点のつもりで打たれる
    if (/[.．]/.test(s) || (fr && /,/.test(s))) return raw;
    const digits = s.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
    return digits ? nbsp(new Intl.NumberFormat(locale()).format(Number(digits))) : "";
  }
  // フランス語は「,」も「.」も小数点。日本語の画面では「,」は桁区切りなので捨てる
  const t = fr ? s : s.replace(/,/g, "");
  const i = t.search(/[.,]/);
  const whole = (i < 0 ? t : t.slice(0, i)).replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 7);
  const frac = i < 0 ? null : t.slice(i + 1).replace(/\D/g, "").slice(0, 2);
  if (!whole && frac === null) return "";
  const head = nbsp(new Intl.NumberFormat(locale()).format(Number(whole || "0")));
  return frac === null ? head : `${head}${fr ? "," : "."}${frac}`;
}

/** 入力 → 最小単位の整数。全角数字・桁区切り・通貨記号を許容。不正なら null */
export function parseMoney(input: string, c: Currency = getCurrency()): number | null {
  let s = toHalfWidth(input).replace(/[\s\u00a0\u202f¥￥円€]/g, "");
  if (c === "JPY") {
    // 円に小数はない。「42,50」「42.5」のような入力（ユーロのつもり）は桁区切りとみなさず、不正にする
    if (!/^\d+$/.test(s) && !/^\d{1,3}(,\d{3})+$/.test(s)) return null;
    s = s.replace(/,/g, "");
    if (!/^\d{1,9}$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  }
  // ユーロ：最後の区切り（, か .）のうしろが0〜2桁なら小数点、3桁なら桁区切りとみなす
  const m = /^(.*)([.,])(\d*)$/.exec(s);
  let whole = s;
  let frac = "";
  if (m && m[3].length <= 2) {
    whole = m[1];
    frac = m[3];
  }
  // 整数部は「数字だけ」か「3桁ごとの区切り」だけを認める（12,5,0 のような入力は不正）
  if (!/^\d*$/.test(whole) && !/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(whole)) return null;
  whole = whole.replace(/[.,]/g, "");
  if (!whole && !frac) return null;
  if (!/^\d{1,7}$/.test(whole || "0")) return null;
  const n = Number(whole || "0") * 100 + Number(frac.padEnd(2, "0") || "0");
  return Number.isSafeInteger(n) ? n : null;
}

/** 互換用（円の入力）。新しいコードは parseMoney を使う */
export const parseYen = (input: string) => parseMoney(input, "JPY");
/** 互換用。新しいコードは formatMoney を使う */
export const formatYen = (value: number, opts: { sign?: boolean } = {}) => formatMoney(value, opts);

export function toHalfWidth(s: string): string {
  return s.replace(/[０-９．，]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

/** 最小単位の整数 → 入力欄に入れる文字列（ユーロは "12.50"／フランス語なら "12,50"、円は "1200"） */
export function moneyInputValue(value: number | null | undefined, c: Currency = getCurrency()): string {
  if (value === null || value === undefined) return "";
  // 入力中と同じ見た目（桁区切りつき）で入れておく
  if (c !== "EUR") return formatTyping(String(value), c);
  const s = (value / 100).toFixed(2).replace(/\.00$/, "");
  return formatTyping(getLang() === "fr" ? s.replace(".", ",") : s, c);
}

/**
 * 通貨ごとの合計を「¥12,000 + 45,00 €」のように並べる。first の通貨を先に。何もなければ 0。
 * 画面の通貨に換算できるときは、換算して1つの合計にする（≈ 付き）。
 */
export function formatTotals(totals: Partial<Record<Currency, number>>, first: Currency = getCurrency()): string {
  const to = getDisplayCurrency();
  const entries = (Object.entries(totals) as [Currency, number][]).filter(([, v]) => v);
  if (entries.some(([c]) => c !== to)) {
    let sum = 0;
    for (const [c, v] of entries) {
      const x = convertMinor(v, c, to);
      if (x === null) {
        sum = NaN;
        break;
      }
      sum += x;
    }
    if (!Number.isNaN(sum)) return `≈${formatExact(sum, to)}`;
  }
  const order: Currency[] = first === "EUR" ? ["EUR", "JPY"] : ["JPY", "EUR"];
  const parts = order.filter((c) => totals[c]).map((c) => formatExact(totals[c]!, c));
  return parts.length ? parts.join(" + ") : formatMoney(0, { currency: first });
}

/** 記録の金額を通貨ごとに足す */
export function sumByCurrency(
  items: { amount: number; currency?: Currency }[],
  fallback: Currency = getCurrency(),
): Partial<Record<Currency, number>> {
  const out: Partial<Record<Currency, number>> = {};
  for (const it of items) {
    const c = it.currency ?? fallback;
    out[c] = (out[c] ?? 0) + it.amount;
  }
  return out;
}
