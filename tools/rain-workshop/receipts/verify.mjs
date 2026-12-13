// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { exact, replay } from "./instrument.mjs";

try {
  const chunks = [];
  let length = 0;
  for await (const chunk of process.stdin) {
    length += chunk.length;
    if (length > 512_000) throw new RangeError("Kit exceeds 512,000 bytes");
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const kit = JSON.parse(bytes.toString("utf8"));
  if (
    !exact(kit, ["schema", "scope", "assumption", "proposal", "traces"]) ||
    kit.schema !== 1 ||
    typeof kit.scope !== "string" ||
    typeof kit.assumption !== "string" ||
    !Array.isArray(kit.traces) ||
    kit.traces.length < 1 ||
    kit.traces.length > 16
  )
    throw new TypeError("Invalid kit");
  const seen = new Set();
  for (const trial of kit.traces) {
    if (
      !exact(trial, ["id", "frames", "expected"]) ||
      typeof trial.id !== "string" ||
      !/^[a-z0-9-]{1,36}$/.test(trial.id) ||
      seen.has(trial.id)
    )
      throw new TypeError("Invalid or duplicated trace");
    seen.add(trial.id);
    if (!isDeepStrictEqual(replay(kit.proposal, trial.frames), trial.expected)) {
      throw new Error(`Replay differs for ${trial.id}`);
    }
  }
  const digest = createHash("sha256").update(bytes).digest("hex");
  console.log(
    `Replayed ${seen.size} traces. Kit SHA-256: ${digest}. Not an attestation or approval.`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
