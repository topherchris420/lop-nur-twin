import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256Json } from "../../rain/sha256";
import * as toy from "./palimpsest";
import {
  classifyReplication,
  planReplication,
  readBlindTask,
  readPrimary,
  runBlind,
  runPrimary,
  stageComparison,
  unblind,
  verifyReport,
  type ReplicationConsent,
} from "./blindReplication";

const nonce = "d1593549-f2d5-45ce-8081-f493fac118ac";
const roundDigest = sha256Json({ fixture: "synthetic round" });
const plan = planReplication(1701, 6201, nonce, roundDigest);
const custodian = "Scripted.DemoOperator";
const peer = "Scripted.Replicator";
function reviewed(input: { digest: string }, operator = custodian): ReplicationConsent {
  return { operator, reviewed: true, typedPrefix: input.digest.slice(0, 8) };
}
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
function reseal<T extends { digest: string }>(record: T) {
  const { digest, ...body } = record;
  expect(digest).toHaveLength(64);
  return { ...body, digest: sha256Json(body) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("two-custodian Palimpsest comparison", () => {
  it("binds both sets before measurement and refuses overlaps, coercion and changed rules", () => {
    const measure = vi.spyOn(toy, "compareHistories");
    for (const seed of [0, -1, 1701 - 5, 1701, 1701 + 5, 2.2, NaN, 1000000])
      expect(() => planReplication(1701, seed, nonce, roundDigest)).toThrow();
    expect(() => planReplication(100, 1701, "KnownLabel", roundDigest)).toThrow();
    expect(planReplication(1701, 1707, nonce, roundDigest).digest).not.toBe(plan.digest);
    expect(planReplication(1702, 6201, nonce, roundDigest).digest).not.toBe(plan.digest);
    for (const invalid of [
      "",
      "a".repeat(63),
      roundDigest.toUpperCase(),
      roundDigest + "\n",
    ])
      expect(() => planReplication(1701, 6201, nonce, invalid)).toThrow();
    expect(planReplication(1701, 6201, nonce, sha256Json("other round")).digest).not.toBe(
      plan.digest,
    );
    const changed = reseal({ ...plan, protocol: "Use a different cutoff." });
    expect(() => runPrimary(changed, reviewed(changed))).toThrow();
    expect(() => runPrimary(plan, { ...reviewed(plan), reviewed: false })).toThrow();
    expect(() => runPrimary(plan, { ...reviewed(plan), operator: "A name" })).toThrow();
    expect(() =>
      runPrimary(plan, reviewed(planReplication(1701, 1707, nonce, roundDigest))),
    ).toThrow();
    expect(measure).not.toHaveBeenCalled();
  });

  it("splits custody, imports without running, then replays both designs on separate approval", () => {
    const measure = vi.spyOn(toy, "compareHistories");
    const primary = runPrimary(plan, reviewed(plan));
    const task = readBlindTask(pretty(primary.task));
    const copy = readPrimary(pretty(primary));
    expect(measure).toHaveBeenCalledTimes(1);
    expect(task).toEqual(primary.task);
    expect(Object.keys(task).sort()).toEqual([
      "digest",
      "protocol",
      "schema",
      "seed",
      "studyId",
    ]);
    expect(task.studyId).toBe(plan.digest);
    expect(task.seed).toBe(plan.repeatSeed);
    for (const hidden of [
      nonce,
      roundDigest,
      custodian,
      primary.digest,
      primary.reportDigest,
      String(primary.excess),
      "primarySeed",
      "approval",
    ])
      expect(pretty(task)).not.toContain(hidden);
    expect(() => readBlindTask(pretty(primary))).toThrow();
    expect(() => readPrimary(pretty(task))).toThrow();
    expect(() => readBlindTask(pretty({ ...task, notes: "private" }))).toThrow();
    expect(() => readBlindTask(pretty({ ...task, seed: 6202 }))).toThrow();
    expect(() =>
      readBlindTask(pretty(task).replace('  "seed"', '  "seed": 12, "seed"')),
    ).toThrow();
    expect(() => readBlindTask(" ".repeat(16384) + pretty(task))).toThrow();
    expect(() => runBlind(task, reviewed(plan))).toThrow();
    expect(() => runBlind(task, { ...reviewed(task, peer), reviewed: false })).toThrow();
    expect(measure).toHaveBeenCalledTimes(1);
    const receipt = runBlind(task, reviewed(task, peer));
    const pending = stageComparison(copy, pretty(receipt));
    expect(pending).not.toHaveProperty("outcome");
    expect(() => unblind(pending, reviewed(task, peer))).toThrow();
    expect(() => unblind(pending, reviewed(pending, peer))).toThrow();
    expect(() => unblind(pending, { ...reviewed(pending), reviewed: false })).toThrow();
    expect(() =>
      unblind({ ...pending, digest: "a".repeat(64) }, reviewed(pending)),
    ).toThrow();
    expect(measure).toHaveBeenCalledTimes(2);
    const report = unblind(pending, reviewed(pending));
    expect(measure.mock.calls.map(([d]) => d.seed)).toEqual([1701, 6201, 1701, 6201]);
    expect(report).toMatchObject({
      primaryExcess: primary.excess,
      repeatExcess: receipt.excess,
      scientificEvidence: false,
      authorizes_execution: false,
      approval: {
        identity_verified: false,
        scope: "replay",
        reviewedDigest: pending.digest,
      },
    });
    expect(report.outcome).toBe(classifyReplication(primary.excess, receipt.excess));
    expect(reseal(report)).toEqual(report);
    expect(verifyReport(report)).toEqual(report);
    expect(() => verifyReport(reseal({ ...report, primaryExcess: 1 }))).toThrow();
    expect(() =>
      verifyReport(
        reseal({ ...report, approval: { ...report.approval, operator: peer } }),
      ),
    ).toThrow();
    expect(measure).toHaveBeenCalledTimes(4);
  });

  it("refuses swapped tasks, fake identities, same operators and resealed false measurements", () => {
    const primary = runPrimary(plan, reviewed(plan));
    const task = primary.task;
    const receipt = runBlind(task, reviewed(task, peer));
    const same = reseal({
      ...receipt,
      approval: { ...receipt.approval, operator: custodian.toUpperCase() },
    });
    const fakeId = reseal({
      ...receipt,
      approval: { ...receipt.approval, identity_verified: true },
    });
    const swap = reseal({
      ...receipt,
      task: reseal({ ...task, studyId: "a".repeat(64) }),
    });
    for (const bad of [
      same,
      fakeId,
      swap,
      primary,
      task,
      { ...receipt, excess: 999 },
      reseal({ ...receipt, scope: "trusted" }),
    ])
      expect(() => stageComparison(primary, pretty(bad))).toThrow();
    const fakeData = reseal({ ...receipt, within: 0.1, between: 0.2, excess: 0.1 });
    const request = stageComparison(primary, pretty(fakeData));
    expect(() => unblind(request, reviewed(request))).toThrow(/Replay mismatch/);
    const badPrimary = reseal({ ...primary, reportDigest: "a".repeat(64) });
    const changed = stageComparison(badPrimary, pretty(receipt));
    expect(() => unblind(changed, reviewed(changed))).toThrow(/Replay mismatch/);
  });

  it("keeps opposite, negative and unresolved contrasts visible", () => {
    expect(classifyReplication(0.01, -0.02)).toBe("conflicting");
    expect(classifyReplication(-0.01, -0.02)).toBe("consistent");
    expect(classifyReplication(0.000001, 0.2)).toBe("inconclusive");
    expect(classifyReplication(0.1, -0.000001)).toBe("inconclusive");
    expect(classifyReplication(0, 0)).toBe("inconclusive");
    expect(() => classifyReplication(NaN, 0)).toThrow();
  });
});
