/**
 * The camera's answer to an explosion.
 *
 * Trauma, not animation: a blast adds to one number, the number drains, and
 * the shake is its square, so two blasts together are worse than either and a
 * distant one is only a tremor. The motion is a few fixed sines at frequencies
 * that never line up, which is the same on every machine and never jumps.
 *
 * It turns the view and leaves the feet and the look angles alone, so the aim
 * comes back to where it was. A
 * reader who asked for reduced motion gets none of it, and neither does a
 * match an AI player is measured in: `offset` is all zeros unless something
 * calls `add`.
 */

/** Beyond this many metres per unit of blast size nothing is felt. */
export const SHAKE_REACH_M = 60;
/** Trauma lost per second. */
const RECOVERY = 1.25;
/** Radians at full trauma. */
const MAX_PITCH = 0.03;
const MAX_YAW = 0.022;
const MAX_ROLL = 0.035;

export class CameraShake {
  readonly offset = { pitch: 0, yaw: 0, roll: 0 };
  private trauma = 0;
  private clock = 0;

  /** A blast of `size` (1 is a rocket) went off `distanceM` away. */
  add(distanceM: number, size: number): void {
    const near = 1 - distanceM / (SHAKE_REACH_M * size);
    if (!(near > 0)) return;
    this.trauma = Math.min(
      1,
      this.trauma + near * near * Math.min(1.2, 0.55 + size * 0.3),
    );
  }

  update(dt: number, still = false): void {
    if (still) this.trauma = 0;
    this.clock += dt;
    this.trauma = Math.max(0, this.trauma - RECOVERY * dt);
    const k = this.trauma * this.trauma;
    const t = this.clock;
    this.offset.pitch = k * MAX_PITCH * wave(t, 17.3, 31.1, 0.4);
    this.offset.yaw = k * MAX_YAW * wave(t, 14.9, 27.7, 2.1);
    this.offset.roll = k * MAX_ROLL * wave(t, 11.7, 23.3, 4.6);
  }

  reset(): void {
    this.trauma = 0;
    this.update(0);
  }
}

/** Two sines summed to at most 1. */
function wave(t: number, a: number, b: number, phase: number): number {
  return 0.65 * Math.sin(t * a + phase) + 0.35 * Math.sin(t * b + phase * 1.7);
}

/** The player's. Blasts write to it, the rig reads it once a frame. */
export const cameraShake = new CameraShake();
