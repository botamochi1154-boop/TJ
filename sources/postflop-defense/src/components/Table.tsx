import { AnimatePresence, motion } from 'framer-motion'
import { User } from 'lucide-react'
import { useState } from 'react'
import type { Card, HeroAction, Seat, Spot } from '../data/types'
import { bb, betPct, pct } from '../lib/poker'
import { CardFace } from './Card'
import { Chips } from './Chips'
import { LineList, LinePanel } from './Line'

const snap = [0.22, 1, 0.36, 1] as const
const ORDER: Seat[] = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB']

/**
 * 自分の左隣から時計回りに5席。x / y は席の中心、bx / by はその席のベットを置く位置（すべて %）。
 * 実際の席順どおりに並ぶので、相手が自分より先に動くか後に動くかが位置で分かる。
 */
const SPOTS = [
  { x: 13, y: 36, bx: 46, by: 33 },
  { x: 17, y: 18, bx: 50, by: 24 },
  { x: 50, y: 10, bx: 50, by: 25 },
  { x: 83, y: 18, bx: 50, by: 24 },
  { x: 87, y: 36, bx: 54, by: 33 },
]
const at = (x: number, y: number) => ({ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%)' })

/** 手前が広い縦型テーブル。線の太さは画面比率が変わっても一定 */
function Surface() {
  const rail = 'M30 3 H70 C88 3 91 14 93 28 L101 74 C104 92 90 100 72 100 H28 C10 100 -4 92 -1 74 L7 28 C9 14 12 3 30 3Z'
  const felt = 'M31 6 H69 C84 6 87 16 89 29 L96 73 C98 88 87 96.500 71 96.500 H29 C13 96.500 2 88 4 73 L11 29 C13 16 16 6 31 6Z'
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="felt" cx="50%" cy="46%" r="62%"><stop offset="0" stopColor="#176a50" /><stop offset=".55" stopColor="#0e4a38" /><stop offset="1" stopColor="#072b21" /></radialGradient>
        <linearGradient id="rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2337" /><stop offset="1" stopColor="#0a0f1c" /></linearGradient>
      </defs>
      <path d={rail} fill="url(#rail)" stroke="#3566c8" strokeOpacity=".75" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />
      <path d={felt} fill="url(#felt)" stroke="#05130f" strokeWidth="5" vectorEffect="non-scaling-stroke" />
      <path d={felt} fill="none" stroke="#8a3b36" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

const Dealer = ({ className }: { className: string }) => (
  <span aria-label="ディーラーボタン" className={`absolute grid size-5 place-items-center rounded-full bg-gold text-cap font-bold leading-none text-ground shadow-[0_2px_0_#8a6a1e] ${className}`}>D</span>
)

/** 席のプレート。位置名とスタックの2段 */
function Plate({ seat, stack, active }: { seat: Seat; stack: number; active: boolean }) {
  return (
    <div className={`relative z-10 min-w-[76px] whitespace-nowrap rounded-lg border bg-[#0a0e18] px-3 py-1 text-center shadow-[0_6px_12px_rgb(0_0_0/.45)] ${active ? 'border-gold' : 'border-edge'}`}>
      <div className="text-body font-bold leading-5!">{seat}</div>
      <div className="num text-body font-semibold leading-5! text-stack">{bb(stack)}<span className="ml-0.5 text-cap">bb</span></div>
    </div>
  )
}

const dealt = (i: number) => ({
  initial: { opacity: 0, y: -90, x: (2 - i) * 24, rotate: -10 },
  animate: { opacity: 1, y: 0, x: 0, rotate: 0 },
  transition: { duration: 0.34, delay: 0.04 + i * 0.045, ease: snap },
})

export function Table({ spot, deck, answer }: { spot: Spot; deck: 4 | 2; answer: HeroAction | null }) {
  const [history, setHistory] = useState(false)
  const { hero, villain, board } = spot
  const put = answer === 'call' ? spot.bet : answer === 'raise' ? spot.raiseTo ?? 0 : 0
  const slots: (Card | null)[] = [0, 1, 2, 3, 4].map((i) => board[i] ?? null)
  const me = ORDER.indexOf(hero.seat)
  const seats = SPOTS.map((p, i) => ({ ...p, seat: ORDER[(me + i + 1) % 6] }))
  const v = seats.find((s) => s.seat === villain.seat)!
  const lean = v.x < 50 ? -1 : v.x > 50 ? 1 : 0
  return (
    <div className="h-full w-full overflow-hidden" style={{ containerType: 'size' }}>
      <div className="relative mx-auto h-full max-w-[560px]">
        <Surface />

        {/* 降りた席は名前だけ。相手の席はカードとスタックつき */}
        {seats.map((s) => s.seat === villain.seat ? (
          <div key={s.seat} className="absolute" style={at(s.x, s.y)}>
            <div className="relative flex flex-col items-center">
              <div className="table-back mb-[-12px] flex">
                {[0, 1].map((i) => <motion.div key={i} {...dealt(i)} className="-mx-1"><div className="card card-back" style={{ transform: `rotate(${i ? 7 : -7}deg)` }} /></motion.div>)}
              </div>
              <Plate seat={s.seat} stack={spot.stack - spot.bet} active={!answer} />
              {s.seat === 'BTN' && <Dealer className={lean > 0 ? '-left-3 bottom-[-10px] z-10' : '-right-3 bottom-[-10px] z-10'} />}
            </div>
          </div>
        ) : (
          <div key={s.seat} className="absolute" style={at(s.x, s.y)}>
            <div className="relative flex flex-col items-center opacity-70">
              <span className="grid size-9 place-items-center rounded-full border border-edge bg-[#141d33] text-dim"><User size={20} /></span>
              <span className="-mt-2 rounded bg-[#0a0e18] px-2 text-cap font-semibold text-dim">{s.seat}</span>
            </div>
            {s.seat === 'BTN' && <Dealer className={s.x > 50 ? '-left-4 bottom-0' : '-right-4 bottom-0'} />}
          </div>
        ))}

        {/* 相手のベット */}
        <div className="absolute" style={at(v.bx, v.by)}>
          <motion.div className="flex items-center gap-2 whitespace-nowrap" initial={{ opacity: 0, x: lean * 56, y: v.y < 15 ? -40 : 0, scale: 0.9 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} transition={{ duration: 0.38, delay: 0.42, ease: snap }}>
            <Chips amount={spot.bet} />
            <span className="num">
              <span className="block text-key font-bold leading-5! text-gold">{bb(spot.bet)}<span className="ml-0.5 text-cap">bb</span></span>
              <span className="block text-cap font-semibold text-ink/85">{spot.raiseTo === null ? 'オールイン' : 'ベット'} {pct(betPct(spot))}</span>
            </span>
          </motion.div>
        </div>

        {/* ポットとボード */}
        <div className="absolute flex flex-col items-center gap-2" style={at(50, 50)}>
          <div className="num flex items-baseline gap-2 whitespace-nowrap rounded-full bg-black/40 px-4 py-1">
            <span className="text-cap text-ink/75">ポット</span><span className="text-key font-bold text-gold">{bb(spot.pot)}<span className="ml-0.5 text-cap">bb</span></span>
          </div>
          <div className="table-cards flex gap-1">
            {slots.map((c, i) => c
              ? <motion.div key={i} {...dealt(i)}><CardFace card={c} deck={deck} /></motion.div>
              : <div key={i} className="slot" />)}
          </div>
        </div>

        {/* 自分が出したチップ */}
        <AnimatePresence>
          {put > 0 && (
            <div className="absolute" style={at(50, 67)}>
              <motion.div className="flex items-center gap-2 whitespace-nowrap" initial={{ opacity: 0, x: -48, y: 40 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ duration: 0.34, ease: snap }}>
                <Chips amount={put} size={22} /><span className="num text-body font-bold text-gold">{bb(put)}bb</span>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* 手前左: 自分のハンド */}
        <div className="absolute bottom-4 left-6 flex flex-col items-center">
          <motion.div className="table-hero mb-[-10px] flex" animate={answer === 'fold' ? { opacity: 0.35, y: 8 } : { opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: snap }}>
            {hero.cards.map((c, i) => <motion.div key={c} {...dealt(i + 3)} className={i ? '-ml-1' : ''}><div style={{ transform: `rotate(${i ? 4 : -4}deg)` }}><CardFace card={c} deck={deck} /></div></motion.div>)}
          </motion.div>
          <Plate seat={hero.seat} stack={spot.stack - put} active={!answer} />
          {hero.seat === 'BTN' && <Dealer className="-right-1 bottom-3 z-10" />}
        </div>

        {/* 手前右: ここまでの流れ */}
        <div className="absolute bottom-8 right-8"><LinePanel spot={spot} open={history} onToggle={() => setHistory(!history)} /></div>
        {history && (
          <div onClick={() => setHistory(false)} className="scroller absolute inset-x-4 top-4 z-20 max-h-[calc(100%-32px)] rounded-lg border border-edge bg-panel px-4 shadow-[0_16px_32px_rgb(0_0_0/.6)]">
            <LineList spot={spot} deck={deck} />
          </div>
        )}
      </div>
    </div>
  )
}
