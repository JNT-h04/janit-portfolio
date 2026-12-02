import type { Profile } from '../../data/profile'
import { PROJECTS, type Project } from '../../data/projects'
import { WRITEUPS, type Section as WriteUpSection } from '../../projects/writeups'

/**
 * NOVA's brain: turns what a visitor types or says into one thing to do.
 *
 * Deliberately not a language model. Every answer is a place on this site, an
 * action on it, or text lifted from the profile and the project write-ups, so
 * NOVA can never make up a fact about Janit.
 */

export type Section = 'top' | 'missions' | 'operator' | 'loadout' | 'experience' | 'contact'

export type Action =
  | { kind: 'goto'; section: Section; say: string }
  | { kind: 'project'; slug: string; say: string }
  | { kind: 'resume'; say: string }
  | { kind: 'terminal'; say: string }
  | { kind: 'tour'; say: string }
  | { kind: 'hide'; say: string }
  | { kind: 'back'; say: string }
  | { kind: 'scroll'; dir: 'up' | 'down'; say: string }
  | { kind: 'link'; url: string; say: string }
  | { kind: 'copy-email'; say: string }
  | { kind: 'write'; say: string }
  | { kind: 'voice'; on: boolean; say: string }
  | { kind: 'stop'; say: string }
  | { kind: 'say'; say: string }

/** What NOVA knows about the moment: the page it is on, and what it said last. */
export type Context = {
  /** slug of the project page the visitor is on, if any */
  page?: string
  /** project the conversation was last about ("tell me more", "it") */
  topic?: string
  /** write-up sections of `topic` already quoted, so "tell me more" moves on */
  quoted?: string[]
  /** the section NOVA just offered to talk about, so a plain "yes" knows what to say */
  offer?: string
}

/** An action plus what NOVA should remember and offer next. */
export type Reply = Action & { chips: string[]; topic?: string; quoted?: string[]; offer?: string }
type Draft = Action & { topic?: string; quoted?: string[]; offer?: string }

// ------------------------------------------------------------------ matching
// Whole words by default, so "hi" doesn't fire on "hire". A trailing ~ marks a
// stem that may continue: 'skill~' matches skill, skills, skilled.
const has = (...words: string[]) =>
  new RegExp(`\\b(${words.map((w) => (w.endsWith('~') ? w.slice(0, -1) : `${w}\\b`)).join('|')})`, 'i')

const PROJECT_WORDS: Record<string, RegExp> = {
  'meeting-assistant': has('echo~', 'eco', 'ekko', 'meeting~', 'minutes', 'audio', 'record~', 'transcri~', 'whisper', 'pyannote', 'diariz~'),
  'fraud-detection': has('sentinel~', 'fraud~', 'lightgbm', 'credit card', 'credit-card', 'transaction~', 'bank~'),
  'pharma-forecasting': has('foresight~', 'pharma~', 'forecast~', 'prophet', 'drug~', 'medicine~', 'sales'),
  'crack-severity': has('fractur~', 'fraction~', 'crack~', 'concrete', 'civil'),
  'book-summarizer': has('lexicon~', 'lexi con', 'book~', 'summari~', 'pdf', 'flashcard~'),
}

/** Edit distance, for the codenames a microphone mangles: "fracsure", "lexicun". */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = keep
    }
  }
  return row[b.length]
}

/** Which project a sentence names, exactly or nearly. Short codenames need a
 * closer match, or "each" would mean ECHO. */
export function projectIn(text: string): string | undefined {
  for (const [slug, re] of Object.entries(PROJECT_WORDS)) if (re.test(text)) return slug
  const words = text.toLowerCase().match(/[a-z]+/g) ?? []
  for (const p of PROJECTS) {
    const name = p.codename.toLowerCase()
    const slack = name.length >= 7 ? 2 : name.length >= 6 ? 1 : 0
    if (slack && words.some((w) => Math.abs(w.length - name.length) <= slack && distance(w, name) <= slack)) return p.slug
  }
  return undefined
}

const project = (slug: string) => PROJECTS.find((p) => p.slug === slug) as Project

export const NUMBER_WORDS = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight']

/** "a, b and c" */
export const andList = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

/** How NOVA names each project in a sentence. */
const SPOKEN_NAME: Record<string, string> = {
  'meeting-assistant': 'an AI meeting assistant',
  'fraud-detection': 'credit card fraud detection',
  'pharma-forecasting': 'pharma sales forecasting',
  'crack-severity': 'crack severity detection',
  'book-summarizer': 'a book summarizer',
}

// Present tense verbs the write-ups use after "I", and their "he" form.
const HE_FORM: Record<string, string> = {
  am: 'is', have: 'has', do: 'does', like: 'likes', love: 'loves', enjoy: 'enjoys', build: 'builds',
  care: 'cares', use: 'uses', work: 'works', want: 'wants', think: 'thinks', try: 'tries', need: 'needs',
}

/**
 * Janit's own words ("I wanted minutes where…") as his assistant would say
 * them ("He wanted minutes where…"), so NOVA never sounds as if it built the
 * project itself.
 */
export function aboutHim(text: string): string {
  return text
    .replace(/\bI'm\b/g, "he's")
    .replace(/\bI've\b/g, "he's")
    .replace(/\bI'd\b/g, "he'd")
    .replace(/\bI'll\b/g, "he'll")
    .replace(/\bI (am|have|do|like|love|enjoy|build|care|use|work|want|think|try|need)\b/g, (_m, v: string) => `he ${HE_FORM[v]}`)
    .replace(/\bI\b/g, 'he')
    .replace(/\bmyself\b/g, 'himself')
    .replace(/\bmy\b/g, 'his')
    .replace(/\bMy\b/g, 'His')
    .replace(/\bme\b/g, 'him')
    .replace(/(^|[.!?]\s+)he\b/g, (_m, before: string) => `${before}He`)
}

// ------------------------------------------------------------------ variety
// Several ways to say each thing, taken in turn, so asking twice never gets the
// same sentence twice in a row. Every version says the same facts.
const rotation = new Map<string, number>()

export function vary(key: string, options: string[]): string {
  const i = rotation.get(key) ?? 0
  rotation.set(key, i + 1)
  return options[i % options.length]
}

/** Start every phrasing from its first version again (for tests). */
export const resetVariety = () => rotation.clear()

/** "AI Meeting Assistant" -> "AI meeting assistant": lower case, acronyms kept. */
const inSentence = (title: string) => title.split(' ').map((w) => (/^[A-Z]{2,}/.test(w) ? w : w.toLowerCase())).join(' ')

/** What NOVA says about the missions as a whole. */
function missionsLine(): string {
  const n = (NUMBER_WORDS[PROJECTS.length] ?? String(PROJECTS.length)).toLowerCase()
  const list = andList(PROJECTS.map((p) => SPOKEN_NAME[p.slug] ?? p.title.toLowerCase()))
  return vary('missions', [
    `He has built ${n} projects: ${list}. Pick any one and I'll tell you about it.`,
    `There are ${n} projects here: ${list}. If you only have a minute, start with ECHO.`,
    `${n.charAt(0).toUpperCase() + n.slice(1)} projects so far: ${list}. Which one sounds interesting?`,
  ])
}

// ------------------------------------------------------------------ project Q&A
// Words that carry no meaning for retrieval.
const STOP = new Set(
  'a an the is are was were be it its this that of to in on for and or but with how what whats why does do did can could would about me tell more you your his he him my i any there which who when where much many so'.split(' '),
)
// A kind of question points at the sections that usually answer it.
const HINTS: [RegExp, string[]][] = [
  [has('why not accura~', 'not accura~', 'accuracy mean~', 'why is accuracy'), ['why accuracy is the wrong measure']],
  [has('accura~', 'score~', 'good', 'well', 'perform~', 'result~', 'percent', 'precise', 'metric~', 'number~', 'benchmark~', 'evaluat~', 'how did (it|he) do'), ['results', 'results on meetings it had never seen', 'how it was tested']],
  [has('won', 'win~', 'best', 'beat'), ['what worked', 'results', 'results on meetings it had never seen']],
  [has('catch', 'limit~', 'weak~', 'wrong', 'fail~', 'bad', 'problem~ with', 'trust', 'caveat~', 'fake', 'honest~', 'downside~', 'drawback~', 'cons', 'shortcoming~', 'challeng~', 'hardest', 'difficult~'), ['limits', 'where gemini is still better']],
  [has('not work', "didn't work", 'did not', 'failed'), ['what did not work', 'what did not']],
  [has('chang~', 'revis~', 'bug~', 'fix~', 'version', 'improv~', 'mistake~'), ['what i changed and why']],
  [has('key', 'privacy', 'private', 'safe', 'secret~', 'token'), ['keeping the key safe']],
  [has('label~', 'annotat~', 'cluster~'), ['where the severity labels came from']],
  [has('data~', 'train~', 'images', 'split', 'leak~'), ['data', 'how it was tested', 'where the severity labels came from', 'how it works']],
  [has('how (do|does|did)', 'work~', 'pipeline', 'process~', 'architecture'), ['how it works', 'checked by code, not trusted']],
  [has('purpose', 'solve~', 'point of', 'what is it for', 'what does it do', 'why (did he )?build', 'motivat~', 'use case~', 'who is it for'), ['the problem']],
  [has('fast', 'speed', 'latency', 'real time', 'cpu', 'gpu', 'memory', 'hardware', 'host~', 'deploy~'), ['speed and hosting', 'how it works']],
  [has('test~', 'validat~', 'held out', 'unseen'), ['how it was tested', 'results on meetings it had never seen', 'results']],
  [has('speaker~', 'who said', 'names', 'verif~', 'check~'), ['checked by code, not trusted']],
  [has('engineer~', 'safety', 'advice'), ['limits']],
]

const tokens = (s: string) => (s.toLowerCase().match(/[a-z0-9%]+/g) ?? []).filter((w) => !STOP.has(w))
const text = (s: WriteUpSection) => s.body.join(' ')

/** The write-up section that best answers `question` about `slug`, skipping ones already quoted. */
export function bestNote(slug: string, question: string, quoted: string[] = []): WriteUpSection | undefined {
  const sections = (WRITEUPS[slug] ?? []).filter((s) => !quoted.includes(s.heading))
  if (!sections.length) return undefined
  const q = new Set(tokens(question))
  const hinted = HINTS.filter(([re]) => re.test(question)).flatMap(([, labels]) => labels)
  let best: WriteUpSection | undefined
  let bestScore = -Infinity
  sections.forEach((s, i) => {
    let score = tokens(`${s.heading} ${text(s)}`).filter((w) => q.has(w)).length
    // A hinted section gets a boost, a little more the earlier it is listed,
    // so "results" beats "how it was tested" for "how accurate is it".
    const rank = hinted.indexOf(s.heading.toLowerCase())
    if (rank >= 0) score += 4 - rank * 0.1
    score -= i * 0.01 // ties go to the earlier, more central section
    if (score > bestScore) {
      best = s
      bestScore = score
    }
  })
  return best
}

/** Two sentences are plenty for a speech bubble. */
// Split only where a full stop is followed by a space, so "96.9%" stays whole.
export const brief = (s: string, n = 2) => s.split(/(?<=[.!?])\s+/).slice(0, n).join(' ').trim()

/** The quote NOVA reads from a section: its first two sentences, about him. */
export const quoteOf = (s: WriteUpSection) => aboutHim(brief(text(s)))

/** How NOVA leads into each kind of section, the way a person would. {P} is the project. */
const LEADS: Record<string, string[]> = {
  'the problem': ["Here's the problem he set out to solve with {P}.", 'He built {P} for a simple reason.', 'It started with a real problem.'],
  'how it works': ["Here's how {P} works.", "Sure, here's what happens inside {P}.", 'Under the hood, {P} works in a few steps.'],
  'checked by code, not trusted': ['He built checks into {P} so it cannot invent anything.', "This is the part he's proudest of."],
  'results on meetings it had never seen': ['He tested {P} on meetings it had never seen.'],
  results: ["Here's how {P} did.", 'The results are solid.', 'Here are the numbers.'],
  'where gemini is still better': ['To be fair, Gemini still does some things better.', "{P} doesn't win everything."],
  'what i changed and why': ['He fixed something important in {P}.', 'This bug was a hard one to spot.'],
  'speed and hosting': ["Here's how fast {P} runs.", 'It runs on modest hardware.'],
  limits: ['{P} does have some limits.', "It isn't perfect, and he says so.", 'There are a few catches.'],
  'how it was tested': ["Here's how he tested {P}.", 'He tested it the way it would really be used.'],
  'why accuracy is the wrong measure': ["Accuracy is misleading here, and here's why.", "Here's why accuracy doesn't tell you much for {P}."],
  'what did not work': ['Not everything worked out.', 'Some ideas failed, which is useful to know too.'],
  'what did not': ['Not everything worked out.', 'A few things surprised him.'],
  'the threshold is a business decision': ['He treats the alert threshold as a business decision.'],
  data: ["Here's the data behind {P}.", 'It all starts with the data.'],
  'what worked': ["Here's what worked best.", 'Here is which model came out on top.'],
  'where the severity labels came from': ["Here's where the severity labels came from.", 'The labels took some creativity.'],
  'keeping the key safe': ['He made sure your API key stays safe.', 'Your key is safe with it.'],
}

/** About three sentences: enough to answer properly, short enough to listen to. */
function fuller(s: WriteUpSection): string {
  const three = brief(text(s), 3)
  return aboutHim(three.length <= 420 ? three : brief(text(s), 2))
}

/** A section as NOVA says it: a short lead in, then the quote. */
export function answerFrom(slug: string, s: WriteUpSection): string {
  if (s.say) return s.say
  const h = s.heading.toLowerCase()
  const lead = (LEADS[h] ? vary(`lead:${h}`, LEADS[h]) : `${aboutHim(s.heading)}.`).replace('{P}', project(slug).codename)
  return `${lead} ${fuller(s)}`
}

// What to offer next about a project, most interesting first, and how to say it.
const OFFER_ORDER = [
  'results on meetings it had never seen', 'results', 'what worked', 'how it works', 'what i changed and why',
  'checked by code, not trusted', 'the problem', 'how it was tested', 'where the severity labels came from',
  'why accuracy is the wrong measure', 'keeping the key safe', 'limits', 'where gemini is still better',
  'what did not work', 'what did not', 'data', 'speed and hosting', 'the threshold is a business decision',
]
const OFFER_WORDS: Record<string, string> = {
  'the problem': 'why he built it',
  'how it works': 'how it works',
  'checked by code, not trusted': 'how it avoids making things up',
  'results on meetings it had never seen': 'how well it did',
  results: 'how well it did',
  'where gemini is still better': 'where Gemini still does better',
  'what i changed and why': 'about the bug he fixed',
  'speed and hosting': 'how fast it runs',
  limits: 'about its limits',
  'how it was tested': 'how he tested it',
  'why accuracy is the wrong measure': 'why accuracy is misleading here',
  'what did not work': "what didn't work",
  'what did not': "what didn't work",
  'the threshold is a business decision': 'how he picked the alert threshold',
  data: 'about the data behind it',
  'what worked': 'which model won',
  'where the severity labels came from': 'where the labels came from',
  'keeping the key safe': 'how it keeps your API key safe',
}

/** An answer about a project, ending with an offer of the next thing worth hearing. */
function withOffer(slug: string, say: string, quoted: string[]): Draft {
  const rank = (s: WriteUpSection) => {
    const i = OFFER_ORDER.indexOf(s.heading.toLowerCase())
    return i === -1 ? OFFER_ORDER.length : i
  }
  const next = (WRITEUPS[slug] ?? []).filter((s) => !quoted.includes(s.heading)).sort((a, b) => rank(a) - rank(b))[0]
  if (!next) return { kind: 'say', say, topic: slug, quoted }
  const what = OFFER_WORDS[next.heading.toLowerCase()] ?? next.heading.toLowerCase()
  const ask = vary('offer', [`Want to hear ${what}?`, `I can also tell you ${what}.`, `Should I tell you ${what}?`])
  return { kind: 'say', say: `${say} ${ask}`, topic: slug, quoted, offer: next.heading }
}

/** A project in a few sentences: what it is, what it does and how it did. */
function overview(slug: string): Draft {
  const p = project(slug)
  const result = (WRITEUPS[slug] ?? []).find((s) =>
    ['results on meetings it had never seen', 'results', 'what worked'].includes(s.heading.toLowerCase()),
  )
  const name = inSentence(p.title)
  const intro = vary('overview', [`${p.codename} is his ${name} project.`, `Sure. ${p.codename} is his ${name} project.`, `Here's ${p.codename}, his ${name} project.`])
  // "Turns a recording into…" reads as a fragment after the intro; "It turns…" does not
  const tagline = p.tagline.replace(/^([A-Z][a-z]+s)(?= (a|an|the) )/, (w) => `It ${w.toLowerCase()}`)
  const parts = [intro, tagline]
  if (result) parts.push(result.say ?? aboutHim(brief(text(result), 2)))
  return withOffer(slug, parts.join(' '), result ? [result.heading] : [])
}

// "how accurate is it", "what did not work": a question about a project
const QUESTION = has('how', 'what~', 'which', 'why', 'is', 'are', 'was', 'were', 'does', 'did', 'can', 'accura~', 'catch', 'limit~', 'weak~', 'data~', 'train~', 'good', 'trust', 'explain', 'tell', 'safe')
// Words that tie a question to the project on screen rather than to Janit.
const ABOUT_THE_PROJECT =
  /\b(it|this|model|project|book|recording|key|labels?|work|won|best|change|changed|fix|bug|data|split|tested|catch)\b|accura|limit|fake/i

// ------------------------------------------------------------------ chips
/** Quick replies to offer on each page: things NOVA can definitely answer there. */
export function chipsFor(page?: string): string[] {
  if (page === 'meeting-assistant') return ['How accurate is it?', 'What did he change?', "What's the catch?", 'Next project']
  if (page === 'fraud-detection') return ['How accurate is it?', 'Why not accuracy?', "What's the catch?", 'Next project']
  if (page === 'pharma-forecasting') return ['Which model won?', 'What did not work?', "What's the catch?", 'Next project']
  if (page === 'crack-severity') return ['How accurate is it?', 'Where did the labels come from?', "What's the catch?", 'Next project']
  if (page === 'book-summarizer') return ['How does it work?', 'Is my API key safe?', "What's the catch?", 'Next project']
  return ['Take the tour', 'Show me the projects', 'Download the résumé', 'How do I contact him?']
}

// ------------------------------------------------------------------ rules
type Rule = { words: RegExp; act: (text: string, p: Profile | null, ctx: Context) => Draft | undefined }

const profileLink = (p: Profile | null, label: string) => p?.links.find((l) => l.label.toLowerCase() === label)?.url

const RULES: Rule[] = [
  // controls first: they must always work, whatever else the sentence says
  { words: has('stop', 'quiet', 'shush', 'silence', 'shut up'), act: () => ({ kind: 'stop', say: "Okay, I'll be quiet." }) },
  { words: has('mute', 'voice off', 'turn off (the )?voice', 'no voice', 'no sound'), act: () => ({ kind: 'voice', on: false, say: "Okay, voice off. I'll just type from now on." }) },
  { words: has('unmute', 'voice on', 'turn on (the )?voice', 'speak', 'talk out loud', 'read (it )?(out|aloud)', 'out loud'), act: () => ({ kind: 'voice', on: true, say: "Sure, I'll read my answers out loud." }) },
  { words: has('bye', 'goodbye', 'hide', 'go away', 'dismiss', 'close', 'cloak', 'leave'), act: () => ({ kind: 'hide', say: "Okay, I'll get out of your way. Click the NOVA button or press N when you need me." }) },
  // "yes" or "no" to the follow-up NOVA just offered
  {
    words: /^\s*(yes|yeah|yep|yup|sure|ok|okay|please|go ahead|do it|tell me|of course|definitely|sounds good|go for it)\b[\s,.!]*(please|sure|tell me|go ahead|thanks|thank you)?[\s,.!]*$/i,
    act: (_t, _p, ctx) => {
      if (!ctx.offer || !ctx.topic) return undefined
      const s = (WRITEUPS[ctx.topic] ?? []).find((x) => x.heading === ctx.offer)
      if (!s) return undefined
      return withOffer(ctx.topic, answerFrom(ctx.topic, s), [...(ctx.quoted ?? []), s.heading])
    },
  },
  {
    words: /^\s*(no|nope|nah|not now|no thanks|maybe later|i'm good|im good)\b[\s,.!]*(thanks|thank you)?[\s,.!]*$/i,
    act: (_t, _p, ctx) =>
      ctx.offer
        ? { kind: 'say', say: vary('no', ['No problem. Ask me anything else.', 'Sure. What else would you like to know?', 'Okay! Anything else about his work?']) }
        : undefined,
  },
  { words: has('thanks', 'thank you', 'thx', 'cool', 'nice', 'awesome', 'great'), act: () => ({ kind: 'say', say: vary('thanks', ["You're welcome!", 'Happy to help!', "Anytime. Anything else you'd like to know?"]) }) },
  { words: has('how are you', 'how is it going', "how's it going", 'hows it going', "what's up", 'whats up'), act: () => ({ kind: 'say', say: vary('how-are-you', ["Doing great, thanks for asking! What would you like to know about Janit's work?", "All good here. Want to hear about one of his projects?"]) }) },
  { words: has('tour', 'show me around', 'guide me', 'walk me through'), act: () => ({ kind: 'tour', say: "Sure, let me show you around. It only takes thirty seconds." }) },
  { words: has('help', 'what can you', 'commands', 'options', 'what do you do', 'how do i use you'), act: () => ({ kind: 'say', say: 'I can tell you about any of his projects, like how accurate it is or what the catch is. I can also take you to the next project, open his code on GitHub, download his résumé, open the terminal or take you to the contact form.' }) },
  { words: has('who are you', 'your name', 'what are you', 'nova', 'are you (an? )?(ai|bot|robot|real)'), act: () => ({ kind: 'say', say: "I'm NOVA, Janit's assistant. I can tell you about his projects, his internship and his skills, and everything I say comes straight from this site." }) },

  // questions about Janit himself
  { words: has('why (should|would) (i|we|you) hire', 'why him', 'strength~', 'good at', 'best at', 'stand out', 'what makes him'), act: (_t, p) => ({ kind: 'say', say: strengthsLine(p) }) },
  {
    words: has('best project', 'favou?rite', 'most impressive', 'strongest project', 'which (project|one) should', 'where should i start'),
    act: () =>
      withOffer(
        'meeting-assistant',
        vary('best', [
          'If you only look at one, make it ECHO. On meetings it had never seen, it credited 99.0% of words to the right speaker, against 81.6% for Google Gemini.',
          "ECHO is the one to see. It turns meeting recordings into minutes, and it beat Google Gemini at working out who said what, 99.0% against 81.6%.",
        ]),
        ['Results on meetings it had never seen'],
      ),
  },
  { words: has('where is he from', 'where does he live', 'where is he based', 'hometown', 'location', 'which city'), act: (_t, p) => ({ kind: 'say', say: `He's from ${p?.location.split(',')[0] ?? 'Salem'}, in Tamil Nadu, India, and studies at VIT Chennai.` }) },
  { words: has('hobb~', 'free time', 'fun fact', 'personal life', 'how old', 'girlfriend', 'married', 'salary'), act: () => ({ kind: 'say', say: "I only know about his work, so I'll leave that one to him. Ask me about his projects, skills or internship instead." }) },

  // there are no live demos: say so, and point at what there is instead
  {
    words: has('try', 'run it', 'demo~', 'upload~', 'sample~', 'test it'),
    act: (t, _p, ctx) => {
      const slug = projectIn(t) ?? ctx.page
      if (!slug) return { kind: 'say', say: "There are no live demos here, but I can tell you how each project works and how it did, and all the code is on GitHub." }
      const p = project(slug)
      const extra = p.results ? ' He also made a project site, linked at the top of the page, that shows the real output on four test meetings.' : ''
      return { kind: 'say', say: `${p.codename} has no live demo here, but I can tell you how it works and how it did, and the code is on GitHub.${extra}`, topic: slug }
    },
  },

  // moving around
  {
    words: has('next project', 'next mission', 'next one', 'next', 'another project', 'previous project', 'previous mission', 'previous one', 'previous', 'last project'),
    act: (t, _p, ctx) => {
      const i = PROJECTS.findIndex((p) => p.slug === ctx.page)
      const step = /previous|last/i.test(t) ? -1 : 1
      const next = i === -1 ? PROJECTS[step === 1 ? 0 : PROJECTS.length - 1] : PROJECTS[(i + step + PROJECTS.length) % PROJECTS.length]
      return openProject(next.slug)
    },
  },
  { words: has('go back', 'back', 'previous page', 'return'), act: () => ({ kind: 'back', say: 'Sure, going back.' }) },
  { words: has('scroll down', 'down', 'keep going', 'lower', 'further'), act: () => ({ kind: 'scroll', dir: 'down', say: 'Scrolling down.' }) },
  { words: has('scroll up', 'up', 'higher'), act: () => ({ kind: 'scroll', dir: 'up', say: 'Scrolling up.' }) },

  // the code: a project's own repository on its page, his GitHub everywhere else
  {
    words: has('github', 'git hub', 'code', 'repo~', 'source'),
    act: (t, p, ctx) => {
      const slug = projectIn(t) ?? ctx.page
      if (slug) return { kind: 'link', url: project(slug).repo, say: `Opening the code for ${project(slug).codename} in a new tab.`, topic: slug }
      const url = profileLink(p, 'github')
      return url ? { kind: 'link', url, say: 'Opening his GitHub in a new tab.' } : undefined
    },
  },

  // questions about a project, answered from its write-up
  {
    words: has('stack', 'built with', 'tech~', 'framework~', 'language~', 'tools', 'made with'),
    act: (t, _p, ctx) => {
      const slug = projectIn(t) ?? (/\b(this|it|project|model)\b/i.test(t) ? ctx.page ?? ctx.topic : undefined)
      if (!slug) return undefined
      const p = project(slug)
      return { kind: 'say', say: `He built ${p.codename} with ${andList(p.stack)}.`, topic: slug }
    },
  },
  {
    words: has('more', 'else', 'go on', 'continue', 'and then', 'elaborate'),
    act: (_t, _p, ctx) => {
      if (!ctx.topic) return undefined
      const quoted = ctx.quoted ?? []
      // the section NOVA just offered comes first, then the next best one
      const offered = ctx.offer ? (WRITEUPS[ctx.topic] ?? []).find((x) => x.heading === ctx.offer && !quoted.includes(x.heading)) : undefined
      const s = offered ?? bestNote(ctx.topic, '', quoted)
      if (!s) return { kind: 'say', say: `That's everything I know about ${project(ctx.topic).codename}. Want to hear about another project?`, topic: ctx.topic, quoted }
      return withOffer(ctx.topic, answerFrom(ctx.topic, s), [...quoted, s.heading])
    },
  },
  // "explain it", "what is this", "tell me about ECHO": the project in a few sentences
  {
    words: has('explain', 'describe', 'overview', 'summary of', 'sum (it|this) up', 'in short', 'tl;?dr', 'what is (it|this)', "what's (it|this)", 'whats (it|this)', 'what does (it|this) do', 'tell me about', 'about (this|the) project'),
    act: (t, _p, ctx) => {
      if (HINTS.some(([re]) => re.test(t))) return undefined // a specific question: answered below
      let slug = projectIn(t)
      if (!slug) {
        if (/\b(him|his|janit|yourself|you|internship|skills?|education)\b/i.test(t)) return undefined
        slug = ctx.page ?? ctx.topic
      }
      return slug ? overview(slug) : undefined
    },
  },
  {
    words: QUESTION,
    act: (t, _p, ctx) => {
      // "how accurate is it" or "what are the drawbacks" on a project page means that project
      const aboutJanit = /\b(him|his|janit|contact|hire|email|r[eé]sum[eé])\b/i.test(t)
      const aboutIt = ABOUT_THE_PROJECT.test(t) || (!aboutJanit && HINTS.some(([re]) => re.test(t)))
      const slug = projectIn(t) ?? (aboutIt ? ctx.page ?? ctx.topic : undefined)
      if (!slug) return undefined
      const s = bestNote(slug, t)
      if (!s) return undefined
      let say = answerFrom(slug, s)
      // asked about another project than the one on screen: say which one
      const name = project(slug).codename
      if (slug !== ctx.page && !say.includes(name)) say = `For ${name}, ${say.charAt(0).toLowerCase()}${say.slice(1)}`
      return withOffer(slug, say, [s.heading])
    },
  },

  // naming a project opens it
  ...PROJECTS.map<Rule>((p) => ({ words: PROJECT_WORDS[p.slug], act: () => openProject(p.slug) })),

  // the rest of the site
  { words: has('r[eé]sum~', 'cv', 'dossier'), act: () => ({ kind: 'resume', say: "Here's his résumé. It's downloading now." }) },
  { words: has('terminal', 'console', 'shell', 'hack~', 'command line'), act: () => ({ kind: 'terminal', say: "Here's the terminal. Type help to see what it can do. It's a sandbox, so you can't break anything." }) },
  {
    words: has('linkedin', 'linked in'),
    act: (_t, p) => {
      const url = profileLink(p, 'linkedin')
      return url ? { kind: 'link', url, say: 'Opening his LinkedIn in a new tab.' } : undefined
    },
  },
  { words: has('copy', 'clipboard'), act: () => ({ kind: 'copy-email', say: 'Done, his email address is copied to your clipboard.' }) },
  { words: has('write', 'send (him )?(a )?message', 'email him', 'mail him', 'message him', 'get in touch'), act: () => ({ kind: 'write', say: 'The form is ready. Just start typing.' }) },
  { words: has('project~', 'mission~', 'work', 'built', 'portfolio', 'report~'), act: () => ({ kind: 'goto', section: 'missions', say: missionsLine() }) },
  { words: has('skill~', 'stack', 'tech~', 'language~', 'loadout', 'tool~', 'know'), act: (_t, p) => ({ kind: 'goto', section: 'loadout', say: skillsLine(p) }) },
  { words: has('experience~', 'intern~', 'job~', 'worked', 'compan~'), act: (_t, p) => ({ kind: 'goto', section: 'experience', say: experienceLine(p) }) },
  { words: has('stud~', 'college', 'university', 'education', 'cgpa', 'gpa', 'degree', 'vit', 'grade~'), act: (_t, p) => ({ kind: 'goto', section: 'operator', say: educationLine(p) }) },
  { words: has('contact~', 'hire', 'hiring', 'email~', 'mail', 'reach', 'message', 'talk to him', 'available', 'open to'), act: () => ({ kind: 'goto', section: 'contact', say: vary('contact', ["Here's how to reach him. The form opens your own mail app with your message already written in.", "He's open to AI/ML internships and new grad roles. This form opens your mail app with your message ready to send.", 'Happy to connect you. Write your message here and it opens in your own mail app.']) }) },
  { words: has('who', 'about', 'janit', 'operator', 'him'), act: (_t, p) => ({ kind: 'goto', section: 'operator', say: aboutLine(p) }) },
  { words: has('home', 'top', 'beginning', 'start'), act: () => ({ kind: 'goto', section: 'top', say: 'Taking you back to the top.' }) },
  { words: has('hi', 'hello', 'hey', 'yo', 'sup', 'greetings'), act: () => ({ kind: 'say', say: vary('hi', ["Hi there! I'm NOVA, Janit's assistant. Ask me about his work, or say tour and I'll show you around.", "Hello! I can tell you about any of Janit's projects, his internship or his skills.", "Hey! Ask me anything about Janit's work. Not sure where to start? Try asking about ECHO."]) }) },
]

function openProject(slug: string): Draft {
  return { kind: 'project', slug, say: `Opening ${project(slug).codename}.`, topic: slug }
}

function skillsLine(p: Profile | null) {
  if (!p) return 'Here is everything he works with.'
  const pick = (group: string, n: number) => andList(p.skills.find((g) => g.group === group)?.items.slice(0, n) ?? [])
  return `He mostly works in ${pick('Languages', 2)}. For machine learning he uses ${pick('ML & AI', 3)}, and he builds the apps around his models with ${pick('Backend & Web', 2)}.`
}

function experienceLine(p: Profile | null) {
  const e = p?.experience[0]
  if (!e) return 'His experience is listed here.'
  const company = e.company.replace(/,?\s*Pvt\.?\s*Ltd\.?$/i, '')
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
  const article = /^[aeiou]/i.test(e.title) ? 'an' : 'a'
  const more = e.points[1] ? ` He also ${lower(e.points[1])}` : ''
  return `He did an internship at ${company} as ${article} ${e.title}, from ${e.period}. There, he ${lower(e.points[0])}${more}`
}

function educationLine(p: Profile | null) {
  const e = p?.education[0]
  if (!e) return 'His education is listed here.'
  const cgpa = e.detail.match(/CGPA\s*([\d.]+)\s*\/\s*(\d+)/)
  const score = cgpa ? ` His CGPA is ${cgpa[1]} out of ${cgpa[2]}.` : ''
  return `He's studying for a ${e.degree.replace(', ', ' in ')} at ${e.school}, from ${e.period}.${score}`
}

function aboutLine(p: Profile | null) {
  if (!p) return 'Janit builds machine learning projects end to end.'
  const role = p.role.replace(/Engineer/, 'engineer')
  const who = `${p.name} is ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role} from ${p.location.split(',')[0]}, in his final year of Computer Science at VIT Chennai.`
  const focus = p.about[1] ? ` ${aboutHim(brief(p.about[1], 1))}` : ''
  return vary('about', [`${who} ${aboutHim(p.tagline)}${focus}`, `${who}${focus} ${aboutHim(p.tagline)}`])
}

/** Why he is worth a look: two of his highlights at a time, a different pair each time. */
function strengthsLine(p: Profile | null) {
  const h = p?.highlights ?? []
  if (h.length < 2) return 'His projects say it best. Ask me about ECHO.'
  const i = (rotation.get('strengths') ?? 0) * 2
  rotation.set('strengths', (rotation.get('strengths') ?? 0) + 1)
  const pair = [h[i % h.length], h[(i + 1) % h.length]].map((x) => aboutHim(x))
  const intro = vary('strengths-intro', ['A few things stand out.', "Here's what he's strongest at.", 'Good question.'])
  return `${intro} ${pair.join(' ')} His best proof is ECHO, which beat Google Gemini at working out who said what.`
}

/** What to do with a sentence, given where the visitor is. Always answers. */
export function understand(input: string, profile: Profile | null, ctx: Context = {}): Reply {
  const said = input.trim()
  const finish = (d: Draft): Reply => {
    const chips = chipsFor(d.kind === 'project' ? d.slug : ctx.page)
    return {
      ...d,
      chips: d.offer ? ['Yes, tell me', ...chips].slice(0, 4) : chips,
      topic: d.topic ?? ctx.topic,
      quoted: d.quoted ?? (d.topic && d.topic !== ctx.topic ? [] : ctx.quoted),
      offer: d.offer, // only for the very next message
    }
  }
  if (!said) return finish({ kind: 'say', say: "Sorry, I didn't catch that. Could you try again?" })
  for (const rule of RULES) {
    if (!rule.words.test(said)) continue
    const reply = rule.act(said, profile, ctx)
    if (reply) return finish(reply)
  }
  const near = projectIn(said)
  if (near) return finish(openProject(near))
  return finish({
    kind: 'say',
    say: vary('fallback', [
      "Sorry, I'm not sure about that one. Try one of these, or ask me about a project by name.",
      "I don't have an answer for that, but I can tell you about his projects, skills or internship.",
      "That one's outside what I know. Try asking how accurate a project is, or what the catch is.",
    ]),
  })
}
