/**
 * The viewer's side of the witness (life/observation.ts): where the one living
 * life is served, and how a page follows it. A viewer only presents what it
 * received. It interpolates between two observations for smooth drawing and
 * never runs, steps or predicts the fly; when the witness is not live it says
 * so, and it never draws a fly of its own in the shared one's place.
 */
import { parseWitness, type LifeObservation, type Witness } from "../life/observation";

/**
 * The observer on the life's VM (deploy/bethesda-life/public.sh). Every CSP
 * copy's `connect-src` allows it, and nothing else of the life.
 */
export const WITNESS_ORIGIN = "https://129-213-139-78.sslip.io";

/** How far behind the newest observation the fly is drawn, so two are always at hand. */
export const PRESENT_DELAY_MS = 1200;
/** No message for this long and the page says it has lost the observer. */
export const SILENT_AFTER_MS = 5000;
/** The observer's connections are finite, so a tab hidden for this long gives its one up. */
export const HIDDEN_RELEASE_MS = 60_000;
/** A refused stream is retried less and less often, never more than this many times slower. */
const MAX_BACKOFF = 8;
/** Observations further apart than this are a jump (a pause, a restart): never interpolated across. */
const JUMP_TICKS = 50;
const JUMP_M = 20;

/** The fly's pose in one observation, with the viewer's clock when it arrived. */
export interface Sample {
  at: number;
  tick: number;
  x: number;
  /** Height in city metres (`model.ts`): the ground's own height where it stands, more in the air. */
  y: number;
  z: number;
  yaw: number;
}

/** `samples` with the observation's pose received at `at`; a tick already held changes nothing. */
export function addSample(
  samples: readonly Sample[],
  o: LifeObservation,
  at: number,
  keep = 8,
): Sample[] {
  const last = samples.at(-1);
  if (last && o.tick <= last.tick) return [...samples];
  const [x, y, z] = o.fly.position;
  return [...samples, { at, tick: o.tick, x, y, z, yaw: o.fly.yaw }].slice(-keep);
}

/** The shorter way round from `a` to `b`, `t` of the way. */
function turn(a: number, b: number, t: number): number {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}

/** Where the fly is drawn: city metres and its heading. */
export interface PresentedPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Where to draw the fly at `now`: between the two samples either side of
 * `now - delay`, the oldest before them, and the newest held after it. Never
 * beyond the newest observation, and never across a jump.
 */
export function presentPose(
  samples: readonly Sample[],
  now: number,
  delay = PRESENT_DELAY_MS,
): PresentedPose | null {
  if (!samples.length) return null;
  const when = now - delay;
  const first = samples[0]!,
    last = samples.at(-1)!;
  const held = (s: Sample): PresentedPose => ({ x: s.x, y: s.y, z: s.z, yaw: s.yaw });
  if (when <= first.at) return held(first);
  if (when >= last.at) return held(last);
  const i = samples.findIndex((s) => s.at > when);
  const a = samples[i - 1]!,
    b = samples[i]!;
  if (b.tick - a.tick > JUMP_TICKS || Math.hypot(b.x - a.x, b.z - a.z) > JUMP_M)
    return held(b);
  const t = (when - a.at) / (b.at - a.at);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    yaw: turn(a.yaw, b.yaw, t),
  };
}

/** What the page shows: the witness as served, or why the page has none. */
export type Feed =
  | { kind: "connecting" }
  | { kind: "witness"; witness: Witness; at: number }
  | { kind: "lost"; reason: string; last: Witness | null };

/**
 * How long to wait before attempt `attempt` (0 for the first retry): doubling
 * from `retryMs`, and somewhere in the later half of each step, so a crowd that
 * lost the observer in the same second does not come back in the same second.
 */
export function retryDelay(attempt: number, retryMs: number, random: number): number {
  const step = retryMs * Math.min(MAX_BACKOFF, 2 ** attempt);
  return step * (0.5 + 0.5 * random);
}

/**
 * Follows the witness stream, calling `onFeed` with every witness and every
 * loss. The browser retries a dropped stream itself; one it refuses (a 429, a
 * proxy error), or one silent for `SILENT_AFTER_MS`, is closed and reopened
 * after `retryDelay`. A page hidden for `HIDDEN_RELEASE_MS` lets its stream go
 * and opens it again when it is next looked at. Returns a function that stops
 * all callbacks and retries.
 */
export function followWitness(
  onFeed: (feed: Feed) => void,
  { origin = WITNESS_ORIGIN, retryMs = 15_000, now = () => performance.now() } = {},
): () => void {
  let source: EventSource | null = null,
    retry: ReturnType<typeof setTimeout> | undefined,
    silence: ReturnType<typeof setTimeout> | undefined,
    release: ReturnType<typeof setTimeout> | undefined,
    last: Witness | null = null,
    attempt = 0,
    released = false,
    stopped = false;
  const disconnect = () => {
    clearTimeout(silence);
    if (source) {
      source.onmessage = null;
      source.onerror = null;
      source.close();
      source = null;
    }
  };
  const reconnect = () => {
    disconnect();
    if (!stopped && !released && retry === undefined)
      retry = setTimeout(
        () => {
          retry = undefined;
          open();
        },
        retryDelay(attempt++, retryMs, Math.random()),
      );
  };
  const watchSilence = () => {
    clearTimeout(silence);
    silence = setTimeout(() => {
      if (stopped) return;
      reconnect();
      onFeed({
        kind: "lost",
        reason: "the observer stopped sending observations; retrying",
        last,
      });
    }, SILENT_AFTER_MS);
  };
  const open = () => {
    if (stopped) return;
    const current = new EventSource(`${origin}/v1/stream`);
    source = current;
    watchSilence();
    current.onmessage = (e: MessageEvent<string>) => {
      if (stopped || source !== current) return;
      watchSilence();
      let parsed: Witness;
      try {
        parsed = parseWitness(JSON.parse(e.data));
      } catch (err) {
        onFeed({
          kind: "lost",
          reason: `the observer sent a witness this page cannot read (${err instanceof Error ? err.message : String(err)})`,
          last: null,
        });
        return;
      }
      last = parsed;
      attempt = 0;
      onFeed({ kind: "witness", witness: parsed, at: now() });
    };
    current.onerror = () => {
      if (stopped || source !== current) return;
      if (current.readyState === EventSource.CLOSED) reconnect();
      onFeed({ kind: "lost", reason: "the observer cannot be reached; retrying", last });
    };
  };
  const onVisibility = () => {
    clearTimeout(release);
    if (document.visibilityState === "hidden") {
      release = setTimeout(() => {
        released = true;
        clearTimeout(retry);
        retry = undefined;
        disconnect();
        onFeed({
          kind: "lost",
          reason: "this page stopped following while its tab was hidden; reconnecting",
          last,
        });
      }, HIDDEN_RELEASE_MS);
    } else if (released) {
      released = false;
      attempt = 0;
      open();
    }
  };
  const page = typeof document === "undefined" ? null : document;
  page?.addEventListener("visibilitychange", onVisibility);
  onFeed({ kind: "connecting" });
  open();
  // A tab opened in the background has no change of visibility to wait for.
  if (page?.visibilityState === "hidden") onVisibility();
  return () => {
    stopped = true;
    page?.removeEventListener("visibilitychange", onVisibility);
    clearTimeout(release);
    clearTimeout(retry);
    disconnect();
  };
}

/** "3 min", "2 h 5 min", "4 d 1 h": a span of seconds as people say it. */
export function span(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60),
    h = Math.floor(m / 60),
    d = Math.floor(h / 24);
  if (d) return `${d} d ${h % 24} h`;
  if (h) return `${h} h ${m % 60} min`;
  return `${m} min`;
}
