import { PROJECTS } from '../../data/projects'
import { NUMBER_WORDS } from './brain'

/** The guided tour of the home page: where NOVA flies, and what it says there. */
export type Step = { target: string; say: string }

export const TOUR: Step[] = [
  {
    target: '.cyber-title',
    say: "Hi, I'm NOVA, Janit's assistant. Janit is an AI/ML engineer in his final year at VIT Chennai. Let me show you around.",
  },
  {
    target: '#missions h2',
    say: `These are the ${NUMBER_WORDS[PROJECTS.length].toLowerCase()} projects he has built, from a meeting assistant to fraud detection. Open any one and I'll tell you how it works and how it did.`,
  },
  {
    target: '#missions a[href*="/projects/meeting-assistant"]',
    say: 'Start with ECHO. He built it to turn meeting recordings into minutes, and it beat Gemini at working out who said what, on meetings it had never seen.',
  },
  {
    target: '#operator h2',
    say: 'This part is about him: who he is, where he studies, and an ID card drawn entirely in ones and zeros.',
  },
  {
    target: '#loadout h2',
    say: 'These are the languages, machine learning frameworks and tools he works with.',
  },
  {
    target: '#contact h2',
    say: "If you'd like to get in touch, this form opens your own mail app with the message already written in.",
  },
  {
    target: 'nav button[title^="toggle terminal"]',
    say: "One more thing. Press the backtick key to open a terminal and type help. It's a sandbox, so you can't break anything.",
  },
]

export const TOUR_END = "That's the tour! Click me any time, press the mic and just ask, or type a question."

/** What NOVA says when a visitor lands on a mission page. */
export const PROJECT_INTROS: Record<string, string> = {
  'meeting-assistant':
    'This is ECHO, his meeting assistant. It turns a recording into minutes and backs every name and decision with the moment it was said. Ask me how accurate it is, or what he changed from the first version.',
  'fraud-detection':
    'This is SENTINEL. He built it to catch fraud in 284,807 card transactions. Ask me how he tested it, or why 99.9% accuracy means nothing here.',
  'pharma-forecasting':
    'This is FORESIGHT, where he tested whether advanced forecasting models really beat simple rules. Ask me which model won, or where a plain average did better.',
  'crack-severity':
    'This is FRACTURE. He trained a ResNet50 to grade concrete cracks from a photo. Ask me where its severity labels came from.',
  'book-summarizer':
    'This is LEXICON. Give it a PDF book and it writes chapter summaries and flashcards with Gemini. Ask me how it works.',
}

/** NOVA's line for a mission page. */
export const introFor = (slug: string): string | undefined => PROJECT_INTROS[slug]
