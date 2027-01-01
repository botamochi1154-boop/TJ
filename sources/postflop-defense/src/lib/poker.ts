import type { Card, HeroAction, LineStreet, Situation, Spot, Street, Suit } from '../data/types'

export const ACTIONS: HeroAction[] = ['fold', 'call', 'raise']
export const ACTION_LABEL: Record<HeroAction, string> = { fold: 'フォールド', call: 'コール', raise: 'レイズ' }
export const ACTION_EN: Record<HeroAction, string> = { fold: 'FOLD', call: 'CALL', raise: 'RAISE' }
export const STREETS: Street[] = ['flop', 'turn', 'river']
export const STREET_LABEL: Record<LineStreet['street'], string> = { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River' }
export const SITUATIONS: { key: Situation; label: string }[] = [
  { key: 'bluffcatch', label: 'リバー・ブラフキャッチ' },
  { key: 'marginal', label: 'マージナルハンド' },
  { key: 'overbet', label: 'オーバーベット対応' },
  { key: 'boardchange', label: 'ドロー完成・ボードペア' },
]
export const SUIT_NAME: Record<Suit, string> = { s: 'スペード', h: 'ハート', d: 'ダイヤ', c: 'クラブ' }
export const cardName = (c: Card) => SUIT_NAME[c[1] as Suit] + (c[0] === 'T' ? '10' : c[0])

/** 必要勝率 = コール額 ÷ コール後の総ポット */
export const requiredEquity = (s: Spot) => s.bet / (s.pot + 2 * s.bet)
/** 最低ディフェンス頻度 = ポット ÷ (ポット + ベット) */
export const mdf = (s: Spot) => s.pot / (s.pot + s.bet)
export const betPct = (s: Spot) => s.bet / s.pot
export const spr = (s: Spot) => s.stack / s.pot

export const evOf = (s: Spot, a: HeroAction) => s.solution.ev[a]
export const availableActions = (s: Spot) => ACTIONS.filter((a) => evOf(s, a) !== null)
/** EVが最大のアクション。0.5% pot 以内の差なら頻度が高いほうを最適とする */
export function bestAction(s: Spot): HeroAction {
  const av = availableActions(s)
  const max = Math.max(...av.map((a) => evOf(s, a)!))
  const near = av.filter((a) => max - evOf(s, a)! <= s.pot * 0.005)
  return near.reduce((x, y) => (s.solution.freq[y] > s.solution.freq[x] ? y : x))
}
/** 最適解とのEV差（0以上） */
export function evLoss(s: Spot, a: HeroAction) {
  const max = Math.max(...availableActions(s).map((x) => evOf(s, x)!))
  const loss = max - (evOf(s, a) ?? max)
  return loss <= s.pot * 0.005 ? 0 : loss
}

export type Grade = 'best' | 'ok' | 'miss' | 'blunder'
/**
 * 判定: 最適アクション = best / ソルバーも2割以上使う、またはロスが 1% pot 以下 = ok
 * ロスが 15% pot を超えたら blunder、それ以外は miss
 */
export function grade(s: Spot, a: HeroAction): Grade {
  if (a === bestAction(s)) return 'best'
  const l = evLoss(s, a) / s.pot
  if (l <= 0.01 || (s.solution.freq[a] >= 0.2 && l <= 0.02)) return 'ok'
  return l > 0.15 ? 'blunder' : 'miss'
}
export const isCorrect = (g: Grade) => g === 'best' || g === 'ok'
export const GRADE_LABEL: Record<Grade, string> = { best: '最適', ok: '許容範囲', miss: 'ミス', blunder: '大きなミス' }

export const bb = (n: number, d = 1) => n.toFixed(d)
export const pct = (n: number, d = 0) => (n * 100).toFixed(d) + '%'
export const signed = (n: number) => (n > 0.004 ? '+' : n < -0.004 ? '-' : '') + Math.abs(n).toFixed(2)
export const lossText = (n: number) => (n > 0 ? '-' : '') + n.toFixed(2)
