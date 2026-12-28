import * as THREE from "three";
import { mulberry32 } from "@/lib/noise";
import type { Actor } from "../core/gameState";
import { MASK_MOVEMENT, type SurfaceType } from "../core/types";
import type { Collider } from "../physics/collisionWorld";
import { B } from "./rig";

/**
 * What a soldier's body does once nobody is holding it up.
 *
 * Sixteen rigid capsules, one per limb segment, joined at the rig's own joints
 * and dropped into the collision world, plus the rifle as a seventeenth body
 * tied to nothing. The pose at the moment of death is where they start and the
 * last two live poses say how fast each was moving, so a man shot at a sprint
 * goes down at a sprint, with his legs mid-stride.
 *
 * The body plan follows the human ragdoll of Jolt Physics
 * (https://github.com/jrouwe/JoltPhysics, MIT; see NOTICE), and so do the
 * rules that keep it stable:
 *
 *  - **Swing-twist joints.** A joint's rotation is split into a twist about the
 *    bone and a swing of it, and each is held to an anatomical range. The swing
 *    limit is Jolt's "pyramid", which may be asymmetric: a hip flexes a long
 *    way and barely extends, and a knee bends one way only.
 *  - **Joints nearest the root are solved last**, so an error ends up in a
 *    wrist and never in the spine.
 *  - **Neighbours do not collide with each other**, and parts that already
 *    overlap when the body goes limp may stay as close as they are, but not
 *    closer. Otherwise the first step fires them apart.
 *  - **Connected masses stay within reach of one another**, and thin limbs get
 *    more inertia than they have.
 *  - **It goes to sleep.** Half a second without movement and it costs nothing.
 *
 * The solver is not Jolt's. It is extended position-based dynamics (Müller et
 * al. 2020, "Detailed Rigid Body Simulation with Extended Position Based
 * Dynamics") with many short substeps, because that needs no warm starting, no
 * contact cache and no tuning per joint, and is stable at the 50 ms frames
 * this game clamps to.
 *
 * It reads the simulation and never writes to it: where the actor is, when it
 * respawns and whether a round hits it are all decided elsewhere.
 */

/* ------------------------------------------------------------------ */
/* The body                                                            */
/* ------------------------------------------------------------------ */

type Vec3 = readonly [number, number, number];
type Range = readonly [number, number];

/**
 * How a part may turn against its parent, in radians from the rest pose
 * (standing, arms hanging). `x` and `z` swing the bone about the model's axes,
 * `twist` turns it about its own length. A bone that hangs (`-y`) swings
 * forward for positive `x`; the spine and head point up, so for them forward
 * is negative.
 */
interface JointSpec {
  readonly x: Range;
  readonly z: Range;
  readonly twist: Range;
  /**
   * A hinge bends about one axis, by `x` only. The live pose's IK picks the
   * plane a knee or an elbow folds in, so the axis is taken from the pose at
   * death; this is the heading of that axis when the joint was straight.
   */
  readonly hinge?: number;
  /** Torsion stiffness while there is still muscle tone, N·m per radian. */
  readonly tone: number;
}

interface PartSpec {
  readonly bone: number;
  /** Index into `PARTS`, or -1. */
  readonly parent: number;
  /** A posed bone between this one and its parent's, frozen as it was at death. */
  readonly via: number;
  /** Capsule segment, relative to the bone, in the rest pose. */
  readonly a: Vec3;
  readonly b: Vec3;
  readonly radius: number;
  /** Contact spheres along the segment. */
  readonly samples: number;
  /** One more, off the segment: the pack stands out behind the chest. */
  readonly pack?: Vec3;
  /** Kilograms, kit included. */
  readonly mass: number;
  readonly joint: JointSpec | null;
}

const NO_BONE = -1;

const SPINE: JointSpec = {
  x: [-0.5, 0.3],
  z: [-0.3, 0.3],
  twist: [-0.25, 0.25],
  tone: 150,
};
const THORAX: JointSpec = {
  x: [-0.45, 0.25],
  z: [-0.28, 0.28],
  twist: [-0.4, 0.4],
  tone: 150,
};
const NECK: JointSpec = {
  x: [-0.85, 0.8],
  z: [-0.6, 0.6],
  twist: [-1.1, 1.1],
  tone: 14,
};
const WRIST: JointSpec = {
  x: [-0.9, 0.9],
  z: [-0.4, 0.4],
  twist: [-0.3, 0.3],
  tone: 3,
};
const ELBOW: JointSpec = {
  x: [0, 2.45],
  z: [-0.04, 0.04],
  twist: [-0.8, 0.8],
  hinge: 0,
  tone: 14,
};
/** The heel goes to the buttock, which is a negative turn: half way round. */
const KNEE: JointSpec = {
  x: [0, 2.4],
  z: [-0.04, 0.04],
  twist: [-0.12, 0.12],
  hinge: Math.PI,
  tone: 75,
};
const ANKLE: JointSpec = {
  x: [-0.85, 0.4],
  z: [-0.35, 0.35],
  twist: [-0.3, 0.3],
  tone: 25,
};

/** `side` is -1 for the left. Out from the body is that way along `x`. */
function outward(side: number, inside: number, outside: number): Range {
  return side < 0 ? [-outside, inside] : [-inside, outside];
}
const shoulder = (side: number): JointSpec => ({
  x: [-0.9, 2.6],
  z: outward(side, 0.45, 1.7),
  twist: [-1.2, 1.2],
  tone: 20,
});
const hip = (side: number): JointSpec => ({
  x: [-0.35, 1.95],
  z: outward(side, 0.35, 0.8),
  twist: [-0.6, 0.6],
  tone: 85,
});

/** Parents come before their children; `CHEST` and `HEAD` index this table. */
const PARTS: readonly PartSpec[] = [
  {
    bone: B.pelvis,
    parent: -1,
    via: NO_BONE,
    a: [-0.06, -0.03, 0.015],
    b: [0.06, -0.03, 0.015],
    radius: 0.15,
    samples: 2,
    mass: 14,
    joint: null,
  },
  {
    bone: B.spine1,
    parent: 0,
    via: NO_BONE,
    a: [-0.05, 0.1, 0.025],
    b: [0.05, 0.1, 0.025],
    radius: 0.17,
    samples: 2,
    mass: 14,
    joint: SPINE,
  },
  {
    bone: B.spine3,
    parent: 1,
    via: B.spine2,
    a: [-0.065, 0.06, 0.03],
    b: [0.065, 0.06, 0.03],
    radius: 0.185,
    samples: 2,
    pack: [0, -0.05, 0.085],
    mass: 22,
    joint: THORAX,
  },
  {
    bone: B.neck,
    parent: 2,
    via: NO_BONE,
    a: [0, 0.16, 0],
    b: [0, 0.22, 0],
    radius: 0.14,
    samples: 2,
    mass: 7,
    joint: NECK,
  },
  ...[-1, 1].flatMap((side): PartSpec[] => {
    const left = side < 0;
    const upper = left ? 4 : 7;
    return [
      {
        bone: left ? B.upperArmL : B.upperArmR,
        parent: 2,
        via: left ? B.clavicleL : B.clavicleR,
        a: [0, -0.04, 0],
        b: [0, -0.26, 0],
        radius: 0.055,
        samples: 2,
        mass: 3.2,
        joint: shoulder(side),
      },
      {
        bone: left ? B.foreArmL : B.foreArmR,
        parent: upper,
        via: NO_BONE,
        a: [0, -0.02, 0],
        b: [0, -0.22, 0],
        radius: 0.05,
        samples: 2,
        mass: 2.2,
        joint: ELBOW,
      },
      {
        bone: left ? B.handL : B.handR,
        parent: upper + 1,
        via: left ? B.foreTwistL : B.foreTwistR,
        a: [0, -0.035, 0],
        b: [0, -0.08, 0],
        radius: 0.036,
        samples: 2,
        mass: 1.1,
        joint: WRIST,
      },
    ];
  }),
  ...[-1, 1].flatMap((side): PartSpec[] => {
    const left = side < 0;
    const thigh = left ? 10 : 13;
    return [
      {
        bone: left ? B.thighL : B.thighR,
        parent: 0,
        via: NO_BONE,
        a: [0, -0.06, 0.005],
        b: [0, -0.38, 0.005],
        radius: 0.088,
        samples: 3,
        mass: 10.5,
        joint: hip(side),
      },
      {
        bone: left ? B.shinL : B.shinR,
        parent: thigh,
        via: NO_BONE,
        a: [0, -0.02, 0.004],
        b: [0, -0.36, 0.01],
        radius: 0.066,
        samples: 3,
        mass: 5,
        joint: KNEE,
      },
      {
        bone: left ? B.footL : B.footR,
        parent: thigh + 1,
        via: NO_BONE,
        a: [0, -0.043, 0.035],
        b: [0, -0.046, -0.195],
        radius: 0.04,
        samples: 2,
        mass: 2.2,
        joint: ANKLE,
      },
    ];
  }),
];

const CHEST = 2;
const HEAD = 3;
const HAND_R = 9;
const BODY_PARTS = PARTS.length;
/** The rifle's index, after the body's own parts. */
const RIFLE = BODY_PARTS;
const RIFLE_MASS = 3.6;

/** The bones whose live poses are remembered: every part's, then the weapon's. */
const TRACKED: readonly number[] = [...PARTS.map((p) => p.bone), B.weapon];

/**
 * Which parts can hit each other. Neighbours cannot, nor can parts the joint
 * limits already keep apart.
 */
const PAIRS: readonly (readonly [number, number])[] = (() => {
  const pairs: [number, number][] = [];
  const legs = [10, 13];
  for (const upper of [4, 7]) {
    pairs.push([upper, 0], [upper, 1]);
    for (const part of [upper + 1, upper + 2])
      for (const other of [0, 1, CHEST, HEAD, ...legs]) pairs.push([part, other]);
  }
  pairs.push([5, 8], [6, 9], [6, 8], [5, 9]);
  pairs.push([10, 13], [11, 14], [11, 13], [14, 10], [12, 15], [12, 14], [15, 11]);
  for (const thigh of legs)
    for (const part of [thigh, thigh + 1]) pairs.push([part, CHEST], [part, HEAD]);
  for (const part of [0, 1, CHEST, HEAD, 10, 11, 13, 14]) pairs.push([RIFLE, part]);
  return pairs;
})();

/* ------------------------------------------------------------------ */
/* Tuning                                                              */
/* ------------------------------------------------------------------ */

const GRAVITY = 9.81;
/** Longest substep near the camera, and far from it, seconds. */
const SUBSTEP_NEAR = 1 / 480;
const SUBSTEP_FAR = 1 / 240;
/**
 * Pavement is drawn this far above the ground everything stands on, so that
 * the two do not z-fight (`Pavements.tsx`). A standing man loses his boot soles
 * in it, but a rifle lying on it would vanish. The body is let up to the drawn
 * surface over its first moments, while it is falling, so nothing jumps.
 */
const PAVEMENT_LIFT = 0.09;
const LIFT_SECONDS = 0.6;
/** Kit and cloth on concrete or packed sand. */
const FRICTION = 0.75;
/**
 * How fast a contact may push apart what overlaps, metres a second. Stopping a
 * part that is moving in is the velocity pass's job; this only clears what is
 * left. Between limbs it is slow, which lets one pinned under the body lie
 * still. Against the ground it has to beat the joints driving a part down: at
 * 2 a falling body went 4 cm into it, at 5 it goes 1.5 cm.
 */
const PART_FROM_WORLD = 5;
const PART_FROM_PART = 1;
const MAX_SPEED = 14;
const MAX_SPIN = 28;

/** How hard the round shoves the whole body over, metres a second at chest height. */
const TOPPLE = 1.15;
/** What the struck part itself takes, newton-seconds. */
const HIT_IMPULSE = 11;
const MAX_HIT_SPEED = 3.2;

/** Seconds for muscle tone to fall by a factor of e. A head hit leaves none. */
const TONE_FADE = 0.16;
/** Resistance to turning in every joint, per second: loose, but not frictionless. */
const JOINT_DAMPING = 5;
const TONE_DAMPING = 22;

/**
 * Once the trunk is slower than this, metres a second, the body is brought to
 * rest rather than waited for: the drag grows by this much every second.
 */
const CALM_SPEED = 0.35;
const CALM_DRAG = 24;
/** A limb with nothing under it is left to fall freely for this much longer. */
const LOOSE_SECONDS = 5;
/**
 * Jolt's rule: asleep once neither end of any part has strayed this far, metres,
 * from where it was this long ago. Distance rather than speed, because limbs
 * heaped on each other tremble in place without going anywhere.
 */
const SLEEP_SECONDS = 0.5;
const SLEEP_DRIFT = 0.015;

/** Height of the group's origin below the hips; the mesh's cull sphere sits there. */
const HIPS_ABOVE_ORIGIN = 0.85;

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

/** What the ragdoll asks of the world. `CollisionWorld` is one. */
export interface RagdollWorld {
  groundAt(x: number, z: number): number;
  groundNormal(x: number, z: number, out: THREE.Vector3): THREE.Vector3;
  groundSurfaceAt(x: number, z: number): SurfaceType;
  queryAABB(min: THREE.Vector3, max: THREE.Vector3, out: Collider[]): Collider[];
  hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3, mask?: number): boolean;
}

interface Part {
  /** Centre of mass, world. */
  readonly x: THREE.Vector3;
  readonly q: THREE.Quaternion;
  readonly v: THREE.Vector3;
  readonly w: THREE.Vector3;
  readonly px: THREE.Vector3;
  readonly pq: THREE.Quaternion;
  invMass: number;
  /** Inverse inertia about the bone's own axes, which the capsules lie along. */
  readonly invI: THREE.Vector3;
  /** Centre of mass relative to the bone. */
  readonly com: THREE.Vector3;
  /** Capsule segment and contact spheres, relative to the centre of mass. */
  readonly a: THREE.Vector3;
  readonly b: THREE.Vector3;
  radius: number;
  readonly spheres: THREE.Vector3[];
  sphereRadius: number;
  /** Where its ends were when it was last seen to move. */
  readonly restA: THREE.Vector3;
  readonly restB: THREE.Vector3;
  /** On the far side of a wall from the chest: it passes through until clear. */
  ghost: boolean;
  /** Touched the ground, a box or another part this frame. */
  touching: boolean;
  /** Lying on something, itself or by both the parts it hangs between. */
  held: boolean;
}

interface Joint {
  readonly parent: number;
  readonly child: number;
  readonly spec: JointSpec;
  /** The joint, relative to each body's centre of mass. */
  readonly anchorP: THREE.Vector3;
  readonly anchorC: THREE.Vector3;
  /** Constraint frames: rotations about the bone, for a hinge's axis. */
  readonly frameP: THREE.Quaternion;
  readonly frameC: THREE.Quaternion;
  /** Half-angle limits, widened to admit the pose at death: min then max. */
  readonly limit: Float64Array;
  /** Relative rotation at death, which muscle tone holds on to. */
  readonly pose: THREE.Quaternion;
  tone: number;
}

interface Contact {
  part: number;
  readonly normal: THREE.Vector3;
  /** Contact point relative to the centre of mass, in the part's own frame. */
  readonly arm: THREE.Vector3;
  push: number;
  /** Speed along the normal before the solve. */
  approach: number;
}

function createPart(): Part {
  return {
    x: new THREE.Vector3(),
    q: new THREE.Quaternion(),
    v: new THREE.Vector3(),
    w: new THREE.Vector3(),
    px: new THREE.Vector3(),
    pq: new THREE.Quaternion(),
    invMass: 1,
    invI: new THREE.Vector3(1, 1, 1),
    com: new THREE.Vector3(),
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    radius: 0.05,
    spheres: [],
    sphereRadius: 0.05,
    restA: new THREE.Vector3(),
    restB: new THREE.Vector3(),
    ghost: false,
    touching: false,
    held: false,
  };
}

/**
 * Give a part its mass and a capsule's inertia about the axes it lies along.
 * The least inertia is raised to a share of the greatest: a forearm's true
 * moment about its own length is so small that any torque spins it.
 */
function setMass(part: Part, mass: number): void {
  part.invMass = 1 / mass;
  const span = [
    Math.abs(part.b.x - part.a.x),
    Math.abs(part.b.y - part.a.y),
    Math.abs(part.b.z - part.a.z),
  ];
  const r2 = part.radius * part.radius;
  const long = Math.hypot(...span) + part.radius * 1.33;
  const across = (mass * (3 * r2 + long * long)) / 12;
  const along = Math.max(0.5 * mass * r2, across * 0.45);
  const axis = span.indexOf(Math.max(...span));
  part.invI.set(
    1 / (axis === 0 ? along : across),
    1 / (axis === 1 ? along : across),
    1 / (axis === 2 ? along : across),
  );
}

/* Module scratch. Each is used within one function only, as in collisionWorld. */
const _spin = new THREE.Quaternion();
const _inertia = new THREE.Vector3();
const _inertiaQ = new THREE.Quaternion();
const _cross = new THREE.Vector3();
const _turn = new THREE.Vector3();
const _jointP = new THREE.Vector3();
const _jointC = new THREE.Vector3();
const _jointD = new THREE.Vector3();
const _jointN = new THREE.Vector3();
const _rel = new THREE.Quaternion();
const _swingTwist = new THREE.Quaternion();
const _target = new THREE.Quaternion();
const _limitFrame = new THREE.Quaternion();
const _angular = new THREE.Vector3();
const _angularN = new THREE.Vector3();
const _toneQ = new THREE.Quaternion();
const _toneV = new THREE.Vector3();
const _segA0 = new THREE.Vector3();
const _segA1 = new THREE.Vector3();
const _segB0 = new THREE.Vector3();
const _segB1 = new THREE.Vector3();
const _segN = new THREE.Vector3();
const _near = { s: 0, t: 0 };
const _centre = new THREE.Vector3();
const _boxN = new THREE.Vector3();
const _contactR = new THREE.Vector3();
const _slip = new THREE.Vector3();
const _was = new THREE.Vector3();
const _velR = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _impulse = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _relW = new THREE.Vector3();
const _relN = new THREE.Vector3();
const _min = new THREE.Vector3();
const _max = new THREE.Vector3();
const _inv = new THREE.Quaternion();
const _local = new THREE.Quaternion();
const _origin = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _bonePos = new THREE.Vector3();
const _one = new THREE.Vector3();
const _anchor = new THREE.Vector3();
const _hitA = new THREE.Vector3();
const _hitB = new THREE.Vector3();
const _hitR = new THREE.Vector3();
const _hitDir = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Inverse world inertia times `v`, into `out`. */
function applyInverseInertia(
  part: Part,
  v: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  _inertiaQ.copy(part.q).conjugate();
  return out
    .copy(v)
    .applyQuaternion(_inertiaQ)
    .multiply(part.invI)
    .applyQuaternion(part.q);
}

/** Turn a part by a small rotation vector. */
function rotate(part: Part, turn: THREE.Vector3): void {
  _spin.set(turn.x * 0.5, turn.y * 0.5, turn.z * 0.5, 0).multiply(part.q);
  part.q
    .set(part.q.x + _spin.x, part.q.y + _spin.y, part.q.z + _spin.z, part.q.w + _spin.w)
    .normalize();
}

/** How readily a point `r` from the centre of mass gives way along `n`. */
function pointCompliance(part: Part, r: THREE.Vector3, n: THREE.Vector3): number {
  _cross.crossVectors(r, n);
  return part.invMass + _cross.dot(applyInverseInertia(part, _cross, _inertia));
}

/** Move a part as an impulse `n * size` at `r` would. */
function pushPoint(part: Part, r: THREE.Vector3, n: THREE.Vector3, size: number): void {
  part.x.addScaledVector(n, size * part.invMass);
  _cross.crossVectors(r, n).multiplyScalar(size);
  rotate(part, applyInverseInertia(part, _cross, _turn));
}

/** Change a part's velocity as an impulse `n * size` at `r` would. */
function kickPoint(part: Part, r: THREE.Vector3, n: THREE.Vector3, size: number): void {
  part.v.addScaledVector(n, size * part.invMass);
  _cross.crossVectors(r, n).multiplyScalar(size);
  part.w.add(applyInverseInertia(part, _cross, _turn));
}

/** Closest points of two segments, as fractions along each. */
function closestOnSegments(
  a0: THREE.Vector3,
  a1: THREE.Vector3,
  b0: THREE.Vector3,
  b1: THREE.Vector3,
  out: { s: number; t: number },
): void {
  const ux = a1.x - a0.x;
  const uy = a1.y - a0.y;
  const uz = a1.z - a0.z;
  const vx = b1.x - b0.x;
  const vy = b1.y - b0.y;
  const vz = b1.z - b0.z;
  const wx = a0.x - b0.x;
  const wy = a0.y - b0.y;
  const wz = a0.z - b0.z;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const denominator = a * c - b * b;
  const clamp = THREE.MathUtils.clamp;
  let s = denominator > 1e-9 ? clamp((b * e - c * d) / denominator, 0, 1) : 0.5;
  const t = c > 1e-9 ? clamp((b * s + e) / c, 0, 1) : 0;
  if (a > 1e-9) s = clamp((b * t - d) / a, 0, 1);
  out.s = s;
  out.t = t;
}

/** The rotation vector of a unit quaternion, the short way round. */
function rotationVector(q: THREE.Quaternion, out: THREE.Vector3): THREE.Vector3 {
  const sign = q.w < 0 ? -1 : 1;
  const sine = Math.hypot(q.x, q.y, q.z);
  if (sine < 1e-9) return out.set(0, 0, 0);
  const angle = 2 * Math.atan2(sine, q.w * sign);
  return out.set(q.x, q.y, q.z).multiplyScalar((sign * angle) / sine);
}

/** One remembered live pose: every tracked bone's world position and rotation. */
interface Pose {
  readonly at: THREE.Vector3[];
  readonly turned: THREE.Quaternion[];
}
const createPose = (): Pose => ({
  at: TRACKED.map(() => new THREE.Vector3()),
  turned: TRACKED.map(() => new THREE.Quaternion()),
});

export class Ragdoll {
  private readonly world: RagdollWorld;
  /** The last two live poses, newest first, and the time between them. */
  private latest = createPose();
  private previous = createPose();
  private poses = 0;
  private poseStep = 1 / 60;

  /** Built on the first death: most soldiers in view are alive. */
  private parts: Part[] = [];
  private joints: Joint[] = [];
  private readonly frozen = new Map<number, THREE.Quaternion>();
  private readonly pairGap = new Float64Array(PAIRS.length);
  private readonly contacts: Contact[] = [];
  private readonly touchingNeighbours = new Uint8Array(BODY_PARTS + 1);
  private contactCount = 0;
  private readonly boxes: Collider[] = [];
  private readonly nearby: Collider[] = [];
  private readonly groundPoint = new THREE.Vector3();
  private readonly groundUp = new THREE.Vector3(0, 1, 0);

  private age = 0;
  private still = 0;
  /** Seconds the trunk has been all but still. */
  private calm = 0;
  private startTone = 1;
  private running = false;
  private resting = false;

  constructor(world: RagdollWorld) {
    this.world = world;
  }

  /** True from the moment of death until `stop`. */
  get active(): boolean {
    return this.running;
  }

  /** True once there is a live pose to fall from. */
  get tracked(): boolean {
    return this.poses > 0;
  }

  /** True once the body has come to rest and stopped costing anything. */
  get asleep(): boolean {
    return this.resting;
  }

  /**
   * Remember a live pose. The bones' world matrices must be current; `offset`
   * is how far the body is drawn from where it stands (see world/mirage.ts).
   */
  track(bones: readonly THREE.Bone[], offset: THREE.Vector3, dt: number): void {
    const pose = this.previous;
    this.previous = this.latest;
    this.latest = pose;
    for (let i = 0; i < TRACKED.length; i += 1) {
      const world = bones[TRACKED[i]!]!.matrixWorld;
      world.decompose(pose.at[i]!, pose.turned[i]!, _one);
      pose.at[i]!.sub(offset);
    }
    this.poseStep = Math.max(dt, 1e-3);
    this.poses += 1;
  }

  /** The actor is alive again: forget the body and the life that led to it. */
  stop(): void {
    this.running = false;
    this.resting = false;
    this.poses = 0;
  }

  /* ---------------------------------------------------------------- */
  /* Death                                                             */
  /* ---------------------------------------------------------------- */

  /** Let go of the body, in the last pose `track` saw. */
  begin(actor: Actor, bones: readonly THREE.Bone[], weapon: THREE.Mesh | null): void {
    if (this.parts.length === 0) {
      for (let i = 0; i <= BODY_PARTS; i += 1) this.parts.push(createPart());
    }
    // Uneven on purpose: a body whose two legs give way together folds like a
    // toy. Seeded by who died and how often, so a match replays the same.
    const rand = mulberry32((actor.seed ^ Math.imul(actor.deaths + 1, 0x9e3779b1)) >>> 0);

    this.age = 0;
    this.still = 0;
    this.calm = 0;
    this.running = true;
    this.resting = false;
    this.startTone = actor.deathHeadshot ? 0 : 1;

    this.frozen.clear();
    for (const spec of PARTS) {
      if (spec.via !== NO_BONE) {
        this.frozen.set(spec.via, bones[spec.via]!.quaternion.clone());
      }
    }

    for (let i = 0; i < BODY_PARTS; i += 1) {
      const spec = PARTS[i]!;
      const part = this.parts[i]!;
      part.a.fromArray(spec.a);
      part.b.fromArray(spec.b);
      part.radius = spec.radius;
      part.sphereRadius = spec.radius;
      part.spheres.length = 0;
      for (let k = 0; k < spec.samples; k += 1) {
        part.spheres.push(
          new THREE.Vector3().lerpVectors(part.a, part.b, k / (spec.samples - 1)),
        );
      }
      if (spec.pack) part.spheres.push(new THREE.Vector3().fromArray(spec.pack));
      this.place(part, i, spec.mass);
    }
    this.placeRifle(weapon);

    this.buildJoints(rand);

    // Anything reaching through a wall from the chest is pulled back out by the
    // body rather than pinned on the far side of it.
    for (const part of this.parts) part.ghost = this.behindWall(part);

    for (let i = 0; i < PAIRS.length; i += 1) {
      const [first, second] = PAIRS[i]!;
      const reach = this.parts[first]!.radius + this.parts[second]!.radius;
      this.pairGap[i] = Math.min(reach, this.separation(first, second));
    }

    this.applyRound(actor);
  }

  /** Put a part at its bone's last pose, moving as that bone was moving. */
  private place(part: Part, tracked: number, mass: number): void {
    part.com.addVectors(part.a, part.b).multiplyScalar(0.5);
    part.a.sub(part.com);
    part.b.sub(part.com);
    for (const sphere of part.spheres) sphere.sub(part.com);
    setMass(part, mass);

    part.q.copy(this.latest.turned[tracked]!);
    part.x.copy(part.com).applyQuaternion(part.q).add(this.latest.at[tracked]!);
    part.v.set(0, 0, 0);
    part.w.set(0, 0, 0);
    if (this.poses < 2) return;
    const before = this.previous.turned[tracked]!;
    _was.copy(part.com).applyQuaternion(before).add(this.previous.at[tracked]!);
    part.v
      .subVectors(part.x, _was)
      .divideScalar(this.poseStep)
      .clampLength(0, MAX_SPEED * 0.6);
    _dq.copy(before).conjugate().premultiply(part.q);
    rotationVector(_dq, part.w)
      .divideScalar(this.poseStep)
      .clampLength(0, MAX_SPIN * 0.4);
  }

  /** The rifle: its ends, magazine and sight are what it can lie on. */
  private placeRifle(weapon: THREE.Mesh | null): void {
    const rifle = this.parts[RIFLE]!;
    rifle.radius = 0.03;
    rifle.sphereRadius = 0.018;
    rifle.a.set(0, 0, 0.1);
    rifle.b.set(0, 0, -0.4);
    const underside = new THREE.Vector3(0, -0.1, -0.05);
    const sight = new THREE.Vector3(0, 0.08, -0.05);
    if (weapon) {
      weapon.geometry.computeBoundingBox();
      const box = weapon.geometry.boundingBox!;
      weapon.updateMatrix();
      rifle.a.set(0, 0.02, box.max.z).applyMatrix4(weapon.matrix);
      rifle.b.set(0, 0.03, box.min.z).applyMatrix4(weapon.matrix);
      underside.set(0, box.min.y + 0.015, -0.03).applyMatrix4(weapon.matrix);
      sight.set(0, box.max.y - 0.015, box.min.z * 0.2).applyMatrix4(weapon.matrix);
    }
    rifle.spheres.length = 0;
    rifle.spheres.push(rifle.a.clone(), rifle.b.clone());
    rifle.spheres.push(new THREE.Vector3().lerpVectors(rifle.a, rifle.b, 0.5));
    rifle.spheres.push(underside, sight);
    this.place(rifle, RIFLE, RIFLE_MASS);
  }

  private buildJoints(rand: () => number): void {
    const joints: Joint[] = [];
    for (let i = 0; i < BODY_PARTS; i += 1) {
      const spec = PARTS[i]!;
      if (!spec.joint) continue;
      const parent = this.parts[spec.parent]!;
      const child = this.parts[i]!;
      const at = this.latest.at[i]!;
      const joint: Joint = {
        parent: spec.parent,
        child: i,
        spec: spec.joint,
        anchorP: new THREE.Vector3()
          .subVectors(at, parent.x)
          .applyQuaternion(_inv.copy(parent.q).conjugate()),
        anchorC: child.com.clone().negate(),
        frameP: new THREE.Quaternion(),
        frameC: new THREE.Quaternion(),
        limit: new Float64Array(6),
        pose: new THREE.Quaternion().copy(parent.q).conjugate().multiply(child.q),
        tone: spec.joint.tone * (0.55 + rand() * 0.9),
      };
      fitLimits(joint);
      joints.push(joint);
    }
    // Leaves first, so what is nearest the root is solved last and wins.
    this.joints = joints.reverse();
  }

  /** The killing round: a shove that tips the body, and a blow where it landed. */
  private applyRound(actor: Actor): void {
    if (actor.deathKind === "fall") return;
    const blast = actor.deathKind === "explosion";
    _hitDir.copy(actor.deathDir).setY(0);
    if (_hitDir.lengthSq() < 1e-6) return;
    _hitDir.normalize();

    // Faster the higher up, like something tipping over its own feet.
    let feet = Infinity;
    for (let i = 0; i < BODY_PARTS; i += 1) feet = Math.min(feet, this.parts[i]!.x.y);
    const shove = TOPPLE * (blast ? 2.8 : 1);
    for (let i = 0; i < BODY_PARTS; i += 1) {
      const part = this.parts[i]!;
      const height = THREE.MathUtils.clamp((part.x.y - feet) / 1.3, 0, 1.2);
      part.v.addScaledVector(_hitDir, shove * height);
      if (blast) part.v.y += 2.4;
    }

    // The hitboxes are boxes around a capsule, not the posed body, so the round
    // is given to whichever limb its line passes closest to.
    let struck = actor.deathHeadshot ? HEAD : CHEST;
    if (!actor.deathHeadshot) {
      _hitA.copy(actor.deathPoint).addScaledVector(_hitDir, -0.6);
      _hitB.copy(actor.deathPoint).addScaledVector(_hitDir, 1);
      let nearest = 0.4;
      for (let i = 0; i < BODY_PARTS; i += 1) {
        const part = this.parts[i]!;
        this.segment(part, _segA0, _segA1);
        closestOnSegments(_segA0, _segA1, _hitA, _hitB, _near);
        const gap =
          _segA0
            .lerp(_segA1, _near.s)
            .distanceTo(_segB0.lerpVectors(_hitA, _hitB, _near.t)) - part.radius;
        if (gap < nearest) {
          nearest = gap;
          struck = i;
        }
      }
    }
    const part = this.parts[struck]!;
    // Off centre by the height the round came in at, so a hit limb turns.
    _hitR.subVectors(actor.deathPoint, part.x);
    _hitR.addScaledVector(_hitDir, -_hitR.dot(_hitDir));
    if (actor.deathHeadshot || _hitR.length() > part.radius + 0.2) {
      _hitR.set(0, part.radius * 0.5, 0);
    }
    const size = Math.min(HIT_IMPULSE, MAX_HIT_SPEED / part.invMass);
    kickPoint(part, _hitR.clampLength(0, part.radius), _hitDir, size);
    part.w.clampLength(0, MAX_SPIN * 0.5);
  }

  /* ---------------------------------------------------------------- */
  /* Simulation                                                        */
  /* ---------------------------------------------------------------- */

  /** Advance the body. `detail` is off for one too far away to look at closely. */
  step(dt: number, detail = true): void {
    if (!this.running || this.resting || dt <= 0) return;
    this.gatherWorld(dt);
    const substeps = Math.ceil(dt / (detail ? SUBSTEP_NEAR : SUBSTEP_FAR) - 1e-6);
    const h = dt / substeps;
    for (const part of this.parts) part.touching = false;
    for (let i = 0; i < substeps; i += 1) this.substep(h);
    this.findHeld();
    this.age += dt;
    const trunk = Math.max(this.parts[0]!.v.length(), this.parts[CHEST]!.v.length());
    this.calm = trunk < CALM_SPEED ? this.calm + dt : 0;

    this.still += dt;
    if (this.strayed()) {
      this.still = 0;
      for (const part of this.parts) this.segment(part, part.restA, part.restB);
    }
    if (this.still >= SLEEP_SECONDS) this.resting = true;
  }

  /**
   * Which parts have something under them. Only those are brought to rest: a
   * raised arm must go on falling after the trunk has stopped.
   */
  private findHeld(): void {
    this.touchingNeighbours.fill(0);
    for (const { parent, child } of this.joints) {
      if (this.parts[parent]!.touching) this.touchingNeighbours[child]! += 1;
      if (this.parts[child]!.touching) this.touchingNeighbours[parent]! += 1;
    }
    this.parts.forEach((part, i) => {
      part.held = part.touching || this.touchingNeighbours[i]! >= 2;
    });
  }

  private strayed(): boolean {
    for (const part of this.parts) {
      this.segment(part, _segA0, _segA1);
      if (_segA0.distanceToSquared(part.restA) > SLEEP_DRIFT ** 2) return true;
      if (_segA1.distanceToSquared(part.restB) > SLEEP_DRIFT ** 2) return true;
    }
    return false;
  }

  /**
   * What the body could touch this frame: the ground as a plane, since the
   * terrain's finest feature is tens of metres across, and the boxes near it.
   */
  private gatherWorld(dt: number): void {
    const hips = this.parts[0]!.x;
    this.groundPoint.set(hips.x, this.world.groundAt(hips.x, hips.z), hips.z);
    if (this.world.groundSurfaceAt(hips.x, hips.z) === "concrete") {
      this.groundPoint.y += PAVEMENT_LIFT * Math.min(1, (this.age + dt) / LIFT_SECONDS);
    }
    this.world.groundNormal(hips.x, hips.z, this.groundUp);

    _min.copy(hips);
    _max.copy(hips);
    let fastest = 0;
    for (const part of this.parts) {
      _min.min(part.x);
      _max.max(part.x);
      fastest = Math.max(fastest, part.v.length());
    }
    const margin = 0.45 + fastest * dt * 1.5;
    this.world.queryAABB(_min.subScalar(margin), _max.addScalar(margin), this.nearby);
    this.boxes.length = 0;
    for (const box of this.nearby) {
      if ((box.layer & MASK_MOVEMENT) !== 0 && box.entityId === null)
        this.boxes.push(box);
    }
    if (this.boxes.length === 0) {
      for (const part of this.parts) part.ghost = false;
      return;
    }
    for (const part of this.parts) if (part.ghost) part.ghost = this.behindWall(part);
  }

  private behindWall(part: Part): boolean {
    const chest = this.parts[CHEST]!;
    if (part === chest) return false;
    return !this.world.hasLineOfSight(chest.x, part.x, MASK_MOVEMENT);
  }

  private substep(h: number): void {
    const calm = Math.exp(-this.calm * CALM_DRAG * h);
    const late = Math.exp(-Math.max(0, this.calm - LOOSE_SECONDS) * CALM_DRAG * h);
    for (const part of this.parts) {
      const drag = (1 - 0.05 * h) * (part.held ? calm : late);
      const spinDrag = (1 - 0.4 * h) * (part.held ? calm : late);
      part.px.copy(part.x);
      part.pq.copy(part.q);
      part.v.y -= GRAVITY * h;
      part.v.multiplyScalar(drag).clampLength(0, MAX_SPEED);
      part.w.multiplyScalar(spinDrag).clampLength(0, MAX_SPIN);
      part.x.addScaledVector(part.v, h);
      rotate(part, _turn.copy(part.w).multiplyScalar(h));
    }

    const tone = this.startTone * Math.exp(-this.age / TONE_FADE);
    this.contactCount = 0;
    for (const joint of this.joints) {
      if (tone > 0.02) this.solveTone(joint, tone, h);
      this.solveLimits(joint);
      this.solveAnchor(joint);
    }
    this.solvePairs(PART_FROM_PART * h);
    this.solveContacts(PART_FROM_WORLD * h);

    for (const part of this.parts) {
      part.v.subVectors(part.x, part.px).divideScalar(h);
      _dq.copy(part.pq).conjugate().premultiply(part.q);
      rotationVector(_dq, part.w).divideScalar(h);
    }
    this.solveContactVelocities(h);
    this.dampJoints(h, tone);
  }

  /** Hold a joint together. */
  private solveAnchor(joint: Joint): void {
    const parent = this.parts[joint.parent]!;
    const child = this.parts[joint.child]!;
    _jointP.copy(joint.anchorP).applyQuaternion(parent.q);
    _jointC.copy(joint.anchorC).applyQuaternion(child.q);
    _jointD.copy(parent.x).add(_jointP).sub(child.x).sub(_jointC);
    const gap = _jointD.length();
    if (gap < 1e-7) return;
    _jointN.copy(_jointD).divideScalar(gap);
    const size =
      gap /
      (pointCompliance(parent, _jointP, _jointN) +
        pointCompliance(child, _jointC, _jointN));
    pushPoint(child, _jointC, _jointN, size);
    pushPoint(parent, _jointP, _jointN, -size);
  }

  /** Turn child against parent by `turn` (world), each giving way by its inertia. */
  private turnApart(joint: Joint, turn: THREE.Vector3, softness: number): void {
    const angle = turn.length();
    if (angle < 1e-7) return;
    const parent = this.parts[joint.parent]!;
    const child = this.parts[joint.child]!;
    _angularN.copy(turn).divideScalar(angle);
    const size =
      angle /
      (_angularN.dot(applyInverseInertia(parent, _angularN, _inertia)) +
        _angularN.dot(applyInverseInertia(child, _angularN, _inertia)) +
        softness);
    _angularN.multiplyScalar(size);
    rotate(child, applyInverseInertia(child, _angularN, _turn));
    rotate(parent, applyInverseInertia(parent, _angularN, _turn).negate());
  }

  /** What is left of the muscles, holding the joint where it was. */
  private solveTone(joint: Joint, tone: number, h: number): void {
    const parent = this.parts[joint.parent]!;
    const child = this.parts[joint.child]!;
    _toneQ.copy(parent.q).multiply(joint.pose);
    _toneQ.multiply(_rel.copy(child.q).conjugate());
    this.turnApart(
      joint,
      rotationVector(_toneQ, _toneV),
      1 / (joint.tone * tone * h * h),
    );
  }

  /** Bring a joint that has turned too far back to the edge of its range. */
  private solveLimits(joint: Joint): void {
    const parent = this.parts[joint.parent]!;
    const child = this.parts[joint.child]!;
    _rel.copy(parent.q).conjugate().multiply(child.q);
    toConstraintSpace(joint, _rel, _swingTwist);
    if (!clampSwingTwist(_swingTwist, joint.limit, _target)) return;
    _target.multiply(_swingTwist.conjugate());
    rotationVector(_target, _angular);
    _limitFrame.copy(parent.q).multiply(joint.frameP);
    this.turnApart(joint, _angular.applyQuaternion(_limitFrame), 0);
  }

  private segment(part: Part, a: THREE.Vector3, b: THREE.Vector3): void {
    a.copy(part.a).applyQuaternion(part.q).add(part.x);
    b.copy(part.b).applyQuaternion(part.q).add(part.x);
  }

  private separation(first: number, second: number): number {
    this.segment(this.parts[first]!, _segA0, _segA1);
    this.segment(this.parts[second]!, _segB0, _segB1);
    closestOnSegments(_segA0, _segA1, _segB0, _segB1, _near);
    _segA0.lerp(_segA1, _near.s);
    _segB0.lerp(_segB1, _near.t);
    return _segA0.distanceTo(_segB0);
  }

  /** Keep the limbs out of each other. */
  private solvePairs(most: number): void {
    for (let i = 0; i < PAIRS.length; i += 1) {
      const [first, second] = PAIRS[i]!;
      const one = this.parts[first]!;
      const other = this.parts[second]!;
      const reach = one.radius + other.radius;
      const span = reach + 0.6;
      if (one.x.distanceToSquared(other.x) > span * span) {
        this.pairGap[i] = reach;
        continue;
      }
      // Leaves the closest points in _segA0 and _segB0.
      const gap = this.separation(first, second);
      // Parts that began overlapping are held no closer than they have since been.
      if (gap > this.pairGap[i]!) this.pairGap[i] = Math.min(reach, gap);
      const depth = this.pairGap[i]! - gap;
      if (depth <= 0 || gap < 1e-6) continue;
      one.touching = true;
      other.touching = true;
      _segN.subVectors(_segA0, _segB0).divideScalar(gap);
      _segA0.sub(one.x);
      _segB0.sub(other.x);
      const size =
        Math.min(depth, most) /
        (pointCompliance(one, _segA0, _segN) + pointCompliance(other, _segB0, _segN));
      pushPoint(one, _segA0, _segN, size);
      pushPoint(other, _segB0, _segN, -size);
    }
  }

  /** Keep every part above the ground and outside the boxes around it. */
  private solveContacts(most: number): void {
    for (let i = 0; i < this.parts.length; i += 1) {
      const part = this.parts[i]!;
      for (const sphere of part.spheres) {
        for (let k = part.ghost ? this.boxes.length : 0; k < this.boxes.length; k += 1) {
          _centre.copy(sphere).applyQuaternion(part.q).add(part.x);
          const depth = sphereInBox(this.boxes[k]!, _centre, part.sphereRadius, _boxN);
          if (depth > 0) this.contact(i, sphere, _boxN, Math.min(depth, most));
        }
        _centre.copy(sphere).applyQuaternion(part.q).add(part.x);
        const above =
          _centre.sub(this.groundPoint).dot(this.groundUp) - part.sphereRadius;
        if (above < 0) this.contact(i, sphere, this.groundUp, Math.min(-above, most));
      }
    }
  }

  private contact(
    index: number,
    sphere: THREE.Vector3,
    normal: THREE.Vector3,
    depth: number,
  ): void {
    const part = this.parts[index]!;
    part.touching = true;
    _contactR.copy(sphere).applyQuaternion(part.q);
    _contactR.addScaledVector(normal, -part.sphereRadius);

    let contact = this.contacts[this.contactCount];
    if (!contact) {
      contact = {
        part: 0,
        normal: new THREE.Vector3(),
        arm: new THREE.Vector3(),
        push: 0,
        approach: 0,
      };
      this.contacts.push(contact);
    }
    this.contactCount += 1;
    contact.part = index;
    contact.normal.copy(normal);
    contact.arm.copy(_contactR).applyQuaternion(_inv.copy(part.q).conjugate());
    contact.approach =
      _vel.crossVectors(part.w, _contactR).dot(normal) + part.v.dot(normal);
    contact.push = depth / pointCompliance(part, _contactR, normal);
    pushPoint(part, _contactR, normal, contact.push);

    // Static friction: undo the sideways slip of the point that is touching.
    _contactR.copy(contact.arm).applyQuaternion(part.q);
    _slip.copy(part.x).add(_contactR);
    _slip.sub(_was.copy(contact.arm).applyQuaternion(part.pq).add(part.px));
    _slip.addScaledVector(normal, -_slip.dot(normal));
    const slid = _slip.length();
    if (slid < 1e-8) return;
    _slip.divideScalar(slid);
    const hold = slid / pointCompliance(part, _contactR, _slip);
    if (hold < FRICTION * contact.push) pushPoint(part, _contactR, _slip, -hold);
  }

  /** Sliding friction, and no bounce: neither from landing nor from being pushed out. */
  private solveContactVelocities(h: number): void {
    for (let i = 0; i < this.contactCount; i += 1) {
      const contact = this.contacts[i]!;
      const part = this.parts[contact.part]!;
      _velR.copy(contact.arm).applyQuaternion(part.q);
      _vel.crossVectors(part.w, _velR).add(part.v);
      const along = _vel.dot(contact.normal);
      _vel.addScaledVector(contact.normal, -along);
      const sliding = _vel.length();
      if (sliding > 1e-6) {
        _impulse.copy(_vel).divideScalar(sliding);
        const stop = sliding / pointCompliance(part, _velR, _impulse);
        kickPoint(part, _velR, _impulse, -Math.min(stop, (FRICTION * contact.push) / h));
      }
      const wanted = Math.min(Math.max(along, 0), Math.max(contact.approach, 0));
      const change = wanted - along;
      if (Math.abs(change) > 1e-7) {
        kickPoint(
          part,
          _velR,
          contact.normal,
          change / pointCompliance(part, _velR, contact.normal),
        );
      }
    }
  }

  private dampJoints(h: number, tone: number): void {
    const share = Math.min(1, (JOINT_DAMPING + TONE_DAMPING * tone) * h);
    for (const joint of this.joints) {
      const parent = this.parts[joint.parent]!;
      const child = this.parts[joint.child]!;
      _relW.subVectors(child.w, parent.w);
      const speed = _relW.length();
      if (speed < 1e-6) continue;
      _relN.copy(_relW).divideScalar(speed);
      const size =
        (speed * share) /
        (_relN.dot(applyInverseInertia(parent, _relN, _inertia)) +
          _relN.dot(applyInverseInertia(child, _relN, _inertia)));
      _relN.multiplyScalar(size);
      child.w.sub(applyInverseInertia(child, _relN, _turn));
      parent.w.add(applyInverseInertia(parent, _relN, _turn));
    }
  }

  /* ---------------------------------------------------------------- */
  /* Drawing                                                           */
  /* ---------------------------------------------------------------- */

  /**
   * Write the body into the rig. The group goes with the hips, so the mesh's
   * fixed cull sphere still covers a body that has fallen off something.
   */
  pose(bones: readonly THREE.Bone[], group: THREE.Object3D, offset: THREE.Vector3): void {
    const hips = this.parts[0]!;
    _origin.copy(hips.com).applyQuaternion(hips.q).negate().add(hips.x);
    _origin.y -= HIPS_ABOVE_ORIGIN;
    group.position.copy(_origin).add(offset);
    group.quaternion.identity();

    for (let i = 0; i < BODY_PARTS; i += 1) {
      const spec = PARTS[i]!;
      const bone = bones[spec.bone]!;
      if (spec.parent < 0) {
        bone.position.set(0, HIPS_ABOVE_ORIGIN, 0);
        bone.quaternion.copy(this.parts[i]!.q);
        continue;
      }
      _local.copy(this.parts[spec.parent]!.q);
      if (spec.via !== NO_BONE) _local.multiply(this.frozen.get(spec.via)!);
      bone.quaternion.copy(_local.conjugate()).multiply(this.parts[i]!.q);
    }

    // The rifle hangs off the hand bone but no longer moves with it.
    const hand = this.parts[HAND_R]!;
    const rifle = this.parts[RIFLE]!;
    const weapon = bones[B.weapon]!;
    _hand.copy(hand.com).applyQuaternion(hand.q).negate().add(hand.x);
    _bonePos.copy(rifle.com).applyQuaternion(rifle.q).negate().add(rifle.x);
    _inv.copy(hand.q).conjugate();
    weapon.position.copy(_bonePos).sub(_hand).applyQuaternion(_inv);
    weapon.quaternion.copy(_inv).multiply(rifle.q);
  }

  /** The widest joint gap and the furthest any limit is overrun, for the tests. */
  strain(): { gapM: number; overrunRad: number } {
    let gapM = 0;
    let overrunRad = 0;
    for (const joint of this.joints) {
      const parent = this.parts[joint.parent]!;
      const child = this.parts[joint.child]!;
      _anchor.copy(joint.anchorP).applyQuaternion(parent.q).add(parent.x);
      _jointC.copy(joint.anchorC).applyQuaternion(child.q).add(child.x);
      gapM = Math.max(gapM, _anchor.distanceTo(_jointC));
      _rel.copy(parent.q).conjugate().multiply(child.q);
      toConstraintSpace(joint, _rel, _swingTwist);
      if (clampSwingTwist(_swingTwist, joint.limit, _target)) {
        _target.multiply(_swingTwist.conjugate());
        overrunRad = Math.max(overrunRad, rotationVector(_target, _angular).length());
      }
    }
    return { gapM, overrunRad };
  }

  /** Lowest point of any contact sphere above the ground, for the tests. */
  clearance(): number {
    let lowest = Infinity;
    for (const part of this.parts) {
      for (const sphere of part.spheres) {
        _centre.copy(sphere).applyQuaternion(part.q).add(part.x);
        lowest = Math.min(
          lowest,
          _centre.y - part.sphereRadius - this.world.groundAt(_centre.x, _centre.z),
        );
      }
    }
    return lowest;
  }
}

/* ------------------------------------------------------------------ */
/* Swing and twist                                                     */
/* ------------------------------------------------------------------ */

function toConstraintSpace(
  joint: Joint,
  relative: THREE.Quaternion,
  out: THREE.Quaternion,
): void {
  out.copy(joint.frameP).conjugate().multiply(relative).multiply(joint.frameC);
  if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w);
}

/**
 * Half angles of the swing about `x` and `z` and the twist about `y`, for a
 * unit quaternion with `w >= 0`: `q = swing * twist`. Jolt twists about `x`;
 * every bone in this rig lies along `y`, so here it is `y`.
 */
function halfAngles(q: THREE.Quaternion, out: Float64Array): void {
  const s = Math.hypot(q.w, q.y);
  if (s < 1e-9) {
    out[0] = Math.atan2(q.x, 0);
    out[1] = Math.atan2(q.z, 0);
    out[2] = 0;
    return;
  }
  const ty = q.y / s;
  const tw = q.w / s;
  out[0] = Math.atan2(q.x * tw + q.z * ty, s);
  out[1] = Math.atan2(q.z * tw - q.x * ty, s);
  out[2] = Math.atan2(ty, tw);
}

const _half = new Float64Array(3);
const _twist = new THREE.Quaternion();

/** The nearest rotation inside the limits; false, and nothing written, if `q` is. */
function clampSwingTwist(
  q: THREE.Quaternion,
  limit: Float64Array,
  out: THREE.Quaternion,
): boolean {
  halfAngles(q, _half);
  let clamped = false;
  for (let i = 0; i < 3; i += 1) {
    const at = _half[i]!;
    const to = Math.min(limit[i * 2 + 1]!, Math.max(limit[i * 2]!, at));
    if (to !== at) {
      _half[i] = to;
      clamped = true;
    }
  }
  if (!clamped) return false;
  const x = _half[0]!;
  const z = _half[1]!;
  out
    .set(
      Math.sin(x) * Math.cos(z),
      0,
      Math.cos(x) * Math.sin(z),
      Math.cos(x) * Math.cos(z),
    )
    .normalize();
  out.multiply(_twist.set(0, Math.sin(_half[2]!), 0, Math.cos(_half[2]!)));
  return true;
}

/** A knee or elbow bent less than this has no plane of its own yet, radians. */
const HINGE_READABLE = 0.25;

/**
 * Give a joint its limits, wide enough to admit the pose it is in. A limit the
 * body starts outside of would snap it into shape on the first step.
 */
function fitLimits(joint: Joint): void {
  const { spec, limit } = joint;
  if (spec.hinge !== undefined) {
    toConstraintSpace(joint, joint.pose, _swingTwist);
    halfAngles(_swingTwist, _half);
    const bend = 2 * Math.hypot(_half[0]!, _half[1]!);
    const heading =
      bend > HINGE_READABLE ? Math.atan2(-_half[1]!, _half[0]!) : spec.hinge;
    joint.frameP.setFromAxisAngle(UP, heading);
    joint.frameC.setFromAxisAngle(UP, heading - 2 * _half[2]!);
  }
  toConstraintSpace(joint, joint.pose, _swingTwist);
  halfAngles(_swingTwist, _half);
  const ranges = [spec.x, spec.z, spec.twist];
  for (let i = 0; i < 3; i += 1) {
    limit[i * 2] = Math.min(ranges[i]![0] / 2, _half[i]! - 1e-4);
    limit[i * 2 + 1] = Math.max(ranges[i]![1] / 2, _half[i]! + 1e-4);
  }
}

/* ------------------------------------------------------------------ */
/* Spheres against boxes                                               */
/* ------------------------------------------------------------------ */

/** How deep a sphere is in a box, and the way out; 0 when it is clear. */
function sphereInBox(
  box: Collider,
  centre: THREE.Vector3,
  radius: number,
  normal: THREE.Vector3,
): number {
  if (
    centre.x + radius < box.min.x ||
    centre.x - radius > box.max.x ||
    centre.y + radius < box.min.y ||
    centre.y - radius > box.max.y ||
    centre.z + radius < box.min.z ||
    centre.z - radius > box.max.z
  ) {
    return 0;
  }
  const { axisX, axisY, axisZ, halfExtents: half } = box;
  const dx = centre.x - box.center.x;
  const dy = centre.y - box.center.y;
  const dz = centre.z - box.center.z;
  const x = dx * axisX.x + dy * axisX.y + dz * axisX.z;
  const y = dx * axisY.x + dy * axisY.y + dz * axisY.z;
  const z = dx * axisZ.x + dy * axisZ.y + dz * axisZ.z;
  const clamp = THREE.MathUtils.clamp;
  const ox = x - clamp(x, -half.x, half.x);
  const oy = y - clamp(y, -half.y, half.y);
  const oz = z - clamp(z, -half.z, half.z);
  const gap = Math.hypot(ox, oy, oz);
  if (gap >= radius) return 0;
  if (gap > 1e-6) {
    normal.set(0, 0, 0);
    normal.addScaledVector(axisX, ox / gap);
    normal.addScaledVector(axisY, oy / gap);
    normal.addScaledVector(axisZ, oz / gap);
    return radius - gap;
  }
  // The centre is inside: out through the nearest face.
  const fx = half.x - Math.abs(x);
  const fy = half.y - Math.abs(y);
  const fz = half.z - Math.abs(z);
  if (fy <= fx && fy <= fz) {
    normal.copy(axisY).multiplyScalar(y < 0 ? -1 : 1);
    return fy + radius;
  }
  if (fx <= fz) {
    normal.copy(axisX).multiplyScalar(x < 0 ? -1 : 1);
    return fx + radius;
  }
  normal.copy(axisZ).multiplyScalar(z < 0 ? -1 : 1);
  return fz + radius;
}
