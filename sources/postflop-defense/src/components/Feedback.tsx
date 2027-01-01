import { motion } from 'framer-motion'
import { Bookmark, Check, Layers, LayoutGrid, Minus, Percent, X, type LucideIcon } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import type { HeroAction, Spot } from '../data/types'
import { ACTION_LABEL, GRADE_LABEL, availableActions, bestAction, evLoss, evOf, grade, isCorrect, lossText, mdf, pct, requiredEquity, signed } from '../lib/poker'

const COLOR: Record<HeroAction, string> = { fold: 'var(--color-fold)', call: 'var(--color-call)', raise: 'var(--color-raise)' }
const snap = [0.22, 1, 0.36, 1] as const

/** アクション名・頻度・EV を同じ3列グリッドに載せ、どの行でも縦横が揃うようにする */
const ROW = 'grid grid-cols-[minmax(0,1fr)_56px_72px] items-center gap-x-2'

function ActionRow({ spot, action, chosen }: { spot: Spot; action: HeroAction; chosen: boolean }) {
  const freq = spot.solution.freq[action]
  return (
    <li className="py-2">
      <div className={ROW}>
        <span className="flex items-center gap-2 whitespace-nowrap text-body font-semibold">
          {ACTION_LABEL[action]}
          {chosen && <span className="rounded-full border border-edge px-2 text-cap font-medium leading-[18px] text-dim">選択</span>}
        </span>
        <span className="num text-right text-key font-bold">{pct(freq)}</span>
        <span className="num text-right text-key font-semibold text-dim">{signed(evOf(spot, action)!)}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-edge">
        <motion.div className="h-full origin-left rounded-full" style={{ width: pct(freq, 1), background: COLOR[action] }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, ease: snap }} />
      </div>
    </li>
  )
}

type Tone = 'good' | 'bad' | 'flat'
const TONE: Record<Tone, string> = { good: 'text-[#6fd3a4] border-call', bad: 'text-[#ee9484] border-raise', flat: 'text-dim border-edge' }

/** 解説の1ブロック。どの問題でも「見出し → 判定 → 図 → ひとこと」の順 */
function Block({ icon: I, title, verdict, tone, children }: { icon: LucideIcon; title: string; verdict: string; tone: Tone; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-raised/60 p-4">
      <div className="mb-3 flex items-center gap-2 whitespace-nowrap">
        <I size={18} className="text-dim" />
        <h3 className="flex-1 text-body font-bold text-bone">{title}</h3>
        <span className={`num rounded-full border px-3 text-cap font-bold leading-[22px] ${TONE[tone]}`}>{verdict}</span>
      </div>
      {children}
    </section>
  )
}
const Word = ({ children }: { children: ReactNode }) => <p className="prose-ja mt-3 text-body">{children}</p>

const grow = (w: string, color: string, delay = 0.1) => (
  <motion.div className="h-full origin-left rounded-full" style={{ width: w, background: color }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, delay, ease: snap }} />
)

/** 勝率: 自分の勝率のバーと、必要な勝率の線 */
function EquityGauge({ have, need }: { have: number; need: number }) {
  const ok = have >= need
  // 目盛りのラベルが左右にはみ出さない範囲に収める
  const at = Math.min(88, Math.max(12, need * 100))
  return (
    <div className="num whitespace-nowrap">
      <div className="flex items-baseline gap-2"><span className={`text-num font-bold ${ok ? 'text-[#6fd3a4]' : 'text-[#ee9484]'}`}>{pct(have, 1)}</span><span className="text-cap text-dim">自分の勝率</span></div>
      <div className="relative mt-1 h-4 rounded-full bg-edge" role="img" aria-label={`自分の勝率 ${pct(have, 1)}、必要な勝率 ${pct(need, 1)}`}>
        {grow(pct(have, 2), ok ? 'var(--color-call)' : 'var(--color-raise)')}
        <span className="absolute -inset-y-1 w-0.5 bg-bone" style={{ left: pct(need, 2) }} />
      </div>
      <div className="relative mt-1 h-4 text-cap"><span className="absolute -translate-x-1/2 text-bone" style={{ left: `${at}%` }}>必要 {pct(need, 1)}</span></div>
    </div>
  )
}

/** ブロッカー: 自分の2枚が相手の手を何割消すか。50%で端まで届く */
function BlockBars({ value, bluff }: { value: number; bluff: number }) {
  return (
    <div className="num grid grid-cols-[auto_minmax(0,1fr)_40px] items-center gap-x-3 gap-y-2 whitespace-nowrap text-cap">
      {([['強い手を消す', value, 'var(--color-call)'], ['ブラフを消す', bluff, 'var(--color-raise)']] as const).map(([l, v, c]) => (
        <Fragment key={l}><span className="text-dim">{l}</span><div className="h-3 rounded-full bg-edge">{grow(pct(Math.min(1, v / 0.5), 1), c)}</div><span className="text-right text-body font-bold">{pct(v)}</span></Fragment>
      ))}
    </div>
  )
}

/** レンジ: 全部の手をどう分けるか。線は MDF（これだけ守れば足りる目安） */
function RangeBar({ freq, mark }: { freq: Record<HeroAction, number>; mark: number }) {
  const parts = (['fold', 'call', 'raise'] as HeroAction[]).filter((a) => freq[a] >= 0.005)
  return (
    <div className="num whitespace-nowrap">
      <div className="relative" role="img" aria-label={`レンジ全体: ${parts.map((a) => `${ACTION_LABEL[a]} ${pct(freq[a])}`).join('、')}`}>
        <motion.div className="flex h-7 gap-0.5 overflow-hidden rounded-lg" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 0.5, delay: 0.1, ease: snap }}>
          {parts.map((a) => <div key={a} className="grid place-items-center overflow-hidden text-cap font-bold text-white" style={{ flex: `${freq[a]} 0 0`, background: COLOR[a] }}>{freq[a] >= 0.26 ? `${ACTION_LABEL[a]} ${pct(freq[a])}` : freq[a] >= 0.11 ? pct(freq[a]) : ''}</div>)}
        </motion.div>
        <span className="absolute -inset-y-1 w-0.5 bg-bone" style={{ left: pct(mark, 2) }} />
      </div>
      <div className="relative mt-2 h-4 text-cap"><span className="absolute -translate-x-1/2 text-bone" style={{ left: `${Math.min(86, Math.max(14, mark * 100))}%` }}>MDF {pct(1 - mark)}</span></div>
    </div>
  )
}

/** 「続ける: …／降りる: …」の形なら2段の表にする。それ以外の文章はそのまま出す */
function RangeWords({ text }: { text: string }) {
  const m = text.match(/^続ける[:：]\s*(.+?)[／/]\s*降りる[:：]\s*(.+)$/)
  if (!m) return <Word>{text}</Word>
  return (
    <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-body">
      {([['続ける', m[1], 'var(--color-call)'], ['降りる', m[2], 'var(--color-fold)']] as const).map(([k, v, c]) => (
        <Fragment key={k}><dt className="h-6 whitespace-nowrap rounded px-2 text-cap font-bold leading-6! text-white" style={{ background: c }}>{k}</dt><dd className="prose-ja leading-6!">{v}</dd></Fragment>
      ))}
    </dl>
  )
}

export function Feedback({ spot, answer, bookmarked, onBookmark }: { spot: Spot; answer: HeroAction; bookmarked: boolean; onBookmark: () => void }) {
  const g = grade(spot, answer), best = bestAction(spot), loss = evLoss(spot, answer), sol = spot.solution
  const need = requiredEquity(spot), ok = isCorrect(g)
  const enough = sol.equity >= need
  // 勝率は足りるのに降りるのが正解、という紛らわしい場面
  const trap = enough && best === 'fold'
  const diff = sol.blocks.value - sol.blocks.bluff
  const tone = g === 'best' ? 'var(--color-call)' : g === 'ok' ? 'var(--color-gold)' : 'var(--color-raise)'
  const Icon = g === 'best' ? Check : g === 'ok' ? Minus : X
  return (
    <div className="space-y-6 pb-8">
      <div>
        <div className="flex items-center gap-3 whitespace-nowrap">
          <span className="grid size-10 flex-none place-items-center rounded-full text-white" style={{ background: tone }}><Icon size={20} strokeWidth={2.5} /></span>
          <div className="flex-1">
            <div className="text-key font-bold">{GRADE_LABEL[g]}</div>
            <div className="text-cap text-dim">{answer === best || !ok ? '最適は' : '第一候補は'}<span className="font-semibold text-ink">{ACTION_LABEL[best]}</span></div>
          </div>
          <div className="text-right">
            <div className="num text-num font-bold" style={{ color: loss > 0 ? (ok ? 'var(--color-gold)' : '#dd7c6b') : undefined }}>{lossText(loss)}<span className="ml-0.5 text-cap text-dim">bb</span></div>
            <div className="text-cap text-dim">EVロス</div>
          </div>
          <button onClick={onBookmark} aria-pressed={bookmarked} aria-label="ブックマーク" className="-mr-3 grid size-12 flex-none place-items-center rounded-lg text-dim hover:text-ink">
            <Bookmark size={20} className={bookmarked ? 'fill-gold text-gold' : ''} />
          </button>
        </div>
        <p className="prose-ja mt-4 text-key leading-7! font-bold">{spot.notes.summary}</p>
      </div>

      <div>
        <div className={`${ROW} text-cap text-dim`}><h3 className="text-body font-bold text-bone">最適頻度</h3><span className="text-right">頻度</span><span className="text-right">EV (bb)</span></div>
        <ul>{availableActions(spot).map((a) => <ActionRow key={a} spot={spot} action={a} chosen={a === answer} />)}</ul>
      </div>

      <div className="space-y-3">
        <Block icon={Percent} title="勝率" verdict={enough ? '足りる' : '足りない'} tone={enough ? 'good' : 'bad'}>
          <EquityGauge have={sol.equity} need={need} />
          {trap && <Word>数字は足りる。でも、この先で降ろされる。</Word>}
        </Block>
        <Block icon={Layers} title="ブロッカー" verdict={diff > 0.05 ? '有利' : diff < -0.05 ? '不利' : '中立'} tone={diff > 0.05 ? 'good' : diff < -0.05 ? 'bad' : 'flat'}>
          <BlockBars value={sol.blocks.value} bluff={sol.blocks.bluff} />
          <Word>{spot.notes.blockers}</Word>
        </Block>
        <Block icon={LayoutGrid} title="レンジ" verdict={`${pct(1 - sol.rangeFreq.fold)} 守る`} tone="flat">
          <RangeBar freq={sol.rangeFreq} mark={1 - mdf(spot)} />
          <RangeWords text={spot.notes.range} />
        </Block>
      </div>

      <p className="text-cap text-dim">{sol.source === 'solver' ? 'ソルバーで計算。レンジとサイズは仮定。' : '見積もりの数値。ソルバー未計算。'}</p>
    </div>
  )
}
