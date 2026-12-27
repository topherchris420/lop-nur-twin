import { isDeepStrictEqual } from "node:util";
import {
  checked,
  briefSchema,
  postSchema,
  salonPostSchema,
  validPostLinks,
  roundOrder,
  version,
  type Formation,
  type Brief,
  type Turn,
  type Post,
  type Phase,
  type Reading,
  type Snapshot,
} from "../../../src/bethesda/rain/studioProtocol.js";
import {
  holderOf,
  agentIdOf,
  rosterErrors,
  rosterSha256,
} from "../../../src/rain/collaboration/roster.js";
import {
  compare,
  generateCase,
  type Case,
} from "../../../src/rain/collaboration/evaluation.js";
import { gamma } from "../../../src/rain/collaboration/physics.js";
import { CollabJournal } from "../../../src/rain/collaboration/ledger.js";
import { SessionArtifactWriter } from "../../../src/rain/meeting/artifact.js";
import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import { prompt, type Ask, type Context } from "./provider.js";
import plan from "./study-v1.json" with { type: "json" };

const schedule = ["hypothesis", "design", "criticism", "verification"] as const;
const kinds = [
  "message.hypothesis",
  "message.design",
  "message.challenge",
  "message.verification",
] as const;

// Reply and artifact edges may point only backwards, never into another session.
export function validatePost(raw: unknown, c: Context) {
  const p = checked<Post>(raw, c.brief.mode === "salon" ? salonPostSchema : postSchema);
  if (
    !validPostLinks(
      p,
      c.name,
      c.board,
      c.readings,
      c.brief.mode,
      c.remaining ?? c.brief.turns - c.turn,
      c.formation,
    )
  )
    throw new Error("Invalid reference");
  return p;
}

function observe(subject: Case, window: Reading["window"], at: Date): Reading {
  const duration =
    window === "short"
      ? "template"
      : Math.max(
          8 / gamma(subject.system),
          (40 * Math.PI) / Math.min(subject.omega_a, subject.omega_b),
        );
  const result = compare(subject, "Open Studio " + window, duration, 0.02, at);
  if ("refused" in result || result.rms_ratio === null) throw new Error("Refused");
  const runs = [result.a, result.b].map((r) => {
    if (
      !r.replay_verified ||
      r.rms_treatment_m === null ||
      !(r.reference_max_error_m <= 1e-6)
    )
      throw new Error("Unverified");
    return {
      id: r.run_id,
      hash: r.record_sha256,
      omega: r.omega,
      rms: r.rms_treatment_m,
      error: r.reference_max_error_m,
      steps: r.steps,
    };
  });
  return {
    window,
    seconds: result.window.duration_s,
    ratio: result.rms_ratio,
    verdict: result.verdict,
    runs,
  };
}

export type Driver =
  | { generation: "model"; model: string; ask: Ask }
  | {
      generation: "scripted";
      model: "scripted-control";
      policy: (context: Context) => Post;
    };
export type Grant = {
  id: string;
  brief: Brief;
  subject: Case;
  driver: Driver;
  authorization: string;
  /** Set by the v3 study only. Never part of the HTTP brief. */
  formation?: Formation;
};
/** No loop in the interactive host. One request advances at most one seat. */
export class Session {
  readonly log: CollabJournal;
  private readonly grant: Grant;
  private readonly writer: SessionArtifactWriter;
  private readonly deadline: number;
  private readonly board: Turn[] = [];
  private readonly redirects: string[] = [];
  private readonly readings: Reading[] = [];
  private phase: Phase = "running";
  private reason = "";
  private charged = 0;
  private reported = 0;
  private attempts = 0;
  private experiments = 0;
  private inFlight: AbortController | null = null;
  private artifactHash: string | null = null;
  private artifact: string | null = null;
  private readonly timer: ReturnType<typeof setTimeout>;
  constructor(input: Grant) {
    const { id, brief, subject, driver, authorization } = input;
    checked(brief, briefSchema);
    // The collaboration generator guards original identities. Admit only the
    // exact synthetic case it constructs, including the physical parameters.
    const index = Number(subject.case_id.slice(2));
    if (
      !authorization ||
      rosterErrors().length ||
      (input.formation !== undefined &&
        (brief.mode !== "salon" ||
          brief.turns !== 8 ||
          !["fixed", "flexible"].includes(input.formation))) ||
      !Number.isSafeInteger(index) ||
      index < 0 ||
      !isDeepStrictEqual(subject, generateCase(subject.split, index, subject.seed))
    )
      throw new Error("Invalid studio grant");
    this.grant = {
      ...input,
      brief: structuredClone(brief),
      subject: structuredClone(subject),
      driver: { ...driver },
    };
    this.log = new CollabJournal(id, () => new Date().toISOString());
    this.log.append(
      driver.generation === "model" ? "person" : "host",
      "episode.opened",
      driver.generation === "model" ? "person" : "scripted",
      {
        brief: this.grant.brief,
        model: driver.model,
        authorization,
        subject: subject.subject_id,
        oscillator: subject.system,
        A: subject.omega_a,
        B: subject.omega_b,
        roster: rosterSha256(),
        generation: driver.generation,
        ...(input.formation && { formation: input.formation }),
      },
    );
    this.writer = new SessionArtifactWriter({
      sessionId: id,
      topic: brief.objective,
      model: driver.model,
      recursiveDepth: 0,
      libraryPath: "",
      logPath: id,
      loadedPapers: [],
      corpusFiles: [],
    });
    this.deadline = performance.now() + brief.seconds * 1000;
    this.timer = setTimeout(
      () => this.finish("expired", "Time limit reached"),
      brief.seconds * 1000,
    );
    this.timer.unref?.();
  }
  private expire() {
    if (performance.now() >= this.deadline) this.finish("expired", "Time limit reached");
  }
  active() {
    this.expire();
    return this.phase === "running" || this.phase === "paused";
  }
  private finish(phase: Phase, reason: string) {
    if (this.phase !== "running" && this.phase !== "paused") return;
    clearTimeout(this.timer);
    this.inFlight?.abort();
    this.phase = phase;
    this.reason = reason;
    if (this.grant.driver.generation === "model") {
      const output = this.writer.finalize(
        phase === "complete" ? "completed" : "interrupted",
        { attempts: this.attempts, charged: this.charged, reported: this.reported },
        reason,
      );
      this.artifact = output.text;
      this.artifactHash = sha256(output.text);
    }
    this.log.append("host", "episode.closed", "host", {
      phase,
      reason,
      artifactHash: this.artifactHash,
      attempts: this.attempts,
      charged: this.charged,
      reported: this.reported,
      experiments: this.experiments,
    });
  }
  control(action: "pause" | "resume" | "redirect" | "end", text?: string) {
    if (!this.active()) return;
    if (action === "end") {
      this.log.append("person", "message.revision", "person", { action });
      this.finish("ended", "Ended by operator");
      return;
    }
    if (action === "redirect") {
      if (this.phase !== "paused" || this.redirects.length >= 8)
        throw new Error("Pause to redirect");
      const redirect = checked<string>(text, {
        type: "string",
        pattern: "\\S",
        maxLength: 280,
      });
      this.redirects.push(redirect);
      this.log.append("person", "message.revision", "person", { redirect });
      return;
    }
    if (action === "pause" && this.phase === "running") {
      this.phase = "paused";
      this.inFlight?.abort();
    } else if (action === "resume" && this.phase === "paused") this.phase = "running";
    else throw new Error("Invalid transition");
    this.log.append("person", "message.revision", "person", { action });
    if (this.log.events.length >= 60) this.finish("ended", "Control event limit reached");
  }
  async advance(expected: number) {
    this.expire();
    if (this.phase !== "running" || this.inFlight || expected !== this.attempts)
      throw new Error("Stale turn");
    const { brief, subject, driver } = this.grant;
    if (this.attempts >= brief.turns) {
      this.finish("ended", "Turn limit reached");
      return;
    }
    const abort = new AbortController();
    this.inFlight = abort;
    try {
      const index = this.board.length;
      if (
        !this.readings.length ||
        (index === 2 && this.experiments === 2 && brief.experiments === 4)
      ) {
        if (this.experiments + 2 > brief.experiments) throw new Error("Experiment limit");
        this.experiments += 2;
        const reading = observe(subject, index === 0 ? "short" : "long", new Date());
        this.readings.push(reading);
        this.log.append("host", "run.recorded", "host", {
          reading,
          authorization: "Scripted.DemoOperator",
        });
      }
      this.expire();
      if (abort.signal.aborted) return;
      const { formation } = this.grant;
      const role = index % 4,
        responsibility = schedule[role]!,
        name = formation
          ? roundOrder(this.board, formation)[role]
          : holderOf(responsibility).holder;
      if (!name || name === "host") throw new Error("Invalid seat");
      const c: Context = structuredClone({
        name,
        responsibility,
        ...(formation && { formation }),
        turn: index + 1,
        ...(brief.mode === "salon" && { remaining: brief.turns - this.attempts - 1 }),
        brief,
        board: this.board,
        readings: this.readings,
        redirects: this.redirects,
        system: subject.system,
      });
      const messages = prompt(c);
      // Reserve a full reply and a conservative UTF-8 byte envelope per prompt.
      // Never return reservations, even after a cancellation or invalid answer.
      const reservation =
        driver.generation === "model"
          ? Buffer.byteLength(JSON.stringify(messages)) + 512 + plan.completion
          : 0;
      if (this.charged + reservation > brief.tokens) {
        this.finish("ended", "Insufficient token budget for another turn");
        return;
      }
      this.charged += reservation;
      this.attempts++;
      this.log.append("host", "message.design", "host", {
        attempt: this.attempts,
        seat: agentIdOf(name),
        reservation,
        promptSha256: sha256Json(messages),
      });
      let raw: unknown;
      if (driver.generation === "scripted") raw = driver.policy(c);
      else {
        this.expire();
        if (abort.signal.aborted) return;
        const answer = await driver.ask(messages, abort.signal);
        this.expire();
        if (abort.signal.aborted) return;
        if (
          !Number.isSafeInteger(answer.tokens) ||
          answer.tokens < 1 ||
          answer.tokens > reservation
        )
          throw new Error("Usage mismatch");
        this.reported += answer.tokens;
        raw = JSON.parse(answer.text);
      }
      const post = validatePost(raw, c);
      const entry = { turn: c.turn, name: c.name, post };
      this.board.push(entry);
      this.log.append(
        agentIdOf(name),
        post.move === "revise" ? "message.revision" : kinds[role]!,
        driver.generation,
        {
          entry,
          reading: this.readings
            .find((r) => r.window === post.cite)!
            .runs.map((r) => r.hash),
        },
      );
      this.writer.recordTurn(c.name, JSON.stringify(post));
      if (this.board.length === brief.turns)
        this.finish("complete", "Turn limit reached");
    } catch {
      if (!abort.signal.aborted)
        this.finish(
          "failed",
          "Unusable response or unverified experiment. No conclusion.",
        );
    } finally {
      this.inFlight = null;
      if (this.attempts >= brief.turns)
        this.finish("ended", "Turn limit reached with interrupted turns");
    }
  }
  snapshot(): Snapshot {
    this.expire();
    if (this.log.verify().length) throw new Error("Journal invalid");
    const { id, brief, driver } = this.grant;
    return structuredClone({
      schema: version,
      id,
      model: driver.model,
      brief,
      phase: this.phase,
      reason: this.reason,
      attempts: this.attempts,
      charged: this.charged,
      reported: this.reported,
      secondsLeft: Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000)),
      experiments: this.experiments,
      board: this.board,
      readings: this.readings,
      redirects: this.redirects,
      journal: JSON.stringify(this.log.events),
      artifact: this.artifact,
      artifactHash: this.artifactHash,
    });
  }
}
