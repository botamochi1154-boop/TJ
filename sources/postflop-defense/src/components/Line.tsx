import { ChevronRight } from 'lucide-react'
import { Fragment } from 'react'
import type { LineStreet, Spot } from '../data/types'
import { STREET_LABEL, bb, spr } from '../lib/poker'
import { CardText } from './Card'

const boardOf = (s: Spot, st: string) => (st === 'flop' ? s.board.slice(0, 3) : st === 'turn' ? s.board.slice(3, 4) : st === 'river' ? s.board.slice(4, 5) : [])

/** そのストリートで最後に入った賭けだけを取り出す。例: '33%' '3-bet 11bb' 'All-in 63%' */
const keyBet = (l: LineStreet) => {
  const bet = [...l.actions].reverse().find((a) => !/^(Check|Call|Fold)/.test(a.text))
  return bet ? bet.text.replace(/^(Bet|Open) /, '') : 'Check'
}

/** フェルト上に置く要約。ストリートごとの賭けだけを縦に並べる（横にはみ出さない）。押すと全履歴 */
export function LinePanel({ spot, open, onToggle }: { spot: Spot; open: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} aria-expanded={open} aria-label="アクション履歴" className="num rounded-lg bg-[#0a0e18]/75 px-3 py-2 text-left">
      <span className="grid grid-cols-[auto_auto] gap-x-3 text-cap leading-5!">
        {spot.line.map((l, i) => {
          const now = i === spot.line.length - 1
          return (
            <Fragment key={l.street}>
              <span className={now ? 'font-semibold text-ink' : 'text-ink/65'}>{l.street === 'preflop' ? 'Pre' : STREET_LABEL[l.street]}</span>
              <span className={`text-right font-semibold ${now ? 'text-gold' : 'text-ink/85'}`}>{keyBet(l)}</span>
            </Fragment>
          )
        })}
        <span className="col-span-2 my-1 h-px bg-white/15" />
        <span className="text-ink/65">SPR</span>
        <span className="text-right font-semibold text-ink/85">{bb(spr(spot))}</span>
      </span>
      <span className="flex items-center justify-between gap-2 text-cap text-ink/65">履歴<ChevronRight size={14} /></span>
    </button>
  )
}

/** 全履歴（PCの右カラムと、テーブル上の展開表示で共用） */
export function LineList({ spot, deck }: { spot: Spot; deck: 4 | 2 }) {
  return (
    <ol className="divide-y divide-edge">
      {spot.line.map((l) => (
        <li key={l.street} className="grid grid-cols-[72px_1fr] gap-4 py-3">
          <div>
            <div className="text-body font-bold text-bone">{STREET_LABEL[l.street]}</div>
            <div className="flex gap-1 text-body">{boardOf(spot, l.street).map((c) => <CardText key={c} card={c} deck={deck} />)}</div>
          </div>
          <div>
            {l.actions.map((a, i) => (
              <div key={i} className="flex gap-3 text-body">
                <span className={`w-10 font-semibold ${a.seat === spot.hero.seat ? 'text-ink' : 'text-dim'}`}>{a.seat}</span>
                <span className="num">{a.text}</span>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}
