import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, PointerLockControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useTwinStore } from "@/lib/store";
import { terrainHeight } from "@/lib/terrain";
import { telemetry } from "@/lib/telemetry";
import { touchInput, resetTouchInput, isCoarsePointer } from "@/lib/touchInput";
import { keyboardPan } from "@/lib/keyboardPan";
import { SITE_SIZE } from "@/lib/layout";
import { ARRIVAL_DRIFT_RATE, ARRIVAL_PIVOT } from "@/lib/arrival";

const CinematicRig = lazy(() => import("./CinematicRig"));

const EYE_HEIGHT = 1.7;
const WORLD_LIMIT = SITE_SIZE / 2 - 100;
const LOOK_SENS = 0.004;
const MAX_PITCH = Math.PI / 2 - 0.05;
/** How long a fly-to takes unless the request says otherwise. */
const FLY_TO_SECONDS = 1.5;

function smootherstep(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/* ------------------------------------------------------------------ */
/* Orbit (free-fly) rig with fly-to animation                          */
/* ------------------------------------------------------------------ */

/**
 * The last fly-to request an orbit rig has acted on. It lives outside the
 * component because the rig unmounts in the other camera modes while the store
 * keeps its last request: a per-mount ref restarted at 0 and replayed the old
 * fly-to every time the user came back to orbit. It cannot simply start at the
 * store's current seq either, because `requestFlyTo` itself switches to orbit —
 * the request that mounts the rig is one it has not handled yet.
 */
let handledFlyToSeq = 0;

function OrbitRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const flyTo = useTwinStore((s) => s.flyTo);
  const reducedMotion = useTwinStore((s) => s.reducedMotion);
  const arrival = useTwinStore((s) => s.arrival);
  // The arrival's slow turn, in radians per second. It eases in once the
  // descent has landed, eases out when the arrival ends, and stops dead the
  // moment the visitor takes hold of the view.
  const drift = useRef(0);
  const held = useRef(false);
  const anim = useRef<{
    t: number;
    seconds: number;
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toPos: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);
  // scratch vectors for the on-screen pan-stick (allocated once)
  const panForward = useRef(new THREE.Vector3());
  const panRight = useRef(new THREE.Vector3());
  const panStep = useRef(new THREE.Vector3());

  useEffect(() => {
    const controls = controlsRef.current;
    if (!flyTo || !controls || flyTo.seq === handledFlyToSeq) return;
    handledFlyToSeq = flyTo.seq;
    if (reducedMotion) {
      controls.object.position.set(...flyTo.position);
      controls.target.set(...flyTo.target);
      controls.update();
      anim.current = null;
      return;
    }
    anim.current = {
      t: 0,
      seconds: flyTo.seconds ?? FLY_TO_SECONDS,
      fromPos: controls.object.position.clone(),
      fromTarget: controls.target.clone(),
      toPos: new THREE.Vector3(...flyTo.position),
      toTarget: new THREE.Vector3(...flyTo.target),
    };
  }, [flyTo, reducedMotion]);

  useEffect(() => {
    if (arrival) held.current = false;
  }, [arrival]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const a = anim.current;
    if (a) {
      a.t = Math.min(1, a.t + delta / a.seconds);
      const k = smootherstep(a.t);
      controls.object.position.lerpVectors(a.fromPos, a.toPos, k);
      controls.target.lerpVectors(a.fromTarget, a.toTarget, k);
      if (a.t >= 1) anim.current = null;
    } else if (
      touchInput.moveX + keyboardPan.moveX !== 0 ||
      touchInput.moveY + keyboardPan.moveY !== 0
    ) {
      // Pan-stick or arrow keys: glide the whole orbit rig across the ground.
      // The two sources write separate channels and are summed here. We move
      // camera and target together so the framing (distance / pitch / heading)
      // is preserved — this is a translation, not a rotation. A fly-to always
      // wins, hence the `else`.
      const cam = controls.object;
      panForward.current.set(
        controls.target.x - cam.position.x,
        0,
        controls.target.z - cam.position.z,
      );
      if (panForward.current.lengthSq() < 1e-6) panForward.current.set(0, 0, -1);
      panForward.current.normalize();
      panRight.current
        .crossVectors(panForward.current, THREE.Object3D.DEFAULT_UP)
        .normalize();

      // speed scales with zoom distance so it feels the same up close or far out
      const dist = cam.position.distanceTo(controls.target);
      const speed = THREE.MathUtils.clamp(dist * 0.6, 40, 1400) * delta;
      const step = panStep.current
        .set(0, 0, 0)
        .addScaledVector(panForward.current, touchInput.moveY + keyboardPan.moveY)
        .addScaledVector(panRight.current, touchInput.moveX + keyboardPan.moveX);
      const mag = Math.min(1, step.length());
      if (mag > 1e-3) {
        step.normalize().multiplyScalar(speed * mag);
        // clamp the target to the world, then shift the camera by the same
        // amount so the two never drift apart at the boundary
        const nx = THREE.MathUtils.clamp(
          controls.target.x + step.x,
          -WORLD_LIMIT,
          WORLD_LIMIT,
        );
        const nz = THREE.MathUtils.clamp(
          controls.target.z + step.z,
          -WORLD_LIMIT,
          WORLD_LIMIT,
        );
        cam.position.x += nx - controls.target.x;
        cam.position.z += nz - controls.target.z;
        controls.target.x = nx;
        controls.target.z = nz;
      }
    }
    const turning = arrival && !reducedMotion && !held.current && !a;
    drift.current +=
      ((turning ? ARRIVAL_DRIFT_RATE : 0) - drift.current) * Math.min(1, delta * 0.8);
    if (drift.current > 1e-5 && !a) {
      // Turn the camera and what it looks at together about the compound, so
      // the framing the shot was composed with survives the movement. A long
      // frame (a hidden tab, a slow machine) must not lurch the view.
      const angle = drift.current * Math.min(delta, 0.1);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (const point of [controls.object.position, controls.target]) {
        const dx = point.x - ARRIVAL_PIVOT[0];
        const dz = point.z - ARRIVAL_PIVOT[1];
        point.x = ARRIVAL_PIVOT[0] + dx * cos - dz * sin;
        point.z = ARRIVAL_PIVOT[1] + dx * sin + dz * cos;
      }
    }
    controls.update();
    // never sink below the ground
    const cam = state.camera;
    const floor = terrainHeight(cam.position.x, cam.position.z) + 2;
    if (cam.position.y < floor) cam.position.y = floor;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      rotateSpeed={0.55}
      panSpeed={0.8}
      screenSpacePanning={false}
      minDistance={15}
      maxDistance={SITE_SIZE * 0.75}
      maxPolarAngle={Math.PI * 0.49}
      // A visitor who takes hold of the view has it: a glide still under way
      // would otherwise fight the drag, and the arrival would drift out from
      // under it.
      onStart={() => {
        anim.current = null;
        held.current = true;
        drift.current = 0;
      }}
      target={[1018, 0, 1410]}
    />
  );
}

/* ------------------------------------------------------------------ */
/* First-person walk rig                                               */
/* ------------------------------------------------------------------ */

function FpsRig() {
  const camera = useThree((s) => s.camera);
  const setPointerLocked = useTwinStore((s) => s.setPointerLocked);
  const touch = useMemo(isCoarsePointer, []);
  const keys = useRef(new Set<string>());
  const velocity = useRef(new THREE.Vector3());
  // touch look is integrated here as yaw/pitch (PointerLockControls can't lock
  // the pointer on a touchscreen, so on coarse-pointer devices we drive the
  // camera orientation ourselves from the on-screen look-pad).
  const look = useRef(new THREE.Euler(0, 0, 0, "YXZ"));

  useEffect(() => {
    // drop onto the terrain wherever the previous camera was hovering
    camera.position.x = THREE.MathUtils.clamp(
      camera.position.x,
      -WORLD_LIMIT,
      WORLD_LIMIT,
    );
    camera.position.z = THREE.MathUtils.clamp(
      camera.position.z,
      -WORLD_LIMIT,
      WORLD_LIMIT,
    );
    camera.position.y = terrainHeight(camera.position.x, camera.position.z) + EYE_HEIGHT;

    if (touch) {
      // start looking level along the current heading
      look.current.setFromQuaternion(camera.quaternion, "YXZ");
      look.current.x = 0;
      look.current.z = 0;
      camera.quaternion.setFromEuler(look.current);
    }

    const down = (e: KeyboardEvent) => keys.current.add(e.code);
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    // A keyup that happens while the window is unfocused never arrives, so
    // Alt-Tab mid-stride would otherwise leave the walker walking.
    const releaseAll = () => keys.current.clear();
    const releaseForNavigation = (event: FocusEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-world-navigation]")
      )
        releaseAll();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") releaseAll();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", releaseAll);
    document.addEventListener("focusin", releaseForNavigation);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("focusin", releaseForNavigation);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resetTouchInput();
      setPointerLocked(false);
    };
  }, [camera, setPointerLocked, touch]);

  const forward = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    const k = keys.current;
    const sprint = k.has("ShiftLeft") || k.has("ShiftRight") || touchInput.sprint;
    const speed = sprint ? 18 : 6;

    // apply accumulated touch-look before reading the facing direction
    if (touch && (touchInput.lookDX !== 0 || touchInput.lookDY !== 0)) {
      look.current.y -= touchInput.lookDX * LOOK_SENS;
      look.current.x = THREE.MathUtils.clamp(
        look.current.x - touchInput.lookDY * LOOK_SENS,
        -MAX_PITCH,
        MAX_PITCH,
      );
      camera.quaternion.setFromEuler(look.current);
      touchInput.lookDX = 0;
      touchInput.lookDY = 0;
    }

    camera.getWorldDirection(forward.current);
    forward.current.y = 0;
    if (forward.current.lengthSq() < 1e-6) forward.current.set(0, 0, -1);
    forward.current.normalize();
    right.current.crossVectors(forward.current, THREE.Object3D.DEFAULT_UP).normalize();

    const move = velocity.current.set(0, 0, 0);
    if (k.has("KeyW") || k.has("ArrowUp")) move.add(forward.current);
    if (k.has("KeyS") || k.has("ArrowDown")) move.sub(forward.current);
    if (k.has("KeyD") || k.has("ArrowRight")) move.add(right.current);
    if (k.has("KeyA") || k.has("ArrowLeft")) move.sub(right.current);
    // virtual joystick (analog): magnitude scales the step
    move.addScaledVector(forward.current, touchInput.moveY);
    move.addScaledVector(right.current, touchInput.moveX);

    const mag = Math.min(1, move.length());
    if (mag > 1e-3) {
      move.normalize().multiplyScalar(speed * delta * mag);
      camera.position.add(move);
    }
    camera.position.x = THREE.MathUtils.clamp(
      camera.position.x,
      -WORLD_LIMIT,
      WORLD_LIMIT,
    );
    camera.position.z = THREE.MathUtils.clamp(
      camera.position.z,
      -WORLD_LIMIT,
      WORLD_LIMIT,
    );
    // simple ground collision: stand on the analytic heightfield
    camera.position.y = terrainHeight(camera.position.x, camera.position.z) + EYE_HEIGHT;
  });

  // on a touchscreen we own the camera orientation; on desktop, pointer lock does
  if (touch) return null;
  return (
    <PointerLockControls
      makeDefault
      onLock={() => setPointerLocked(true)}
      onUnlock={() => setPointerLocked(false)}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Telemetry writer (imperative — no React state)                      */
/* ------------------------------------------------------------------ */

function TelemetryTracker() {
  const dir = useRef(new THREE.Vector3());
  useFrame((state) => {
    const cam = state.camera;
    telemetry.x = cam.position.x;
    telemetry.y = cam.position.y;
    telemetry.z = cam.position.z;
    cam.getWorldDirection(dir.current);
    // compass heading: 0° = north (-z), clockwise positive
    telemetry.heading =
      (THREE.MathUtils.radToDeg(Math.atan2(dir.current.x, -dir.current.z)) + 360) % 360;
    // The orbit rig registers its controls as the default; their target is
    // the point the view is about. The other rigs are about where they stand.
    const target = (state.controls as { target?: unknown } | null)?.target;
    if (target instanceof THREE.Vector3) {
      telemetry.targetX = target.x;
      telemetry.targetZ = target.z;
    } else {
      telemetry.targetX = cam.position.x;
      telemetry.targetZ = cam.position.z;
    }
  });
  return null;
}

/* ------------------------------------------------------------------ */

export function CameraRigs() {
  const mode = useTwinStore((s) => s.cameraMode);
  return (
    <>
      {mode === "orbit" && <OrbitRig />}
      {mode === "fps" && <FpsRig />}
      {mode === "cinematic" && (
        <Suspense fallback={null}>
          <CinematicRig />
        </Suspense>
      )}
      <TelemetryTracker />
    </>
  );
}
