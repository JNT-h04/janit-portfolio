/**
 * The honest notes shown under each demo: what the model really is, how it was
 * measured, and where it falls down.
 *
 * They live here, outside both skins, for the same reason the demo logic does:
 * a recruiter and a casual visitor must read exactly the same caveats. If this
 * text lived inside one skin's component, the two could quietly disagree, and
 * the caveats are the part that must never be quietly dropped.
 */
export type NoteTable = {
  caption: string
  head: string[]
  rows: string[][]
  /** Index of the row to highlight as the shipped result. */
  shipped?: number
}

export type Note = {
  label: string
  body: string
  /** true for limitations a reader must not miss; skins render these in a warning colour. */
  warn?: boolean
  table?: NoteTable
}

export const FRACTURE_NOTES: Note[] = [
  {
    label: 'Model',
    body: 'ResNet50 pretrained on ImageNet, with its last 30 layers fine-tuned on 30,015 concrete photos. Validation accuracy 96.9%. On 100 random test photos it got 92 right; Minor is the weakest class because it had about 10x fewer training images.',
  },
  {
    label: 'Severity labels',
    body: 'These were not written by engineers. They come from clustering image features into three tiers, so the boundary between Minor and Moderate is approximate.',
  },
  {
    label: 'Intensity, age and cause',
    body: 'These come from classic computer vision rules (Canny edges, edge density and Hough line angles), not from anything the model learned. Treat them as a rough guide.',
  },
  {
    label: 'Not structural advice',
    body: 'Trained on bare concrete; painted walls, asphalt or odd lighting can fool it. For a real crack, ask a civil engineer.',
    warn: true,
  },
]

export const CORTEX_NOTES: Note[] = [
  {
    label: 'Grad-CAM',
    body: 'Takes the last convolutional block of the network, checks how much each of its feature maps would change the winning score, and adds the maps up with those weights. The result is a coarse map of the pixels that mattered, which is why the heat looks blocky rather than pixel-sharp.',
  },
  {
    label: 'The leakage story',
    body: 'The first version of this project scored about 99%, but only because the dataset was split by image. An MRI volume gives many slices per patient, so nearly every patient appeared in both the training and the test set, and the network could recognise the person instead of the disease. Splitting by patient instead, so nobody appears twice, tells the real story.',
    table: {
      caption: 'Same data, two ways of splitting it',
      head: ['Split', 'Classes', 'Test accuracy'],
      rows: [
        ['By image (leaky)', '4', '~99%'],
        ['By patient', '4', '28.7%'],
        ['By patient', '3 (this demo)', '60.2%'],
      ],
      shipped: 2,
    },
  },
  {
    label: 'Why three classes',
    body: 'The dataset has only 2 patients with Moderate Dementia. Split by patient, that class ends up with zero training images, so the demo refuses to predict it rather than pretending.',
  },
  {
    label: 'This model',
    body: 'Two networks vote: a ResNet18 retrained for this site and the older ResNet50, both trained on the same patient-level split. Together they score 60.2% accuracy and macro F1 0.59 on 693 held-out slices (alone: 58.0% / 0.565 and 58.2% / 0.550). The blend weight was chosen on the validation split, never on the test set. The heatmap comes from the ResNet18, because an explanation has to belong to one network to mean anything.',
  },
  {
    label: 'One slice is a hard question',
    body: 'A radiologist reads a whole scan, not a single slice. Letting every slice of a patient vote lifts accuracy from 58.0% to 81.5% across 54 held-out patients (macro F1 0.59 to 0.66). Worth knowing: 40 of those 54 are healthy, so always answering "Non Demented" would already score 74%. The voting model beats that on the rarer classes, which is where it counts. Switch to patient-series mode above to run it that way.',
  },
  {
    label: 'Tried and rejected',
    body: 'A 15-recipe training sweep on a GPU (ResNet18/34, EfficientNet-B0, two image sizes, light vs strong augmentation, class- vs patient-balanced sampling, and schedules from 1 to 8 epochs) produced a model slightly better per slice and slightly worse per patient, which is a tie within the noise of a 54-patient test set. Flip-averaging at prediction time made things worse. The search lives in scripts/train_cortex.py; the limit here is the number of patients, not the training.',
  },
  {
    label: 'Dataset',
    body: 'A balanced OASIS-derived MRI set: 1,500 images per class, 345 patients in total.',
  },
  {
    label: 'Not a diagnosis',
    body: 'Real dementia assessment uses clinical history, cognitive testing and a radiologist. This is a student research demo.',
    warn: true,
  },
]

export const LEXICON_NOTES: Note[] = [
  {
    label: 'How it reads a book',
    body: 'The server reads the file (PyMuPDF for PDF, python-docx for DOCX, a zip reader for EPUB, plain text for the rest) and splits it into chapters by finding the headings, not by cutting every few pages.',
  },
  {
    label: 'How it summarises',
    body: 'One chapter at a time is sent to Gemini, and the answer is streamed back as it is written, so text appears immediately instead of after a long silence.',
  },
  {
    label: 'Limits',
    body: 'A very long chapter is truncated to roughly 60,000 characters to fit the model. A document with no detectable headings comes back as a single chapter.',
  },
  {
    label: 'Your upload is not stored',
    body: 'Books are held in memory only and forgotten an hour after upload. Nothing a visitor uploads is written to disk.',
  },
]

export const ECHO_NOTES: Note[] = [
  {
    label: 'How it works',
    body: 'faster-whisper writes down the words, with a start and end time on every single word. pyannote 3.1 works out who spoke when, from the voices alone. Each word then goes to whoever was talking at that moment, so a sentence that runs across two people is split between them. Finally a small open language model, Qwen2.5-3B running on the CPU, reads the transcript to find names, roles and the minutes.',
  },
  {
    label: 'Checked, not trusted',
    body: 'A 3-billion-parameter model will happily make things up, so it has to back every claim with a quote or a time from the transcript, and plain code checks that proof. A name is kept only if that person introduced themselves, answered a roll call, or was spoken to just before they talked. A decision or action item has to point at a real line that says it. Anything without proof is dropped, and the voice stays "Person_1" instead of getting a guessed name.',
  },
  {
    label: 'Results on unseen meetings',
    body: 'Scored against the human annotations of the AMI Meeting Corpus, on 4 meetings (1.7 hours) that I never looked at while building it. The code was frozen before that run. Gemini got the same audio and was asked for the same minutes, as a cloud reference.',
    table: {
      caption: '4 held-out AMI meetings, 16 people',
      head: ['Measure', 'Gemini (cloud)', 'ECHO'],
      rows: [
        ['Words credited to the right speaker', '81.6%', '99.0%'],
        ['Who-spoke-when error (lower is better)', '42.0%', '21.6%'],
        ['Wrong names given', '1', '0'],
        ['Transcript word errors (lower is better)', '25.8%', '29.1%'],
        ['People correctly named', '50.0%', '12.5%'],
        ['Summary overlap with the human one (ROUGE-1)', '32.9', '20.6'],
      ],
    },
  },
  {
    label: 'Where Gemini still wins',
    body: 'Gemini makes fewer transcription mistakes and writes better summaries and action items, which is what you would expect from a huge cloud model against a 3B model on a laptop CPU. It also names far more people, but it got one wrong on the test meetings and four on the meetings I built with, including a name nobody ever said. ECHO would rather leave someone unnamed.',
  },
  {
    label: 'Speed and hosting',
    body: 'On 2 CPU cores it runs at about the speed of the recording: five minutes of meeting takes about five minutes, and three quarters of that is working out who spoke when. It needs about 4 GB of memory, so it can’t run on this site’s free server. The results page linked above replays its real saved output on the four test meetings, with the audio.',
  },
  {
    label: 'Your recording is not stored',
    body: 'The recording is decoded in memory, processed and dropped. It is never written to disk and never sent to a cloud AI service: every model runs on the server itself.',
  },
  {
    label: 'Limits',
    body: 'Four test meetings is a small sample. AMI meetings are acted, in English, about designing a TV remote, and real meetings are messier. A word Whisper mishears stays misheard ("Craig" written as "Greg" stays Greg). On this site only the first 5 minutes of a recording are processed. The Qwen2.5-3B licence is for research and non-commercial use.',
    warn: true,
  },
]

export const SENTINEL_NOTES: Note[] = [
  {
    label: 'This model',
    body: 'XGBoost with a square-root class weight, chosen on a validation period and then run once on the test period: the latest 56,746 transactions, 74 of them fraud. It raises about 62 alerts, 56 of them real fraud, so it catches 56 of the 74 frauds with 90% precision and stops 66% of the fraud amount. Numbers are the mean of 5 seeds.',
    table: {
      caption: 'Held-out test period, mean of 5 seeds',
      head: ['Model', 'Precision', 'Recall', 'PR-AUC'],
      rows: [
        ['"Everything is legit"', '0', '0', '0.001'],
        ['Logistic regression', '0.94', '0.66', '0.757'],
        ['LightGBM', '0.88', '0.72', '0.791'],
        ['XGBoost (shipped)', '0.90', '0.75', '0.798'],
      ],
      shipped: 3,
    },
  },
  {
    label: 'Why not accuracy',
    body: 'Only 0.17% of the transactions are fraud, so answering "legit" every time scores 99.87% accuracy and catches nothing. Every model in the table rounds to 99.9% accuracy, which is why precision, recall and PR-AUC are the numbers that count.',
  },
  {
    label: 'The leakage story',
    body: 'The data is split by time: train on the earliest 60%, tune on the next 20%, test on the latest 20%. A random split would report PR-AUC 0.877 instead of 0.798, because it mixes transactions from the same fraud bursts into training and test, and hides the drift a deployed model would face.',
  },
  {
    label: 'What did not work',
    body: 'Hand-built features (time of day, amount flags, activity in the last minute and hour) did not beat the raw ones; they landed within 0.01 PR-AUC. Weighting each fraud 500 times, the textbook fix for imbalance, was the worst option: the trees overfit the few training frauds. A softer weight or mild undersampling worked best.',
  },
  {
    label: 'The threshold is a business choice',
    body: 'The cut-off was picked on the validation period to maximise F1. Pushing recall from 75% to 80% drops precision from 0.90 to 0.40, so each extra fraud caught costs about 6 false alarms. A real team would pick it from how many alerts its analysts can check per day.',
  },
  {
    label: 'Limits',
    body: 'It is a public dataset of two days of European card transactions with the features hidden behind PCA, and it has no card or customer ID, so the strongest real fraud signals (per-card spending patterns) cannot be built. 74 test frauds is a small sample: the 95% interval on PR-AUC runs from 0.71 to 0.88.',
    warn: true,
  },
]

/** Every project's notes by slug, for the project pages and for NOVA's answers. */
export const NOTES_BY_SLUG: Record<string, Note[]> = {
  'crack-severity': FRACTURE_NOTES,
  'alzheimer-xai': CORTEX_NOTES,
  'book-summarizer': LEXICON_NOTES,
  'meeting-assistant': ECHO_NOTES,
  'fraud-detection': SENTINEL_NOTES,
}
