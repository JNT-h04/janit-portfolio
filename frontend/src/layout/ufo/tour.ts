import { PROJECTS } from '../../data/projects'
import { NUMBER_WORDS } from './brain'

/** The guided tour of the home page: where NOVA flies, and what it says there. */
export type Step = { target: string; say: string }

export const TOUR: Step[] = [
  {
    target: '.cyber-title',
    say: "Greetings, human. I'm NOVA. This base belongs to Janit, an AI/ML engineer and final year student at VIT Chennai.",
  },
  {
    target: '#missions h2',
    say: `${NUMBER_WORDS[PROJECTS.length]} missions, from meeting minutes to fraud detection. Open one to see how it works and what it scored. The code is on GitHub.`,
  },
  {
    target: '#missions a[href*="/projects/meeting-assistant"]',
    say: 'Start with ECHO. It turns meeting recordings into minutes and beat Gemini at working out who said what, on meetings it had never seen.',
  },
  {
    target: '#operator h2',
    say: 'The operator file: who he is, where he studies, and an ID card drawn entirely in ones and zeros.',
  },
  {
    target: '#loadout h2',
    say: 'His loadout: the languages, ML frameworks and tools he uses to go from dataset to finished system.',
  },
  {
    target: '#contact h2',
    say: 'When you want to talk, this form opens your own mail app with the message written in.',
  },
  {
    target: 'nav button[title^="toggle terminal"]',
    say: 'Secret level: press the backtick key to open a sandboxed terminal. Type help. You cannot break anything.',
  },
]

export const TOUR_END = 'Tour complete. Click me any time, press the mic and just ask, or type a question.'

/** What NOVA says when a visitor lands on a mission page. */
export const PROJECT_INTROS: Record<string, string> = {
  'meeting-assistant':
    'ECHO. Minutes where every name and decision comes with proof from the recording. Ask me how accurate it is, or what he changed from the first version.',
  'fraud-detection':
    'SENTINEL. Fraud detection on 284,807 card transactions. Read how it was tested, and why 99.9% accuracy means nothing here.',
  'pharma-forecasting':
    'FORESIGHT. Do advanced forecasting models really beat simple rules? Ask me which model won, and where a plain average did better.',
  'crack-severity':
    'FRACTURE. A ResNet50 that grades concrete cracks from a photo. Ask me where its severity labels came from.',
  'book-summarizer':
    'LEXICON. A PDF book in, chapter summaries and flashcards out, written by Gemini. Ask me how it works.',
}

/** NOVA's line for a mission page. */
export const introFor = (slug: string): string | undefined => PROJECT_INTROS[slug]
