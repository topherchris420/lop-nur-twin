/** Read one user-selected offline replay record through a single pinned file
 * descriptor. Never stat a path and then reopen it, since an adjacent writer
 * could swap the path between validation and reading (TOCTOU).
 *
 * The content limit is enforced on bytes read as well as fstat: a file can
 * grow while its already-open descriptor is being consumed. */
import { closeSync, fstatSync, openSync, readSync } from "node:fs";

export const MAX_RECORD_BYTES = 8 * 1024 * 1024;
const CHUNK_BYTES = 64 * 1024;
const INVALID_RECORD = "Expected a record of at most 8 MiB";

export function readBoundedRecord(path: string): string {
  const fd = openSync(path, "r");
  try {
    const metadata = fstatSync(fd);
    if (!metadata.isFile() || metadata.size > MAX_RECORD_BYTES)
      throw new Error(INVALID_RECORD);

    const chunks: Buffer[] = [];
    let bytesRead = 0;
    for (;;) {
      // One byte beyond the limit distinguishes a valid 8-MiB file from an
      // oversized one without ever buffering an unbounded file.
      const chunk = Buffer.allocUnsafe(
        Math.min(CHUNK_BYTES, MAX_RECORD_BYTES + 1 - bytesRead),
      );
      const count = readSync(fd, chunk, 0, chunk.length, null);
      if (count === 0) return Buffer.concat(chunks, bytesRead).toString("utf8");
      bytesRead += count;
      if (bytesRead > MAX_RECORD_BYTES) throw new Error(INVALID_RECORD);
      chunks.push(chunk.subarray(0, count));
    }
  } finally {
    closeSync(fd);
  }
}
