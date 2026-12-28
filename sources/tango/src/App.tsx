import { useCallback, useEffect, useRef, useState } from 'react'
import type { State } from './logic/types'
import { clock, fresh, upgrade } from './logic/engine'
import { hush } from './speech'
import { Study } from './ui/Study'
import { Home, Practice, SettingsPage, Words } from './ui/Pages'

const KEY = 'tango-srs-v1'
function load(): State {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY); if (raw) { const x = JSON.parse(raw); if (x?.cards) return upgrade(x) } }
  catch { try { if (raw) localStorage.setItem(KEY + '-broken', raw) } catch { /* 保存できない端末 */ } }
  return fresh()
}
const TABS = [['home', '今日'], ['practice', '練習'], ['words', '単語'], ['settings', '設定']] as const
type View = (typeof TABS)[number][0] | 'study'

export default function App() {
  const [s, setS] = useState(load), [view, setView] = useState<View>('home'), [saved, setSaved] = useState(true), [, tick] = useState(0)
  const cur = useRef(s), prev = useRef<State | null>(null)
  const wrote = useRef<string | null>(null)
  const put = (n: State) => { cur.current = n; setS(n); try { const t = JSON.stringify(n); localStorage.setItem(KEY, t); wrote.current = t; setSaved(true) } catch { setSaved(false) } }
  /** 別の画面で進んだ記録があれば取り込む。古い状態で上書きして消さないため、書く前に必ず確かめる */
  const sync = () => {
    let raw: string | null = null; try { raw = localStorage.getItem(KEY) } catch { return false }
    if (!raw || wrote.current === null || raw === wrote.current) return false
    prev.current = null; wrote.current = raw; cur.current = load(); setS(cur.current); return true
  }
  // 評価の直前の状態を1つだけ取っておき、押し間違いを戻せるようにする
  const set = useCallback((f: (s: State) => State, mode?: 'rated' | 'setting') => {
    const at = JSON.stringify(cur.current.session)
    // 別の画面で学習が進んでいたら、古い画面での操作は捨てて最新を見せる
    if (sync() && mode !== 'setting' && JSON.stringify(cur.current.session) !== at) return
    if (mode !== 'setting') prev.current = mode === 'rated' ? cur.current : null
    put(f(cur.current))
  }, [])
  useEffect(() => { put(cur.current); navigator.storage?.persist?.().catch(() => {}); const h = () => { if (document.visibilityState === 'visible') { sync(); tick(x => x + 1) } }, g = (e: StorageEvent) => { if (e.key === KEY) sync() }; document.addEventListener('visibilitychange', h); addEventListener('storage', g); return () => { document.removeEventListener('visibilitychange', h); removeEventListener('storage', g) } }, [])
  if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { T: { clock, get: () => cur.current, set } })
  const move = (v: View) => { hush(); setView(v); scrollTo(0, 0) }
  if (view === 'study' && s.session) return <Study s={s} set={set} quit={() => move('home')} undo={prev.current ? () => { if (sync()) return; const p = prev.current!; prev.current = null; put({ ...p, settings: cur.current.settings }) } : null} />
  const p = { s, set, study: () => move('study') }
  return <>{view === 'practice' ? <Practice {...p} /> : view === 'words' ? <Words {...p} /> : view === 'settings' ? <SettingsPage {...p} /> : <Home {...p} saved={saved} />}
    <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]"><div className="mx-auto flex max-w-xl">{TABS.map(([v, t]) => <button type="button" key={v} aria-current={view === v ? 'page' : undefined} onClick={() => move(v)} className={`min-h-15 flex-1 text-sm ${view === v ? 'font-bold underline decoration-2 underline-offset-8' : 'text-mute'}`}>{t}</button>)}</div></nav></>
}
