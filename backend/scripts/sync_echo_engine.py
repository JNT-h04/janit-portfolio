"""Copy the ECHO pipeline from the echo project into app/echo/engine.

The pipeline is developed and evaluated there (D:\Projects\echo, package echo/); this backend
serves the same code. Run after changing it there:

    python scripts/sync_echo_engine.py [path/to/echo/echo]
"""
import re
import sys
from pathlib import Path

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(r"D:\Projects\echo\echo")
DST = Path(__file__).resolve().parents[1] / "app" / "echo" / "engine"
FILES = ["text.py", "address.py", "speakers.py", "minutes.py", "rag.py", "llm.py", "models.py", "pipeline.py"]

DST.mkdir(parents=True, exist_ok=True)
(DST / "__init__.py").write_text('"""The ECHO pipeline, copied from the echo project (echo/) by '
                                 'scripts/sync_echo_engine.py. Edit it there, not here."""\n', encoding="utf8", newline="\n")
for name in FILES:
    code = (SRC / name).read_text(encoding="utf8")
    code = re.sub(r"^(\s*)from echo\.(\w+) import", r"\1from .\2 import", code, flags=re.M)
    code = re.sub(r"^(\s*)from echo import", r"\1from . import", code, flags=re.M)
    assert "from echo" not in code and "import echo" not in code, name
    (DST / name).write_text(code, encoding="utf8", newline="\n")
    print("synced", name)
