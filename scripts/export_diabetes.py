"""Export scikit-learn's bundled diabetes dataset to a static CSV.

Run once locally (scikit-learn is a dev-only dependency; the browser never
imports it). The output feeds the web app's dataset-explorer page, which
fetches the resulting CSV at runtime.

Usage:
    python scripts/export_diabetes.py
"""

import csv
from pathlib import Path

from sklearn.datasets import load_diabetes

OUTPUT_PATH = Path(__file__).resolve().parent.parent / "web" / "public" / "data" / "diabetes.csv"


def main() -> None:
    dataset = load_diabetes(as_frame=True)
    columns = list(dataset.feature_names) + ["target"]
    frame = dataset.frame[columns]

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", newline="") as f:
        # Force LF line endings: csv.writer defaults to CRLF, which would
        # leave a trailing "\r" on the last header cell ("target\r") and
        # break exact string matching against it in the TS parser.
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(columns)
        writer.writerows(frame.itertuples(index=False, name=None))

    print(f"Wrote {len(frame)} rows to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
