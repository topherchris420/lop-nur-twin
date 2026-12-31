"""Review one existing sensor export offline. No acquisition or device access."""
import argparse
import csv
from decimal import Decimal, Context, localcontext
from hashlib import sha256
import io
import json
import os
from pathlib import Path
import re
import stat

MAX_BYTES = 4 * 1024 * 1024
MAX_ROWS = 100_000
UNITS = {"accelerometer": ("m/s2", "g"), "microphone": ("Pa", "FS")}
SOURCES = ("recorded", "synthetic")
DIGEST = re.compile(r"[a-f0-9]{64}")
LABEL = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}")
NUMBER = re.compile(r"[+-]?[0-9]{1,12}(?:\.[0-9]{1,12})?")
FIELDS = ("round_digest", "csv_digest", "kind", "source", "source_id", "unit",
          "gain", "offset", "calibration")
METHOD = (
    "Apply gain * value + offset. Report count, duration, gap range, minimum, "
    "maximum, sample mean and root mean square. No time weighting."
)


def canonical(record):
    return json.dumps(record, sort_keys=True, ensure_ascii=False, allow_nan=False,
                      separators=(",", ":")).encode("utf-8")


def seal(record):
    return {**record, "digest": sha256(canonical(record)).hexdigest()}


def plan(**inputs):
    if set(inputs) != set(FIELDS) or not all(isinstance(v, str) for v in inputs.values()):
        raise ValueError("Expected exactly the plan inputs as strings")
    if not all(DIGEST.fullmatch(inputs[k]) for k in ("round_digest", "csv_digest")):
        raise ValueError("Supply full lowercase SHA-256 digests")
    if inputs["unit"] not in UNITS.get(inputs["kind"], ()):
        raise ValueError("Unsupported sensor or calibrated unit")
    if inputs["source"] not in SOURCES or not LABEL.fullmatch(inputs["source_id"]):
        raise ValueError("Declare the source and a short local source label")
    note = inputs["calibration"]
    if not (1 <= len(note) <= 300 and note.isprintable() and note.strip() == note):
        raise ValueError("Describe the calibration on one line of up to 300 characters")
    if (not NUMBER.fullmatch(inputs["gain"]) or not Decimal(inputs["gain"])
            or not NUMBER.fullmatch(inputs["offset"])):
        raise ValueError("Supply a nonzero gain and an offset as fixed-point decimals")
    return seal({"schema": "rain-instrument-plan/v1", **inputs, "method": METHOD,
                 "authorizes_execution": False})


def bounded_read(path, limit):
    if not stat.S_ISREG(Path(path).lstat().st_mode):
        raise ValueError("Expected a regular local file")
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    with os.fdopen(os.open(path, flags), "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size > limit:
            raise ValueError("Invalid or oversized input")
        data = stream.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Oversized input")
        return data


def unique_fields(pairs):
    record = dict(pairs)
    if len(record) != len(pairs):
        raise ValueError("Duplicate plan field")
    return record


def read_plan(path):
    record = json.loads(bounded_read(path, 8192).decode("utf-8"), object_pairs_hook=unique_fields)
    if not isinstance(record, dict):
        raise ValueError("Expected a plan object")
    expected = plan(**{k: record.get(k) for k in FIELDS})
    if canonical(record) != canonical(expected):
        raise ValueError("Plan contents or digest do not match")
    return expected


def _summarize(data, gain, offset):
    rows = csv.reader(io.StringIO(data.decode("utf-8"), newline=""), strict=True)
    if next(rows, None) != ["time_s", "value"]:
        raise ValueError("Expected CSV header time_s,value")
    # 24 digits per operand, 96 for squared products, plus sums and carries.
    with localcontext(Context(prec=110)):
        count = 0
        total = squares = Decimal(0)
        for count, row in enumerate(rows, 1):
            if count > MAX_ROWS:
                raise ValueError("Too many samples")
            if len(row) != 2 or not all(NUMBER.fullmatch(cell) for cell in row):
                raise ValueError(f"Expected two fixed-point decimals at row {count + 1}")
            time, value = map(Decimal, row)
            y = gain * value + offset
            if time < 0 or (count > 1 and time <= previous):
                raise ValueError("Times must be nonnegative and strictly increasing")
            if count == 1:
                start = time
                low = high = y
            else:
                gap = time - previous
                min_gap = gap if count == 2 else min(min_gap, gap)
                max_gap = gap if count == 2 else max(max_gap, gap)
                low, high = min(low, y), max(high, y)
            previous = time
            total += y
            squares += y * y
        if count < 2:
            raise ValueError("At least two samples required")

        def decimal_text(number):
            return format(number.normalize(), ".15g") if number else "0"

        return {
            "count": count,
            "duration_s": decimal_text(previous - start),
            "min_gap_s": decimal_text(min_gap),
            "max_gap_s": decimal_text(max_gap),
            "min": decimal_text(low),
            "max": decimal_text(high),
            "mean": decimal_text(total / count),
            "rms": decimal_text((squares / count).sqrt()),
        }


def import_samples(plan_path, csv_path, *, reviewed, approve, operator):
    reviewed_plan = read_plan(plan_path)
    if reviewed is not True or approve != reviewed_plan["digest"]:
        raise ValueError("Review and explicitly approve the exact plan digest before import")
    if not isinstance(operator, str) or not LABEL.fullmatch(operator):
        raise ValueError("Use a short operator role label")
    data = bounded_read(csv_path, MAX_BYTES)
    if sha256(data).hexdigest() != reviewed_plan["csv_digest"]:
        raise ValueError("CSV bytes differ from the reviewed plan")
    inputs = {k: reviewed_plan[k] for k in FIELDS}
    stats = _summarize(data, Decimal(inputs["gain"]), Decimal(inputs["offset"]))
    return seal({
        "schema": "rain-instrument-summary/v1",
        **inputs,
        "plan_digest": approve,
        "method": METHOD,
        "operator": operator,
        "stats": stats,
        "source_verified": False,
        "identity_verified": False,
        "authorizes_execution": False,
    })


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    commands = parser.add_subparsers(required=True, dest="command")
    prepare = commands.add_parser("plan", allow_abbrev=False)
    for key in FIELDS:
        prepare.add_argument("--" + key.replace("_", "-"), required=True)
    ingest = commands.add_parser("import", allow_abbrev=False)
    for key in ("plan", "csv", "operator", "approve"):
        ingest.add_argument("--" + key, required=True)
    ingest.add_argument("--reviewed", action="store_true", required=True)
    for command in (prepare, ingest):
        command.add_argument("--out", required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "plan":
            result = plan(**{key: getattr(args, key) for key in FIELDS})
        else:
            result = import_samples(args.plan, args.csv, reviewed=args.reviewed,
                                    approve=args.approve, operator=args.operator)
        with os.fdopen(os.open(args.out, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb") as out:
            out.write(canonical(result) + b"\n")
        print(result["digest"])
    except (ValueError, OSError, csv.Error, RecursionError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
