const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis
const pick = () => { const v = synth?.getVoices() ?? []; return v.find(x => /^fr[-_]FR/i.test(x.lang)) ?? v.find(x => /^fr/i.test(x.lang)) }
synth?.getVoices()
export const canSpeak = !!synth
export const hasFrench = () => !!pick()
export const hush = () => synth?.cancel()
export function speak(text: string, rate = 1) {
  if (!synth) return
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = rate
  const v = pick(); if (v) u.voice = v
  synth.speak(u)
}
