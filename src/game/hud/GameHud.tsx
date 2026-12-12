import { useEffect, useRef } from "react";
import { BlacksiteMenu, enterPlay } from "./BlacksiteMenu";
import { cn } from "@/lib/utils";
import { useGameStore, type GameScreen } from "../core/gameStore";
import { game } from "../core/gameState";
import { WEAPON_LIST, getWeapon } from "../weapons/arsenal";
import { CombatHud } from "./CombatHud";
import { PlacesHud } from "./PlacesHud";
import { JevHud, PlayerControlSelector } from "./JevHud";
import { PilotHost } from "../pilot/PilotHost";
import { pilot } from "../pilot/pilot";
import { DEATH_CLASS_TEXT } from "../pilot/debrief";

/**
 * Screen shell: menus, killfeed and the in-game overlay.
 *
 * The lobby frames the live world. In-match screens dim it for legibility.
 */

const TEAM_COLOR = { blue: "text-[#4da3ff]", red: "text-[#ff5a4d]" } as const;

/* ------------------------------------------------------------------ */
/* Chrome                                                              */
/* ------------------------------------------------------------------ */

function Scrim({ children }: { children: React.ReactNode }) {
  return (
    // `/play` hides the OS cursor for the crosshair; the menus need it back,
    // and a Scrim is only ever mounted on a screen where nothing is being aimed.
    <div className="bs-overlay absolute inset-0 z-30 flex cursor-auto items-center-safe justify-center overflow-y-auto pt-16 pb-14 bg-[radial-gradient(ellipse_at_center,rgba(6,7,9,0.72),rgba(4,5,7,0.94))] backdrop-blur-[6px]">
      {children}
    </div>
  );
}

/** Shared button style for the in-match screens. */
function tacticalClass(primary: boolean, className?: string) {
  return cn(
    "group relative w-full px-6 py-3 text-left text-[13px] font-semibold uppercase tracking-[0.22em] transition-all duration-150",
    primary
      ? "bg-[#ffac60] text-[#05070a] hover:bg-[#ffbf88]"
      : "bg-white/[0.06] text-slate-200 hover:bg-white/[0.13] hover:text-white",
    className,
  );
}

function TacticalButton({
  children,
  onClick,
  primary = false,
  className,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
  className?: string;
}) {
  return (
    <button type="button" onClick={onClick} className={tacticalClass(primary, className)}>
      <span className="relative z-10">{children}</span>
    </button>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] uppercase tracking-[0.09em] text-slate-300">
      <span className="w-28 shrink-0 sm:w-40">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-6 min-w-0 flex-1 cursor-pointer accent-[#ffac60]"
      />
      <span className="w-14 shrink-0 text-right font-mono text-slate-200">
        {format ? format(value) : value.toFixed(2)}
      </span>
    </label>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      aria-pressed={value}
      className="flex items-center gap-4 text-[11px] uppercase tracking-[0.18em] text-slate-400 hover:text-slate-200"
    >
      <span className="w-40 shrink-0 text-left">{label}</span>
      <span
        className={cn(
          "flex h-4 w-9 items-center rounded-full p-0.5 transition-colors",
          value ? "bg-[#ffac60]" : "bg-white/15",
        )}
      >
        <span
          className={cn(
            "h-3 w-3 rounded-full bg-white transition-transform",
            value && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Screens                                                             */
/* ------------------------------------------------------------------ */

function Scoreboard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const tbodyBlueRef = useRef<HTMLTableSectionElement>(null);
  const tbodyRedRef = useRef<HTMLTableSectionElement>(null);
  const timeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let handle: number;
    function tick() {
      handle = requestAnimationFrame(tick);
      if (
        !containerRef.current ||
        !tbodyBlueRef.current ||
        !tbodyRedRef.current ||
        !timeRef.current
      )
        return;

      if (!game.input.scoreboard) {
        containerRef.current.style.display = "none";
        return;
      }
      containerRef.current.style.display = "flex";

      const t = Math.max(0, game.hud.timeRemaining);
      const mins = Math.floor(t / 60);
      const secs = Math.floor(t % 60);
      timeRef.current.textContent = `${mins}:${secs.toString().padStart(2, "0")}`;

      const blueActors = game.actors
        .filter((a) => a.team === "blue")
        .sort((a, b) => b.score - a.score);
      const redActors = game.actors
        .filter((a) => a.team === "red")
        .sort((a, b) => b.score - a.score);

      // Built from elements and text, never from an HTML string: names are
      // constants today, but a scoreboard is exactly where a name someone
      // typed would one day arrive, and `textContent` cannot execute it.
      const renderRows = (actors: typeof game.actors, tbody: HTMLTableSectionElement) => {
        const rows = actors.map((a) => {
          const row = document.createElement("tr");
          row.className = `border-b border-white/5 text-[11px] uppercase tracking-[0.1em] transition-colors ${
            a.isPlayer
              ? "bg-white/15 text-white font-bold"
              : "bg-transparent text-slate-200"
          }`;
          const cells: [string, string | number][] = [
            ["py-1.5 px-3 text-left max-w-[120px] truncate", a.name],
            ["py-1.5 px-3 text-right opacity-80", a.kills],
            ["py-1.5 px-3 text-right opacity-80", a.deaths],
            ["py-1.5 px-3 text-right font-mono text-white", a.score],
          ];
          for (const [className, value] of cells) {
            const cell = document.createElement("td");
            cell.className = className;
            cell.textContent = String(value);
            row.append(cell);
          }
          return row;
        });
        tbody.replaceChildren(...rows);
      };

      renderRows(blueActors, tbodyBlueRef.current);
      renderRows(redActors, tbodyRedRef.current);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-40 hidden items-center justify-center bg-black/60 backdrop-blur-sm"
    >
      <div className="flex w-[800px] max-w-[94vw] max-h-[84svh] overflow-y-auto flex-col border border-white/10 bg-[#05070a]/90 p-3 sm:p-8 shadow-2xl">
        <div className="mb-6 flex items-end justify-between border-b border-white/20 pb-3 uppercase tracking-[0.1em]">
          <div className="text-sm font-semibold tracking-[0.2em] text-slate-400">
            Match Scoreboard
          </div>
          <div ref={timeRef} className="font-mono text-2xl font-semibold text-white">
            0:00
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-10">
          <div>
            <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.3em] text-[#4da3ff]">
              Blue Team
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                  <th className="px-3 py-2 text-left font-normal">Operator</th>
                  <th className="px-3 py-2 text-right font-normal">K</th>
                  <th className="px-3 py-2 text-right font-normal">D</th>
                  <th className="px-3 py-2 text-right font-normal">Score</th>
                </tr>
              </thead>
              <tbody ref={tbodyBlueRef}></tbody>
            </table>
          </div>
          <div>
            <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.3em] text-[#ff5a4d]">
              Red Team
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                  <th className="px-3 py-2 text-left font-normal">Operator</th>
                  <th className="px-3 py-2 text-right font-normal">K</th>
                  <th className="px-3 py-2 text-right font-normal">D</th>
                  <th className="px-3 py-2 text-right font-normal">Score</th>
                </tr>
              </thead>
              <tbody ref={tbodyRedRef}></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 text-[9px] uppercase tracking-[0.16em] text-slate-500">
        {label}
      </span>
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
        <span
          className="block h-full rounded-full bg-[#ffac60] transition-[width] duration-300"
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </span>
    </div>
  );
}

function LoadoutScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const loadout = useGameStore((s) => s.loadout);
  const setPrimary = useGameStore((s) => s.setPrimary);
  const setSecondary = useGameStore((s) => s.setSecondary);
  const primary = getWeapon(loadout.primaryId);

  const primaries = WEAPON_LIST.filter(
    (w) => !["pistol", "launcher", "melee"].includes(w.weaponClass),
  );
  const secondaries = WEAPON_LIST.filter((w) =>
    ["pistol", "launcher", "melee"].includes(w.weaponClass),
  );

  const bars = {
    damage: Math.min(1, (primary.ballistics.damage[0]?.damage ?? 0) / 60),
    range: Math.min(
      1,
      (primary.ballistics.damage[primary.ballistics.damage.length - 1]?.rangeM ?? 20) /
        90,
    ),
    accuracy: Math.max(0.05, 1 - primary.spread.adsDeg / 0.6),
    fireRate: Math.min(1, primary.rpm / 1050),
    mobility: Math.max(0.05, (primary.handling.moveScale - 0.75) / 0.5),
    control: Math.max(
      0.05,
      1 - (primary.recoil.verticalDeg * primary.recoil.sustainScale) / 4,
    ),
  };

  return (
    <Scrim>
      <div className="grid w-full max-w-5xl grid-cols-1 gap-6 px-5 sm:grid-cols-[1.1fr_1fr] sm:gap-10 sm:px-8">
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.4em] text-slate-500">
            Primary
          </h2>
          <div className="mt-3 max-h-[46vh] space-y-1 overflow-y-auto pr-2">
            {primaries.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setPrimary(w.id)}
                className={cn(
                  "flex w-full items-baseline justify-between border-l-2 px-4 py-2 text-left transition-colors",
                  loadout.primaryId === w.id
                    ? "border-[#ffac60] bg-white/[0.1]"
                    : "border-transparent bg-white/[0.03] hover:bg-white/[0.07]",
                )}
              >
                <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-100">
                  {w.name}
                </span>
                <span className="text-[9px] uppercase tracking-[0.2em] text-slate-500">
                  {w.weaponClass}
                </span>
              </button>
            ))}
          </div>
          <h2 className="mt-6 text-[11px] font-semibold uppercase tracking-[0.4em] text-slate-500">
            Secondary
          </h2>
          <div className="mt-3 flex flex-wrap gap-1">
            {secondaries.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSecondary(w.id)}
                className={cn(
                  "px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
                  loadout.secondaryId === w.id
                    ? "bg-[#ffac60] text-[#05070a]"
                    : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]",
                )}
              >
                {w.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <h3 className="text-4xl font-black uppercase tracking-[-0.02em] text-white">
              {primary.name}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">{primary.blurb}</p>
            <div className="mt-6 space-y-2">
              <StatBar label="Damage" value={bars.damage} />
              <StatBar label="Range" value={bars.range} />
              <StatBar label="Accuracy" value={bars.accuracy} />
              <StatBar label="Fire rate" value={bars.fireRate} />
              <StatBar label="Mobility" value={bars.mobility} />
              <StatBar label="Control" value={bars.control} />
            </div>
            <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-4 text-[10px] uppercase tracking-[0.16em] text-slate-500">
              <div>
                <dt>Rounds</dt>
                <dd className="mt-1 font-mono text-base text-slate-100">
                  {primary.magSize}
                </dd>
              </div>
              <div>
                <dt>RPM</dt>
                <dd className="mt-1 font-mono text-base text-slate-100">{primary.rpm}</dd>
              </div>
              <div>
                <dt>ADS</dt>
                <dd className="mt-1 font-mono text-base text-slate-100">
                  {Math.round(primary.handling.adsTime * 1000)}ms
                </dd>
              </div>
            </dl>
          </div>
          <div className="mt-8 flex gap-3">
            <TacticalButton primary onClick={enterPlay}>
              Deploy
            </TacticalButton>
            <TacticalButton onClick={() => setScreen("menu")}>Back</TacticalButton>
          </div>
        </div>
      </div>
    </Scrim>
  );
}

function PauseMenu() {
  const setScreen = useGameStore((s) => s.setScreen);
  const store = useGameStore();

  return (
    <Scrim>
      <div className="w-full max-w-lg px-5 sm:px-8">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.4em] text-slate-500">
          Paused
        </h2>
        <div className="mt-5 space-y-2">
          <TacticalButton primary onClick={enterPlay}>
            Resume
          </TacticalButton>
          <TacticalButton onClick={() => setScreen("loadout")}>Loadout</TacticalButton>
          <TacticalButton onClick={() => setScreen("menu")}>Leave match</TacticalButton>
        </div>
        <PlayerControlSelector />
        <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
          <Slider
            label="Sensitivity"
            value={store.sensitivity}
            min={0.1}
            max={3}
            step={0.05}
            onChange={store.setSensitivity}
          />
          <Slider
            label="ADS sensitivity"
            value={store.adsSensitivity}
            min={0.2}
            max={1.5}
            step={0.05}
            onChange={store.setAdsSensitivity}
          />
          <Slider
            label="Field of view"
            value={store.fov}
            min={70}
            max={120}
            step={1}
            onChange={store.setFov}
            format={(v) => `${v.toFixed(0)}°`}
          />
          <Slider
            label="Master volume"
            value={store.masterVolume}
            min={0}
            max={1}
            step={0.05}
            onChange={store.setMasterVolume}
          />
          <Toggle
            label="Elite Operator aim"
            value={store.playerProfile === "elite"}
            onChange={() =>
              store.setPlayerProfile(
                store.playerProfile === "elite" ? "standard" : "elite",
              )
            }
          />
          {store.playerProfile === "elite" && (
            <Toggle
              label="Elite recoil help"
              value={store.eliteRecoilAssist}
              onChange={store.toggleEliteRecoilAssist}
            />
          )}
          <Toggle
            label="Invert look"
            value={store.invertY}
            onChange={store.toggleInvertY}
          />
          <Toggle
            label="Film grain"
            value={store.filmGrain}
            onChange={store.toggleFilmGrain}
          />
          <Toggle
            label="Show statistics"
            value={store.showFps}
            onChange={store.toggleShowFps}
          />
        </div>
      </div>
    </Scrim>
  );
}

function formatSeconds(seconds: number): string {
  const whole = Math.round(seconds);
  return whole >= 60 ? `${Math.floor(whole / 60)} min ${whole % 60} s` : `${whole} s`;
}

/**
 * What the seat perceived, set against what happened — kept by the same rule
 * for a person and for any brain (`pilot/debrief.ts`). "Seen" means exactly
 * what a brain would have been told: in the field of view, within sight range,
 * with a clear line to the head or chest.
 */
function Debrief() {
  const d = pilot.debrief.summary();
  const label = pilot.telemetry.label;
  if (d.aliveSeconds < 1) return null;
  const deaths = d.deaths;
  const parts = (
    [
      [deaths.unseen, "to an enemy never seen"],
      [deaths.seen_not_engaged, "seen, not engaged"],
      [deaths.engaged, "exchange lost"],
      [deaths.other, "no attacker"],
    ] as const
  )
    .filter(([n]) => n > 0)
    .map(([n, text]) => `${n} ${text}`);
  return (
    <section
      aria-label="Debrief"
      className="mx-auto mt-10 max-w-xl border-t border-white/10 pt-6 text-left text-[13px] leading-relaxed text-slate-300"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.4em] text-slate-500">
        Debrief · {label}
      </p>
      <p className="mt-3">
        Alive {formatSeconds(d.aliveSeconds)}; in an enemy&apos;s sight line{" "}
        {d.exposedFraction === null ? "—" : `${Math.round(d.exposedFraction * 100)}%`} of
        it, the longest stretch {formatSeconds(d.longestExposedS)}.
      </p>
      <p>
        {deaths.total === 0
          ? "No deaths."
          : `${deaths.total} death${deaths.total === 1 ? "" : "s"}: ${parts.join(", ")}. ${deaths.onOpenGround} on open ground.`}
        {d.kills.meanSightToKillS !== null
          ? ` Kills came ${d.kills.meanSightToKillS.toFixed(1)} s after first sight.`
          : ""}
      </p>
      {d.recentDeaths.length > 0 && (
        <ol className="mt-3 space-y-0.5 font-mono text-[11px] text-slate-400">
          {d.recentDeaths.slice(-4).map((death) => (
            <li key={death.time}>
              {death.killer ?? "—"}
              {death.rangeM === null ? "" : ` · ${Math.round(death.rangeM)} m`} ·{" "}
              {DEATH_CLASS_TEXT[death.cls]}
              {death.openGround ? " · open ground" : ""}
              {death.place ? ` · near ${death.place}` : ""}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function ResultsScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const rerollMatchSeed = useGameStore((s) => s.rerollMatchSeed);
  const replayMatchSeed = useGameStore((s) => s.replayMatchSeed);
  const matchSeed = useGameStore((s) => s.matchSeed);
  const hud = game.hud;
  const player = game.player;
  const won = hud.scoreBlue > hud.scoreRed;
  const drew = hud.scoreBlue === hud.scoreRed;

  return (
    <Scrim>
      <div className="w-full max-w-2xl px-8 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.5em] text-slate-500">
          Match complete
        </p>
        <h2
          className={cn(
            "mt-3 text-7xl font-black uppercase tracking-[-0.03em]",
            drew ? "text-slate-300" : won ? "text-[#4da3ff]" : "text-[#ff5a4d]",
          )}
        >
          {drew ? "Draw" : won ? "Victory" : "Defeat"}
        </h2>

        <div className="mt-8 flex items-center justify-center gap-10 font-mono">
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-[#4da3ff]">
              Blue
            </div>
            <div className="text-5xl font-bold text-white">{hud.scoreBlue}</div>
          </div>
          <div className="text-2xl text-slate-600">—</div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-[#ff5a4d]">
              Red
            </div>
            <div className="text-5xl font-bold text-white">{hud.scoreRed}</div>
          </div>
        </div>

        <dl className="mx-auto mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6 text-[10px] uppercase tracking-[0.16em] text-slate-500">
          <div>
            <dt>Kills</dt>
            <dd className="mt-1 font-mono text-2xl text-slate-100">{player.kills}</dd>
          </div>
          <div>
            <dt>Deaths</dt>
            <dd className="mt-1 font-mono text-2xl text-slate-100">{player.deaths}</dd>
          </div>
          <div>
            <dt>Ratio</dt>
            <dd className="mt-1 font-mono text-2xl text-slate-100">
              {(player.kills / Math.max(1, player.deaths)).toFixed(2)}
            </dd>
          </div>
        </dl>

        <Debrief />

        <div className="mx-auto mt-10 flex max-w-lg gap-3">
          <TacticalButton
            primary
            onClick={() => {
              // A new seed gives a different match rather than a replay of the
              // one just finished; the scene rebuilds on the seed changing.
              rerollMatchSeed();
              enterPlay();
            }}
          >
            Rematch
          </TacticalButton>
          <TacticalButton
            onClick={() => {
              // The same bots, weapons and spawns the match someone — or
              // something — else just played started from. The same start,
              // not the same match: runs from one seed diverge.
              replayMatchSeed();
              enterPlay();
            }}
          >
            Same seed
          </TacticalButton>
          <TacticalButton onClick={() => setScreen("menu")}>Menu</TacticalButton>
        </div>
        <p className="mt-4 font-mono text-[10px] tracking-[0.2em] text-slate-400">
          SEED {matchSeed} · /play?seed={matchSeed}&amp;brain=jev starts Jev from this
          seed
        </p>
      </div>
    </Scrim>
  );
}

/* ------------------------------------------------------------------ */
/* Killfeed                                                            */
/* ------------------------------------------------------------------ */

function Killfeed() {
  const killfeed = useGameStore((s) => s.killfeed);
  if (killfeed.length === 0) return null;
  return (
    <div className="pointer-events-none absolute right-6 top-24 z-20 flex flex-col items-end gap-1">
      {killfeed.map((entry) => (
        <div
          key={entry.id}
          className="flex items-center gap-2 bg-black/45 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] backdrop-blur-sm"
        >
          <span className={TEAM_COLOR[entry.attackerTeam]}>{entry.attacker}</span>
          {entry.penetrated && <span className="text-slate-500">▚</span>}
          <span className="text-slate-400">›</span>
          {entry.headshot && <span className="text-[#ffb648]">◉</span>}
          <span className={TEAM_COLOR[entry.victimTeam]}>{entry.victim}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Root                                                               */
/* ------------------------------------------------------------------ */

const IN_MATCH: GameScreen[] = ["playing", "paused", "killcam"];

export function GameHud({ ready }: { ready: boolean }) {
  const screen = useGameStore((s) => s.screen);

  // Reset the transient HUD state whenever we leave a match.
  useEffect(() => {
    if (screen === "menu") {
      game.hud.damageDirs.length = 0;
      game.hud.hitmarker = 0;
      if (game.hud.gunfirePings) game.hud.gunfirePings.length = 0;
      if (game.hud.radioCallouts) game.hud.radioCallouts.length = 0;
      if (game.hud.scoreEvents) game.hud.scoreEvents.length = 0;
    }
  }, [screen]);

  return (
    <>
      <PilotHost />
      {IN_MATCH.includes(screen) && <CombatHud />}
      {IN_MATCH.includes(screen) && <Killfeed />}
      {IN_MATCH.includes(screen) && <Scoreboard />}
      {screen === "playing" && <JevHud />}
      {screen === "playing" && <PlacesHud />}

      {screen === "menu" && <BlacksiteMenu ready={ready} />}
      {screen === "loadout" && <LoadoutScreen />}
      {screen === "paused" && <PauseMenu />}
      {screen === "results" && <ResultsScreen />}
    </>
  );
}
