# Independent sessions with a local model

The Open Studio round works by exchanging plain JSON files. James, Jasmine, Luca and Elena each receive one role, the shared question, the selected public reading and any prior the human chose to share. Use separate workspaces. Keep private notes with their author. The custodian can read the files, so use separate channels for the envelopes and their expected digests. A digest checks consistency. It cannot establish authorship or independent reasoning.

## Running one seat

A trusted operator can supply a local model in a private Node process through [independentSeat.ts](../server/rain/studio/independentSeat.ts). The browser has no model connection. This module installs no route or default transport. A manual answer stays labeled human. If a person used a model to prepare an answer, select model assistance and record its identifier.

1. Review the exact brief, including the public context and model permission. Obtain a single exported seat packet and confirm its digest separately with the custodian.
2. Supply a grant for one zero-cost local completion, an audited stateless transport and a human review callback. The example below assumes the operator has supplied these dependencies.
3. Show the reviewer the complete frozen request, including role, prompt, context, endpoint, provider, model, budgets, fresh session ID and digest. Only an explicit confirmation of that request should return `{ operator: "human", confirmed: true, digest: review.digest }`. Return `null` to decline. The callback is a trusted boundary. Never automatically return approval.
4. Inspect the result. Return only the reply JSON to the custodian and confirm its digest separately. Preserve the receipt locally to trace the review digest, fresh session, model, seat, packet, reported token counts and reply digest.

```ts
import { runIndependentSeat } from "./server/rain/studio/independentSeat.js";

const { reply, receipt } = await runIndependentSeat(
  packetJson,
  expectedPacketDigest,
  localGrant,
  statelessTransport,
  reviewWithHuman,
  abortController.signal,
);

// In the custodian's workspace, after receiving the separate confirmation
round.receive(reply, receipt.replyDigest);
```

The grant follows [OperatorGrant](../server/rain/studio/curiosityAdapter.ts). Use `approved: true`, a local backend with its actual provider and model, both prices set to zero, a canonical HTTP loopback IP endpoint with an explicit port, `calls: 1` and `costMicros: 0`. Set a deadline of 1–600 seconds including review and a token budget covering the displayed input reservation plus 1,536 output tokens. The transport must independently enforce the destination, byte limits, tokenizer budget, cancellation and model identity. It must have no tools, redirects, retries, chat history, training or shared state.

Only the seat's role and focus, question, reading and shared prior enter the prompt. The model returns two plain text fields, `conclusion` and `falsifier`. The host supplies provenance and rejects extra fields, duplicate keys, invalid text, altered packets, stale decisions, incorrect models and invalid usage. A failed attempt yields no substitute reply. A new attempt requires fresh approval.

Reveal requires all four replies. The result records proposals for review. It never authorizes an experiment. Tests use synthetic transports and make no real model calls.
