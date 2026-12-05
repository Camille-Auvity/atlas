"""Cut the part of MNIST that the site ships: handwritten digits, 28 x 28.

Run once locally; unlike the other assets, the result is committed, so that
neither the visitor nor CI has to reach a third-party server. The draw is
seeded and the archive carries no timestamp: the same input gives the same
file.

Source: MNIST, Yann LeCun and Corinna Cortes, derived from NIST data, under
CC BY-SA 3.0 (see web/public/data/mnist.LICENSE.txt).

Usage:
    python scripts/export_mnist.py [path/to/mnist.npz]

The default path is where Keras keeps its copy.

Layout of the unpacked bytes: two little-endian uint32 (number of training
and of test images), the training labels, the test labels, then the training
and the test images, one byte a pixel, line by line.
"""

import gzip
import struct
import sys
from pathlib import Path

import numpy as np

OUTPUT_PATH = Path(__file__).resolve().parent.parent / "web" / "public" / "data" / "mnist.bin"
PER_DIGIT = {"train": 500, "test": 100}


def draw(images: np.ndarray, labels: np.ndarray, per_digit: int, rng: np.random.Generator):
    """As many of each digit, in a random order."""
    chosen = np.concatenate(
        [rng.permutation(np.flatnonzero(labels == digit))[:per_digit] for digit in range(10)]
    )
    chosen = rng.permutation(chosen)
    return images[chosen], labels[chosen].astype(np.uint8)


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / ".keras" / "datasets" / "mnist.npz"
    rng = np.random.default_rng(1)
    with np.load(source) as data:
        train_images, train_labels = draw(data["x_train"], data["y_train"], PER_DIGIT["train"], rng)
        test_images, test_labels = draw(data["x_test"], data["y_test"], PER_DIGIT["test"], rng)

    raw = b"".join([
        struct.pack("<II", len(train_labels), len(test_labels)),
        train_labels.tobytes(),
        test_labels.tobytes(),
        train_images.tobytes(),
        test_images.tobytes(),
    ])
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_bytes(gzip.compress(raw, 9, mtime=0))
    print(f"{OUTPUT_PATH}: {OUTPUT_PATH.stat().st_size} bytes")


if __name__ == "__main__":
    main()
