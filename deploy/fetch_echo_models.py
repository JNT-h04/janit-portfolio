"""Bake ECHO's ungated models into the image (~3 GB), so a fresh container doesn't download them.
pyannote is gated: it downloads at start-up with the HF_TOKEN secret."""
from huggingface_hub import hf_hub_download, snapshot_download

snapshot_download("Systran/faster-whisper-small")
snapshot_download("sentence-transformers/all-MiniLM-L6-v2",
                  ignore_patterns=["*.bin", "*.h5", "*.ot", "onnx/*", "openvino/*", "*.msgpack"])
hf_hub_download("Qwen/Qwen2.5-3B-Instruct-GGUF", "qwen2.5-3b-instruct-q4_k_m.gguf")
print("ECHO models baked in", flush=True)
