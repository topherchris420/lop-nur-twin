import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { audit, verifySpan } from "../../../scripts/verify-evidence-pilot";
import archive from "./evidencePassages.json" with { type: "json" };
import { edges, entry, nodes, passage, pilot, trace } from "./evidencePilot";
import EvidencePilotView from "./EvidencePilotView";
import {
  breadthFirst,
  certified,
  prepare,
  propagate,
  route,
  sameAnswer,
} from "./researchTraversal";

describe("Research Observatory · evidence pilot", () => {
  it("pins both historical files, reads 22 local passages and seals all 38 excerpts with their links", () => {
    expect(audit()).toMatchObject({
      checked: 22,
      total: 38,
      externalFilesSupplied: false,
    });
    expect(new Set(nodes.flatMap((n) => n.citations))).toEqual(
      new Set(Object.keys(archive.passages)),
    );
    for (const n of nodes)
      for (const c of n.citations) {
        const p = passage(c);
        expect(p.url).toMatch(
          /^https:\/\/github.com\/topherchris420\/(lop-nur-twin|dynamic-resonance-rooting)\/blob\/[a-f0-9]{40}\//,
        );
        expect(p.quote.length).toBe(p.end - p.start);
        expect(p.quote.split("\n")).toHaveLength(p.last - p.first + 1);
      }
    for (const e of edges) {
      expect(e.reason.length).toBeGreaterThan(0);
      expect(entry(e.from).citations.length).toBeGreaterThan(0);
      expect(entry(e.to).citations.length).toBeGreaterThan(0);
    }
  });
  it("rejects changed sources, misattribution, shifted locators and partial quotes", () => {
    const p = passage("spike"),
      text = readFileSync(p.path, "utf8");
    for (const bad of [
      { start: p.start + 1 },
      { first: p.first - 1 },
      { last: p.last + 1 },
      { quote: p.quote.slice(0, 80) },
      { sha256: passage("miss").sha256 },
    ])
      expect(() => verifySpan({ ...p, ...bad }, text)).toThrow();
    expect(() => verifySpan(p, text + " ")).toThrow();
    expect(() =>
      verifySpan({ ...p, kind: "Corpus", path: "Coherence Depth.md" }, text),
    ).toThrow();
    expect(() => audit({ v3: text, reconstruction: text })).toThrow();
  });
  it("distinguishes named versions, negative outcomes, recommendations and actual withdrawals", () => {
    expect(trace("v3", "inputs", 5, "v3").context).toContainEqual(
      expect.objectContaining({ relation: "revises", to: "draft" }),
    );
    expect(edges.some((e) => e.from === "friction" || e.to === "friction")).toBe(false);
    for (const id of ["qbo", "returns", "delay", "miss", "separation", "empirical"])
      expect(entry(id).status).toBe("Negative result");
    expect(entry("prop").status).toBe("Under review");
    expect(entry("rates").status).toBe("Withdrawn");
    expect(passage("miss").quote).toContain("0.228 | 0.2177 | differs");
    expect(passage("holm").quote).toContain("does not establish equivalence");
    expect(passage("lost").quote).toContain("unavailable");
  });
  it("traces the error percentages in both directions but keeps objections and revisions outside the search", () => {
    expect(trace("percent", "inputs", 2, "step39").path?.map((e) => e.to)).toEqual([
      "prop",
      "step39",
    ]);
    expect(trace("step39", "dependents", 2, "percent").path?.map((e) => e.from)).toEqual([
      "prop",
      "percent",
    ]);
    expect(trace("percent", "inputs", 1, "step39")).toMatchObject({
      path: undefined,
      complete: false,
    });
    expect(trace("miss", "inputs", 3, "protocol").path?.map((e) => e.to)).toEqual([
      "rebuild",
      "protocol",
    ]);
    expect(trace("external", "inputs", 3, "gates").path?.[0]?.to).toBe("delay");
    for (const e of edges.filter((e) =>
      ["contradicts", "challenges", "revises", "limits"].includes(e.relation),
    )) {
      const result = trace(e.from, "inputs", nodes.length, e.to);
      expect(result.context).toContain(e);
      expect(result.path).toBeUndefined();
    }
  });
  it("checks both engines against independent transitive distances for every origin, direction and hop cap", () => {
    const ids = nodes.map((n) => n.id);
    const d = ids.map((a) => ids.map((b) => (a === b ? 0 : Infinity)));
    for (const e of edges)
      if (["assumes", "tests", "requires"].includes(e.relation))
        d[ids.indexOf(e.from)]![ids.indexOf(e.to)] = 1;
    for (const k of ids.keys())
      for (const row of d)
        for (const j of ids.keys()) row[j] = Math.min(row[j]!, row[k]! + d[k]![j]!);
    for (const direction of ["inputs", "dependents"] as const)
      for (const [i, id] of ids.entries()) {
        const g = prepare(pilot, id, direction),
          shuffled = prepare(
            { nodes: [...nodes].reverse(), edges: [...edges].reverse() },
            id,
            direction,
          );
        const expected = g.ids.map((x) =>
          direction === "inputs" ? d[i]![ids.indexOf(x)]! : d[ids.indexOf(x)]![i]!,
        );
        for (let cap = 0; cap < ids.length; cap++) {
          const a = breadthFirst(g, cap),
            b = propagate(shuffled, cap);
          if (
            !sameAnswer(a, b) ||
            !certified(g, a, cap) ||
            !certified(shuffled, b, cap) ||
            expected.some(
              (distance, j) =>
                a.distance[j] !== (distance <= cap ? distance : -1) ||
                (a.complete && Number.isFinite(distance) && distance > cap),
            )
          )
            throw new Error([id, direction, cap].join("/"));
          if (cap === ids.length - 1) {
            expect(a.complete).toBe(true);
            g.ids.forEach((x, j) =>
              expect(route(g, a, x)?.length ?? Infinity).toBe(expected[j]),
            );
          }
        }
      }
  });
  it("renders an inspectable, inert reader without importing the archive or writing session state", () => {
    const html = renderToStaticMarkup(createElement(EvidencePilotView));
    expect(html).toContain(passage("miss").quote);
    expect(html).toContain(passage("miss").sha256);
    expect(html).toContain("Context · outside traversal");
    expect(html).not.toMatch(/<a\s|<script/);
    for (const file of ["EvidencePilotView.tsx", "evidencePilot.ts"]) {
      expect(readFileSync(new URL(file, import.meta.url), "utf8")).not.toMatch(
        /fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|studioProtocol|(?:from\s+|import\s*\(?)["\x27][^"\x27]*rain\/data|\.\/fixtures/,
      );
    }
  });
});
