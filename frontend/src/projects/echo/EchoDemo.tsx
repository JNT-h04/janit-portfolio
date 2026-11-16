import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'
import HonestNotes from '../../components/HonestNotes'
import SampleStrip from '../../components/SampleStrip'
import { MEETING_SAMPLE } from '../samples'
import TelemetryPanel from '../../components/TelemetryPanel'
import UploadZone from '../../components/UploadZone'
import { ECHO_NOTES } from '../notes'
import { POLL_MS, STEPS, type Answer, type Job, type Minutes } from './api'
import { STEP_LABEL, stepIndex, useEcho } from './useEcho'

/** Speaker 1 gets cyan, speaker 2 magenta, and so on, so the transcript is scannable. */
const SPEAKER_COLORS = ['text-neon', 'text-hot', 'text-acid', 'text-amber-300', 'text-violet-300']

export default function EchoDemo() {
  // All the behaviour lives in useEcho, shared with the professional skin.
  const echo = useEcho()
  const { trySample, measured, online, keyStatus, job, uploadFraction, error, filename, minutes, running, busy, onFile } = echo

  return (
    <div className="mt-8 space-y-6">
      {keyStatus === 'waking' && (
        <div className="border border-neon/50 bg-neon/5 px-4 py-3 font-mono text-sm text-neon">
          ◌ WAKING THE SERVER: it sleeps when idle and needs about a minute to boot. This clears on its own.
        </div>
      )}
      {keyStatus === 'unreachable' && (
        <div className="border border-hot/60 bg-hot/10 px-4 py-3 font-mono text-sm text-hot">
          ⚠ UPLINK DOWN: the server isn't answering. Reload in a few minutes.
        </div>
      )}
      {online === false && (
        <p className="hud-panel p-4 font-mono text-sm text-hot">
          ECHO is offline: the meeting models aren't installed on this server.
        </p>
      )}

      <UploadZone
        accept="audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.flac"
        title="DROP A MEETING RECORDING"
        hint="wav / mp3 / m4a / mp4 / ogg / flac / up to 100 MB / first 5 minutes used / 5 per hour"
        busy={
          busy
            ? {
                label: job?.step ? STEP_LABEL[job.step].toUpperCase() : job ? 'WAITING FOR A SLOT' : 'UPLOADING',
                detail:
                  job === null
                    ? `sending ${filename}: ${Math.round(uploadFraction * 100)}%`
                    : `${filename}: asking the server every ${POLL_MS / 1000}s`,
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
          cta="RUN SAMPLE MEETING"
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
            transition={{ duration: 0.35 }}
            className="space-y-6"
          >
            <Report minutes={minutes} seconds={job.seconds} />
            <AskBox ask={echo.ask} answers={echo.answers} asking={echo.asking} error={echo.askError} />
            <Transcript minutes={minutes} />
          </motion.div>
        )}
      </AnimatePresence>

      <TelemetryPanel measured={measured} />
      <HonestNotes notes={ECHO_NOTES} />
    </div>
  )
}

/** The live status line while the job runs: which step, and how long it has taken. */
function JobTicker({ job }: { job: Job }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const reached = stepIndex(job)

  return (
    <div className="hud-panel p-4 font-mono text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-dim">
          job <span className="text-neon">{job.id.slice(0, 8)}</span>
        </span>
        <span className="text-dim">
          {elapsed}s elapsed, checking every {POLL_MS / 1000}s
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {STEPS.map((step, i) => (
          <span
            key={step}
            className={`border px-2 py-0.5 tracking-widest ${
              i < reached
                ? 'border-acid/40 text-acid'
                : i === reached
                  ? 'border-neon bg-neon/10 text-neon text-glow'
                  : 'border-dim/30 text-dim'
            }`}
          >
            {step.toUpperCase()}
          </span>
        ))}
      </div>
      <p className="mt-3 text-dim">
        {reached >= 0 && reached < STEPS.length ? `${STEP_LABEL[STEPS[reached]]}. ` : ''}
        It runs at about the speed of the recording, so five minutes of meeting takes about five minutes.
        The browser is not frozen.
      </p>
    </div>
  )
}

function Report({ minutes, seconds }: { minutes: Minutes; seconds: number }) {
  return (
    <>
      <div className="hud-panel p-5">
        <p className="font-mono text-xs tracking-widest text-dim">
          MINUTES / {Math.round(minutes.audio_seconds)}s OF AUDIO IN {Math.round(seconds)}s
        </p>
        <h2 className="mt-1 font-display text-3xl text-neon text-glow">{minutes.title}</h2>
        <p className="mt-3 leading-relaxed">{minutes.summary}</p>
        {minutes.trimmed_from && (
          <p className="mt-2 font-mono text-xs text-dim">
            only the first {Math.round(minutes.audio_seconds / 60)} min of {Math.round(minutes.trimmed_from / 60)} min were processed
          </p>
        )}
        {minutes.topics.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {minutes.topics.map((topic) => (
              <span key={topic} className="border border-neon/30 px-2 py-0.5 font-mono text-xs text-neon">
                {topic}
              </span>
            ))}
          </div>
        )}
      </div>

      <Panel title="WHO WAS THERE" empty="no voices found">
        {minutes.speakers.map((s, i) => (
          <li key={s.label}>
            <span className={`font-mono tracking-widest ${SPEAKER_COLORS[i % SPEAKER_COLORS.length]}`}>{s.display}</span>
            {s.role && s.role.toLowerCase() !== 'unknown' && <span className="text-dim">, {s.role}</span>}
            <span className="ml-2 font-mono text-xs text-dim">{Math.round(s.talk_seconds)}s</span>
            <br />
            <span className="text-sm text-text/70">
              {s.verified && s.evidence
                ? `proof: "${s.evidence}"`
                : s.rejected.length > 0
                  ? `name rejected: ${s.rejected[0]}`
                  : 'no proof of a name in the recording, so it stays unnamed'}
            </span>
          </li>
        ))}
      </Panel>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="DECISIONS" empty="none that a transcript line backs up">
          {minutes.decisions.map((decision, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-acid">&gt;</span>
              <span>
                {minutes.decisions_at[i] && <span className="mr-1 font-mono text-xs text-dim">[{minutes.decisions_at[i]}]</span>}
                {decision}
              </span>
            </li>
          ))}
        </Panel>

        <Panel title="ACTION ITEMS" empty="none that a transcript line backs up">
          {minutes.actions.map((action, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-hot">&gt;</span>
              <span>
                {minutes.actions_at[i] && <span className="mr-1 font-mono text-xs text-dim">[{minutes.actions_at[i]}]</span>}
                {action.task}
                <span className="ml-1 font-mono text-xs text-dim">
                  [{action.owner}, {action.due}]
                </span>
              </span>
            </li>
          ))}
        </Panel>
      </div>

      {minutes.open_questions.length > 0 && (
        <Panel title="LEFT OPEN" empty="">
          {minutes.open_questions.map((q, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-violet-300">?</span>
              <span>{q}</span>
            </li>
          ))}
        </Panel>
      )}
    </>
  )
}

function AskBox({ ask, answers, asking, error }: { ask: (q: string) => void; answers: Answer[]; asking: boolean; error: string }) {
  const [question, setQuestion] = useState('')
  return (
    <div className="hud-panel p-5">
      <p className="font-mono text-xs tracking-widest text-dim">ASK THE MEETING</p>
      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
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
          placeholder="what did they decide about the price?"
          className="min-w-0 flex-1 border border-neon/40 bg-void/60 px-3 py-2 font-mono text-sm text-text outline-none focus:border-neon"
        />
        <button
          type="submit"
          disabled={asking || question.trim().length < 2}
          className="border border-neon px-4 py-2 font-mono text-sm tracking-widest text-neon hover:bg-neon/10 disabled:opacity-40"
        >
          {asking ? 'SEARCHING' : 'ASK'}
        </button>
      </form>
      {error && <p className="mt-2 font-mono text-sm text-hot">{error}</p>}
      <ul className="mt-3 space-y-3">
        {answers.map((a, i) => (
          <li key={i}>
            <span className="block font-mono text-xs text-dim">&gt; {a.question}</span>
            {a.found ? a.answer : "that doesn't seem to have come up in this meeting"}
            {a.found && a.cite.length > 0 && <span className="ml-1 font-mono text-xs text-neon">{a.cite.map((c) => `[${c}]`).join(' ')}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Transcript({ minutes }: { minutes: Minutes }) {
  // Same order as "who was there", so each person keeps one colour.
  const speakers = [...new Set([...minutes.speakers.map((s) => s.display), ...minutes.transcript.map((t) => t.speaker)])]
  const colorOf = (speaker: string) => SPEAKER_COLORS[speakers.indexOf(speaker) % SPEAKER_COLORS.length]
  return (
    <div className="hud-panel p-5">
      <p className="font-mono text-xs tracking-widest text-dim">TRANSCRIPT / {minutes.speakers.length} voices</p>
      <div className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto pr-2">
        {minutes.transcript.map((turn, i) => (
          <div key={i} className="grid grid-cols-[auto_1fr] gap-3">
            <span className="font-mono text-xs text-dim">{turn.start}</span>
            <p>
              <span className={`font-mono text-xs tracking-widest ${colorOf(turn.speaker)}`}>{turn.speaker}</span>
              <br />
              {turn.text}
            </p>
          </div>
        ))}
        {minutes.transcript.length === 0 && <p className="font-mono text-sm text-dim">no speech was found in this recording</p>}
      </div>
    </div>
  )
}

function Panel({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const items = Array.isArray(children) ? children : [children]
  return (
    <div className="hud-panel p-5">
      <p className="font-mono text-xs tracking-widest text-dim">{title}</p>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2">{children}</ul>
      ) : (
        <p className="mt-3 font-mono text-sm text-dim">{empty}</p>
      )}
    </div>
  )
}
