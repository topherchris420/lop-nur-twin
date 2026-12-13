/** Same entry point in Node and Chromium. Only a successfully replayed
 * record can be used to generate a diagnostic. */
import { observationAudit } from "../src/bethesda/rain/observationAudit.js";
import type { ExperimentRecord } from "../src/bethesda/rain/record.js";
import { verifyRecordSync } from "../src/bethesda/rain/replay.js";

export function auditRecord(text: string) {
  const raw: unknown = JSON.parse(text);
  const verification = verifyRecordSync(raw);
  if (!verification.ok) {
    const failures = verification.checks
      .filter((check) => !check.ok)
      .map((check) => check.id);
    throw new Error(
      "Replay refused this record (" +
        failures.join(", ") +
        "). Check the source build and runtime version. For browser exports use Verify by replay in the original browser, or --chromium with a matching PUPPETEER_EXECUTABLE_PATH.",
    );
  }
  const result = observationAudit(raw as ExperimentRecord);
  if (!result)
    throw new Error("A completed experiment with matched initial states is required");
  return result;
}
