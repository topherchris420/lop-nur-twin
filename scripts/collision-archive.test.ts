import { describe, expect, it } from "vitest";
import { collisionArchive } from "./collision-archive";
import {
  CASES,
  DENSITIES,
  firstFinding,
  MAX_REPORT_BYTES,
  replay,
  report,
  scan,
} from "../src/guide/collision/probes";
import { trialPlan } from "../src/guide/collision/trials";

const archive = collisionArchive();
const site = archive.sites.find((s) => s.id === archive.echo)!;
describe("ECHO collision lab", () => {
  it("derives the sites and the missed case from all matched research fly records", () => {
    const { pairs, sites } = archive;
    expect(pairs).toHaveLength(12);
    expect(sites).toHaveLength(7);
    expect(pairs.filter((p) => !!p.old.entry && !p.diff).map((p) => p.seed)).toEqual([
      307, 308,
    ]);
    expect(pairs.every((p) => p.seed === p.repaired.seed && !p.repaired.entry)).toBe(
      true,
    );
    const plan = trialPlan(pairs);
    expect(plan.frontier.at(-1)).toMatchObject({
      count: 9,
      readings: [{ metric: "Seconds inside", time: 90 }],
    });
    expect(plan.folds.filter((f) => f.result === "seen")).toHaveLength(8);
    expect(plan.folds.find((f) => f.seed === 308)).toMatchObject({
      result: "no difference",
      readings: [{ metric: "Seconds inside", time: 81 }],
    });
  });
  it("compares both directions against occupancy on every footprint and density", () => {
    for (const s of archive.sites)
      for (const density of DENSITIES)
        for (const scenario of CASES) {
          const run = scan(s, scenario, density);
          expect(run.tested).toBe((s.ring.length - 1) * density);
          expect(run.skipped).toBe(0);
          expect(run.sweepErrors).toBe(0);
          expect(report(archive, run).length).toBeLessThan(MAX_REPORT_BYTES);
          if (scenario === "boundary" && density === 63)
            expect(run.rayErrors).toBeGreaterThan(0);
          if (scenario !== "boundary")
            expect(run.rayErrors).toBe(scenario === "exit" ? run.tested : 0);
        }
  });
  it("preserves an exact failing station when refining the scan", () => {
    const run = scan(site, "boundary", 31);
    const station = run.stations[firstFinding(run)]!;
    expect(station.result).toMatchObject({
      startInside: false,
      endInside: true,
      rayM: null,
      sweepM: 0,
      fromLine: true,
    });
    const fine = scan(site, "boundary", 63);
    expect(
      fine.stations.find((s) => s.edge === station.edge && s.u === station.u),
    ).toEqual(station);
  });
  it("keeps degenerate edges out of both denominators", () => {
    const run = scan({ ...site, ring: [site.ring[0]!, ...site.ring] }, "boundary", 7);
    expect(run.skipped).toBe(7);
    expect(run.tested).toBe(scan(site, "boundary", 7).tested);
  });
  it("recomputes known designs, refusing altered values, identities, bounds and extra keys", () => {
    const run = scan(site, "boundary", 7);
    const text = report(archive, run);
    expect(replay(archive, text)).toEqual(run);
    for (const edit of [
      { sweepErrors: 1 },
      { building: "123" },
      { density: 1e30 },
      { scenario: "fake" },
      { extra: true },
      { stations: [] },
    ]) {
      expect(
        replay(archive, report(archive, { ...run, ...edit } as typeof run)),
      ).toBeNull();
    }
    expect(replay(archive, text.replace(archive.sources.engine, "fake"))).toBeNull();
    for (const bad of ["null", "{", "1".repeat(MAX_REPORT_BYTES + 1)])
      expect(replay(archive, bad)).toBeNull();
  });
});
