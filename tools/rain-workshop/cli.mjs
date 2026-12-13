// SPDX-License-Identifier: Apache-2.0

import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { replay } from "./instrument.mjs";
import { runWorkshop } from "./challenge.mjs";

async function localJson(path) {
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const { size, mode } = await handle.stat();
    if ((mode & 0o170000) !== 0o100000 || size > 512_000) {
      throw new RangeError("Only regular JSON files up to 512,000 bytes are supported");
    }
    const buffer = Buffer.alloc(size);
    const { bytesRead } = await handle.read(buffer, 0, size, 0);
    if (bytesRead !== size || (await handle.stat()).size !== size) {
      throw new Error("File changed while reading");
    }
    return JSON.parse(buffer.toString("utf8"));
  } finally {
    await handle.close();
  }
}

try {
  const [action, ...args] = process.argv.slice(2);
  let output;
  if ((action === "challenge" || action === "summary") && !args.length) {
    output = runWorkshop();
    if (action === "summary") {
      for (const row of output.results) {
        delete row.development.observed;
        delete row.challenge.observed;
      }
    }
  } else if (action === "read" && args.length === 2) {
    const [proposal, trace] = await Promise.all(args.map(localJson));
    output = replay(proposal, trace);
  } else {
    throw new Error("Use summary, challenge, or read <proposal.json> <trace.json>");
  }
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
