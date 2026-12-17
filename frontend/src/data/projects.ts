// The projects on the site. Each one has a public repository on GitHub, and
// its page is a write-up (see projects/writeups.ts) rather than a live demo.

export type Project = {
  slug: string
  codename: string
  title: string
  tagline: string
  stack: string[]
  /** How heavy the model is to run, shown on the card. */
  threat: 'LOW' | 'MED' | 'HIGH'
  /** The public repository, linked from the card and the project page. */
  repo: string
  /** A page that replays the project's real saved results, if it has one. */
  results?: string
}

export const PROJECTS: Project[] = [
  {
    slug: 'meeting-assistant',
    codename: 'ECHO',
    title: 'AI Meeting Assistant',
    tagline:
      'Turns a meeting recording into minutes you can check. It works out who said what and lists the decisions and action items with the moment each one was said, all on open models.',
    stack: ['faster-whisper', 'pyannote 3.1', 'Qwen2.5-3B', 'LangChain', 'FAISS', 'FastAPI'],
    threat: 'HIGH',
    repo: 'https://github.com/JNT-h04/ai-meeting-assistant',
    results: 'https://jnt-h04.github.io/ai-meeting-assistant/',
  },
  {
    slug: 'fraud-detection',
    codename: 'SENTINEL',
    title: 'Credit Card Fraud Detection',
    tagline:
      'Boosted tree models that flag card fraud, tested on a later time period the way a fraud team would test them. A second study on 590,540 transactions shows what knowing the card adds.',
    stack: ['XGBoost', 'LightGBM', 'scikit-learn', 'pandas'],
    threat: 'LOW',
    repo: 'https://github.com/JNT-h04/fraud-detection-xgboost-lightgbm',
  },
  {
    slug: 'pharma-forecasting',
    codename: 'FORESIGHT',
    title: 'Pharma Sales Forecasting',
    tagline:
      'Weekly sales forecasts for eight drug categories of a pharmacy, comparing simple baselines with ETS, Prophet and XGBoost in a strict walk forward test.',
    stack: ['XGBoost', 'Prophet', 'statsmodels', 'pandas'],
    threat: 'LOW',
    repo: 'https://github.com/JNT-h04/pharma-sales-forecasting',
  },
  {
    slug: 'crack-severity',
    codename: 'FRACTURE',
    title: 'Crack Severity Detection',
    tagline:
      'Reads a photo of a concrete crack and estimates how severe it is, with a rough guide to its age and likely cause.',
    stack: ['TensorFlow', 'ResNet50', 'OpenCV', 'Streamlit'],
    threat: 'MED',
    repo: 'https://github.com/JNT-h04/structural-crack-detection',
  },
  {
    slug: 'book-summarizer',
    codename: 'LEXICON',
    title: 'Book Summarizer',
    tagline:
      'Upload a PDF book and get a summary, the key insights and a set of revision flashcards for every chapter, written by Gemini.',
    stack: ['Gemini', 'PyMuPDF', 'Streamlit', 'Google Colab'],
    threat: 'LOW',
    repo: 'https://github.com/JNT-h04/BookSummary',
  },
]

export const findProject = (slug: string) => PROJECTS.find((p) => p.slug === slug)

/** The projects either side of this one, wrapping round, for "next project" links. */
export function neighbours(slug: string) {
  const i = PROJECTS.findIndex((p) => p.slug === slug)
  const n = PROJECTS.length
  return { prev: PROJECTS[(i - 1 + n) % n], next: PROJECTS[(i + 1) % n] }
}
