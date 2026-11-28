import { describe, expect, it } from "vitest";
import { corpusContext, corpusSourceManifest } from "./knowledge.js";

describe("pinned source bylines", () => {
  it("attributes third-party and corporate excerpts without changing source identity", () => {
    const guarinoId = "P-becb9e52dd59aa8d2040";
    const debtId = "P-0748c7f43070ea347062";
    const packets = corpusContext("unmatched", 2, [guarinoId, debtId]);
    const byId = new Map(packets.map((source) => [source.id, source]));
    expect(byId.get(guarinoId)).toMatchObject({
      authors: ["Brian Guarino"],
      doi: null,
    });
    expect(byId.get(debtId)?.authors).toEqual(["Vers3Dynamics"]);
    expect(byId.get(debtId)?.reading_scope).toContain("Not independent validation.");
    const manifest = new Map(
      corpusSourceManifest().sources.map((source) => [source.id, source.document_sha256]),
    );
    for (const source of packets) expect(source.sha256).toBe(manifest.get(source.id));
  });
});
