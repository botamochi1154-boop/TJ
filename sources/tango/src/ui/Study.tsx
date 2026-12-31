import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Dir, Grade, State, Word } from '../logic/types'
import { deckOf, full, prompt, similar } from '../logic/deck'
import { active, cardOf, doneToday, finishLearn, grade, isPractice, itemType, nextSet, restSets, start, today } from '../logic/engine'
import { newCard, schedule } from '../logic/srs'
import { diff, judge, type Mark, type Verdict } from '../logic/judge'
import { enough, example, hook } from '../logic/spaced'
import { hush, speak } from '../speech'
import { Bar, Btn, Close, Fr, Say, Seg, SoundNote, Stage, kind, tint } from './parts'

type Set = (f: (s: State) => State, mode?: 'rated' | 'setting') => void
type P = { s: State; set: Set; quit: () => void; undo: (() => void) | null }
const NAME = { learn: '覚える', fj: '仏→日', jf: '日→仏', mix: '思い出す' }
const GRADES: [Grade, string][] = [[1, '忘れた'], [2, '難しい'], [3, '普通'], [4, '簡単']]
const ACCENTS = [...'éèêëàâçùûôœî']
const days = (n: number) => (n < 30 ? `${n}日後` : n < 365 ? `約${Math.round(n / 30)}か月後` : '1年後')

const Undo = ({ undo }: { undo: (() => void) | null }) => <button type="button" disabled={!undo} onClick={() => undo?.()} className="min-h-12 min-w-11 shrink-0 px-1 text-sm underline underline-offset-4">戻す</button>

export function Study(p: P) {
  const x = p.s.session!
  if (x.finished) return <SetDone {...p} />
  if (x.step === 'learn') return <Learn key={x.pos} {...p} />
  if (x.gate) return <Gate key={x.step + x.round} {...p} />
  return <Question key={`${x.pos}${x.si}${x.step}${x.round}-${x.i}`} {...p} />
}

/** ステップの前に、これから何を何問やるかを見せる */
function Gate({ s, set, quit, undo }: P) {
  const x = s.session!, one = x.items?.every(i => i.dir === x.items![0].dir) ? x.items[0].dir : null, step = x.items ? one ?? 'mix' : x.step, spaced = !!x.items, w = x.sets[x.si], n = x.queue.length, again = x.round > 1, apart = x.seq[x.pos - 1]?.si !== x.si, born = useRef(performance.now())
  const ok = () => { if (performance.now() - born.current > 400) set(o => ({ ...o, session: { ...o.session!, gate: false } })) }
  useKeys(e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ok() } })
  return <Stage top={<div className="flex items-center"><Close onClick={quit} /><span className="flex-1 text-sm text-mute">{w.kind === 'new' ? '新しい単語' : w.kind === 'review' ? (w.early ? '早めの復習' : '復習') : '練習'}</span><Undo undo={undo} /></div>} foot={<Btn main onClick={ok}>{n}問を始める</Btn>}>
    <div><div className="flex gap-1" aria-hidden>{x.seq.map((_, i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= x.pos ? 'bg-ink' : 'bg-soft'}`} />)}</div><p className="mt-1 text-sm"><b>{NAME[step]}</b><span className="text-mute">　{x.seq.length}ステップ中 {x.pos + 1}</span></p></div>
    <div className="my-auto"><h1 className="text-4xl font-bold">{step === 'mix' ? '見て、思い出す' : again ? '忘れた単語をもう一度' : step === 'fj' ? 'フランス語を見て、意味を思い出す' : '日本語を見て、フランス語を思い出す'}</h1>
      <p className="mt-4 text-2xl">{again ? `${n}語だけ` : `${n}語を1問ずつ`}</p>
      <p className="mt-4 text-mute">{spaced ? (w.kind === 'new' ? '少し前に覚えた単語です。日→仏は、明日から出します。' : x.seq[x.pos].turn === 2 ? '今日の復習を、反対向きで聞きます。' : '前の日までに覚えた単語です。') + (x.items!.some(i => i.again && !i.fill) ? 'さっき忘れた単語も入っています。' : x.items!.some(i => i.fill) ? '別の単語も混ぜて出します。' : '') : again ? '全部思い出せたら次へ進みます。明日の復習にも入ります。' : w.kind === 'new' ? (x.step === 'fj' ? `いま覚えた${n}語です。順番は変えてあります。` : `今日覚えた${n}語です。${apart ? '時間をあけて、もう一度思い出します。' : ''}`) : x.step === 'jf' ? '前の日までに覚えた単語です。' : `今日の復習の${n}語を、反対向きで聞きます。`}</p></div>
  </Stage>
}

function Learn({ s, set, quit }: P) {
  const x = s.session!, deck = deckOf(s), ws = x.sets[x.si].ks
  const born = useRef(performance.now()); useLayoutEffect(() => { scrollTo(0, 0) }, [])
  // 「覚える」が続くときに、2度押しで次の10語を見ないまま飛ばさない
  const ok = () => { if (performance.now() - born.current > 600) set(finishLearn) }
  const [hide, setHide] = useState<'' | 'jp' | 'fr'>(''), [open, setOpen] = useState<string[]>([])
  const veil = (k: string) => <button type="button" onClick={() => setOpen([...open, k])} className="my-0.5 min-h-10 w-full rounded-xl border border-dashed border-line text-sm text-mute">タップで表示</button>
  return <Stage top={<><div className="flex items-center"><Close onClick={quit} /><h1 className="flex-1 text-lg font-bold">{x.pos ? '次の' : 'この'}{ws.length}語を覚える</h1><span className="text-sm text-mute">{x.seq.length}ステップ中 {x.pos + 1}</span></div>
    <Seg label="隠す言語" value={hide} onChange={v => { setHide(v); setOpen([]) }} options={[['', '両方'], ['jp', '日本語隠す'], ['fr', '仏語隠す']]} /></>}
    foot={<Btn main onClick={ok}>{x.spaced ? `この${ws.length}語を覚えた` : `この${ws.length}語をテストする`}</Btn>}>
    <ul>{ws.map(k => { const w = deck.get(k)!, shut = hide && !open.includes(k); return <li key={k} className="flex items-center gap-3 border-b border-line py-3">
      <div className="min-w-0 flex-1">{shut && hide === 'fr' ? veil(k) : <Fr w={w} className="block text-2xl" />}{shut && hide === 'jp' ? veil(k) : <span className="block text-lg">{w.meaning}</span>}
        {w.note && <span className="block text-xs text-mute">{w.note}</span>}{w.example_fr && !shut && <span lang="fr" className="block text-sm text-mute">{w.example_fr}</span>}</div>
      <Say text={full(w)} rate={s.settings.rate} /></li> })}</ul>
    <p className="text-sm text-mute"><span className="font-bold text-m">青は男性名詞</span>、<span className="font-bold text-f">赤は女性名詞</span>です。声に出したあと、片方を隠して思い出してみましょう。</p>
  </Stage>
}

function useKeys(f: (e: KeyboardEvent) => void) {
  const r = useRef(f); r.current = f
  useEffect(() => { const h = (e: KeyboardEvent) => { if (!e.repeat && !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey) r.current(e) }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [])
}
const Marks = ({ m }: { m: Mark[] }) => <span lang="fr" className="font-fr">{m.map((x, i) => x.ok ? x.ch : <mark key={i} className="rounded-sm bg-bad px-px text-bg">{x.ch === ' ' ? '␣' : x.ch}</mark>)}</span>

function Question({ s, set, quit, undo }: P) {
  const x = s.session!, item = x.items?.[x.i], dir = item?.dir ?? x.step as Dir, it = { k: x.queue[x.i], dir, audio: x.sets[x.si].audio, practice: isPractice(s, x.queue[x.i], dir) }, deck = deckOf(s), w = deck.get(it.k)!, [exFr, exJa] = item ? example(w, item.c) : [w.example_fr, w.example_ja], tip = item ? hook(w) : '', type = itemType(s, it.k, dir), { rate, autoplay } = s.settings
  const [redo, setRedo] = useState(false), [shown, setShown] = useState(false), [text, setText] = useState(''), [v, setV] = useState<Verdict | null>(null), [hint, setHint] = useState('')
  const box = useRef<HTMLInputElement>(null), lock = useRef(0)
  const say = (r = rate) => speak(full(w), r), canHear = shown || it.dir === 'fj' || !!it.audio
  useLayoutEffect(() => { scrollTo(0, 0); if (type === 'type') box.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { if (it.audio || (autoplay && it.dir === 'fj')) say() }, [])
  const reveal = () => { if (shown) return; lock.current = performance.now(); setShown(true); if (autoplay && it.dir === 'jf') say() }
  const check = () => {
    if (!text.trim()) return box.current?.focus()
    const r = judge(text, w, it.audio ? [] : similar(it.k, deck).map(k => deck.get(k)!))
    if (r.kind === 'hint') { setHint(r.text); return box.current?.focus() }
    setV(r); box.current?.blur(); reveal()
  }
  const giveUp = () => { setV({ kind: 'wrong', input: '' }); box.current?.blur(); reveal() }
  const retype = () => { if (performance.now() - lock.current < 450) return; hush(); setRedo(true); setV(null); setShown(false); setHint(''); requestAnimationFrame(() => box.current?.focus({ preventScroll: true })) }
  // 答えが出た直後の2度タップでは進まない
  const rateIt = (g: Grade) => { if (!shown || performance.now() - lock.current < 450) return; set(o => grade(o, g), 'rated') }
  const allowed: Grade[] = !v ? [1, 2, 3, 4] : v.kind === 'ok' ? (redo ? [2] : [2, 3, 4]) : v.kind === 'wrong' ? [1] : [1, 2]
  useKeys(e => {
    const typing = e.target === box.current && !shown
    if (typing) return
    if (/^[1-4]$/.test(e.key) && shown && allowed.includes(+e.key as Grade)) rateIt(+e.key as Grade)
    else if (e.key.toLowerCase() === 'r' && canHear) say()
    else if (e.key === ' ' || e.key === 'Enter') {
      if (e.target instanceof HTMLElement && e.target.closest('button,summary') && shown) return
      e.preventDefault(); if (!shown && type === 'card') reveal(); else if (allowed.length === 1) rateIt(allowed[0])
    }
  })
  const insert = (c: string) => {
    const b = box.current!, a = b.selectionStart ?? text.length, z = b.selectionEnd ?? a
    setText(text.slice(0, a) + c + text.slice(z)); requestAnimationFrame(() => { b.focus(); b.setSelectionRange(a + 1, a + 1) })
  }
  const next = (g: Grade) => (g === 1 && item && enough(item) ? '明日また' : it.practice ? (g === 1 ? '今日もう一度' : '') : g === 1 ? '今日もう一度' : days(schedule(cardOf(s, it.k, it.dir) ?? newCard(0), g, 0).iv))
  const title = v && { ok: ['正解', 'text-good', '○'], gender: ['性が違います', 'text-bad', '△'], accent: ['惜しい。アクセント記号が違います', 'text-bad', '△'], wrong: [v.kind !== 'hint' && v.input ? '違います' : '答えを確認しましょう', 'text-bad', '×'], hint: ['', '', ''] }[v.kind]
  const d = v && v.kind !== 'hint' && v.kind !== 'ok' && v.input ? diff(v.input, full(w)) : null

  const top = <div className="flex items-center gap-3"><Close onClick={quit} /><span className="shrink-0 text-sm font-bold">{x.round > 1 || item?.again && !item.fill ? 'もう一度' : NAME[dir]}</span><Bar v={x.i / x.queue.length} /><span className="shrink-0 text-sm tabular-nums">{x.i + 1} / {x.queue.length}</span><Undo undo={undo} /></div>
  const label = it.audio ? '聞こえた単語を入力' : it.dir === 'fj' ? '日本語で何？' : 'フランス語で何？'
  const speed = <button type="button" onClick={e => { e.stopPropagation(); const r = rate === 1 ? 0.75 : 1; set(o => ({ ...o, settings: { ...o.settings, rate: r } }), 'setting'); if (canHear) say(r) }} aria-label={`再生速度 ${rate}倍。押すと切り替え`} className="min-h-12 rounded-full border border-line bg-bg px-4 text-sm font-bold tabular-nums">{rate === 1 ? '1.0x' : '0.75x'}</button>
  const sound = canHear && <div className="flex justify-center gap-2"><Say text={full(w)} rate={rate} />{speed}</div>, big = w.word.length > 8 ? 'text-[min(3rem,11vw)]' : 'text-5xl'

  if (type === 'type' && !shown) return <Stage top={top}>
    <div className="rounded-3xl bg-soft px-5 py-5 text-center"><p className="text-sm text-mute">{label}</p>
      {it.audio ? <div className="mt-3">{sound}</div> : <p className="mt-1 text-3xl font-bold">{prompt(w)}</p>}{!it.audio && w.note && <p className="mt-1 text-sm text-mute">{w.note}</p>}</div>
    <form onSubmit={e => { e.preventDefault(); check() }} className="space-y-3">
      <input ref={box} value={text} onChange={e => { setText(e.target.value); setHint('') }} lang="fr" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done" aria-label="フランス語を入力" placeholder={w.article ? '冠詞もつけて入力' : 'フランス語を入力'} className="h-16 w-full rounded-2xl border-2 border-ink bg-bg px-3 text-center font-fr text-2xl font-bold placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-mute" />
      {hint && <p role="status" className="text-sm font-bold text-bad">{hint}</p>}
      <div className="grid grid-cols-6 gap-1.5" lang="fr">{ACCENTS.map(c => <button type="button" key={c} onPointerDown={e => e.preventDefault()} onClick={() => insert(c)} className="min-h-11 rounded-xl bg-soft font-fr text-xl">{c}</button>)}</div>
      <div className="grid grid-cols-[1fr_2fr] gap-2"><Btn className="min-h-14 px-0 text-sm whitespace-nowrap max-[350px]:text-xs" onClick={giveUp}>わからない</Btn><Btn main type="submit">答え合わせ</Btn></div>
    </form><SoundNote /></Stage>

  return <Stage top={top} foot={!shown ? <Btn main onClick={reveal}>答えを見る</Btn> : allowed.length === 1
    ? <Btn main onClick={() => rateIt(allowed[0])}>{allowed[0] === 1 ? item && enough(item) ? '次へ（明日また出ます）' : '次へ（今日もう一度出ます）' : '次へ（「難しい」として記録）'}</Btn>
    : <div className="flex gap-2">{GRADES.filter(([g]) => allowed.includes(g)).map(([g, t]) => <button type="button" key={g} onClick={() => rateIt(g)} className={`min-h-16 flex-1 rounded-2xl border-2 px-0.5 ${g === 1 ? 'border-bad text-bad' : g === 3 ? 'border-ink bg-ink text-bg' : 'border-line'}`}><span className="block font-bold">{t}</span><span className="block text-[11px] whitespace-nowrap max-[350px]:text-[10px]">{next(g)}</span></button>)}</div>}>
    {title && <p role="status" className={`text-center text-lg font-bold ${title[1]}`}>{title[2]} {title[0]}</p>}
    {d && <p className="text-center text-xl"><span className="text-sm text-mute">あなたの答え　</span><Marks m={d.input} /></p>}
    {d && <button type="button" onClick={retype} className="-my-2 min-h-11 self-center text-sm underline underline-offset-4">打ち間違えたので、入力し直す</button>}
    <div onClick={reveal} className={`flex flex-1 flex-col items-center justify-center gap-4 rounded-[2rem] px-5 py-6 text-center transition-colors ${shown || it.dir === 'fj' ? tint(w.gender) : 'bg-soft'}`}>
      {!shown ? <><p className="text-sm text-mute">{label}</p>{it.dir === 'fj' ? <Fr w={w} className={`${big} leading-tight`} /> : <p className="text-4xl leading-snug font-bold">{prompt(w)}</p>}{it.dir === 'jf' && w.note && <p className="text-sm text-mute">{w.note}</p>}{sound}</>
        : <div className="reveal flex w-full flex-col items-center gap-4"><p className="text-sm">{[kind(w), w.level].filter(Boolean).join('・')}</p>
          {d ? <p className={`${big} leading-tight font-bold`}><Marks m={d.answer} /></p> : <Fr w={w} className={`${big} leading-tight`} />}<p className="text-2xl font-bold">{w.meaning}</p>
          {!tip && w.note && <p className="text-sm">使い分け：{w.note}{similar(it.k, deck).length > 0 && <>（似た語 <span lang="fr">{similar(it.k, deck).map(k => deck.get(k)!.word).join('、')}</span>）</>}</p>}
          {tip && <p className="text-sm">{tip}</p>}
          {exFr && <div className="flex items-center gap-3 text-left"><div><p lang="fr" className="font-fr text-lg">{exFr}</p><p className="text-sm">{exJa}</p></div><Say text={exFr} rate={rate} label="例文を聞く" /></div>}
          {sound}<Conj w={w} /></div>}
    </div><SoundNote /></Stage>
}
export const Conj = ({ w }: { w: Word }) => w.conj ? <details className="w-full"><summary className="flex min-h-11 items-center justify-center text-sm underline underline-offset-4">現在形の活用</summary>
  <table lang="fr" className="mx-auto font-fr text-lg"><tbody>{['je', 'tu', 'il / elle', 'nous', 'vous', 'ils / elles'].map((p, i) => w.conj![i] && <tr key={p}><th className="pr-4 text-right font-normal text-mute">{p}</th><td className="text-left font-bold">{w.conj![i]}</td></tr>)}</tbody></table></details> : null

function SetDone({ s, set, quit, undo }: P) {
  const x = s.session!, w = x.sets[x.si], deck = deckOf(s), n = doneToday(s), goal = s.settings.goal, more = active(s), next = x.seq[x.pos + 1], nw = next && x.sets[next.si], missed = x.items && !more ? x.missed : x.missed.filter(k => (x.items ? x.items.map(i => i.k) : w.ks).includes(k)), born = useRef(performance.now())
  const go = (f: (s: State) => State) => { if (performance.now() - born.current > 400) { scrollTo(0, 0); set(f) } }
  const free = w.kind === 'free'
  return <Stage top={<div className="flex justify-end"><Undo undo={undo} /></div>} foot={more ? <><Btn main onClick={() => go(nextSet)}>{next.step === 'learn' ? `次の${nw.ks.length}語を覚える` : `次へ（${nw.kind === 'new' ? '今日の新しい単語' : nw.early ? '早めの復習' : '復習'}${next.step === 'mix' ? '' : `・${NAME[next.step]}`}）`}</Btn><Btn className="w-full border-0" onClick={quit}>休む（続きは今日いつでも）</Btn></>
    : <><Btn main onClick={quit}>ホームへ</Btn>{!free && n >= goal && <Btn className="w-full border-0" onClick={() => go(o => start(o, true))}>もう20語やる</Btn>}</>}>
    <h1 className="text-3xl font-bold">{free ? '練習おわり' : more || n < goal ? (x.items ? `${x.got}語終わりました` : `${w.ks.length}語、両方向できました`) : '今日の分は終わりです'}</h1>
    {free ? <p className="text-lg">{w.ks.length}語を思い出せました。</p> : <><p className="font-fr text-6xl font-bold tabular-nums">{n}<span className="font-sans text-xl font-normal text-mute"> / {goal}語</span></p><Bar v={n / goal} className="h-4" />{more && restSets(x).every(e => e.early) && <p>復習日が来た単語は全部終わりました。残りは、しばらく出ていない単語の早めの復習です。</p>}{!more && n < goal && <p>{x.day !== today() ? '日付が変わったので、ここで区切ります。続きはホームから始められます。' : '今日出せる単語は、これで全部です。'}</p>}</>}
    {missed.length > 0 ? <section><h2 className="mt-4 font-bold">一度忘れた単語　{missed.length}語</h2><p className="text-sm text-mute">{w.audio ? 'もう一度見ておきましょう。' : '明日の復習に入ります。'}</p><ul>{missed.map(k => <li key={k} className="flex items-center justify-between gap-4 border-b border-line py-2"><Fr w={deck.get(k)!} className="max-w-[60%] shrink-0 text-xl" /><span className="text-right">{deck.get(k)!.meaning}</span></li>)}</ul></section> : <p className="mt-2">全部1回で思い出せました。</p>}
  </Stage>
}
