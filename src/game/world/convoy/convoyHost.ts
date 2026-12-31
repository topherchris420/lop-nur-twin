import * as THREE from "three";
import { applyBlast, BLASTS } from "../../core/blast";
import { destructibles, type Destructible, type Strike } from "../../core/destructible";
import { game, queueSound } from "../../core/gameState";
import type { FxManager } from "../../fx/combatFx";
import type { FireSource } from "../../fx/explosions";
import type { CollisionWorld } from "../../physics/collisionWorld";
import { ConvoySim, type Bystander, type Truck } from "./convoySim";
import { placeParts, truckParts } from "./truckBody";
import type { TruckView } from "./truckView";

/**
 * The convoy in one match: the simulation, the trucks' solid bodies, and what
 * the world does about them (dust, smoke, fire, noise, blast).
 *
 * Built when a match is built and thrown away with it, so a rematch starts
 * with three whole trucks at the far end of the road.
 */

/** How the kill feed names being next to one. */
const BLAST_NAME = "truck-explosion";

const _wheel = new THREE.Vector3();

/** One truck as something solid that can be shot. */
class TruckBody implements Destructible {
  readonly position = new THREE.Vector3();
  readonly radius = 2;
  readonly parts = truckParts();

  constructor(
    private readonly sim: ConvoySim,
    readonly truck: Truck,
  ) {}

  strike(hit: Strike): void {
    this.sim.strike(this.truck, hit);
  }

  follow(groundY: number): void {
    this.position.set(this.truck.x, groundY + 0.9, this.truck.z);
    placeParts(this.parts, this.truck, groundY);
  }
}

export class ConvoyHost {
  readonly sim: ConvoySim;
  private readonly bodies: TruckBody[];
  private readonly people: Bystander[] = [];
  private readonly fires = new Map<number, FireSource[]>();
  private readonly nextEngine: number[];
  private readonly nextCrackle: number[];
  private readonly dustDebt: number[];
  /** Which rear wheel the next puff comes off. */
  private dustSide = 0.8;

  constructor(
    seed: number,
    private readonly world: CollisionWorld,
    private readonly views: readonly TruckView[],
  ) {
    this.sim = new ConvoySim(seed);
    this.bodies = this.sim.trucks.map((truck) => new TruckBody(this.sim, truck));
    this.nextEngine = this.bodies.map((_, i) => i * 0.11);
    this.nextCrackle = this.bodies.map(() => 0);
    this.dustDebt = this.bodies.map(() => 0);
    for (const body of this.bodies) {
      for (const { collider } of body.parts) {
        world.addDynamic(collider);
        destructibles.register(collider.id, body);
      }
    }
    this.place(0);
  }

  dispose(fx: FxManager | null): void {
    for (const body of this.bodies) {
      for (const { collider } of body.parts) {
        this.world.removeDynamic(collider);
        destructibles.unregister(collider.id);
      }
    }
    fx?.clearFires();
  }

  update(dt: number, time: number, fx: FxManager | null): void {
    this.people.length = 0;
    for (const actor of game.actors) {
      if (actor.alive) this.people.push(actor.position);
    }
    this.sim.update(dt, this.people);
    this.place(dt);
    for (const event of this.sim.events) {
      if (event.kind === "explode") this.explode(event.truck, time, fx);
    }
    for (const truck of this.sim.trucks) {
      this.dust(truck, dt, fx);
      this.burn(truck, fx);
      this.sound(truck, time);
    }
  }

  private place(dt: number): void {
    for (const [i, body] of this.bodies.entries()) {
      const view = this.views[i]!;
      view.update(body.truck, dt, this.world);
      body.follow(view.group.position.y);
    }
  }

  private explode(truck: Truck, time: number, fx: FxManager | null): void {
    const body = this.bodies[truck.index]!;
    const view = this.views[truck.index]!;
    const point = view.tank.clone();
    // It goes off from inside: its own steel must not shade the blast.
    for (const { collider } of body.parts) this.world.removeDynamic(collider);
    applyBlast(this.world, {
      point,
      spec: BLASTS.vehicle,
      attackerId: truck.attackerId,
      weaponId: BLAST_NAME,
      time,
      source: body,
    });
    for (const { collider } of body.parts) this.world.addDynamic(collider);
    // The roof comes down with it.
    const roof = body.parts[1]!;
    roof.collider.halfExtents.y = 0.2;
    roof.at.y = 1.3;

    view.explode();
    queueSound({ id: "explosion", position: point, gain: 1.5, pitch: 0.82 });
    if (!fx) return;
    this.douse(truck.index, fx);
    fx.detonate(point, {
      size: 2,
      fuel: 1,
      surface: this.world.groundSurfaceAt(truck.x, truck.z),
    });
    const fires = [
      fx.addFire({ position: point, size: 1.5, duration: 110 }),
      fx.addFire({ position: view.engine, size: 0.8, smoke: 0.3, duration: 70 }),
    ];
    const spill = point.clone();
    spill.x += Math.cos(truck.yaw) * 2.6;
    spill.z -= Math.sin(truck.yaw) * 2.6;
    spill.y = this.world.groundAt(spill.x, spill.z);
    fires.push(fx.addFire({ position: spill, size: 0.55, smoke: 0.25, duration: 26 }));
    this.fires.set(truck.index, fires);
  }

  private burn(truck: Truck, fx: FxManager | null): void {
    if (!fx || truck.state === "wreck") return;
    const view = this.views[truck.index]!;
    let fire = this.fires.get(truck.index)?.[0];
    if (truck.smoke > 0 && !fire) {
      fire = fx.addFire({
        position: view.engine,
        size: 0.7,
        flames: 0,
        duration: 600,
      });
      this.fires.set(truck.index, [fire]);
    }
    if (!fire) return;
    fire.position.copy(view.engine);
    // Steam first, then oil, then flame.
    fire.smoke = 0.35 + truck.smoke * 1.1;
    fire.soot = truck.smoke * truck.smoke * 0.85;
    if (truck.state === "burning") {
      fire.flames = 1;
      fire.soot = 1;
      fire.size = 1.05;
    }
  }

  private douse(index: number, fx: FxManager): void {
    for (const fire of this.fires.get(index) ?? []) fx.removeFire(fire);
    this.fires.delete(index);
  }

  private dust(truck: Truck, dt: number, fx: FxManager | null): void {
    if (!fx || truck.speed < 1.5) return;
    const surface = this.world.groundSurfaceAt(truck.x, truck.z);
    this.dustDebt[truck.index]! += truck.speed * dt * 2.6;
    const fxx = -Math.sin(truck.yaw);
    const fzz = -Math.cos(truck.yaw);
    while (this.dustDebt[truck.index]! >= 1) {
      this.dustDebt[truck.index]! -= 1;
      this.dustSide = -this.dustSide;
      const side = this.dustSide;
      _wheel.set(truck.x - fxx * 1.9 - fzz * side, 0, truck.z - fzz * 1.9 + fxx * side);
      _wheel.y = this.world.groundAt(_wheel.x, _wheel.z);
      fx.wheelDust(
        _wheel,
        fxx * truck.speed * 0.3,
        fzz * truck.speed * 0.3,
        surface,
        Math.min(1, truck.speed / 11),
      );
    }
  }

  private sound(truck: Truck, time: number): void {
    if (truck.state === "driving" && time >= this.nextEngine[truck.index]!) {
      this.nextEngine[truck.index] = time + 0.32;
      queueSound({
        id: "engine",
        // Over the roof: from under the bonnet its own bodywork would muffle it.
        position: this.bodies[truck.index]!.position.clone().setY(
          this.bodies[truck.index]!.position.y + 1.3,
        ),
        pitch: 0.75 + (truck.speed / 14) * 0.6 + truck.index * 0.05,
        gain: 0.55 + Math.max(0, truck.accel) * 0.08,
      });
    }
    const alight = this.fires.get(truck.index)?.[0];
    if (alight && alight.flames > 0 && alight.remaining > 4) {
      if (time < this.nextCrackle[truck.index]!) return;
      this.nextCrackle[truck.index] = time + 0.9;
      queueSound({ id: "burning", position: alight.position.clone(), gain: 0.7 });
    }
  }
}
