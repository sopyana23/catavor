"""Compare two independently generated, sorted SHA-256 inventories offline."""
import argparse
import json
import re
from pathlib import Path


def records(path):
    previous = ""
    with path.open(encoding="utf-8") as stream:
        for line in stream:
            row = json.loads(line)
            if not isinstance(row, dict):
                raise ValueError
            key, size, digest = (row.get(k) for k in ("key", "bytes", "sha256"))
            if not isinstance(key, str) or key <= previous or not key.strip():
                raise ValueError
            if type(size) is not int or size < 0:
                raise ValueError
            if not isinstance(digest, str) or not re.fullmatch("[a-f0-9]{64}", digest):
                raise ValueError
            previous = key
            yield key, size, digest


def compare(source, restored):
    if source.samefile(restored):
        raise ValueError
    expected, actual = records(source), records(restored)
    left, right = next(expected, None), next(actual, None)
    if left is None:
        raise ValueError
    counts = dict(matched=0, missing=0, extra=0, changed=0)
    while left or right:
        if not right or (left and left[0] < right[0]):
            counts["missing"] += 1
            left = next(expected, None)
        elif not left or right[0] < left[0]:
            counts["extra"] += 1
            right = next(actual, None)
        else:
            counts["matched" if left == right else "changed"] += 1
            left, right = next(expected, None), next(actual, None)
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("restored", type=Path)
    args = parser.parse_args()
    try:
        totals = compare(args.source, args.restored)
    except (ValueError, OSError):
        parser.exit(2, "Invalid, unsorted, duplicate or unreadable inventory.\n")
    print(json.dumps(totals))
    raise SystemExit(1 if totals["missing"] or totals["extra"] or totals["changed"] else 0)
