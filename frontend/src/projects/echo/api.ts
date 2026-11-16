import { api } from '../../config'
// Talking to the ECHO backend (backend/app/routers/echo.py).
//
// ECHO is the mission where the work takes longer than a request can wait.
// So it happens in two parts:
//   1. POST the recording -> the server answers 202 with a job id, straight away.
//   2. Ask "how is job <id> doing?" every couple of seconds until it says done.
// That second part is called *polling*. Once the minutes are ready, questions
// about the meeting go to POST /jobs/<id>/ask.

export type Turn = { speaker: string; start: string; text: string }
export type ActionItem = { task: string; owner: string; due: string }
/** Who one voice turned out to be, with the transcript line that proves it. */
export type Speaker = {
  label: string
  display: string
  name: string
  role: string
  evidence: string
  verified: boolean
  rejected: string[]
  talk_seconds: number
}
export type Minutes = {
  title: string
  summary: string
  topics: string[]
  decisions: string[]
  actions: ActionItem[]
  transcript: Turn[]
  open_questions: string[]
  /** The [mm:ss] each decision / action item was said, same order as the lists. */
  decisions_at: string[]
  actions_at: string[]
  speakers: Speaker[]
  step_seconds: Partial<Record<Step, number>>
  audio_seconds: number
  /** The original length when only the first part of a long recording was used. */
  trimmed_from: number | null
}
export type Stage = 'queued' | 'running' | 'done' | 'error'
/** The pipeline's steps, in the order they run. */
export const STEPS = ['decoding', 'transcribing', 'diarizing', 'aligning', 'identifying', 'writing minutes', 'indexing'] as const
export type Step = (typeof STEPS)[number]
export type Job = {
  id: string
  filename: string
  stage: Stage
  step: Step | ''
  percent: number
  seconds: number
  model?: string
  audio_bytes?: number
  error: string
  minutes: Minutes | null
}
export type Answer = { question: string; found: boolean; answer: string; cite: string[]; passages: string[]; seconds: number; model: string }

/** How long to wait between two "is it done yet?" questions. */
export const POLL_MS = 2000

/**
 * Step 1. Upload with XMLHttpRequest instead of fetch, because fetch can't
 * report upload progress and a 50 MB recording deserves a progress bar.
 * Resolves with the job id as soon as the server has the file.
 */
export function submitRecording(file: File, onProgress: (fraction: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', file) // the name must match the `file` parameter in FastAPI
    const xhr = new XMLHttpRequest()
    xhr.open('POST', api('/api/echo/jobs'))
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      let body: { detail?: string; id?: string } = {}
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* non-JSON error page */
      }
      if (xhr.status === 202 && body.id) resolve(body.id)
      else reject(new Error(body.detail ?? `upload failed (${xhr.status})`))
    }
    xhr.onerror = () => reject(new Error('backend uplink offline'))
    xhr.send(form)
  })
}

async function detailOf(res: Response) {
  try {
    return String((await res.json()).detail ?? `error ${res.status}`)
  } catch {
    return `error ${res.status}` // non-JSON error page
  }
}

export async function getJob(id: string): Promise<Job> {
  const res = await fetch(api(`/api/echo/jobs/${id}`))
  if (!res.ok) throw new Error(await detailOf(res))
  return res.json()
}

/**
 * Step 2: the polling loop.
 *
 * Ask the server about the job, hand the answer to `onUpdate` so the page can
 * redraw, and stop as soon as the job is finished or broken. `stopped()` lets
 * the page cancel the loop when the visitor leaves, so it doesn't keep asking
 * about a job nobody is watching any more.
 */
export async function pollJob(
  id: string,
  onUpdate: (job: Job) => void,
  stopped: () => boolean,
): Promise<Job | null> {
  for (;;) {
    await new Promise((r) => setTimeout(r, POLL_MS))
    if (stopped()) return null
    const job = await getJob(id)
    onUpdate(job)
    if (job.stage === 'done' || job.stage === 'error') return job
  }
}

/** A question about a finished meeting. The answer cites the [mm:ss] of the lines it used. */
export async function askMeeting(id: string, question: string): Promise<Answer> {
  const res = await fetch(api(`/api/echo/jobs/${id}/ask`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  })
  if (!res.ok) throw new Error(await detailOf(res))
  return res.json()
}
