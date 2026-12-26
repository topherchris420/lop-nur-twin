import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  archiveIntact,
  companion,
  drives,
  episode,
  evidence,
  exposure,
  inspectPeaks,
  intact,
  invitation,
  material,
  registered,
} from "./commons";
import { ResearchCommons } from "./ResearchCommons";
import { checked, salonPostSchema } from "./studioProtocol";

describe("Research commons", () => {
  it("rejects a changed winner even if its original hashes are still present", () => {
    expect(intact).toBe(true);
    const copy = structuredClone(episode);
    copy.held_out[0]!.u_long += 0.02;
    expect(archiveIntact(copy)).toBe(false);
    const edited = structuredClone(episode);
    edited.journal[0]!.data.subject_id = "substituted";
    expect(archiveIntact(edited)).toBe(false);
    const relabeled = structuredClone(episode);
    relabeled.roster[0]!.holder = "Other";
    expect(archiveIntact(relabeled)).toBe(false);
  });
  it("recounts the registered tolerance, retaining misses and the threshold boundary", () => {
    const before = structuredClone(episode.held_out);
    const result = inspectPeaks(before, registered);
    const sealed = evidence.runs.find(
      (r) => r.measurements.corrected_within_step !== undefined,
    )!.measurements;
    expect(result.misses).toBe(sealed.template_misplaces_peak);
    expect(result.hits).toBe(sealed.corrected_within_step);
    expect(result.cases.every((c) => c.matches)).toBe(true);
    expect(inspectPeaks(before, 0.1).misses).toBe(0);
    expect(inspectPeaks(before, 0.02).misses).toBe(8);
    expect(inspectPeaks(before, 0.04).misses).toBe(5);
    expect(inspectPeaks(before, 0.08).misses).toBe(0);
    expect(inspectPeaks(before, 0).misses).toBeGreaterThan(result.misses);
    const c = result.cases[0]!;
    expect(inspectPeaks(before, Math.abs(c.long - c.short)).cases[0]!.miss).toBe(false);
    expect(episode.held_out).toEqual(before);
  });
  it("distinguishes a scripted invitation, decline, proposal and sketch from historical events", () => {
    for (const t of companion) {
      expect(checked(t.post, salonPostSchema)).toEqual(t.post);
      expect(material(t)).toBeInstanceOf(Array);
      expect(JSON.stringify(episode.journal)).not.toContain(t.post.text);
    }
    expect(invitation(companion, companion[0]!)).toBe("accepted");
    expect(invitation(companion, companion[1]!)).toBe("declined");
    expect(invitation(companion.slice(0, 1), companion[0]!)).toBe("unanswered");
    const html = renderToStaticMarkup(
      createElement(ResearchCommons, {
        shelf: { notes: [], sessions: [], sheets: [] },
        file: () => {},
        add: () => {},
        setup: () => {},
      }),
    );
    expect(html).toContain("Scripted companion");
    expect(html).toContain("Test design · scripted");
    expect(html).not.toContain("Live model");
  });
  it("plots only drive phase and keeps the same origin as exposure changes", () => {
    const a = exposure(10),
      b = exposure(40);
    expect(a.phase).toBeCloseTo(
      (drives[0]!.measurements.omega_rad_s! - drives[1]!.measurements.omega_rad_s!) * 10,
      10,
    );
    expect(b.phase).toBeCloseTo(4 * a.phase, 10);
    expect(b.path.startsWith(a.path)).toBe(true);
    expect(b.path).not.toMatch(/NaN|Infinity/);
    const alternate = exposure(40, 2, 1.5, true);
    expect(alternate.phase).toBe(20);
    expect(alternate.path).not.toEqual(exposure(40, 2, 1.5).path);
  });
  it("keeps model dispatch off timers and notebook text out of local persistence", () => {
    const read = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
    const studio = read("OpenStudio.tsx");
    expect(studio).not.toMatch(/setInterval|setTimeout|requestAnimationFrame/);
    expect(studio.match(/act\("advance"/g)).toHaveLength(1);
    expect(read("ResearchCommons.tsx") + studio).not.toMatch(
      /localStorage|sessionStorage|indexedDB|sendBeacon/,
    );
  });
});
