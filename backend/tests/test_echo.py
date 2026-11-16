"""ECHO through the API. The pipeline is replaced by a fake that answers instantly and loads
nothing (the real one is tested in its own project); these check the wiring: jobs, steps, the
minutes and evidence that come back, questions, and the limits."""

import sys
import types

import pytest
from fastapi.testclient import TestClient

from app.echo import service
from app.main import app
from app.routers import echo

client = TestClient(app)

RESULT = {
    "minutes": {
        "title": "Remote control kick-off", "summary": "Laura opened the project.", "topics": ["budget"],
        "decisions": ["The remote will sell for 25 euro"], "decisions_at": ["07:28"],
        "actions": [{"task": "Work on the working design", "owner": "David", "due": "next meeting"}],
        "actions_at": ["09:00"], "open_questions": ["Is the price wholesale or retail?"],
        "method": "extract-verify", "sections": 1, "dropped_unverified": 0,
        "transcript": [{"speaker": "Laura", "label": "SPEAKER_00", "start": "00:07", "start_s": 7.0, "end_s": 9.0,
                        "text": "I'm Laura and I'm the project manager."}],
    },
    "speakers": [{"label": "SPEAKER_00", "display": "Laura", "name": "Laura", "role": "project manager",
                  "evidence": "I'm Laura and I'm the project manager.", "verified": True, "rejected": [],
                  "talk_seconds": 2.0}],
    "stage_seconds": {"decoding": 0.1, "transcribing": 1.0, "diarizing": 2.0},
    "audio_seconds": 9.0, "trimmed_from": None,
}


class FakeIndex:
    def ask(self, question):
        return {"question": question, "found": True, "answer": "Laura is the project manager.", "cite": ["00:07"],
                "passages": ["[00:07] Laura: I'm Laura and I'm the project manager."], "seconds": 0.1, "model": "fake"}


@pytest.fixture(autouse=True)
def fake_pipeline(monkeypatch):
    """The real service around a pipeline that answers instantly and loads nothing."""
    echo.upload_limit.calls.clear()
    echo.ask_limit.calls.clear()
    monkeypatch.setattr(service, "ready", lambda: True)
    monkeypatch.setattr(service, "model_name", lambda: "fake-whisper + fake-pyannote + fake-qwen")

    class PipelineError(RuntimeError):
        pass

    def run(data, max_seconds, stage):
        for s in service.STEPS:
            stage(s)
        if data == b"silence":
            raise PipelineError("no speech was heard in that recording")
        return {**RESULT, "index": FakeIndex()}

    fake = types.ModuleType("app.echo.engine.pipeline")
    fake.run, fake.PipelineError = run, PipelineError
    monkeypatch.setitem(sys.modules, "app.echo.engine.pipeline", fake)
    import app.echo.engine as engine_pkg

    monkeypatch.setattr(engine_pkg, "pipeline", fake, raising=False)


def upload(name="meeting.wav", data=b"fake audio bytes", mime="audio/wav"):
    return client.post("/api/echo/jobs", files={"file": (name, data, mime)})


def finished(job_id):
    for _ in range(200):
        job = client.get(f"/api/echo/jobs/{job_id}").json()
        if job["stage"] in ("done", "error"):
            return job
    raise AssertionError("job never finished")


def test_status_lists_the_pipeline_steps():
    assert client.get("/api/echo/status").json() == {"ready": True, "steps": service.STEPS}


def test_upload_returns_a_job_id_immediately():
    res = upload()
    assert res.status_code == 202  # accepted, not finished
    assert res.json()["id"]


def test_job_returns_minutes_with_evidence():
    job = finished(upload().json()["id"])
    assert job["stage"] == "done" and job["percent"] == 100 and job["step"] == ""
    m = job["minutes"]
    assert m["decisions"] == ["The remote will sell for 25 euro"] and m["decisions_at"] == ["07:28"]
    assert m["actions"][0] == {"task": "Work on the working design", "owner": "David", "due": "next meeting"}
    assert m["actions_at"] == ["09:00"]
    assert m["speakers"][0]["evidence"] == "I'm Laura and I'm the project manager."
    assert m["speakers"][0]["verified"] is True
    assert m["open_questions"] == ["Is the price wholesale or retail?"]
    assert m["step_seconds"]["diarizing"] == 2.0
    # The measurements the page shows are real, not placeholders.
    assert job["model"] == "fake-whisper + fake-pyannote + fake-qwen"
    assert job["audio_bytes"] > 0


def test_every_step_is_reported_in_order(monkeypatch):
    seen = []
    original = echo.STEP_PERCENT.get

    def spy(name, default=None):
        seen.append(name)
        return original(name, default)

    monkeypatch.setattr(echo, "STEP_PERCENT", type("D", (dict,), {"get": staticmethod(spy)})(echo.STEP_PERCENT))
    finished(upload().json()["id"])
    assert seen == service.STEPS


def test_pipeline_failure_is_reported_on_the_job_not_as_a_crash():
    job = finished(upload(data=b"silence").json()["id"])
    assert job["stage"] == "error" and job["error"] == "no speech was heard in that recording"


def test_questions_are_answered_with_citations():
    job_id = upload().json()["id"]
    finished(job_id)
    r = client.post(f"/api/echo/jobs/{job_id}/ask", json={"question": "Who is the project manager?"})
    assert r.status_code == 200 and r.json()["cite"] == ["00:07"]


def test_question_on_unknown_job_is_404():
    assert client.post("/api/echo/jobs/nope/ask", json={"question": "anything?"}).status_code == 404


def test_unknown_job_is_404():
    assert client.get("/api/echo/jobs/nope").status_code == 404


def test_offline_when_the_models_are_not_installed(monkeypatch):
    monkeypatch.setattr(service, "ready", lambda: False)
    r = upload()
    assert r.status_code == 503 and "meeting models" in r.json()["detail"]
    assert client.get("/api/echo/status").json()["ready"] is False


def test_missing_reports_absent_packages(monkeypatch):
    monkeypatch.setattr(service, "NEEDS", ["json", "surely_not_a_module_xyz", "surely_not_a_pkg_xyz.sub"])
    assert service.missing() == ["surely_not_a_module_xyz", "surely_not_a_pkg_xyz.sub"]


def test_rejects_a_file_that_is_not_audio():
    assert upload(name="notes.txt", mime="text/plain").status_code == 415


def test_rejects_an_empty_recording():
    assert upload(data=b"").status_code == 422


def test_extension_is_used_when_the_browser_sends_no_mime_type():
    assert upload(name="call.mp3", mime="application/octet-stream").status_code == 202


def test_old_jobs_are_forgotten():
    echo._jobs.clear()
    for _ in range(echo.MAX_JOBS + 5):
        echo.upload_limit.calls.clear()  # this test is about job storage, not the rate limit
        upload()
    assert len(echo._jobs) <= echo.MAX_JOBS


def test_rate_limit_stops_a_flood_of_uploads():
    codes = [upload().status_code for _ in range(7)]
    assert codes.count(202) == 5  # the limit in the route decorator
    assert codes[-1] == 429
