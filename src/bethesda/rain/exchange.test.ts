import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sha256Json } from "../../rain/sha256";
import { readingFor } from "../../rain/curiosity/protocol";
import { nodes } from "./evidencePilot";
import {
  questions,
  projects,
  sourceIds,
  sources,
  projectNames,
  related,
  locationFor,
  packet,
  readPacket,
  maxNotes,
  maxBytes,
  type Discussion,
  type Comment,
} from "./exchange";
import ResearchExchange from "./ResearchExchange";
import Curiosity from "./Curiosity";

const note: Comment = {
  lens: "Elena",
  move: "Objection",
  citation: "vanta-chord",
  text: "Do the two prints still sound the same?",
};
const draft: Discussion = { topic: questions[0]!, notes: [note] };
const frozen = packet(draft);

describe("Research Exchange", () => {
  it("binds the reviewed register, covers each passage and separates comparisons from graph evidence", () => {
    expect(sha256Json(sources)).toBe(
      "cc771251841a0d6ef1bfbf9568c3ab56898fa3bd707e5b96c1148c7d19d7aff7",
    );
    expect(projects).toHaveLength(10);
    expect(new Set(questions.flatMap((q) => q.citations))).toEqual(new Set(sourceIds));
    for (const id of sourceIds) {
      const s = sources[id];
      expect(s.quote.split("\n")).toHaveLength(s.end - s.start + 1);
      expect(s.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(locationFor(id)).toMatch(
        /^https:\/\/github\.com\/topherchris420\/[\w.-]+\/blob\/[a-f0-9]{40}\/[\w./-]+#L\d+-L\d+$/,
      );
      expect(s.limit.trim().length).toBeGreaterThan(0);
    }
    for (const topic of questions) {
      const data = packet({ topic, notes: [] });
      expect(projectNames(topic).length).toBeGreaterThanOrEqual(2);
      expect(data.observatory).toEqual(readingFor(topic.reading));
      expect(data).toMatchObject({
        authorizes_execution: false,
        scientificEvidence: false,
        status: "Open question",
      });
      expect(readPacket(JSON.stringify(data))).toEqual({ topic, notes: [] });
    }
  });
  it("distinguishes a shared project from a shared source, in both directions", () => {
    const clock = questions[1]!;
    const links = related(clock, questions);
    expect(links.some((x) => questions[x.index] === clock)).toBe(false);
    expect(links.find((x) => x.index === 2)?.shared).toEqual(["drr-pilot"]);
    expect(links.find((x) => x.index === 4)).toMatchObject({
      projects: ["CIRCLE"],
      shared: [],
    });
    for (const x of links)
      expect(related(questions[x.index]!, questions).some((y) => y.index === 1)).toBe(
        true,
      );
  });
  it("keeps objections through multiple readers and makes no claim about authorship", () => {
    const d = readPacket(JSON.stringify(frozen, null, 2));
    const next = packet({
      ...d,
      notes: [
        ...d.notes,
        { ...note, move: "Follow-up", text: "Which metadata survived?" },
      ],
    });
    expect(next.digest).not.toBe(frozen.digest);
    expect(readPacket(JSON.stringify(next)).notes[0]).toEqual(note);
    expect(frozen.discussion.notes).toEqual([note]);
    expect(packet(d)).toEqual(frozen);
  });
  it("rejects invented evidence, stale versions and authority fields even with a fresh digest", () => {
    const { digest, ...body } = frozen;
    expect(digest).toHaveLength(64);
    for (const change of [
      { passages: body.passages.slice(1) },
      { observatory: null },
      { schema: "rain-exchange/v2" },
      { status: "Approved" },
      { authorizes_execution: true },
      { scientificEvidence: true },
      { command: "run" },
      ...[
        { limit: "" },
        { quote: "edited" },
        { commit: "a".repeat(40) },
        { url: "https://example.org" },
      ].map((x) => ({
        passages: [{ ...body.passages[0], ...x }, ...body.passages.slice(1)],
      })),
    ]) {
      const forged = { ...body, ...change };
      expect(() =>
        readPacket(JSON.stringify({ ...forged, digest: sha256Json(forged) })),
      ).toThrow();
    }
  });
  it("validates both local questions and incoming reader annotations", () => {
    const topic = draft.topic;
    for (const change of [
      { title: " " },
      { question: "a".repeat(481) },
      { gap: "" },
      { reading: "unknown" },
      { citations: ["drr-delay", "drr-pilot"] },
      { citations: ["symbols", "vanta-chord", "symbols"] },
      { citations: ["__proto__", "symbols"] },
      { citations: sourceIds },
      { approval: true },
    ])
      expect(() =>
        packet({ ...draft, topic: { ...topic, ...change } as typeof topic }),
      ).toThrow();
    for (const change of [
      { move: "Approval" },
      { lens: "Operator" },
      { citation: "forecast" },
      { text: "\u202e" },
      { text: " " },
      { text: "y".repeat(801) },
      { authorized: true },
    ])
      expect(() =>
        packet({ ...draft, notes: [{ ...note, ...change } as Comment] }),
      ).toThrow();
    expect(() =>
      packet({ ...draft, notes: Array<Comment>(maxNotes + 1).fill(note) }),
    ).toThrow();
    for (const text of [
      "{",
      "null",
      "[]",
      JSON.stringify({ ...frozen, digest: "" }),
      "λ".repeat(maxBytes / 2 + 1),
    ])
      expect(() => readPacket(text)).toThrow();
  });
  it("allows the maximum discussion to travel with any Observatory reading", () => {
    const long = {
      title: "題".repeat(72),
      question: "試".repeat(480),
      gap: "字".repeat(600),
      citations: sourceIds.slice(0, 8),
    };
    const notes = Array<Comment>(maxNotes).fill({
      ...note,
      citation: "drr-delay",
      text: "字".repeat(800),
    });
    for (const n of nodes) {
      const file = JSON.stringify(
        packet({ topic: { ...long, reading: n.id }, notes }),
        null,
        2,
      );
      expect(Buffer.byteLength(file)).toBeLessThanOrEqual(maxBytes);
    }
  });
  it("shows an offline question and opens only an editable manual Curiosity setup", () => {
    const html = renderToStaticMarkup(
      createElement(ResearchExchange, {
        openNotebook: () => {
          throw new Error("unexpected handoff");
        },
      }),
    );
    expect(html).toContain("Research Exchange");
    expect(html).toContain(sources["vanta-chord"].claim);
    expect(html).not.toMatch(/<a\s|<iframe/);
    const seed = {
      objective: "Should we keep <this>?",
      reading: "delay",
      digest: frozen.digest,
    };
    const setup = renderToStaticMarkup(createElement(Curiosity, { seed }));
    expect(setup).toContain("Should we keep &lt;this&gt;?");
    expect(setup).toContain("Authorize offline notebook");
    expect(setup).toContain(seed.digest.slice(0, 12));
  });
  it("cannot contact models, alter standing, or persist a discussion automatically", () => {
    for (const f of ["ResearchExchange.tsx", "exchange.ts"]) {
      const source = readFileSync(new URL(f, import.meta.url), "utf8");
      expect(source).not.toMatch(
        /fetch\s*\(|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|\.\/runner|\.\/authorization|\.\/client|\.\/store|\.\/registry|new CuriositySession/,
      );
    }
  });
});
