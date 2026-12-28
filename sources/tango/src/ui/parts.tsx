import type { ReactNode } from 'react'
import type { Gender, Word } from '../logic/types'
import { full } from '../logic/deck'
import { useSyncExternalStore } from 'react'
import { canSpeak, speak, trouble, watch } from '../speech'

export const tone = (g: Gender) => (g === 'm' ? 'text-m' : g === 'f' ? 'text-f' : 'text-ink')
export const tint = (g: Gender) => (g === 'm' ? 'bg-mt' : g === 'f' ? 'bg-ft' : 'bg-soft')
export const kind = (w: Word) => (w.gender === 'm' ? '男性名詞' : w.gender === 'f' ? '女性名詞' : w.conj ? '動詞' : '')

export function Btn({ main, className = '', ...p }: { main?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`min-h-12 rounded-2xl px-4 font-bold ${main ? 'min-h-14 w-full bg-ink text-lg text-bg' : 'border border-line bg-bg'} ${className}`} />
}
export function Fr({ w, className = '' }: { w: Word; className?: string }) {
  return <span lang="fr" className={`font-fr font-bold [overflow-wrap:anywhere] ${tone(w.gender)} ${className}`}>{full(w)}</span>
}
export function Say({ text, rate, label = '発音を聞く' }: { text: string; rate: number; label?: string }) {
  if (!canSpeak) return null
  return <button type="button" aria-label={label} onClick={e => { e.stopPropagation(); speak(text, rate, true) }} className="grid size-12 shrink-0 place-items-center rounded-full border border-line bg-bg">
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
  </button>
}
/** 発音が鳴らなかったときだけ、理由と直し方を出す */
export function SoundNote() {
  const t = useSyncExternalStore(watch, trouble)
  return t ? <p role="status" className="text-center text-sm text-mute">{t}</p> : null
}
export function Seg<T extends string | number | boolean>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div role="group" aria-label={label} className="flex gap-1 rounded-2xl bg-soft p-1">
    {options.map(([v, t]) => <button type="button" key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-11 flex-1 rounded-xl px-1 text-sm whitespace-nowrap max-[350px]:text-xs ${v === value ? 'bg-ink font-bold text-bg' : ''}`}>{t}</button>)}
  </div>
}
export const Bar = ({ v, className = 'h-2' }: { v: number; className?: string }) =>
  <div className={`w-full overflow-hidden rounded-full bg-soft ${className}`}><div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${Math.min(100, v * 100)}%` }} /></div>
export const Page = ({ title, children }: { title: string; children: ReactNode }) =>
  <main className="mx-auto max-w-xl space-y-7 px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-32"><h1 className="text-2xl font-bold">{title}</h1>{children}</main>
/** 学習画面の枠。操作ボタンは常に下に置く */
export const Stage = ({ top, children, foot }: { top: ReactNode; children: ReactNode; foot?: ReactNode }) =>
  <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-3 px-4 pt-[calc(.5rem+env(safe-area-inset-top))]">
    {top}<div className="flex flex-1 flex-col gap-3">{children}</div>
    {foot && <div className="sticky bottom-0 space-y-2 bg-bg pt-2 pb-[calc(.9rem+env(safe-area-inset-bottom))]">{foot}</div>}
  </main>
export const Close = ({ onClick, label = '中断する' }: { onClick: () => void; label?: string }) =>
  <button type="button" onClick={onClick} aria-label={label} className="-ml-2 grid size-12 shrink-0 place-items-center text-3xl leading-none">×</button>
