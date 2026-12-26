import type { Word } from './types'
import { full, vowelStart } from './deck'
export const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/œ/g, 'oe').replace(/[’‘`´]/g, "'").replace(/[-‐–]/g, ' ').replace(/\s+/g, ' ').trim()
export const plain = (s: string) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const split = (s: string): [string, string] => { const m = norm(s).match(/^(un|une|le|la|les|des)\s+(.+)$/) ?? norm(s).match(/^(l')\s*(.+)$/); return m ? [m[1], m[2]] : ['', norm(s)] }

export interface Mark { ch: string; ok: boolean }
/** 入力と正解を並べ、違う文字に印をつける */
export function diff(input: string, answer: string): { input: Mark[]; answer: Mark[] } {
  const a = [...input.normalize('NFC').trim()], b = [...answer.normalize('NFC')]
  const same = (x: string, y: string) => x.toLowerCase() === y.toLowerCase() || norm(x + 'x') === norm(y + 'x')
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j - 1] + (same(a[i - 1], b[j - 1]) ? 0 : 1), d[i - 1][j] + 1, d[i][j - 1] + 1)
  const A: Mark[] = a.map(ch => ({ ch, ok: false })), B: Mark[] = b.map(ch => ({ ch, ok: false }))
  for (let i = a.length, j = b.length; i && j;) {
    const s = same(a[i - 1], b[j - 1])
    if (d[i][j] === d[i - 1][j - 1] + (s ? 0 : 1)) { if (s) A[i - 1].ok = B[j - 1].ok = true; i--; j-- }
    else if (d[i][j] === d[i - 1][j] + 1) i--
    else j--
  }
  return { input: A, answer: B }
}

export type Verdict =
  | { kind: 'ok' | 'gender' | 'accent' | 'wrong'; input: string }
  | { kind: 'hint'; text: string }
/** hint は採点せずに入力し直してもらう場合 */
export function judge(input: string, w: Word, similars: Word[]): Verdict {
  // 冠詞が単語の一部になっている場合に備え、全体の一致を先に見る
  if (norm(input) === norm(full(w))) return { kind: 'ok', input }
  const [art, body] = split(input), target = norm(w.word)
  const near = body !== target && similars.find(s => norm(s.word) === body)
  if (near) return { kind: 'hint', text: `「${near.word}」も近い意味です。ここでは別の単語を答えてください（${w.word[0]} で始まる${[...w.word].length}文字）。` }
  if (plain(body) !== plain(w.word)) return { kind: 'wrong', input }
  if (w.article && w.gender) {
    if (!art) return { kind: 'hint', text: `冠詞もつけて答えてください（${vowelStart(w.word) ? 'un / une' : 'le / la'}）。` }
    if (art === "l'" && vowelStart(w.word)) return { kind: 'hint', text: "l' だと性が分からないので、un か une で答えてください。" }
    if (!(w.gender === 'm' ? ['un', 'le'] : ['une', 'la']).includes(art) && art !== norm(w.article)) return { kind: 'gender', input }
    if (vowelStart(w.word) && /^l[ea]$/.test(art)) return { kind: 'hint', text: '母音の前では le / la が l\' になります。un か une で答えてください。' }
  }
  return { kind: body === target ? 'ok' : 'accent', input }
}
