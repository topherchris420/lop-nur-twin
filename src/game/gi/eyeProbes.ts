import * as THREE from "three";
import type { GlobalIllumination, ProbeGrid } from "./probeVolume";

/**
 * The world's probe grids, lent to the first-person weapon.
 *
 * The weapon is drawn in a scene of its own whose origin is the player's eye
 * and whose axes are the world's (`player/viewmodelStage.ts`). Moving the
 * grids' bounds by the eye's position is therefore all it takes for the rifle
 * to receive the light the world has where the player stands: warm off the
 * sand below, cool from the sky above, and little of either under a roof.
 */

let active: GlobalIllumination | null = null;

export function setActiveIllumination(system: GlobalIllumination | null): void {
  active = system;
}

/** Whether surfaces are lit by the probes this session. */
export function illuminationActive(): boolean {
  return active !== null;
}

class LentGrid extends THREE.Light {
  readonly isLightProbeGrid = true;
  readonly boundingBox = new THREE.Box3();
  readonly resolution: THREE.Vector3;
  readonly priority: number;
  texture: THREE.Data3DTexture;
  private readonly source: ProbeGrid;

  constructor(source: ProbeGrid) {
    super(0xffffff, 1);
    this.name = `${source.name}-eye`;
    this.source = source;
    this.resolution = source.resolution;
    this.priority = source.priority;
    this.texture = source.texture;
  }

  follow(eye: THREE.Vector3): void {
    this.texture = this.source.texture;
    this.boundingBox.copy(this.source.boundingBox);
    this.boundingBox.min.sub(eye);
    this.boundingBox.max.sub(eye);
  }
}

export class EyeProbes {
  private system: GlobalIllumination | null = null;
  private grids: LentGrid[] = [];
  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /**
   * Called right before the scene is drawn, warmup included: how many grids a
   * scene has is part of every program drawn in it.
   */
  sync(eye: THREE.Vector3): void {
    if (this.system !== active) {
      this.scene.remove(...this.grids);
      this.system = active;
      this.grids = active ? [new LentGrid(active.far), new LentGrid(active.near)] : [];
      if (this.grids.length > 0) this.scene.add(...this.grids);
    }
    for (const grid of this.grids) grid.follow(eye);
  }
}
