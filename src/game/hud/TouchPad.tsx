import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeftRight,
  ChevronsDown,
  ChevronsUp,
  Crosshair,
  Pause,
  RotateCw,
} from "lucide-react";
import { isCoarsePointer } from "@/lib/touchInput";
import { game } from "../core/gameState";
import { useGameStore } from "../core/gameStore";
import { pilot } from "../pilot/pilot";
import type { TouchPress } from "../player/input";

/** Thumb travel for a full deflection, in CSS pixels. */
const REACH = 46;

/**
 * The keyboard and mouse of a phone: a stick on the left, looking on the right,
 * and a button for each thing the match acts on. Drags write straight into the
 * player's input manager, so nothing here renders while someone plays.
 *
 * There is no grenade and no melee button: the keys are bound but nothing in
 * the rig answers them, and a button that does nothing is worse than none.
 */
export function TouchPad() {
  const touch = useMemo(isCoarsePointer, []);
  const playing = useGameStore((s) => s.screen === "playing" && s.brain === "human");
  return touch && playing ? <Pad /> : null;
}

function Pad() {
  const setScreen = useGameStore((s) => s.setScreen);
  const [aiming, setAiming] = useState(false);
  const base = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const move = useRef<{ id: number; x: number; y: number } | null>(null);
  // One entry per finger that is turning the view: the look side, and the fire
  // button, which is dragged to follow what is being shot at.
  const looks = useRef(new Map<number, { x: number; y: number }>());

  const restStick = useCallback(() => {
    move.current = null;
    pilot.humanInput?.touchMove(0, 0);
    base.current?.removeAttribute("style");
    thumb.current?.removeAttribute("style");
  }, []);

  useEffect(() => {
    const drags = looks.current;
    const release = () => {
      restStick();
      drags.clear();
      pilot.humanInput?.reset();
      setAiming(false);
    };
    // Aim is a switch, so it has to be put down by hand: a new life starts with
    // the weapon lowered.
    const lower = window.setInterval(() => {
      if (!game.player.alive) pilot.humanInput?.touchAim(false);
      setAiming(pilot.humanInput?.state.ads ?? false);
    }, 120);
    window.addEventListener("blur", release);
    window.addEventListener("resize", restStick);
    return () => {
      window.clearInterval(lower);
      window.removeEventListener("blur", release);
      window.removeEventListener("resize", restStick);
      release();
    };
  }, [restStick]);

  const startLook = (e: ReactPointerEvent) => {
    looks.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const follow = (e: ReactPointerEvent) => {
    const stick = move.current;
    if (stick?.id === e.pointerId) {
      let dx = e.clientX - stick.x;
      let dy = e.clientY - stick.y;
      const over = Math.hypot(dx, dy) / REACH;
      if (over > 1) {
        dx /= over;
        dy /= over;
      }
      if (thumb.current) thumb.current.style.transform = `translate(${dx}px, ${dy}px)`;
      // Up the screen is forward.
      pilot.humanInput?.touchMove(dx / REACH, -dy / REACH);
      return;
    }
    const last = looks.current.get(e.pointerId);
    if (!last) return;
    pilot.humanInput?.touchLook(e.clientX - last.x, e.clientY - last.y);
    last.x = e.clientX;
    last.y = e.clientY;
    if (hint.current) hint.current.hidden = true;
  };
  const end = (e: ReactPointerEvent) => {
    if (move.current?.id === e.pointerId) restStick();
    looks.current.delete(e.pointerId);
  };

  return (
    <div className="bs-touch" onContextMenu={(e) => e.preventDefault()}>
      <div
        className="bs-touch-surface"
        data-touch-surface=""
        onPointerDown={(e) => {
          // Also stops the mouse events a browser makes up after a tap.
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          if (e.clientX >= window.innerWidth / 2 || move.current) return startLook(e);
          move.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          if (base.current) {
            base.current.style.left = `${e.clientX}px`;
            base.current.style.top = `${e.clientY}px`;
          }
        }}
        onPointerMove={follow}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      />
      <div ref={base} className="bs-stick" aria-hidden="true">
        <i ref={thumb} />
        <span>Move</span>
      </div>
      <p ref={hint} className="bs-touch-hint" aria-hidden="true">
        Drag to look
      </p>
      <button
        type="button"
        className="bs-touch-pause"
        aria-label="Pause"
        onClick={() => setScreen("paused")}
      >
        <Pause size={20} aria-hidden="true" />
      </button>
      <div className="bs-touch-actions" role="group" aria-label="Weapon and movement">
        <Tap action="swap" label="Swap" icon={<ArrowLeftRight />} />
        <Tap action="reload" label="Reload" icon={<RotateCw />} />
        <Tap action="crouch" label="Crouch" icon={<ChevronsDown />} />
        <Tap action="jump" label="Jump" icon={<ChevronsUp />} />
        <PadButton
          data-action="aim"
          aria-pressed={aiming}
          onPointerDown={() => {
            pilot.humanInput?.touchAim(!aiming);
            setAiming(!aiming);
          }}
        >
          <Crosshair aria-hidden="true" />
          Aim
        </PadButton>
        <PadButton
          data-action="fire"
          onPointerDown={(e) => {
            startLook(e);
            pilot.humanInput?.touchFire(true);
          }}
          onPointerMove={follow}
          onLostPointerCapture={(e) => {
            end(e);
            pilot.humanInput?.touchFire(false);
          }}
        >
          Fire
        </PadButton>
      </div>
    </div>
  );
}

/** Answers the touch, not the click that follows it, and keeps its finger. */
function PadButton({ onPointerDown, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPointerDown?.(e);
      }}
    />
  );
}

function Tap({
  action,
  label,
  icon,
}: {
  action: TouchPress;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <PadButton
      data-action={action}
      onPointerDown={() => pilot.humanInput?.touchPress(action)}
    >
      {icon}
      {label}
    </PadButton>
  );
}
