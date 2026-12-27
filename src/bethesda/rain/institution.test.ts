import { afterEach, describe, expect, it, vi } from "vitest";
import { checkEventChain } from "../../rain/interop/contract";
import { PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { connections } from "./InstitutionMap";
import * as lab from "./institutionLab";
import {
  available,
  budget,
  charterFor,
  contextCards,
  defaults,
  digestOf,
  institution,
  intactInstitution,
  last,
  status,
  transition,
  type Command,
  type Institution,
  type Selection,
} from "./institution";

const at = "2026-01-01T00:00:00.000Z";
const start = () => institution(at);
const act = (s: Institution, c: Command) => transition(s, c, at);
const step = (s: Institution) => act(s, { action: "advance" });
function group(s = start(), options: Partial<Selection> = {}) {
  const selection = { ...defaults(s), ...options };
  return act(s, {
    action: "open",
    selection,
    reviewed: sha256Json(charterFor(s, selection)),
  });
}
function finish(s: Institution) {
  while (status(s).next) s = step(s);
  return s;
}
const authorize = (s: Institution, action: "adopt" | "rollback") =>
  act(s, { action, reviewed: digestOf(s, status(s).change!) });
const reject = (s: Institution) => act(s, { action: "reject", note: "Record the miss." });
afterEach(() => {
  vi.restoreAllMocks();
});

describe("a visit to the offline institution", () => {
  it("binds the grant to the exact pair, proposal, visit and reviewed sources", () => {
    const s = start(),
      selection = defaults(s),
      scope = charterFor(s, selection);
    const reviewed = sha256Json(scope);
    expect(scope.limits.modelCalls).toBe(0);
    expect(scope.context).toBeNull();
    expect(scope.inputs).toHaveLength(2);
    expect(scope.inputs[0]!.id).not.toEqual(scope.inputs[1]!.id);
    for (const edit of [
      { lead: "Elena" as const },
      { evaluation: selection.experiment },
      { experiment: -1 },
      { context: "old" },
      { medium: "Poem" as const },
      { extra: "expand permissions" },
    ])
      expect(() =>
        act(s, { action: "open", selection: { ...selection, ...edit }, reviewed }),
      ).toThrow();
    expect(() =>
      act(institution("later"), { action: "open", selection, reviewed }),
    ).toThrow();
    expect(() => step(s)).toThrow();
    const opened = group(s);
    expect(() => group(opened)).toThrow();
    expect(() => act(opened, { action: "adopt", reviewed })).toThrow();
    expect(s.events).toEqual([]);
    const abandoned = reject(opened);
    expect(available(abandoned)).not.toContain(selection.experiment);
    expect(available(abandoned)).not.toContain(selection.evaluation);
    expect(contextCards(abandoned)).toEqual([]);
    expect(last(abandoned.events, "reject")?.data.text).toContain("abandoned");
  });

  it("lets each seat lead and a declining collaborator challenge the eventual pair", () => {
    const accepted = new Set<Perspective>();
    const declined = new Set<Perspective>();
    for (const lead of PERSPECTIVES) {
      const partners = new Set<Perspective>();
      for (const i of available(start())) {
        const t = lab.proposeTeam(i, lead);
        expect(new Set(Object.values(t))).toEqual(new Set(PERSPECTIVES));
        const response = lab.invitationAnswer(t, i);
        (response.accepts ? accepted : declined).add(t.invited);
        partners.add(response.accepts ? t.invited : t.reserve);
      }
      expect(partners).toEqual(new Set(PERSPECTIVES.filter((p) => p !== lead)));
    }
    expect(accepted).toEqual(new Set(PERSPECTIVES));
    expect(declined).toEqual(accepted);
    const paired = finish(group(start(), { experiment: 9 }));
    expect(status(paired).joined?.data.partner).toBe("Elena");
    expect(last(paired.events, "coin")?.data.author).toBe("Elena");
    expect(last(paired.events, "salon")?.data.author).toBe("Elena");
    const i = available(start()).find(
      (n) => !lab.invitationAnswer(lab.proposeTeam(n, "James"), n).accepts,
    )!;
    const s = finish(group(start(), { experiment: i, evaluation: i === 0 ? 1 : 0 }));
    const { joined, charter, events } = status(s);
    const { invited, reserve, lead, reviewer } = charter!.team;
    expect(joined!.data).toMatchObject({ partner: reserve, critic: invited });
    expect(last(events, "critique")!.data.author).toBe(invited);
    expect(last(events, "assessment")!.data.author).toBe(reviewer);
    expect(connections(events)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ from: lead, to: invited, type: "invite" }),
        expect.objectContaining({ from: invited, to: reserve, type: "invite" }),
        expect.objectContaining({ from: reserve, to: lead, type: "collaboration" }),
        expect.objectContaining({ from: invited, to: reserve, type: "challenge" }),
      ]),
    );
    expect(connections(events)).not.toContainEqual(
      expect.objectContaining({ from: reserve, to: invited, type: "collaboration" }),
    );
  });

  it("freezes the first method before measuring a second system and checks the grid independently", () => {
    const sheet = vi.spyOn(lab, "worksheet");
    let s = group();
    expect(sheet).not.toHaveBeenCalled();
    while (!status(s).proposal) s = step(s);
    expect(sheet.mock.calls).toEqual([[1]]);
    expect(status(s).change).toBeNull();
    const first = last(s.events, "experiment")!.data.reading!;
    expect(last(s.events, "experiment")!.data.holds).toBe(false);
    expect(first.errors.early).toBe(4);
    expect(() =>
      lab.assess(lab.original, status(s).proposal!.data.rule, first, first),
    ).toThrow();
    const reviewed = finish(s);
    expect(sheet.mock.calls).toEqual([[1], [3]]);
    expect(status(reviewed).assessment!.data.verdict).toMatchObject({
      pass: true,
      first: { before: 4, after: 0 },
      second: { before: 0, after: 0 },
    });
    expect(status(reviewed).rule).toEqual(lab.original);
    expect(() => step(reviewed)).toThrow();
    expect(checkEventChain(reviewed.events)).toEqual([]);
    for (const e of reviewed.events) {
      expect(e.generation).toBe(
        e.data.author === "person"
          ? "person"
          : e.data.author === "host"
            ? "host"
            : "scripted",
      );
      expect(e.data.refs.every((n) => n > 0 && n < e.seq)).toBe(true);
    }
    expect(last(reviewed.events, "coin")!.data.term.word).toBe("Paper drift");
    expect(last(reviewed.events, "salon")!.data).toMatchObject({
      author: "Jasmine",
      curator: "James",
      medium: "Mathematical print",
    });
  });

  it("requires an exact operator decision, propagates the chair, and appends a reversal", () => {
    const s = finish(group());
    const c = status(s).change!;
    const reviewed = digestOf(s, c);
    expect(() =>
      act(s, { action: "adopt", reviewed: digestOf(s, { ...c, after: c.before }) }),
    ).toThrow();
    expect(() => act(s, { action: "rollback", reviewed })).toThrow();
    const resumed = act(act(s, { action: "pause" }), { action: "resume" });
    expect(() => act(resumed, { action: "adopt", reviewed })).toThrow();
    const adopted = authorize(s, "adopt");
    expect(status(adopted).rule).toMatchObject({
      window: "late",
      chair: "partner",
      version: 2,
    });
    const follow = finish(group(adopted));
    expect(status(follow).charter!.context).toBeNull();
    expect(last(follow.events, "experiment")!.data.followup).toBeNull();
    expect(last(follow.events, "open")!.data.refs).toEqual([adopted.events.length]);
    expect(last(follow.events, "salon")!.data.curator).toBe(
      status(follow).joined!.data.partner,
    );
    expect(status(follow).assessment!.data.verdict?.pass).toBe(false);
    expect(status(follow).change).toBeNull();
    expect(() => act(follow, { action: "adopt", reviewed })).toThrow();
    const past = reject(follow);
    expect(status(past).rule.version).toBe(2);
    const restored = authorize(past, "rollback");
    expect(status(restored).rule).toEqual({ ...lab.original, version: 3 });
    expect(restored.events.slice(0, -1)).toEqual(past.events);
    expect(last(restored.events, "rollback")!.data.change.reverses).toBe(
      adopted.events.length,
    );
    expect(status(restored).change).toBeNull();
    expect(checkEventChain(restored.events)).toEqual([]);
  });

  it("carries dissent only with selected, current context, then tests the term against new data", () => {
    const prior = authorize(finish(group()), "adopt");
    const card = contextCards(prior)[0]!;
    expect(card.salon).toMatchObject({
      author: "Jasmine",
      medium: "Mathematical print",
      prediction: "2 angles",
    });
    expect(card.objection).toBe(last(prior.events, "critique")!.data.text);
    expect(group(prior).events.at(-1)!.data.refs).not.toContain(card.origin);
    const next = authorize(prior, "rollback");
    expect(() => group(next, { context: card.id })).toThrow();
    const updated = contextCards(next)[0]!;
    expect(updated.outcome).toContain("Reversed");
    const cited = finish(group(next, { context: updated.id }));
    const v = status(cited);
    expect(v.charter!.context).toEqual(updated);
    const experiment = last(v.events, "experiment")!;
    expect(experiment.data.followup).toEqual({
      expected: "2 angles",
      observed: "2 angles",
      matches: true,
    });
    expect(experiment.data.refs).toContain(updated.salon.seq);
    const counterexample = finish(
      group(next, { context: updated.id, experiment: 2, evaluation: 0 }),
    );
    const independent = finish(group(next, { experiment: 2, evaluation: 0 }));
    expect(last(counterexample.events, "experiment")!.data.followup).toMatchObject({
      matches: false,
    });
    expect(status(counterexample).assessment?.data.verdict).toEqual(
      status(independent).assessment?.data.verdict,
    );
    expect(last(v.events, "question")!.data.refs).toContain(card.origin);
    const term = last(v.events, "coin")!;
    expect(term.data.refs).toContain(card.origin);
    expect(term.data.repeated).toBe(term.data.term.family === card.family);
    expect(last(v.events, "experiment")!.data.reading!.sheet.index).not.toBe(
      defaults(start()).experiment,
    );
    expect(() => group(start(), { context: updated.id })).toThrow();
  });

  it("retains the first work on redirection and freezes paused, ended and historical records", () => {
    let s = group();
    while (!last(s.events, "salon")) s = step(s);
    const first = last(s.events, "salon")!;
    const p = act(s, { action: "pause" });
    expect(() => step(p)).toThrow();
    expect(() => act(p, { action: "reject", note: "\u202ehide" })).toThrow();
    const redirect = {
      action: "redirect",
      medium: "Poem",
      note: "Fewer lines.",
    } as const;
    const redirected = act(p, redirect);
    expect(() => act(redirected, redirect)).toThrow();
    s = step(act(redirected, { action: "resume" }));
    expect(last(s.events, "salon")!.data.medium).toBe("Poem");
    expect(last(s.events, "salon")!.data.refs).toContain(first.seq);
    expect(s.events.filter((e) => e.data.type === "experiment")).toHaveLength(1);
    const twice = act(act(s, { action: "pause" }), { action: "resume" });
    expect(() => act(twice, { action: "pause" })).toThrow();
    const ended = act(twice, { action: "end" });
    expect(status(ended)).toMatchObject({
      ended: true,
      active: false,
      change: null,
      canOpen: false,
    });
    for (const action of ["advance", "end", "pause"] as const)
      expect(() => act(ended, { action })).toThrow();
    const changed = structuredClone(twice);
    changed.events[0]!.data.text = "rewritten";
    expect(intactInstitution(changed)).toBe(false);
    expect(() => step(changed)).toThrow();
    expect(checkEventChain(ended.events)).toEqual([]);
  });

  it("records failed worksheets instead of retrying or approving", () => {
    const fn = vi.spyOn(lab, "worksheet");
    fn.mockImplementationOnce(() => {
      throw new Error("fixture");
    });
    const failed = finish(group());
    expect(status(failed)).toMatchObject({ failed: true, change: null, next: null });
    expect(last(failed.events, "experiment")!.data.reading).toBeNull();
    let s = group(reject(failed));
    while (!status(s).proposal) s = step(s);
    fn.mockImplementationOnce(() => {
      throw new Error("fixture");
    });
    const noCheck = finish(s);
    expect(last(noCheck.events, "check")!.data.reading).toBeNull();
    expect(status(noCheck).assessment?.data.verdict).toBeNull();
    expect(status(noCheck).change).toBeNull();
    expect(fn).toHaveBeenCalledTimes(3);
    expect(checkEventChain(reject(noCheck).events)).toEqual([]);
  });

  it("exhausts the four groups with the maximum interruptions and no silent reset", () => {
    let s = start();
    for (const medium of lab.media) {
      s = group(s, { medium });
      while (!last(status(s).events, "salon")) s = step(s);
      expect(last(s.events, "salon")!.data.medium).toBe(medium);
      s = act(act(s, { action: "pause" }), {
        action: "redirect",
        medium: "Data drawing",
        note: "",
      });
      s = step(act(s, { action: "resume" }));
      s = act(act(s, { action: "pause" }), { action: "resume" });
      s = finish(s);
      s = status(s).change ? authorize(authorize(s, "adopt"), "rollback") : reject(s);
    }
    expect(status(s).canOpen).toBe(false);
    expect(() => group(s)).toThrow();
    expect(s.events.filter((e) => e.kind === "run.recorded")).toHaveLength(
      budget.groups * budget.worksheetsPerGroup,
    );
    expect(s.events.filter((e) => e.data.type === "salon")).toHaveLength(8);
    const end = act(s, { action: "end" });
    expect(end.events.length).toBeLessThanOrEqual(budget.events);
    expect(checkEventChain(end.events)).toEqual([]);
  });
});
