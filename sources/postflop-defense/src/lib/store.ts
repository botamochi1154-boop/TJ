import { useCallback, useEffect, useState } from 'react'
import type { HeroAction, Position, PotType, Situation, Spot, Street } from '../data/types'
import { evLoss, grade, isCorrect } from './poker'

const KEY = 'postflop-defense-v1'

export interface Filters {
  street: Street | 'all'
  situations: Situation[]
  potType: PotType | 'all'
  position: Position | 'all'
}
export interface Attempt { id: string; action: HeroAction; correct: boolean; loss: number; t: number }
export interface Saved {
  attempts: Attempt[]
  bookmarks: string[]
  /** 直近で間違えた問題。次に正解すると外れる */
  missed: string[]
  filters: Filters
  deck: 4 | 2
  session: { id: string; action: HeroAction | null; queue: string[]; review: boolean } | null
}
export const NO_FILTER: Filters = { street: 'all', situations: [], potType: 'all', position: 'all' }
const EMPTY: Saved = { attempts: [], bookmarks: [], missed: [], filters: NO_FILTER, deck: 4, session: null }

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { ...EMPTY, ...s, filters: { ...NO_FILTER, ...s.filters } }
  } catch {
    return EMPTY // 保存が使えない環境でも遊べるようにする
  }
}

export function useStore() {
  const [s, set] = useState<Saved>(load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* 保存不可の環境では何もしない */ }
  }, [s])
  const patch = useCallback((p: Partial<Saved> | ((s: Saved) => Partial<Saved>)) => set((o) => ({ ...o, ...(typeof p === 'function' ? p(o) : p) })), [])
  const record = useCallback((spot: Spot, action: HeroAction) => set((o) => {
    const correct = isCorrect(grade(spot, action))
    const rest = o.missed.filter((x) => x !== spot.id)
    return {
      ...o,
      attempts: [...o.attempts, { id: spot.id, action, correct, loss: evLoss(spot, action), t: Date.now() }].slice(-5000),
      missed: correct ? rest : [spot.id, ...rest],
      session: o.session && { ...o.session, action },
    }
  }), [])
  const toggleBookmark = useCallback((id: string) => set((o) => ({
    ...o, bookmarks: o.bookmarks.includes(id) ? o.bookmarks.filter((x) => x !== id) : [id, ...o.bookmarks],
  })), [])
  return { s, patch, record, toggleBookmark }
}

export const matches = (f: Filters) => (s: Spot) =>
  (f.street === 'all' || s.street === f.street) &&
  (f.potType === 'all' || s.potType === f.potType) &&
  (f.position === 'all' || s.position === f.position) &&
  (!f.situations.length || f.situations.some((x) => s.situations.includes(x)))

export const filterCount = (f: Filters) =>
  (f.street !== 'all' ? 1 : 0) + (f.potType !== 'all' ? 1 : 0) + (f.position !== 'all' ? 1 : 0) + f.situations.length

export function shuffle<T>(a: T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
  return r
}
