---
title: JANIT SYS API
emoji: 🛰️
colorFrom: indigo
colorTo: pink
sdk: docker
app_port: 7860
pinned: false
---

# JANIT://SYS — API

The backend for [the portfolio site](https://jnt-h04.github.io/janit-portfolio/): FastAPI, serving the
profile data and the working demos.

| Endpoint | Demo |
| --- | --- |
| `/api/lexicon/*` | Book summarizer — chapter splitting and streamed summaries |
| `/api/fracture/*` | Concrete crack severity, from a fine-tuned ResNet50 |
| `/api/echo/*` | Meeting minutes from a recording |
| `/api/cortex/*` | Alzheimer MRI classifier — switched off in this deployment |
| `/docs` | The full API, browsable |

Source: https://github.com/JNT-h04/janit-portfolio

## ECHO (`Dockerfile.echo`)

`Dockerfile` above is the lean image for Render's free 512 MB. It has no room for ECHO's models,
so there ECHO reports itself offline. `Dockerfile.echo` is the full image with ECHO inside this API
(`app/echo/engine`, a copy of the ECHO project's `echo/` package made by
`backend/scripts/sync_echo_engine.py`):

faster-whisper small → pyannote 3.1 → word-level alignment → Qwen2.5-3B (llama.cpp) with every
name, role, decision and action item checked against the transcript → LangChain hybrid retrieval.

| Measured (5 min of real meeting audio, 2 threads) | |
|---|---|
| Peak memory | 3.8 GB in use, 5.6 GB committed |
| Time | 313 s (about real time); a 2-minute clip took 151 s through this API, first-load included |

So it needs a host with **~6 GB of RAM**. It cannot run on Render's free tier (512 MB; this API
already idles at ~505 MB there). Options:

- Hugging Face Docker Space on CPU Basic (2 vCPU, 16 GB): no hourly cost, but creating a Docker
  Space needs a PRO plan ($9/month) for personal accounts.
- Any VM with Docker, e.g. Oracle Cloud Always Free (Ampere ARM, up to 2 cores / 12 GB; card needed
  at sign-up).

Build context is `backend/` plus these files (`requirements-*.txt`, `fetch_echo_models.py`,
`weights/`). Secrets: `HF_TOKEN` (an account that accepted the pyannote/speaker-diarization-3.1
terms) and, for LEXICON, `GEMINI_API_KEY`.

API: a job reports the pipeline `step` it is on; `minutes` carries `speakers` (with the evidence
for each name), `open_questions`, and the `[mm:ss]` of every decision and action item
(`decisions_at`, `actions_at`); `POST /api/echo/jobs/{id}/ask` answers questions about the meeting
with the times of the lines it used.
