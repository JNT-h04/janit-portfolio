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
}

/** An action plus what NOVA should remember and offer next. */
export type Reply = Action & { chips: string[]; topic?: string; quoted?: string[] }
type Draft = Action & { topic?: string; quoted?: string[] }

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

/** What NOVA says about the missions as a whole. */
function missionsLine(): string {
  const n = PROJECTS.length
  const names = PROJECTS.map((p) => SPOKEN_NAME[p.slug] ?? p.title.toLowerCase())
  return `He has built ${(NUMBER_WORDS[n] ?? String(n)).toLowerCase()} projects: ${andList(names)}. Pick any one and I'll tell you about it.`
}

// ------------------------------------------------------------------ project Q&A
// Words that carry no meaning for retrieval.
const STOP = new Set(
  'a an the is are was were be it its this that of to in on for and or but with how what whats why does do did can could would about me tell more you your his he him my i any there which who when where much many so'.split(' '),
)
// A kind of question points at the sections that usually answer it.
const HINTS: [RegExp, string[]][] = [
  [has('why not accura~', 'not accura~', 'accuracy mean~', 'why is accuracy'), ['why accuracy is the wrong measure']],
  [has('accura~', 'score~', 'good', 'well', 'perform~', 'result~', 'percent', 'precise'), ['results', 'results on meetings it had never seen', 'how it was tested']],
  [has('won', 'win~', 'best', 'beat'), ['what worked', 'results', 'results on meetings it had never seen']],
  [has('catch', 'limit~', 'weak~', 'wrong', 'fail~', 'bad', 'problem~ with', 'trust', 'caveat~', 'fake', 'honest~', 'downside~'), ['limits', 'where gemini is still better']],
  [has('not work', "didn't work", 'did not', 'failed'), ['what did not work', 'what did not']],
  [has('chang~', 'revis~', 'bug~', 'fix~', 'version', 'improv~', 'mistake~'), ['what i changed and why']],
  [has('key', 'privacy', 'private', 'safe', 'secret~', 'token'), ['keeping the key safe']],
  [has('label~', 'annotat~', 'cluster~'), ['where the severity labels came from']],
  [has('data~', 'train~', 'images', 'split', 'leak~'), ['data', 'how it was tested', 'where the severity labels came from', 'how it works']],
  [has('how (do|does|did)', 'work~', 'pipeline', 'process~', 'architecture'), ['how it works', 'checked by code, not trusted']],
  [has('purpose', 'solve~', 'point of', 'what is it for', 'what does it do'), ['the problem']],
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
const LEADS: Record<string, string> = {
  'the problem': "Here's the problem he set out to solve with {P}.",
  'how it works': "Here's how {P} works.",
  'checked by code, not trusted': 'He built checks into {P} so it cannot invent anything.',
  'results on meetings it had never seen': 'He tested {P} on meetings it had never seen.',
  results: "Here's how {P} did.",
  'where gemini is still better': 'To be fair, Gemini still does some things better.',
  'what i changed and why': 'He fixed something important in {P}.',
  'speed and hosting': "Here's how fast {P} runs.",
  limits: '{P} does have some limits.',
  'how it was tested': "Here's how he tested {P}.",
  'why accuracy is the wrong measure': "Accuracy is misleading here, and here's why.",
  'what did not work': 'Not everything worked out.',
  'what did not': 'Not everything worked out.',
  'the threshold is a business decision': 'He treats the alert threshold as a business decision.',
  data: "Here's the data behind {P}.",
  'what worked': "Here's what worked best.",
  'where the severity labels came from': "Here's where the severity labels came from.",
  'keeping the key safe': 'He made sure your API key stays safe.',
}

/** A section as NOVA says it: a short lead in, then the quote. */
export function answerFrom(slug: string, s: WriteUpSection): string {
  if (s.say) return s.say
  const lead = (LEADS[s.heading.toLowerCase()] ?? `${aboutHim(s.heading)}.`).replace('{P}', project(slug).codename)
  return `${lead} ${quoteOf(s)}`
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
  { words: has('thanks', 'thank you', 'thx', 'cool', 'nice', 'awesome', 'great'), act: () => ({ kind: 'say', say: "You're welcome!" }) },
  { words: has('tour', 'show me around', 'guide me', 'walk me through'), act: () => ({ kind: 'tour', say: "Sure, let me show you around. It only takes thirty seconds." }) },
  { words: has('help', 'what can you', 'commands', 'options', 'what do you do', 'how do i use you'), act: () => ({ kind: 'say', say: 'I can tell you about any of his projects, like how accurate it is or what the catch is. I can also take you to the next project, open his code on GitHub, download his résumé, open the terminal or take you to the contact form.' }) },
  { words: has('who are you', 'your name', 'what are you', 'nova', 'are you (an? )?(ai|bot|robot|real)'), act: () => ({ kind: 'say', say: "I'm NOVA, Janit's assistant. I can tell you about his projects, his internship and his skills, and everything I say comes straight from this site." }) },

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
      const s = bestNote(ctx.topic, '', quoted)
      if (!s) return { kind: 'say', say: `That's everything I know about ${project(ctx.topic).codename}. Want to hear about another project?`, topic: ctx.topic, quoted }
      return { kind: 'say', say: answerFrom(ctx.topic, s), topic: ctx.topic, quoted: [...quoted, s.heading] }
    },
  },
  {
    words: QUESTION,
    act: (t, _p, ctx) => {
      // "how accurate is it" on a project page means that project
      const slug = projectIn(t) ?? (ABOUT_THE_PROJECT.test(t) ? ctx.page ?? ctx.topic : undefined)
      if (!slug) return undefined
      const s = bestNote(slug, t)
      if (!s) return undefined
      return { kind: 'say', say: answerFrom(slug, s), topic: slug, quoted: [s.heading] }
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
  { words: has('contact~', 'hire', 'hiring', 'email~', 'mail', 'reach', 'message', 'talk to him', 'available', 'open to'), act: () => ({ kind: 'goto', section: 'contact', say: "Here's how to reach him. The form opens your own mail app with your message already written in." }) },
  { words: has('who', 'about', 'janit', 'operator', 'him'), act: (_t, p) => ({ kind: 'goto', section: 'operator', say: aboutLine(p) }) },
  { words: has('home', 'top', 'beginning', 'start'), act: () => ({ kind: 'goto', section: 'top', say: 'Taking you back to the top.' }) },
  { words: has('hi', 'hello', 'hey', 'yo', 'sup', 'greetings'), act: () => ({ kind: 'say', say: "Hi there! I'm NOVA, Janit's assistant. Ask me about his work, or say tour and I'll show you around." }) },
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
  return `${p.name} is ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role} from ${p.location.split(',')[0]}. ${aboutHim(p.tagline)}`
}

/** What to do with a sentence, given where the visitor is. Always answers. */
export function understand(input: string, profile: Profile | null, ctx: Context = {}): Reply {
  const said = input.trim()
  const finish = (d: Draft): Reply => ({
    ...d,
    chips: chipsFor(d.kind === 'project' ? d.slug : ctx.page),
    topic: d.topic ?? ctx.topic,
    quoted: d.quoted ?? (d.topic && d.topic !== ctx.topic ? [] : ctx.quoted),
  })
  if (!said) return finish({ kind: 'say', say: "Sorry, I didn't catch that. Could you try again?" })
  for (const rule of RULES) {
    if (!rule.words.test(said)) continue
    const reply = rule.act(said, profile, ctx)
    if (reply) return finish(reply)
  }
  const near = projectIn(said)
  if (near) return finish(openProject(near))
  return finish({ kind: 'say', say: "Sorry, I'm not sure about that one. Try one of these, or ask me about a project by name." })
}
