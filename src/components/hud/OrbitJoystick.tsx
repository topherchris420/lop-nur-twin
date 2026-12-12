import {
  useEffect,
  useMemo,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Move } from "lucide-react";
import { useTwinStore } from "@/lib/store";
import { isCoarsePointer, touchInput } from "@/lib/touchInput";

const RADIUS = 46; // px of thumb travel = full deflection

/**
 * Pan-stick for the free-fly orbit camera on touch devices. One finger
 * rotates and a pinch zooms, but nothing else on a phone glides the view
 * across the airfield; a mouse has drag, scroll and the arrow keys instead,
 * so a pointer device does not get the stick (it sat under the evidence
 * legend there, which owns the same corner).
 *
 * Like the first-person controls, deflection is written straight into the
 * `touchInput` singleton and consumed by `OrbitRig` in `useFrame`; the thumb
 * moves via a ref, so this never re-renders while you drive.
 */
export function OrbitJoystick() {
  const mode = useTwinStore((s) => s.cameraMode);
  const coarse = useMemo(isCoarsePointer, []);

  const activeId = useRef<number | null>(null);
  const center = useRef({ x: 0, y: 0 });
  const baseRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);

  // ensure we never leave stale deflection behind when unmounting / switching
  useEffect(() => {
    if (!coarse || mode !== "orbit") return;
    const release = () => {
      activeId.current = null;
      touchInput.moveX = 0;
      touchInput.moveY = 0;
      if (thumbRef.current) thumbRef.current.style.transform = "translate(0,0)";
    };
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      release();
    };
  }, [coarse, mode]);

  if (mode !== "orbit" || !coarse) return null;

  const setThumb = (dx: number, dy: number) => {
    // The thumb's classes centre it through CSS `translate`, which composes with
    // `transform`; adding -50% here as well threw it up and left on first touch.
    if (thumbRef.current) {
      thumbRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activeId.current !== null || !baseRef.current) return;
    activeId.current = e.pointerId;
    const rect = baseRef.current.getBoundingClientRect();
    center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    onPointerMove(e);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activeId.current) return;
    let dx = e.clientX - center.current.x;
    let dy = e.clientY - center.current.y;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    setThumb(dx, dy);
    touchInput.moveX = dx / RADIUS;
    touchInput.moveY = -dy / RADIUS; // screen up = push the view away (north-ish)
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activeId.current) return;
    activeId.current = null;
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    setThumb(0, 0);
  };

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5">
      <div
        ref={baseRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onLostPointerCapture={endPointer}
        onContextMenu={(e) => e.preventDefault()}
        className="pointer-events-auto relative h-28 w-28 touch-none rounded-full border border-primary/40 bg-black/25 backdrop-blur-sm"
      >
        <Move className="pointer-events-none absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 text-primary/25" />
        <div
          ref={thumbRef}
          className="pointer-events-none absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-primary/60 bg-primary/25"
        />
      </div>
      <span className="pointer-events-none font-mono text-[10px] tracking-[0.2em] text-foreground/40 uppercase">
        pan
      </span>
    </div>
  );
}
