import { useSyncExternalStore } from "react";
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

export function t(key: string, vars?: Record<string, string | number | null | undefined>): string {
  let s = lang === "fr" ? (fr[key] ?? key) : key;
  // 訳に「単数|複数」があれば n で選ぶ（フランス語は 0 と 1 が単数）
  if (s.includes("|") && typeof vars?.n === "number") s = s.split("|")[vars.n > 1 ? 1 : 0];
  if (vars) s = s.replace(/\{(\w+)\}/g, (_: string, k: string) => String(vars[k] ?? ""));
  return s;
}

/** 文中の区切り。日本語は「・」、フランス語は「 · 」 */
export const dot = () => (lang === "fr" ? " · " : "・");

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
