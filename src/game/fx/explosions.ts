import * as THREE from "three";
import { mulberry32 } from "@/lib/noise";
import { SURFACE_PROFILES, type SurfaceType } from "../core/types";
import { game } from "../core/gameState";
import {
  SPRITE,
  makeSpawnParams,
  resetSpawnParams,
  type ParticleSystem,
  type SpawnParams,
} from "./particles";

/**
 * Big fire: detonations, burning wrecks, and the light they throw.
 *
 * A fuel explosion is three things in the order the eye gets them. A flash and
 * a ball of fire that is brightest at its first frame; the ball rolling upward
 * while its skin cools to soot and the fire shows only in the folds; and a
 * black column that outlives both by a minute, leaning with the wind. The
 * particle shader's `burn` carries one puff through all three, so nothing has
 * to be cross-faded between a fire sprite and a smoke sprite.
 *
 * Everything here only looks. What a blast does to people is `core/blast.ts`.
 */

export interface DetonationSpec {
  /** 1 is a rocket's warhead; a truck with a full tank is about 2. */
  size: number;
  /** 0 high explosive in dirt, 1 burning fuel: more fire, more black smoke. */
  fuel: number;
  /** What it went off on, for the colour of the dirt it throws. */
  surface?: SurfaceType;
}

/** Something that keeps burning. Hold on to it to move it, feed it or put it out. */
export interface FireSource {
  readonly position: THREE.Vector3;
  /** Metres across the base of the fire. */
  size: number;
  /** 0..1, flames. 0 only smokes. */
  flames: number;
  /** 0..1, smoke. */
  smoke: number;
  /** 0 pale steam and oil smoke, 1 the black of burning tyres. */
  soot: number;
  /** Seconds left. The last quarter dies down. */
  remaining: number;
  /** How long it was given, for dying down. */
  duration: number;
  flameDebt: number;
  smokeDebt: number;
}

export interface FireSpec {
  position: THREE.Vector3;
  size?: number;
  flames?: number;
  smoke?: number;
  soot?: number;
  duration?: number;
}

/** The strongest light any fire is throwing at the camera this frame. */
export interface FireLight {
  readonly position: THREE.Vector3;
  /** Candela; 0 when nothing burns. */
  intensity: number;
  /** Metres. */
  reach: number;
}

interface Flash {
  position: THREE.Vector3;
  size: number;
  age: number;
  life: number;
}

/** Past this a fire is a column on the horizon: its flames are not worth drawing. */
const FLAME_RANGE_M = 260;
const MAX_FIRES = 10;

const _a = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _dirt = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export class ExplosionFx {
  /** Particle count multiplier, from the quality tier. */
  scale = 1;
  readonly light: FireLight = { position: new THREE.Vector3(), intensity: 0, reach: 0 };
  private readonly fires: FireSource[] = [];
  private readonly flashes: Flash[] = [];
  private readonly record = makeSpawnParams();
  private readonly rand = mulberry32(0xf14e);
  private flicker = 0;

  constructor(private readonly particles: ParticleSystem) {}

  private p(): SpawnParams {
    return resetSpawnParams(this.record);
  }

  private count(n: number): number {
    return Math.max(1, Math.round(n * this.scale));
  }

  /** A blast at a point: flash, fireball, dirt, burning pieces and the smoke after. */
  detonate(point: THREE.Vector3, spec: DetonationSpec): void {
    const { size, fuel } = spec;
    _dirt.setHex(SURFACE_PROFILES[spec.surface ?? "sand"].debrisColor);
    this.flashes.push({
      position: point.clone().addScaledVector(UP, 0.8 * size),
      size,
      age: 0,
      life: 0.5 + 0.55 * fuel,
    });
    this.flash(point, size);
    this.fireball(point, size, fuel);
    this.dirt(point, size);
    this.pieces(point, size, fuel);
    this.embers(point, size, fuel);
    this.smokeAfter(point, size, fuel);
  }

  private flash(point: THREE.Vector3, size: number): void {
    const p = this.p();
    p.position.copy(point).addScaledVector(UP, 0.7 * size);
    p.lifetime = 0.09;
    p.size0 = 7 * size;
    p.size1 = 11 * size;
    p.color0.setRGB(16, 10.5, 5.2);
    p.color1.setRGB(5, 1.8, 0.4);
    p.drag = 0;
    p.sprite = SPRITE.glow;
    p.additive = 1;
    this.particles.spawn(p);
  }

  private fireball(point: THREE.Vector3, size: number, fuel: number): void {
    const { rand } = this;
    // The ball itself: thrown outward, stopped short by the air.
    const ball = this.count(15 + 13 * fuel);
    for (let i = 0; i < ball; i += 1) {
      const p = this.p();
      this.outward(0.1);
      p.position.copy(point).addScaledVector(_dir, rand() * 0.5 * size);
      p.position.y += 0.25 * size;
      p.velocity.copy(_dir).multiplyScalar((5 + rand() * 7) * size);
      p.drag = 3.4;
      p.gravity = -(3 + 7 * fuel);
      p.lifetime = 1.1 + rand() * 0.8 + fuel * (0.9 + rand());
      p.burn = (0.36 + rand() * 0.34) * (1 + fuel * 1.05);
      p.size0 = 0.8 * size;
      p.size1 = (2.7 + rand() * 1.7) * size;
      this.sooty(p, 0.95);
      p.wind = 0.5;
      p.turbulence = 0.22;
      p.heat = 1 + fuel * 0.35;
      this.particles.spawn(p);
    }
    if (fuel < 0.4) return;
    // Burning fuel climbs through it and turns over at the top.
    const roll = this.count(13 * fuel);
    for (let i = 0; i < roll; i += 1) {
      const p = this.p();
      const angle = rand() * Math.PI * 2;
      const out = rand() * 1.1 * size;
      p.position
        .copy(point)
        .add(_a.set(Math.cos(angle) * out, 0.5 * size, Math.sin(angle) * out));
      p.velocity.set(
        Math.cos(angle) * 1.8 * size,
        (6 + rand() * 6) * Math.sqrt(size),
        Math.sin(angle) * 1.8 * size,
      );
      p.drag = 1.1;
      p.gravity = -3.4;
      p.lifetime = 3.6 + rand() * 2.4;
      p.burn = 1 + rand() * 0.9;
      p.size0 = 1.1 * size;
      p.size1 = (4 + rand() * 1.8) * size;
      this.sooty(p, 0.95);
      p.wind = 0.5;
      p.turbulence = 0.25;
      p.heat = 1.15;
      p.delay = rand() * 0.16;
      this.particles.spawn(p);
    }
  }

  /** The skirt of dust that runs out along the ground, and the dirt thrown up. */
  private dirt(point: THREE.Vector3, size: number): void {
    const { rand } = this;
    const skirt = this.count(20);
    for (let i = 0; i < skirt; i += 1) {
      const p = this.p();
      const angle = ((i + rand()) / skirt) * Math.PI * 2;
      const speed = (9 + rand() * 9) * size;
      p.position.copy(point);
      p.position.y += 0.2;
      p.velocity.set(
        Math.cos(angle) * speed,
        0.6 + rand() * 1.4,
        Math.sin(angle) * speed,
      );
      p.drag = 2.3;
      p.gravity = -0.3;
      p.lifetime = 2.4 + rand() * 2.4;
      p.size0 = 0.8 * size;
      p.size1 = (3.4 + rand() * 2.2) * size;
      p.color0.copy(_dirt);
      p.color1.copy(_dirt).multiplyScalar(1.05);
      p.alpha0 = 0.5;
      p.rotation = rand() * 6.28;
      p.rotationRate = (rand() - 0.5) * 0.6;
      p.sprite = SPRITE.soot;
      p.lit = 1;
      p.wind = 0.45;
      p.turbulence = 0.12;
      p.softPlane.set(0, 1, 0, point.y);
      p.softRange = 1.1;
      this.particles.spawn(p);
    }
    const jets = this.count(9);
    for (let i = 0; i < jets; i += 1) {
      const p = this.p();
      this.outward(0.75);
      p.position.copy(point);
      p.velocity.copy(_dir).multiplyScalar((8 + rand() * 9) * Math.sqrt(size));
      p.drag = 1.7;
      p.gravity = 9.81;
      p.lifetime = 1 + rand() * 0.9;
      p.size0 = 0.5 * size;
      p.size1 = (1.9 + rand()) * size;
      p.color0.copy(_dirt).multiplyScalar(0.5);
      p.color1.copy(_dirt).multiplyScalar(0.72);
      p.alpha0 = 0.85;
      p.sprite = SPRITE.plume;
      p.stretch = 0.9;
      p.lit = 1;
      p.wind = 0.3;
      this.particles.spawn(p);
    }
  }

  /** Solid pieces, a few of them alight and dragging smoke behind them. */
  private pieces(point: THREE.Vector3, size: number, fuel: number): void {
    const { rand } = this;
    const chips = this.count(24);
    for (let i = 0; i < chips; i += 1) {
      const p = this.p();
      this.outward(0.35);
      p.position.copy(point);
      p.velocity.copy(_dir).multiplyScalar((7 + rand() * 13) * Math.sqrt(size));
      p.lifetime = 1.2 + rand() * 1.4;
      p.size0 = 0.04 + rand() * 0.11;
      p.size1 = p.size0;
      p.color0.setRGB(0.09, 0.075, 0.06);
      p.color1.setRGB(0.09, 0.075, 0.06);
      p.alpha1 = 0.8;
      p.gravity = 9.81;
      p.drag = 0.25;
      p.rotation = rand() * 6.28;
      p.rotationRate = (rand() - 0.5) * 16;
      p.sprite = SPRITE.debris;
      p.lit = 1;
      this.particles.spawn(p);
    }
    const burning = this.count(3 + 4 * fuel);
    for (let i = 0; i < burning; i += 1) {
      this.outward(0.5);
      const speed = (8 + rand() * 8) * Math.sqrt(size);
      const vx = _dir.x * speed;
      const vy = _dir.y * speed + 2;
      const vz = _dir.z * speed;
      const flight = Math.min(2.4, (2 * vy) / 9.81);
      const step = 0.03 / Math.max(0.35, this.scale);
      for (let t = 0; t < flight; t += step) {
        const p = this.p();
        p.position.set(
          point.x + vx * t,
          point.y + 0.4 + vy * t - 4.905 * t * t,
          point.z + vz * t,
        );
        p.velocity.set(vx * 0.08, 0.5, vz * 0.08);
        p.delay = t;
        p.lifetime = 1 + rand() * 1.5;
        p.burn = 0.14 + rand() * 0.14;
        p.size0 = 0.3 * size;
        p.size1 = (0.8 + rand() * 0.5) * size;
        this.sooty(p, 0.5 * (1 - (t / flight) * 0.55));
        p.drag = 1.2;
        p.gravity = -0.6;
        p.wind = 0.5;
        p.turbulence = 0.14;
        this.particles.spawn(p);
      }
    }
  }

  private embers(point: THREE.Vector3, size: number, fuel: number): void {
    const { rand } = this;
    const n = this.count(18 + 26 * fuel);
    for (let i = 0; i < n; i += 1) {
      const p = this.p();
      this.outward(0.3);
      p.position.copy(point).addScaledVector(_dir, 0.4 * size);
      p.velocity.copy(_dir).multiplyScalar((5 + rand() * 13) * Math.sqrt(size));
      p.lifetime = 0.7 + rand() * 1.7;
      p.size0 = 0.035 + rand() * 0.035;
      p.size1 = 0.018;
      p.color0.setRGB(11, 4.6, 0.9);
      p.color1.setRGB(2.4, 0.4, 0.04);
      p.alpha1 = 0.2;
      p.gravity = 3.2;
      p.drag = 1.1;
      p.wind = 0.8;
      p.turbulence = 0.5;
      p.sprite = SPRITE.spark;
      p.stretch = 0.6;
      p.additive = 1;
      this.particles.spawn(p);
    }
  }

  /** What hangs there when the fire is gone. */
  private smokeAfter(point: THREE.Vector3, size: number, fuel: number): void {
    const { rand } = this;
    const n = this.count(9 + 13 * fuel);
    for (let i = 0; i < n; i += 1) {
      const p = this.p();
      p.position
        .copy(point)
        .add(_a.set((rand() - 0.5) * size, 0.6 * size, (rand() - 0.5) * size));
      p.velocity.set((rand() - 0.5) * 2.2, 1 + rand() * 4.5, (rand() - 0.5) * 2.2);
      p.delay = 0.25 + (i / n) * (1.4 + 3.4 * fuel);
      p.lifetime = 7 + rand() * 5 + 6 * fuel;
      p.size0 = 1.3 * size;
      p.size1 = (4.4 + rand() * 3) * size;
      this.sooty(p, 0.55 + 0.35 * fuel);
      if (fuel < 0.4) {
        p.color0.lerp(_dirt, 0.4);
        p.color1.lerp(_dirt, 0.6);
      }
      p.drag = 0.6;
      p.gravity = -(0.35 + 0.65 * fuel) * (0.6 + rand() * 0.8);
      p.wind = 0.6;
      p.turbulence = 0.12;
      this.particles.spawn(p);
    }
  }

  /** Unit vector over the ground, `lift` (0..1) of the way toward straight up. */
  private outward(lift: number): void {
    const angle = this.rand() * Math.PI * 2;
    const y = lift + (1 - lift) * this.rand();
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    _dir.set(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
  }

  /** The look of oil smoke, whatever it is doing. */
  private sooty(p: SpawnParams, alpha: number): void {
    const { rand } = this;
    p.color0.setRGB(0.028, 0.025, 0.023);
    p.color1.setRGB(0.085, 0.075, 0.066);
    p.alpha0 = alpha;
    p.alpha1 = 0;
    p.rotation = rand() * 6.28;
    p.rotationRate = (rand() - 0.5) * 0.7;
    p.sprite = SPRITE.soot;
    p.lit = 1;
  }

  /* ---------------------------------------------------------------- */
  /* Things that keep burning                                          */
  /* ---------------------------------------------------------------- */

  addFire(spec: FireSpec): FireSource {
    const duration = spec.duration ?? 20;
    const fire: FireSource = {
      position: spec.position.clone(),
      size: spec.size ?? 1,
      flames: spec.flames ?? 1,
      smoke: spec.smoke ?? 1,
      soot: spec.soot ?? 1,
      remaining: duration,
      duration,
      flameDebt: 0,
      smokeDebt: 0,
    };
    if (this.fires.length >= MAX_FIRES) this.fires.shift();
    this.fires.push(fire);
    return fire;
  }

  removeFire(fire: FireSource): void {
    const at = this.fires.indexOf(fire);
    if (at >= 0) this.fires.splice(at, 1);
  }

  get fireCount(): number {
    return this.fires.length;
  }

  /** Put everything out, for a new match. Smoke already in the air stays. */
  clear(): void {
    this.fires.length = 0;
    this.flashes.length = 0;
    this.light.intensity = 0;
  }

  update(dt: number): void {
    this.flicker += dt;
    this.light.intensity = 0;
    let best = 0;
    const offer = (at: THREE.Vector3, intensity: number, reach: number): void => {
      const d = at.distanceTo(game.cameraPosition);
      const seen = intensity / (1 + (d * d) / 400);
      if (seen <= best) return;
      best = seen;
      this.light.position.copy(at);
      this.light.intensity = intensity;
      this.light.reach = reach;
    };

    for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
      const flash = this.flashes[i]!;
      const t = flash.age / flash.life;
      flash.age += dt;
      if (t >= 1) {
        this.flashes.splice(i, 1);
        continue;
      }
      const fade = (1 - t) * (1 - t);
      offer(flash.position, 1500 * flash.size * flash.size * fade, 34 * flash.size);
    }

    for (let i = this.fires.length - 1; i >= 0; i -= 1) {
      const fire = this.fires[i]!;
      fire.remaining -= dt;
      if (fire.remaining <= 0) {
        this.fires.splice(i, 1);
        continue;
      }
      const dying = Math.min(1, fire.remaining / (fire.duration * 0.25));
      this.feed(fire, dying, dt);
      if (fire.flames > 0) {
        const wave =
          0.78 +
          0.14 * Math.sin(this.flicker * 11.3 + i * 2.1) +
          0.08 * Math.sin(this.flicker * 23.7 + i);
        _a.copy(fire.position);
        _a.y += 0.9 * fire.size;
        offer(_a, 95 * fire.size * fire.flames * dying * wave, 17 * Math.sqrt(fire.size));
      }
    }
  }

  private feed(fire: FireSource, dying: number, dt: number): void {
    const { rand } = this;
    const far = fire.position.distanceTo(game.cameraPosition) > FLAME_RANGE_M;
    if (!far) fire.flameDebt += 30 * fire.flames * dying * this.scale * dt;
    while (fire.flameDebt >= 1) {
      fire.flameDebt -= 1;
      const p = this.p();
      p.position
        .copy(fire.position)
        .add(
          _a.set(
            (rand() - 0.5) * 1.3 * fire.size,
            rand() * 0.3,
            (rand() - 0.5) * 1.3 * fire.size,
          ),
        );
      p.velocity.set((rand() - 0.5) * 0.7, 1.5 + rand() * 1.8, (rand() - 0.5) * 0.7);
      p.drag = 0.8;
      p.gravity = -2.6;
      p.lifetime = (0.5 + rand() * 0.5) * Math.sqrt(fire.size);
      p.burn = p.lifetime * 0.95;
      p.size0 = (0.75 + rand() * 0.5) * fire.size;
      p.size1 = 0.3 * fire.size;
      this.sooty(p, 0.9);
      p.rotationRate = (rand() - 0.5) * 3;
      p.heat = 0.8;
      p.wind = 0.25;
      p.turbulence = 0.3;
      this.particles.spawn(p);
      if (rand() < 0.1) {
        const e = this.p();
        e.position.copy(fire.position);
        e.position.y += 0.6 * fire.size;
        e.velocity.set((rand() - 0.5) * 2, 2.5 + rand() * 3, (rand() - 0.5) * 2);
        e.lifetime = 0.9 + rand() * 1.4;
        e.size0 = 0.03;
        e.size1 = 0.012;
        e.color0.setRGB(9, 3.4, 0.6);
        e.color1.setRGB(2, 0.3, 0.03);
        e.gravity = -0.5;
        e.drag = 0.9;
        e.wind = 0.8;
        e.turbulence = 0.7;
        e.sprite = SPRITE.spark;
        e.stretch = 0.3;
        e.additive = 1;
        this.particles.spawn(e);
      }
    }

    fire.smokeDebt += 8 * fire.smoke * (0.35 + 0.65 * dying) * this.scale * dt;
    while (fire.smokeDebt >= 1) {
      fire.smokeDebt -= 1;
      const p = this.p();
      p.position
        .copy(fire.position)
        .add(
          _a.set(
            (rand() - 0.5) * 0.9 * fire.size,
            0.5 * fire.size * fire.flames,
            (rand() - 0.5) * 0.9 * fire.size,
          ),
        );
      p.velocity.set((rand() - 0.5) * 0.8, 2.2 + rand() * 1.4, (rand() - 0.5) * 0.8);
      p.drag = 0.4;
      p.gravity = -(0.35 + 0.55 * fire.soot);
      p.lifetime = (6 + rand() * 4) * (0.6 + 0.8 * fire.soot);
      p.size0 = (0.7 + rand() * 0.4) * fire.size;
      p.size1 = (4.2 + rand() * 2.6) * Math.sqrt(fire.size);
      this.sooty(p, 0.3 + 0.52 * fire.soot);
      // Paler for a radiator or an engine bay that has not caught yet.
      const pale = 1 - fire.soot;
      p.color0.lerp(_dirt.setRGB(0.42, 0.41, 0.39), pale);
      p.color1.lerp(_dirt.setRGB(0.5, 0.48, 0.45), pale);
      if (pale > 0.5) p.sprite = SPRITE.billow;
      p.burn = 0.22 * fire.flames;
      p.wind = 0.55;
      p.turbulence = 0.1;
      this.particles.spawn(p);
    }
  }
}
