import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, BarChart3, ChevronDown, ChevronUp, SlidersHorizontal, Spade } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { SPOTS, SPOT_BY_ID } from './data/spots'
import type { HeroAction } from './data/types'
import { Feedback } from './components/Feedback'
import { FilterDrawer } from './components/FilterDrawer'
import { LineList } from './components/Line'
import { Stats } from './components/Stats'
import { Table } from './components/Table'
import { CardText } from './components/Card'
import { ACTION_EN, bb, betPct, pct } from './lib/poker'
import { NO_FILTER, filterCount, matches, shuffle, useStore, type Filters } from './lib/store'

const snap = [0.22, 1, 0.36, 1] as const
const BTN: Record<HeroAction, string> = {
  fold: 'bg-[#2f5488] hover:bg-[#3a639c]', call: 'bg-[#1a6a42] hover:bg-[#207a4d]', raise: 'bg-[#a33a2b] hover:bg-[#b84534]',
}
const KEYS: Record<string, HeroAction> = { f: 'fold', c: 'call', r: 'raise' }

function useWide() {
  const q = '(min-width: 1024px)'
  const [w, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return w
}

export default function App() {
  const { s, patch, record, toggleBookmark } = useStore()
  const [tab, setTab] = useState<'train' | 'stats'>('train')
  const [drawer, setDrawer] = useState(false)
  const [peek, setPeek] = useState(false) // スマホで分析シートを畳んでテーブルを見る
  const wide = useWide()

  const deal = useCallback((queue: string[], review = false) => {
    setPeek(false)
    patch({ session: queue.length ? { id: queue[0], action: null, queue: queue.slice(1), review } : null })
  }, [patch])
  const fresh = useCallback((f: Filters, avoid?: string) => {
    const ids = shuffle(SPOTS.filter(matches(f)).map((x) => x.id))
    if (ids.length > 1 && ids[0] === avoid) ids.push(ids.shift()!)
    deal(ids)
  }, [deal])

  const ses = s.session && SPOT_BY_ID[s.session.id] ? s.session : null
  useEffect(() => { if (!ses && SPOTS.some(matches(s.filters))) fresh(s.filters) }, [ses, s.filters, fresh])

  const spot = ses ? SPOT_BY_ID[ses.id] : null
  const answer = ses?.action ?? null
  const act = useCallback((a: HeroAction) => {
    if (!spot || answer || spot.solution.ev[a] === null) return
    record(spot, a)
  }, [spot, answer, record])
  const next = useCallback(() => {
    if (!ses || !answer) return
    const q = ses.queue.filter((id) => SPOT_BY_ID[id])
    if (q.length) deal(q, ses.review)
    else if (ses.review) { patch({ session: null }); setTab('stats') }
    else fresh(s.filters, ses.id)
  }, [ses, answer, deal, fresh, patch, s.filters])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setDrawer(false)
      if (drawer || tab !== 'train' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const k = e.key.toLowerCase()
      if (KEYS[k]) act(KEYS[k])
      else if (k === 'b' && spot) toggleBookmark(spot.id)
      else if ((k === 'n' || k === 'enter' || k === ' ') && answer && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); next() }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [act, next, answer, drawer, tab, spot, toggleBookmark])

  const nf = filterCount(s.filters)
  const feedback = useMemo(() => spot && answer && <Feedback spot={spot} answer={answer} bookmarked={s.bookmarks.includes(spot.id)} onBookmark={() => toggleBookmark(spot.id)} />, [spot, answer, s.bookmarks, toggleBookmark])

  return (
    <div className="mx-auto flex h-full flex-col">
      <header className="flex h-12 flex-none items-center whitespace-nowrap border-b border-edge bg-panel px-2">
        <h1 className="sr-only">ポストフロップ ディフェンス</h1>
        {([['train', '練習', Spade], ['stats', 'Stats', BarChart3]] as const).map(([k, l, I]) => (
          <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined} className={`relative flex h-12 flex-none items-center gap-2 px-3 text-body font-semibold ${tab === k ? 'text-ink' : 'text-dim hover:text-ink'}`}>
            <I size={16} />{l}{tab === k && <span className="absolute inset-x-3 bottom-0 h-0.5 bg-bone" />}
          </button>
        ))}
        {ses?.review && tab === 'train' && <span className="num ml-2 truncate text-cap text-gold">残り{ses.queue.length + (answer ? 0 : 1)}</span>}
        {!ses?.review && spot && tab === 'train' && <span className="ml-2 truncate text-cap text-dim">{spot.potType} {spot.position}</span>}
        <button onClick={() => setDrawer(true)} aria-label="出題条件" className="ml-auto flex h-12 flex-none items-center gap-2 px-3 text-body font-semibold text-dim hover:text-ink">
          <SlidersHorizontal size={16} /><span className="max-[359px]:sr-only">条件</span>{nf > 0 && <span className="num grid size-5 place-items-center rounded-full bg-bone text-cap font-bold leading-none text-ground">{nf}</span>}
        </button>
      </header>

      {tab === 'stats' ? (
        <main className="min-h-0 flex-1">
          <Stats s={s} onReview={(ids) => { deal(shuffle(ids), true); setTab('train') }} onOpen={(id) => { deal([id], true); setTab('train') }}
            onReset={() => patch({ attempts: [], missed: [], bookmarks: [] })} />
        </main>
      ) : !spot ? (
        <main className="grid flex-1 place-content-center gap-4 p-6 text-center">
          <p>この条件に合う問題がありません。</p>
          <button onClick={() => patch({ filters: NO_FILTER })} className="min-h-12 rounded-lg bg-bone px-6 font-bold text-ground">条件をクリア</button>
        </main>
      ) : (
        <main className="flex min-h-0 flex-1">
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1"><Table key={spot.id} spot={spot} deck={s.deck} answer={answer} /></div>

            <div className={`absolute inset-x-0 bottom-0 z-30 h-[72px] p-2 ${answer && !wide ? 'border-t border-edge bg-panel' : ''}`}>
              {answer && !wide ? (
                <div className="flex gap-3">
                  <button onClick={() => setPeek(!peek)} className="flex h-14 flex-none items-center gap-1 rounded-lg border border-edge px-3 text-body font-semibold text-dim">{peek ? <ChevronUp size={16} /> : <ChevronDown size={16} />}{peek ? '分析' : 'テーブル'}</button>
                  <NextButton onClick={next} last={!!ses?.review && !ses.queue.length} />
                </div>
              ) : (
                <div className="mx-auto grid max-w-[520px] grid-cols-3 gap-2">
                  {(['fold', 'call', 'raise'] as HeroAction[]).map((a) => {
                    const off = spot.solution.ev[a] === null
                    const amt = a === 'call' ? spot.bet : a === 'raise' ? spot.raiseTo : null
                    return (
                      <button key={a} onClick={() => act(a)} disabled={off || !!answer} className={`relative flex h-14 flex-col items-center justify-center rounded-lg text-white shadow-[inset_0_1px_0_rgb(255_255_255/.2),0_2px_0_#05080c,0_6px_14px_rgb(0_0_0/.5)] transition-[transform,background-color,opacity] duration-100 active:translate-y-px disabled:cursor-default ${BTN[a]} ${off || (answer && answer !== a) ? 'brightness-[.45] saturate-50' : ''}`}>
                        <span className="text-key font-bold leading-5! tracking-wide">{ACTION_EN[a]}</span>
                        {amt !== null && !off && <span className="num text-body font-semibold leading-5! text-[#ffe08a]">{a === 'raise' && amt >= spot.stack - 0.05 ? `All-in ${bb(amt)}` : `${bb(amt)}bb`}</span>}
                        {off && <span className="text-cap">選択不可</span>}
                        <kbd className="absolute right-2 top-2 hidden rounded border border-white/30 px-1 font-sans text-cap text-white/75 [@media(hover:hover)]:block max-sm:hidden!">{a[0].toUpperCase()}</kbd>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {!wide && answer && (
                  <motion.div key={spot.id} inert={peek} className="absolute inset-x-0 bottom-[72px] top-0 z-20 flex flex-col bg-panel" initial={{ y: '100%' }} animate={{ y: peek ? '100%' : 0 }} transition={{ duration: 0.36, ease: snap }}>
                    <div className="flex h-12 flex-none items-center gap-3 whitespace-nowrap border-b border-edge bg-raised px-4 text-key">
                      <span className="flex gap-1">{spot.hero.cards.map((c) => <CardText key={c} card={c} deck={s.deck} />)}</span>
                      <span className="h-4 w-px flex-none bg-dim/40" />
                      <span className="flex gap-1">{spot.board.map((c) => <CardText key={c} card={c} deck={s.deck} />)}</span>
                      <span className="num ml-auto text-cap text-dim">{spot.raiseTo === null ? 'All-in' : 'Bet'} {pct(betPct(spot))}</span>
                    </div>
                    <div className="fade-y relative min-h-0 flex-1">
                      <div className="scroller h-full scroll-pt-4 px-4 pt-3"><div className="mx-auto max-w-[620px]">{feedback}</div></div>
                    </div>
                  </motion.div>
            )}
          </div>

          {wide && (
            <aside className="flex w-[440px] flex-none flex-col border-l border-edge bg-panel">
              {answer ? (
                <>
                  <motion.div key={spot.id} className="scroller flex-1 px-6 pt-6" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: snap }}>
                    {feedback}
                    <details className="mb-6 border-t border-edge pt-3"><summary className="cursor-pointer font-bold text-bone">アクション履歴</summary><LineList spot={spot} deck={s.deck} /></details>
                  </motion.div>
                  <div className="flex-none border-t border-edge p-3"><NextButton onClick={next} last={!!ses?.review && !ses.queue.length} hint /></div>
                </>
              ) : (
                <div className="scroller flex-1 px-6 py-6">
                  <h2 className="text-key font-bold">{spot.title}</h2>
                  <p className="mb-3 text-body text-dim">{spot.villain.seat} のベットに対するアクションを選ぶ</p>
                  <LineList spot={spot} deck={s.deck} />
                </div>
              )}
            </aside>
          )}
        </main>
      )}

      <AnimatePresence>
        {drawer && <FilterDrawer filters={s.filters} deck={s.deck} onDeck={(deck) => patch({ deck })} onClose={() => setDrawer(false)}
          onFilters={(filters) => {
            patch({ filters })
            const ids = shuffle(SPOTS.filter(matches(filters)).map((x) => x.id))
            if (!ids.length) return
            // いまの問題が条件に合うなら残し、以降の出題だけ入れ替える
            if (ses && !ses.review && ids.includes(ses.id)) patch({ session: { ...ses, queue: ids.filter((x) => x !== ses.id) } })
            else deal(ids)
          }} />}
      </AnimatePresence>
    </div>
  )
}

function NextButton({ onClick, last, hint }: { onClick: () => void; last: boolean; hint?: boolean }) {
  return (
    <button onClick={onClick} className="flex h-14 w-full flex-1 items-center justify-center gap-2 rounded-lg bg-bone text-key font-bold text-ground hover:bg-white">
      {last ? '復習を終える' : '次の問題'}<ArrowRight size={20} />{hint && <kbd className="rounded border border-ground/30 px-1 font-sans text-cap">Enter</kbd>}
    </button>
  )
}
