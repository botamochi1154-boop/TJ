import { useSyncExternalStore } from "react";
import { loadDefaultJapaneseParser } from "budoux";
import { STORAGE_PREFIX } from "./config";
import { fr } from "./i18n-fr";

/**
 * 日本語⇔フランス語。キーは日本語の文言そのもの（訳がなければ日本語のまま出る）。
 * {name} のような部分は vars で埋める。訳漏れは scripts/check-i18n.mjs で検出する。
 */
export type Lang = "ja" | "fr";
export type Currency = "JPY" | "EUR";

const LANG_KEY = `${STORAGE_PREFIX}lang`;

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "ja" || saved === "fr") return saved;
  } catch {
    /* 読めなければ端末の言語で決める */
  }
  return typeof navigator !== "undefined" && /^fr\b/i.test(navigator.language) ? "fr" : "ja";
}

let lang: Lang = typeof window === "undefined" ? "ja" : initialLang();
if (typeof document !== "undefined") document.documentElement.lang = lang;
let currency: Currency = "JPY";
const listeners = new Set<() => void>();

export const getLang = () => lang;
export const locale = () => (lang === "fr" ? "fr-FR" : "ja-JP");

export function setLang(next: Lang) {
  lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* 保存できなくても今回は切り替える */
  }
  if (typeof document !== "undefined") document.documentElement.lang = next;
  listeners.forEach((f) => f());
}

export function onLangChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** あとで t() で訳すキーの目印（その場では訳さない。訳漏れチェックが拾う） */
export const tk = (key: string) => key;

/** 言語が変わったら描き直す */
export function useLang(): Lang {
  return useSyncExternalStore(onLangChange, getLang, getLang);
}

/**
 * 日本語の文を「文節」で折り返すための、見えない区切り（ゼロ幅スペース）。
 * t() が文節の切れ目にだけ入れ、CSS（index.css の word-break: keep-all）でそこ以外では折り返さない。
 * 「いっし／ょに」「押し／てください」のような変な改行を、全画面でまとめて防ぐ（iPhone の Safari でも効く）。
 * 名前・金額などの差し込みの中には入れないので、途中で切れない。
 * 保存・共有・コピーするときは plain() で取り除く（store の call() は自動で取り除く）。
 */
export const ZWSP = "\u200B";
export const plain = (s: string) => s.replace(/[\u200B\u2060]/g, "").replaceAll("\u00a0", " ");
let parser: ReturnType<typeof loadDefaultJapaneseParser> | null = null;
const wrapped = new Map<string, string>();
// 文節の判定が途中で切ってしまう複合語（「立て／替え」など）は、切れ目を入れない
const KEEP = ["立て替え", "受け取り", "受け取る", "受け取っ", "取り消し", "取り消す", "取り消せ", "貸し借り", "割り勘", "割り方", "引き継ぎ", "入れ直", "払い待ち", "未入力", "再入力", "精算前", "精算済み"];
const keepRe = new RegExp(KEEP.map((w) => [...w].join("\u200B?")).join("|"), "g");
const joinKept = (s: string) => s.replace(keepRe, (m) => m.replaceAll("\u200B", ""));
function wrapJa(tpl: string): string {
  if (tpl.length < 8) return tpl;
  let w = wrapped.get(tpl);
  if (w === undefined) {
    parser ??= loadDefaultJapaneseParser();
    const p = parser;
    w = tpl
      .split(/(\{\w+\})/)
      .map((seg) => (!seg || /^\{\w+\}$/.test(seg) ? seg : joinKept(p.parse(seg).join(ZWSP))))
      .join("");
    wrapped.set(tpl, w);
  }
  return w;
}
/** 日本語の文（差し込みのない、地の文）を文節の切れ目つきにする */
export const wrapPhrases = (text: string) => (lang === "ja" ? wrapJa(text) : text);

export function t(key: string, vars?: Record<string, string | number | null | undefined>): string {
  let s = lang === "fr" ? (fr[key] ?? key) : wrapJa(key);
  // 訳に「単数|複数」があれば n で選ぶ（フランス語は 0 と 1 が単数）
  if (s.includes("|") && typeof vars?.n === "number") s = s.split("|")[vars.n > 1 ? 1 : 0];
  if (vars)
    s = s.replace(/\{(\w+)\}/g, (_: string, k: string, at: number) => {
      const v = String(vars[k] ?? "");
      // 日本語：かな・漢字・閉じ括弧・〜・「・」の直後に差し込むときは、その前で改行してよい印を入れる（「第{n}回」「（{date}）」などは入れない）
      return lang === "ja" && at > 0 && /[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}ー〜・）」』]/u.test(s[at - 1]) && s[at - 1] !== "第" ? ZWSP + v : v;
    });
  return s;
}

/** 文中の区切り。日本語は「・」、フランス語は「 · 」 */
export const dot = () => (lang === "fr" ? " · " : "・" + ZWSP);

/** 表示中のグループの通貨（読み込み時に store が設定する） */
export const getCurrency = () => currency;

/**
 * 画面に出す通貨（この端末だけ）。言語と一緒に切り替える：日本語＝円、フランス語＝ユーロ。
 * 記録の通貨と違うときは、money.ts の formatMoney がその日のレートで換算して「≈」付きで出す。
 */
export const getDisplayCurrency = (): Currency => (lang === "fr" ? "EUR" : "JPY");
export function setCurrency(c: Currency) {
  currency = c;
}
