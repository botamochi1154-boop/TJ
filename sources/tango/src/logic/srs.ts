import type { Card, Grade } from './types'
export const newCard = (day: number): Card => ({ ef: 2.5, iv: 0, reps: 0, lapses: 0, due: day })
export const MASTERED = 21
const CAP = 365

/** 一度は定着していた語を忘れたとき：翌日に思い出せれば、最初からでなく6日の間隔から再開する */
export const relapse = (c: Card) => (c.reps >= 2 ? 1 : 0)
/** SM-2：評価から次の間隔・覚えやすさ・復習日を決める */
export function schedule(c: Card, g: Grade, day: number): Card {
  if (g === 1) return { ef: Math.max(1.3, c.ef - 0.2), iv: 1, reps: relapse(c), lapses: c.lapses + 1, due: day + 1 }
  const q = g + 1
  const ef = Math.max(1.3, c.ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  let iv: number
  if (c.reps === 0) iv = g === 4 ? 3 : 1
  else if (c.reps === 1) iv = [3, 6, 9][g - 2]
  else iv = Math.max(c.iv + 1, Math.round(c.iv * (g === 2 ? 1.2 : g === 3 ? c.ef : c.ef * 1.3)))
  iv = Math.min(iv, CAP)
  return { ef, iv, reps: c.reps + 1, lapses: c.lapses, due: day + iv }
}
