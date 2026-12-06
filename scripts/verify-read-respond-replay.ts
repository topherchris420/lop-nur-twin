import { openSync, readSync, closeSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { fitDecoder, MODEL } from "../src/bethesda/readRespond/model";
import {
  makePairedReplay,
  REPLAY_SCHEMA,
} from "../src/bethesda/readRespond/pairedReplay";

function verify(file: string) {
  // A normal export is under 12 KiB. Bound reads even for oversized inputs.
  const bytes = Buffer.alloc(64 * 1024 + 1);
  const fd = openSync(file, "r");
  let count = 0;
  try {
    while (count < bytes.length) {
      const read = readSync(fd, bytes, count, bytes.length - count, null);
      if (read === 0) break;
      count += read;
    }
  } finally {
    closeSync(fd);
  }
  if (count === bytes.length) throw new Error("Replay exceeds 64 KiB");
  const data: unknown = JSON.parse(bytes.toString("utf8", 0, count));
  if (!data || typeof data !== "object") throw new Error("Expected a replay object");
  const { schema, model, seed, rule } = data as Record<string, unknown>;
  if (schema !== REPLAY_SCHEMA || model !== MODEL)
    throw new Error("Unsupported replay version");
  if (typeof seed !== "number" || (rule !== "pulse" && rule !== "feedback")) {
    throw new Error("Invalid seed or pulse rule");
  }
  const expected = makePairedReplay(seed, rule, fitDecoder().threshold);
  if (!isDeepStrictEqual(data, expected))
    throw new Error("Replay differs from offline recomputation");
  console.log(
    `Verified seed ${seed} (${rule}): all samples, decoder prediction and both outcomes match.`,
  );
}

try {
  const file = process.argv[3];
  if (!file || process.argv.length !== 4)
    throw new Error("Pass one downloaded replay JSON file");
  verify(file);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
