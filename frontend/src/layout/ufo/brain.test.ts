import { beforeEach, describe, expect, it } from 'vitest'
import { PROFILE } from '../../data/profile'
import { PROJECTS } from '../../data/projects'
import { WRITEUPS } from '../../projects/writeups'
import { aboutHim, answerFrom, bestNote, brief, chipsFor, projectIn, quoteOf, resetVariety, understand, type Context } from './brain'

// every test starts from the first phrasing of each answer
beforeEach(resetVariety)

const ask = (text: string, ctx: Context = {}) => understand(text, PROFILE, ctx)

// [what the visitor says, where they are, what NOVA should do]
type Case = [string, Context, string]
const home: Context = {}
const onFracture: Context = { page: 'crack-severity' }
const onLexicon: Context = { page: 'book-summarizer' }
const onEcho: Context = { page: 'meeting-assistant' }
const onSentinel: Context = { page: 'fraud-detection' }
const onForesight: Context = { page: 'pharma-forecasting' }

const CASES: Case[] = [
  // opening projects, however it is said or misheard
  ['open the fracture', home, 'project:crack-severity'],
  ['open fracture', home, 'project:crack-severity'],
  ['fracture', home, 'project:crack-severity'],
  ['open fractures', home, 'project:crack-severity'],
  ['open fraction', home, 'project:crack-severity'],
  ['open fracsure', home, 'project:crack-severity'],
  ['take me to the crack detection', home, 'project:crack-severity'],
  ['open lexicon', home, 'project:book-summarizer'],
  ['open lexicun', home, 'project:book-summarizer'],
  ['the book one', home, 'project:book-summarizer'],
  ['open echo', home, 'project:meeting-assistant'],
  ['the meeting recording thing', home, 'project:meeting-assistant'],
  ['open sentinel', home, 'project:fraud-detection'],
  ['the fraud detection one', home, 'project:fraud-detection'],
  ['open sentinal', home, 'project:fraud-detection'],
  ['open foresight', home, 'project:pharma-forecasting'],
  ['open forsight', home, 'project:pharma-forecasting'],
  ['the pharma sales one', home, 'project:pharma-forecasting'],
  // near-misses that must NOT open a project
  ['open each one', home, 'say'],
  ['what is the context', home, 'say'],
  // no live demos: asking for one gets a plain answer, never a run
  ['try it', onFracture, 'say'],
  ['try a sample', home, 'say'],
  ['run it', onEcho, 'say'],
  // navigation
  ['next project', onEcho, 'project:fraud-detection'],
  ['next project', home, 'project:meeting-assistant'],
  ['previous project', onEcho, 'project:book-summarizer'],
  ['next project', onLexicon, 'project:meeting-assistant'],
  ['next project', onSentinel, 'project:pharma-forecasting'],
  ['go back', onFracture, 'back'],
  ['scroll down', home, 'scroll:down'],
  ['scroll up', home, 'scroll:up'],
  ['show me the projects', home, 'goto:missions'],
  ['what skills does he have', home, 'goto:loadout'],
  ['tell me about his internship', home, 'goto:experience'],
  ['where does he study', home, 'goto:operator'],
  ['what is his cgpa', home, 'goto:operator'],
  ['how do I hire him', home, 'goto:contact'],
  ['how do I contact him', onEcho, 'goto:contact'],
  ['is he available', home, 'goto:contact'],
  ['who is janit', home, 'goto:operator'],
  ['take me home', onFracture, 'goto:top'],
  // actions
  ['download his resume', home, 'resume'],
  ['can I get the CV', home, 'resume'],
  ['open the terminal', home, 'terminal'],
  ['show me his github', home, 'link:https://github.com/JNT-h04'],
  ['show me the code', onEcho, 'link:https://github.com/JNT-h04/ai-meeting-assistant'],
  ['open linkedin', home, 'link:https://linkedin.com/in/janit2006'],
  ['copy his email', home, 'copy-email'],
  ['I want to write to him', home, 'write'],
  ['email him', home, 'write'],
  ['take the tour', home, 'tour'],
  ['show me around', home, 'tour'],
  // controls
  ['mute', home, 'voice:off'],
  ['voice on', home, 'voice:on'],
  ['read it out loud', home, 'voice:on'],
  ['stop', home, 'stop'],
  ['bye', home, 'hide'],
  // small talk
  ['hi', home, 'say'],
  ['who are you', home, 'say'],
  ['are you an ai', home, 'say'],
  ['thanks', home, 'say'],
  ['what can you do', home, 'say'],
  ['history of rome', home, 'say'],
  ['', home, 'say'],
  // nothing left of the version picker
  ['is there a recruiter version', home, 'say'],
]

const describeReply = (r: ReturnType<typeof ask>) => {
  switch (r.kind) {
    case 'project':
      return `project:${r.slug}`
    case 'goto':
      return `goto:${r.section}`
    case 'scroll':
      return `scroll:${r.dir}`
    case 'link':
      return `link:${r.url}`
    case 'voice':
      return `voice:${r.on ? 'on' : 'off'}`
    default:
      return r.kind
  }
}

describe('NOVA understands what visitors say', () => {
  it.each(CASES)('%j (on %j) -> %s', (text, ctx, expected) => {
    expect(describeReply(ask(text, ctx))).toBe(expected)
  })
})

describe('no demo is ever offered as runnable', () => {
  it('"try it" on a project says there is no live demo', () => {
    expect(ask('try it', onFracture).say).toMatch(/no live demo/)
  })
  it('on ECHO it points at the project site instead', () => {
    expect(ask('try it', onEcho).say).toMatch(/project site/)
  })
  it('the version picker is never mentioned', () => {
    for (const page of [undefined, ...PROJECTS.map((p) => p.slug)]) {
      for (const q of ['help', 'is there a recruiter version', 'switch', 'start page']) {
        expect(ask(q, { page }).say).not.toMatch(/recruiter|professional|switch|both versions/i)
      }
    }
  })
})

describe('answers come from the write-ups, never invented', () => {
  it('"how accurate is it" on FRACTURE quotes the real validation number', () => {
    const r = ask('how accurate is it?', onFracture)
    expect(r.kind).toBe('say')
    expect(r.say).toContain('96.4%')
    expect(r.topic).toBe('crack-severity')
  })
  it('"where did the labels come from" on FRACTURE explains the clustering', () => {
    expect(ask('Where did the labels come from?', onFracture).say).toMatch(/cluster|PCA|myself/i)
  })
  it('"did he fix any bugs" on FRACTURE explains the class-weight fix in the third person', () => {
    const say = ask('did he fix any bugs?', onFracture).say ?? ''
    expect(say).toMatch(/class weights|weight/i)
    expect(say).not.toMatch(/\bI\b/)
  })
  it('"how accurate is it" on ECHO quotes the held out results', () => {
    expect(ask('how accurate is it?', onEcho).say).toMatch(/99\.0%/)
  })
  it('"what did he change" on ECHO tells the revision', () => {
    expect(ask('What did he change?', onEcho).say).toMatch(/He fixed something important in ECHO\. The first version/)
  })
  it('"what is the catch" on ECHO is honest about its limits', () => {
    expect(ask("what's the catch?", onEcho).say).toMatch(/some limits|Gemini/)
  })
  it('"is my API key safe" on LEXICON answers from its key section', () => {
    expect(ask('Is my API key safe?', onLexicon).say).toMatch(/never written to disk/)
  })
  it('"how accurate is it" on SENTINEL quotes the real test numbers', () => {
    const r = ask('how accurate is it?', onSentinel)
    expect(r.say).toContain('SENTINEL')
    expect(r.say).toMatch(/XGBoost|PR-AUC|90% precision/)
  })
  it('"why not accuracy" on SENTINEL explains the 99.87%', () => {
    expect(ask('why not accuracy?', onSentinel).say).toContain('99.87%')
  })
  it('"which model won" on FORESIGHT names XGBoost', () => {
    expect(ask('Which model won?', onForesight).say).toMatch(/XGBoost/)
  })
  it('"what did not work" on FORESIGHT is the honest section', () => {
    expect(ask('What did not work?', onForesight).say).toMatch(/moving average/i)
  })
  it('a named project wins over the page you are on', () => {
    expect(ask('how accurate is fracture', onEcho).say).toContain('FRACTURE')
  })
  it('"what is it built with" lists the real stack', () => {
    expect(ask('what is it built with?', onEcho).say).toContain('faster-whisper')
  })
  it('every quoted sentence exists in the write-up', () => {
    const r = ask("what's the catch?", onFracture)
    const quote = r.say.split(': ').slice(1).join(': ')
    const section = bestNote('crack-severity', "what's the catch")!
    expect(section.body.join(' ')).toContain(quote.slice(0, 40))
  })
})

describe('conversation memory', () => {
  it('"tell me more" moves to a section it has not quoted yet, then runs out politely', () => {
    let ctx: Context = { page: 'crack-severity' }
    const seen = new Set<string>()
    const first = ask('how accurate is it', ctx)
    ctx = { ...ctx, topic: first.topic, quoted: first.quoted }
    seen.add(first.say)
    let last = ''
    for (let i = 0; i < 12 && !/everything I know about FRACTURE/.test(last); i++) {
      const r = ask('tell me more', ctx)
      expect(seen.has(r.say), r.say).toBe(false) // never repeats itself
      seen.add(r.say)
      last = r.say
      ctx = { ...ctx, topic: r.topic, quoted: r.quoted }
    }
    expect(last).toMatch(/everything I know about FRACTURE/)
    expect(seen.size).toBe(WRITEUPS['crack-severity'].length + 1) // every section once, then the polite end
  })
  it('"tell me more" with no topic does not pretend', () => {
    expect(ask('tell me more').kind).toBe('say')
  })
})

describe('helpers', () => {
  const pages = [undefined, ...PROJECTS.map((p) => p.slug)]
  it('every project has a write-up and a repository', () => {
    for (const p of PROJECTS) {
      expect(WRITEUPS[p.slug]?.length, p.slug).toBeGreaterThanOrEqual(4)
      expect(p.repo).toMatch(/^https:\/\/github\.com\/JNT-h04\//)
    }
  })
  it('chips are offered for every page', () => {
    for (const page of pages) expect(chipsFor(page).length).toBeGreaterThanOrEqual(3)
  })
  it('every chip on every page is understood as something useful', () => {
    for (const page of pages) {
      for (const chip of chipsFor(page)) {
        const r = ask(chip, { page })
        expect(r.say, `${chip} on ${page}`).not.toMatch(/doesn't cover/)
      }
    }
  })
  it('brief keeps two sentences, even with decimals', () => {
    expect(brief('Accuracy is 96.9% here. Second one. Third one.')).toBe('Accuracy is 96.9% here. Second one.')
  })
  it('quoteOf reads the start of a section', () => {
    const s = WRITEUPS['fraud-detection'][0]
    expect(quoteOf(s)).toBe(brief(s.body.join(' ')))
  })
  it('projectIn ignores sentences with no project', () => {
    expect(projectIn('where does he study')).toBeUndefined()
  })
})

describe('NOVA talks about Janit, never as him', () => {
  it('turns his first person words into "he"', () => {
    expect(aboutHim('I made the severity labels myself.')).toBe('He made the severity labels himself.')
    expect(aboutHim('I like turning data into tools.')).toBe('He likes turning data into tools.')
    expect(aboutHim('The data that I never looked at.')).toBe('The data that he never looked at.')
  })
  it('no project answer says "I" or "my"', () => {
    for (const [slug, sections] of Object.entries(WRITEUPS))
      for (const s of sections) expect(answerFrom(slug, s), `${slug} / ${s.heading}`).not.toMatch(/\b(I|I'm|I've|my|My|myself|me)\b/)
  })
  it('the internship is told in the third person', () => {
    expect(ask('tell me about his internship', home).say).toMatch(/^He did an internship at Strategy Fox International as an AI & Software Engineering Intern/)
  })
})

describe('NOVA sounds like a person, not a fixed script', () => {
  it('asking the same thing twice gets a different wording', () => {
    const first = ask('hi').say
    const second = ask('hi').say
    expect(second).not.toBe(first)
  })
  it('a project answer offers what to hear next, and "yes" answers it', () => {
    const r = ask('how accurate is it?', onEcho)
    expect(r.offer).toBeTruthy()
    expect(r.chips[0]).toBe('Yes, tell me')
    const next = ask('yes', { ...onEcho, topic: r.topic, quoted: r.quoted, offer: r.offer })
    expect(next.quoted).toContain(r.offer)
    expect(next.say).not.toBe(r.say)
  })
  it('"no" to an offer is polite and offers nothing more', () => {
    const r = ask('how accurate is it?', onEcho)
    const no = ask('no thanks', { ...onEcho, topic: r.topic, quoted: r.quoted, offer: r.offer })
    expect(no.kind).toBe('say')
    expect(no.offer).toBeUndefined()
  })
  it('"yes" with nothing offered is not mistaken for an answer', () => {
    expect(ask('yes', onEcho).say).not.toMatch(/99\.0%/)
  })
  it('"explain it" gives the whole project in a few sentences', () => {
    const r = ask('explain it', onEcho)
    expect(r.say).toMatch(/ECHO, his AI meeting assistant project|ECHO is his AI meeting assistant project/)
    expect(r.say).toMatch(/99\.0%/)
  })
  it('"tell me about sentinel" from the home page explains it without leaving', () => {
    const r = ask('tell me about sentinel', home)
    expect(r.kind).toBe('say')
    expect(r.say).toMatch(/SENTINEL/)
    expect(r.say).toMatch(/90% precision/)
  })
  it('"tell me about his internship" still talks about the internship', () => {
    expect(ask('tell me about his internship', home).say).toMatch(/Strategy Fox/)
  })
  it('"why should I hire him" answers from his highlights, in the third person', () => {
    const say = ask('why should I hire him?', home).say
    expect(say).toMatch(/ECHO/)
    expect(say).not.toMatch(/\b(I've|I'm|my)\b/)
  })
  it('"what is his best project" recommends ECHO and offers more', () => {
    const r = ask("what's his best project?", home)
    expect(r.say).toMatch(/ECHO/)
    expect(r.offer).toBeTruthy()
  })
  it('new ways of asking land on the right section', () => {
    expect(ask('what are the drawbacks?', onSentinel).say).toMatch(/two days|74 test frauds/)
    expect(ask('how fast is it?', onEcho).say).toMatch(/CPU cores|speed of the recording/)
  })
  it('a question about another project says which project it means', () => {
    expect(ask('how accurate is fracture', onEcho).say).toMatch(/FRACTURE/)
  })
})
