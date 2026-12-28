const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis
// iPhone に入っている機械的な声は後回しにする
const ODD = /eddy|flo\b|grand(ma|pa)|reed|rocko|sandy|shelley|jacques/i
const score = (v: SpeechSynthesisVoice) => (/^fr[-_]FR/i.test(v.lang) ? 4 : 0) + (ODD.test(v.name) ? 0 : 8) + (/premium|enhanced|拡張|プレミアム/i.test(v.name + v.voiceURI) ? 2 : 0) + (v.localService ? 1 : 0)
const voices = () => synth?.getVoices() ?? []
const pick = () => voices().filter(v => /^fr/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0]
export const canSpeak = !!synth
export const hasFrench = () => !!pick()
export const hush = () => synth?.cancel()

const NONE = 'この端末にフランス語の音声が見つかりません。端末の「読み上げ」の設定で追加できます。'
const FAIL = '発音が鳴りませんでした。音量・消音モードと、端末の読み上げの設定を確認してください。'
let msg = canSpeak ? '' : 'この端末では発音を使えません。', listeners = new Set<() => void>()
const tell = (t: string) => { if (t !== msg) { msg = t; listeners.forEach(f => f()) } }
export const trouble = () => msg
export const watch = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const check = () => { const n = voices().length; if (n && !pick()) tell(NONE); else if (msg === NONE) tell('') }
synth?.addEventListener?.('voiceschanged', check); check()

let keep: SpeechSynthesisUtterance | null = null // 再生中に消えて音が途切れるのを防ぐ
/** tapped：ボタンを押した再生。自動再生は端末に止められることがあるので、失敗を知らせるのは押したときだけ */
export function speak(text: string, rate = 1, tapped = false) {
  if (!synth) return
  if (synth.speaking || synth.pending) synth.cancel()
  if (synth.paused) synth.resume()
  const u = keep = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = rate
  const v = pick(); if (v) u.voice = v
  let started = false
  u.onstart = () => { started = true; if (msg === FAIL) tell(''); check() }
  u.onerror = e => { if (tapped && !/interrupted|canceled|not-allowed/.test(e.error)) tell(voices().length && !pick() ? NONE : FAIL) }
  synth.speak(u)
  if (tapped) setTimeout(() => { if (!started && keep === u && !synth.speaking) tell(voices().length && !pick() ? NONE : FAIL) }, 3000)
}
