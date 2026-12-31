import raw from './extra.json'
import type { Dir, Item, Session, State, Word, WordSet } from './types'
import { deckOf, similar } from './deck'

/** 「間をあける」方式。覚えたばかり・見たばかりの単語をすぐに聞かない。前の方式は engine.ts のまま */
const X = raw as unknown as Record<string, { h: string; x: [string, string][] }>
/** 読み込んだ単語データでは、最初から入っている語と同じときだけ使う */
const extra = (w: Word) => { const e = X[w.word]; return e && (!w.example_fr || w.example_ja === e.x[0][1]) ? e : null }
export const hook = (w: Word) => extra(w)?.h ?? ''
export const example = (w: Word, c: number): [string, string] => extra(w)?.x[c] ?? [w.example_fr, w.example_ja]

/** 同じ単語の間に、最低これだけ別の単語をはさむ */
export const GAP = 8
const CAL = /^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)$/
const close = (s: State, a: string, b: string) => a !== b && (CAL.test(a) && CAL.test(b) || similar(a, deckOf(s)).includes(b))
/** 答えの例文は、前に見たものと変える（覚える画面では 0 番を見せている） */
const item = (s: State, k: string, dir: Dir, o: Partial<Item> = {}): Item => { const last = s.ex?.[k], n = extra(deckOf(s).get(k)!) ? 3 : 1; return { k, dir, c: ((last ?? 0) + 1) % n, ...o } }

function arrange(s: State, pool: Item[], tail: string[]): Item[] {
  const out: Item[] = [], left = [...pool], line = [...tail]
  while (left.length) {
    let best = 0, low = Infinity
    left.forEach((x, i) => {
      const at = line.lastIndexOf(x.k), d = line.length - 1 - at
      let v = i * .1 + Math.random() * 1.5
      if (at >= 0 && d < GAP) v += (GAP - d) * 100
      line.slice(-3).forEach(k => { if (close(s, x.k, k)) v += 12 })
      if (v < low) { low = v; best = i }
    })
    const [x] = left.splice(best, 1); out.push(x); line.push(x.k)
  }
  return out
}

const isDue = (s: State, k: string, d: Dir, day: number) => { const c = s.cards[`${k}|${d}`]; return !!c && c.due <= day }
/**
 * 1日の順番。復習は全部の1回目（日→仏）を終えてから、2回目（仏→日）に回る。
 * 新しい単語は、覚えたあと別の組をはさんでから仏→日だけを聞く。日→仏は翌日から。
 */
export function lay(s: State, sets: WordSet[], day: number): Pick<Session, 'seq' | 'ask'> {
  if (sets[0].kind === 'free') return { seq: [{ si: 0, step: 'mix', turn: 1 }], ask: {} }
  const ask: NonNullable<Session['ask']> = {}
  for (const x of sets) if (x.kind === 'review') for (const k of x.ks) {
    if (s.intro[k] === day) { ask[k] = ['fj']; continue } // 今日覚えた語の日→仏は明日から
    const j = isDue(s, k, 'jf', day), f = isDue(s, k, 'fj', day), weak = (s.cards[`${k}|jf`]?.iv ?? 0) <= (s.cards[`${k}|fj`]?.iv ?? 0)
    ask[k] = j && f ? ['jf', 'fj'] : [j ? 'jf' : f ? 'fj' : weak ? 'jf' : 'fj']
  }
  const seq: Session['seq'] = [], news = sets.map((x, i) => [x, i] as const).filter(([x]) => x.kind === 'new').map(([, i]) => i), rev = sets.map((x, i) => [x, i] as const).filter(([x]) => x.kind === 'review').map(([, i]) => i), rev0 = [...rev], wait: number[] = []
  const test = () => seq.push({ si: wait.shift()!, step: 'mix', turn: 1 })
  // 覚えて未確認の組は2つまで。古いほうから、必ず別の組をはさんで確かめる
  while (news.length || rev.length) {
    if (news.length && wait.length < 2) { const i = news.shift()!; seq.push({ si: i, step: 'learn' }); wait.push(i); if (rev.length > news.length) seq.push({ si: rev.shift()!, step: 'mix', turn: 1 }) }
    else { if (rev.length) seq.push({ si: rev.shift()!, step: 'mix', turn: 1 }); if (news.length) test() }
  }
  while (wait.length) test()
  // 2回目がある語だけを集め、10語前後ずつにまとめ直す
  const two = rev0.flatMap(i => sets[i].ks.filter(k => ask[k].length === 2).map(k => [k, i] as const)), n = Math.max(1, Math.round(two.length / 10))
  if (two.length) for (let j = 0; j < n; j++) { const part = two.slice(Math.round(j * two.length / n), Math.round((j + 1) * two.length / n)); seq.push({ si: part[0][1], step: 'mix', turn: 2, ks: part.map(x => x[0]) }) }
  return { seq, ask }
}

export function block(s: State, x: Session, pos: number): { items: Item[]; carry: Item[] } {
  const e = x.seq[pos], set = x.sets[e.si], tail = x.tail ?? []
  const own: Item[] = set.kind === 'free' ? set.ks.map(k => item(s, k, set.dir!)) : set.kind === 'new' ? set.ks.map(k => item(s, k, 'fj', { last: true }))
    : (e.ks ?? set.ks).map(k => item(s, k, x.ask![k][e.turn! - 1], { last: x.ask![k].length === e.turn }))
  // 忘れて送られてきた語が、この組でどうせ出るなら1回にまとめる
  // 1組しかない日は間にはさむ組がないので、別の語を先に出す（今日覚えた語なら仏→日だけ）
  const now = x.seq[pos - 1]?.step === 'learn' && x.seq[pos - 1].si === e.si && set.kind === 'new'
  const warm = !now ? [] : Object.keys(s.intro).filter(k => deckOf(s).has(k) && !set.ks.includes(k) && !tail.slice(-GAP).includes(k)).sort(() => Math.random() - .5).slice(0, GAP).map(k => item(s, k, s.intro[k] < x.day && Math.random() < .5 ? 'jf' : 'fj', { again: true, fill: true }))
  const mine = new Set(own.map(i => i.k)), at = (k: string) => tail.lastIndexOf(k)
  const late = (x.carry ?? []).filter(i => !mine.has(i.k)), r = fit(s, x, [...late, ...own.sort((a, b) => at(a.k) - at(b.k))], [...tail, ...warm.map(i => i.k)], pos)
  return { items: [...warm, ...r.items], carry: r.carry }
}
/** 並べて、間が足りない語は次の組へ送る。最後の組なら、今日の別の語をはさむ */
function fit(s: State, x: Session, pool: Item[], tail: string[], pos: number): { items: Item[]; carry: Item[] } {
  const items: Item[] = [], line = [...tail], carry: Item[] = [], more = x.seq.slice(pos + 1).some(y => y.step === 'mix')
  for (const i of arrange(s, pool, tail)) { const p = line.lastIndexOf(i.k); if (p >= 0 && line.length - 1 - p < GAP) carry.push(i); else { items.push(i); line.push(i.k) } }
  if (!carry.length || more && items.length) return { items, carry }
  for (const i of carry) { items.push(...spacer(s, x, i, line.slice(-GAP), GAP - (line.length - 1 - line.lastIndexOf(i.k)), [])); line.length = 0; line.push(...tail, ...items.map(y => y.k)); items.push(i); line.push(i.k) }
  return { items, carry: [] }
}
/** 練習をはさんで戻るとき：練習で見た語が直後に出ないように、残りを並べ直す */
export function rejoin(s: State, x: Session, seen: string[]): Session {
  if (!x.items || x.finished || !seen.length) return { ...x, tail: [...(x.tail ?? []), ...seen].slice(-60) }
  const tail = [...(x.tail ?? []), ...seen].slice(-60), done = x.items.slice(0, x.i), r = fit(s, x, x.items.slice(x.i), tail, x.pos), items = [...done, ...r.items]
  return { ...x, tail, items, carry: [...(x.carry ?? []), ...r.carry], queue: items.map(i => i.k) }
}
/** 同じ日の出し直しは2回まで。続けて何度も見ても残らないので、あとは翌日に回す */
export const enough = (it: Item) => !!it.fill || (it.n ?? 0) >= 2
/** 間をあけるために、今日できた別の語をはさむ */
function spacer(s: State, x: Session, it: Item, near: string[], n: number, rest: string[]): Item[] {
  const no = new Set([...near, ...rest]), set = x.sets[x.si], fresh = new Set(x.sets.filter(y => y.kind === 'new').flatMap(y => y.ks))
  return [...new Set(x.sets.flatMap(y => y.ks))].filter(k => !no.has(k) && k !== it.k && !close(s, k, it.k)).sort(() => Math.random() - .5).slice(0, Math.max(0, n))
    .map(k => item(s, k, set.dir ?? (fresh.has(k) ? 'fj' : x.ask?.[k]?.[0] ?? 'fj'), { again: true, fill: true }))
}
/** 忘れた語は、直後ではなく6語以上あとに出し直す。この組に入らなければ次の組へ送る */
export function requeue(s: State, x: Session, it: Item): Pick<Session, 'items' | 'carry'> {
  const items = x.items!, again: Item = { ...item(s, it.k, it.dir), again: true, last: it.last, n: (it.n ?? 0) + 1 }
  const line = items.slice(0, x.i + 1), rest = items.slice(x.i + 1), last = rest.map(y => y.k).lastIndexOf(it.k)
  if (last >= 0) return { items: items.map((y, j) => (j === x.i + 1 + last ? { ...y, last: y.last || it.last } : y)), carry: x.carry } // このあともう一度出る
  if (rest.length >= GAP) { const n = Math.min(rest.length, GAP + Math.floor(Math.random() * 3)); return { items: [...line, ...rest.slice(0, n), again, ...rest.slice(n)], carry: x.carry } }
  if (x.seq.slice(x.pos + 1).some(e => e.step === 'mix')) return { items, carry: [...(x.carry ?? []), again] }
  // 最後の組で足りないときは、今日できた語をはさむ
  const add = spacer(s, x, it, [...(x.tail ?? []), it.k].slice(-GAP), GAP - rest.length, rest.map(y => y.k))
  return { items: [...line, ...rest, ...add, again], carry: x.carry }
}
