import { AnimatePresence, motion } from 'framer-motion'
import { User, X } from 'lucide-react'
import { useState } from 'react'
import type { Card, HeroAction, Seat, Spot } from '../data/types'
import { bb, betPct, pct } from '../lib/poker'
import { CardFace } from './Card'
import { Chips } from './Chips'
import { LineList, LinePanel } from './Line'

const snap = [0.22, 1, 0.36, 1] as const
const ORDER: Seat[] = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB']

/**
 * 自分の左隣から時計回りに5席。x / y は「席エリア」（ポットより上の領域）の中での中心（%）。
 * 実際の席順どおりに並ぶので、相手が自分より先に動くか後に動くかが位置で分かる。
 */
const SPOTS = [
  { x: 12, y: 76 },
  { x: 16, y: 30 },
  { x: 50, y: 17 },
  { x: 84, y: 30 },
  { x: 88, y: 76 },
]
const at = (x: number, y: number) => ({ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%)' })

/** 手前が広い縦型テーブル。手前のふちはボタンの後ろまで続く */
function Surface() {
  const rail = 'M33 1.500 H67 C86 1.500 91 12 93 25 L103 70 C107 90 92 99 70 99 H30 C8 99 -7 90 -3 70 L7 25 C9 12 14 1.500 33 1.500Z'
  const felt = 'M34 4.500 H66 C82 4.500 86 14 88 26 L97 66 C100 82 87 90 69 90 H31 C13 90 0 82 3 66 L12 26 C14 14 18 4.500 34 4.500Z'
  const line = 'M36 9 H64 C76 9 79 17 81 28 L88 63 C90 76 80 83 66 83 H34 C20 83 10 76 12 63 L19 28 C21 17 24 9 36 9Z'
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="felt" cx="50%" cy="74%" r="78%"><stop offset="0" stopColor="#217040" /><stop offset=".45" stopColor="#175532" /><stop offset="1" stopColor="#0c3520" /></radialGradient>
        <linearGradient id="rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2f3b" /><stop offset=".3" stopColor="#151922" /><stop offset="1" stopColor="#0d1017" /></linearGradient>
      </defs>
      <path d={rail} fill="url(#rail)" stroke="#3a4253" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d={felt} fill="url(#felt)" stroke="#05080c" strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <path d={line} fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

const Dealer = ({ className }: { className: string }) => (
  <span aria-label="ディーラーボタン" className={`absolute grid size-5 place-items-center rounded-full bg-gold text-cap font-bold leading-none text-ground shadow-[0_2px_0_#8a6a1e] ${className}`}>D</span>
)

/** 席のプレート。位置名とスタックの2段 */
function Plate({ seat, stack, active }: { seat: Seat; stack: number; active: boolean }) {
  return (
    <div className={`relative z-10 w-[72px] whitespace-nowrap rounded-b-lg rounded-t bg-[#0c0f16] py-0.5 text-center shadow-[0_4px_10px_rgb(0_0_0/.5)] ${active ? 'ring-1 ring-gold' : 'ring-1 ring-white/10'}`}>
      <div className="text-cap font-bold leading-4!">{seat}</div>
      <div className="num text-body font-bold leading-5! text-stack">{bb(stack)}<span className="ml-0.5 text-cap font-semibold">bb</span></div>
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
      <div className="relative mx-auto h-full max-w-[520px]">
        <Surface />
        {/* 上から「席とベット → ポット → ボード → 手札」を積む。高さが足りなくても重ならない */}
        <div className="relative flex h-full flex-col items-center gap-1 pb-[80px]">
          <div className="relative min-h-[112px] w-full flex-1">
            {seats.map((s) => s.seat === villain.seat ? (
              <div key={s.seat} className="absolute z-10" style={at(s.x, s.x === 50 ? 30 : s.y)}>
                <div className="relative flex flex-col items-center">
                  <div className="table-back mb-[-10px] flex">
                    {[0, 1].map((i) => <motion.div key={i} {...dealt(i)} className="-mx-0.5"><div className="card card-back" style={{ transform: `rotate(${i ? 6 : -6}deg)` }} /></motion.div>)}
                  </div>
                  <Plate seat={s.seat} stack={spot.stack - spot.bet} active={!answer} />
                  {s.seat === 'BTN' && <Dealer className={`bottom-[-6px] z-20 ${lean > 0 ? '-left-3' : '-right-3'}`} />}
                </div>
              </div>
            ) : (
              <div key={s.seat} className="absolute" style={at(s.x, s.y)}>
                <div className="relative flex flex-col items-center">
                  <span className="grid size-8 place-items-center rounded-full bg-[#0c0f16]/80 text-dim"><User size={18} /></span>
                  <span className="-mt-1.5 rounded bg-[#0c0f16] px-2 text-cap font-semibold text-[#b9c6dc]">{s.seat}</span>
                </div>
                {s.seat === 'BTN' && <Dealer className={`bottom-0 ${s.x > 50 ? '-left-4' : '-right-4'}`} />}
              </div>
            ))}
            <div className="absolute" style={at(50, 74)}>
              <motion.div className="flex items-center gap-2 whitespace-nowrap" initial={{ opacity: 0, x: lean * 56, y: lean ? 0 : -40, scale: 0.9 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} transition={{ duration: 0.38, delay: 0.42, ease: snap }}>
                <Chips amount={spot.bet} size={24} />
                <span className="num">
                  <span className="block text-key font-bold leading-5! text-gold [@container(min-height:560px)]:text-num [@container(min-height:560px)]:leading-7!">{bb(spot.bet)}<span className="ml-0.5 text-cap">bb</span></span>
                  <span className="block text-cap font-semibold text-ink [@container(min-height:560px)]:text-body">{spot.raiseTo === null ? 'All-in' : 'ベット'} {pct(betPct(spot))}</span>
                </span>
              </motion.div>
            </div>
          </div>

          <div className="num flex-none whitespace-nowrap rounded-full bg-black/35 px-4 py-0.5 text-center">
            <span className="mr-2 text-cap text-ink/75">ポット</span><span className="text-key font-bold text-gold">{bb(spot.pot)}<span className="ml-0.5 text-cap">bb</span></span>
          </div>
          <div className="table-cards flex flex-none gap-1">
            {slots.map((c, i) => c
              ? <motion.div key={i} {...dealt(i)}><CardFace card={c} deck={deck} /></motion.div>
              : <div key={i} className="slot" />)}
          </div>

          {/* 手前: 左に手札、右のフェルトに流れを刷る */}
          <div className="mt-[clamp(6px,2.5cqh,28px)] grid w-full flex-none grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-2 pl-[7%] pr-[8%]">
            <div className="relative flex flex-col items-center">
              <motion.div className="table-hero mb-[-12px] flex" animate={answer === 'fold' ? { opacity: 0.35, y: 8 } : { opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: snap }}>
                {hero.cards.map((c, i) => <motion.div key={c} {...dealt(i + 3)} className={i ? '-ml-1' : ''}><div style={{ transform: `rotate(${i ? 3 : -3}deg)` }}><CardFace card={c} deck={deck} /></div></motion.div>)}
              </motion.div>
              <Plate seat={hero.seat} stack={spot.stack - put} active={!answer} />
              {hero.seat === 'BTN' && <Dealer className="-right-1 bottom-2 z-20" />}
            </div>
            <div className="self-center">
              <AnimatePresence>
                {put > 0 && (
                  <motion.div className="flex flex-col items-center whitespace-nowrap" initial={{ opacity: 0, x: -40, y: 24 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ duration: 0.34, ease: snap }}>
                    <Chips amount={put} size={20} /><span className="num text-body font-bold text-gold">{bb(put)}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <LinePanel spot={spot} open={history} onToggle={() => setHistory(!history)} />
          </div>
        </div>

        {history && (
          <div onClick={() => setHistory(false)} className="scroller absolute inset-x-4 top-2 z-30 max-h-[calc(100%-96px)] rounded-lg border border-edge bg-panel px-4 shadow-[0_16px_32px_rgb(0_0_0/.6)]">
            <button aria-label="履歴を閉じる" className="absolute right-0 top-0 grid size-12 place-items-center text-dim"><X size={20} /></button>
            <LineList spot={spot} deck={deck} />
          </div>
        )}
      </div>
    </div>
  )
}
