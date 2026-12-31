/** Private handoff from experiments/crosslab/bench. Check the plan and the
 * summary without loading samples. Source and operator remain self-declared. */
import { parseIndependentJson } from "../../rain/curiosity/independent";
import { fields, integer, requireValue } from "../../rain/curiosity/protocol";
import { sha256Json } from "../../rain/sha256";
import { SHA256 } from "./contracts";

const method =
  "Apply gain * value + offset. Report count, duration, gap range, minimum, maximum, sample mean and root mean square. No time weighting.";
const label = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/;
const fixed = /^[+-]?[0-9]{1,12}(?:\.[0-9]{1,12})?$/;

// Python writes decimal strings rounded to 15 significant digits. Keep them
// verbatim for the seal. Use numbers only for basic consistency checks.
function decimal(value: unknown): asserts value is string {
  requireValue(
    typeof value === "string" &&
      /^-?(0|[1-9]\d{0,14})(\.\d{1,20})?(e[+-]\d{1,2})?$/.test(value),
  );
  const digits = value.split("e")[0]!.replace(/[-.]/g, "").replace(/^0+/, "");
  const size = Math.abs(Number(value));
  requireValue(
    value === "0" || (digits.length <= 15 && size >= 1e-29 && size <= 1e24 + 1e12),
  );
}

function statistics(value: unknown) {
  fields(value, [
    "count",
    "duration_s",
    "min_gap_s",
    "max_gap_s",
    "min",
    "max",
    "mean",
    "rms",
  ]);
  const { count, duration_s, min_gap_s, max_gap_s, min, max, mean, rms } = value;
  integer(count, 100000, 2);
  decimal(duration_s);
  decimal(min_gap_s);
  decimal(max_gap_s);
  decimal(min);
  decimal(max);
  decimal(mean);
  decimal(rms);
  const shortestSpan = Number(min_gap_s) * (count - 2) + Number(max_gap_s);
  const longestSpan = Number(max_gap_s) * (count - 2) + Number(min_gap_s);
  // Each statistic was rounded independently. Allow for the last decimal.
  const margin = 1 + 1e-13;
  requireValue(
    Number(min_gap_s) >= 1e-12 &&
      Number(min_gap_s) <= Number(max_gap_s) &&
      Number(max_gap_s) <= Number(duration_s) &&
      Number(duration_s) <= 1e12 &&
      Number(duration_s) * margin >= shortestSpan &&
      Number(duration_s) <= longestSpan * margin &&
      Number(min) <= Number(mean) &&
      Number(mean) <= Number(max) &&
      Number(rms) >= Math.abs(Number(mean)) &&
      Number(rms) <= Math.max(Math.abs(Number(min)), Math.abs(Number(max))),
  );
  return { count, duration_s, min_gap_s, max_gap_s, min, max, mean, rms };
}

export function readInstrumentSummary(json: string, expectedRound: string) {
  requireValue(
    typeof json === "string" &&
      json.length <= 8192 &&
      new TextEncoder().encode(json).length <= 8192,
  );
  const input = parseIndependentJson(json);
  fields(input, [
    "schema",
    "round_digest",
    "csv_digest",
    "plan_digest",
    "source",
    "kind",
    "unit",
    "source_id",
    "gain",
    "offset",
    "calibration",
    "method",
    "operator",
    "stats",
    "source_verified",
    "identity_verified",
    "authorizes_execution",
    "digest",
  ]);
  const {
    round_digest,
    csv_digest,
    plan_digest,
    source,
    kind,
    unit,
    source_id,
    gain,
    offset,
    calibration,
    operator,
    digest,
  } = input;
  requireValue(
    input.schema === "rain-instrument-summary/v1" &&
      input.method === method &&
      input.source_verified === false &&
      input.identity_verified === false &&
      input.authorizes_execution === false &&
      typeof round_digest === "string" &&
      SHA256.test(round_digest) &&
      round_digest === expectedRound &&
      typeof csv_digest === "string" &&
      SHA256.test(csv_digest) &&
      (source === "synthetic" || source === "recorded") &&
      ((kind === "accelerometer" && (unit === "m/s2" || unit === "g")) ||
        (kind === "microphone" && (unit === "Pa" || unit === "FS"))) &&
      typeof source_id === "string" &&
      label.test(source_id) &&
      typeof operator === "string" &&
      label.test(operator) &&
      typeof gain === "string" &&
      fixed.test(gain) &&
      Number(gain) !== 0 &&
      typeof offset === "string" &&
      fixed.test(offset) &&
      typeof calibration === "string" &&
      calibration.trim() === calibration &&
      /^[^\p{C}\p{Zl}\p{Zp}]{1,300}$/u.test(calibration) &&
      !/[^\S ]/u.test(calibration),
  );
  const common = {
    round_digest,
    csv_digest,
    source,
    kind,
    unit,
    source_id,
    gain,
    offset,
    calibration,
    method,
    authorizes_execution: false,
  } as const;
  requireValue(
    plan_digest === sha256Json({ schema: "rain-instrument-plan/v1", ...common }),
  );
  const body = {
    schema: "rain-instrument-summary/v1",
    ...common,
    plan_digest,
    operator,
    stats: statistics(input.stats),
    source_verified: false,
    identity_verified: false,
  } as const;
  requireValue(digest === sha256Json(body));
  return { ...body, digest };
}
export type InstrumentSummary = ReturnType<typeof readInstrumentSummary>;
