"""Compare sorted SHA-256 inventories or two immutable media snapshots offline."""
import argparse
import hashlib
import json
import os
import re
import stat
import tempfile
from pathlib import Path


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError
    return fields


def records(path):
    previous = ""
    with path.open(encoding="utf-8") as stream:
        for line in stream:
            row = json.loads(line, object_pairs_hook=unique_fields)
            if not isinstance(row, dict) or set(row) != {"key", "bytes", "sha256"}:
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


def snapshot(path):
    # os.walk must propagate read errors. Skipping a folder could hide missing data.
    def fail(error):
        raise error

    if path.is_symlink():
        raise ValueError
    entries = {}
    for name, prefix in (("storage", ""), ("private_storage", "private/")):
        root = path / name
        if root.is_symlink() or not root.is_dir():
            raise ValueError
        for folder, dirs, files in os.walk(root, onerror=fail):
            if any(d.startswith(".catavor-upload-") or (Path(folder) / d).is_symlink() for d in dirs):
                raise ValueError
            for item in files:
                file = Path(folder) / item
                info = file.lstat()
                if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                    raise ValueError
                if item.endswith(".fiber.gz") or item.startswith(".catavor-upload-"):
                    continue
                key = prefix + file.relative_to(root).as_posix()
                if key in entries or (not prefix and key.startswith("private/")):
                    raise ValueError
                entries[key] = file
    for key, file in sorted(entries.items()):
        with file.open("rb") as stream:
            before = os.fstat(stream.fileno())
            digest = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
            after = os.fstat(stream.fileno())
            if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
                raise ValueError
        yield key, after.st_size, digest.hexdigest()


def archive_only(index, expected_digest, copy, reader):
    """Verify the index and every excluded object against a separate recovery copy."""
    raw = index.read_bytes()
    if hashlib.sha256(raw).hexdigest() != expected_digest:
        raise ValueError
    doc = json.loads(raw, object_pairs_hook=unique_fields)
    if (not isinstance(doc, dict) or doc.get("version") != 1 or
            doc.get("classification") != "archive-only-no-automatic-publication" or
            not isinstance(doc.get("objects"), list) or not doc["objects"]):
        raise ValueError
    pending = {}
    for item in doc["objects"]:
        if not isinstance(item, dict) or type(item.get("bytes")) is not int:
            raise ValueError
        identifier = item.get("object_id")
        if not isinstance(identifier, str) or identifier in pending:
            raise ValueError
        pending[identifier] = (item["bytes"], item.get("sha256"), item.get("scope"))
    archived = {}
    for key, size, digest in reader(copy):
        meta = pending.pop(hashlib.sha256(key.encode()).hexdigest(), None)
        if meta is None:
            continue
        if meta != (size, digest, "private" if key.startswith("private/") else "public"):
            raise ValueError
        archived[key] = (size, digest)
    if pending:
        raise ValueError
    return archived


def compare(source, restored, reader=records, retry=None, archived=None):
    if source.samefile(restored):
        raise ValueError
    expected, actual = reader(source), reader(restored)
    left, right = next(expected, None), next(actual, None)
    if left is None:
        raise ValueError
    counts = dict(matched=0, missing=0, extra=0, changed=0)
    if archived:
        counts["archived_only"] = 0
    while left or right:
        if archived and right and right[0] in archived:
            raise ValueError  # An archive-only object reappeared in active storage.
        if not right or (left and left[0] < right[0]):
            if archived and left[0] in archived:
                if archived.pop(left[0]) != left[1:]:
                    raise ValueError
                counts["archived_only"] += 1
                left = next(expected, None)
                continue
            if retry is not None:
                retry.append((left[0], "missing"))
            counts["missing"] += 1
            left = next(expected, None)
        elif not left or right[0] < left[0]:
            counts["extra"] += 1
            right = next(actual, None)
        else:
            if left != right and retry is not None:
                retry.append((left[0], "changed"))
            counts["matched" if left == right else "changed"] += 1
            left, right = next(expected, None), next(actual, None)
    if archived:
        raise ValueError
    return counts


def write_plan(path, retry):
    # Publish only the complete list. link() cannot overwrite an earlier plan.
    out = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False)
    try:
        with out:
            for key, reason in retry:
                identifier = hashlib.sha256(key.encode()).hexdigest()
                print(json.dumps(dict(object_id=identifier, reason=reason)), file=out)
            out.flush()
            os.fsync(out.fileno())
        os.link(out.name, path)
    finally:
        os.unlink(out.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("restored", type=Path)
    parser.add_argument("--trees", action="store_true",
                        help="Each directory contains storage/ and private_storage/")
    parser.add_argument("--retry-plan", type=Path,
                        help="Create a new private JSONL list of missing/changed object IDs only")
    parser.add_argument("--archive-index", type=Path, help="Decrypted reconciliation index")
    parser.add_argument("--index-sha256", help="Trusted SHA-256 of the decrypted index")
    parser.add_argument("--archive-copy", type=Path, help="Independent restored tree or inventory")
    args = parser.parse_args()
    try:
        retry = [] if args.retry_plan else None
        roots = [args.source, args.restored]
        reader = snapshot if args.trees else records
        archived = None
        proof = (args.archive_index, args.index_sha256, args.archive_copy)
        if any(arg is not None for arg in proof):
            if not all(proof) or any(args.archive_copy.samefile(root) for root in roots):
                raise ValueError
            archived = archive_only(*proof, reader)
            roots.append(args.archive_copy)
        if args.retry_plan and args.trees:
            if any(root.resolve() in args.retry_plan.resolve().parents for root in roots):
                raise ValueError
        totals = compare(args.source, args.restored, reader, retry, archived)
        if args.retry_plan:
            write_plan(args.retry_plan, retry)
    except (ValueError, OSError):
        parser.exit(2, "Invalid inventory, unreadable snapshot or unavailable plan output.\n")
    print(json.dumps(totals))
    raise SystemExit(1 if totals["missing"] or totals["extra"] or totals["changed"] else 0)
