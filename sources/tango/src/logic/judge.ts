import type { Word } from './types'
import { full, vowelStart } from './deck'
/** 大文字・全角・引用符やハイフンの種類・末尾の句読点など、つづりと関係のない違いをそろえる */
export const norm = (s: string) => s.replace(/[’‘`´ʼʹ′＇]/g, "'").normalize('NFKC').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .replace(/[-‐‑‒–—]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/^[\s"«»“”]+|[\s.,!?;:…。、・"«»“”]+$/g, '').replace(/\s*'\s*/g, "'").replace(/\s+/g, ' ').trim()
export const plain = (s: string) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const DET = /^(un|une|le|la|les|des|du|de la|mon|ma|mes|ton|ta|tes|son|sa|ses|ce|cet|cette|ces)\s+(.+)$/
const split = (s: string): [string, string] => { const t = norm(s), m = t.match(/^(de l'|l'|d')(.+)$/) ?? t.match(/^(de la)\s+(.+)$/) ?? t.match(DET); return m ? [m[1], m[2]] : ['', t] }
const flat = (s: string) => s.replace(/ /g, '')
/** どちらも正しいつづり */
const ALSO: Record<string, string[]> = { clé: ['clef'], connaître: ['connaitre'], août: ['aout'] }

export interface Mark { ch: string; ok: boolean }
/** 入力と正解を並べ、違う文字に印をつける */
export function diff(input: string, answer: string): { input: Mark[]; answer: Mark[] } {
  const a = [...input.normalize('NFKC').replace(/[\s.,!?;:…。、]+$/, '').trim()], b = [...answer.normalize('NFC')]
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
  // 冠詞が単語の一部になっている場合に備え、全体の一致を先に見る（空白の抜けは問わない）
  if (flat(norm(input)) === flat(norm(full(w)))) return { kind: 'ok', input }
  let [art, body] = split(input)
  const target = norm(w.word), noun = !!w.gender
  if (!noun) { if (norm(input) === target) return { kind: 'ok', input }; const refl = norm(input).match(/^(?:se |s')(.+)$/); if (refl) body = refl[1] } // se / s' つきの動詞も認める
  if (ALSO[w.word]?.includes(body) || flat(body) === flat(target)) body = target
  const near = body !== target && similars.find(s => norm(s.word) === body)
  if (near) return { kind: 'hint', text: `「${near.word}」も近い意味です。ここでは別の単語を答えてください（${w.word[0]} で始まる${[...w.word].length}文字）。` }
  const mass = w.article === "l'", want = mass ? "l'" : vowelStart(w.word) ? 'un か une' : 'le か la'
  if (plain(body) !== plain(w.word)) return noun && [plain(w.word) + 's', plain(w.word) + 'x'].includes(plain(body)) ? { kind: 'hint', text: `複数形になっています。1つのときの形で、${w.article ? want + ' をつけて' : ''}答えてください。` } : { kind: 'wrong', input }
  if (w.article && noun) {
    if (!art) return { kind: 'hint', text: `冠詞もつけて答えてください（${want}）。` }
    if (mass && /^(l'|de l')$/.test(art)) return { kind: body === target ? 'ok' : 'accent', input }
    if (art === "l'" && vowelStart(w.word)) return { kind: 'hint', text: "l' だと性が分からないので、un か une で答えてください。" }
    if (!/^(un|une|le|la)$/.test(art)) return { kind: 'hint', text: `ここでは ${want} をつけて答えてください。` }
    if (!(w.gender === 'm' ? ['un', 'le'] : ['une', 'la']).includes(art)) return { kind: 'gender', input }
    if (vowelStart(w.word) && /^l[ea]$/.test(art)) return { kind: 'hint', text: '母音の前では le / la が l\' になります。un か une で答えてください。' }
  }
  return { kind: body === target ? 'ok' : 'accent', input }
}
