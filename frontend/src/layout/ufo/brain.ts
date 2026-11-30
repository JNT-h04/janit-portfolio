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

/** What NOVA says about the missions as a whole. */
function missionsLine(): string {
  const n = PROJECTS.length
  const titles = PROJECTS.map((p) => p.title.toLowerCase().replace(/^ai /, 'an AI '))
  const list = `${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}`
  return `${NUMBER_WORDS[n] ?? n} missions: ${list}. Open any one to see how it works and what it scored. The code for every one is on GitHub.`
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

/** The quote NOVA reads from a section: its first two sentences. */
export const quoteOf = (s: WriteUpSection) => brief(text(s))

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
  { words: has('stop', 'quiet', 'shush', 'silence', 'shut up'), act: () => ({ kind: 'stop', say: 'Going quiet.' }) },
  { words: has('mute', 'voice off', 'turn off (the )?voice', 'no voice', 'no sound'), act: () => ({ kind: 'voice', on: false, say: 'Voice off. I will stick to text.' }) },
  { words: has('unmute', 'voice on', 'turn on (the )?voice', 'speak', 'talk out loud', 'read (it )?(out|aloud)', 'out loud'), act: () => ({ kind: 'voice', on: true, say: 'Voice on. I will read my answers out loud.' }) },
  { words: has('bye', 'goodbye', 'hide', 'go away', 'dismiss', 'close', 'cloak', 'leave'), act: () => ({ kind: 'hide', say: 'Cloaking. Click the NOVA beacon, or press N, when you need me.' }) },
  { words: has('thanks', 'thank you', 'thx', 'cool', 'nice', 'awesome', 'great'), act: () => ({ kind: 'say', say: 'Anytime, human.' }) },
  { words: has('tour', 'show me around', 'guide me', 'walk me through'), act: () => ({ kind: 'tour', say: 'Buckle up. Thirty second tour, starting now.' }) },
  { words: has('help', 'what can you', 'commands', 'options', 'what do you do', 'how do i use you'), act: () => ({ kind: 'say', say: 'I can fly you around ("next project", "go back"), answer questions about any project ("how accurate is it?", "what\'s the catch?"), open the code on GitHub, fetch the résumé, open the terminal, or take you to contact.' }) },
  { words: has('who are you', 'your name', 'what are you', 'nova', 'are you (an? )?(ai|bot|robot|real)'), act: () => ({ kind: 'say', say: "I'm NOVA, the tour drone. I only repeat what is on this site, so I never make things up about Janit." }) },

  // there are no live demos: say so, and point at what there is instead
  {
    words: has('try', 'run it', 'demo~', 'upload~', 'sample~', 'test it'),
    act: (t, _p, ctx) => {
      const slug = projectIn(t) ?? ctx.page
      if (!slug) return { kind: 'say', say: 'There are no live demos on this site. Each project page explains how it works and what it scored, and the code is on GitHub.' }
      const p = project(slug)
      const extra = p.results ? ' Its project site, linked at the top of the page, also shows the real output on four test meetings.' : ''
      return { kind: 'say', say: `${p.codename} has no live demo here. Its page covers how it works and what it scored, and the code is on GitHub.${extra}`, topic: slug }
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
  { words: has('go back', 'back', 'previous page', 'return'), act: () => ({ kind: 'back', say: 'Reversing thrusters.' }) },
  { words: has('scroll down', 'down', 'keep going', 'lower', 'further'), act: () => ({ kind: 'scroll', dir: 'down', say: 'Descending.' }) },
  { words: has('scroll up', 'up', 'higher'), act: () => ({ kind: 'scroll', dir: 'up', say: 'Climbing.' }) },

  // the code: a project's own repository on its page, his GitHub everywhere else
  {
    words: has('github', 'git hub', 'code', 'repo~', 'source'),
    act: (t, p, ctx) => {
      const slug = projectIn(t) ?? ctx.page
      if (slug) return { kind: 'link', url: project(slug).repo, say: `Opening the ${project(slug).codename} repository in a new tab.`, topic: slug }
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
      return { kind: 'say', say: `${p.codename} is built with ${p.stack.join(', ')}.`, topic: slug }
    },
  },
  {
    words: has('more', 'else', 'go on', 'continue', 'and then', 'elaborate'),
    act: (_t, _p, ctx) => {
      if (!ctx.topic) return undefined
      const quoted = ctx.quoted ?? []
      const s = bestNote(ctx.topic, '', quoted)
      if (!s) return { kind: 'say', say: `That is everything I know about ${project(ctx.topic).codename}. Ask about another mission?`, topic: ctx.topic, quoted }
      return { kind: 'say', say: `${s.heading}: ${quoteOf(s)}`, topic: ctx.topic, quoted: [...quoted, s.heading] }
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
      return { kind: 'say', say: `${project(slug).codename} · ${s.heading}: ${quoteOf(s)}`, topic: slug, quoted: [s.heading] }
    },
  },

  // naming a project opens it
  ...PROJECTS.map<Rule>((p) => ({ words: PROJECT_WORDS[p.slug], act: () => openProject(p.slug) })),

  // the rest of the site
  { words: has('r[eé]sum~', 'cv', 'dossier'), act: () => ({ kind: 'resume', say: 'Beaming the one page résumé down to you now.' }) },
  { words: has('terminal', 'console', 'shell', 'hack~', 'command line'), act: () => ({ kind: 'terminal', say: 'Terminal open. Type help. It is a sandbox, so you cannot break anything.' }) },
  {
    words: has('linkedin', 'linked in'),
    act: (_t, p) => {
      const url = profileLink(p, 'linkedin')
      return url ? { kind: 'link', url, say: 'Opening his LinkedIn in a new tab.' } : undefined
    },
  },
  { words: has('copy', 'clipboard'), act: () => ({ kind: 'copy-email', say: 'Email address copied to your clipboard.' }) },
  { words: has('write', 'send (him )?(a )?message', 'email him', 'mail him', 'message him', 'get in touch'), act: () => ({ kind: 'write', say: 'The form is ready and the cursor is in it. Type away.' }) },
  { words: has('project~', 'mission~', 'work', 'built', 'portfolio', 'report~'), act: () => ({ kind: 'goto', section: 'missions', say: missionsLine() }) },
  { words: has('skill~', 'stack', 'tech~', 'language~', 'loadout', 'tool~', 'know'), act: (_t, p) => ({ kind: 'goto', section: 'loadout', say: skillsLine(p) }) },
  { words: has('experience~', 'intern~', 'job~', 'worked', 'compan~'), act: (_t, p) => ({ kind: 'goto', section: 'experience', say: experienceLine(p) }) },
  { words: has('stud~', 'college', 'university', 'education', 'cgpa', 'gpa', 'degree', 'vit', 'grade~'), act: (_t, p) => ({ kind: 'goto', section: 'operator', say: educationLine(p) }) },
  { words: has('contact~', 'hire', 'hiring', 'email~', 'mail', 'reach', 'message', 'talk to him', 'available', 'open to'), act: () => ({ kind: 'goto', section: 'contact', say: 'Contact is right here. The form opens your own mail app with your message written in.' }) },
  { words: has('who', 'about', 'janit', 'operator', 'him'), act: (_t, p) => ({ kind: 'goto', section: 'operator', say: aboutLine(p) }) },
  { words: has('home', 'top', 'beginning', 'start'), act: () => ({ kind: 'goto', section: 'top', say: 'Back to the launch pad.' }) },
  { words: has('hi', 'hello', 'hey', 'yo', 'sup', 'greetings'), act: () => ({ kind: 'say', say: 'Greetings, human. Ask me where anything is, or say "tour".' }) },
]

function openProject(slug: string): Draft {
  return { kind: 'project', slug, say: `Opening ${project(slug).codename}…`, topic: slug }
}

function skillsLine(p: Profile | null) {
  if (!p) return 'The loadout lists everything he works with.'
  const pick = (group: string, n: number) => p.skills.find((g) => g.group === group)?.items.slice(0, n).join(', ')
  return `Main weapons: ${pick('Languages', 2)}. For ML, ${pick('ML & AI', 3)}. And ${pick('Backend & Web', 2)} to ship it.`
}

function experienceLine(p: Profile | null) {
  const e = p?.experience[0]
  return e ? `${e.title} at ${e.company}, ${e.period}. The headline: ${e.points[0]}` : 'Experience is listed here.'
}

function educationLine(p: Profile | null) {
  const e = p?.education[0]
  return e ? `${e.degree} at ${e.school}, ${e.period}. ${e.detail.split('·')[0].trim()}.` : 'Education is in the operator file.'
}

function aboutLine(p: Profile | null) {
  return p ? `${p.name}, ${p.role}. ${p.tagline}` : 'Janit builds machine learning projects end to end.'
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
  if (!said) return finish({ kind: 'say', say: 'I heard static. Try again?' })
  for (const rule of RULES) {
    if (!rule.words.test(said)) continue
    const reply = rule.act(said, profile, ctx)
    if (reply) return finish(reply)
  }
  const near = projectIn(said)
  if (near) return finish(openProject(near))
  return finish({ kind: 'say', say: "My map doesn't cover that one. Try one of these, or ask about a project by name." })
}
