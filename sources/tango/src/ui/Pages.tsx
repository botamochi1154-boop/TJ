import { useState } from 'react'
import type { Dir, State } from '../logic/types'
import { builtin, deckOf, full, parseDeck } from '../logic/deck'
import { backToMain, cardOf, doneToday, dueWords, fresh, isMastered, mainSession, plan, poolSize, restore, restSets, setMethod, start, startFree, statusOf, streak, today, type Pool, type Status } from '../logic/engine'
import { canSpeak, hasFrench, speak } from '../speech'
import { Bar, Btn, Fr, Page, Say, Seg } from './parts'
import { Conj } from './Study'
type P = { s: State; set: (f: (s: State) => State, mode?: 'rated' | 'setting') => void; study: () => void }

export function Home({ s, set, study, saved }: P & { saved: boolean }) {
  const ses = mainSession(s), n = doneToday(s), goal = s.settings.goal, keys = [...deckOf(s).keys()]
  const got = keys.filter(k => isMastered(s, k)).length, fresh_ = keys.filter(k => s.intro[k] === undefined).length, due = dueWords(s).length, run = streak(s)
  const over = !ses && n >= goal, sets = ses ? restSets(ses) : over ? [] : plan(s)
  const go = () => { set(x => ses ? backToMain(x) : start(x, over)); study() }
  const total = (k: string) => sets.filter(x => x.kind === k).reduce((a, x) => a + x.ks.length, 0), nw = total('new'), ea = sets.filter(x => x.early).reduce((a, x) => a + x.ks.length, 0), rv = total('review') - ea
  return <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]">
    <div className="flex items-baseline justify-between"><h1 className="text-xl font-bold">仏単<span className="font-fr">{keys.length}</span></h1><p className="text-sm">{run > 0 ? <><b className="font-fr text-lg">{run}</b>日連続</> : '今日から始めましょう'}</p></div>
    <section className="mt-7"><p className="text-sm text-mute">今日の単語</p><p className="font-fr text-7xl font-bold tabular-nums">{n}<span className="font-sans text-xl font-normal text-mute"> / {goal}語</span></p><div className="mt-3"><Bar v={n / goal} className="h-4" /></div>
      <p className="mt-3">{over ? '今日の分は終わりました。' : !sets.length ? '今日出せる単語は、これで全部です。' : <>残り {[rv && `復習 ${rv}語`, nw && `新しい単語 ${nw}語`, ea && `早めの復習 ${ea}語`].filter(Boolean).join('、')}</>}</p>
      {!over && sets.length > 0 && <p className="mt-1 text-sm text-mute">{s.settings.method === 'classic' ? '10語ずつ進みます。同じ単語の仏→日と日→仏は、間をあけて出します。' : '10語ずつ進みます。覚えたばかりの単語は、間をあけてから出します。'}</p>}</section>
    <dl className="mt-6 grid grid-cols-3 gap-2 text-center">{([['今日の復習', due], ['新規', fresh_], ['習得済み', got]] as const).map(([t, v]) => <div key={t} className="rounded-2xl bg-soft py-3"><dt className="text-xs text-mute">{t}</dt><dd className="font-fr text-2xl font-bold tabular-nums">{v}<span className="font-sans text-xs font-normal">語</span></dd></div>)}</dl>
    <p className="mt-3 text-sm text-mute">習得率 {Math.round(got / keys.length * 100)}%</p>
    {!saved && <p className="mt-3 text-sm font-bold text-bad">この端末では記録を保存できません。プライベートモードを解除してください。</p>}
    {Object.keys(s.log).length > 6 && today() - s.backup > 14 && <p className="mt-3 text-sm">学習履歴のバックアップを、設定から残しておくと安心です。</p>}
    <div className="mt-auto pt-6"><Btn main disabled={!ses && !over && !sets.length} onClick={go}>{ses ? 'つづける' : over ? 'もう20語やる' : 'はじめる'}</Btn></div>
  </main>
}

export function Practice({ s, set, study }: P) {
  const [type, setType] = useState<'card' | 'type'>('card'), [q, setQ] = useState<'fj' | 'jf' | 'audio'>('fj'), [pool, setPool] = useState<Pool>('weak')
  const dir: Dir = type === 'card' ? (q === 'fj' ? 'fj' : 'jf') : 'jf', audio = type === 'type' && q === 'audio', n = Math.min(20, poolSize(s, pool, dir))
  return <Page title="練習"><p className="text-sm text-mute">覚えた単語から最大20語を、1問ずつ出します。「今日」の途中でも、続きは残ります。復習日がまだの単語は、正解しても次の復習日は変わりません。忘れた単語は明日の復習に入ります。</p>
    <section className="space-y-2"><h2 className="font-bold">答え方</h2><Seg label="答え方" value={type} onChange={v => { setType(v); setQ(v === 'type' ? 'jf' : 'fj') }} options={[['card', 'フラッシュカード'], ['type', 'タイピング']]} /></section>
    <section className="space-y-2"><h2 className="font-bold">出題</h2><Seg label="出題" value={q} onChange={setQ} options={type === 'card' ? [['fj', '仏→日'], ['jf', '日→仏']] : [['jf', '日本語から'], ['audio', '音声から']]} /></section>
    <section className="space-y-2"><h2 className="font-bold">単語</h2><Seg<Pool> label="単語の範囲" value={pool} onChange={setPool} options={[['weak', '苦手'], ['due', '今日の復習'], ['all', 'すべて']]} /></section>
    <div className="space-y-3"><Btn main disabled={!n} onClick={() => { set(x => startFree(x, { type, dir, audio, pool })); study() }}>{n ? `${n}問を始める` : '出せる単語がありません'}</Btn>
      {!n && <p className="text-sm text-mute">{poolSize(s, 'all', 'fj') && dir === 'jf' && pool !== 'due' ? '今日覚えた単語の日→仏は、明日から練習できます。' : pool === 'due' && poolSize(s, 'all', 'fj') ? 'いま復習日が来ている単語はありません。' : '先に「今日」で新しい単語を覚えてください。'}</p>}</div>
  </Page>
}

const ST: [Status | 'all', string][] = [['all', 'すべて'], ['due', '今日の復習'], ['new', '新規'], ['learning', '学習中'], ['mastered', '習得済み']]
export function Words({ s }: P) {
  const [f, setF] = useState<Status | 'all'>('all'), [q, setQ] = useState(''), [open, setOpen] = useState(''), deck = deckOf(s), t = today()
  const all = [...deck].map(([k, w]) => ({ k, w, st: statusOf(s, k) })), p = q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const list = all.filter(x => (f === 'all' || x.st === f) && (!p || (full(x.w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + x.w.meaning.normalize('NFD')).includes(p)))
  const when = (k: string, d: Dir) => { const c = cardOf(s, k, d); return !c ? '未学習' : c.due <= t ? '今日' : `${c.due - t}日後（忘れた ${c.lapses}回）` }
  return <Page title="単語"><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="フランス語か日本語で探す" aria-label="単語を探す" className="h-12 w-full rounded-2xl border border-line bg-bg px-4 text-base" />
    <div className="flex flex-wrap gap-2">{ST.map(([v, l]) => <button type="button" key={v} aria-pressed={f === v} onClick={() => setF(v)} className={`min-h-11 rounded-full px-4 text-sm ${f === v ? 'bg-ink font-bold text-bg' : 'bg-soft'}`}>{l} {v === 'all' ? all.length : all.filter(x => x.st === v).length}</button>)}</div>
    <ul>{list.map(({ k, w, st }) => <li key={k} className="border-b border-line"><button type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left"><Fr w={w} className="max-w-[60%] shrink-0 text-xl" /><span className="text-right">{w.meaning}<small className="block text-xs text-mute">{ST.find(x => x[0] === st)![1]}</small></span></button>
      {open === k && <div className="space-y-2 pb-4 text-sm"><div className="flex items-center gap-3"><Say text={full(w)} rate={s.settings.rate} /><p>仏→日：{when(k, 'fj')}<br />日→仏：{when(k, 'jf')}</p></div>{w.note && <p>使い分け：{w.note}</p>}{w.example_fr && <p><span lang="fr">{w.example_fr}</span><br />{w.example_ja}</p>}<Conj w={w} /></div>}</li>)}</ul>
    {!list.length && <p className="text-mute">当てはまる単語はありません。</p>}
  </Page>
}

export function SettingsPage({ s, set }: P) {
  const [msg, setMsg] = useState(''), [ask, setAsk] = useState<{ text: string; yes: string; run: () => void } | null>(null), [paste, setPaste] = useState('')
  const put = (x: Partial<State['settings']>) => set(o => ({ ...o, settings: { ...o.settings, ...x } }), 'setting'), S = s.settings
  const save = async (name: string, data: unknown, after?: () => void) => {
    const text = JSON.stringify(data, null, 1), file = new File([text], name, { type: 'application/json' })
    try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); after?.(); return setMsg('書き出しました。') } } catch (e) { if ((e as Error).name === 'AbortError') return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); after?.()
    setMsg('書き出しました。ファイルが見つからないときは「コピー」を使ってください。')
  }
  const stamp = new Date().toLocaleDateString('sv')
  const done = () => set(o => ({ ...o, backup: today() }))
  const copy = async () => { const t = JSON.stringify(s); try { await navigator.clipboard.writeText(t); done(); setMsg('学習履歴をコピーしました。メモなどに貼って保管してください。') } catch { setPaste(t); setMsg('下の枠の文字を全部選んでコピーしてください。') } }
  const read = (t: string) => {
    try {
      if (/^\s*\{/.test(t) && /"cards"/.test(t)) { const x = restore(t); setAsk({ text: `今の学習履歴を、読み込んだ内容（学習済み${Object.keys(x.intro).length}語）に置き換えます。`, yes: '置き換える', run: () => { set(() => x); setMsg('学習履歴を読み込みました。') } }) }
      else { const d = parseDeck(t); setAsk({ text: `単語データを ${d.length}語に差し替えます。同じ単語の学習記録は残ります。`, yes: '差し替える', run: () => { set(o => ({ ...o, deck: d, session: null, held: null })); setMsg(`${d.length}語を読み込みました。`) } }) }
      setMsg('')
    } catch (e) { setMsg((e as Error).message) }
  }
  const H = ({ t }: { t: string }) => <h2 className="font-bold">{t}</h2>
  return <Page title="設定">
    <section className="space-y-2"><H t="1日の単語" /><Seg label="1日の単語" value={S.goal} onChange={v => put({ goal: v })} options={[[30, '30語'], [50, '50語'], [80, '80語']]} /><p className="text-sm text-mute">復習日が来た単語を先に入れ、残りを新しい単語で埋めます。途中のときは、次の日から変わります。</p></section>
    <section className="space-y-2"><H t="習得済みとは" /><p className="text-sm text-mute">仏→日と日→仏の両方で、復習の間隔が21日以上まで伸びた単語です。</p></section>
    <section className="space-y-2"><H t="出題のしかた" /><Seg label="出題のしかた" value={S.method} onChange={v => { if (v !== S.method) { set(o => setMethod(o, v), 'setting'); setMsg('出題のしかたを変えました。覚えた記録はそのままです。') } }} options={[['spaced', '間をあける'], ['classic', '前の方式']]} /><p className="text-sm text-mute">「間をあける」は、新しい単語の日→仏を翌日から出します。いつでも前の方式に戻せます。</p></section>
    <section className="space-y-2"><H t="日→仏の答え方" /><Seg label="日→仏の答え方" value={S.jfMode} onChange={v => put({ jfMode: v })} options={[['step', '慣れたら入力'], ['card', 'カード'], ['type', '入力']]} /></section>
    <section className="space-y-2"><H t="発音" /><Seg label="自動再生" value={S.autoplay} onChange={v => put({ autoplay: v })} options={[[true, '自動で再生'], [false, '押したときだけ']]} /><Seg label="再生速度" value={S.rate} onChange={v => { put({ rate: v }); speak('Bonjour', v) }} options={[[1, '通常 1.0x'], [0.75, 'ゆっくり 0.75x']]} />
      {(!canSpeak || !hasFrench()) && <p className="text-sm text-mute">{canSpeak ? 'フランス語の音声が見つかりません。端末の読み上げ設定で追加できる場合があります。' : 'この端末では読み上げを使えません。'}</p>}<p className="text-sm text-mute">鳴らないときは、音量と消音（マナー）モードも確認してください。</p></section>
    <section className="space-y-2"><H t="学習履歴" /><p className="text-sm text-mute">記録はこの端末の中だけにあります。</p><div className="grid grid-cols-2 gap-2"><Btn onClick={() => save(`tango-history-${stamp}.json`, s, done)}>書き出す</Btn><Btn onClick={copy}>コピー</Btn></div></section>
    <section className="space-y-2"><H t="単語データ" /><p className="text-sm text-mute">いまは{s.deck ? '読み込んだ' : '最初から入っている'}{(s.deck ?? builtin).length}語です。</p><div className="grid grid-cols-2 gap-2"><Btn onClick={() => save('tango-words.json', s.deck ?? builtin)}>書き出す</Btn><Btn disabled={!s.deck} onClick={() => set(o => ({ ...o, deck: null, session: null, held: null }))}>最初の単語に戻す</Btn></div></section>
    <section className="space-y-2"><H t="読み込む" /><p className="text-sm text-mute">学習履歴のJSONか、単語データのJSON・CSVを自動で見分けます。</p>
      <label className="relative flex min-h-12 items-center justify-center overflow-hidden rounded-2xl border border-line font-bold focus-within:outline-3 focus-within:outline-m">ファイルを選ぶ<input type="file" accept=".json,.csv,.tsv,.txt,application/json,text/csv" className="absolute inset-0 cursor-pointer opacity-0" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) read(await f.text()) }} /></label>
      <textarea value={paste} onChange={e => setPaste(e.target.value)} rows={3} aria-label="貼り付けて読み込む" placeholder="ここに貼り付けても読み込めます" className="w-full rounded-2xl border border-line bg-bg p-3 text-base" /><Btn className="w-full" disabled={!paste.trim()} onClick={() => read(paste)}>貼り付けた内容を読み込む</Btn></section>
    <section><Btn className="w-full text-bad" onClick={() => setAsk({ text: '学習履歴をすべて消します。元には戻せません。', yes: '消す', run: () => { set(o => ({ ...fresh(), deck: o.deck, settings: o.settings })); setMsg('学習履歴を消しました。') } })}>学習履歴を消す</Btn></section>
    <section className="space-y-1 text-sm text-mute"><H t="パソコンのキー操作" /><p>Space：めくる　1〜4：評価　R：発音　Enter：答え合わせ</p></section>
    {(msg || ask) && <div role="status" className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-xl px-4"><div className="space-y-3 rounded-2xl bg-ink p-4 text-bg"><p>{ask?.text ?? msg}</p>
      {ask ? <div className="grid grid-cols-2 gap-2"><Btn className="text-ink" onClick={() => setAsk(null)}>やめる</Btn><Btn className="text-ink" onClick={() => { ask.run(); setAsk(null) }}>{ask.yes}</Btn></div> : <button type="button" className="min-h-11 underline" onClick={() => setMsg('')}>閉じる</button>}</div></div>}
  </Page>
}
