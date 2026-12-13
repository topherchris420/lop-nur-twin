/** Capture the paired grids for independent rescoring, using only local controller records. */
import { join } from "node:path";
import { ResearchStore } from "../src/rain/autonomy/store.js";
import { deriveState } from "../src/rain/autonomy/state.js";
import { observationAudit } from "../src/bethesda/rain/observationAudit.js";
import { boundAdmission } from "../src/bethesda/rain/record.js";
import { sha256Json } from "../src/rain/sha256.js";

const dir = process.argv[process.argv[1]?.endsWith("run-ts.mjs") ? 3 : 2];
if (!dir) throw new Error("Expected the study directory printed by rain-screen");
function extract(name: string, root: string) {
  const store = new ResearchStore(join(root, name));
  const records = store.records(),
    traces = store.traces();
  const state = deriveState(records, traces.entries);
  if (traces.skipped || records.length !== 22 || state.experiments.length !== 22)
    throw new Error("Incomplete study arm");
  return state.experiments
    .map((e) => {
      const r = records.find((s) => s.record?.record_sha256 === e.record_sha256)?.record;
      if (!e.replay_verified || !r || !r.run || !boundAdmission(r))
        throw new Error("Missing replay or admission");
      const audit = observationAudit(r);
      if (!audit) throw new Error("Missing audit");
      return {
        design: e.design_id,
        digest: sha256Json(audit.candidates),
        deltas: audit.candidates.map((c) => c.deltas),
        native: r.run.per_seed.map((s) => s.delta),
      };
    })
    .sort((a, b) => a.design.localeCompare(b.design, "en"));
}
const baseline = extract("baseline", dir);
if (sha256Json(baseline) !== sha256Json(extract("enhanced", dir)))
  throw new Error("Paired grids disagree");
console.log(JSON.stringify(baseline));
