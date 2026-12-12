import { fitDecoder, MODEL } from "./model";
import { makePairedReplay, REPLAY_SCHEMA } from "./pairedReplay";

export const REPLAY_BYTES = 64 * 1024;

// Traverse only the known, shallow recomputation. Untrusted JSON may be
// deeply nested or contain extra keys. Object key order is immaterial.
function sameJson(actual: unknown, expected: unknown): boolean {
  if (Object.is(actual, expected)) return true;
  if (
    !actual ||
    !expected ||
    typeof actual !== "object" ||
    typeof expected !== "object" ||
    Array.isArray(actual) !== Array.isArray(expected)
  )
    return false;
  const keys = Object.keys(expected);
  return (
    Object.keys(actual).length === keys.length &&
    keys.every(
      (k) =>
        Object.hasOwn(actual, k) &&
        sameJson(
          (actual as Record<string, unknown>)[k],
          (expected as Record<string, unknown>)[k],
        ),
    )
  );
}

/** Return only regenerated data, never the file's claims or labels. */
export function verifyReplay(bytes: Uint8Array) {
  if (bytes.byteLength > REPLAY_BYTES) throw new Error("Replay exceeds 64 KiB");
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error("Expected a UTF-8 JSON replay");
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new Error("Expected a replay object");
  const { schema, model, seed, rule } = data as Record<string, unknown>;
  if (schema !== REPLAY_SCHEMA || model !== MODEL)
    throw new Error("Unsupported replay version");
  if (typeof seed !== "number" || (rule !== "pulse" && rule !== "feedback"))
    throw new Error("Invalid seed or pulse rule");
  const expected = makePairedReplay(seed, rule, fitDecoder().threshold);
  if (!sameJson(data, expected))
    throw new Error("Replay differs from offline recomputation");
  return expected;
}
