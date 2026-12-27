/** Read-only comparison slip. Never includes inputs, reference answers,
 * transcripts, grants, identities or prose supplied by a participant. */
import { sha256Json } from "../../rain/sha256.js";
import { checked, closed, type Formation } from "./studioProtocol.js";
export const teamProtocol =
  "da59e6d099799e18abead5473201ed1f65941d47e4b7db91cc867af0504286de";
export const pairCount = 24;
const bit = { type: "boolean" };
const count = (maximum: number) => ({ type: "integer", minimum: 0, maximum });
const arm = closed({
  incomplete: bit,
  supported: bit,
  abstained: bit,
  falseFinal: bit,
  regression: bit,
  usefulDisagreement: bit,
  disagreements: count(8),
  falsePosts: count(8),
  posts: count(8),
  bytes: count(200000),
  reserved: count(131072),
  reported: count(131072),
  reassigned: bit,
});
const schema = closed({
  schema: { const: "rain-organization-summary/v1" },
  protocol: { const: teamProtocol },
  commit: { type: "string", pattern: "^[0-9a-f]{40}$" },
  generation: { enum: ["scripted", "model"] },
  pairs: {
    type: "array",
    minItems: pairCount,
    maxItems: pairCount,
    items: closed({ matched: bit, fixed: arm, flexible: arm }),
  },
  sha256: { type: "string", pattern: "^[a-f0-9]{64}$" },
});
export type ArmSummary = {
  incomplete: boolean;
  supported: boolean;
  abstained: boolean;
  falseFinal: boolean;
  regression: boolean;
  usefulDisagreement: boolean;
  disagreements: number;
  falsePosts: number;
  posts: number;
  bytes: number;
  reserved: number;
  reported: number;
  reassigned: boolean;
};
export type TeamReport = {
  schema: "rain-organization-summary/v1";
  protocol: string;
  commit: string;
  generation: "scripted" | "model";
  pairs: ({ matched: boolean } & Record<Formation, ArmSummary>)[];
  sha256: string;
};
export function checkedReport(input: unknown) {
  const report = checked<TeamReport>(input, schema);
  const { sha256, ...body } = report;
  if (sha256Json(body) !== sha256) throw new Error("Changed report");
  for (const pair of report.pairs) {
    for (const a of [pair.fixed, pair.flexible]) {
      if (
        a.falsePosts > a.posts ||
        a.disagreements > a.posts ||
        (a.posts === 0) !== (a.bytes === 0) ||
        (a.falseFinal && !a.falsePosts) ||
        (a.regression && !a.falseFinal && !a.abstained) ||
        (a.falsePosts === a.posts && (a.regression || a.supported || a.abstained)) ||
        (a.reassigned && a.posts < 5) ||
        a.reported > a.reserved ||
        (report.generation === "scripted" && a.reserved !== 0) ||
        (a.usefulDisagreement && (!a.supported || !a.disagreements || !a.falsePosts)) ||
        (a.incomplete &&
          (a.supported || a.falseFinal || a.abstained || a.regression || pair.matched)) ||
        (!a.incomplete && a.posts !== 8) ||
        (a.supported && (a.falseFinal || a.abstained)) ||
        (a.abstained && a.falseFinal) ||
        pair.fixed.reassigned
      )
        throw new Error("Inconsistent report");
    }
  }
  return report;
}
