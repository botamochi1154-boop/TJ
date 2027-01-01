import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { SPOTS } from '../data/spots'
import { SITUATIONS, STREETS, STREET_LABEL } from '../lib/poker'
import { NO_FILTER, matches, type Filters } from '../lib/store'
import { CardFace } from './Card'

function Chip({ on, count, onClick, children }: { on: boolean; count?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} disabled={count === 0 && !on}
      className={`flex min-h-12 items-center gap-2 rounded-lg border px-3 text-body font-semibold transition-colors disabled:opacity-35 ${on ? 'border-bone bg-bone text-ground' : 'border-edge bg-raised text-ink hover:border-dim'}`}>
      {children}{count !== undefined && <span className={`num text-cap ${on ? 'text-ground/65' : 'text-dim'}`}>{count}</span>}
    </button>
  )
}
const Group = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <fieldset><legend className="mb-2 text-body font-bold text-bone">{title}{note && <span className="ml-2 text-cap font-medium text-dim">{note}</span>}</legend><div className="flex flex-wrap gap-2">{children}</div></fieldset>
)

export function FilterDrawer({ filters, deck, onFilters, onDeck, onClose }: {
  filters: Filters; deck: 4 | 2; onFilters: (f: Filters) => void; onDeck: (d: 4 | 2) => void; onClose: () => void
}) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => { close.current?.focus({ preventScroll: true }) }, [])
  const n = SPOTS.filter(matches(filters)).length
  const count = (p: Partial<Filters>) => SPOTS.filter(matches({ ...filters, ...p })).length
  const set = (p: Partial<Filters>) => onFilters({ ...filters, ...p })
  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="出題条件と設定">
      <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
      <motion.div className="relative flex h-full w-full max-w-[420px] flex-col border-l border-edge bg-panel" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
        <div className="flex items-center justify-between py-1 pl-4 pr-2">
          <h2 className="text-key font-bold">出題条件</h2>
          <button ref={close} onClick={onClose} aria-label="閉じる" className="grid size-12 place-items-center rounded-lg text-dim hover:text-ink"><X size={22} /></button>
        </div>
        <div className="scroller flex-1 space-y-6 px-4 pb-6 pt-2">
          <Group title="ストリート">
            <Chip on={filters.street === 'all'} count={count({ street: 'all' })} onClick={() => set({ street: 'all' })}>All</Chip>
            {STREETS.map((s) => <Chip key={s} on={filters.street === s} count={count({ street: s })} onClick={() => set({ street: s })}>{STREET_LABEL[s]}</Chip>)}
          </Group>
          <Group title="シチュエーション" note="複数選択">
            {SITUATIONS.map(({ key, label }) => {
              const on = filters.situations.includes(key)
              return <Chip key={key} on={on} count={count({ situations: [key] })} onClick={() => set({ situations: on ? filters.situations.filter((x) => x !== key) : [...filters.situations, key] })}>{label}</Chip>
            })}
          </Group>
          <Group title="ポットの種類">
            {([['all', 'すべて'], ['SRP', 'シングルレイズド（SRP）'], ['3BP', '3ベットポット']] as const).map(([k, l]) => <Chip key={k} on={filters.potType === k} count={count({ potType: k })} onClick={() => set({ potType: k })}>{l}</Chip>)}
          </Group>
          <Group title="ポジション">
            {([['all', 'すべて'], ['OOP', 'OOP（先に行動）'], ['IP', 'IP（後に行動）']] as const).map(([k, l]) => <Chip key={k} on={filters.position === k} count={count({ position: k })} onClick={() => set({ position: k })}>{l}</Chip>)}
          </Group>
          <div className="border-t border-edge pt-6">
            <Group title="カードの配色">
              {([4, 2] as const).map((d) => (
                <button key={d} aria-pressed={deck === d} onClick={() => onDeck(d)} className={`flex flex-col items-center gap-2 rounded-lg border px-4 py-3 text-body font-semibold ${deck === d ? 'border-bone text-ink' : 'border-edge text-dim hover:border-dim'}`}>
                  <span className="flex gap-1">{(['As', 'Ah', 'Ad', 'Ac'] as const).map((c) => <CardFace key={c} card={c} deck={d} width={28} />)}</span>{d}色デッキ
                </button>
              ))}
            </Group>
          </div>
        </div>
        <div className="flex gap-2 border-t border-edge p-3">
          <button onClick={() => onFilters(NO_FILTER)} className="min-h-12 rounded-lg border border-edge px-4 font-semibold text-dim hover:text-ink">条件をクリア</button>
          <button onClick={onClose} disabled={!n} className="num min-h-12 flex-1 rounded-lg bg-bone text-body font-bold text-ground disabled:opacity-40">{n ? `${n}問で練習する` : '該当する問題なし'}</button>
        </div>
      </motion.div>
    </div>
  )
}
