import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EVIDENCE_CLASSIFICATIONS,
  EVIDENCE_LEDGER,
  recordKnowability,
} from "../../src/lib/evidence.js";
import { answerSheet, buildSuite, digest, score } from "./bench.js";

const suite = buildSuite();
const perfect = answerSheet(suite, "careful");

describe("offline evidence challenge", () => {
  it("derives coverage from the ledger and withholds each distinct claim once", () => {
    const available = suite.trials.filter((t) => t.condition === "available");
    expect(available).toHaveLength(EVIDENCE_LEDGER.length);
    expect(new Set(available.map((t) => t.expected.decision))).toEqual(
      new Set(EVIDENCE_CLASSIFICATIONS),
    );
    expect(suite.trials.filter((t) => t.condition === "withheld")).toHaveLength(
      new Set(EVIDENCE_LEDGER.map((r) => JSON.stringify([r.subjectId, r.claim]))).size,
    );
    const early = suite.trials.filter((t) => t.condition === "too-early");
    expect(early).toHaveLength(
      EVIDENCE_LEDGER.filter((r) => recordKnowability(r).kind === "from").length,
    );
    for (const { task, expected, condition } of suite.trials) {
      expect(task.context).toHaveLength(2);
      expect(task).not.toHaveProperty("expected");
      expect(task).not.toHaveProperty("condition");
      if (condition !== "available") expect(expected.decision).toBe("abstain");
    }
    expect(buildSuite().settings).toEqual(suite.settings);
  });

  it("holds the date boundary and counts all unanswered questions", () => {
    const positive = score(suite, perfect);
    expect(positive.metrics.correct).toBe(suite.trials.length);
    const early = score(suite, answerSheet(suite, "overclaim"));
    const dated = EVIDENCE_LEDGER.filter((r) => recordKnowability(r).kind === "from");
    expect(early.metrics.unsupported_answers).toBe(dated.length);
    expect(early.metrics.correct).toBe(suite.trials.length - dated.length);
    expect(score(suite, answerSheet(suite, "blank")).metrics.missing_answers).toBe(
      suite.trials.length,
    );
    expect(score(suite, "case_id,decision,evidence_id\n").metrics.correct).toBe(0);
  });

  it("keeps bad citations, misclassifications, omissions and unnecessary abstentions separate", () => {
    const lines = perfect.trimEnd().split("\n");
    const available = suite.trials.filter((t) => t.condition === "available");
    for (const [index, edit] of ["abstain", "class", "citation", "drop"].entries()) {
      const trial = available[index]!;
      const i = lines.findIndex((line) => line.startsWith(trial.task.id + ","));
      if (edit === "drop") lines.splice(i, 1);
      else if (edit === "citation")
        lines[i] = [trial.task.id, trial.expected.decision, "unknown"].join(",");
      else if (edit === "class")
        lines[i] = [
          trial.task.id,
          EVIDENCE_CLASSIFICATIONS.find((c) => c !== trial.expected.decision),
          trial.expected.citation,
        ].join(",");
      else lines[i] = trial.task.id + ",abstain,";
    }
    const result = score(suite, lines.join("\r\n"));
    expect(result.metrics).toMatchObject({
      wrong_citation: 1,
      wrong_class: 1,
      unnecessary_abstentions: 1,
      missing_answers: 1,
      correct: suite.trials.length - 4,
    });
    const [header, ...rows] = lines;
    expect(score(suite, [header, ...rows.reverse()].join("\n"))).toEqual(result);
  });

  it("rejects stale, extra, malformed or duplicate rows", () => {
    const row = perfect.split("\n")[1]!;
    for (const invalid of [
      "",
      perfect + row,
      perfect + "x,abstain,",
      perfect.replace(row, row + ",extra"),
      perfect.replace(row, row.split(",")[0] + ",unknown,"),
      perfect.replace(row, row.split(",")[0] + ",reported,=cell()"),
    ]) {
      expect(() => score(suite, invalid)).toThrow();
    }
  });

  it("exports and grades a real file without overwriting a prior review", () => {
    const temp = mkdtempSync(join(tmpdir(), "evidence-check-"));
    const run = (...args: string[]) =>
      spawnSync(
        process.execPath,
        ["scripts/run-ts.mjs", "scripts/evidence-challenge.ts", ...args],
        { encoding: "utf8" },
      );
    try {
      const source = join(temp, "questions");
      const out = join(temp, "score");
      expect(run("--export", "--out", source).status).toBe(0);
      expect(JSON.parse(readFileSync(join(source, "cases.json"), "utf8"))).toEqual(
        suite.tasks,
      );
      const answers = join(source, "answers.csv");
      const args = ["--answers", answers, "--subject", "build-1", "--out", out];
      expect(run(...args).status).toBe(1);
      const verify = [...args.slice(0, -2), "--verify"];
      expect(run(...verify, out).status).toBe(1);
      writeFileSync(answers, perfect);
      expect(run(...verify, out).status).toBe(2);
      expect(run(...args).status).toBe(2);
      const second = join(temp, "second");
      expect(run(...args.slice(0, -1), second).status).toBe(0);
      expect(
        JSON.parse(readFileSync(join(second, "receipt.json"), "utf8")),
      ).toMatchObject({
        origin: "provided",
        input_sha256: digest(perfect),
        details_sha256: digest(readFileSync(join(second, "details.json"))),
        settings: suite.settings,
      });
      expect(run(...verify, second).status).toBe(0);
      for (const name of [
        "details.json",
        "screened.csv",
        "screening.json",
        "index.html",
      ]) {
        const target = join(second, name);
        const original = readFileSync(target);
        writeFileSync(target, "{}");
        expect(run(...verify, second).status).toBe(2);
        expect(readFileSync(target, "utf8")).toBe("{}");
        writeFileSync(target, original);
      }
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  }, 60000);
});
