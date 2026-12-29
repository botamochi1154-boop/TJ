import raw from './words.json'
import type { State, Word } from './types'
export const builtin = raw as Word[]

/** 学習履歴は単語そのものに結びつける（データを差し替えても、同じ語の記録は残る） */
export function keyed(words: Word[]): Map<string, Word> {
  const m = new Map<string, Word>()
  for (const w of words) { let k = w.word; if (m.has(k)) k += '#' + (w.gender || w.meaning); if (!m.has(k)) m.set(k, w) }
  return m
}
let cache: { src: Word[]; map: Map<string, Word> } | null = null
export const deckOf = (s: State) => {
  const src = s.deck ?? builtin
  if (cache?.src !== src) cache = { src, map: keyed(src) }
  return cache.map
}

const GROUPS = 'travail boulot|an année|rue route chemin|chambre salle pièce|endroit lieu place|faute erreur|savoir connaître|mère maman|père papa|homme mec|type genre|voir regarder|entendre écouter|porter mettre|femme fille|plan carte|femme madame|homme monsieur|soir nuit|revenir rentrer|poser mettre|savoir pouvoir'.split('|').map(g => g.split(' '))
/** 訳が近く、日本語だけでは区別しにくい語 */
export function similar(k: string, deck: Map<string, Word>): string[] {
  const me = deck.get(k); if (!me) return []
  const out = new Set(GROUPS.filter(g => g.includes(me.word)).flat())
  for (const [o, w] of deck) if (w.meaning === me.meaning) out.add(o)
  out.delete(k); return [...out].filter(o => deck.has(o))
}

/** 日→仏の問題文。訳の括弧書きに答えのつづりが入っているときだけ、答えを見るまで隠す */
export const prompt = (w: Word) => w.meaning.replace(/[（(][^（）()]*[)）]/g, m => m.toLowerCase().includes(w.word.toLowerCase()) ? '' : m).trim() || w.meaning

export const vowelStart = (w: string) => /^[aeiouyàâéèêëîïôœ]/i.test(w) || (/^h/i.test(w) && !/^(haricot|héros|hasard|haut|hibou|homard|honte|hors)/i.test(w))
export const full = (w: Word) => (w.article ? w.article + (/['’]$/.test(w.article) ? '' : ' ') : '') + w.word

const HEAD: Record<string, string> = {
  id: 'id', word: 'word', article: 'article', gender: 'gender', meaning: 'meaning', example_fr: 'example_fr', example_ja: 'example_ja', level: 'level', note: 'note',
  フランス語: 'word', 冠詞: 'article', 性: 'gender', 日本語: 'meaning', 例文: 'example_fr', 例文訳: 'example_ja', レベル: 'level', メモ: 'note',
  je: 'c0', tu: 'c1', 'il/elle': 'c2', nous: 'c3', vous: 'c4', 'ils/elles': 'c5',
}
function csvRows(t: string): string[][] {
  const sep = t.split('\n')[0].includes('\t') ? '\t' : ','
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"' && !cell) q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()))
}
/** JSON（配列）か CSV を単語データに変換する。読めなければ理由を投げる */
export function parseDeck(text: string): Word[] {
  const t = text.replace(/^\uFEFF/, '').trim()
  let recs: Record<string, unknown>[]
  if (/^[[{]/.test(t)) {
    let j: any; try { j = JSON.parse(t) } catch { throw new Error('JSONの書式が正しくありません。') }
    recs = Array.isArray(j) ? j : j.words
    if (!Array.isArray(recs)) throw new Error('単語の配列が見つかりません。')
  } else {
    const [h, ...rows] = csvRows(t)
    const cols = (h ?? []).map(x => HEAD[x.trim()] ?? HEAD[x.trim().toLowerCase()] ?? '')
    if (!cols.includes('word') || !cols.includes('meaning')) throw new Error('1行目に word と meaning（または フランス語 と 日本語）の列名が必要です。')
    recs = rows.map(r => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? '']).filter(([c]) => c)))
  }
  const s = (v: unknown) => (v == null ? '' : String(v).trim().normalize('NFC'))
  const out: Word[] = []
  recs.forEach((r, i) => {
    if (!r || typeof r !== 'object') return
    const word = s(r.word), meaning = s(r.meaning); if (!word || !meaning) return
    const g = s(r.gender).toLowerCase(); let article = s(r.article)
    const gender = /^(m|男)/.test(g) ? 'm' : /^(f|女)/.test(g) ? 'f' : /^(le|un)$/i.test(article) ? 'm' : /^(la|une)$/i.test(article) ? 'f' : null
    const known = builtin.find(b => b.word === word)
    // l' では性が見えないので un / une で示す
    if (known?.article === "l'" && known.gender === gender) article = "l'"
    else if (gender && (!article ? !(known && known.gender === gender && !known.article) : /^l['’]$/i.test(article))) article = vowelStart(word) ? (gender === 'm' ? 'un' : 'une') : gender === 'm' ? 'le' : 'la'
    const conj = Array.isArray(r.conj) ? r.conj.map(s) : [0, 1, 2, 3, 4, 5].map(n => s(r['c' + n]))
    out.push({ id: s(r.id) || String(i + 1), word, article, gender, meaning, example_fr: s(r.example_fr), example_ja: s(r.example_ja), level: s(r.level), ...(s(r.note) || known?.note ? { note: s(r.note) || known!.note } : {}), ...(conj.some(Boolean) ? { conj } : {}) })
  })
  if (!out.length) throw new Error('読み込める単語がありませんでした。')
  return out
}
