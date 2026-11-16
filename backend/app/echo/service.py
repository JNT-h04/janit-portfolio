"""ECHO: the meeting pipeline in app/echo/engine, wrapped for the API.

    faster-whisper -> pyannote 3.1 -> word-level alignment -> Qwen2.5-3B + checks -> LangChain search

The pipeline is built and evaluated in its own project (github.com/JNT-h04/ai-meeting-assistant)
and copied into app/echo/engine by scripts/sync_echo_engine.py, so the site runs the same code
that was scored.

Nothing leaves the server: the recording is decoded in memory, processed and dropped. The
models load once (warm_up at start-up, or on the first job) and stay loaded.
"""

import asyncio
import importlib.util
import threading
from collections.abc import Callable

from pydantic import BaseModel, Field

from app.core.config import settings

# The heavy imports (torch, llama.cpp...) happen inside the functions below, so the API and
# its tests start without them.
NEEDS = ["faster_whisper", "llama_cpp", "pyannote.audio", "langchain_community", "faiss"]

# The pipeline's steps, in order. The router turns them into the progress bar.
STEPS = ["decoding", "transcribing", "diarizing", "aligning", "identifying", "writing minutes", "indexing"]

# One recording at a time: two pipelines on 2 vCPUs just take twice as long each.
_one_at_a_time = threading.Lock()


class EchoError(RuntimeError):
    """The recording couldn't be processed. The message is shown to the visitor."""


class Turn(BaseModel):
    """One speaker talking, once."""

    speaker: str
    start: str  # mm:ss
    text: str


class ActionItem(BaseModel):
    task: str
    owner: str
    due: str


class Speaker(BaseModel):
    """Who one voice turned out to be, and the proof (or why there wasn't any)."""

    label: str  # pyannote's label, e.g. SPEAKER_00
    display: str  # what the transcript shows: a name, or Person_1
    name: str
    role: str
    evidence: str  # the transcript line that proves the name or role
    verified: bool
    rejected: list[str] = Field(default_factory=list)  # suggestions the checks threw out, and why
    talk_seconds: float = 0.0


class Minutes(BaseModel):
    title: str
    summary: str
    topics: list[str]
    decisions: list[str]
    actions: list[ActionItem]
    transcript: list[Turn]
    open_questions: list[str] = Field(default_factory=list)
    # The [mm:ss] each decision and action item was said, in the same order as the lists.
    decisions_at: list[str] = Field(default_factory=list)
    actions_at: list[str] = Field(default_factory=list)
    speakers: list[Speaker] = Field(default_factory=list)
    step_seconds: dict[str, float] = Field(default_factory=dict)
    audio_seconds: float = 0.0
    trimmed_from: float | None = None  # the original length, when only the first part was used


def missing() -> list[str]:
    out = []
    for mod in NEEDS:
        try:
            if importlib.util.find_spec(mod) is None:
                out.append(mod)
        except ModuleNotFoundError:  # find_spec("pyannote.audio") raises when "pyannote" itself is absent
            out.append(mod)
    return out


def ready() -> bool:
    return not missing()


def model_name() -> str:
    from app.echo.engine import llm, models

    return f"faster-whisper {models.ASR_MODEL} + pyannote 3.1 + {llm.name()}"


def warm_up() -> None:
    from app.echo.engine import models

    models.warm_up()


def to_minutes(result: dict) -> Minutes:
    m = result["minutes"]
    return Minutes(
        title=m["title"],
        summary=m["summary"],
        topics=m["topics"],
        decisions=m["decisions"],
        actions=[ActionItem(**a) for a in m["actions"]],
        transcript=[Turn(speaker=t["speaker"], start=t["start"], text=t["text"]) for t in m["transcript"]],
        open_questions=m.get("open_questions", []),
        decisions_at=m.get("decisions_at", []),
        actions_at=m.get("actions_at", []),
        speakers=[Speaker(**s) for s in result["speakers"]],
        step_seconds=result["stage_seconds"],
        audio_seconds=result["audio_seconds"],
        trimmed_from=result["trimmed_from"],
    )


async def run(
    data: bytes,
    on_step: Callable[[str], None] | None = None,
    on_index: Callable[[object], None] | None = None,
) -> Minutes:
    """Process one recording. `on_step` hears each pipeline step as it starts; `on_index` gets the
    search index that answers questions about this meeting afterwards."""
    if not ready():
        raise EchoError(f"the meeting models aren't installed here (missing: {', '.join(missing())})")
    step = on_step or (lambda _s: None)
    loop = asyncio.get_running_loop()

    def work() -> dict:
        from app.echo.engine import pipeline

        with _one_at_a_time:
            try:
                return pipeline.run(data, settings.echo_max_seconds,
                                    lambda name: loop.call_soon_threadsafe(step, name))
            except pipeline.PipelineError as exc:
                raise EchoError(str(exc)) from None

    result = await asyncio.to_thread(work)
    if on_index and result.get("index") is not None:
        on_index(result["index"])
    return to_minutes(result)
