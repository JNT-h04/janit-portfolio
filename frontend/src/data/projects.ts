// Static facts about each project. The *working demo* for each lives on the
// backend; this file only drives cards and page headers, so it stays in the
// frontend where it loads instantly.

import { HAS_API } from '../config'

export type Project = {
  slug: string
  codename: string
  title: string
  tagline: string
  stack: string[]
  threat: 'LOW' | 'MED' | 'HIGH' // how heavy the model is; shown on the card
  online: boolean // false while a demo is switched off at the backend
  focus: Focus[] // what kind of work it shows; a tailored link (?focus=) sorts by it
  /** No live demo by design: the page is the write-up and the code is on GitHub. */
  writeup?: true
  /** The public repository, linked from the project page. */
  repo?: string
  /** A page that replays real saved results, for when the live demo can't run. */
  results?: string
}

/** The areas a tailored link can ask to see first: ?for=acme&focus=nlp */
export const FOCI = ['nlp', 'cv', 'audio', 'health', 'genai', 'tabular'] as const
export type Focus = (typeof FOCI)[number]

/**
 * What a card or page header may honestly say about a demo right now.
 *  - 'live'       the backend is there and this demo is switched on
 *  - 'offline'    the demo exists but is switched off at the moment
 *  - 'local-only' this build has no backend at all (the GitHub Pages copy)
 *  - 'writeup'    there is no demo to run, by design; the page is the write-up
 */
export type DemoState = 'live' | 'offline' | 'local-only' | 'writeup'

export function demoState(project: Project): DemoState {
  if (project.writeup) return 'writeup'
  if (!HAS_API) return 'local-only'
  return project.online ? 'live' : 'offline'
}

export const PROJECTS: Project[] = [
  {
    slug: 'book-summarizer',
    codename: 'LEXICON',
    title: 'Book Summarizer',
    tagline: 'Drop in a book (PDF, DOCX, EPUB or TXT) and get a summary of every chapter, the key ideas and flashcards to revise with.',
    stack: ['Gemini', 'PyMuPDF', 'FastAPI', 'Streaming'],
    threat: 'LOW',
    online: false,
    focus: ['nlp', 'genai'],
  },
  {
    slug: 'crack-severity',
    codename: 'FRACTURE',
    title: 'Crack Severity Detection',
    tagline: 'Take a photo of a crack in concrete and find out how serious it is, what probably caused it and what to do next.',
    // Trained in TensorFlow, served as ONNX (same weights, verified identical labels).
    stack: ['TensorFlow', 'ONNX Runtime', 'ResNet50', 'OpenCV'],
    threat: 'MED',
    online: false,
    focus: ['cv'],
  },
  {
    slug: 'alzheimer-xai',
    codename: 'CORTEX',
    title: 'XAI Alzheimer Detection',
    tagline: 'Upload a brain MRI slice to see the predicted dementia stage, with a heatmap showing what the model looked at.',
    stack: ['PyTorch', 'ResNet18', 'Grad-CAM'],
    threat: 'MED',
    // Its weights live outside the repo and it is the heaviest model to host
    // (CORTEX_ENABLED in the backend settings), so it stays off even when the
    // others are switched back on.
    online: false,
    focus: ['cv', 'health'],
  },
  {
    slug: 'meeting-assistant',
    codename: 'ECHO',
    title: 'AI Meeting Assistant',
    tagline: 'Upload a meeting recording and get minutes you can check: who said what, the decisions and action items with the moment each was said, and answers to your questions. It runs on open models, with no cloud AI.',
    stack: ['faster-whisper', 'pyannote 3.1', 'Qwen2.5-3B', 'LangChain', 'FAISS', 'FastAPI'],
    threat: 'HIGH',
    // Needs about 6 GB of RAM for its models, far more than this site's free host has.
    online: false,
    repo: 'https://github.com/JNT-h04/ai-meeting-assistant',
    results: 'https://jnt-h04.github.io/ai-meeting-assistant/',
    focus: ['audio', 'nlp', 'genai'],
  },
  {
    slug: 'fraud-detection',
    codename: 'SENTINEL',
    title: 'Credit-Card Fraud Detection',
    tagline: 'Boosted-tree models that flag fraud in 284,807 card transactions, tested the way a fraud team would: on a later time period, judged on precision and recall.',
    stack: ['XGBoost', 'LightGBM', 'scikit-learn', 'pandas'],
    threat: 'LOW',
    // A model for a bank's transaction stream has nothing a visitor could
    // upload, so this one is a write-up with its numbers, not a demo.
    online: false,
    writeup: true,
    repo: 'https://github.com/JNT-h04/fraud-detection-xgboost-lightgbm',
    focus: ['tabular'],
  },
]

/** Whether any demo is switched on. All of them are off for now (4 Nov 2026):
 *  set `online` back to true above to bring one back. */
export const ANY_DEMO_ONLINE = PROJECTS.some((p) => p.online)

export const findProject = (slug: string) => PROJECTS.find((p) => p.slug === slug)

/** The projects either side of this one, wrapping round, for "next project" links. */
export function neighbours(slug: string) {
  const i = PROJECTS.findIndex((p) => p.slug === slug)
  const n = PROJECTS.length
  return { prev: PROJECTS[(i - 1 + n) % n], next: PROJECTS[(i + 1) % n] }
}
