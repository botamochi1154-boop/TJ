import type { Card as C, Suit } from '../data/types'
import { cardName } from '../lib/poker'

const PATH: Record<Suit, string> = {
  s: 'M50 6C44 24 10 40 10 64c0 14 10 22 21 22 7 0 12-3 15-8-1 9-5 14-11 18h30c-6-4-10-9-11-18 3 5 8 8 15 8 11 0 21-8 21-22C90 40 56 24 50 6Z',
  h: 'M50 92C40 78 8 58 8 33 8 19 18 10 30 10c9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 9 22 23 0 25-32 45-42 59Z',
  d: 'M50 4C59 22 73 38 88 50 73 62 59 78 50 96 41 78 27 62 12 50 27 38 41 22 50 4Z',
  c: 'M50 6a20 20 0 0 1 17 31 20.500 20.500 0 1 1-12 36c1 11 5 17 12 22H33c7-5 11-11 12-22A20.500 20.500 0 1 1 33 37 20 20 0 0 1 50 6Z',
}
const FOUR: Record<Suit, string> = { s: '#15171c', h: '#c2302b', d: '#2358b5', c: '#1d7743' }
const TWO: Record<Suit, string> = { s: '#15171c', h: '#c2302b', d: '#c2302b', c: '#15171c' }

export function Pip({ suit, color, className }: { suit: Suit; color?: string; className?: string }) {
  return <svg viewBox="0 0 100 100" className={className} aria-hidden="true"><path d={PATH[suit]} fill={color ?? 'currentColor'} /></svg>
}

export function CardFace({ card, deck, width }: { card: C; deck: 4 | 2; width?: number }) {
  const suit = card[1] as Suit
  const color = (deck === 4 ? FOUR : TWO)[suit]
  return (
    <div className="card" role="img" aria-label={cardName(card)} style={{ color, ...(width ? ({ '--cw': width + 'px' } as object) : {}) }}>
      <b>{card[0] === 'T' ? '10' : card[0]}</b>
      <Pip suit={suit} className="pip" />
    </div>
  )
}

/** ダーク背景の文中に置く小さなカード表記 */
const ON_DARK: Record<Suit, string> = { s: '#c9ced6', h: '#e0736a', d: '#6f9fe6', c: '#5fb583' }
export function CardText({ card, deck }: { card: C; deck: 4 | 2 }) {
  const suit = card[1] as Suit
  const color = deck === 4 ? ON_DARK[suit] : suit === 'h' || suit === 'd' ? ON_DARK.h : ON_DARK.s
  return (
    <span className="num inline-flex items-center font-semibold" style={{ color }} aria-label={cardName(card)}>
      {card[0] === 'T' ? '10' : card[0]}<Pip suit={suit} className="ml-px size-[.72em]" />
    </span>
  )
}
