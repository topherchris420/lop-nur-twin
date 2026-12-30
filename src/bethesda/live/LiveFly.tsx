import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Box,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import type { LifeObservation, ObservedWeather, Witness } from "../life/observation";
import { NEARBY_M } from "../life/observation";
import {
  bounds,
  buildings,
  geographic,
  landmarks,
  parks,
  pathWays,
  places,
  roadWays,
  type Point,
} from "../model";
import {
  fetchPublicRecord,
  RECORD_URL,
  standing,
  type PublicRecord,
} from "./publicRecord";
import { canRender } from "../webgl";
import { ZOOM, clampZoom } from "./diorama/stage";
import {
  addSample,
  followWitness,
  presentPose,
  SILENT_AFTER_MS,
  span,
  type Feed,
  type LostCause,
  type Sample,
} from "./witnessFeed";
import { Link, useNavigate } from "@tanstack/react-router";
import { WorldSwitcher } from "@/components/WorldSwitcher";
import { titlePage } from "@/lib/pageMeta";
import { requestWorld } from "@/lib/worldRequest";
import { lostWords, noFlyWords } from "./absence";

/** The clay model and its renderer load after the page's words (`diorama/`). */
const Diorama = lazy(() => import("./diorama/Diorama"));

/**
 * The clay model can fail before `Diorama` ever runs: its chunk is fetched and
 * evaluated on its own, and a module that throws there (a shader patch a three
 * release broke, a chunk a deploy renamed) rejects the lazy import, which
 * React rethrows while rendering. `onUnavailable` is never called for that,
 * and with no boundary here the error climbed to the router and replaced the
 * whole page: the witness's words, which need no model, went with the picture.
 * Whatever the model throws, the flat map is the picture.
 */
class ModelBoundary extends Component<
  { children: ReactNode; onFailed: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailed();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The flat map never went closer than this (CSS px per city metre). */
const FLAT_ZOOM_MAX = 16;

/**
 * `/live`: the one Bethesda fly that lives continuously on a server, as its
 * read-only observer serves it (docs/BETHESDA_CONTINUOUS_LIFE.md, "Witnessing
 * it"). Everything here is drawn from the witness: the picture is the city's
 * imported geometry, as a clay model photographed in stop motion or, where
 * the browser cannot draw that or the visitor prefers it, as a flat map; the
 * fly, the people near it and every number come from the last observation.
 * When the witness is not live the page says so; it never draws a fly of its
 * own.
 */
export default function LiveFly() {
  const navigate = useNavigate();
  const [feed, setFeed] = useState<Feed>({ kind: "connecting" });
  const [now, setNow] = useState(() => performance.now());
  const samples = useRef<Sample[]>([]);
  const [zoom, setZoom] = useState<number>(ZOOM.start);
  // The clay model needs WebGL 2; without it, or if it fails, the flat map is the picture.
  const [modelFailed, setModelFailed] = useState(() => !canRender());
  const [preferFlat, setPreferFlat] = useState(false);
  const [turn, setTurn] = useState(0);
  const flat = modelFailed || preferFlat;

  useEffect(() => {
    titlePage("/live");
    // In development only, `?witness=http://127.0.0.1:8790` follows a local observer.
    const local = import.meta.env.DEV
      ? new URLSearchParams(window.location.search).get("witness")
      : null;
    const stop = followWitness(
      (f) => {
        if (f.kind === "witness" && f.witness.observation)
          samples.current = addSample(samples.current, f.witness.observation, f.at);
        if (f.kind === "witness" && f.witness.status === "unavailable")
          samples.current = [];
        setFeed(f);
      },
      local ? { origin: local } : {},
    );
    const clock = setInterval(() => setNow(performance.now()), 1000);
    return () => {
      stop();
      clearInterval(clock);
    };
  }, []);

  const view = present(feed, now);
  const o = view.observation;
  const absent = noFlyWords(view);

  return (
    <main className="bg-background text-foreground flex h-full w-full flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <section className="relative h-[58vh] min-h-[320px] shrink-0 lg:h-full lg:flex-1">
        {flat ? (
          <WitnessMap
            samples={samples}
            observation={o}
            status={view.status}
            zoom={Math.min(FLAT_ZOOM_MAX, zoom)}
          />
        ) : (
          <ModelBoundary onFailed={() => setModelFailed(true)}>
            <Suspense fallback={null}>
              <Diorama
                samples={samples}
                observation={o}
                status={view.status}
                zoom={zoom}
                onZoom={setZoom}
                turn={turn}
                onUnavailable={() => setModelFailed(true)}
              />
            </Suspense>
          </ModelBoundary>
        )}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <nav
            aria-label="Leave this page"
            className="hud-panel flex items-center gap-1 p-1"
          >
            <Link
              to="/"
              className="focus-visible:outline-primary hover:bg-accent flex h-8 items-center gap-1.5 rounded-md px-2 text-xs focus-visible:outline-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Lop Nur Twin
            </Link>
            <WorldSwitcher
              current="echo"
              side="left"
              onResolve={(world) => {
                requestWorld(world);
                void navigate({ to: "/" });
              }}
            />
          </nav>
          <StatusPill status={view.status} />
          {o?.checkpointing ? (
            <span className="hud-panel max-w-[calc(100vw-9rem)] px-2 py-1 text-xs">
              Saving. The fly&apos;s clock is paused for a moment.
            </span>
          ) : null}
          {modelFailed ? (
            // A substitute picture is labelled as one, like everything else here.
            <span className="hud-panel text-muted-foreground max-w-[calc(100vw-9rem)] px-2 py-1 font-mono text-[10px] tracking-widest uppercase">
              flat map: the clay model could not be drawn
            </span>
          ) : null}
        </div>
        <div className="absolute right-3 bottom-3 flex flex-col gap-1">
          {modelFailed ? null : (
            <button
              type="button"
              aria-label={flat ? "Show the clay model" : "Show the flat map"}
              title={flat ? "Clay model" : "Flat map"}
              aria-pressed={flat}
              className="hud-panel grid h-8 w-8 place-items-center"
              onClick={() => setPreferFlat((f) => !f)}
            >
              {flat ? <Box className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}
            </button>
          )}
          {flat ? null : (
            <>
              <button
                type="button"
                aria-label="Turn the model left"
                className="hud-panel grid h-8 w-8 place-items-center"
                onClick={() => setTurn((t) => t - 1)}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Turn the model right"
                className="hud-panel grid h-8 w-8 place-items-center"
                onClick={() => setTurn((t) => t + 1)}
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Zoom in"
            className="hud-panel grid h-8 w-8 place-items-center"
            onClick={() =>
              setZoom((z) =>
                Math.min(flat ? FLAT_ZOOM_MAX : ZOOM.max, clampZoom(z * ZOOM.step)),
              )
            }
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            className="hud-panel grid h-8 w-8 place-items-center"
            onClick={() => setZoom((z) => clampZoom(z / ZOOM.step))}
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
        {!o ? (
          // Over the whole picture, so it must let go of the controls around its card.
          <div className="pointer-events-none absolute inset-0 grid place-items-center px-14 py-6">
            <div className="hud-panel pointer-events-auto max-w-sm p-5 text-center text-sm">
              <p className="font-mono text-[10px] tracking-[0.3em] uppercase">
                {absent.title}
              </p>
              <p className="text-muted-foreground mt-2">{absent.text}</p>
              {view.status === "connecting" ? null : (
                <a
                  className="mt-3 inline-block text-amber-200 underline underline-offset-4"
                  href="/guide"
                >
                  Watch ECHO’s recorded exit instead
                </a>
              )}
            </div>
          </div>
        ) : null}
      </section>
      <aside className="border-border w-full space-y-5 border-t p-5 lg:h-full lg:w-[400px] lg:shrink-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
        <header>
          <p className="text-muted-foreground font-mono text-[10px] tracking-[0.35em] uppercase">
            One fly · one continuous life
          </p>
          <h1 className="mt-1 text-xl font-semibold">The Bethesda fly, live</h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            A simulated fly living in a model of Bethesda, Maryland, computed tick by tick
            on one server whether or not anyone watches. Everyone who opens this page sees
            the same individual.
          </p>
          <a
            className="mt-3 inline-block text-sm text-amber-200 underline underline-offset-4"
            href="/guide"
          >
            Replay ECHO’s recorded exit · 4 Nov 2026
          </a>
          {o && view.status === "lost" ? (
            <p className="mt-2 text-sm text-amber-300">{lostWords(view.cause)}</p>
          ) : o && view.reason ? (
            <p className="mt-2 text-sm text-amber-300">{view.reason}.</p>
          ) : null}
        </header>
        {o ? <Now o={o} /> : null}
        {o ? <Recent o={o} /> : null}
        {o ? <Life o={o} /> : null}
        {o ? <CheckIt o={o} live={view.status === "live"} /> : null}
        {o ? <SelfModel o={o} /> : null}
        {o?.adaptiveBrain ? <WalkingMemory o={o} /> : null}
        <footer className="text-muted-foreground border-border space-y-2 border-t pt-4 text-xs leading-relaxed">
          <p>
            This page only reads: it cannot step, steer or restart the fly, and watching
            it changes nothing. The fly between two observations is interpolated for
            drawing; every number is the server&apos;s.
          </p>
          <p>
            The picture is a clay model of the fly&apos;s city at 1 : 400, built from the
            same imported map and lit by the one sun that city has: it has no night. The
            fly is a puppet enlarged many times so it can be seen, its legs and wings
            posed from the mode it reports, and held clear of the model while it flies.
            The buildings&apos; colours and windows are the sculptor&apos;s.
          </p>
          <p>
            It shows a program&apos;s state as it runs. A continuous history and a
            functional self-model are not evidence that the fly feels or is aware of
            anything.{" "}
            <a
              className="underline"
              href="https://github.com/topherchris420/lop-nur-twin/blob/main/docs/BETHESDA_CONTINUOUS_LIFE.md"
            >
              How it lives
            </a>
          </p>
        </footer>
      </aside>
    </main>
  );
}

type Status = Witness["status"] | "connecting" | "lost";

type View = { observation: LifeObservation | null } & (
  | { status: "connecting"; reason: null }
  | { status: "lost"; cause: LostCause; reason: null }
  | { status: Witness["status"]; reason: string | null }
);

/** What to show: the witness, unless the stream has gone quiet or been lost. */
function present(feed: Feed, now: number): View {
  if (feed.kind === "connecting")
    return { status: "connecting", reason: null, observation: null };
  if (feed.kind === "lost")
    return {
      status: "lost",
      cause: feed.cause,
      reason: null,
      observation: feed.last?.observation ?? null,
    };
  const { witness: w, at } = feed;
  if (now - at > SILENT_AFTER_MS)
    return {
      status: "lost",
      cause: "unreachable",
      reason: null,
      observation: w.observation,
    };
  return { status: w.status, reason: w.reason, observation: w.observation };
}

function StatusPill({ status }: { status: Status }) {
  const live = status === "live";
  const label = {
    live: "Live",
    stale: "Stale",
    unavailable: "Unavailable",
    connecting: "Connecting",
    lost: "No connection",
  }[status];
  return (
    <span
      role="status"
      className="hud-panel inline-flex items-center gap-2 px-2.5 py-1 font-mono text-[11px] tracking-widest uppercase"
    >
      <span className="relative flex h-2 w-2">
        {live ? (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        ) : null}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-emerald-400" : status === "connecting" ? "bg-slate-400" : "bg-amber-400"}`}
        />
      </span>
      {label}
    </span>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-muted-foreground mb-2 font-mono text-[10px] tracking-[0.3em] uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-[11px]">{label}</dt>
      <dd className="font-mono text-sm">{children}</dd>
    </div>
  );
}

const MODE_WORDS: Record<string, string> = {
  flight: "Flying",
  walk: "Walking",
  rest: "Resting",
  feed: "Feeding",
  takeoff: "Taking off",
  landing: "Landing",
  escape: "Escaping",
};

/** "groom/eyes" → "Grooming (eyes)"; an unknown mode is shown as it is. */
function modeWords(mode: string): string {
  const [head, ...rest] = mode.split("/");
  const word = head === "groom" ? "Grooming" : (MODE_WORDS[head!] ?? head!);
  return rest.length ? `${word} (${rest.join(", ")})` : word;
}

const named = [
  ...landmarks,
  ...places.filter((p) => p.name && p.kind !== "signal" && p.kind !== "crossing"),
];

function nearestPlace(p: Point): { name: string; m: number } | null {
  let best: { name: string; m: number } | null = null;
  for (const l of named) {
    const m = Math.hypot(l.point.x - p.x, l.point.z - p.z);
    if (!best || m < best.m) best = { name: l.name, m };
  }
  return best && best.m < 400 ? best : null;
}

const COMPASS = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
];

/** "breezy, 2.6 m/s from the WNW at 10 m, gusting; 0.8 m/s where the fly is" */
function windWords(w: ObservedWeather): string {
  const from = COMPASS[Math.round(w.fromDeg / 22.5) % 16];
  const regime = w.regime === "storm" ? "stormy" : w.regime;
  return `${regime[0]!.toUpperCase()}${regime.slice(1)}: ${w.speedMS.toFixed(1)} m/s from the ${from} at 10 m${w.gusting ? ", gusting" : ""}; ${w.atFlyMS.toFixed(1)} m/s where the fly is.`;
}

function Now({ o }: { o: LifeObservation }) {
  const [x, , z] = o.fly.position;
  const speed = Math.hypot(...o.fly.velocity);
  const place = useMemo(() => nearestPlace({ x, z }), [x, z]);
  const geo = geographic({ x, z });
  const last = o.fly.recent.at(-1);
  const kinds = o.nearby.reduce<Record<string, number>>((n, a) => {
    n[a.kind] = (n[a.kind] ?? 0) + 1;
    return n;
  }, {});
  const around = Object.entries(kinds)
    .map(([k, n]) => `${n} ${k}${n === 1 ? "" : k === "bus" ? "es" : "s"}`)
    .join(", ");
  return (
    <Section title="Now">
      <p className="text-lg">{modeWords(o.fly.mode)}</p>
      {last ? (
        <p className="text-muted-foreground text-sm">Last decision: {last.reason}.</p>
      ) : null}
      <div className="mt-3">
        <div className="text-muted-foreground flex justify-between text-[11px]">
          <span>Energy reserve</span>
          <span className="font-mono">{(o.fly.energyFraction * 100).toFixed(0)}%</span>
        </div>
        <div className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
          <div
            className="bg-primary h-full rounded-full transition-[width] duration-700"
            style={{ width: `${Math.max(0, Math.min(1, o.fly.energyFraction)) * 100}%` }}
          />
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3">
        <Fact label="Speed">
          {speed < 0.005 ? "still" : `${(speed * 100).toFixed(0)} cm/s`}
        </Fact>
        <Fact label="Meals">{o.fly.meals}</Fact>
        <Fact label="Escapes">{o.fly.escapes}</Fact>
      </dl>
      <p className="text-muted-foreground mt-3 text-sm">
        {place ? `${Math.round(place.m)} m from ${place.name}. ` : ""}
        <span className="font-mono text-xs">
          {geo.lat.toFixed(5)}° N, {Math.abs(geo.lon).toFixed(5)}° W
        </span>
      </p>
      <p className="text-muted-foreground text-sm">
        {around
          ? `Within ${NEARBY_M} m: ${around}.`
          : `Nobody outdoors within ${NEARBY_M} m.`}
      </p>
      {o.weather ? (
        <p className="text-muted-foreground text-sm">Wind. {windWords(o.weather)}</p>
      ) : null}
    </Section>
  );
}

function Recent({ o }: { o: LifeObservation }) {
  const recent = [...o.fly.recent].reverse();
  return (
    <Section title="What it decided">
      {recent.length ? (
        <ol className="space-y-2">
          {recent.map((d, i) => (
            <li key={`${d.t}-${i}`} className="text-sm">
              <span className="text-muted-foreground font-mono text-[11px]">
                {span(o.simulatedSeconds - d.t)} ago · {d.from} → {d.to}
                {d.kind === "refused"
                  ? " · refused"
                  : d.kind === "event"
                    ? " · event"
                    : ""}
              </span>
              <br />
              {d.reason}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground text-sm">No decision recorded yet.</p>
      )}
    </Section>
  );
}

function Life({ o }: { o: LifeObservation }) {
  const committed = Date.parse(o.checkpoint.committedUtc);
  return (
    <Section title="Its life">
      <p className="text-sm leading-relaxed">
        Has lived {span(o.simulatedSeconds)} of its own time, every tenth of a second
        computed. When the server stops, the fly pauses; the time is never filled in.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <Fact label="Individual">{o.individual.slice(0, 12)}</Fact>
        <Fact label="Writer epoch">{o.epoch}</Fact>
        <Fact label="Tick">{o.tick.toLocaleString("en-US")}</Fact>
        <Fact label="Last checkpoint">
          #{o.checkpoint.sequence}, {span((Date.now() - committed) / 1000)} ago
        </Fact>
      </dl>
      <p className="text-muted-foreground mt-2 font-mono text-[10px]">
        {o.versions.city} · {o.versions.fly} · {o.flyController}
      </p>
    </Section>
  );
}

/** How often to look again: the ledger and the replays change every few hours. */
const RECORD_REFRESH_MS = 10 * 60_000;

/** What others have on record about this individual, kept fresh; null until first known. */
function usePublicRecord(individual: string) {
  const [state, setState] = useState<{
    record: PublicRecord | null;
    unreachable: string | null;
  }>({ record: null, unreachable: null });
  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      fetchPublicRecord(individual, controller.signal)
        .then((record) => setState({ record, unreachable: null }))
        .catch((e: unknown) => {
          if (controller.signal.aborted) return;
          // What was read stays true; the page only adds that it cannot look again.
          setState((s) => ({
            record: s.record,
            unreachable: e instanceof Error ? e.message : String(e),
          }));
        });
    };
    load();
    const timer = setInterval(load, RECORD_REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [individual]);
  return state;
}

const sinceUtc = (utc: string) => span(Math.max(0, Date.now() - Date.parse(utc)) / 1000);

/** The checks that do not rest on this page or on the fly's machine (publicRecord.ts). */
function CheckIt({ o, live }: { o: LifeObservation; live: boolean }) {
  const { record, unreachable } = usePublicRecord(o.individual);
  const newest = record?.newest;
  const replay = record?.replay;
  const covered = record?.covered;
  return (
    <Section title="Check it yourself">
      <p className="text-sm leading-relaxed">
        Each checkpoint is sealed and names the one before it, so one digest fixes the
        whole history up to it. These two records are kept on GitHub, out of reach of the
        fly&apos;s server.
      </p>
      {!record && !unreachable ? (
        <p className="text-muted-foreground mt-2 text-sm">Reading the public record.</p>
      ) : null}
      {unreachable ? (
        <p className="mt-2 text-sm text-amber-300">
          The public record could not be read from here ({unreachable}).
          {record ? " What follows is from the last time it could." : ""}
        </p>
      ) : null}
      {record ? (
        <dl className="mt-3 space-y-3">
          <div>
            <dt className="text-muted-foreground text-[11px]">Seen in public</dt>
            <dd className="text-sm">
              {newest ? (
                <>
                  {record.anchors.toLocaleString("en-US")} checkpoints in the ledger.
                  Newest is #{newest.checkpoint.toLocaleString("en-US")}, first seen{" "}
                  {sinceUtc(newest.seenUtc)} ago:{" "}
                  <span className="font-mono text-xs break-all">
                    {newest.digest.slice(0, 16)}
                  </span>
                </>
              ) : (
                "No checkpoint of this individual is in the ledger yet."
              )}
              {record.lastRewind ? (
                <span className="block text-amber-300">
                  The ledger records a rewind, {sinceUtc(record.lastRewind.seenUtc)} ago:
                  from #{record.lastRewind.from.toLocaleString("en-US")} back to #
                  {record.lastRewind.to.toLocaleString("en-US")}.
                </span>
              ) : null}
              {/* An observation kept from before the connection was lost says nothing about now. */}
              {live && standing(record, o.checkpoint) === "behind-ledger" ? (
                <span className="block text-amber-300">
                  The fly&apos;s chain is behind what the ledger saw, which is what a
                  restore from an older backup looks like.
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-[11px]">Recomputed elsewhere</dt>
            <dd className="text-sm">
              {!replay ? (
                "Not yet: no other machine has re-derived this chain in public."
              ) : covered ? (
                <>
                  Every checkpoint after #{covered.from.toLocaleString("en-US")}, up to #
                  {covered.to.toLocaleString("en-US")}, came out{" "}
                  {covered.sealed
                    ? "seal for seal on another machine"
                    : "the same on another machine: its state and records at each, and all of its state at the last"}
                  . {covered.ticks.toLocaleString("en-US")} ticks recomputed from public
                  code, the last {sinceUtc(replay.seenUtc)} ago
                  {replay.machine
                    ? ` on ${replay.machine.platform}/${replay.machine.arch}`
                    : ""}
                  .{" "}
                  {covered.sealed
                    ? null
                    : "The seals themselves cannot be compared yet: watching this release of the fly moves lookup caches they cover. "}
                  <a className="underline" href={replay.run}>
                    The run
                  </a>
                </>
              ) : (
                <span className="text-amber-300">
                  {replay.difference
                    ? `The last replay did not reproduce checkpoint #${replay.difference.sequence.toLocaleString("en-US")} (${replay.difference.field}). `
                    : replay.stopped
                      ? `The last replay stopped: ${replay.stopped}. `
                      : `The last replay failed: ${replay.reason ?? "no reason recorded"}. `}
                  <a className="underline" href={replay.run}>
                    The run
                  </a>
                </span>
              )}
            </dd>
          </div>
        </dl>
      ) : null}
      <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
        A match shows this history follows from public code and the fly&apos;s earlier
        state. It does not show who computed it or when.{" "}
        <a
          className="underline"
          href="https://github.com/topherchris420/lop-nur-twin/blob/main/docs/BETHESDA_CONTINUOUS_LIFE.md#replaying-it"
        >
          Run it yourself
        </a>{" "}
        ·{" "}
        <a className="underline" href={RECORD_URL}>
          The record
        </a>
      </p>
    </Section>
  );
}

/** What the fly's self-model can conclude about a change, in words. */
const EXPLANATION_WORDS: Record<string, string> = {
  none: "nothing had changed",
  self: "its own body had changed",
  external: "something outside was moving it",
  both: "its body and something outside had both changed",
  sensor: "its sense of motion was misleading it",
};

function SelfModel({ o }: { o: LifeObservation }) {
  const m = o.selfModel;
  const a = m?.attending,
    c = m?.lastConclusion,
    q = m?.openInquiry;
  return (
    <Section title="Its model of itself">
      {m ? (
        <>
          <p className="text-muted-foreground text-xs">
            The fly&apos;s own estimates ({m.echoVersion}): functional states of a
            computational self-model, not a claim that it experiences anything.
          </p>
          {a !== undefined ? (
            <dl className="mt-2 space-y-2">
              <Fact label="Attending to">
                {a
                  ? `${a.what}, for ${span(Math.max(0, o.simulatedSeconds - a.since))}${a.shielded ? ", holding off its urges until it is done" : ""}`
                  : "nothing in particular"}
              </Fact>
              {q ? (
                <Fact label="Asking itself">
                  why its predictions fail, for{" "}
                  {span(Math.max(0, o.simulatedSeconds - q.since))}: leading answer{" "}
                  {q.leading} at {(q.p * 100).toFixed(0)}%
                  {q.secondLook ? ", taking a second look before it commits" : ""}
                </Fact>
              ) : null}
              {c ? (
                <Fact label="Last concluded">
                  {span(Math.max(0, o.simulatedSeconds - c.t))} ago that{" "}
                  {EXPLANATION_WORDS[c.explanation] ?? c.explanation} (
                  {c.resolved ? `${(c.confidence * 100).toFixed(0)}% sure` : "unresolved"}
                  {c.checked === "confirmed"
                    ? ", confirmed on a second look"
                    : c.checked === "revised"
                      ? ", after a second look revised its first answer"
                      : ""}
                  )
                </Fact>
              ) : null}
            </dl>
          ) : null}
          <dl className="mt-2 grid grid-cols-2 gap-3">
            <Fact label="Trusts its sense of motion">
              {m.trustInSense.toFixed(2)} × innate
            </Fact>
            <Fact label="Leg speed gain">{m.legGain.toFixed(3)}</Fact>
            <Fact label="Inquiries into its errors">{m.inquiries}</Fact>
            <Fact label="Episodes kept">{m.episodes}</Fact>
          </dl>
        </>
      ) : (
        <p className="text-muted-foreground text-sm leading-relaxed">
          This individual runs the reduced-order controller, which keeps no model of
          itself. A Project ECHO fly would show here what its functional self-model holds:
          what it is attending to, how far it trusts its senses, what it believes about
          its own body, and the inquiries it opens when its predictions fail.
        </p>
      )}
    </Section>
  );
}

const PLASTICITY_MODE_WORDS: Record<string, string> = {
  shadow: "learning only: it changes none of its commands",
  active: "learning, and may slow a walk its evidence says is failing",
  disabled: "off: it keeps what it learned and learns nothing new",
};

/** The embodied plasticity's own counts (fly/echo/adaptiveBrain.ts): model variables, read only. */
function WalkingMemory({ o }: { o: LifeObservation }) {
  const b = o.adaptiveBrain;
  if (!b) return null;
  const share = (x: number) => `${(x * 100).toFixed(0)}%`;
  const context = (label: string, c: (typeof b.contexts)["normal"]) => (
    <Fact label={label}>
      {c.n
        ? `${c.n} walking periods; failing ${share(c.failure)} (at least ${share(c.failureLower)})${c.cautious ? "; enough to act on" : ""}`
        : "no evidence yet"}
    </Fact>
  );
  const last = b.lastAdaptation;
  return (
    <Section title="Its walking memory">
      <p className="text-muted-foreground text-xs">
        How reliably its own steps carry it forward, learned from its sense of self-motion
        and touch ({b.version}). Mode: {b.mode}, {PLASTICITY_MODE_WORDS[b.mode] ?? b.mode}
        . Counts of a simulated controller, not measurements of a real fly.
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        {context("Well fed", b.contexts.normal)}
        {context("Low reserve", b.contexts.low)}
        <Fact label="Periods learned from">{b.samples}</Fact>
        <Fact label="Periods set aside">{b.discarded}</Fact>
        <Fact
          label={b.mode === "shadow" ? "Walks it would have slowed" : "Walks it slowed"}
        >
          {b.mode === "shadow" ? b.shadowWouldAdapt : b.adaptations}
        </Fact>
        <Fact label="Latest slowing">
          {last
            ? `${span(Math.max(0, o.simulatedSeconds - last.t))} ago, ${last.fromCmS.toFixed(1)} to ${last.toCmS.toFixed(1)} cm/s`
            : "none"}
        </Fact>
      </dl>
    </Section>
  );
}

const AGENT_COLOR: Record<string, string> = {
  pedestrian: "#9ab69b",
  bus: "#8fc0e8",
  emergency: "#f1b86d",
};

/** A shape's bounding box, for drawing only what is in view. */
function box(points: readonly Point[]): readonly [number, number, number, number] {
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}
const footprints = buildings.map((b) => ({ b, box: box(b.ring) }));
const roads = roadWays.map((r) => ({ r, box: box(r.points) }));
const paths = pathWays.map((r) => ({ r, box: box(r.points) }));

function WitnessMap({
  samples,
  observation,
  status,
  zoom,
}: {
  samples: React.RefObject<Sample[]>;
  observation: LifeObservation | null;
  status: Status;
  zoom: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ observation, status, zoom });
  state.current = { observation, status, zoom };

  useEffect(() => {
    const canvas = ref.current,
      c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const trail: { x: number; z: number }[] = [];
    let lastTrail = 0,
      frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { observation: o, status, zoom: scale } = state.current;
      const t = performance.now();
      const pose = o ? presentPose(samples.current ?? [], t) : null;
      const live = status === "live";
      c.fillStyle = "#0f1719";
      c.fillRect(0, 0, w, h);
      const cx = pose?.x ?? 0,
        cz = pose?.z ?? 0;
      const p = (q: Point): [number, number] => [
        w / 2 + (q.x - cx) * scale,
        h / 2 + (q.z - cz) * scale,
      ];
      const half = { x: w / 2 / scale + 10, z: h / 2 / scale + 10 };
      const visible = (x0: number, z0: number, x1: number, z1: number) =>
        x1 > cx - half.x && x0 < cx + half.x && z1 > cz - half.z && z0 < cz + half.z;
      const ring = (points: Point[]) =>
        points.forEach((v, i) => (i === 0 ? c.moveTo(...p(v)) : c.lineTo(...p(v))));

      // Past the imported city there is no model, which is not the same as empty ground.
      const [mx0, mz0] = p(bounds.min),
        [mx1, mz1] = p(bounds.max);
      if (mx0 > 0 || mz0 > 0 || mx1 < w || mz1 < h) {
        c.save();
        c.beginPath();
        c.rect(0, 0, w, h);
        c.rect(mx0, mz0, mx1 - mx0, mz1 - mz0);
        c.clip("evenodd");
        c.strokeStyle = "#1a2528";
        c.lineWidth = 1;
        c.beginPath();
        for (let d = (-cx * scale - cz * scale) % 18; d < w + h; d += 18) {
          c.moveTo(d, 0);
          c.lineTo(d - h, h);
        }
        c.stroke();
        c.restore();
        c.strokeStyle = "rgba(170, 190, 195, 0.45)";
        c.lineWidth = 1;
        c.setLineDash([6, 5]);
        c.strokeRect(mx0, mz0, mx1 - mx0, mz1 - mz0);
        c.setLineDash([]);
        c.fillStyle = "rgba(170, 190, 195, 0.7)";
        c.font = "10px ui-monospace, monospace";
        const label = "the model of the city ends here";
        const clamp = (v: number, lo: number, hi: number) =>
          Math.max(lo, Math.min(hi, v));
        const middle = {
          x: clamp((Math.max(mx0, 0) + Math.min(mx1, w)) / 2, 100, w - 100),
          z: clamp((Math.max(mz0, 0) + Math.min(mz1, h)) / 2, 40, h - 40),
        };
        if (mx1 < w - 16) c.fillText(label, Math.min(mx1 + 8, w - 190), middle.z);
        else if (mx0 > 16) c.fillText(label, Math.max(mx0 - 190, 8), middle.z);
        else if (mz1 < h - 16)
          c.fillText(label, middle.x - 90, Math.min(mz1 + 14, h - 40));
        else if (mz0 > 16) c.fillText(label, middle.x - 90, Math.max(mz0 - 6, 40));
      }

      c.fillStyle = "#1b3326";
      for (const park of parks) {
        c.beginPath();
        ring(park.ring);
        c.closePath();
        c.fill();
      }
      c.fillStyle = "#2e3f42";
      c.strokeStyle = "#4a6264";
      c.lineWidth = 1;
      for (const { b, box } of footprints) {
        if (!visible(...box)) continue;
        c.beginPath();
        for (const r of [b.ring, ...b.holes]) {
          ring(r);
          c.closePath();
        }
        c.fill("evenodd");
        c.stroke();
      }
      c.lineCap = "round";
      c.strokeStyle = "#2a3432";
      for (const { r, box } of roads) {
        if (!visible(...box)) continue;
        c.lineWidth = Math.max(1, r.width * scale * 0.9);
        c.beginPath();
        ring(r.points);
        c.stroke();
      }
      c.strokeStyle = "#35403c";
      c.lineWidth = Math.max(0.6, 1.6 * scale * 0.5);
      for (const { r, box } of paths) {
        if (!visible(...box)) continue;
        c.beginPath();
        ring(r.points);
        c.stroke();
      }

      if (o && pose) {
        for (const a of o.nearby) {
          c.fillStyle = AGENT_COLOR[a.kind] ?? "#d4c8a4";
          const [ax, az] = p(a);
          const r =
            a.kind === "pedestrian" ? Math.max(2, 0.3 * scale) : Math.max(3, 1 * scale);
          c.beginPath();
          c.arc(ax, az, r, 0, Math.PI * 2);
          c.fill();
        }
        if (t - lastTrail > 250) {
          lastTrail = t;
          const prev = trail.at(-1);
          if (prev && Math.hypot(prev.x - pose.x, prev.z - pose.z) > 20) trail.length = 0;
          if (!prev || Math.hypot(prev.x - pose.x, prev.z - pose.z) > 0.03)
            trail.push({ x: pose.x, z: pose.z });
          if (trail.length > 240) trail.shift();
        }
        for (let i = 1; i < trail.length; i++) {
          c.strokeStyle = `rgba(232, 184, 96, ${(i / trail.length) * 0.85})`;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(...p(trail[i - 1]!));
          c.lineTo(...p(trail[i]!));
          c.stroke();
        }
        const [fx, fz] = p(pose);
        if (live) {
          const pulse = (t % 2000) / 2000;
          c.strokeStyle = `rgba(232, 184, 96, ${0.5 * (1 - pulse)})`;
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(fx, fz, 12 + pulse * 26, 0, Math.PI * 2);
          c.stroke();
        }
        // Forward is (cos yaw, −sin yaw) on a map with south down (units.ts).
        c.save();
        c.translate(fx, fz);
        c.rotate(-pose.yaw);
        // An icon, not to scale: the fly is about 3 mm long.
        c.scale(2.2, 2.2);
        c.shadowColor = "rgba(0, 0, 0, 0.8)";
        c.shadowBlur = 4;
        const body = live ? "#e8b860" : "#8b8f8c";
        c.fillStyle = "rgba(220, 230, 235, 0.55)";
        for (const s of [-1, 1]) {
          c.beginPath();
          c.ellipse(-1, s * 3.2, 4.2, 2, s * 0.5, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = body;
        c.beginPath();
        c.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#7a2a1e";
        c.beginPath();
        c.arc(4.2, 0, 1.9, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Scale bar and north.
      const bar = scale >= 6 ? 5 : scale >= 2.5 ? 10 : 50;
      c.fillStyle = "rgba(230, 225, 210, 0.8)";
      c.fillRect(14, h - 20, bar * scale, 2);
      c.font = "10px ui-monospace, monospace";
      c.fillText(`${bar} m`, 14, h - 26);
      c.fillText("N ↑", w - 34, 52);
      // The wind at 10 m: an arrow the way it blows.
      const wind = o?.weather;
      if (wind) {
        const b = (wind.fromDeg * Math.PI) / 180;
        const [ux, uz] = [-Math.sin(b), Math.cos(b)];
        const [ax, az] = [w - 30, 78];
        c.strokeStyle = "rgba(170, 205, 220, 0.85)";
        c.fillStyle = "rgba(170, 205, 220, 0.85)";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(ax - ux * 10, az - uz * 10);
        c.lineTo(ax + ux * 10, az + uz * 10);
        c.stroke();
        c.beginPath();
        c.moveTo(ax + ux * 12, az + uz * 12);
        c.lineTo(ax + ux * 5 - uz * 4, az + uz * 5 + ux * 4);
        c.lineTo(ax + ux * 5 + uz * 4, az + uz * 5 - ux * 4);
        c.closePath();
        c.fill();
        c.textAlign = "right";
        c.fillText(`${wind.speedMS.toFixed(1)} m/s`, w - 14, 104);
        if (wind.gusting) c.fillText("gust", w - 14, 116);
        c.textAlign = "left";
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [samples]);

  return (
    <canvas
      ref={ref}
      className="h-full w-full"
      role="img"
      aria-label="Map of the fly in Bethesda: the city's buildings and streets, where the model of the city ends, the fly, its recent path and the people near it"
    />
  );
}
