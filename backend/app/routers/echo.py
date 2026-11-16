"""ECHO: upload a meeting recording, then poll a job until the minutes are ready.

Why a job instead of one request: the pipeline runs at about real time on 2 CPU cores, so a
five-minute recording takes about five minutes, far longer than a browser will wait. The upload
returns a job id straight away and a background task does the slow part. The page then asks
"is job X done yet?" every couple of seconds (job submission + status polling).

When the minutes are ready, questions about the meeting go to POST /jobs/{id}/ask, answered
from that meeting's transcript with the [mm:ss] of the lines used.
"""

import asyncio
import time
import uuid
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.core.ratelimit import RateLimit
from app.echo import service
from app.echo.service import Minutes

router = APIRouter(prefix="/echo", tags=["echo"])

MAX_BYTES = 100 * 1024 * 1024
JOB_TTL = 60 * 60  # finished jobs are forgotten after an hour
MAX_JOBS = 50

# What the pipeline can decode (soundfile, or ffmpeg for the compressed formats).
ALLOWED_MIME = {
    "audio/wav", "audio/x-wav", "audio/mpeg", "audio/mp3", "audio/mp4", "audio/m4a",
    "audio/x-m4a", "audio/aac", "audio/ogg", "audio/flac", "audio/webm",
    "video/mp4", "video/webm", "video/quicktime",
}
# Browsers sometimes send no mime type, so fall back to the file extension.
EXT_MIME = {
    "wav": "audio/wav", "mp3": "audio/mpeg", "m4a": "audio/mp4", "mp4": "audio/mp4",
    "aac": "audio/aac", "ogg": "audio/ogg", "flac": "audio/flac", "webm": "audio/webm",
    "mov": "video/quicktime",
}

# Where the progress bar stands when each step starts. Diarizing is most of the wait.
STEP_PERCENT = {"decoding": 5, "transcribing": 10, "diarizing": 25, "aligning": 62, "identifying": 64,
                "writing minutes": 72, "indexing": 96}

Stage = Literal["queued", "running", "done", "error"]

# Jobs live in memory only. Nothing a visitor uploads is written to disk.
_jobs: dict[str, "Job"] = {}
# Each finished job's question index (kept as long as the job).
_indexes: dict[str, object] = {}

# A recording ties up the CPU for minutes, so a visitor gets 5 an hour. Named rather than
# written inline so the tests can reset it between cases.
upload_limit = RateLimit(limit=5, window=3600)
# Each question is a language-model call.
ask_limit = RateLimit(limit=40, window=3600)


class Job(BaseModel):
    id: str
    filename: str
    stage: Stage = "queued"
    step: str = ""  # the pipeline step running now, one of service.STEPS
    percent: int = 2
    seconds: float = 0.0
    model: str = ""
    audio_bytes: int = 0
    error: str = ""
    minutes: Minutes | None = None
    created: float = 0.0


class Status(BaseModel):
    ready: bool
    steps: list[str] = service.STEPS


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=300)


class Answer(BaseModel):
    question: str
    found: bool
    answer: str
    cite: list[str]
    passages: list[str]
    seconds: float
    model: str


class Accepted(BaseModel):
    id: str


def _forget_old() -> None:
    now = time.time()
    for key in [k for k, j in _jobs.items() if now - j.created > JOB_TTL]:
        del _jobs[key]
        _indexes.pop(key, None)
    while len(_jobs) >= MAX_JOBS:  # dicts keep insertion order: drop the oldest
        oldest = next(iter(_jobs))
        del _jobs[oldest]
        _indexes.pop(oldest, None)


def _check_type(file: UploadFile) -> None:
    if file.content_type in ALLOWED_MIME:
        return
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in EXT_MIME:
        raise HTTPException(415, f"can't read '{file.filename}'. use wav, mp3, m4a, mp4, ogg or flac")


async def _run(job: Job, data: bytes) -> None:
    """The slow part. Runs after the upload response has already been sent."""
    started = time.time()
    job.audio_bytes = len(data)
    job.stage = "running"

    def step(name: str) -> None:
        job.step = name
        job.percent = max(job.percent, STEP_PERCENT.get(name, job.percent))

    def keep_index(index: object) -> None:
        _indexes[job.id] = index

    try:
        job.minutes = await service.run(data, on_step=step, on_index=keep_index)
        job.model = service.model_name()
        job.stage, job.step, job.percent = "done", "", 100
    except service.EchoError as exc:
        job.stage, job.error = "error", str(exc)
    except asyncio.CancelledError:
        job.stage, job.error = "error", "the server stopped this job"
        raise
    except Exception as exc:  # never leak a stack trace to a visitor
        job.stage, job.error = "error", f"unexpected failure ({exc.__class__.__name__})"
    finally:
        job.seconds = round(time.time() - started, 1)


@router.get("/status", response_model=Status)
def status() -> Status:
    return Status(ready=service.ready())


@router.post("/jobs", response_model=Accepted, status_code=202, dependencies=[Depends(upload_limit)])
async def submit(file: UploadFile, background: BackgroundTasks) -> Accepted:
    """Take the recording and answer immediately with a job id. 202 means 'accepted, not finished'."""
    if not service.ready():
        raise HTTPException(503, "ECHO is offline: the meeting models aren't installed on this server")
    _check_type(file)
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "recording too large (max 100 MB)")
    if not data:
        raise HTTPException(422, "that file is empty")

    _forget_old()
    job = Job(id=uuid.uuid4().hex, filename=file.filename or "recording", created=time.time())
    _jobs[job.id] = job
    # FastAPI runs this *after* the 202 response has gone back to the browser.
    background.add_task(_run, job, data)
    return Accepted(id=job.id)


@router.get("/jobs/{job_id}", response_model=Job)
def job_status(job_id: str) -> Job:
    """The page calls this every couple of seconds until stage is done or error."""
    job = _jobs.get(job_id)
    if job is None:
        raise HTTPException(404, "job not found or expired. upload the recording again")
    return job


@router.post("/jobs/{job_id}/ask", response_model=Answer, dependencies=[Depends(ask_limit)])
def ask(job_id: str, body: Question) -> Answer:
    """Ask about a finished meeting. Answers cite the [mm:ss] of the lines they come from.

    A plain def, so FastAPI runs it in a thread and a slow answer doesn't block polling.
    """
    job = _jobs.get(job_id)
    if job is None:
        raise HTTPException(404, "job not found or expired. upload the recording again")
    if job.stage != "done":
        raise HTTPException(409, "the minutes aren't ready yet")
    index = _indexes.get(job_id)
    if index is None:
        raise HTTPException(422, "nothing was said in this recording to search")
    return Answer(**index.ask(body.question))
