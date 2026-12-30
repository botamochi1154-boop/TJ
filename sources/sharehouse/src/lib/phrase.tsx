import { Fragment, type ReactNode } from "react";
import { loadDefaultJapaneseParser } from "budoux";
import { getLang, t } from "./i18n";

/**
 * 日本語の長めの文を「文節」で折り返すための表示用の訳。
 * 「いっし／ょに」のような変な改行を防ぐ。文節の切れ目に <wbr> を入れ、それ以外では折り返さない（word-break: keep-all）。
 * 名前・金額などの差し込み（{name} など）は途中で切らず、前後の助詞ともくっつけておく。
 * 画面に出す文だけに使う。共有メッセージ・aria-label・placeholder などの文字列には t() を使う。
 * 1行で省略する所（truncate / whitespace-nowrap）にも使わない。<wbr> があるとそこで折り返してしまう。
 */
let parser: ReturnType<typeof loadDefaultJapaneseParser> | null = null;

type Piece = { text: string; literal: boolean };

function render(pieces: Piece[]): ReactNode {
  return (
    <span className="phrase">
      {pieces.map((p, i) => (
        <Fragment key={i}>
          {/* 切れ目にできるのは、前後どちらも文の地の部分のときだけ */}
          {i > 0 && p.literal && pieces[i - 1].literal && <wbr />}
          {p.text}
        </Fragment>
      ))}
    </span>
  );
}

function split(text: string): string[] {
  parser ??= loadDefaultJapaneseParser();
  return parser.parse(text);
}

export function phrases(text: string): ReactNode {
  if (getLang() !== "ja" || text.length < 12) return text;
  const parts = split(text);
  return parts.length < 2 ? text : render(parts.map((p) => ({ text: p, literal: true })));
}

/** t() の結果を、文節で折り返す形で返す（画面の本文用） */
export function tt(key: string, vars?: Parameters<typeof t>[1]): ReactNode {
  const full = t(key, vars);
  if (getLang() !== "ja" || full.length < 12) return full;
  const pieces: Piece[] = [];
  for (const seg of key.split(/(\{\w+\})/)) {
    if (!seg) continue;
    const m = /^\{(\w+)\}$/.exec(seg);
    if (m) pieces.push({ text: String(vars?.[m[1]] ?? ""), literal: false });
    else for (const p of split(seg)) pieces.push({ text: p, literal: true });
  }
  return render(pieces);
}

/** props で受け取った文（文字列のときだけ）を文節で折り返す */
export function ph(node: ReactNode): ReactNode {
  return typeof node === "string" ? phrases(node) : node;
}
