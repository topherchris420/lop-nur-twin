import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256Json } from "../../rain/sha256";
import {
  planReplication,
  runPrimary,
  runBlind,
  stageComparison,
  unblind,
} from "./blindReplication";
import * as plate from "./palimpsest";
import {
  approveCapture,
  captureLimit,
  captureTemplate,
  comparePhysical,
  planPhysical,
  preparePhysicalComparison,
  readCaptureAssignment,
  readPhysicalRegistration,
  readPhysicalTask,
  readSimulation,
  registerPhysical,
  sealCaptures,
  type CaptureAssignment,
} from "./physicalComparison";

const nonce = "03cc92b3-c9ea-4e17-811b-85f4cb0691bc";
const setup = {
  source: "synthetic",
  error: 0.0001,
  tolerance: 0.01,
  calibrationDigest: sha256Json("synthetic setup"),
} as const;
const json = (value: unknown) => JSON.stringify(value, null, 2);
const review = (scope: { digest: string }, operator = "Script.Custodian") => ({
  operator,
  reviewed: true,
  typedPrefix: scope.digest.slice(0, 8),
});
const observer = "Script.Observer";
afterEach(() => vi.restoreAllMocks());

// Feed synthetic scalar fixtures through the Studio seals. No simulation or
// device is run. The physical comparison should never request new simulations.
function simulation(first = 0.125, second = first) {
  const mock = vi.spyOn(plate, "compareHistories").mockImplementation((design) => {
    const excess = design.seed === 1 ? first : second;
    const pattern = {
      between: Math.max(0, excess),
      within: Math.max(0, -excess),
      excess,
      pairs: Array.from({ length: 15 }, (_, i) => ({
        i,
        j: i + 1,
        aa: 0,
        ab: 0,
        ba: 0,
        bb: 0,
      })),
    };
    return {
      schema: "palimpsest-toy/v1",
      source: "synthetic test only",
      design,
      seeds: Array.from({ length: 6 }, (_, i) => design.seed + i),
      count: 512,
      axes: 8,
      interval: 0.5,
      conditioningSecondsPerDrive: 5,
      probeSeconds: 5,
      sequences: { A: [220, 330, 440], comparison: [330, 220, 440] },
      points: plate.times.map((seconds) => ({ seconds, pattern, motion: pattern })),
    };
  });
  const plan = planReplication(
    1,
    12,
    "d1593549-f2d5-45ce-8081-f493fac118ac",
    sha256Json("synthetic round"),
  );
  const primary = runPrimary(plan, review(plan));
  const repeated = runBlind(primary.task, review(primary.task, "Script.Replicator"));
  const staged = stageComparison(primary, json(repeated));
  const report = unblind(staged, review(staged));
  mock.mockClear();
  return report;
}

function phase(first?: number, second?: number) {
  const report = simulation(first, second);
  const plan = planPhysical(readSimulation(json(report), report.digest), setup, nonce);
  const registration = registerPhysical(plan, review(plan));
  const task = readPhysicalTask(json(registration.task), registration.task.digest);
  const assignment = approveCapture(task, review(task, observer));
  return { report, plan, registration, task, assignment };
}

// Artificial grid translations. Alternating the sign between matched blocks
// makes within-order distance larger than across-order distance.
function grid(assignment: CaptureAssignment, sign = 1, drift = false) {
  const data = captureTemplate(assignment);
  for (const [i, c] of data.captures.entries()) {
    c.capturedAt = assignment.approval.at;
    c.captureDigest = sha256Json(["fixture", c.slot]);
    const flip = sign < 0 && i % 2 ? -1 : 1;
    const shift =
      i < 12
        ? (i < 6 ? -1 : 1) * flip * Math.abs(sign) * 100000
        : drift && i >= 18
          ? 500000
          : 300000;
    for (let j = 0; j < 512; j++)
      c.xy.push(shift + (j % 32) * 10 + i, Math.floor(j / 32) * 10);
  }
  return data;
}

describe("blinded Palimpsest observation review", () => {
  it("binds the study privately and requires separate, scoped human approvals before analysis", () => {
    const project = vi.spyOn(plate, "project");
    const { report, plan, registration, task, assignment } = phase();
    for (const hidden of [
      nonce,
      report.digest,
      report.request.primary.plan.studyId,
      report.request.primary.plan.roundDigest,
      report.request.primary.approval.operator,
      report.request.repeat.approval.operator,
      "primaryExcess",
      "simulationDigest",
      String(report.primaryExcess),
    ])
      expect(json(task)).not.toContain(hidden);
    expect(() => registerPhysical(plan, { ...review(plan), reviewed: false })).toThrow();
    expect(() => registerPhysical(plan, review(plan, observer))).toThrow();
    expect(() => approveCapture(task, review(plan))).toThrow();
    expect(() => approveCapture(task, { ...review(task), reviewed: false })).toThrow();
    const restored = readPhysicalRegistration(json(registration), registration.digest);
    const active = readCaptureAssignment(json(assignment), assignment.digest);
    const receipt = sealCaptures(active, json(grid(active)));
    expect(receipt).not.toHaveProperty("outcome");
    expect(json(receipt).length).toBeLessThan(captureLimit);
    const request = preparePhysicalComparison(restored, json(receipt), receipt.digest);
    expect(() => comparePhysical(request, review(request, observer))).toThrow();
    expect(() => comparePhysical(request, review(plan))).toThrow();
    expect(() =>
      comparePhysical(request, { ...review(request), reviewed: false }),
    ).toThrow();
    expect(project).not.toHaveBeenCalled();
    const result = comparePhysical(request, review(request));
    expect(project).toHaveBeenCalledTimes(24);
    expect(plate.compareHistories).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      outcome: "consistent",
      direction: "positive",
      unit: "plate radii",
      source_verified: false,
      scientificEvidence: false,
      authorizes_execution: false,
      setup,
      registrationDigest: registration.digest,
      receiptDigest: receipt.digest,
      simulationDigest: report.digest,
      roundDigest: report.request.primary.plan.roundDigest,
    });
    expect(result.scope).toMatch(/Synthetic/);
    expect(result.observed.omitted).toHaveLength(6);
    expect(result.observed.excess).toBeCloseTo(0.12568, 4);
    expect(result.controlPeak).toBeLessThan(result.allowance);
    expect(result.low).toBeCloseTo(result.observed.min - 4 * setup.error, 12);
    const { digest, ...body } = result;
    expect(sha256Json(body)).toBe(digest);
  });
  it.each([
    [-0.025, -0.025, -1, false, "consistent", "negative"],
    [0.125, 0.125, -1, false, "conflicting", "negative"],
    [0.25, 0.25, 1, false, "conflicting", "positive"],
    [0.125, 0.25, 1, false, "inconclusive", "positive"],
    [0.125, -0.125, 1, false, "inconclusive", "positive"],
    [0.125, 0.125, 0, false, "inconclusive", "unresolved"],
    [0.125, 0.125, 1, true, "inconclusive", "positive"],
  ] as const)(
    "compares both model signs and magnitudes %s, %s, sign %s, control drift %s",
    (a, b, sign, drift, outcome, direction) => {
      const { assignment, registration } = phase(a, b);
      const packet = sealCaptures(assignment, json(grid(assignment, sign, drift)));
      const request = preparePhysicalComparison(
        registration,
        json(packet),
        packet.digest,
      );
      const result = comparePhysical(request, review(request));
      expect(result).toMatchObject({ outcome, direction });
      expect(result.residuals[0]!.excess).toBeCloseTo(result.observed.excess - a, 12);
      expect(result.residuals[1]!.excess).toBeCloseTo(result.observed.excess - b, 12);
      expect(result.controlPeak > result.allowance).toBe(drift);
      if (drift) expect(result.reason).toMatch(/controls/);
    },
  );
  it("rejects changed simulation, method, threshold, approval, study and role", () => {
    const { report, task, registration, assignment } = phase();
    for (const invalid of [
      "null",
      "{}",
      json(report).replace('"outcome"', '"outcome":"consistent","outcome"'),
      json({ ...report, primaryExcess: -0.1 }),
      json({ ...report, source: "recorded" }),
      json(task),
    ])
      expect(() => readSimulation(invalid, report.digest)).toThrow();
    expect(() => readSimulation(json(report), registration.digest)).toThrow();
    for (const change of [
      { tolerance: 4 * setup.error },
      { error: 0 },
      { error: NaN },
      { tolerance: Infinity },
      { calibrationDigest: "" },
      { note: "private" },
    ])
      expect(() => planPhysical(report, { ...setup, ...change }, nonce)).toThrow();
    expect(() =>
      readPhysicalTask(json({ ...task, notes: "private" }), task.digest),
    ).toThrow();
    expect(() =>
      readPhysicalTask(json({ ...task, method: "different" }), task.digest),
    ).toThrow();
    expect(() =>
      readCaptureAssignment(
        json({ ...assignment, approval: registration.approval }),
        assignment.digest,
      ),
    ).toThrow();
    const packet = sealCaptures(assignment, json(grid(assignment)));
    const other = planPhysical(report, setup, "e69bf052-197d-47ce-a08c-6bbd1fd58793");
    expect(() =>
      preparePhysicalComparison(
        registerPhysical(other, review(other)),
        json(packet),
        packet.digest,
      ),
    ).toThrow();
    expect(() =>
      preparePhysicalComparison(registration, json(packet), task.digest),
    ).toThrow();
    for (const label of ["script.custodian", "SCRIPT.REPLICATOR"]) {
      const same = approveCapture(task, review(task, label));
      const invalid = sealCaptures(same, json(grid(same)));
      expect(() =>
        preparePhysicalComparison(registration, json(invalid), invalid.digest),
      ).toThrow();
    }
    const request = preparePhysicalComparison(registration, json(packet), packet.digest);
    packet.data.captures[0]!.xy[0] = 123;
    expect(() =>
      preparePhysicalComparison(registration, json(packet), packet.digest),
    ).toThrow();
    Object.assign(request.registration.plan.setup, { error: 0.0002 });
    expect(() => comparePhysical(request, review(request))).toThrow();
  });
  it("refuses a sealed assignment dated before the custodian registered the protocol", () => {
    const { registration, task } = phase();
    vi.useFakeTimers();
    try {
      vi.setSystemTime(Date.parse(registration.approval.at) - 1000);
      const early = approveCapture(task, review(task, observer));
      const packet = sealCaptures(early, json(grid(early)));
      expect(() =>
        preparePhysicalComparison(registration, json(packet), packet.digest),
      ).toThrow(/predates/);
    } finally {
      vi.useRealTimers();
    }
  });
  it("rejects mismatched units, reused recordings, relabeled controls and invalid centers", () => {
    const { assignment } = phase();
    const data = grid(assignment);
    const first = data.captures[0]!,
      control = data.captures[12]!;
    for (const change of [
      { source: "recorded" },
      { unit: "pixels" },
      { assignmentDigest: "" },
      { calibrationDigest: sha256Json("other") },
      { captures: data.captures.slice(1) },
    ])
      expect(() => sealCaptures(assignment, json({ ...data, ...change }))).toThrow();
    const reordered = [...first.xy.slice(2), ...first.xy.slice(0, 2)];
    for (const change of [
      { slot: "A1" },
      { captureDigest: first.captureDigest },
      { xy: reordered },
      { xy: [0, 0] },
      { xy: [0.5, 0, ...control.xy.slice(2)] },
      { xy: [1000000, 1, ...control.xy.slice(2)] },
      { xy: Array(1024).fill(0) },
      { capturedAt: "2000-01-01T00:00:00.000Z" },
      { capturedAt: "2999-01-01T00:00:00.000Z" },
    ]) {
      const altered = structuredClone(data);
      Object.assign(altered.captures[12]!, change);
      expect(() => sealCaptures(assignment, json(altered))).toThrow();
    }
    expect(() => sealCaptures(assignment, " ".repeat(captureLimit + 1))).toThrow();
  });
});
