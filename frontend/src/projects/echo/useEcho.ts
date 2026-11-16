import { useEffect, useRef, useState } from 'react'
import { fmtBytes, fmtMs, useMeasured, type Metric } from '../../measure/measure'
import { useKeyStatus } from '../keyStatus'
import { announce, MEETING_SAMPLE, sampleFile, useSampleRequests } from '../samples'
import { askMeeting, pollJob, STEPS, submitRecording, type Answer, type Job, type Step } from './api'

/** What each pipeline step is doing, in words a visitor can follow. */
export const STEP_LABEL: Record<Step, string> = {
  decoding: 'Reading the audio',
  transcribing: 'Writing down the words (faster-whisper)',
  diarizing: 'Working out who spoke when (pyannote)',
  aligning: 'Giving each word to its speaker',
  identifying: 'Finding names and roles, then checking them',
  'writing minutes': 'Writing the minutes, then checking each item',
  indexing: 'Getting ready for questions',
}

/** The step the job is on, as an index into STEPS (-1 before it starts). */
export const stepIndex = (job: Job) => (job.stage === 'done' ? STEPS.length : job.step ? STEPS.indexOf(job.step) : -1)

/**
 * Everything ECHO *does*, with nothing about how it looks.
 *
 * Both skins call this, which is what keeps them honest: a feature added here
 * appears on the professional page and the cyberpunk page at the same time,
 * and neither can quietly fall behind the other.
 */
export function useEcho() {
  const keyStatus = useKeyStatus('/api/echo/status')
  const online = keyStatus === 'ready' ? true : keyStatus === 'no-key' ? false : null
  const [job, setJob] = useState<Job | null>(null)
  const [uploadFraction, setUploadFraction] = useState(0)
  const [error, setError] = useState('')
  const [filename, setFilename] = useState('')
  const [answers, setAnswers] = useState<Answer[]>([])
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState('')
  // A ref, not state: the polling loop reads it without being restarted.
  const left = useRef(false)
  const { measured, record } = useMeasured()

  useEffect(() => {
    // React runs this twice in development (mount, clean up, mount again). Without
    // resetting the flag here, the first clean-up would cancel every future poll.
    left.current = false
    // The visitor navigating away must stop the polling loop.
    return () => {
      left.current = true
    }
  }, [])

  async function onFile(file: File) {
    setError('')
    setJob(null)
    setAnswers([])
    setAskError('')
    setUploadFraction(0)
    setFilename(file.name)
    try {
      const t0 = performance.now()
      const id = await submitRecording(file, setUploadFraction)
      const uploadMs = performance.now() - t0
      setJob({ id, filename: file.name, stage: 'queued', step: '', percent: 2, seconds: 0, error: '', minutes: null })
      const finished = await pollJob(id, setJob, () => left.current)
      if (finished?.stage === 'error') {
        setError(finished.error)
        announce({ slug: 'meeting-assistant', ok: false, text: `The minutes failed: ${finished.error}.` })
      }
      if (finished?.stage === 'done' && finished.minutes) {
        const total = performance.now() - t0
        const m = finished.minutes
        const named = m.speakers.filter((s) => s.verified && s.name).length
        const metrics: Metric[] = [
          { label: 'Recording in to minutes out', value: fmtMs(total), source: 'browser' },
          { label: 'Upload, your browser to my server', value: fmtMs(uploadMs), source: 'browser' },
        ]
        for (const step of STEPS) {
          const s = m.step_seconds[step]
          if (s !== undefined) metrics.push({ label: STEP_LABEL[step], value: fmtMs(s * 1000), source: 'server' })
        }
        metrics.push(
          { label: 'Audio processed', value: `${Math.round(m.audio_seconds)} s${m.trimmed_from ? ` (first part of ${Math.round(m.trimmed_from)} s)` : ''}`, source: 'server' },
          { label: 'Recording size', value: fmtBytes(finished.audio_bytes ?? file.size), source: 'server' },
          { label: 'Voices / named with proof', value: `${m.speakers.length} / ${named}`, source: 'model' },
          { label: 'Models', value: finished.model || 'unknown', source: 'server' },
        )
        record(total, metrics)
        announce({
          slug: 'meeting-assistant',
          ok: true,
          text: `Minutes ready: "${m.title}". ${m.speakers.length} speakers, ${m.decisions.length} ${m.decisions.length === 1 ? 'decision' : 'decisions'} and ${m.actions.length} action ${m.actions.length === 1 ? 'item' : 'items'}, in ${(total / 1000).toFixed(0)} seconds.`,
        })
      }
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err))
      setFilename('')
    }
  }

  /** Ask about the finished meeting; answers stack up newest first. */
  async function ask(question: string) {
    if (!job || job.stage !== 'done' || !question.trim()) return
    setAsking(true)
    setAskError('')
    try {
      const answer = await askMeeting(job.id, question.trim())
      setAnswers((a) => [answer, ...a])
    } catch (err) {
      setAskError(String(err instanceof Error ? err.message : err))
    } finally {
      setAsking(false)
    }
  }

  /** One click: run the bundled sample meeting through the real pipeline. */
  const trySample = async () => {
    try {
      await onFile(await sampleFile(MEETING_SAMPLE))
    } catch (err) {
      setError((err as Error).message)
    }
  }
  useSampleRequests('meeting-assistant', () => trySample())

  const minutes = job?.minutes ?? null
  const running = job !== null && job.stage !== 'done' && job.stage !== 'error'
  const busy = Boolean(filename) && !minutes && !error

  return {
    trySample, measured, online, keyStatus, job, uploadFraction, error, filename, minutes, running, busy, onFile,
    ask, answers, asking, askError,
  }
}
