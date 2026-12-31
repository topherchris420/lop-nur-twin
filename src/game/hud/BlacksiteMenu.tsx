import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Eye,
  Flag,
  Hand,
  Keyboard,
  Moon,
  Play,
  Scan,
  SlidersHorizontal,
  Sun,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { useTwinStore, type QualityTier } from "@/lib/store";
import { isCoarsePointer } from "@/lib/touchInput";
import { game } from "../core/gameState";
import { useGameStore } from "../core/gameStore";
import { MODE_RULES } from "../modes/match";
import { GRAPHICS_PRESETS } from "../render/graphics";
import { MENU_VIEWS } from "../render/MenuCamera";
import { CHOICES, PlayerControlSelector } from "./JevHud";
import { pilot } from "../pilot/pilot";
import "./blacksite.css";

const MODES = [
  { id: "tdm", icon: UsersRound, summary: "Two teams race to the score limit." },
  { id: "domination", icon: Flag, summary: "Hold three zones to earn points." },
  { id: "ffa", icon: UserRound, summary: "Every player scores individually." },
  { id: "hardpoint", icon: CircleDot, summary: "Score inside a moving objective." },
] as const;

const QUALITY = ["Low", "Medium", "High", "Ultra"] as const;
const PANELS = {
  player: "Player control",
  display: "Display & audio",
  keys: "Keyboard controls",
  input: "Control settings",
};
type Panel = keyof typeof PANELS;

/** The controls a visitor has: a phone is told about its thumbs, not its keys. */
const controlsTitle = () => (isCoarsePointer() ? "Touch controls" : PANELS.keys);
const panelTitle = (panel: Panel) => (panel === "keys" ? controlsTitle() : PANELS[panel]);
const KEYS = [
  ["W A S D", "Move"],
  ["Mouse", "Look around"],
  ["Shift", "Sprint"],
  ["Space", "Jump or climb"],
  ["Ctrl", "Crouch"],
  ["Tab", "Scoreboard"],
  ["H", "Take control when watching"],
  ["Esc", "Pause"],
] as const;
const TOUCHES = [
  ["Left side", "Drag to move. Push to the edge to sprint"],
  ["Right side", "Drag to look around"],
  ["Fire", "Hold to shoot. Drag to follow a target"],
  ["Aim", "Tap to aim, tap again to stop"],
  ["Jump", "Jump or climb"],
  ["Crouch", "Crouch, or slide while sprinting"],
] as const;

export function enterPlay() {
  const state = useGameStore.getState();
  state.setScreen("playing");
  // Use the click's activation window. The rig also handles URL autoplay.
  if (state.brain === "human") pilot.requestHumanLock?.();
}

function Title() {
  return (
    <div className="bs-title">
      {/* A cut stencil drawn on a 60-unit cap height. */}
      <svg viewBox="0 0 372 60" aria-hidden="true" fill="currentColor" fillRule="evenodd">
        <path d="M0 0H32L39 7V25L34 30 39 35V53L32 60H0ZM14 11V24H25V11ZM14 36V49H25V36Z" />
        <path d="M45 0H59V48H77V60H45Z" />
        <path d="M90 0H111L123 60H108L106 49H94L92 60H78ZM100 12L96 38H104Z" />
        <path d="M134 0H159L166 7V22H152V12H141V48H152V37H166V53L159 60H134L127 53V7Z" />
        <path d="M172 0H186V23L198 0H214L198 29 214 60H198L186 35V60H172Z" />
        <path d="M224 0H248L255 7V19H241V11H231V23L255 31V53L248 60H224L217 53V41H231V49H241V38L217 30V7Z" />
        <path d="M261 0H275V60H261Z" />
        <path d="M280 0H318V12H306V60H292V12H280Z" />
        <path d="M323 0H359V12H337V24H356V36H337V48H359V60H323Z" />
        <path fill="var(--signal)" d="M364 48H372V60H364Z" />
      </svg>
    </div>
  );
}

function DisplayOptions() {
  const lobby = useGameStore((s) => s.screen === "menu");
  const preset = useGameStore((s) => s.graphicsPreset);
  const setPreset = useGameStore((s) => s.setGraphicsPreset);
  const quality = useTwinStore((s) => s.qualityTier);
  const setQuality = useTwinStore((s) => s.setQualityTier);
  const reduced = useTwinStore((s) => s.reducedMotion);
  const grain = useGameStore((s) => s.filmGrain);
  const blur = useGameStore((s) => s.motionBlur);
  const toggleBlur = useGameStore((s) => s.toggleMotionBlur);
  const toggleGrain = useGameStore((s) => s.toggleFilmGrain);
  const bodyCamera = useGameStore((s) => s.bodyCamera);
  const toggleBodyCamera = useGameStore((s) => s.toggleBodyCamera);
  const volume = useGameStore((s) => s.masterVolume);
  const setVolume = useGameStore((s) => s.setMasterVolume);
  const fov = useGameStore((s) => s.fov);
  const setFov = useGameStore((s) => s.setFov);
  return (
    <>
      {lobby && (
        <>
          <p className="bs-small">Graphics quality</p>
          <div role="group" aria-label="Graphics quality" className="bs-levels">
            {QUALITY.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={i === quality}
                onClick={() => setQuality(i as QualityTier)}
              >
                {name}
              </button>
            ))}
          </div>
          {preset === "standard" && (
            <p className="bs-hint">
              {
                [
                  "Minimal detail and no dynamic shadows.",
                  "Ground texture and soft shadows for smaller screens.",
                  "Volumetric clouds, reflections and high resolution shadows.",
                  "Adds contact shading, atmospheric haze and cinematic color. Best on a dedicated GPU.",
                ][quality]
              }
            </p>
          )}
        </>
      )}
      <p className="bs-small">Graphics preset</p>
      <div role="group" aria-label="Graphics preset" className="bs-levels">
        {GRAPHICS_PRESETS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={preset === id}
            onClick={() => setPreset(id)}
          >
            {id === "standard" ? "Standard" : "Performance"}
          </button>
        ))}
      </div>
      <p className="bs-hint">
        Performance lowers 3D resolution and skips extra shadows, light probes and
        cinematic glare where available. The HUD stays sharp.
      </p>
      {quality === 3 && (
        <div className="bs-levels">
          <button type="button" aria-pressed={bodyCamera} onClick={toggleBodyCamera}>
            Body camera · {bodyCamera ? "On" : "Off"}
          </button>
          <button type="button" aria-pressed={grain} onClick={toggleGrain}>
            Film grain · {grain ? "On" : "Off"}
          </button>
          <button
            type="button"
            aria-pressed={blur && !reduced}
            disabled={reduced}
            onClick={toggleBlur}
          >
            {reduced ? "Reduced motion" : "Motion blur · " + (blur ? "On" : "Off")}
          </button>
        </div>
      )}
      <Range
        label="Field of view"
        min={70}
        max={120}
        value={fov}
        text={fov + "°"}
        onChange={setFov}
      />
      <Range
        label="Volume"
        min={0}
        max={100}
        value={Math.round(volume * 100)}
        text={Math.round(volume * 100) + "%"}
        onChange={(v) => setVolume(v / 100)}
      />
    </>
  );
}

function Range({
  label,
  min,
  max,
  value,
  text = String(value),
  step = 1,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  step?: number;
  text?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="bs-range">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={text}
        style={{
          backgroundSize: ((value - min) / (max - min)) * 100 + "% 3px, 100% 3px",
        }}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
      <span>{text}</span>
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
    <button className="bs-switch" type="button" aria-pressed={value} onClick={onChange}>
      {label}
      <span aria-hidden="true">{value ? "On" : "Off"}</span>
    </button>
  );
}

function InputOptions() {
  const store = useGameStore();
  return (
    <>
      <Range
        label="Sensitivity"
        text={store.sensitivity.toFixed(2)}
        value={store.sensitivity}
        min={0.1}
        max={3}
        step={0.05}
        onChange={store.setSensitivity}
      />
      <Range
        label="ADS sensitivity"
        text={store.adsSensitivity.toFixed(2)}
        value={store.adsSensitivity}
        min={0.2}
        max={1.5}
        step={0.05}
        onChange={store.setAdsSensitivity}
      />
      <Toggle
        label="Elite Operator aim"
        value={store.playerProfile === "elite"}
        onChange={() =>
          store.setPlayerProfile(store.playerProfile === "elite" ? "standard" : "elite")
        }
      />
      {store.playerProfile === "elite" && (
        <Toggle
          label="Elite recoil help"
          value={store.eliteRecoilAssist}
          onChange={store.toggleEliteRecoilAssist}
        />
      )}
      <Toggle label="Invert look" value={store.invertY} onChange={store.toggleInvertY} />
      <Toggle
        label="On-screen instruments"
        value={store.instruments}
        onChange={store.toggleInstruments}
      />
      <Toggle
        label="Show statistics"
        value={store.showFps}
        onChange={store.toggleShowFps}
      />
    </>
  );
}

function TeamKey({ freeForAll }: { freeForAll: boolean }) {
  return (
    <span className="bs-team-key">
      {!freeForAll && <span className="bs-ally">Allies · two blue bands</span>}
      <span>{freeForAll ? "Everyone else" : "Enemies"} · one orange band</span>
    </span>
  );
}

function TowerYard() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="bs-film"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <span className="bs-film-frame">
          <img src="/film/tower-yard/preview.jpg" alt="" width="96" height="54" />
          <Play size={22} fill="currentColor" aria-hidden="true" />
        </span>
        <span>
          <span className="bs-small">Binaural · 0:15</span>
          Watch Tower Yard
        </span>
      </button>
      <dialog
        ref={dialog}
        className="bs-dialog bs-screening"
        aria-labelledby="bs-film-title"
        onClose={() => setOpen(false)}
      >
        <header>
          <h2 id="bs-film-title">Tower Yard</h2>
          <button
            type="button"
            aria-label="Close film"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
        </header>
        {/* Load the recording only on request. Closing it also stops the sound. */}
        {open && (
          <video
            aria-labelledby="bs-film-title"
            controls
            playsInline
            autoPlay
            poster="/film/tower-yard/poster.jpg"
            src="/film/tower-yard/tower-yard.mp4"
          >
            <track
              kind="captions"
              label="English"
              srcLang="en"
              src="/film/tower-yard/captions.vtt"
            />
          </video>
        )}
        <p>
          One take from a scripted bot match. Stereo headphones recommended.{" "}
          <a href="/film/tower-yard/">Visual transcript and download</a>
        </p>
      </dialog>
    </>
  );
}

function Settings({ panel, onDismiss }: { panel: Panel; onDismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Close while attached so the browser can return focus to the opener.
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="bs-dialog"
      aria-labelledby="bs-panel"
      onClose={(e) => {
        if (!e.currentTarget.open) onDismiss();
      }}
    >
      <header>
        <h2 id="bs-panel">{panelTitle(panel)}</h2>
        <button type="button" aria-label="Close settings" onClick={onDismiss}>
          <X size={19} />
        </button>
      </header>
      {panel === "player" ? (
        <PlayerControlSelector />
      ) : panel === "input" ? (
        <InputOptions />
      ) : panel === "display" ? (
        <DisplayOptions />
      ) : (
        <dl className="bs-keys">
          {(isCoarsePointer() ? TOUCHES : KEYS).map(([key, action]) => (
            <div key={key}>
              <dt>
                <kbd>{key}</kbd>
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
      )}
      <button className="bs-done" type="button" onClick={onDismiss}>
        Done <ArrowRight size={17} />
      </button>
    </dialog>
  );
}

export function BlacksiteMenu({ ready }: { ready: boolean }) {
  const mode = useGameStore((s) => s.mode);
  const setMode = useGameStore((s) => s.setMode);
  const rules = MODE_RULES[mode];
  const botCount = useGameStore((s) => s.botCount);
  const setBotCount = useGameStore((s) => s.setBotCount);
  const skill = useGameStore((s) => s.botSkill);
  const setSkill = useGameStore((s) => s.setBotSkill);
  const setScreen = useGameStore((s) => s.setScreen);
  const brain = useGameStore((s) => s.brain);
  const night = useTwinStore((s) => s.night);
  const toggleNight = useTwinStore((s) => s.toggleNight);
  const view = useGameStore((s) => s.menuView);
  const setView = useGameStore((s) => s.setMenuView);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [preview, setPreview] = useState(false);
  const player = CHOICES.find((choice) => choice.id === brain)?.name;
  const previous = () => setView((view + MENU_VIEWS.length - 1) % MENU_VIEWS.length);
  const next = () => setView((view + 1) % MENU_VIEWS.length);
  useEffect(() => {
    if (!preview) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !panel) setPreview(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [preview, panel]);
  return (
    <div className="bs-menu" data-preview={preview}>
      <header className="bs-header">
        <nav aria-label="Lop Nur">
          <Link to="/">
            <ArrowLeft size={16} /> Digital twin
          </Link>
          <Link to="/evaluation">Evaluations</Link>
        </nav>
        <div className="bs-tools">
          <button
            type="button"
            onClick={toggleNight}
            aria-label={night ? "Night, switch to daylight" : "Day, switch to night"}
            title={night ? "Switch to daylight" : "Switch to night"}
          >
            {night ? <Moon size={17} /> : <Sun size={18} />}{" "}
            <span>{night ? "Night" : "Day"}</span>
          </button>
          <button
            type="button"
            aria-label={controlsTitle()}
            title={controlsTitle()}
            onClick={() => setPanel("keys")}
          >
            {isCoarsePointer() ? <Hand size={19} /> : <Keyboard size={19} />}
          </button>
          <button
            type="button"
            aria-label="Display and audio"
            title="Display and audio"
            onClick={() => setPanel("display")}
          >
            <SlidersHorizontal size={17} />
          </button>
          <button
            type="button"
            aria-pressed={preview}
            aria-label={preview ? "Back to match setup" : "Preview airfield"}
            title={preview ? "Back to match setup" : "Preview airfield"}
            onClick={() => setPreview(!preview)}
          >
            {preview ? (
              <>
                <X size={17} /> Back
              </>
            ) : (
              <Scan size={19} />
            )}
          </button>
        </div>
        {!preview && <TowerYard />}
      </header>
      <section className="bs-setup" aria-label="Match setup">
        <div className="bs-brand">
          <i aria-hidden="true" />
          Vers3Dynamics <b>/</b> Lop Nur
        </div>
        <Title />
        <div className="bs-rules">
          <span className="bs-small">Match mode</span>
          <span>
            {rules.scoreLimit} pts <b>/</b> {Math.floor(rules.timeLimitSec / 60)}:
            {String(rules.timeLimitSec % 60).padStart(2, "0")}
          </span>
        </div>
        <div className="bs-modes" role="group" aria-label="Match mode">
          {MODES.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
            >
              <Icon size={16} aria-hidden="true" />
              {MODE_RULES[id].name}
            </button>
          ))}
        </div>
        <p className="bs-summary" aria-live="polite">
          {MODES.find((m) => m.id === mode)?.summary ?? rules.name}
          <TeamKey freeForAll={rules.freeForAll} />
        </p>
        <Range label="Bots" min={0} max={23} value={botCount} onChange={setBotCount} />
        <Range
          label="Difficulty"
          min={0.2}
          max={1}
          step={0.02}
          value={skill}
          onChange={setSkill}
          text={
            skill < 0.4
              ? "Recruit"
              : skill < 0.6
                ? "Regular"
                : skill < 0.8
                  ? "Hardened"
                  : "Veteran"
          }
        />
        <button
          type="button"
          className="bs-control"
          aria-haspopup="dialog"
          onClick={() => setPanel("player")}
        >
          Player control{" "}
          <span>
            {player} <ChevronRight size={15} />
          </span>
        </button>
        <div className="bs-start">
          <button
            type="button"
            className="bs-deploy"
            disabled={!ready}
            onClick={enterPlay}
          >
            {ready ? "Deploy" : "Loading airfield"} <ArrowRight size={20} />
          </button>
          <button type="button" disabled={!ready} onClick={() => setScreen("loadout")}>
            Loadout
          </button>
        </div>
      </section>
      <footer className="bs-footer">
        <span role="note">Illustrative simulation · Not operational data</span>
        <div className="bs-camera">
          <button type="button" aria-label="Previous view" onClick={previous}>
            <ChevronLeft size={18} />
          </button>
          <div aria-live="polite">
            <span className="bs-small">
              <Eye size={13} /> View 0{view + 1} / 0{MENU_VIEWS.length}
            </span>
            {MENU_VIEWS[view]?.name}
          </div>
          <button type="button" aria-label="Next view" onClick={next}>
            <ChevronRight size={18} />
          </button>
        </div>
      </footer>
      {panel && <Settings panel={panel} onDismiss={() => setPanel(null)} />}
    </div>
  );
}

export function PauseMenu() {
  const setScreen = useGameStore((s) => s.setScreen);
  const mode = useGameStore((s) => s.mode);
  const brain = useGameStore((s) => s.brain);
  const rules = MODE_RULES[mode];
  const [panel, setPanel] = useState<Panel | null>(null);
  const [leaving, setLeaving] = useState(false);
  const resume = useRef<HTMLButtonElement>(null);
  const player = CHOICES.find((choice) => choice.id === brain)?.name;
  const remaining = Math.max(0, Math.floor(game.hud.timeRemaining));
  useLayoutEffect(() => {
    resume.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="bs-menu bs-overlay bs-pause" aria-labelledby="bs-paused">
      <div className="bs-break">
        <p className="bs-brand">
          <i aria-hidden="true" />
          Blacksite <b>/</b> {rules.name}
        </p>
        <h2 id="bs-paused">Paused</h2>
        <TeamKey freeForAll={rules.freeForAll} />
        <div className="bs-standing">
          <div>
            <span>{rules.freeForAll ? "You" : "Blue"}</span>
            <strong>{game.hud.scoreBlue}</strong>
          </div>
          <div>
            <span>{rules.scoreLimit} pts</span>
            <time>
              {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
            </time>
          </div>
          <div>
            <span>{rules.freeForAll ? "Rival" : "Red"}</span>
            <strong>{game.hud.scoreRed}</strong>
          </div>
        </div>
        <div className="bs-start">
          <button className="bs-deploy" type="button" ref={resume} onClick={enterPlay}>
            Resume <ArrowRight size={18} />
          </button>
          <button type="button" onClick={() => setScreen("loadout")}>
            Loadout
          </button>
        </div>
        <div className="bs-options">
          {(["display", "input", "player", "keys"] as const).map((id) => (
            <button
              type="button"
              key={id}
              aria-haspopup="dialog"
              onClick={() => setPanel(id)}
            >
              {panelTitle(id)}{" "}
              <span>
                {id === "player" && player}
                <ChevronRight size={16} />
              </span>
            </button>
          ))}
        </div>
        {leaving ? (
          <div className="bs-confirm">
            <p role="status">Leave this match and return to the lobby?</p>
            <button type="button" onClick={() => setLeaving(false)}>
              Stay
            </button>
            <button type="button" onClick={() => setScreen("menu")}>
              Leave match
            </button>
          </div>
        ) : (
          <button type="button" className="bs-leave" onClick={() => setLeaving(true)}>
            <ArrowLeft size={16} />
            Leave match
          </button>
        )}
      </div>
      {panel && <Settings panel={panel} onDismiss={() => setPanel(null)} />}
    </section>
  );
}
