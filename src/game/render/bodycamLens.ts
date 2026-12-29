/**
 * The body camera's lens: one mapping, used by the shader that bends the
 * picture and by everything that has to agree with it.
 *
 * A wide plastic lens squeezes the edges of what it sees. For a point of the
 * finished picture, `lensSourceScale` says how far from the centre of the
 * undistorted render to look. The corner maps to the corner, so the frame is
 * always full and there is never a black border.
 *
 * Three things follow, and `bodycamLens.test.ts` holds them:
 *
 *  - **The centre does not move**, so the crosshair and a round still agree.
 *  - **The field of view is the one the player set.** Fitting the corners
 *    would crop the sides, so the world is drawn wider by `lensWiden`, by
 *    exactly the amount that puts the set field back on the left and right
 *    edges.
 *  - **The middle is magnified** by `lensCentreScale`, which is how much
 *    larger an angle near the crosshair is on screen than a flat lens would
 *    make it.
 *
 * It is a picture and nothing else. The simulation, the brains' perception and
 * the bots never see it: `game.cameraFov` stays the flat lens's.
 *
 * This lives apart from the effects so the player rig and the HUD can read it
 * without importing the lazily loaded post-processing chunk.
 */

/** Barrel distortion of the mounted lens; 0 is a flat lens. */
export const BODYCAM_DISTORTION = 0.42;

/** Set by the post stack while its body-camera lens is drawing; read each frame. */
export const bodycamLens = { distortion: 0 };

/**
 * The scale from a point of the picture to its source, by `rho2`: the squared
 * distance from the centre, where the corner is 1. The shader repeats this line.
 */
export function lensSourceScale(rho2: number, distortion: number): number {
  return (1 + distortion * rho2) / (1 + distortion);
}

/** `rho2` where the picture's left and right edges cross the horizon. */
function sideRho2(aspect: number): number {
  return (aspect * aspect) / (aspect * aspect + 1);
}

/** How much wider, in tangent, to draw the world so the sides show the set field. */
export function lensWiden(aspect: number, distortion: number): number {
  return 1 / lensSourceScale(sideRho2(aspect), distortion);
}

/** Magnification at the crosshair against a flat lens with the same field. */
export function lensCentreScale(aspect: number, distortion: number): number {
  return 1 / (lensSourceScale(0, distortion) * lensWiden(aspect, distortion));
}

/** A camera's field of view in degrees, on either axis, drawn wider for the lens. */
export function widenFovForLens(
  fovDeg: number,
  aspect: number,
  distortion: number,
): number {
  if (distortion <= 0) return fovDeg;
  const half = Math.tan((fovDeg * Math.PI) / 360);
  return (Math.atan(half * lensWiden(aspect, distortion)) * 360) / Math.PI;
}

/**
 * How far a rolling shutter shears the picture, as a fraction of its width from
 * the top row to the bottom one. A phone-class sensor reads its rows one after
 * another, so a fast turn leans every upright. The middle row, where the
 * crosshair is, is the reference and does not move.
 */
export function rollingShutterSkew(yawRate: number, horizontalFovDeg: number): number {
  const readoutSeconds = 1 / 90;
  const acrossPerRadian = 1 / (2 * Math.tan((horizontalFovDeg * Math.PI) / 360));
  const skew = yawRate * readoutSeconds * acrossPerRadian;
  return Math.max(-0.03, Math.min(0.03, skew));
}

/**
 * The mount's sway: a camera clipped to a chest rolls as the body turns and
 * walks, a little late. Roll only, about the line of sight, so what is under
 * the crosshair stays under it.
 */
export class BodycamSway {
  private lean = 0;
  roll = 0;

  /** `bobPhase` is the stride the view already bobs on; `ads` is 0..1. */
  update(
    dt: number,
    yawRate: number,
    speed: number,
    bobPhase: number,
    ads: number,
  ): number {
    const target = Math.max(-0.045, Math.min(0.045, yawRate * 0.011));
    this.lean += (target - this.lean) * (1 - Math.exp(-dt * 5.5));
    const stride = Math.min(1, speed / 5.5) * 0.011 * Math.sin(bobPhase + 0.6);
    this.roll = (this.lean + stride) * (1 - 0.7 * ads);
    return this.roll;
  }

  reset(): void {
    this.lean = 0;
    this.roll = 0;
  }
}
