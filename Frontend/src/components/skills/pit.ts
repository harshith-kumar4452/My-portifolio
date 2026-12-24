import RAPIER from "@dimforge/rapier3d";
import { MathUtils, Quaternion, Vector3 } from "three";
import { seeded } from "@/lib/mini/brain";

/** The physics of the skills playground. Nothing here draws, so it can be tested on its own. */
export const PX = 100; // screen pixels to one unit, at the depth where the pile lies
export const FOV = 22;
const STEP = 1 / 60;
const TOP_SPEED = 20;

// Balls in the pile touch the walls and each other. Balls called into line come forward out of the pile, so
// nothing is knocked about and nothing can land on them. On the way they touch nothing, and pass in front of
// one another; once there, they touch only the others in the line.
const groups = (own: number, touches: number[]) => ((1 << own) << 16) | touches.reduce((n, g) => n | (1 << g), 0);
const WALL = 0, PILE = 1, LINE = 2;
const IN_PILE = groups(PILE, [WALL, PILE]), ON_THE_WAY = groups(LINE, []), IN_LINE = groups(LINE, [LINE]);
const LANES = 4;

export type Size = { w: number; h: number };
export type Slot = { x: number; y: number }; // pixels from the top left of the stage

/** Everything that follows from the size of the stage. */
export function spaceFor({ w, h }: Size) {
  const r = MathUtils.clamp((w / PX) * 0.033, 0.25, 0.54);
  const eye = h / PX / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
  const front = r * 1.15, back = -r * 2.2;
  const near = (eye - front) / eye; // things at the front look larger, so they need a little less room
  return { w, h, r, eye, front, back, line: front + r * 1.25, floor: (-h / PX / 2) * near, side: (w / PX / 2) * near, top: h / PX / 2 };
}
export type Space = ReturnType<typeof spaceFor>;

type Ball = {
  id: string;
  body: RAPIER.RigidBody;
  shape: RAPIER.Collider;
  goal: Vector3 | null;
  lane: number;
  lined: boolean;
  was: { p: Vector3; q: Quaternion };
  /** Where to draw it: between the last two steps, so it is smooth on any screen. */
  p: Vector3;
  q: Quaternion;
};

export class Pit {
  readonly balls: Ball[];
  space: Space;
  private world: RAPIER.World;
  private walls: RAPIER.Collider[] = [];
  private held: { ball: Ball; at: Vector3 } | null = null;
  private spare = 0;

  constructor(ids: string[], size: Size) {
    this.space = spaceFor(size);
    this.world = new RAPIER.World({ x: 0, y: -15, z: 0 });
    this.world.timestep = STEP;
    this.build();
    const { r, side, top } = this.space, random = seeded(7);
    this.balls = ids.map((id, i) => {
      const p = new Vector3((random() * 1.8 - 0.9) * (side - r), top + 1 + i * r * 0.55, (random() - 0.5) * r);
      const q = new Quaternion(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinearDamping(0.3).setAngularDamping(1.5),
      );
      const shape = this.world.createCollider(RAPIER.ColliderDesc.ball(r).setFriction(0.7).setRestitution(0.38).setCollisionGroups(IN_PILE), body);
      return { id, body, shape, goal: null, lane: 0, lined: false, was: { p: p.clone(), q: q.clone() }, p, q };
    });
  }

  private build() {
    this.walls.forEach((w) => this.world.removeCollider(w, false));
    const { side, floor, front, back } = this.space;
    const mid = (front + back) / 2, deep = (front - back) / 2 + 4;
    this.walls = ([
      [side + 4, 2, deep, 0, floor - 2, mid],
      [2, 30, deep, side + 2, floor + 20, mid],
      [2, 30, deep, -side - 2, floor + 20, mid],
      [side + 4, 30, 2, 0, floor + 20, front + 2],
      [side + 4, 30, 2, 0, floor + 20, back - 2],
    ] as const).map(([a, b, c, x, y, z]) => this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setFriction(0.8).setRestitution(0.3).setCollisionGroups(groups(WALL, [PILE])),
    ));
  }

  resize(size: Size) {
    const before = this.space, seen = this.balls.map((b) => this.seen(b));
    this.space = spaceFor(size);
    this.build();
    this.balls.forEach((b, i) => {
      // The pile keeps its distance from the floor, and the line its distance from the top.
      const at = { x: (seen[i].x * size.w) / before.w, y: seen[i].y + (b.lined ? 0 : size.h - before.h) };
      b.p.copy(this.place(at, b.p.z));
      b.was.p.copy(b.p);
      b.body.setTranslation(b.p, true);
      b.shape.setRadius(this.space.r);
    });
  }

  /** A point on the stage as a point in the scene, at some depth. */
  place({ x, y }: Slot, z: number) {
    const { w, h, eye } = this.space;
    return new Vector3((x - w / 2) / PX, (h / 2 - y) / PX, 0).multiplyScalar((eye - z) / eye).setZ(z);
  }

  /** The other way round: where a ball appears on the stage. */
  seen(ball: Ball): Slot {
    const { w, h, eye } = this.space, near = eye / (eye - ball.p.z);
    return { x: w / 2 + ball.p.x * near * PX, y: h / 2 - ball.p.y * near * PX };
  }

  /** Calls some balls into line and sends the rest back to the pile. */
  call(slots: Map<string, Slot>) {
    let place = 0;
    for (const b of this.balls) {
      const slot = slots.get(b.id);
      b.goal = slot ? this.place(slot, this.space.line) : null;
      if (slot) {
        b.lined = true;
        b.lane = place++ % LANES;
        b.shape.setCollisionGroups(ON_THE_WAY);
      }
      b.body.setGravityScale(slot ? 0 : 1, false);
      b.body.wakeUp(); // the pile has to notice when something it was resting on has gone
    }
  }

  /** The ball at a point on the stage, or nothing. */
  pick(at: Slot) {
    const from = new Vector3(0, 0, this.space.eye), along = this.place(at, 0).sub(from).normalize();
    let best: Ball | null = null, nearest = Infinity;
    for (const b of this.balls) {
      const to = b.p.clone().sub(from), t = to.dot(along), miss = to.lengthSq() - t * t;
      if (miss < this.space.r ** 2 && t < nearest) { best = b; nearest = t; }
    }
    return best;
  }

  hold(ball: Ball, at: Slot) {
    this.held ??= { ball, at: new Vector3() };
    if (ball.lined) ball.shape.setCollisionGroups(IN_LINE); // it can push its neighbours about
    const { r, side, floor, top, line } = this.space;
    this.held.at.copy(this.place(at, ball.lined ? line : 0));
    this.held.at.x = MathUtils.clamp(this.held.at.x, -side + r, side - r);
    this.held.at.y = MathUtils.clamp(this.held.at.y, floor + r, top - r);
    ball.body.wakeUp();
  }

  letGo() {
    if (this.held?.ball.goal) this.held.ball.shape.setCollisionGroups(ON_THE_WAY);
    this.held = null;
  }

  get resting() { return !this.held && this.balls.every((b) => b.body.isSleeping()); }

  advance(seconds: number) {
    this.spare = Math.min(this.spare + seconds, 0.1);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      for (const b of this.balls) {
        b.was.p.copy(b.body.translation() as Vector3);
        b.was.q.copy(b.body.rotation() as Quaternion);
      }
      this.steer();
      this.world.step();
    }
    const k = this.spare / STEP;
    for (const b of this.balls) {
      b.p.copy(b.was.p).lerp(b.body.translation() as Vector3, k);
      b.q.copy(b.was.q).slerp(turn.copy(b.body.rotation() as Quaternion), k);
    }
  }

  private steer() {
    const { r, front, top } = this.space;
    for (const b of this.balls) {
      const inHand = this.held?.ball === b;
      if (b.body.isSleeping() && !inHand) continue;
      const p = b.body.translation(), v = b.body.linvel();
      const goal = inHand ? this.held!.at : b.goal;
      if (!goal) {
        // Sent back from the line: between the walls first, then part of the pile again.
        if (b.lined && p.z < front - r) { b.lined = false; b.shape.setCollisionGroups(IN_PILE); }
        else if (b.lined) b.body.setLinvel({ x: v.x, y: v.y, z: -4 - p.z * 3 }, true);
        // The top of the stage is a ceiling for anything thrown at it, but not for balls still dropping in.
        else if (p.y > top - r && v.y > 0) b.body.setLinvel({ x: v.x, y: v.y * -0.45, z: v.z }, true);
        continue;
      }
      push.set(goal.x - p.x, goal.y - p.y, 0);
      const across = push.length();
      push.z = goal.z - p.z + (inHand ? 0 : b.lane * 2.05 * r * MathUtils.clamp(across / r - 1, 0, 1));
      const far = push.length();
      if (far < r * 0.1 && b.lined && !inHand) b.shape.setCollisionGroups(IN_LINE);
      push.multiplyScalar(inHand ? 16 : 3.8).clampLength(0, TOP_SPEED);
      upright(turn.copy(b.body.rotation() as Quaternion));
      // Once it has arrived it is left alone, so it can go to sleep.
      if (!inHand && far < 0.006 && spin.length() < 0.03) continue;
      const ease = inHand ? 0.5 : 0.16, w = b.body.angvel();
      b.body.setLinvel({ x: v.x + (push.x - v.x) * ease, y: v.y + (push.y - v.y) * ease, z: v.z + (push.z - v.z) * ease }, true);
      b.body.setAngvel({ x: w.x + (spin.x - w.x) * ease, y: w.y + (spin.y - w.y) * ease, z: w.z + (spin.z - w.z) * ease }, true);
    }
  }

  close() { this.world.free(); }
}

const push = new Vector3(), spin = new Vector3(), turn = new Quaternion(), best = new Quaternion();
/** The four ways a ball can show a logo the right way up. */
const UPRIGHT = [0, 1, 2, 3].map((i) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (i * Math.PI) / 2));

/** The spin that brings the nearest logo round to face the visitor, left in `spin`. */
function upright(q: Quaternion) {
  best.copy(UPRIGHT.reduce((a, b) => (Math.abs(b.dot(q)) > Math.abs(a.dot(q)) ? b : a)));
  best.multiply(q.invert());
  if (best.w < 0) best.set(-best.x, -best.y, -best.z, -best.w);
  const angle = 2 * Math.acos(Math.min(1, best.w));
  spin.set(best.x, best.y, best.z);
  if (angle > 1e-4) spin.normalize().multiplyScalar(angle * 7);
  else spin.set(0, 0, 0);
}
