import { journalEntry, type Generation } from "../../lib/agentEvent.js";
import {
  PERSPECTIVES,
  isPerspective,
  type Perspective,
} from "../meeting/perspectives.js";
import { sha256Json } from "../sha256.js";
import {
  attribution,
  fields,
  integer,
  prose,
  requireValue,
  review,
  turnRequest,
  validatePost,
  type Adapter,
  type Brief,
  type Entry,
  type Scope,
} from "./protocol.js";

type Phase = "running" | "paused" | "complete" | "stopped" | "expired" | "failed";
type Event = ReturnType<typeof journalEntry<string, Record<string, unknown>>>;
const micros = (s: Scope, input: number, output: number) =>
  Math.ceil(
    (input * s.backend.inputPerMillion + output * s.backend.outputPerMillion) / 1_000_000,
  );
const actor = (seat: Perspective) => "rain-" + seat.toLowerCase();
const eventNames = {
  proposal: "message.hypothesis",
  challenge: "message.challenge",
  question: "message.design",
  note: "message.design",
  invite: "message.design",
  accept: "message.design",
  decline: "message.design",
  pass: "message.design",
  answer: "message.design",
};
export type Approval = {
  digest: string;
  confirmed: boolean;
  allowHosted: boolean;
  operator: "human" | "fixture";
};
type Clock = () => number;
export type Notebook = ReturnType<CuriositySession["snapshot"]>;

/** One approved run. No background turn, implicit retry, tool call or resume.
 * Each request contains the same public notebook and only that seat's role.
 * Only the trusted server may supply a model adapter. The UI supplies none. */
export class CuriositySession {
  readonly #scope: Scope;
  readonly #clock: Clock;
  readonly #started: number;
  readonly #deadline: number;
  readonly #events: Event[] = [];
  readonly #board: Entry[] = [];
  readonly #directions: string[] = [];
  readonly #sessions = new Map<
    Perspective,
    { id: string; client: ReturnType<Adapter["open"]> }
  >();
  readonly #operator: "person" | "scripted";
  #phase: Phase = "running";
  #reason = "";
  #end: number | null = null;
  #calls = 0;
  #reservedTokens = 0;
  #reservedMicros = 0;
  #reportedTokens = 0;
  #reportedMicros = 0;
  #receipts = 0;
  #pauses = 0;
  #busy: AbortController | null = null;
  constructor(
    brief: Brief,
    approval: Approval,
    adapter?: Adapter,
    clock: Clock = Date.now,
  ) {
    const { scope, digest } = review(brief, adapter?.backend);
    requireValue(
      approval.confirmed === true &&
        approval.digest === digest &&
        (approval.operator === "human" ||
          (approval.operator === "fixture" && scope.backend.kind === "scripted")) &&
        approval.allowHosted === (scope.backend.kind === "hosted") &&
        !!adapter === (scope.backend.kind !== "manual"),
      "Review this exact scope first",
    );
    this.#operator = approval.operator === "human" ? "person" : "scripted";
    this.#scope = structuredClone(scope);
    this.#clock = clock;
    this.#started = clock();
    this.#deadline = this.#started + brief.seconds * 1000;
    if (adapter) {
      const clients = new Set();
      for (const seat of PERSPECTIVES) {
        const id = sha256Json([digest, this.#started, seat]).slice(0, 32);
        const client = adapter.open(seat, id);
        requireValue(
          !clients.has(client) && typeof client.generate === "function",
          "Each seat needs its own client",
        );
        clients.add(client);
        this.#sessions.set(seat, { id, client });
      }
    }
    this.#log(this.#operator, "episode.opened", this.#operator, {
      scope: this.#scope,
      digest,
      deadline: this.#deadline,
      sessions: Array.from(this.#sessions, ([seat, { id }]) => ({ seat, id })),
    });
  }
  #log(who: string, kind: string, generation: Generation, data: Record<string, unknown>) {
    this.#events.push(
      journalEntry(
        this.#events.at(-1),
        new Date(this.#clock()).toISOString(),
        this.#scope.brief.id,
        who,
        kind,
        generation,
        data,
      ),
    );
  }
  #finish(phase: Phase, reason: string) {
    if (this.#end !== null) return;
    this.#phase = phase;
    this.#reason = reason;
    this.#end = this.#clock();
    this.#busy?.abort();
    this.#log("host", "episode.closed", "host", { phase, reason, usage: this.#usage() });
  }
  #usage() {
    return {
      attempts: this.#calls,
      receipts: this.#receipts,
      reservedTokens: this.#reservedTokens,
      reservedMicros: this.#reservedMicros,
      reportedTokens: this.#reportedTokens,
      reportedMicros: this.#reportedMicros,
      missingReceipts: this.#calls - this.#receipts,
      elapsedMs: Math.max(0, (this.#end ?? this.#clock()) - this.#started),
    };
  }
  #expire() {
    const now = this.#clock();
    if (now >= this.#deadline || now < this.#started)
      this.#finish("expired", "Time limit or invalid clock");
  }
  #check(phase: Phase) {
    this.#expire();
    requireValue(this.#phase === phase, "Session is " + this.#phase);
  }
  pause() {
    this.#check("running");
    requireValue(this.#pauses < 8, "Pause limit reached. Stop remains available.");
    this.#pauses++;
    this.#phase = "paused";
    this.#log(this.#operator, "control.pause", this.#operator, {
      interrupted: !!this.#busy,
    });
    this.#busy?.abort();
  }
  redirect(text: string) {
    this.#check("paused");
    requireValue(this.#directions.length < 4, "Direction limit reached");
    prose(text, 240);
    this.#directions.push(text);
    this.#log(this.#operator, "control.redirect", this.#operator, { text });
  }
  resume() {
    this.#check("paused");
    requireValue(!this.#busy, "Cancellation pending");
    this.#phase = "running";
    this.#log(this.#operator, "control.resume", this.#operator, {});
  }
  stop() {
    this.#expire();
    if (this.#end === null) this.#log(this.#operator, "control.stop", this.#operator, {});
    this.#finish("stopped", "Operator stopped the session");
  }
  #publish(seat: Perspective, raw: unknown) {
    const post = validatePost(raw, seat, this.#scope, this.#board);
    const { generation, initiative } = attribution(
      this.#scope,
      this.#board,
      this.#directions,
      post,
      seat,
    );
    const entry: Entry = {
      turn: this.#board.length + 1,
      seat,
      generation,
      initiative,
      post,
    };
    this.#board.push(entry);
    this.#log(
      generation === "person" ? "person" : actor(seat),
      eventNames[post.move],
      generation,
      { entry },
    );
    if (this.#board.length === this.#scope.brief.turns)
      this.#finish("complete", "Turn budget used");
  }
  contribute(seat: Perspective, raw: unknown) {
    this.#check("running");
    requireValue(
      isPerspective(seat) && this.#scope.backend.kind === "manual",
      "Manual notebook only",
    );
    this.#publish(seat, raw);
  }
  async advance() {
    this.#check("running");
    requireValue(
      !this.#busy && this.#sessions.size === 4,
      "No adapter or turn already in flight",
    );
    const seat = PERSPECTIVES[this.#board.length % PERSPECTIVES.length]!;
    const { client, id } = this.#sessions.get(seat)!;
    const request = turnRequest(this.#scope, seat, id, this.#board, this.#directions);
    const { brief, backend } = this.#scope;
    const scripted = backend.kind === "scripted";
    const tokens = scripted ? 0 : request.maxInputTokens + request.maxOutputTokens;
    const cost = micros(this.#scope, request.maxInputTokens, request.maxOutputTokens);
    if (
      request.maxInputTokens > 32768 ||
      tokens + this.#reservedTokens > brief.tokens ||
      cost + this.#reservedMicros > brief.costMicros
    ) {
      this.#finish("stopped", "Insufficient budget for another bounded turn");
      return;
    }
    this.#calls++;
    this.#reservedTokens += tokens;
    this.#reservedMicros += cost;
    const abort = new AbortController();
    this.#busy = abort;
    this.#log("host", "turn.reserved", "host", {
      attempt: this.#calls,
      seat,
      tokens,
      costMicros: cost,
      requestHash: sha256Json(request),
    });
    const timeout = setTimeout(
      () => this.#finish("expired", "Time limit"),
      Math.max(0, this.#deadline - this.#clock()),
    );
    try {
      this.#expire();
      if (abort.signal.aborted) return;
      const cancelled = new Promise<null>((resolve) =>
        abort.signal.addEventListener("abort", () => resolve(null), { once: true }),
      );
      const answer = await Promise.race([
        client.generate(Object.freeze(request), abort.signal),
        cancelled,
      ]);
      this.#expire();
      if (abort.signal.aborted) return;
      fields(answer, ["json", "inputTokens", "outputTokens"]);
      const { json, inputTokens, outputTokens } = answer;
      integer(inputTokens, scripted ? 0 : request.maxInputTokens, scripted ? 0 : 1);
      integer(outputTokens, scripted ? 0 : request.maxOutputTokens, scripted ? 0 : 1);
      this.#receipts++;
      this.#reportedTokens += inputTokens + outputTokens;
      this.#reportedMicros += micros(this.#scope, inputTokens, outputTokens);
      this.#log("host", "turn.receipt", "host", {
        attempt: this.#calls,
        inputTokens,
        outputTokens,
      });
      requireValue(
        typeof json === "string" &&
          json.length <= 16384 &&
          new TextEncoder().encode(json).length <= 16384,
      );
      this.#publish(seat, JSON.parse(json));
    } catch {
      if (!abort.signal.aborted)
        this.#finish("failed", "Unusable response or invalid usage receipt");
    } finally {
      clearTimeout(timeout);
      this.#busy = null;
      if (this.#calls >= brief.turns)
        this.#finish("stopped", "Attempt limit reached after interruption");
    }
  }
  snapshot() {
    this.#expire();
    const unanswered = this.#board.filter(
      (n) =>
        n.post.move === "question" ||
        n.post.move === "challenge" ||
        (n.post.move === "invite" &&
          !this.#board.some(
            (m) => m.post.reply === n.turn && ["accept", "decline"].includes(m.post.move),
          )),
    );
    return structuredClone({
      scope: this.#scope,
      board: this.#board,
      phase: this.#phase,
      reason: this.#reason,
      usage: this.#usage(),
      busy: !!this.#busy,
      open: unanswered.map((n) => n.turn),
      directions: this.#directions,
      journal: this.#events,
      head: this.#events.at(-1)!.sha256,
    });
  }
}
