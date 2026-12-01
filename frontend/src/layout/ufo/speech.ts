/**
 * NOVA's voice and ears, using only what the browser already has.
 *
 * Speaking uses speechSynthesis (every modern browser, free, nothing leaves
 * the machine). Listening uses SpeechRecognition, which Chrome, Edge and
 * Safari have and Firefox keeps behind a flag. Chrome sends the audio to
 * Google's recogniser unless on-device recognition is available, so the mic
 * is only ever switched on by a click, and the page says so.
 */

// Not in TypeScript's DOM types yet under the unprefixed name everywhere.
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => Recognition

const RecognitionImpl: RecognitionCtor | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition)

export const canListen = Boolean(RecognitionImpl)
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

/**
 * The most human sounding English voice the browser has, best first. Edge's
 * "Natural" voices are neural and sound close to a person; Apple's Premium
 * and Enhanced voices come next; then Google's, which are fine; the old
 * Windows desktop voices (David, Zira) are the last resort.
 */
const PREFERRED: RegExp[] = [
  /Microsoft (Ava|Emma|Jenny|Aria).*Natural/i,
  /Natural/i,
  /\((Premium|Enhanced)\)/i,
  /^Google US English$/i,
  /^Google UK English Female$/i,
  /^(Samantha|Karen|Moira|Tessa)\b/i,
  /Microsoft Zira/i,
]

function pickVoice(all: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const voices = all.filter((v) => /^en[-_]/i.test(v.lang) || v.lang === 'en')
  for (const re of PREFERRED) {
    const v = voices.find((x) => re.test(x.name))
    if (v) return v
  }
  return voices.find((v) => v.default) ?? voices[0]
}

/**
 * Chrome fills its voice list a moment after the page loads. Speaking before
 * then uses the system default (a male Windows voice), and the next answer
 * switches to the chosen one, so NOVA seemed to change person mid
 * conversation. So the voice is settled before NOVA first speaks and then
 * never changes. Chrome lists the Windows voices first and its online Google
 * voices a moment later, so until NOVA has spoken a later, better list may
 * still replace the choice. `ready` resolves once a good voice is there, or
 * after a short wait in browsers that only have the basic ones.
 */
let chosen: SpeechSynthesisVoice | undefined
let spoken = false // once NOVA has spoken in some voice, keep that voice
const isGood = (v?: SpeechSynthesisVoice) => !!v && PREFERRED.slice(0, 5).some((re) => re.test(v.name))
const ready: Promise<void> = !canSpeak
  ? Promise.resolve()
  : new Promise((resolve) => {
      const take = () => {
        const list = speechSynthesis.getVoices()
        if (!list.length || spoken) return
        chosen = pickVoice(list)
        if (isGood(chosen)) resolve()
      }
      take()
      speechSynthesis.addEventListener('voiceschanged', take)
      window.setTimeout(resolve, 2000)
    })

/** Text as it should be heard rather than read. */
export function forSpeech(text: string): string {
  return text
    .replace(/[*_`#]/g, '')
    .replace(/…/g, '.')
    .replace(/\s+·\s+/g, ', ')
    .replace(/\bAI\/ML\b/g, 'AI and ML')
    .replace(/\s*\/\s*10\b/g, ' out of 10')
    .replace(/\bB\.Tech\b/g, 'B Tech')
    .replace(/\s&\s/g, ' and ')
    .replace(/\bvs\.?\s/g, 'versus ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Each answer is spoken a sentence at a time. Chrome's Google voices stop
// dead after about fifteen seconds of one utterance, and short pieces also
// give natural pauses between sentences.
let turn = 0
let pendingEnd: (() => void) | undefined

export function speak(text: string, onEnd?: () => void) {
  if (!canSpeak) return onEnd?.()
  speechSynthesis.cancel()
  const mine = ++turn
  pendingEnd = onEnd
  const parts = forSpeech(text).split(/(?<=[.!?])\s+/).filter(Boolean)
  void ready.then(() => {
    if (mine !== turn) return // a newer answer has started
    spoken = true
    if (!parts.length) return finish(mine)
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part)
      if (chosen) {
        u.voice = chosen
        u.lang = chosen.lang
      }
      u.rate = 1
      u.pitch = 1
      if (i === parts.length - 1) {
        u.onend = () => finish(mine)
        u.onerror = () => finish(mine)
      }
      speechSynthesis.speak(u)
    })
  })
}

/** Call the current answer's onEnd once, if it is still the current answer. */
function finish(mine: number) {
  if (mine !== turn) return
  const f = pendingEnd
  pendingEnd = undefined
  f?.()
}

/** Stop talking. The answer that was playing still gets its onEnd. */
export function hush() {
  const f = pendingEnd
  pendingEnd = undefined
  turn++
  if (canSpeak) speechSynthesis.cancel()
  f?.()
}

/**
 * Listen for one sentence. `onPartial` streams what has been heard so far,
 * `onFinal` gets the finished sentence, `onFail` a short human reason.
 * Returns a function that stops listening.
 */
export function listen(handlers: {
  onPartial: (text: string) => void
  onFinal: (text: string) => void
  onFail: (reason: string) => void
  onEnd: () => void
}): () => void {
  if (!RecognitionImpl) {
    handlers.onFail("this browser can't listen. Type instead.")
    handlers.onEnd()
    return () => {}
  }
  const rec = new RecognitionImpl()
  rec.lang = 'en-US'
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1
  let finished = false
  rec.onresult = (e) => {
    let text = ''
    for (let i = e.resultIndex; i < e.results.length; i++) text += e.results[i][0].transcript
    const last = e.results[e.results.length - 1]
    if (last.isFinal) {
      finished = true
      handlers.onFinal(text)
    } else handlers.onPartial(text)
  }
  rec.onerror = (e) => {
    const reasons: Record<string, string> = {
      'not-allowed': 'microphone blocked. Allow it in the address bar, or type instead.',
      'no-speech': "didn't catch anything. Try again?",
      network: 'the speech service is unreachable. Type instead.',
      'audio-capture': 'no microphone found.',
    }
    finished = true
    handlers.onFail(reasons[e.error] ?? `listening failed (${e.error}).`)
  }
  rec.onend = () => {
    if (!finished) handlers.onFail("didn't catch anything. Try again?")
    handlers.onEnd()
  }
  rec.start()
  return () => rec.abort()
}
