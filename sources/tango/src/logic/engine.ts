import type { Card, Dir, Grade, Session, State, Step, WordSet } from './types'
import { deckOf, similar } from './deck'
import { MASTERED, newCard, relapse, schedule } from './srs'

export const clock = { shift: 0 }
export const today = () => { const d = new Date(Date.now() + clock.shift * 864e5); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) }
export const fresh = (): State => ({ v: 1, deck: null, cards: {}, intro: {}, log: {}, words: {}, seen: {}, session: null, settings: { goal: 50, autoplay: true, rate: 1, jfMode: 'step' }, backup: 0 })
export const cid = (k: string, d: Dir) => `${k}|${d}`
export const cardOf = (s: State, k: string, d: Dir): Card | undefined => s.cards[cid(k, d)]
export const shuffle = <T,>(a: T[]) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
const known = (s: State) => [...deckOf(s).keys()].filter(k => s.intro[k] !== undefined)
const DIRS: Dir[] = ['fj', 'jf']

export type Status = 'new' | 'due' | 'learning' | 'mastered'
export function statusOf(s: State, k: string): Status {
  if (s.intro[k] === undefined) return 'new'
  const cs = DIRS.map(d => cardOf(s, k, d))
  if (cs.some(c => !c || c.due <= today())) return 'due'
  return cs.every(c => c!.iv >= MASTERED) ? 'mastered' : 'learning'
}
/** 習得率の計算では、復習日が来ていても間隔が21日以上なら習得済みとして数える */
export const isMastered = (s: State, k: string) => DIRS.every(d => (cardOf(s, k, d)?.iv ?? 0) >= MASTERED)
export const dueItems = (s: State) => known(s).flatMap(k => DIRS.filter(d => (cardOf(s, k, d)?.due ?? 0) <= today()).map(dir => ({ k, dir }))).sort((a, b) => (cardOf(s, a.k, a.dir)?.due ?? 0) - (cardOf(s, b.k, b.dir)?.due ?? 0))
export const doneToday = (s: State) => s.words[today()] ?? 0
export function streak(s: State) { let d = today(), n = 0; if (!s.log[d]) d--; while (s.log[d]) { n++; d-- } return n }

/** 名詞2：動詞1で混ぜ、似た訳の語は同じ日に入れない */
export function pickNew(s: State, n: number): string[] {
  const deck = deckOf(s), left = [...deck.keys()].filter(k => s.intro[k] === undefined)
  const nouns = left.filter(k => deck.get(k)!.gender), rest = left.filter(k => !deck.get(k)!.gender), order: string[] = []
  const hop = (a: string[]) => a.map((k, i) => [i + (([...k].reduce((x, c) => (x * 131 + c.charCodeAt(0)) % 1000003, 7)) % 40), k] as const).sort((a, b) => a[0] - b[0]).map(x => x[1])
  const N = hop(nouns), R = hop(rest)
  while (N.length || R.length) order.push(...N.splice(0, 2), ...R.splice(0, 1))
  const out: string[] = []
  for (const k of order) { if (out.length >= n) break; if (!similar(k, deck).some(x => out.includes(x))) out.push(k) }
  for (const k of order) { if (out.length >= n) break; if (!out.includes(k)) out.push(k) }
  return out
}
export const SET = 10
export const dueWords = (s: State) => [...new Set(dueItems(s).map(x => x.k))]
/** しばらく出ていない語から順に選ぶ。毎日同じ語で語数を埋めないため、最後に出た日だけで決める */
const longest = (s: State, skip: Set<string>, n: number) => {
  const at = (k: string) => s.seen[k] ?? Math.max(...DIRS.map(d => { const c = cardOf(s, k, d); return c ? c.due - c.iv : 0 }))
  return shuffle(known(s).filter(k => !skip.has(k) && s.intro[k] !== today())).sort((a, b) => at(a) - at(b)).slice(0, n)
}
const chunk = (ks: string[], kind: WordSet['kind']): WordSet[] => { const o: WordSet[] = []; for (let i = 0; i < ks.length; i += SET) o.push({ kind, ks: ks.slice(i, i + SET) }); return o }
/** 今日の単語を10語ずつの組にする。追加は2組（1組だけだと、同じ単語の2方向が続いてしまう）。復習日が来た語を先に、残りを新しい語で埋める */
export function plan(s: State, extra = false): WordSet[] {
  const need = extra ? 2 * SET : Math.max(0, s.settings.goal - doneToday(s))
  // 新しい単語が残っていれば、毎日1組は必ず入れる（復習だけで埋まって先へ進めなくなるのを防ぐ）。
  // ただし復習が1日の語数より1組以上たまっている日は、復習を先に片づける
  const newDone = Object.values(s.intro).filter(d => d === today()).length, left = [...deckOf(s).keys()].some(k => s.intro[k] === undefined)
  const room = !extra && left && !newDone && need >= 2 * SET && dueWords(s).length <= need + SET ? need - SET : need
  const review = dueWords(s).slice(0, room)
  const news = pickNew(s, Math.floor((need - review.length) / SET) * SET)
  const lack = need - review.length - news.length
  const extraWords = longest(s, new Set(dueWords(s)), lack), fill = Math.min((SET - (review.length % SET)) % SET, extraWords.length)
  review.push(...extraWords.splice(0, fill))
  const short = need - review.length - news.length - extraWords.length
  if (short > 0) news.push(...pickNew(s, news.length + short).slice(news.length))
  // 早めの復習は最後に回す。必要な分だけで終えたい日は、その前でやめられる
  return [...chunk(shuffle(review), 'review'), ...chunk(news, 'new'), ...chunk(shuffle(extraWords), 'review').map(x => ({ ...x, early: true }))]
}
/**
 * 出す順番を決める。同じ単語の「仏→日」と「日→仏」を続けると、見たばかりの答えで解けてしまうため、
 * 組Aの後半は組Bの前半のあとに回す（A前 → B前 → A後 → C前 → B後 …）。
 * 復習は、何も見ていない状態で難しい日→仏から聞く。
 */
export function order(sets: WordSet[], from = 0): Session['seq'] {
  const first = (x: WordSet): Step[] => x.kind === 'new' ? ['learn', 'fj'] : [x.dir ?? 'jf']
  const second = (x: WordSet): Step[] => x.kind === 'new' ? ['jf'] : x.kind === 'review' ? ['fj'] : []
  const out: Session['seq'] = [], add = (i: number, st: Step[]) => st.forEach(step => out.push({ si: i, step }))
  for (let i = from; i < sets.length; i++) { add(i, first(sets[i])); if (i > from) add(i - 1, second(sets[i - 1])) }
  if (sets.length > from) add(sets.length - 1, second(sets[sets.length - 1]))
  return out
}
/** 順番の pos 番目を始める */
const at = (sets: WordSet[], seq: Session['seq'], pos: number, missed: string[]): Omit<Session, 'day'> => {
  const { si, step } = seq[pos], x = sets[si]
  return { sets, seq, pos, si, step, queue: shuffle(x.ks), i: 0, round: 1, wrong: [], gate: step !== 'learn' && x.kind !== 'free', finished: false, missed }
}
const begin = (sets: WordSet[]): Session => ({ day: today(), ...at(sets, order(sets), 0, []) })
const advance = (x: Session): Session => ({ day: x.day, ...at(x.sets, x.seq, x.pos + 1, x.missed) })
export function start(s: State, extra = false): State {
  const sets = plan(s, extra); if (!sets.length) return s
  return { ...s, held: null, session: begin(sets) }
}
export type Pool = 'weak' | 'due' | 'all'
export const poolSize = (s: State, p: Pool, dir: Dir) => p === 'due' ? dueItems(s).filter(x => x.dir === dir).length : known(s).length
export function startFree(s: State, o: { type: 'card' | 'type'; dir: Dir; audio: boolean; pool: Pool }): State {
  let ks = o.pool === 'due' ? dueItems(s).filter(x => x.dir === o.dir).map(x => x.k) : known(s)
  if (o.pool === 'weak') ks = ks.sort((a, b) => (cardOf(s, b, o.dir)?.lapses ?? 0) - (cardOf(s, a, o.dir)?.lapses ?? 0) || (cardOf(s, a, o.dir)?.iv ?? 0) - (cardOf(s, b, o.dir)?.iv ?? 0)).slice(0, 30)
  const sets: WordSet[] = [{ kind: 'free', ks: shuffle(ks).slice(0, 20), dir: o.dir, type: o.type, audio: o.audio }]
  return { ...s, held: mainSession(s), session: begin(sets) }
}
/** 「今日」の途中のもの。練習は含めない */
export const mainSession = (s: State): Session | null => { const a = active(s); return a && a.sets[0].kind !== 'free' ? a : active({ ...s, session: s.held ?? null }) }
/** 練習を閉じて「今日」の続きに戻る */
export const backToMain = (s: State): State => ({ ...s, session: mainSession(s), held: null })
/** 今日の途中のもの。組を最後まで終えていれば null */
export function active(s: State) {
  const x = s.session; if (!x?.sets || x.day !== today()) return null
  return x.finished && x.pos === x.seq.length - 1 ? null : x
}
/** 間隔を進めるのは、復習日が来ている語の1回目だけ */
export const isPractice = (s: State, k: string, dir: Dir) => { const x = s.session!; return x.round > 1 || !!x.sets[x.si].audio || (cardOf(s, k, dir)?.due ?? 0) > today() }
export const itemType = (s: State, k: string, dir: Dir): 'card' | 'type' => {
  const x = s.session!.sets[s.session!.si]; if (x.type) return x.type
  if (dir === 'fj' || s.settings.jfMode === 'card') return 'card'
  return s.settings.jfMode === 'type' || (cardOf(s, k, 'jf')?.reps ?? 0) >= 2 ? 'type' : 'card'
}
export function finishLearn(s: State): State {
  const cards = { ...s.cards }, intro = { ...s.intro }, x = s.session!
  for (const k of x.sets[x.si].ks) { intro[k] ??= today(); for (const d of DIRS) cards[cid(k, d)] ??= newCard(today()) }
  return { ...s, cards, intro, session: advance(x) }
}
export const nextSet = (s: State): State => ({ ...s, session: advance(s.session!) })
/** まだ終わっていない組 */
export const restSets = (x: Session) => x.sets.filter((_, i) => x.seq.slice(x.pos + (x.finished ? 1 : 0)).some(e => e.si === i))
/** 評価を記録して次へ。1巡したら間違えた語だけをもう1巡し、全部言えたら次のステップへ */
export function grade(s: State, g: Grade): State {
  const x = s.session!, dir = x.step as Dir, k = x.queue[x.i], id = cid(k, dir), day = today()
  const c = s.cards[id] ?? newCard(day), cards = { ...s.cards }
  if (!isPractice(s, k, dir)) cards[id] = schedule(c, g, day)
  else if (g === 1 && x.round === 1) cards[id] = { ...c, reps: relapse(c), iv: Math.min(c.iv, 1), lapses: c.lapses + 1, due: day + 1 }
  const wrong = g === 1 ? [...x.wrong, k] : x.wrong, missed = g === 1 && !x.missed.includes(k) ? [...x.missed, k] : x.missed
  let n: Session = { ...x, wrong, missed, i: x.i + 1 }, words = s.words, seen = s.seen
  if (n.i >= x.queue.length) {
    const set = x.sets[x.si]
    if (wrong.length) n = { ...n, queue: shuffle(wrong), i: 0, round: x.round + 1, wrong: [], gate: true }
    else if (x.seq.slice(x.pos + 1).some(e => e.si === x.si)) n = advance(n)
    else { n = { ...n, finished: true }; if (set.kind !== 'free') { words = { ...words, [day]: (words[day] ?? 0) + set.ks.length }; seen = { ...seen, ...Object.fromEntries(set.ks.map(k => [k, day])) } } }
  }
  return { ...s, cards, words, seen, log: { ...s.log, [day]: (s.log[day] ?? 0) + 1 }, session: n }
}
/** 以前の版で途中だった学習：いまの組は元の順番で終え、残りの組から新しい順番にする */
const resume = (x: any): Session | null => {
  if (!x?.sets) return null
  if (x.seq) return x
  const w: WordSet = x.sets[x.si], all: Step[] = w.kind === 'new' ? ['learn', 'fj', 'jf'] : w.kind === 'review' ? ['fj', 'jf'] : [x.step]
  const rest = x.finished ? [x.step as Step] : all.slice(all.indexOf(x.step))
  return { ...x, seq: [...rest.map(step => ({ si: x.si, step })), ...order(x.sets, x.si + 1)], pos: 0 }
}
export const upgrade = (x: any): State => {
  const f = fresh(), st = { ...f.settings, ...x.settings }; delete st.newPerDay
  if (![30, 50, 80].includes(st.goal)) st.goal = 50
  return { ...f, ...x, settings: st, session: resume(x.session), held: resume(x.held) }
}
export function restore(text: string): State {
  let x: any; try { x = JSON.parse(text) } catch { throw new Error('学習履歴のファイルとして読めませんでした。') }
  if (!x || x.v !== 1 || typeof x.cards !== 'object' || !x.cards || !x.intro || !x.log) throw new Error('学習履歴のファイルではないようです。')
  return { ...upgrade(x), session: null, held: null }
}
