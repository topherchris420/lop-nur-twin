/** Read-only projection. The existing collaboration ledger alone determines
 * standing. No run can be admitted or objection resolved from this notebook. */
import { ClaimLedger } from "../../../src/rain/collaboration/ledger.js";
import { agentIdOf } from "../../../src/rain/collaboration/roster.js";
import { checkEventChain } from "../../../src/rain/interop/contract.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import { isPerspective, PERSPECTIVES } from "../../../src/rain/meeting/perspectives.js";
import {
  attribution,
  prose,
  requireValue,
  review,
  validatePost,
  type Entry,
} from "../../../src/rain/curiosity/protocol.js";
import type { Notebook } from "../../../src/rain/curiosity/session.js";

/** For records obtained directly from the host. Pin the expected head outside
 * the export. A matching digest checks consistency, never operator identity. */
export function reviewLedger(n: Notebook, expectedHead: string) {
  const { journal, scope } = n;
  const checked = review(scope.brief, scope.backend);
  requireValue(
    journal.length >= 2 &&
      journal.length <= 80 &&
      !checkEventChain(journal).length &&
      journal[0]!.kind === "episode.opened" &&
      journal[0]!.data.digest === checked.digest &&
      checked.digest === sha256Json(scope) &&
      checked.digest === sha256Json(journal[0]!.data.scope) &&
      journal.every((e) => e.task_id === scope.brief.id) &&
      journal.at(-1)!.kind === "episode.closed" &&
      n.head === expectedHead &&
      journal.at(-1)!.sha256 === expectedHead &&
      n.phase === journal.at(-1)!.data.phase &&
      n.reason === journal.at(-1)!.data.reason &&
      sha256Json(n.usage) === sha256Json(journal.at(-1)!.data.usage),
    "Unverified notebook",
  );
  const ledger = new ClaimLedger();
  const board: Entry[] = [],
    directions: string[] = [];
  for (const event of journal) {
    if (event.kind === "control.redirect") {
      prose(event.data.text, 240);
      directions.push(event.data.text);
    }
    if (!event.kind.startsWith("message.")) continue;
    const raw = event.data.entry as Entry;
    const { seat, turn } = raw;
    requireValue(
      isPerspective(seat) &&
        turn === board.length + 1 &&
        turn <= scope.brief.turns &&
        (scope.backend.kind === "manual" || seat === PERSPECTIVES[(turn - 1) % 4]),
    );
    const post = validatePost(raw.post, seat, scope, board);
    const { generation, initiative } = attribution(scope, board, directions, post, seat);
    const actor = generation === "person" ? "person" : agentIdOf(seat);
    requireValue(event.actor === actor && event.generation === generation);
    board.push({ turn, seat, generation, initiative, post });
    if (post.move === "proposal")
      ledger.propose({
        claim_id: String(turn),
        statement: post.text,
        author: actor,
        generation,
      });
    if (post.move === "challenge")
      ledger.challenge({
        challenge_id: String(turn),
        by: actor,
        target_claim_id: String(post.reply),
        text: post.text,
        generation,
      });
  }
  const open = board
    .filter(
      (e) =>
        e.post.move === "question" ||
        e.post.move === "challenge" ||
        (e.post.move === "invite" &&
          !board.some(
            (r) => r.post.reply === e.turn && ["accept", "decline"].includes(r.post.move),
          )),
    )
    .map((e) => e.turn);
  requireValue(
    sha256Json(board) === sha256Json(n.board) &&
      sha256Json(directions) === sha256Json(n.directions) &&
      sha256Json(open) === sha256Json(n.open),
    "Transcript mismatch",
  );
  return {
    claims: [...ledger.claims.values()].map((c) => ({
      ...c,
      standing: ledger.standing(c.claim_id),
    })),
    objections: [...ledger.challenges.values()],
    open,
    head: expectedHead,
  };
}
