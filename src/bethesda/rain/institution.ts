/** In-memory, event-sourced demonstration. The only input to a transition is
 * a closed operator command. Views have no separate store of active rules. */
import { journalEntry } from "../../lib/agentEvent";
import { isPerspective, type Perspective } from "../../rain/meeting/perspectives";
import { UNSAFE_TEXT } from "../../rain/protocol";
import { sha256Json } from "../../rain/sha256";
import { verifyChain } from "./studioProtocol";
import { archiveIntact, episode, evidence } from "./commons";
import { attackMethod } from "./attackStudy";
import {
  artwork,
  assess,
  chooseMedium,
  coin,
  criterion,
  media,
  numberOf,
  objection,
  original,
  proposeRule,
  proposeTeam,
  question,
  invitationAnswer,
  resultOf,
  salonQuestion,
  windowTitles,
  worksheet,
  type Medium,
  type Procedure,
  type Reading,
  type Team,
} from "./institutionLab";

export const budget = Object.freeze({
  groups: 4,
  worksheetsPerGroup: 2,
  pauses: 2,
  redirects: 1,
  events: 80,
  modelCalls: 0,
});
export type Selection = {
  lead: Perspective;
  experiment: number;
  evaluation: number;
  medium: Medium | "Open call";
  context: string | null;
};
export type ContextCard = {
  id: string;
  round: number;
  origin: number;
  question: string;
  word: string;
  meaning: string;
  family: ReturnType<typeof coin>["family"];
  salon: ReturnType<typeof salonQuestion> & {
    seq: number;
    author: Perspective;
    medium: Medium;
  };
  observation: string;
  objection: string;
  outcome: string;
  reversal: number | null;
  version: number;
};
export type Charter = {
  session: string;
  head: string | null;
  round: number;
  selection: Selection;
  inputs: { id: string; oscillator: Reading["sheet"]["oscillator"] }[];
  archive: string;
  worksheet: typeof attackMethod;
  criterion: string;
  team: Team;
  procedure: Procedure;
  context: ContextCard | null;
  limits: typeof budget;
};
export type Change = {
  before: Procedure;
  after: Procedure;
  proposal: number;
  assessment: number;
  reverses: number | null;
};
type Author = Perspective | "person" | "host";
type Content =
  | { type: "open"; charter: Charter; approval: string; identity_verified: false }
  | { type: "question"; invite: Perspective }
  | { type: "decline"; invite: Perspective }
  | { type: "join"; partner: Perspective; critic: Perspective }
  | {
      type: "experiment";
      reading: Reading | null;
      holds: boolean | null;
      followup: { expected: string; observed: string; matches: boolean } | null;
    }
  | { type: "coin"; term: ReturnType<typeof coin>; repeated: boolean | null }
  | {
      type: "salon";
      medium: Medium;
      piece: ReturnType<typeof artwork>;
      followup: ReturnType<typeof salonQuestion>;
      curator: Perspective;
      credit: Perspective;
    }
  | { type: "critique" }
  | { type: "proposal"; rule: Procedure }
  | { type: "check"; reading: Reading | null }
  | { type: "assessment"; verdict: ReturnType<typeof assess> | null }
  | {
      type: "adopt" | "rollback";
      change: Change;
      approval: string;
      identity_verified: false;
    }
  | { type: "redirect"; medium: Medium }
  | { type: "pause" | "resume" | "reject" | "end" };
export type Topic = Content["type"];
type Data = { round: number; author: Author; text: string; refs: number[] } & Content;
export type Entry = ReturnType<typeof journalEntry<string, Data>>;
export type Institution = {
  schema: "rain-observatory/v1";
  id: string;
  head: string | null;
  events: Entry[];
};
export type Command =
  | { action: "open"; selection: Selection; reviewed: string }
  | { action: "advance" | "pause" | "resume" | "end" }
  | { action: "redirect"; medium: Medium; note: string }
  | { action: "reject"; note: string }
  | { action: "adopt" | "rollback"; reviewed: string };

export function institution(openedAt: string): Institution {
  return {
    schema: "rain-observatory/v1",
    id: "commons-" + sha256Json({ openedAt }).slice(0, 24),
    head: null,
    events: [],
  };
}
export function intactInstitution(s: Institution) {
  return s.events.length === 0
    ? s.head === null
    : !!s.head &&
        verifyChain(s.events, s.head) &&
        s.events.every(
          (e) =>
            e.task_id === s.id &&
            e.data.refs.every((n) => Number.isInteger(n) && n > 0 && n < e.seq),
        );
}

export function last<T extends Topic>(events: Entry[], type: T) {
  return [...events].reverse().find((e) => e.data.type === type) as
    (Entry & { data: Data & { type: T } }) | undefined;
}
function groups(s: Institution) {
  return s.events.filter((e) => e.data.type === "open").length;
}
export function digestOf(s: Institution, change: Change) {
  return sha256Json({ session: s.id, head: s.head, change });
}
export function available(s: Institution) {
  const used = new Set(
    s.events.flatMap(({ data: d }) =>
      d.type === "open"
        ? [d.charter.selection.experiment, d.charter.selection.evaluation]
        : [],
    ),
  );
  return episode.held_out.map((_, i) => i).filter((i) => !used.has(i));
}
export function defaults(s: Institution): Selection {
  const remaining = available(s);
  const experiment = remaining.includes(1) ? 1 : remaining[0]!;
  return {
    lead: (["James", "Jasmine", "Luca", "Elena"] as const)[groups(s) % 4]!,
    experiment,
    evaluation: remaining.includes(experiment + 2)
      ? experiment + 2
      : remaining.find((n) => n !== experiment)!,
    medium: "Open call",
    context: null,
  };
}

/** Only a closed question, result, objection and disposition can travel together.
 * The caller must select the exact digest again, even after a rollback. */
export function contextCards(s: Institution): ContextCard[] {
  const cards: ContextCard[] = [];
  for (let i = 1; i <= groups(s); i++) {
    const events = s.events.filter((e) => e.data.round === i);
    const scope = last(events, "open")!.data.charter;
    const term = last(events, "coin"),
      test = last(events, "experiment"),
      art = last(events, "salon"),
      dissent = last(events, "critique");
    const closed = last(events, "adopt") ?? last(events, "reject");
    if (!closed || !term || !test || !dissent || !art || !isPerspective(art.data.author))
      continue;
    const reversal = s.events.find(
      (e) => e.data.type === "rollback" && e.data.change.reverses === closed.seq,
    );
    const body = {
      round: i,
      origin: term.seq,
      question: question(scope.team.lead, scope.procedure).hypothesis,
      salon: {
        ...art.data.followup,
        seq: art.seq,
        author: art.data.author,
        medium: art.data.medium,
      },
      word: term.data.term.word,
      meaning: term.data.term.meaning,
      family: term.data.term.family,
      observation: test.data.text,
      objection: dissent.data.text,
      outcome: closed.data.text + (reversal ? " Reversed at #" + reversal.seq + "." : ""),
      reversal: reversal?.seq ?? null,
      version: scope.procedure.version,
    };
    cards.push({
      ...body,
      id: sha256Json({ session: s.id, body, closure: closed.sha256 }),
    });
  }
  return cards;
}
export function status(s: Institution) {
  const round = groups(s);
  const events = s.events.filter((e) => e.data.round === round);
  const opened = last(events, "open"),
    charter = opened?.data.charter;
  const joined = last(events, "join"),
    proposal = last(events, "proposal"),
    assessment = last(events, "assessment");
  const ended = !!last(s.events, "end");
  const active = !!opened && !ended && !last(events, "adopt") && !last(events, "reject");
  const paused =
    active && (last(events, "pause")?.seq ?? 0) > (last(events, "resume")?.seq ?? 0);
  const adopted: Entry[] = [];
  let rule = original;
  for (const e of s.events) {
    if (e.data.type === "adopt") adopted.push(e);
    if (e.data.type === "rollback") adopted.pop();
    if (e.data.type === "adopt" || e.data.type === "rollback") rule = e.data.change.after;
  }
  const top = adopted.at(-1);
  const redirect = last(events, "redirect"),
    salon = last(events, "salon");
  const encore = !!redirect && !!salon && redirect.seq > salon.seq;
  const failed = last(events, "experiment")?.data.reading === null;
  const change: Change | null =
    active && !paused && !encore && assessment?.data.verdict?.pass && proposal
      ? {
          before: rule,
          after: proposal.data.rule,
          proposal: proposal.seq,
          assessment: assessment.seq,
          reverses: null,
        }
      : !active && !ended && top?.data.type === "adopt"
        ? {
            before: rule,
            after: { ...top.data.change.before, version: rule.version + 1 },
            proposal: top.data.change.proposal,
            assessment: top.data.change.assessment,
            reverses: top.seq,
          }
        : null;
  const canPause =
    active &&
    !paused &&
    events.filter((e) => e.data.type === "pause").length < budget.pauses;
  const canRedirect = paused && !redirect && !failed;
  const next =
    !active || paused || failed
      ? null
      : !joined
        ? "Answer invitation"
        : !last(events, "experiment")
          ? "Run worksheet"
          : !last(events, "coin")
            ? "Name the pattern"
            : !salon || encore
              ? "Hold salon"
              : !last(events, "critique")
                ? "Hear dissent"
                : !proposal
                  ? "Propose revision"
                  : !last(events, "check")
                    ? "Test another system"
                    : !assessment
                      ? "Read evaluation"
                      : null;
  return {
    round,
    events,
    charter,
    joined,
    proposal,
    assessment,
    ended,
    active,
    paused,
    rule,
    change,
    canPause,
    canRedirect,
    next,
    failed,
    canOpen: !active && !ended && round < budget.groups,
  };
}

export function charterFor(s: Institution, selection: Selection): Charter {
  const view = status(s);
  const { experiment, evaluation, lead, medium, context } = selection;
  const remaining = available(s);
  const card = context === null ? null : contextCards(s).find((c) => c.id === context);
  if (
    !intactInstitution(s) ||
    !view.canOpen ||
    !archiveIntact(episode) ||
    !isPerspective(lead) ||
    !remaining.includes(experiment) ||
    !remaining.includes(evaluation) ||
    experiment === evaluation ||
    !Object.hasOwn(selection, "context") ||
    Object.keys(selection).length !== 5 ||
    (medium !== "Open call" && !media.includes(medium)) ||
    card === undefined
  )
    throw new Error("Select a fresh pair and review the context again.");
  return {
    session: s.id,
    head: s.head,
    round: view.round + 1,
    selection: { ...selection },
    inputs: [experiment, evaluation].map((i) => {
      const row = episode.held_out[i]!;
      return { id: row.system_id, oscillator: { ...row.oscillator } };
    }),
    archive: evidence.sha256,
    worksheet: attackMethod,
    criterion,
    team: proposeTeam(experiment, lead),
    procedure: { ...view.rule },
    context: card,
    limits: budget,
  };
}

// The host seals these in the same envelope as CollabJournal. The subtype in
// data describes the demonstration. No event here has a claim standing.
const kinds: Record<Topic, string> = {
  open: "episode.opened",
  question: "message.hypothesis",
  decline: "message.concession",
  join: "message.design",
  experiment: "run.recorded",
  coin: "message.design",
  salon: "message.design",
  critique: "message.challenge",
  proposal: "message.revision",
  check: "run.recorded",
  assessment: "message.verification",
  adopt: "episode.closed",
  rollback: "message.revision",
  redirect: "message.revision",
  pause: "message.revision",
  resume: "message.revision",
  reject: "episode.closed",
  end: "episode.closed",
};
function append(
  s: Institution,
  at: string,
  author: Author,
  text: string,
  payload: Content,
  refs: number[] = [],
): Institution {
  if (s.events.length >= budget.events || refs.some((n) => !s.events[n - 1]))
    throw new Error("Event limit or unknown parent.");
  const round = payload.type === "open" ? payload.charter.round : groups(s);
  const scripted = isPerspective(author);
  const data: Data = { round, author, text, refs, ...payload };
  const event = journalEntry(
    s.events.at(-1),
    at,
    s.id,
    scripted ? "rain-" + author.toLowerCase() : author,
    kinds[payload.type],
    scripted ? "scripted" : author,
    data,
  );
  return { ...s, events: [...s.events, event], head: event.sha256 };
}
function note(raw: string) {
  if (typeof raw !== "string" || raw.length > 200 || UNSAFE_TEXT.test(raw))
    throw new Error("Use up to 200 plain text characters.");
  return raw.trim();
}
function measure(index: number) {
  try {
    return worksheet(index);
  } catch {
    return null;
  }
}

export function transition(s: Institution, command: Command, at: string): Institution {
  const v = status(s);
  if (v.ended || !intactInstitution(s) || new Date(at).toISOString() !== at)
    throw new Error("Closed or invalid journal.");
  const parent = s.events.length ? [s.events.length] : [];
  if (command.action === "end")
    return append(
      s,
      at,
      "person",
      v.active
        ? "Group disbanded. Unfinished work retained."
        : "Visit ended. No further activity.",
      { type: "end" },
      parent,
    );
  if (command.action === "open") {
    const charter = charterFor(s, command.selection);
    if (command.reviewed !== sha256Json(charter))
      throw new Error("Review this precise charter first.");
    const { team, context, procedure } = charter;
    const q = question(team.lead, procedure);
    const source = context ? [context.origin] : [];
    const mandate = s.events.find(
      ({ data }) =>
        (data.type === "adopt" || data.type === "rollback") &&
        data.change.after.version === procedure.version,
    );
    const opened = append(
      s,
      at,
      "person",
      "Authorized two worksheet calculations under procedure v" + procedure.version + ".",
      { type: "open", charter, approval: command.reviewed, identity_verified: false },
      [
        ...source,
        ...(context ? [context.salon.seq] : []),
        ...(mandate ? [mandate.seq] : []),
      ],
    );
    const prompt = context
      ? "Does “" + context.word + "” survive a fresh test? Treat it as a question. "
      : "";
    return append(
      opened,
      at,
      team.lead,
      prompt + q.hypothesis + " " + team.invited + ", will you design the comparison?",
      { type: "question", invite: team.invited },
      [opened.events.length, ...source],
    );
  }
  if (command.action === "adopt" || command.action === "rollback") {
    const c = v.change;
    if (
      !c ||
      command.action !== (c.reverses ? "rollback" : "adopt") ||
      command.reviewed !== digestOf(s, c)
    )
      throw new Error("No matching reviewed decision.");
    return append(
      s,
      at,
      "person",
      (c.reverses ? "Restored" : "Adopted") +
        " as v" +
        c.after.version +
        " · " +
        windowTitles[c.after.window] +
        ". The " +
        c.after.chair +
        " can curate the next salon.",
      {
        type: command.action,
        change: c,
        approval: command.reviewed,
        identity_verified: false,
      },
      [c.proposal, c.assessment, ...(c.reverses ? [c.reverses] : [])],
    );
  }
  if (!v.active) throw new Error("No open group.");
  if (command.action === "reject") {
    const reason = note(command.note);
    return append(
      s,
      at,
      "person",
      (v.proposal ? "Revision rejected." : "Investigation abandoned.") +
        " " +
        (reason || "No reason supplied."),
      { type: "reject" },
      parent,
    );
  }
  if (command.action === "pause" && v.canPause)
    return append(s, at, "person", "Work paused.", { type: "pause" }, parent);
  if (command.action === "resume" && v.paused)
    return append(
      s,
      at,
      "person",
      "Work resumed. Limits unchanged.",
      { type: "resume" },
      parent,
    );
  if (command.action === "redirect" && v.canRedirect && media.includes(command.medium))
    return append(
      s,
      at,
      "person",
      "Redirect the salon to " + command.medium.toLowerCase() + ". " + note(command.note),
      { type: "redirect", medium: command.medium },
      parent,
    );
  if (command.action !== "advance" || !v.next)
    throw new Error("This step is unavailable.");
  return advance(s, at, v);
}

function advance(s: Institution, at: string, v: ReturnType<typeof status>): Institution {
  const { events, joined, proposal, rule } = v;
  const { selection, team, context } = v.charter!;
  const { lead, invited, reserve, reviewer } = team;
  const opening = last(events, "question")!;
  if (!joined) {
    const declined = last(events, "decline");
    const answer = invitationAnswer(team, selection.experiment);
    if (!declined && !answer.accepts)
      return append(
        s,
        at,
        invited,
        answer.reason + " " + reserve + ", take the second chair?",
        { type: "decline", invite: reserve },
        [opening.seq],
      );
    const partner = declined ? reserve : invited;
    return append(
      s,
      at,
      partner,
      "I’ll join " +
        lead +
        ". " +
        (declined ? "" : answer.reason + " ") +
        "Compare all thirteen marks. What would change our minds? " +
        question(lead, rule).falsifier,
      { type: "join", partner, critic: declined ? invited : reserve },
      declined ? [opening.seq, declined.seq] : [opening.seq],
    );
  }
  const { partner, critic } = joined.data;
  const test = last(events, "experiment");
  if (!test) {
    const reading = measure(selection.experiment);
    const result = reading && resultOf(lead, rule, reading);
    const expected = context?.salon.prediction;
    const observed =
      reading && context && salonQuestion(context.salon.medium, reading.sheet).prediction;
    const followup =
      expected && observed
        ? { expected, observed, matches: observed === expected }
        : null;
    return append(
      s,
      at,
      "host",
      result
        ? (result.holds ? "Consistent on this grid. " : "Counterexample. ") +
            result.values
        : "Worksheet failed. The attempt is retained. Close this group to continue.",
      { type: "experiment", reading, holds: result?.holds ?? null, followup },
      [opening.seq, joined.seq, ...(context ? [context.salon.seq] : [])],
    );
  }
  const r = test.data.reading!;
  const named = last(events, "coin");
  if (!named) {
    const term = coin(r, partner);
    const repeated = context ? context.family === term.family : null;
    const comparison = context
      ? " The earlier phrase “" +
        context.word +
        "” " +
        (repeated
          ? "fits this worksheet too. Two systems still leave the general case open."
          : "doesn’t fit this worksheet. Keep the counterexample with the name.")
      : "";
    return append(
      s,
      at,
      partner,
      "Call it “" + term.word + "”. " + term.meaning + comparison,
      { type: "coin", term, repeated },
      [test.seq, ...(context ? [context.origin] : [])],
    );
  }
  const word = named.data.term.word;
  const previous = last(events, "salon"),
    redirect = last(events, "redirect");
  if (!previous || (redirect && redirect.seq > previous.seq)) {
    const curator = rule.chair === "partner" ? partner : lead;
    const author = curator === partner ? lead : partner;
    const medium =
      redirect?.data.medium ??
      (selection.medium === "Open call" ? chooseMedium(r, curator) : selection.medium);
    const piece = artwork(medium, r.sheet, word);
    return append(
      s,
      at,
      author,
      piece.text,
      {
        type: "salon",
        medium,
        piece,
        curator,
        credit: partner,
        followup: salonQuestion(medium, r.sheet),
      },
      [
        named.seq,
        test.seq,
        ...(redirect ? [redirect.seq] : []),
        ...(previous ? [previous.seq] : []),
      ],
    );
  }
  const critique = last(events, "critique");
  if (!critique)
    return append(
      s,
      at,
      critic,
      "I’m wary of “" + word + "”. " + objection(r),
      { type: "critique" },
      [named.seq, previous.seq, test.seq],
    );
  if (!proposal) {
    const change = proposeRule(rule, r);
    return append(
      s,
      at,
      lead,
      "Keep “" +
        word +
        "” as shorthand for this pattern. Try “" +
        windowTitles[change.window] +
        "” instead of “" +
        windowTitles[rule.window] +
        "”. Let the " +
        change.chair +
        " curate the next salon.",
      { type: "proposal", rule: change },
      [critique.seq, named.seq, test.seq],
    );
  }
  const check = last(events, "check");
  if (!check) {
    const reading = measure(selection.evaluation);
    return append(
      s,
      at,
      "host",
      reading
        ? "Separate worksheet · system " +
            numberOf(selection.evaluation + 1) +
            ". Steady grid winner " +
            reading.target.toFixed(2) +
            "."
        : "Second worksheet failed. Adoption is blocked.",
      { type: "check", reading },
      [proposal.seq],
    );
  }
  const verdict =
    check.data.reading && assess(rule, proposal.data.rule, r, check.data.reading);
  return append(
    s,
    at,
    reviewer,
    verdict
      ? verdict.reason +
          " Error in grid steps, first system " +
          verdict.first.before +
          " → " +
          verdict.first.after +
          ", second system " +
          verdict.second.before +
          " → " +
          verdict.second.after +
          "."
      : "There is no usable check. I can’t recommend adoption.",
    { type: "assessment", verdict },
    [proposal.seq, check.seq, test.seq],
  );
}
