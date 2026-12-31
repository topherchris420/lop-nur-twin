import * as THREE from "three";
import { mulberry32 } from "@/lib/noise";
import type { CollisionWorld } from "../../physics/collisionWorld";
import type { Truck } from "./convoySim";
import {
  TRUCK_LOOKS,
  WHEELS,
  WHEEL_RADIUS,
  buildPanel,
  buildTruck,
  buildWheel,
  buildWreck,
  createTruckGlass,
  createTruckPaint,
  type TruckPaint,
} from "./truckModel";

/**
 * One truck on screen: rolling wheels, a body on springs, and after the bang a
 * burnt shell that has been thrown and landed, with a wheel and two panels
 * tumbling away from it.
 */

interface Loose {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  /** Height of its middle when it lies flat. */
  rest: number;
  resting: boolean;
}

const GRAVITY = 9.81;
const _ahead = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _side = new THREE.Vector3();
const _basis = new THREE.Matrix4();

export class TruckView {
  readonly group = new THREE.Group();
  /** Where the engine is, world space, for smoke. */
  readonly engine = new THREE.Vector3();
  /** Where the tank is, world space. */
  readonly tank = new THREE.Vector3();
  private readonly shell = new THREE.Group();
  private readonly body: THREE.Mesh;
  private readonly wreck: THREE.Mesh;
  private readonly glass: THREE.Mesh;
  private readonly wheels: THREE.Mesh[] = [];
  private readonly loose: Loose[] = [];
  private readonly paint: TruckPaint;
  private readonly geometries: THREE.BufferGeometry[];
  private readonly rand: () => number;
  private spun = 0;
  private lean = 0;
  private sway = 0;
  private burnt = false;
  private hopSpeed = 0;
  private hop = 0;
  private readonly tilt = new THREE.Vector2();
  private readonly tiltRate = new THREE.Vector2();

  constructor(index: number, wheel: THREE.BufferGeometry) {
    const look = TRUCK_LOOKS[index % TRUCK_LOOKS.length]!;
    this.rand = mulberry32(look.seed * 977);
    this.paint = createTruckPaint(look.paint, look.seed);
    const { material } = this.paint;
    const built = buildTruck(look.cargo, look.seed);
    const wreck = buildWreck(look.seed);
    const panel = buildPanel(look.seed);
    this.geometries = [built.body, built.glass, wreck, panel];

    this.body = new THREE.Mesh(built.body, material);
    this.glass = new THREE.Mesh(built.glass, createTruckGlass());
    this.wreck = new THREE.Mesh(wreck, material);
    this.wreck.visible = false;
    this.shell.add(this.body, this.glass, this.wreck);
    this.group.add(this.shell);
    for (const [x, y, z] of WHEELS) {
      const mesh = new THREE.Mesh(wheel, material);
      mesh.position.set(x, y, z);
      mesh.rotation.order = "YXZ";
      this.wheels.push(mesh);
      this.shell.add(mesh);
    }
    // Panels exist from the start, out of sight, so nothing is built and no
    // program is linked in the frame it blows up.
    for (let i = 0; i < 2; i += 1) this.addLoose(new THREE.Mesh(panel, material), 0.1);
    this.group.name = `convoy-truck-${index}`;
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o !== this.glass;
      o.receiveShadow = true;
      o.userData["noCollide"] = true;
      o.userData["noGi"] = true;
    });
  }

  /** Pieces that fly live beside the truck, in world space. */
  readonly debris = new THREE.Group();

  private addLoose(mesh: THREE.Mesh, rest: number): Loose {
    mesh.visible = false;
    this.debris.add(mesh);
    const piece: Loose = {
      mesh,
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      rest,
      resting: true,
    };
    this.loose.push(piece);
    return piece;
  }

  /** Follow the simulation. */
  update(truck: Truck, dt: number, world: CollisionWorld): void {
    const { x, z, yaw } = truck;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    // Sit on the ground under the axles, not on the point beneath the middle.
    const front = world.groundAt(x + fx * 1.6, z + fz * 1.6);
    const rear = world.groundAt(x - fx * 1.6, z - fz * 1.6);
    const left = world.groundAt(x + fz * 0.8, z - fx * 0.8);
    const right = world.groundAt(x - fz * 0.8, z + fx * 0.8);
    _ahead.set(fx * 3.2, front - rear, fz * 3.2).normalize();
    _side.set(-fz * 1.6, right - left, fx * 1.6).normalize();
    _normal.crossVectors(_side, _ahead).normalize();
    _side.crossVectors(_ahead, _normal);
    _basis.makeBasis(_side, _normal, _ahead.negate());
    this.group.quaternion.setFromRotationMatrix(_basis);
    this.group.position.set(x, (front + rear) / 2, z);

    // The body leans on its springs: back under power, nose down on the brakes.
    this.spun += truck.speed * dt;
    const rough = Math.min(1, truck.speed / 12);
    this.lean += (truck.accel * 0.011 - this.lean) * Math.min(1, dt * 7);
    this.sway += (truck.steer * truck.speed * 0.012 - this.sway) * Math.min(1, dt * 5);
    const bump = (a: number, b: number): number =>
      Math.sin(this.spun * a + b) * 0.6 + Math.sin(this.spun * a * 2.3 + b * 2) * 0.4;
    for (const mesh of [this.body, this.glass]) {
      mesh.rotation.x = this.lean + bump(0.9, 1) * 0.009 * rough;
      mesh.rotation.z = this.sway + bump(0.7, 4) * 0.012 * rough;
      mesh.position.y = bump(1.3, 2) * 0.018 * rough;
    }
    for (const [i, mesh] of this.wheels.entries()) {
      const mirrored = i % 2 === 0;
      const roll = this.spun / WHEEL_RADIUS;
      const steer = i < 2 ? truck.steer : 0;
      mesh.rotation.y = steer + (mirrored ? Math.PI : 0);
      mesh.rotation.x = mirrored ? roll : -roll;
    }

    if (this.burnt) this.settle(dt);
    this.group.updateMatrixWorld(true);
    this.engine.set(0, 1.05, -1.7).applyMatrix4(this.group.matrixWorld);
    this.tank.set(0, 0.9, 1.1).applyMatrix4(this.group.matrixWorld);
    this.flyLoose(dt, world);
  }

  /** The bang: swap to the shell, throw it up, let pieces go. */
  explode(): void {
    if (this.burnt) return;
    const { rand } = this;
    this.burnt = true;
    this.body.visible = false;
    this.glass.visible = false;
    this.wreck.visible = true;
    this.paint.char.value = 1;
    this.paint.ember.value = 1;
    this.hopSpeed = 4.6 + rand() * 1.2;
    this.tiltRate.set((rand() - 0.35) * 1.5, (rand() < 0.5 ? -1 : 1) * (0.9 + rand()));

    const thrown = this.wheels[Math.floor(rand() * 4)]!;
    thrown.visible = false;
    const wheel = this.addLoose(new THREE.Mesh(thrown.geometry, thrown.material), 0.14);
    wheel.mesh.castShadow = true;
    wheel.mesh.userData["noCollide"] = true;
    for (const [i, piece] of this.loose.entries()) {
      const angle = rand() * Math.PI * 2;
      const out = 3 + rand() * 5;
      piece.mesh.visible = true;
      piece.mesh.position.copy(i === 0 ? this.engine : this.tank);
      piece.mesh.position.y += 0.5;
      piece.velocity.set(Math.cos(angle) * out, 8 + rand() * 5, Math.sin(angle) * out);
      piece.spin.set((rand() - 0.5) * 14, (rand() - 0.5) * 6, (rand() - 0.5) * 14);
      piece.resting = false;
    }
  }

  private settle(dt: number): void {
    this.paint.ember.value *= Math.exp(-dt * 0.055);
    if (this.hop > 0 || this.hopSpeed !== 0) {
      this.hopSpeed -= GRAVITY * dt;
      this.hop += this.hopSpeed * dt;
      this.tilt.addScaledVector(this.tiltRate, dt);
      if (this.hop <= 0) {
        this.hop = 0;
        // One dull bounce, then it stays, down on its rims and askew.
        this.hopSpeed = this.hopSpeed < -2.5 ? -this.hopSpeed * 0.22 : 0;
        this.tiltRate.multiplyScalar(-0.3);
        this.tilt.clampLength(0, 0.12);
      }
    }
    this.shell.position.y = this.hop - 0.14;
    this.shell.rotation.set(this.tilt.x, 0, this.tilt.y);
  }

  private flyLoose(dt: number, world: CollisionWorld): void {
    for (const piece of this.loose) {
      if (piece.resting) continue;
      const { position, rotation } = piece.mesh;
      piece.velocity.y -= GRAVITY * dt;
      position.addScaledVector(piece.velocity, dt);
      rotation.x += piece.spin.x * dt;
      rotation.y += piece.spin.y * dt;
      rotation.z += piece.spin.z * dt;
      const floor = world.groundAt(position.x, position.z) + piece.rest;
      if (position.y > floor || piece.velocity.y > 0) continue;
      position.y = floor;
      piece.velocity.set(
        piece.velocity.x * 0.55,
        -piece.velocity.y * 0.32,
        piece.velocity.z * 0.55,
      );
      piece.spin.multiplyScalar(0.5);
      if (piece.velocity.y > 0.8) continue;
      // Lie flat rather than balance on an edge.
      piece.resting = true;
      rotation.set(0, rotation.y, piece.rest > 0.12 ? Math.PI / 2 : 0.06);
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.paint.material.dispose();
    (this.glass.material as THREE.Material).dispose();
  }
}

/** Three trucks share one wheel. */
export function buildTruckViews(count: number): {
  views: TruckView[];
  dispose: () => void;
} {
  const wheel = buildWheel();
  const views = Array.from({ length: count }, (_, i) => new TruckView(i, wheel));
  return {
    views,
    dispose: () => {
      for (const view of views) view.dispose();
      wheel.dispose();
    },
  };
}
