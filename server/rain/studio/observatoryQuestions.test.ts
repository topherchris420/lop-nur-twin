import { describe, expect, it, vi } from "vitest";
import {
  modelPacket,
  questionContext,
  readModelPacket,
} from "../../../src/bethesda/rain/observatoryQuestions.js";
import { PERSPECTIVES } from "../../../src/rain/meeting/perspectives.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import type { OperatorGrant, Transport } from "./curiosityAdapter.js";
import { collectQuestions, type ReviewQuestion } from "./observatoryQuestions.js";

const edge = "spike.contradicts.step39";
const claim = "prop";
const grant = (): OperatorGrant => ({
  approved: true,
  backend: {
    kind: "local",
    provider: "fixture",
    model: "unit/model:1",
    inputPerMillion: 0,
    outputPerMillion: 0,
  },
  endpoint: "http://127.0.0.1:11434/v1",
  seconds: 60,
  calls: 4,
  tokens: 131072,
  costMicros: 0,
});
const confirm: ReviewQuestion = ({ digest }) => ({
  operator: "human",
  confirmed: true,
  digest,
});
const answer = (index: number) => ({
  question: [
    "Which formulation of the claim survives the endpoint counterexample?",
    "How would a sampling grid change what the sensor records?",
    null,
    "What extra assumption would justify pointwise control?",
  ][index],
  rationale: "The endpoint can stay fixed while the norm shrinks.",
  cites: ["spike", "bound", "proposition"],
});
const reply = (json: string) => ({
  model: "unit/model:1",
  json,
  inputTokens: 100,
  outputTokens: 50,
});
function setup() {
  let next = 0;
  const send = vi
    .fn<Transport>()
    .mockImplementation(async () => reply(JSON.stringify(answer(next++))));
  const approve = vi.fn<ReviewQuestion>(confirm);
  const local = grant();
  const stop = new AbortController();
  const run = (edgeId = edge, claimId = claim) =>
    collectQuestions(edgeId, claimId, local, send, approve, stop.signal);
  return { send, approve, local, stop, run };
}

describe("Observatory local questions with synthetic transport", () => {
  it("requires four separate reviews, isolates prompts and retains an abstention", async () => {
    const { run, send, approve, local } = setup();
    const context = questionContext(edge, claim);
    const packet = await run();
    expect(readModelPacket(JSON.stringify(packet))).toEqual(packet);
    expect(packet.authorizes_execution).toBe(false);
    expect(packet.scientificEvidence).toBe(false);
    expect(JSON.stringify(packet)).not.toContain(local.endpoint);
    expect(packet).toEqual(
      modelPacket(
        edge,
        claim,
        local.backend.model,
        PERSPECTIVES.map((seat, i) => ({ seat, ...answer(i) })),
      ),
    );
    expect(approve).toHaveBeenCalledTimes(4);
    expect(send).toHaveBeenCalledTimes(4);
    const reviews = approve.mock.calls.map(([v]) => v);
    expect(new Set(reviews.map((r) => r.sessionId)).size).toBe(4);
    for (const [i, review] of reviews.entries()) {
      const { digest, ...scope } = review;
      expect(Object.isFrozen(review)).toBe(true);
      expect(digest).toEqual(sha256Json(scope));
      expect(scope).toMatchObject({
        graph: context.graph,
        edgeId: edge,
        claimId: claim,
        seat: PERSPECTIVES[i],
        endpoint: local.endpoint,
        model: local.backend.model,
        costMicros: 0,
      });
      expect(approve.mock.invocationCallOrder[i]).toBeLessThan(
        send.mock.invocationCallOrder[i]!,
      );
      expect(scope.system).toContain("as " + scope.seat + ",");
      expect(JSON.parse(scope.context)).toEqual(context);
      const [request] = send.mock.calls[i]!;
      expect(request).toEqual({
        endpoint: scope.endpoint,
        model: scope.model,
        system: scope.system,
        context: scope.context,
        maxInputTokens: scope.maxInputTokens,
        maxOutputTokens: scope.maxOutputTokens,
      });
    }
  });

  it("refuses non-contradictions, withdrawn targets and unrelated claims before review", async () => {
    const { run, send, approve } = setup();
    for (const [id, target] of [
      ["range.contradicts.threshold", "threshold"],
      ["spike.challenges.prop", claim],
      [edge, "miss"],
    ])
      await expect(run(id, target)).rejects.toThrow();
    expect(approve).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses hosted, paid, non-loopback and over-budget scopes before dispatch", async () => {
    for (const override of [
      { backend: { ...grant().backend, kind: "hosted" } },
      { hosted: { approved: true, allowedEndpoints: [] } },
      { backend: { ...grant().backend, outputPerMillion: 1 } },
      { backend: { ...grant().backend, inputPerMillion: 1 } },
      { costMicros: 1 },
      { endpoint: "http://10.0.0.1:11434/v1" },
      { tokens: 1 },
      { calls: 5 },
      { approved: false },
    ]) {
      const { run, send, local, approve } = setup();
      Object.assign(local, override);
      await expect(run()).rejects.toThrow();
      expect(send).not.toHaveBeenCalled();
      expect(approve).not.toHaveBeenCalled();
    }
  });

  it("does not accept missing, negative or reused per-seat approvals", async () => {
    const { run, send, approve } = setup();
    approve.mockReturnValueOnce(null);
    await expect(run()).rejects.toThrow();
    approve.mockImplementationOnce(
      ({ digest }) => ({ operator: "human", confirmed: false, digest }) as never,
    );
    await expect(run()).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
    approve.mockImplementation(() => ({
      operator: "human",
      confirmed: true,
      digest: approve.mock.calls[2]![0].digest,
    }));
    await expect(run()).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
    await expect(run()).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("stops during review even if the operator does not respond", async () => {
    const { run, send, stop, approve } = setup();
    approve.mockImplementationOnce(() => new Promise(() => {}));
    const pending = run();
    stop.abort();
    await expect(pending).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects malformed, misattributed and unauthorized answers before any next call", async () => {
    for (const json of [
      "unparseable",
      ...[
        { seat: "James" },
        { approved: true },
        { cites: ["spike"] },
        { cites: ["spike", "unknown"] },
        { question: "An assertion." },
        { rationale: "" },
        { question: "x".repeat(400) + "?" },
      ].map((change) => JSON.stringify({ ...answer(0), ...change })),
    ]) {
      const { run, send, approve } = setup();
      send.mockResolvedValueOnce(reply(json));
      await expect(run()).rejects.toThrow("Invalid Observatory answer");
      expect(send).toHaveBeenCalledTimes(1);
      expect(approve).toHaveBeenCalledTimes(1);
    }
  });
});
