/**
 * The write-up for each project: what it solves, how it works, what it scored
 * and where it falls short. Every number here comes from the project's own
 * repository (its README, notebook or results files), never from memory.
 *
 * A "What I changed and why" section only appears where a revision fixed
 * something that was genuinely hard to spot.
 */
export type Table = {
  caption: string
  head: string[]
  rows: string[][]
  /** Index of the row to highlight as the chosen result. */
  shipped?: number
}

export type Section = {
  heading: string
  /** One string per paragraph. */
  body: string[]
  /** What NOVA says for this section when its opening sentences are not the answer. */
  say?: string
  table?: Table
  /** A limitation the reader should not miss, shown in the warning colour. */
  warn?: true
}

const ECHO: Section[] = [
  {
    heading: 'The problem',
    body: [
      'Meeting notes are only useful if you can trust them. Most AI note takers hand back a confident summary with no way to check who actually said what, or whether a decision was really made. I wanted minutes where every name, decision and action item points back to the moment in the recording that supports it.',
    ],
  },
  {
    heading: 'How it works',
    body: [
      'faster-whisper writes down every word with its start and end time. pyannote 3.1 works out who spoke when from the voices alone. Each word is then given to whoever was speaking at that moment, so a line that passes from one person to another is split between them.',
      'A small open language model, Qwen2.5-3B running on the CPU through llama.cpp, reads the transcript and proposes each speaker’s name and role along with the minutes. Questions about the meeting are answered by a LangChain retriever that combines keyword search with FAISS vector search, and every answer cites the time it came from.',
    ],
  },
  {
    heading: 'Checked by code, not trusted',
    body: [
      'A three billion parameter model will happily make things up, so it has to back every claim with a quote or a timestamp, and ordinary code checks that evidence before anything is shown. A name is kept only if that person introduced themselves, answered a roll call, or was spoken to just before they talked. A decision or action item must point at a real line of the transcript that says it. Anything without proof is dropped, and the speaker stays Person_1 rather than receiving a guessed name.',
    ],
  },
  {
    heading: 'Results on meetings it had never seen',
    say: 'He tested ECHO on four meetings it had never seen, about 1.7 hours of audio. It credited 99.0% of words to the right speaker, against 81.6% for Gemini, and it never gave anyone a wrong name.',
    body: [
      'I scored ECHO against the human annotations of the AMI Meeting Corpus on four meetings, about 1.7 hours of audio, that I never looked at while building it. The code was frozen before that run. Gemini received the same audio and was asked for the same minutes as a cloud reference.',
    ],
    table: {
      caption: '4 held out AMI meetings, 16 speakers',
      head: ['Measure', 'Gemini', 'ECHO'],
      rows: [
        ['Words credited to the right speaker', '81.6%', '99.0%'],
        ['Who spoke when error, lower is better', '42.0%', '21.6%'],
        ['Wrong names given', '1', '0'],
        ['Transcript word error, lower is better', '25.8%', '29.1%'],
        ['People correctly named', '50.0%', '12.5%'],
        ['Summary overlap with the human one, ROUGE-1', '32.9', '20.6'],
      ],
    },
  },
  {
    heading: 'Where Gemini is still better',
    body: [
      'Gemini makes fewer transcription errors and writes better summaries and action items, which is what you would expect from a very large cloud model compared with a 3B model on a laptop CPU. It also names far more people, but it named one person wrongly on the test meetings. ECHO would rather leave someone unnamed than guess.',
    ],
  },
  {
    heading: 'What I changed and why',
    body: [
      'The first version gave each transcribed segment to whichever speaker overlapped it most. Whisper’s segments often run across a change of speaker, so when one person finished another’s sentence, the whole line was credited to the first of them. The transcript still read naturally, which is what made the problem so easy to miss. It only shows up when the output is scored word by word against the AMI annotations.',
      'ECHO now assigns every word on its own and cuts the line wherever the speaker changes. On the same four held out meetings, words credited to the right speaker rose from 90.2% to 99.0%, while the speaker detection itself stayed the same at 21.6% error. The gain came from how words are matched to speakers, not from better speaker detection.',
    ],
  },
  {
    heading: 'Speed and hosting',
    body: [
      'On two CPU cores it runs at about the speed of the recording, so five minutes of audio takes about five minutes, and three quarters of that time goes on working out who spoke when. Peak memory is 3.8 GB. The results page linked above replays its real saved output on the four test meetings, with the audio, every speaker’s evidence and the human ground truth.',
    ],
  },
  {
    heading: 'Limits',
    warn: true,
    body: [
      'Four test meetings is a small sample, and AMI meetings are acted, in English, and all about designing a TV remote. Real meetings are messier. A word Whisper mishears stays misheard, so Craig heard as Greg stays Greg. The Qwen2.5-3B licence allows research and non commercial use only, so the model would need swapping for commercial work.',
    ],
  },
]

const SENTINEL: Section[] = [
  {
    heading: 'The problem',
    body: [
      'Card fraud is rare, costly and changes over time. A useful model has to catch as much of it as possible while raising few enough false alarms that a team of analysts can actually review them.',
    ],
  },
  {
    heading: 'How it was tested',
    body: [
      'The data is the public ULB credit card dataset of 284,807 transactions, of which only 0.17% are fraud. I split it by time. The model trains on the earliest 60%, is tuned on the next 20% and is tested once on the latest 20%, which is how it would meet new data in a real deployment.',
      'A random split would have reported a PR-AUC of 0.877 instead of 0.798. It mixes transactions from the same fraud bursts into training and test, and it hides the drift a deployed model would face, so the time split gives the realistic number.',
    ],
  },
  {
    heading: 'Results',
    say: 'He tested SENTINEL on the latest 56,746 transactions, which it never saw in training. The chosen XGBoost model caught 56 of the 74 frauds with 90% precision, a PR-AUC of 0.798, and stopped 66% of the fraud amount.',
    body: [
      'The chosen model is XGBoost with a square root class weight, picked on the validation period and then run once on the test period, which holds the latest 56,746 transactions and 74 frauds. It raises about 62 alerts, 56 of them real fraud, so it catches 56 of the 74 frauds with 90% precision and stops 66% of the fraud amount. All numbers are the mean of five seeds.',
    ],
    table: {
      caption: 'Held out test period, mean of 5 seeds',
      head: ['Model', 'Precision', 'Recall', 'PR-AUC'],
      rows: [
        ['Always predict legitimate', '0', '0', '0.001'],
        ['Logistic regression', '0.94', '0.66', '0.757'],
        ['LightGBM', '0.88', '0.72', '0.791'],
        ['XGBoost, chosen', '0.90', '0.75', '0.798'],
      ],
      shipped: 3,
    },
  },
  {
    heading: 'Why accuracy is the wrong measure',
    body: [
      'Answering legitimate every single time scores 99.87% accuracy and catches nothing. Every model in the table rounds to 99.9% accuracy, which is why precision, recall and PR-AUC are the numbers that matter here.',
    ],
  },
  {
    heading: 'What did not work',
    body: [
      'Hand built features such as time of day, amount flags and activity in the last minute and hour did not beat the raw features. They landed within 0.01 PR-AUC. Weighting each fraud 500 times, the textbook fix for imbalance, was the worst option because the trees overfit the few training frauds. A softer weight or mild undersampling worked best.',
    ],
  },
  {
    heading: 'The threshold is a business decision',
    body: [
      'The alert threshold was set on the validation period to maximise F1. Pushing recall from 75% to 80% drops precision from 0.90 to 0.40, so every extra fraud caught costs about six false alarms. A real team would choose the threshold based on how many alerts its analysts can review in a day.',
    ],
  },
  {
    heading: 'Part 2: does knowing the card help?',
    say: 'He repeated the study on IEEE-CIS, 590,540 online transactions where each card can be rebuilt. How the card usually spends added almost nothing, but its confirmed fraud history, seen only after a 30 day delay, lifted test PR-AUC from 0.506 to 0.633.',
    body: [
      'The ULB data has no card ID, so I repeated the study on the IEEE-CIS dataset of 590,540 real online transactions, 3.5% of them fraud. Cards are not named there either, but one can be rebuilt from the card number group, the billing region and the day the card was first used. Every card feature looks only at that card’s earlier transactions, and unit tests check that nothing leaks from the future.',
      'Features about how the card usually spends, such as how often it was used in the last hour, day and week, whether the amount is unusual for it and whether the email or device is new, added almost nothing, because Vesta’s own 368 engineered columns already describe card behaviour. What helped was the card’s confirmed fraud history, counting only transactions at least 30 days old because banks learn about fraud weeks late. On the latest six weeks, with 4,064 frauds, it caught 435 more frauds and raised 218 fewer false alarms.',
    ],
    table: {
      caption: 'IEEE-CIS held out test period, XGBoost, mean of 5 seeds',
      head: ['Features', 'Precision', 'Recall', 'PR-AUC'],
      rows: [
        ['Vesta’s 431 columns', '0.57', '0.45', '0.506'],
        ['Plus how the card spends', '0.56', '0.45', '0.509'],
        ['Plus the card’s fraud history', '0.66', '0.55', '0.633'],
      ],
      shipped: 2,
    },
  },
  {
    heading: 'Limits',
    warn: true,
    body: [
      'The ULB dataset covers two days of European card transactions with its features hidden behind PCA and no card ID. With only 74 test frauds the estimate is uncertain, and the 95% interval on PR-AUC runs from 0.71 to 0.88.',
      'In IEEE-CIS, once a card has a chargeback, Vesta also marks its later linked transactions as fraud. Part of the fraud history gain therefore comes from how the data was labelled, so a real system would likely see a smaller one.',
    ],
  },
]

const FORESIGHT: Section[] = [
  {
    heading: 'The problem',
    body: [
      'A pharmacy has to order stock about a month ahead. Order too little and patients leave without their medicine. Order too much and cash sits on the shelf until the stock expires. This project asks a simple question. Do advanced forecasting models actually beat simple rules on this data, and by how much?',
    ],
  },
  {
    heading: 'Data',
    body: [
      'The data is the Kaggle Pharma Sales dataset, which holds 302 weeks of sales from one pharmacy grouped into eight ATC drug categories. Before any modelling I checked it for duplicates, gaps and impossible values, and found none.',
      'The first and last weeks turned out to be partial, at roughly half and a third of normal sales. Left in, they look like a sudden collapse in demand and distort the latest value every model starts from, so both were dropped. The first one was easy to miss because the largest category happened to be near normal that week, so total sales hid the drop in the others. Looking at the median across categories instead of the total exposed it.',
    ],
  },
  {
    heading: 'How it was tested',
    body: [
      'The 300 clean weeks are split by time into 196 weeks for training, 52 for validation and 52 for a final test that was run once. Every model forecasts four weeks ahead, about one ordering cycle, and is refitted at each of 13 points through the year on all the data before that point. That is exactly how it would be used in practice.',
      'Six models were compared. These were last week, the same week last year, a moving average, ETS, Prophet and XGBoost on lag and calendar features. The main measure is MASE, which compares each model’s error with the series’ typical weekly change, so a score below 1 means the forecast is better than that natural movement.',
    ],
    table: {
      caption: 'Mean test MASE over the 8 categories, lower is better',
      head: ['Model', 'Test MASE', 'Categories won'],
      rows: [
        ['Last week', '1.197', '0'],
        ['Same week last year', '1.173', '0'],
        ['Moving average', '1.022', '2'],
        ['ETS', '1.014', '1'],
        ['Prophet', '0.953', '1'],
        ['XGBoost', '0.949', '4'],
      ],
      shipped: 5,
    },
  },
  {
    heading: 'What worked',
    body: [
      'Every model beat the two naive baselines on average. XGBoost had the lowest mean error and was best in four of the eight categories, with its clearest gains on the strongly seasonal ones such as antihistamines and paracetamol type painkillers. Prophet was close behind, and a gap of 0.004 is small enough that the two should be treated as tied.',
    ],
  },
  {
    heading: 'What did not',
    body: [
      'A plain moving average won two categories. Sleeping pills sell fewer than four units a week and are mostly random, so a long average is the best possible forecast and extra model parameters only fit noise. Asthma and COPD drugs were the hardest category, with every model above 1.4. A seasonal model led there on validation, but last year’s shape did not repeat in the test year.',
      'Choosing a model per category on the validation year did not transfer well either. It scored 0.972 on test, worse than simply using XGBoost everywhere. One validation year is a noisy basis for choosing between models whose scores are this close. The 80% prediction intervals were also too narrow, covering 75% to 77% of weeks on average.',
    ],
  },
  {
    heading: 'Limits',
    warn: true,
    body: [
      'This is one pharmacy in one country with fewer than six years of history, so small differences between models are not statistically meaningful. There are no prices, promotions, stock outs or weather in the data, and sales are not the same as demand, because an empty shelf records no sale.',
    ],
  },
]

const FRACTURE: Section[] = [
  {
    heading: 'The problem',
    body: [
      'Inspecting cracks in concrete is slow and needs a trained eye. This project gives a quick first opinion from a single photo, saying how severe the crack looks and giving a rough guide to how old it is and what might have caused it.',
    ],
  },
  {
    heading: 'How it works',
    body: [
      'A ResNet50 that starts from ImageNet weights is fine tuned end to end to sort a photo into four classes. These are no crack, minor, moderate and severe. It was trained for 12 epochs on 30,000 images from the Concrete Crack Images for Classification dataset, with class weights that make the rarer classes count for more.',
      'The intensity, age and cause estimates come from classic computer vision rather than from the network. Canny edges, crack width and length, edge density and Hough line angles feed a set of hand written rules. A Streamlit app ties both parts together.',
    ],
  },
  {
    heading: 'Where the severity labels came from',
    body: [
      'The dataset only says whether a crack is present, so I made the severity labels myself. Features from a ResNet50 were reduced with PCA and grouped into three clusters with MiniBatchKMeans, giving a silhouette score of about 0.30. Each cluster was then reviewed and named as minor, moderate or severe.',
    ],
  },
  {
    heading: 'Results',
    body: [
      'The model reaches 96.4% accuracy on a validation set of 6,000 images, and it finds 89% of the minor cracks and 95% of the severe ones. Most of its mistakes are between minor and moderate, the two classes whose boundary is the least sharp.',
    ],
    table: {
      caption: 'Validation set, 6,000 images',
      head: ['Class', 'Images', 'Precision', 'Recall'],
      rows: [
        ['No crack', '3,016', '1.00', '1.00'],
        ['Minor', '302', '0.75', '0.89'],
        ['Moderate', '1,997', '0.97', '0.93'],
        ['Severe', '685', '0.91', '0.95'],
      ],
    },
  },
  {
    heading: 'What I changed and why',
    body: [
      'The first version built its class weights in the order the operating system listed the folders, but Keras numbers the classes alphabetically. Every weight landed on the wrong class, and minor cracks, the rarest class, got the smallest weight instead of the largest.',
      'I fixed the order, added a check that recounts each class folder by name before training, and retrained. Minor recall rose from 0.73 to 0.89 and severe recall from 0.90 to 0.95. In exchange minor precision fell from 0.96 to 0.75 and accuracy from 96.9% to 96.4%, because the model now calls some moderate cracks minor. For an inspection aid, missing a crack is the worse mistake, so the fixed model is the better one.',
    ],
  },
  {
    heading: 'Limits',
    warn: true,
    body: [
      'The 96.4% is measured on a random validation split, not a separate test set, so it is an optimistic figure. Because the severity labels come from clusters of ResNet50 features, it measures how well the model reproduces those clusters rather than an engineer’s judgement, and the line between minor and moderate is approximate. The age and cause rules are a rough guide only. The model was trained on bare concrete, so painted walls, asphalt or unusual lighting can fool it. For a real crack, ask a civil engineer.',
    ],
  },
]

const LEXICON: Section[] = [
  {
    heading: 'The problem',
    body: [
      'Reading a long book to revise from it takes time. This tool turns a PDF book into chapter by chapter notes, so a reader can see what each chapter covers and test themselves on it.',
    ],
  },
  {
    heading: 'How it works',
    body: [
      'Everything runs from a single Google Colab notebook. It installs its dependencies, asks for a Gemini API key, writes a small Streamlit app and opens it through an ngrok tunnel, so the app gets a public link that works in any browser.',
      'PyMuPDF pulls the text out of each uploaded PDF, and the book is split into chapters wherever a heading such as Chapter 1 appears. For each chapter the reader selects, Gemini writes a summary, the key insights and a set of question and answer flashcards. All of the notes can be downloaded as one text file.',
    ],
  },
  {
    heading: 'Keeping the key safe',
    body: [
      'The Gemini key and the ngrok token are typed in when the notebook runs and live only in that session’s memory. They are never written to disk or committed to the repository.',
    ],
  },
  {
    heading: 'Limits',
    warn: true,
    body: [
      'Chapter detection looks for Chapter N style headings, so a book without them is treated as one long chapter. Each Colab session and its link are temporary, and the notebook has to be run again to get a fresh one. There is no measured score for the summaries, so their quality rests on Gemini.',
    ],
  },
]

/** Every project's write-up by slug, for the project pages and for NOVA's answers. */
export const WRITEUPS: Record<string, Section[]> = {
  'meeting-assistant': ECHO,
  'fraud-detection': SENTINEL,
  'pharma-forecasting': FORESIGHT,
  'crack-severity': FRACTURE,
  'book-summarizer': LEXICON,
}
