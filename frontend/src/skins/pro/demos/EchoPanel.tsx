import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { POLL_MS, STEPS, type Answer, type Job, type Minutes } from '../../../projects/echo/api'
import { STEP_LABEL, stepIndex, useEcho } from '../../../projects/echo/useEcho'
import { ECHO_NOTES } from '../../../projects/notes'
import DropZone from '../components/DropZone'
import HonestNotes from '../components/HonestNotes'
import SampleStrip from '../components/SampleStrip'
import { MEETING_SAMPLE } from '../../../projects/samples'
import MeasuredPanel from '../components/MeasuredPanel'

/** Each speaker gets a colour so the transcript can be skimmed. */
const SPEAKER_COLORS = ['text-coral', 'text-indigo-600', 'text-amber-700', 'text-rose-600', 'text-emerald-700']

export default function EchoPanel() {
  const echo = useEcho()
  const { trySample, measured, online, keyStatus, job, uploadFraction, error, filename, minutes, running, busy, onFile } = echo

  return (
    <div className="space-y-5">
      {keyStatus === 'waking' && (
        <p className="paper-card p-4 font-sans text-sm text-quiet">
          Waking the server up. It sleeps when nobody has visited for a while and takes about a minute to start.
          This message goes away on its own.
        </p>
      )}
      {keyStatus === 'unreachable' && (
        <p className="paper-card p-4 font-sans text-sm text-quiet">
          The server isn't answering right now. Try reloading the page in a few minutes.
        </p>
      )}
      {online === false && (
        <p className="paper-card p-4 font-sans text-sm text-quiet">
          This demo is offline: the meeting models aren't installed on this server.
        </p>
      )}

      <DropZone
        accept="audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.flac"
        title="Drop a meeting recording"
        hint="wav · mp3 · m4a · mp4 · ogg · flac · up to 100 MB · the first 5 minutes are used · 5 per hour"
        busy={
          busy
            ? {
                label: job?.step ? STEP_LABEL[job.step] : job ? 'Waiting for a free slot' : 'Uploading',
                detail:
                  job === null
                    ? `Sending ${filename}: ${Math.round(uploadFraction * 100)}%`
                    : `${filename}: checking in with the server every ${POLL_MS / 1000}s`,
                progress: job === null ? uploadFraction * 0.05 : job.percent / 100,
              }
            : null
        }
        error={error}
        onFile={onFile}
      />
      {!busy && !minutes && (
        <SampleStrip
          title={MEETING_SAMPLE.title}
          credit={MEETING_SAMPLE.credit}
          cta="Try a sample meeting"
          audio={MEETING_SAMPLE.url}
          disabled={online === false}
          onTry={trySample}
        />
      )}

      {running && job && <JobTicker job={job} />}

      <AnimatePresence>
        {minutes && job && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            <Report minutes={minutes} seconds={job.seconds} />
            <AskBox ask={echo.ask} answers={echo.answers} asking={echo.asking} error={echo.askError} />
            <Transcript minutes={minutes} />
          </motion.div>
        )}
      </AnimatePresence>

      <MeasuredPanel measured={measured} />
      <HonestNotes notes={ECHO_NOTES} />
    </div>
  )
}

function JobTicker({ job }: { job: Job }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const reached = stepIndex(job)

  return (
    <div className="paper-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-sm">
        <span className="text-quiet">
          Job <span className="font-code text-ink">{job.id.slice(0, 8)}</span>
        </span>
        <span className="text-quiet">
          {elapsed}s elapsed · checking every {POLL_MS / 1000}s
        </span>
      </div>

      <ol className="mt-4 space-y-2.5">
        {STEPS.map((step, i) => (
          <li key={step} className="flex items-center gap-3 font-sans text-sm">
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                i < reached
                  ? 'border-coral bg-coral text-white'
                  : i === reached
                    ? 'border-coral text-coral'
                    : 'border-rule text-quiet'
              }`}
            >
              {i < reached ? '✓' : i + 1}
            </span>
            <span className={i <= reached ? 'text-ink' : 'text-quiet'}>{STEP_LABEL[step]}</span>
            {i === reached && (
              <motion.span
                className="h-1 w-1 rounded-full bg-coral"
                animate={{ opacity: [1, 0.2, 1] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
            )}
          </li>
        ))}
      </ol>

      <p className="mt-4 font-sans text-sm leading-relaxed text-quiet">
        This runs at about the speed of the recording itself, so a five-minute meeting takes about five
        minutes, most of it in the "who spoke when" step. The page isn't frozen: it checks on the job every
        couple of seconds.
      </p>
    </div>
  )
}

function Report({ minutes, seconds }: { minutes: Minutes; seconds: number }) {
  return (
    <>
      <div className="paper-card p-6">
        <p className="font-sans text-xs tracking-widest text-quiet uppercase">
          Minutes · {Math.round(minutes.audio_seconds)}s of audio in {Math.round(seconds)}s
        </p>
        <h3 className="mt-2 font-serif text-2xl text-ink">{minutes.title}</h3>
        <p className="mt-3 font-sans text-[15px] leading-[1.75] text-ink/85">{minutes.summary}</p>
        {minutes.trimmed_from && (
          <p className="mt-2 font-sans text-sm text-quiet">
            Only the first {Math.round(minutes.audio_seconds / 60)} minutes of this {Math.round(minutes.trimmed_from / 60)}-minute
            recording were processed.
          </p>
        )}
        {minutes.topics.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {minutes.topics.map((topic) => (
              <span key={topic} className="tone-chip rounded-full px-2.5 py-0.5 font-sans text-xs">
                {topic}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="paper-card p-6">
        <p className="font-sans text-xs tracking-widest text-quiet uppercase">Who was there</p>
        <ul className="mt-4 space-y-4">
          {minutes.speakers.map((s, i) => (
            <li key={s.label} className="font-sans text-[15px] leading-relaxed">
              <span className={`font-semibold ${SPEAKER_COLORS[i % SPEAKER_COLORS.length]}`}>{s.display}</span>
              {known(s.role) && <span className="text-quiet">, {s.role}</span>}
              <span className="ml-2 text-xs text-quiet">{Math.round(s.talk_seconds)}s talking</span>
              <span className="mt-0.5 block text-sm text-ink/70">
                {s.verified && s.evidence ? (
                  <>Proof: “{s.evidence}”</>
                ) : s.rejected.length > 0 ? (
                  <>A name was suggested but rejected: {s.rejected[0]}.</>
                ) : (
                  'Nothing in the recording proves a name, so this voice stays unnamed.'
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <ListPanel title="Decisions" empty="No decisions were made, or none could be backed by a line in the transcript.">
          {minutes.decisions.map((decision, i) => (
            <Item key={i} at={minutes.decisions_at[i]}>
              {decision}
            </Item>
          ))}
        </ListPanel>

        <ListPanel title="Action items" empty="Nobody committed to anything that could be backed by the transcript.">
          {minutes.actions.map((action, i) => (
            <Item key={i} at={minutes.actions_at[i]}>
              {action.task}
              <span className="mt-0.5 block font-sans text-xs text-quiet">
                {action.owner} · {action.due}
              </span>
            </Item>
          ))}
        </ListPanel>
      </div>

      {minutes.open_questions.length > 0 && (
        <ListPanel title="Left open" empty="">
          {minutes.open_questions.map((q, i) => (
            <Item key={i}>{q}</Item>
          ))}
        </ListPanel>
      )}
    </>
  )
}

/** The engine says "unknown" when it found no proof; that isn't worth printing. */
const known = (v: string) => Boolean(v) && v.toLowerCase() !== 'unknown'

function Item({ at, children }: { at?: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5 font-sans text-[15px] leading-relaxed text-ink/85">
      <span aria-hidden className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-coral" />
      <span>
        {at && <span className="mr-1.5 font-code text-xs text-quiet">[{at}]</span>}
        {children}
      </span>
    </li>
  )
}

function AskBox({
  ask,
  answers,
  asking,
  error,
}: {
  ask: (q: string) => void
  answers: Answer[]
  asking: boolean
  error: string
}) {
  const [question, setQuestion] = useState('')
  return (
    <div className="paper-card p-6">
      <p className="font-sans text-xs tracking-widest text-quiet uppercase">Ask about this meeting</p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
          setQuestion('')
        }}
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="What did they decide about the price?"
          className="min-w-0 flex-1 rounded-lg border border-rule bg-white/70 px-3 py-2 font-sans text-[15px] text-ink outline-none focus:border-coral"
        />
        <button
          type="submit"
          disabled={asking || question.trim().length < 2}
          className="rounded-lg bg-coral px-4 py-2 font-sans text-sm text-white disabled:opacity-50"
        >
          {asking ? 'Looking…' : 'Ask'}
        </button>
      </form>
      {error && <p className="mt-2 font-sans text-sm text-red-700">{error}</p>}
      <ul className="mt-4 space-y-4">
        {answers.map((a, i) => (
          <li key={i} className="font-sans text-[15px] leading-relaxed">
            <span className="block text-sm text-quiet">{a.question}</span>
            <span className="text-ink/85">{a.found ? a.answer : "That doesn't seem to have come up in this meeting."}</span>
            {a.found && a.cite.length > 0 && (
              <span className="ml-1.5 font-code text-xs text-quiet">{a.cite.map((c) => `[${c}]`).join(' ')}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Transcript({ minutes }: { minutes: Minutes }) {
  // Same order as "Who was there", so each person keeps one colour across the page.
  const speakers = [...new Set([...minutes.speakers.map((s) => s.display), ...minutes.transcript.map((t) => t.speaker)])]
  const colorOf = (speaker: string) => SPEAKER_COLORS[speakers.indexOf(speaker) % SPEAKER_COLORS.length]
  return (
    <div className="paper-card p-6">
      <p className="font-sans text-xs tracking-widest text-quiet uppercase">
        Transcript · {speakers.length} {speakers.length === 1 ? 'voice' : 'voices'}
      </p>
      <div className="mt-4 max-h-[26rem] space-y-4 overflow-y-auto pr-2">
        {minutes.transcript.map((turn, i) => (
          <div key={i} className="grid grid-cols-[3.2rem_1fr] gap-3">
            <span className="pt-0.5 font-code text-xs text-quiet">{turn.start}</span>
            <p className="font-sans text-[15px] leading-relaxed text-ink/85">
              <span className={`mb-0.5 block text-xs font-semibold ${colorOf(turn.speaker)}`}>{turn.speaker}</span>
              {turn.text}
            </p>
          </div>
        ))}
        {minutes.transcript.length === 0 && (
          <p className="font-sans text-sm text-quiet">No speech was found in this recording.</p>
        )}
      </div>
    </div>
  )
}

function ListPanel({ title, empty, children }: { title: string; empty: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children : [children]
  return (
    <div className="paper-card p-6">
      <p className="font-sans text-xs tracking-widest text-quiet uppercase">{title}</p>
      {items.length > 0 ? (
        <ul className="mt-4 space-y-3">{children}</ul>
      ) : (
        <p className="mt-4 font-sans text-sm text-quiet">{empty}</p>
      )}
    </div>
  )
}
