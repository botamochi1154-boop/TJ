import { Fragment, type ReactNode } from "react";
import { t, wrapPhrases } from "./i18n";

/*
 * 日本語の文節での折り返しは t() が全体で行う（i18n.ts の ZWSP）。
 * ここに残っている tt / ph / phrases は、前からの呼び出し口を変えないための薄い包み。
 */

/** 地の文（ユーザーの入力ではない日本語）を文節で折り返す */
export function phrases(text: string): ReactNode {
  return wrapPhrases(text);
}

/** t() と同じ（前から使っている呼び出し口） */
export function tt(key: string, vars?: Parameters<typeof t>[1]): ReactNode {
  return t(key, vars);
}

/** props で受け取った文（文字列のときだけ）を文節で折り返す */
export function ph(node: ReactNode): ReactNode {
  return typeof node === "string" ? wrapPhrases(node) : node;
}

/** 改行させない（日付・時刻・金額など、途中で切れると読みにくいもの） */
export const nw = (node: ReactNode) => <span className="whitespace-nowrap">{node}</span>;

/** t() と同じだが、差し込みに要素（nw で包んだ日付など）を使える */
export function tn(key: string, vars: Record<string, ReactNode>): ReactNode {
  const names = Object.keys(vars);
  const marked = Object.fromEntries(names.map((k, i) => [k, typeof vars[k] === "number" ? (vars[k] as number) : `\u0001${i}\u0001`]));
  const parts = t(key, marked).split(/\u0001(\d+)\u0001/);
  return parts.map((p, i) => (i % 2 ? <Fragment key={i}>{vars[names[Number(p)]]}</Fragment> : p));
}
