/** Private operator interface. There is no network or environment entry point.
 * One session at a time, no implicit next step and no promotion to evidence. */
import {
  assignments,
  blindPackets,
  evaluatePairs,
  type Outcome,
  type Review,
} from "../../../src/rain/curiosity/comparison.js";
import {
  review,
  requireValue,
  type Adapter,
  type Backend,
} from "../../../src/rain/curiosity/protocol.js";
import {
  CuriositySession,
  type Approval,
  type Notebook,
} from "../../../src/rain/curiosity/session.js";
import { trialBrief, trialOutcome } from "../../../src/rain/curiosity/trial.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import { reviewLedger } from "./curiosityLedger.js";

const limits = { turns: 8, seconds: 180, tokens: 131072, costMicros: 0 } as const;
const pairs = 12;
type Slot = { outcome: Outcome; notebook: Notebook; repeat: boolean };
export class MatchedPilot {
  readonly #seed: number;
  readonly #backend: Backend;
  readonly #order: ReturnType<typeof assignments>;
  readonly #records: Slot[] = [];
  readonly commitment: string;
  #active: CuriositySession | null = null;
  #closed = false;
  constructor(seed: number, backend: Backend, priorTaskIds: ReadonlySet<string>) {
    requireValue(
      (backend.kind === "local" || backend.kind === "scripted") &&
        backend.inputPerMillion === 0 &&
        backend.outputPerMillion === 0,
      "This pilot permits zero-price local inference or fixtures only",
    );
    this.#backend = structuredClone(backend);
    this.#seed = seed;
    this.#order = assignments(seed, pairs);
    requireValue(
      !this.#order.some((a) => priorTaskIds.has(a.taskId)),
      "Reuse of a prior task",
    );
    this.commitment = sha256Json({
      protocol: "curiosity-pilot/v1",
      backend,
      limits,
      seed,
      order: this.#order,
      rounds: 2,
    });
  }
  #slot() {
    requireValue(!this.#closed, "Pilot closed");
    const index = this.#records.length,
      repeat = index >= this.#order.length;
    const a = this.#order[index % this.#order.length]!;
    const brief = trialBrief(
      a,
      this.#backend.kind === "scripted" ? { ...limits, tokens: 0 } : limits,
      repeat,
    );
    return { a, repeat, brief };
  }
  reviewNext() {
    requireValue(this.#active === null, "Close the current notebook first");
    return review(this.#slot().brief, this.#backend);
  }
  start(approval: Approval, adapter: Adapter) {
    requireValue(
      sha256Json(this.#backend) === sha256Json(adapter.backend),
      "Provider change",
    );
    const next = this.reviewNext();
    this.#active = new CuriositySession(next.scope.brief, approval, adapter);
    return this.#active;
  }
  record() {
    const s = this.#active;
    requireValue(s, "No active notebook");
    const { a, repeat, brief } = this.#slot();
    const { turns, seconds, tokens, costMicros } = brief;
    const outcome = trialOutcome(a, { turns, seconds, tokens, costMicros }, s, repeat);
    const notebook = s.snapshot();
    reviewLedger(notebook, notebook.head);
    this.#records.push({ repeat, outcome, notebook });
    this.#active = null;
    if (this.#records.length === this.#order.length * 2) this.#closed = true;
    return notebook.head;
  }
  stop() {
    if (this.#active) {
      this.#active.stop();
      this.record();
    }
    this.#closed = true;
  }
  archive() {
    return structuredClone({
      commitment: this.commitment,
      closed: this.#closed,
      backend: this.#backend,
      records: this.#records,
    });
  }
  #rows(repeat: boolean) {
    requireValue(this.#closed, "Close the pilot before review");
    return this.#records.filter((r) => r.repeat === repeat).map((r) => r.outcome);
  }
  packets(maskKey: string) {
    requireValue(typeof maskKey === "string" && maskKey !== "scripted calibration only");
    return blindPackets(this.#seed, this.#rows(false), pairs, maskKey);
  }
  score(maskKey: string, reviews: Review[]) {
    requireValue(typeof maskKey === "string" && maskKey !== "scripted calibration only");
    return {
      commitment: this.commitment,
      generation: this.#backend.kind === "scripted" ? "scripted" : "model",
      report: evaluatePairs(this.#seed, this.#rows(false), {
        pairs,
        maskKey,
        reviews,
        repeats: this.#rows(true),
      }),
    };
  }
}
