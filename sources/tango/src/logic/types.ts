export type Gender = 'm' | 'f' | null
/** 単語データ1件。conj と note は任意 */
export interface Word {
  id: string; word: string; article: string; gender: Gender; meaning: string
  example_fr: string; example_ja: string; level: string
  note?: string; conj?: string[]
}
/** fj = 仏→日、jf = 日→仏 */
export type Dir = 'fj' | 'jf'
export type Grade = 1 | 2 | 3 | 4
/** SM-2 の学習状態。1語につき方向別に2枚ある */
export interface Card { ef: number; iv: number; reps: number; lapses: number; due: number }
export type Step = 'learn' | 'fj' | 'jf' | 'mix'
/** 「間をあける」方式の1問。c 答えに出す例文、last その語の今日の最後、again 出し直し、fill 間をあけるための語 */
export interface Item { k: string; dir: Dir; c: number; last?: boolean; again?: boolean; fill?: boolean; n?: number }
/** 10語のまとまり。new：覚える→仏→日→日→仏、review：仏→日→日→仏、free：練習 */
export interface WordSet { kind: 'new' | 'review' | 'free'; ks: string[]; dir?: Dir; type?: 'card' | 'type'; audio?: boolean; early?: boolean }
export interface Session {
  day: number; sets: WordSet[]; si: number; step: Step
  /** いまのステップで出す単語。1回目は組の全語を1問ずつ、2回目以降は間違えた語だけ */
  queue: string[]; i: number; round: number; wrong: string[]
  gate: boolean; finished: boolean; missed: string[]
  /** 出す順番。同じ単語の2方向が続かないように、間に別の組をはさむ */
  seq: { si: number; step: Step; turn?: number; ks?: string[] }[]; pos: number
  /** 「間をあける」方式だけが使う：この回の問題、次へ送る語、直前に出た語、今日聞く向き、この回でできた語数 */
  spaced?: boolean; items?: Item[]; carry?: Item[]; tail?: string[]; ask?: Record<string, Dir[]>; got?: number
}
export interface Settings { goal: number; autoplay: boolean; rate: number; jfMode: 'step' | 'card' | 'type'; method: 'spaced' | 'classic' }
export interface State {
  v: 1; deck: Word[] | null
  cards: Record<string, Card>; intro: Record<string, number>
  log: Record<string, number>
  /** 日ごとの、終えた単語の数 */
  words: Record<string, number>
  /** 単語ごとの、最後に両方向を終えた日 */
  seen: Record<string, number>; session: Session | null
  /** 単語ごとの、最後に見せた例文 */
  ex?: Record<string, number>
  /** 練習をはさんだときに取っておく「今日」の途中 */
  held?: Session | null; settings: Settings; backup: number
}
