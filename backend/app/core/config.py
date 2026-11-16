"""Settings, read from environment variables or a .env file.

Secrets (API keys) never go in code. You put them in backend/.env, which
git ignores, and this class loads them. On the server you set real
environment variables instead.
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent  # .../backend/app


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "JANIT://SYS API"
    version: str = "0.1.0"
    # Which websites may call this API from a browser (CORS). The Vite dev
    # proxy doesn't need this, but the deployed frontend will.
    # The published site is served from GitHub Pages, which is a different
    # origin from the API, so it has to be named here or the browser blocks
    # every call. Override with CORS_ORIGINS in the environment.
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://jnt-h04.github.io",
    ]
    data_dir: Path = BASE_DIR / "data"

    # LEXICON (book summarizer). Get a free key at https://aistudio.google.com/apikey
    gemini_api_key: str = ""
    # Tried in order. "-latest" names follow Google's current model, so they
    # don't break when an old version is retired.
    gemini_models: list[str] = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-flash-lite-latest"]

    # ECHO (meeting minutes) runs the open-model pipeline in app/echo/engine (faster-whisper,
    # pyannote, Qwen2.5-3B). It needs ~5 GB RAM and HF_TOKEN for pyannote, so a host like a
    # free Oracle VM, not Render's 512 MB. Longer recordings are trimmed to this many seconds:
    # on 2 vCPU the pipeline runs at about real time.
    echo_max_seconds: float = 300.0

    # FRACTURE (crack severity). The Keras model exported to ONNX: same weights,
    # 96 MB instead of 277 MB, and served by ONNX Runtime rather than
    # TensorFlow. Still outside the repo, so the path is a setting.
    crack_model_path: Path = BASE_DIR.parent / "models" / "fracture_resnet50.onnx"
    # Where a host can fetch those weights if they are not on disk yet. They
    # are published as a GitHub release asset, so a fresh container needs no
    # manual upload. Empty locally, where the file is already there.
    crack_model_url: str = ""
    # CORTEX (Alzheimer MRI). Prefers the retrained 3-class checkpoint; the older
    # 4-class one still works (its untrained class is masked out).
    cortex_model_path: Path = BASE_DIR.parent / "models" / "cortex_resnet18_patientsplit.pt"
    # Second opinion: the 4-class ResNet50 trained on the same patient split. Blending
    # the two lifts slice accuracy 58.0% -> 60.2%. The weight was chosen on validation.
    cortex_partner_path: Path = Path(
        "D:/Projects/xai-alzheimer-early-detection/notebooks/best_resnet50_alz_patientsplit.pt"
    )
    cortex_partner_weight: float = 0.6  # share given to the ResNet50
    # CORTEX is switched off for now: its weights live outside the repo and it
    # is the heaviest model to host, so the demo reports itself offline rather
    # than pretending to work. Set CORTEX_ENABLED=true to bring it back.
    cortex_enabled: bool = False
    # Contact form. Render's free tier blocks outgoing SMTP (ports 25/465/587),
    # so mail goes out through Resend's HTTPS API instead. Without a verified
    # domain Resend only delivers to the address the account was opened with,
    # which is all a contact form needs. No key = the page falls back to
    # opening the visitor's own mail app.
    resend_api_key: str = ""
    contact_to: str = "janit.b2006@gmail.com"
    contact_from: str = "Portfolio contact form <onboarding@resend.dev>"
    # Set LOAD_MODELS=false to skip loading the ML models (faster restarts, tests).
    load_models: bool = True


settings = Settings()
