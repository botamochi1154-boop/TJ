/**
 * シナリオデータの型定義。
 * 問題を追加するときは、この型に沿ったオブジェクトを spots.ts の配列に足すだけでよい。
 * ポットオッズ・MDF・EVロス・SPR はすべて pot / bet / stack から自動計算されるので、データには書かない。
 * 金額はすべて bb 単位。
 */

export type Rank = 'A' | 'K' | 'Q' | 'J' | 'T' | '9' | '8' | '7' | '6' | '5' | '4' | '3' | '2'
export type Suit = 's' | 'h' | 'd' | 'c'
/** 例: 'As' = スペードのA、'Td' = ダイヤの10 */
export type Card = `${Rank}${Suit}`

export type Street = 'flop' | 'turn' | 'river'
export type Seat = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB'
export type HeroAction = 'fold' | 'call' | 'raise'
export type Position = 'OOP' | 'IP'
export type PotType = 'SRP' | '3BP'

/** 出題カテゴリ。1問に複数つけてよい */
export type Situation =
  | 'bluffcatch' // リバーのブラフキャッチ
  | 'marginal' // 中〜下位ペア、Aハイなど
  | 'overbet' // 125% pot 以上
  | 'boardchange' // フラッシュ・ストレート完成、ボードペア

export interface LineAction {
  seat: Seat
  /** 表示用の短い英語表記。例: 'Bet 33%' 'Call' 'Open 2.5bb' */
  text: string
}

/** ストリートごとのアクション履歴。最後の要素が「いま受けているベット」で終わる */
export interface LineStreet {
  street: 'preflop' | Street
  actions: LineAction[]
}

export interface Solution {
  /** このハンドの各アクション頻度（合計 1） */
  freq: Record<HeroAction, number>
  /** 各アクションのEV(bb)。フォールドを 0 とする。null = その選択肢がない */
  ev: { fold: 0; call: number; raise: number | null }
  /** 相手のベットレンジに対するこのハンドの勝率（0〜1） */
  equity: number
  /** この場面でのヒーローのレンジ全体の頻度（合計 1） */
  rangeFreq: Record<HeroAction, number>
  /** ヒーローの2枚が、相手の「勝っている手」「負けている手」を何割減らすか（0〜1） */
  blocks: { value: number; bluff: number }
  /** 'solver' = CFRで計算した値 / 'estimate' = 人やAIが見積もった値。画面に出典として出る */
  source: 'solver' | 'estimate'
  /** ソルバーの収束誤差（% pot）。source が 'solver' のとき */
  exploitability?: number
}

export interface Spot {
  /** 一度公開したら変えない。成績と復習リストがこのidに紐づく */
  id: string
  title: string
  street: Street
  position: Position
  potType: PotType
  situations: Situation[]
  hero: { seat: Seat; cards: [Card, Card] }
  villain: { seat: Seat }
  /** flop 3枚 / turn 4枚 / river 5枚 */
  board: Card[]
  /** 相手がベットする直前のポット */
  pot: number
  /** 相手のベット額 */
  bet: number
  /** レイズする場合の総額。null = レイズ不可（相手がオールイン） */
  raiseTo: number | null
  /** コールする前の有効スタック（相手のベット前の残り） */
  stack: number
  line: LineStreet[]
  solution: Solution
  notes: {
    /** 結論を1〜2文で */
    summary: string
    /** ブロッカー評価 */
    blockers: string
    /** レンジ全体の構造 */
    range: string
  }
}
