/** Read bytes from one opened regular file. The byte cap is enforced on
 * actual reads, not merely on metadata: a file may grow during a read.
 * An input symlink is allowed (the operator explicitly selected it);
 * replay entries must be regular, non-symlink files. */
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  type Stats,
} from "node:fs";

export const MAX_ANSWERS_BYTES = 1024 * 1024;
const CHUNK_BYTES = 64 * 1024;

function sameFile(a: Stats, b: Stats) {
  return a.dev === b.dev && a.ino === b.ino;
}
function unchanged(a: Stats, b: Stats) {
  return (
    sameFile(a, b) &&
    a.size === b.size &&
    a.mtimeMs === b.mtimeMs &&
    a.ctimeMs === b.ctimeMs
  );
}

export function readChallengeFile(
  path: string,
  maxBytes: number,
  replay: boolean,
): Buffer {
  const invalid = () => new Error("Expected a bounded regular file");
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) throw invalid();
  // Nonblocking where supported so an unexpected FIFO cannot stall the CLI.
  // O_NOFOLLOW rejects a last-component shortcut on supporting systems.
  const flags =
    constants.O_RDONLY |
    (constants.O_NONBLOCK ?? 0) |
    (replay ? (constants.O_NOFOLLOW ?? 0) : 0);
  const fd = openSync(path, flags);
  try {
    const before = fstatSync(fd);
    if (!before.isFile() || before.size > maxBytes) throw invalid();
    const verifyEntry = () => {
      if (!replay) return;
      // This check happens *after* opening. It is never followed by a path
      // based read. On platforms without O_NOFOLLOW, reject symlinks and a
      // path which no longer identifies this already-open regular file.
      const entry = lstatSync(path);
      if (!entry.isFile() || !sameFile(before, entry)) throw invalid();
    };
    verifyEntry();
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const chunk = Buffer.allocUnsafe(Math.min(CHUNK_BYTES, maxBytes + 1 - total));
      const n = readSync(fd, chunk, 0, chunk.length, null);
      if (n === 0) break;
      total += n;
      if (total > maxBytes) throw invalid();
      chunks.push(chunk.subarray(0, n));
    }
    const after = fstatSync(fd);
    if (!unchanged(before, after) || total !== after.size) throw invalid();
    verifyEntry();
    return Buffer.concat(chunks, total);
  } finally {
    closeSync(fd);
  }
}
