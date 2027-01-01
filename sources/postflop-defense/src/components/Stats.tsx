import { Bookmark, ChevronRight, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { SPOT_BY_ID } from '../data/spots'
import type { Spot } from '../data/types'
import { SITUATIONS, STREETS, STREET_LABEL, bestAction, lossText, pct } from '../lib/poker'
import type { Attempt, Saved } from '../lib/store'
import { CardText } from './Card'

interface Row { label: string; n: number; ok: number; loss: number }
const sum = (label: string, a: Attempt[]): Row => ({ label, n: a.length, ok: a.filter((x) => x.correct).length, loss: a.reduce((t, x) => t + x.loss, 0) })

function Rows({ rows }: { rows: Row[] }) {
  return (
    <div className="space-y-4">
      {rows.map((r) => {
        const acc = r.n ? r.ok / r.n : 0
        return (
          <div key={r.label}>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <div className="truncate text-body font-semibold">{r.label}</div>
                <div className="num text-cap text-dim">{r.n ? `${r.n}回 / 平均ロス ${lossText(r.loss / r.n)}bb` : '未回答'}</div>
              </div>
              <span className="num text-key font-bold">{r.n ? pct(acc) : '–'}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-edge"><div className="h-full rounded-full" style={{ width: pct(acc, 1), background: acc >= 0.7 ? 'var(--color-call)' : acc >= 0.5 ? 'var(--color-gold)' : 'var(--color-raise)' }} /></div>
          </div>
        )
      })}
    </div>
  )
}

export function Stats({ s, onReview, onOpen, onReset }: { s: Saved; onReview: (ids: string[]) => void; onOpen: (id: string) => void; onReset: () => void }) {
  const [asking, ask] = useState(false)
  const at = s.attempts.filter((a) => SPOT_BY_ID[a.id])
  const all = sum('', at)
  const by = (f: (x: Spot) => boolean) => at.filter((a) => f(SPOT_BY_ID[a.id]))
  const streets = STREETS.map((k) => sum(STREET_LABEL[k], by((x) => x.street === k)))
  const situ = [
    ...SITUATIONS.map(({ key, label }) => sum(label, by((x) => x.situations.includes(key)))),
    sum('シングルレイズドポット', by((x) => x.potType === 'SRP')), sum('3ベットポット', by((x) => x.potType === '3BP')),
    sum('OOP', by((x) => x.position === 'OOP')), sum('IP', by((x) => x.position === 'IP')),
  ].sort((a, b) => (b.n ? 1 : 0) - (a.n ? 1 : 0) || a.ok / (a.n || 1) - b.ok / (b.n || 1) || b.loss - a.loss)
  // 間違いの向き: 守りすぎ（フォールドが正解）か、降りすぎか
  const wrong = at.filter((a) => !a.correct)
  const overFold = wrong.filter((a) => a.action === 'fold').length
  const overDefend = wrong.filter((a) => a.action !== 'fold' && bestAction(SPOT_BY_ID[a.id]) === 'fold').length
  const review = [...new Set([...s.missed, ...s.bookmarks])].filter((id) => SPOT_BY_ID[id])

  return (
    <div className="scroller h-full">
      <div className="mx-auto grid max-w-[1080px] gap-x-12 gap-y-8 px-4 py-6 lg:grid-cols-2">
        <section className="lg:col-span-2">
          <h2 className="sr-only">通算成績</h2>
          <dl className="grid grid-cols-3 gap-2 whitespace-nowrap rounded-lg bg-panel p-4">
            <div><dt className="text-cap text-dim">正答率</dt><dd className="num text-num font-bold">{all.n ? pct(all.ok / all.n) : '–'}</dd></div>
            <div><dt className="text-cap text-dim">累計EVロス (bb)</dt><dd className="num text-num font-bold">{all.loss >= 1000 ? '-' + Math.round(all.loss) : lossText(all.loss)}</dd></div>
            <div><dt className="text-cap text-dim">回答数</dt><dd className="num text-num font-bold">{all.n}</dd></div>
          </dl>
          <p className="mt-4 text-dim">
            {!all.n ? 'まだ回答がありません。練習で1問答えると、ここに成績が出ます。'
              : !wrong.length ? 'ここまでミスはありません。'
              : `ミス${wrong.length}回。降りすぎ${overFold}、守りすぎ${overDefend}、コールとレイズの選び違い${wrong.length - overFold - overDefend}。${
                overFold + overDefend < 5 ? '' : overFold >= overDefend * 1.5 ? '相手のブラフに負けがち。' : overDefend >= overFold * 1.5 ? '降りる場面で払いがち。' : '偏りはなし。'}`}
          </p>
        </section>

        <section><h2 className="mb-3 text-key font-bold">ストリート別</h2><Rows rows={streets} /></section>
        <section className="lg:row-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-key font-bold">復習リスト<span className="num ml-2 text-dim">{review.length}</span></h2>
            {review.length > 0 && <button onClick={() => onReview(review)} className="min-h-12 rounded-lg bg-bone px-4 font-bold text-ground">まとめて復習</button>}
          </div>
          {!review.length && <p className="text-dim">間違えた問題と、ブックマークした問題がここに並びます。間違えた問題は次に正解すると外れます。</p>}
          <ul className="divide-y divide-edge">
            {review.map((id) => {
              const x = SPOT_BY_ID[id]
              return (
                <li key={id}>
                  <button onClick={() => onOpen(id)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-raised/50">
                    <span className="flex w-14 flex-none gap-1 text-key">{x.hero.cards.map((c) => <CardText key={c} card={c} deck={s.deck} />)}</span>
                    <span className="flex-1 "><span className="prose-ja block font-semibold">{x.title}</span><span className="num block text-cap text-dim">{STREET_LABEL[x.street]}　{x.hero.seat} vs {x.villain.seat}　{s.missed.includes(id) ? '前回ミス' : 'ブックマーク'}</span></span>
                    {s.bookmarks.includes(id) && <Bookmark size={16} className="flex-none fill-gold text-gold" />}
                    <ChevronRight size={18} className="flex-none text-dim" />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
        <section><h2 className="mb-3 text-key font-bold">シチュエーション別<span className="ml-2 text-cap font-medium text-dim">苦手な順</span></h2><Rows rows={situ} /></section>

        <section className="border-t border-edge pt-6 lg:col-span-2">
          {asking ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>成績と復習リストをすべて消します。元に戻せません。</span>
              <button onClick={() => { onReset(); ask(false) }} className="min-h-12 rounded-lg bg-raise px-4 font-bold text-white">消去する</button>
              <button onClick={() => ask(false)} className="min-h-12 rounded-lg border border-edge px-4 font-semibold">やめる</button>
            </div>
          ) : <button onClick={() => ask(true)} className="flex min-h-12 items-center gap-2 text-dim hover:text-ink"><RotateCcw size={16} />成績をリセット</button>}
          <p className="mt-2 text-cap text-dim">成績はこのブラウザの中だけに保存されます。</p>
        </section>
      </div>
    </div>
  )
}
