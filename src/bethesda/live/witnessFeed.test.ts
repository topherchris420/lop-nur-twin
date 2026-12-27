import { afterEach, describe, expect, it, vi } from "vitest";
import { HeadlessBethesdaLife } from "../life/headless";
import { witness, type LifeObservation } from "../life/observation";
import {
  addSample,
  followWitness,
  HIDDEN_RELEASE_MS,
  presentPose,
  retryDelay,
  SILENT_AFTER_MS,
  span,
  type Feed,
  type Sample,
} from "./witnessFeed";

const life = new HeadlessBethesdaLife({
  seed: 393977,
  pedestrians: 12,
  vehicles: 2,
  buses: 1,
  statisticalPopulation: 30,
});
const base = life.observation({
  individual: "c".repeat(64),
  epoch: 2,
  checkpoint: { sequence: 0, tick: 0, committedUtc: "2026-10-26T15:00:00.000Z" },
  checkpointing: false,
  observedUtc: "2026-10-26T15:00:00.000Z",
});
const at = (tick: number, x: number, z: number, yaw = 0): LifeObservation => ({
  ...base,
  tick,
  fly: { ...base.fly, position: [x, 0, z], yaw },
});

describe("presenting the fly between observations", () => {
  it("keeps one sample per tick, the newest few", () => {
    let s: Sample[] = [];
    s = addSample(s, at(10, 0, 0), 0);
    s = addSample(s, at(10, 5, 5), 100);
    s = addSample(s, at(9, 5, 5), 200);
    expect(s).toHaveLength(1);
    for (let i = 0; i < 20; i++) s = addSample(s, at(11 + i, i, 0), 1000 * (i + 1), 8);
    expect(s).toHaveLength(8);
    expect(s.at(-1)!.tick).toBe(30);
  });

  it("interpolates behind the newest, and never goes past it", () => {
    const s = [at(10, 0, 0), at(20, 1, 2)].reduce<Sample[]>(
      (acc, o, i) => addSample(acc, o, i * 1000),
      [],
    );
    expect(presentPose(s, 500, 0)).toMatchObject({ x: 0.5, z: 1 });
    expect(presentPose(s, 5000, 0)).toMatchObject({ x: 1, z: 2 });
    expect(presentPose(s, -10, 0)).toMatchObject({ x: 0, z: 0 });
    expect(presentPose([], 0)).toBeNull();
  });

  it("turns the short way round", () => {
    const s = [at(10, 0, 0, 3.0), at(20, 0, 0, -3.0)].reduce<Sample[]>(
      (acc, o, i) => addSample(acc, o, i * 1000),
      [],
    );
    const { yaw } = presentPose(s, 500, 0)!;
    expect(Math.abs(Math.cos(yaw) + 1)).toBeLessThan(0.01);
  });

  it("jumps across a pause or a restart instead of gliding", () => {
    const far = [at(10, 0, 0), at(20, 50, 0)].reduce<Sample[]>(
      (acc, o, i) => addSample(acc, o, i * 1000),
      [],
    );
    expect(presentPose(far, 500, 0)).toMatchObject({ x: 50 });
    const late = [at(10, 0, 0), at(900, 1, 0)].reduce<Sample[]>(
      (acc, o, i) => addSample(acc, o, i * 1000),
      [],
    );
    expect(presentPose(late, 500, 0)).toMatchObject({ x: 1 });
  });
});

class FakeSource {
  static CLOSED = 2;
  static made: FakeSource[] = [];
  readyState = 1;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) {
    FakeSource.made.push(this);
  }
  close() {
    this.closed = true;
  }
}

describe("following the witness", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    FakeSource.made = [];
  });

  it("passes on each witness it can read, reports the rest, and reopens a refused stream", () => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    const feeds: Feed[] = [];
    const stop = followWitness((f) => feeds.push(f), {
      origin: "https://observer.test",
      retryMs: 1000,
      now: () => 7,
    });
    const s = FakeSource.made[0]!;
    expect(s.url).toBe("https://observer.test/v1/stream");
    s.onmessage!({ data: JSON.stringify(witness(base, Date.parse(base.observedUtc))) });
    s.onmessage!({ data: JSON.stringify({ status: "live" }) });
    s.readyState = FakeSource.CLOSED;
    s.onerror!();
    expect(feeds.map((f) => f.kind)).toEqual(["connecting", "witness", "lost", "lost"]);
    expect(feeds[1]).toMatchObject({
      kind: "witness",
      at: 7,
      witness: { status: "live" },
    });
    expect(feeds[2]).toMatchObject({ cause: "unreadable", last: null });
    expect(feeds[3]).toMatchObject({ cause: "unreachable", last: { status: "live" } });
    vi.advanceTimersByTime(1000);
    expect(FakeSource.made).toHaveLength(2);
    stop();
    expect(FakeSource.made[1]!.closed).toBe(true);
  });

  it("recovers a silent connection even before its first observation", () => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    const feeds: Feed[] = [];
    const stop = followWitness((f) => feeds.push(f), { retryMs: 1000 });
    vi.advanceTimersByTime(SILENT_AFTER_MS);
    expect(FakeSource.made[0]!.closed).toBe(true);
    expect(feeds.at(-1)).toMatchObject({
      kind: "lost",
      cause: "unreachable",
      last: null,
    });
    vi.advanceTimersByTime(1000);
    expect(FakeSource.made).toHaveLength(2);
    stop();
  });

  it("resets the silence deadline on messages and retains the last witness on loss", () => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    const feeds: Feed[] = [];
    const stop = followWitness((f) => feeds.push(f), { retryMs: 1000 });
    const s = FakeSource.made[0]!;
    const data = JSON.stringify(witness(base, Date.parse(base.observedUtc)));
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(SILENT_AFTER_MS - 1);
      s.onmessage!({ data });
      expect(s.closed).toBe(false);
    }
    vi.advanceTimersByTime(SILENT_AFTER_MS);
    expect(feeds.at(-1)).toMatchObject({
      kind: "lost",
      last: { observation: { individual: base.individual } },
    });
    vi.advanceTimersByTime(1000);
    FakeSource.made[1]!.onmessage!({ data });
    expect(feeds.at(-1)).toMatchObject({ kind: "witness" });
    stop();
  });

  it("leaves transient reconnection to the browser while messages resume", () => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    const stop = followWitness(() => {}, { retryMs: 1000 });
    const s = FakeSource.made[0]!;
    s.readyState = 0;
    s.onerror!();
    vi.advanceTimersByTime(1000);
    expect(FakeSource.made).toHaveLength(1);
    expect(s.closed).toBe(false);
    s.onmessage!({ data: JSON.stringify(witness(base, Date.parse(base.observedUtc))) });
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("schedules only one retry and ignores callbacks from a replaced connection", () => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    const feeds: Feed[] = [];
    const stop = followWitness((f) => feeds.push(f), { retryMs: 1000 });
    const s = FakeSource.made[0]!;
    const error = s.onerror!;
    const message = s.onmessage!;
    s.readyState = FakeSource.CLOSED;
    error();
    error();
    vi.advanceTimersByTime(1000);
    expect(FakeSource.made).toHaveLength(2);
    const count = feeds.length;
    error();
    message({ data: JSON.stringify(witness(base, Date.parse(base.observedUtc))) });
    expect(feeds).toHaveLength(count);
    expect(FakeSource.made[1]!.closed).toBe(false);
    stop();
  });

  it.each([false, true])(
    "stops callbacks and timers with a pending retry: %s",
    (pending) => {
      vi.useFakeTimers();
      vi.stubGlobal("EventSource", FakeSource);
      const feeds: Feed[] = [];
      const stop = followWitness((f) => feeds.push(f), { retryMs: 1000 });
      const s = FakeSource.made[0]!;
      const message = s.onmessage!;
      const error = s.onerror!;
      if (pending) {
        s.readyState = FakeSource.CLOSED;
        error();
      }
      stop();
      const count = feeds.length;
      message({ data: JSON.stringify(witness(base, Date.parse(base.observedUtc))) });
      error();
      vi.advanceTimersByTime(30_000);
      expect(feeds).toHaveLength(count);
      expect(FakeSource.made).toHaveLength(1);
      expect(s.closed).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    },
  );
});

describe("a crowd following the witness", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    FakeSource.made = [];
  });

  /** A page that can be hidden and shown. */
  function fakePage() {
    const page = new EventTarget() as EventTarget & { visibilityState: string };
    page.visibilityState = "visible";
    vi.stubGlobal("document", page);
    return (state: "hidden" | "visible") => {
      page.visibilityState = state;
      page.dispatchEvent(new Event("visibilitychange"));
    };
  }

  it("waits longer each time it is refused, up to a limit, and never in step", () => {
    const earliest = [0, 1, 2, 3, 4, 20].map((n) => retryDelay(n, 1000, 0));
    const latest = [0, 1, 2, 3, 4, 20].map((n) => retryDelay(n, 1000, 1));
    expect(earliest).toEqual([500, 1000, 2000, 4000, 4000, 4000]);
    expect(latest).toEqual([1000, 2000, 4000, 8000, 8000, 8000]);
  });

  it("backs off while refused and starts again once served", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(1);
    vi.stubGlobal("EventSource", FakeSource);
    const stop = followWitness(() => {}, { retryMs: 1000 });
    const refuse = () => {
      const s = FakeSource.made.at(-1)!;
      s.readyState = FakeSource.CLOSED;
      s.onerror!();
    };
    refuse();
    vi.advanceTimersByTime(1000);
    expect(FakeSource.made).toHaveLength(2);
    refuse();
    vi.advanceTimersByTime(1999);
    expect(FakeSource.made).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeSource.made).toHaveLength(3);
    FakeSource.made[2]!.onmessage!({
      data: JSON.stringify(witness(base, Date.parse(base.observedUtc))),
    });
    refuse();
    vi.advanceTimersByTime(1000);
    expect(FakeSource.made).toHaveLength(4);
    stop();
  });

  it("gives its connection up while hidden and takes one again when looked at", () => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    const show = fakePage();
    const feeds: Feed[] = [];
    const stop = followWitness((f) => feeds.push(f), { retryMs: 1000 });
    const data = JSON.stringify(witness(base, Date.parse(base.observedUtc)));
    const tick = (ms: number) => {
      // The observer keeps sending, so only the hidden tab can end the stream.
      for (let t = 0; t < ms; t += 1000) {
        vi.advanceTimersByTime(1000);
        FakeSource.made.at(-1)!.onmessage?.({ data });
      }
    };
    show("hidden");
    tick(HIDDEN_RELEASE_MS - 1000);
    show("visible");
    tick(HIDDEN_RELEASE_MS);
    expect(FakeSource.made).toHaveLength(1);
    expect(FakeSource.made[0]!.closed).toBe(false);

    show("hidden");
    tick(HIDDEN_RELEASE_MS);
    expect(FakeSource.made[0]!.closed).toBe(true);
    expect(feeds.at(-1)).toMatchObject({
      kind: "lost",
      cause: "hidden",
      last: { status: "live" },
    });
    vi.advanceTimersByTime(10 * HIDDEN_RELEASE_MS);
    expect(FakeSource.made).toHaveLength(1);

    show("visible");
    expect(FakeSource.made).toHaveLength(2);
    stop();
    show("hidden");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("spans", () => {
  it("reads as people say them", () => {
    expect([12, 125, 7500, 200_000].map(span)).toEqual([
      "12 s",
      "2 min",
      "2 h 5 min",
      "2 d 7 h",
    ]);
  });
});
