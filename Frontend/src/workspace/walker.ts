import type { Mark } from "./plan";

const TURN = Math.PI * 2;
/** The short way round from one direction to another, in radians. */
export const turnBy = (from: number, to: number) => { const d = (((to - from) % TURN) + TURN) % TURN; return d > Math.PI ? d - TURN : d; };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type P = { x: number; z: number };

/**
 * Walks someone across the floor the way people walk: they turn while they set off, speed up, slow down before they
 * arrive and end up facing the way they meant to. He follows a curve that leaves in his direction and arrives in the mark's.
 */
export class Walker {
  x: number; z: number; yaw: number;
  /** Metres a second, and radians a second while turning on the spot. */
  speed = 0; turning = 0;
  private goal: Mark;
  private path: P[] = [];
  private done = 0;
  private length = 0;
  constructor(at: Mark, private pace = 0.98) {
    ({ x: this.x, z: this.z, yaw: this.yaw } = at);
    this.goal = { ...at };
  }

  get left() { return Math.max(0, this.length - this.done); }
  get arrived() { return this.left < 0.02 && Math.abs(turnBy(this.yaw, this.goal.yaw)) < 0.06; }

  to(goal: Mark) {
    if (goal.x === this.goal.x && goal.z === this.goal.z && goal.yaw === this.goal.yaw) return;
    this.goal = { ...goal };
    const far = Math.hypot(goal.x - this.x, goal.z - this.z);
    if (far < 0.12) { this.path = []; this.done = this.length = 0; return; }
    const way = Math.atan2(goal.x - this.x, goal.z - this.z);
    // How much of each end is spent turning. Someone who has to turn round does so on the spot, not in a wide bow.
    const out = far * 0.34 * Math.max(0, Math.cos(turnBy(this.yaw, way))), into = Math.min(0.55, far * 0.3) * (0.35 + 0.65 * Math.max(0, Math.cos(turnBy(way, goal.yaw))));
    const a = { x: this.x, z: this.z }, d = { x: goal.x, z: goal.z };
    const b = { x: a.x + Math.sin(this.yaw) * out, z: a.z + Math.cos(this.yaw) * out }, c = { x: d.x - Math.sin(goal.yaw) * into, z: d.z - Math.cos(goal.yaw) * into };
    this.path = Array.from({ length: 33 }, (_, i) => {
      const t = i / 32, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return { x: a.x * k[0] + b.x * k[1] + c.x * k[2] + d.x * k[3], z: a.z * k[0] + b.z * k[1] + c.z * k[2] + d.z * k[3] };
    });
    this.done = 0;
    this.length = this.path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - this.path[i].x, p.z - this.path[i].z), 0);
  }

  /** Puts him straight onto a mark, or somewhere along his way, when nobody can see it happen. */
  place(at: Mark) { Object.assign(this, { x: at.x, z: at.z, yaw: at.yaw, speed: 0, turning: 0, path: [], done: 0, length: 0 }); this.goal = { ...at }; }
  skip(until: number) {
    if (this.left <= until) return;
    this.done = this.length - until;
    const p = this.along(this.done), ahead = this.along(this.done + 0.1);
    this.x = p.x; this.z = p.z; this.yaw = Math.atan2(ahead.x - p.x, ahead.z - p.z); this.speed = this.pace;
  }

  private along(at: number): P {
    let left = clamp(at, 0, this.length);
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1], b = this.path[i], step = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= step || i === this.path.length - 1) { const t = step ? Math.min(1, left / step) : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
      left -= step;
    }
    return { x: this.x, z: this.z };
  }

  step(dt: number, hurry = 1) {
    const { left } = this, before = this.yaw;
    if (left > 0.02) {
      const ahead = this.along(this.done + Math.min(0.28, left)), way = Math.atan2(ahead.x - this.x, ahead.z - this.z), off = turnBy(this.yaw, way);
      // Slower while he still faces another way, and in time to stop.
      const want = Math.min(this.pace * hurry * clamp(Math.cos(off) * 1.25, 0, 1), Math.sqrt(2 * 0.9 * left) + 0.05);
      this.speed += clamp(want - this.speed, -2.6 * dt, 1.7 * dt);
      this.done = Math.min(this.length, this.done + this.speed * dt);
      const p = this.along(this.done);
      this.x = p.x; this.z = p.z;
      this.yaw += clamp(off, -3.4 * dt, 3.4 * dt) * clamp(0.35 + Math.abs(off) * 1.6, 0, 1);
    } else {
      this.done = this.length;
      this.speed = Math.max(0, this.speed - 3 * dt);
      const off = turnBy(this.yaw, this.goal.yaw);
      this.yaw += clamp(off * 4 * dt, -2.4 * dt, 2.4 * dt);
    }
    this.turning = dt ? turnBy(before, this.yaw) / dt : 0;
  }
}
