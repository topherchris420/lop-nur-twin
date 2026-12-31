import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sha256Json } from "../../rain/sha256";
import { readInstrumentSummary, type InstrumentSummary } from "./instrumentSummary";

// The bench CLI test regenerates this fixture from synthetic samples in Python.
const json = readFileSync(
  new URL("../../../experiments/crosslab/bench/synthetic-summary.json", import.meta.url),
  "utf8",
);
const fixture = JSON.parse(json) as InstrumentSummary;
const round = fixture.round_digest;

function rewrap(changes: Record<string, unknown>) {
  const { digest, ...body } = fixture;
  expect(digest).toHaveLength(64);
  const edited = { ...body, ...changes };
  return JSON.stringify({ ...edited, digest: sha256Json(edited) });
}

describe("offline instrument summary", () => {
  it("matches the Python plan and summary seals for the reviewed round", () => {
    const summary = readInstrumentSummary(json, round);
    expect(summary).toEqual(fixture);
    expect(summary.source).toBe("synthetic");
    expect(summary.stats).toMatchObject({ count: 3, mean: "1", rms: "3" });
    expect(summary.authorizes_execution).toBe(false);
    expect(readInstrumentSummary(JSON.stringify(summary, null, 2), round)).toEqual(
      summary,
    );
    expect(() => readInstrumentSummary(json, sha256Json("unrelated"))).toThrow();
  });
  it("rejects stale or ambiguous reports and undisclosed extra fields", () => {
    for (const bad of [
      json.replace('"mean":"1"', '"mean":"2"'),
      json.replace('"gain":"2"', '"gain":"2","gain":"2"'),
      " ".repeat(8192) + json,
      rewrap({ notes: "private" }),
      rewrap({ operator: "J Doe" }),
      rewrap({ plan_digest: sha256Json("other") }),
      rewrap({ gain: "3" }),
      rewrap({ source: "recorded" }),
      rewrap({ kind: "microphone" }),
      rewrap({ unit: "Pa" }),
      rewrap({ method: "use raw samples" }),
      rewrap({ authorizes_execution: true }),
      rewrap({ source_verified: true }),
      rewrap({ identity_verified: true }),
    ])
      expect(() => readInstrumentSummary(bad, round)).toThrow();
  });
  it("rejects malformed or inconsistent statistics even with a fresh checksum", () => {
    for (const changes of [
      { mean: 1 },
      { rms: "NaN" },
      { rms: "-1" },
      { mean: "4" },
      { mean: "1e-999" },
      { min: "3.2" },
      { count: 1 },
      { count: 100001 },
      { duration_s: "3" },
      { max_gap_s: "0.1" },
      { min_gap_s: "0" },
      { samples: [] },
    ])
      expect(() =>
        readInstrumentSummary(rewrap({ stats: { ...fixture.stats, ...changes } }), round),
      ).toThrow();
  });
});
