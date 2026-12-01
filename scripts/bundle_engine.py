"""Bundle the regularization engine's Python sources for the browser.

Zips `engine/regularization/`'s `.py` sources (excluding `tests/` and
`__pycache__/`) into `web/public/engine/regularization.zip`, preserving
each file's path relative to the repository root (`engine/regularization/
ridge.py`, etc.) so that once the Pyodide worker extracts the archive and
adds the extraction directory to `sys.path`, `engine.regularization.*`
imports resolve exactly as they do under pytest.

Mirrors Argus's `scripts/export_static.py` packaging of `qplat` into
`engine/argus.zip` (same relative-to-root arcnames, same plain `zipfile`
approach).

Usage:
    python scripts/bundle_engine.py
"""

from __future__ import annotations

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "engine" / "regularization"
OUTPUT_PATH = ROOT / "web" / "public" / "engine" / "regularization.zip"

EXCLUDED_DIR_NAMES = {"tests", "__pycache__"}


def _is_excluded(path: Path) -> bool:
    """True if any directory component between SOURCE_DIR and the file is excluded."""
    parts = path.relative_to(SOURCE_DIR).parts[:-1]
    return any(part in EXCLUDED_DIR_NAMES for part in parts)


def main() -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    files = sorted(f for f in SOURCE_DIR.rglob("*.py") if not _is_excluded(f))

    with zipfile.ZipFile(OUTPUT_PATH, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(f, f.relative_to(ROOT))

    print(f"Wrote {len(files)} files to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
