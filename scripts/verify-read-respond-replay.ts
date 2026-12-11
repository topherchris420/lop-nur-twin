import { openSync, readSync, closeSync } from "node:fs";
import { REPLAY_BYTES, verifyReplay } from "../src/bethesda/readRespond/verifyReplay";

function verify(file: string) {
  // A normal export is under 12 KiB. Bound reads even for oversized inputs.
  const bytes = Buffer.alloc(REPLAY_BYTES + 1);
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
  const { seed, rule } = verifyReplay(bytes.subarray(0, count));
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
