import type { ReactNode } from "react";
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
