import {
  AnimationMixer, LoopOnce, LoopRepeat, MathUtils, Matrix4, Quaternion, SkinnedMesh, Vector3,
  type AnimationAction, type AnimationClip, type Group, type Object3D,
} from "three";
import { Face } from "./face";
import { KEYS, SCREENS, SEAT, type Act, type Mark, type V3 } from "./plan";
import { turnBy, Walker } from "./walker";

const { clamp, damp, smoothstep } = MathUtils;
const UP = new Vector3(0, 1, 0);
const LEGS = /^(root|pelvis|thigh|calf|foot|ball)/;
/** Bones that are turned by code after the clip has set them. */
const GUIDED = /^(spine_03|neck_01|head|(upperarm|lowerarm|(index|middle|ring|pinky)_0[12])_[lr])$/;

/** How far his hips are behind the point between his feet when he sits, and how fast the walking clip really goes. */
const HIPS = 0.33;
const STRIDE = 0.93;

/** Where he should be and what he should do there. No mark means at his desk. */
export type Goal = { mark?: Mark; act: Act; /** What he shows or presents. */ show?: V3 | null };

type Layer = { now: AnimationAction | null; name: string };

/**
 * The person in the room. He is given a goal and gets there by himself: up from the chair, across the floor, and back
 * to his desk. His legs and his upper body are separate layers, so he can talk while he walks.
 */
export class Person {
  readonly walker: Walker;
  readonly face: Face;
  /** True while a voice line plays. */
  talking = false;
  /** He has seen the visitor. Until then he only works. */
  noticed = false;
  private mixer: AnimationMixer;
  private clips = new Map<string, AnimationClip>();
  private actions = new Map<string, AnimationAction>();
  private legs: Layer = { now: null, name: "" };
  private body: Layer = { now: null, name: "" };
  private bones: Record<string, Object3D> = {};
  private rest = new Map<Object3D, Quaternion>();
  private clean = new Map<Object3D, Quaternion>();
  private goal: Goal = { act: "type" };
  private pose: "seated" | "rising" | "standing" | "sitting" = "seated";
  private until = 0;
  private time = 0;
  /** The way he and his chair face while he sits. */
  private seat = SEAT.desk;
  private typing = 1;
  private reach = 0;
  private aim = new Vector3();
  private look = new Vector3(SCREENS[0], SCREENS[1], SCREENS[2]);
  private keys = { at: 0, side: 0, hits: [0, 0, 0, 0, 0, 0, 0, 0] };
  private glance = { at: 3, x: 0, y: 0 };
  private m = new Matrix4();
  private q = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];
  private v = Array.from({ length: 8 }, () => new Vector3());

  constructor(readonly model: Group, clips: AnimationClip[], private chair: Object3D | null) {
    this.mixer = new AnimationMixer(model);
    model.traverse((o) => {
      if (o.name && !this.bones[o.name]) this.bones[o.name] = o;
      if (o instanceof SkinnedMesh) { o.frustumCulled = false; o.castShadow = true; }
      if (!(o as { isBone?: boolean }).isBone) return;
      this.rest.set(o, o.quaternion.clone());
      if (GUIDED.test(o.name)) this.clean.set(o, o.quaternion.clone());
    });
    this.face = new Face(model);
    for (const c of clips) for (const part of ["legs", "body"] as const) {
      const clip = c.clone();
      clip.tracks = c.tracks.filter((t) => LEGS.test(t.name) === (part === "legs"));
      this.clips.set(`${c.name}:${part}`, clip);
    }
    this.walker = new Walker({ x: 0, z: 0, yaw: 0 });
    this.sit(SEAT.desk);
    this.play("legs", "sitting-idle", 0);
    this.play("body", "sitting-idle", 0);
  }

  /** Whether he is where he was sent, and free to talk with his hands. */
  get there() { return this.pose === (this.goal.mark ? "standing" : "seated") && (this.pose === "seated" || this.walker.left < 0.3); }
  get seated() { return this.pose === "seated"; }
  get position() { return this.model.position; }

  go(goal: Goal) {
    this.goal = goal;
    if (goal.mark && this.pose === "standing") this.walker.to(goal.mark);
  }

  /** At once, for when nobody can see it, or for a visitor who asked for less motion. */
  put(goal: Goal) {
    this.goal = goal;
    if (goal.mark) { this.pose = "standing"; this.walker.place(goal.mark); this.typing = 0; }
    else { this.pose = "seated"; this.sit(this.facing(goal)); this.typing = goal.act === "type" ? 1 : 0; }
    const stand = this.pose === "standing";
    this.play("legs", stand ? "idle-subtle" : "sitting-idle", 0);
    this.play("body", stand ? "idle-subtle" : "sitting-idle", 0);
  }

  /** Shortens a way that is out of sight: he is in his chair, or a step or two from where he is going. */
  hasten(steps = 1.3) {
    const { mark } = this.goal;
    if (!mark) return this.put(this.goal);
    if (this.pose !== "standing") { this.pose = "standing"; this.walker.place({ ...this.front(), yaw: SEAT.out }); this.typing = 0; }
    this.walker.to(mark);
    this.walker.skip(steps);
  }

  private facing(goal: Goal) { return goal.act === "type" ? SEAT.desk : SEAT.out + 0.28; }
  private front() { return { x: SEAT.x + Math.sin(SEAT.out) * HIPS, z: SEAT.z + Math.cos(SEAT.out) * HIPS }; }
  /** Turns him about the axis of the chair, not about his own feet. */
  private sit(yaw: number) {
    this.seat = yaw;
    this.model.position.set(SEAT.x + Math.sin(yaw) * HIPS, 0, SEAT.z + Math.cos(yaw) * HIPS);
    this.model.rotation.y = yaw;
  }

  private play(part: "legs" | "body", name: string, fade = 0.3, once = false, rate = 1) {
    const layer = this[part];
    if (layer.name === name) { if (layer.now) layer.now.timeScale = rate; return layer.now; }
    const clip = this.clips.get(`${name}:${part}`);
    if (!clip) return layer.now;
    const key = `${name}:${part}`, next = this.actions.get(key) ?? this.mixer.clipAction(clip);
    this.actions.set(key, next);
    next.reset().setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    next.timeScale = rate;
    next.setEffectiveWeight(1).play();
    if (layer.now && fade) next.crossFadeFrom(layer.now, fade, false);
    else layer.now?.stop();
    layer.now = next;
    layer.name = name;
    return next;
  }

  /** Both halves together, from the same instant. */
  private both(name: string, fade = 0.3, once = false, rate = 1) {
    this.play("legs", name, fade, once, rate);
    this.play("body", name, fade, once, rate);
    return (this.clips.get(`${name}:legs`)?.duration ?? 1) / rate;
  }

  update(dt: number, eye: Vector3) {
    this.time += dt;
    this.decide(dt);
    // The mixer writes only values that changed, so last frame's turns are taken back first or they would pile up.
    this.clean.forEach((q, bone) => bone.quaternion.copy(q));
    this.mixer.update(dt);
    this.clean.forEach((q, bone) => q.copy(bone.quaternion));
    this.model.updateMatrixWorld(true);
    this.attend(dt, eye);
    this.hands(dt);
    this.face.update(dt, this.talking);
  }

  private decide(dt: number) {
    const { goal, walker } = this;
    if (this.pose === "seated") {
      const want = goal.mark ? SEAT.out : this.facing(goal), off = turnBy(this.seat, want);
      this.typing = damp(this.typing, goal.act === "type" && !goal.mark && Math.abs(off) < 0.12 ? 1 : 0, 6, dt);
      // Hands off the keys first, then the chair turns.
      if (this.typing < 0.35 || Math.abs(off) < 0.12) this.sit(this.seat + clamp(off * 3.2, -2.3, 2.3) * dt);
      this.play("legs", "sitting-idle", 0.4);
      this.play("body", this.talking && !goal.mark ? "sitting-talking" : "sitting-idle", 0.5);
      if (goal.mark && Math.abs(off) < 0.09) {
        this.pose = "rising";
        this.until = this.time + this.both("sitting-exit", 0.2, true, 1.05) - 0.12;
      }
      if (this.chair) { this.chair.position.set(SEAT.x, 0, SEAT.z); this.chair.rotation.y = this.seat; }
      return;
    }
    if (this.pose === "rising") {
      this.push(1 - (this.until - this.time) / 1.1);
      if (this.time < this.until) return;
      this.pose = "standing";
      walker.place({ x: this.model.position.x, z: this.model.position.z, yaw: this.seat });
      if (goal.mark) walker.to(goal.mark);
    }
    if (this.pose === "sitting") {
      this.push((this.until - this.time) / 1.4);
      if (this.time < this.until) return;
      this.pose = "seated";
      return;
    }
    // On his feet.
    const seat = { ...this.front(), yaw: SEAT.out };
    if (!goal.mark) walker.to(seat);
    walker.step(dt, walker.left > 3 ? 1.35 : 1);
    this.model.position.set(walker.x, 0, walker.z);
    this.model.rotation.y = walker.yaw;
    if (!goal.mark && walker.arrived) {
      this.pose = "sitting";
      this.sit(SEAT.out);
      this.until = this.time + this.both("sitting-enter", 0.25, true, 1.1) - 0.1;
      return;
    }
    const moving = walker.speed > 0.1, spin = Math.abs(walker.turning) > 0.5;
    if (moving || spin) this.play("legs", "walk-relaxed", 0.28, false, moving ? Math.max(0.55, walker.speed / STRIDE) : 0.8);
    else this.play("legs", this.talking ? "idle-talking" : "idle-subtle", 0.35);
    this.play("body", this.talking && walker.left < 1.2 ? "idle-talking" : moving ? "walk-relaxed" : goal.act === "talk" ? "idle-listening" : "idle-subtle", 0.45, false, moving && !this.talking ? Math.max(0.55, walker.speed / STRIDE) : 1);
  }

  /** The chair rolls back a little as he gets up, and comes forward again when he sits down. */
  private push(t: number) {
    if (!this.chair) return;
    const by = smoothstep(t, 0.1, 0.9) * 0.24;
    this.chair.position.set(SEAT.x - Math.sin(SEAT.out) * by, 0, SEAT.z - Math.cos(SEAT.out) * by);
    this.chair.rotation.y = SEAT.out;
  }

  /** His eyes go first, his head follows, and his back helps a little. */
  private attend(dt: number, eye: Vector3) {
    const { goal } = this, { head, neck_01, spine_03 } = this.bones, [dir, side, at] = this.v;
    if (!head || !neck_01) return;
    this.glance.at -= dt;
    if (this.glance.at < 0) this.glance = { at: 1.6 + Math.random() * 3, x: (Math.random() - 0.5) * 0.12, y: (Math.random() - 0.5) * 0.08 };
    const working = this.typing > 0.4;
    if (working) at.set(SCREENS[0] + this.glance.x * 4, SCREENS[1] + this.glance.y * 2, SCREENS[2]);
    else if (goal.show && this.reach > 0.3 && (this.time % 7) < 2.6) at.set(...goal.show);
    else if (this.walker.left > 1.6 && this.pose === "standing") at.set(this.model.position.x + Math.sin(this.walker.yaw) * 3, 1.5, this.model.position.z + Math.cos(this.walker.yaw) * 3);
    else at.copy(eye);
    this.look.lerp(at, 1 - Math.exp(-dt * 5));
    head.getWorldPosition(dir);
    dir.subVectors(this.look, dir);
    const yaw = clamp(turnBy(this.model.rotation.y, Math.atan2(dir.x, dir.z)), -1.25, 1.25), pitch = clamp(-Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), -0.45, 0.5);
    side.set(Math.cos(this.model.rotation.y), 0, -Math.sin(this.model.rotation.y));
    this.turn(spine_03, yaw * 0.18, 0, side);
    this.turn(neck_01, yaw * 0.32, pitch * 0.35, side);
    this.turn(head, yaw * 0.42, pitch * 0.5, side);
    this.face.gaze(yaw * 0.12 + this.glance.x, pitch * 0.15 + this.glance.y);
  }

  /** Turns a bone about the room's own upright and his side, on top of what the clip does. */
  private turn(bone: Object3D | undefined, yaw: number, pitch: number, side: Vector3) {
    if (!bone?.parent) return;
    const [world, parent, a, b] = this.q;
    bone.parent.getWorldQuaternion(parent);
    world.setFromAxisAngle(UP, yaw).multiply(a.setFromAxisAngle(side, pitch));
    b.copy(parent).invert().multiply(world).multiply(parent);
    bone.quaternion.premultiply(b);
    bone.updateMatrixWorld(true);
  }

  private hands(dt: number) {
    const { goal } = this;
    // Pointing: the arm on the side of the thing.
    const showing = !!goal.show && this.there && this.walker.speed < 0.2 && this.pose === "standing" && (goal.act === "show" || goal.act === "present");
    this.reach = damp(this.reach, showing ? 1 : 0, 3.2, dt);
    if (this.reach > 0.01 && goal.show) {
      const [, , , target, shoulder] = this.v;
      this.aim.lerp(target.set(...goal.show), this.reach < 0.05 ? 1 : 1 - Math.exp(-dt * 4));
      const right = turnBy(this.model.rotation.y, Math.atan2(this.aim.x - this.model.position.x, this.aim.z - this.model.position.z)) < 0, s = right ? "r" : "l";
      const upper = this.bones[`upperarm_${s}`];
      if (upper) {
        upper.getWorldPosition(shoulder);
        target.subVectors(this.aim, shoulder).normalize();
        target.y = clamp(target.y, -0.45, 0.3);
        target.normalize().multiplyScalar(0.5).add(shoulder);
        this.arm(s, target, this.reach * 0.92);
      }
    }
    if (this.typing > 0.01) this.type(dt);
  }

  private type(dt: number) {
    const { keys } = this;
    keys.at -= dt;
    if (keys.at < 0) {
      // Bursts of keys, then a moment to read.
      keys.hits[Math.floor(Math.random() * 8)] = 1;
      keys.at = Math.random() < 0.07 ? 0.5 + Math.random() * 1.2 : 0.07 + Math.random() * 0.12;
    }
    for (let i = 0; i < 8; i++) keys.hits[i] = Math.max(0, keys.hits[i] - dt * 7);
    const [, , , target] = this.v;
    for (const s of ["l", "r"] as const) {
      const k = s === "l" ? -1 : 1, busy = keys.hits[s === "l" ? 0 : 4] * 0.004;
      target.set(KEYS[0] + k * 0.105 + Math.sin(this.time * 1.7 + k) * 0.012, KEYS[1] + 0.062 - busy, KEYS[2] + 0.125);
      this.arm(s, target, this.typing);
      ["index", "middle", "ring", "pinky"].forEach((f, i) => this.curl(`${f}_01_${s}`, `${f}_02_${s}`, (0.34 + keys.hits[(s === "l" ? 0 : 4) + i] * 0.28) * this.typing));
    }
  }

  private curl(a: string, b: string, by: number) {
    const [turn] = this.q;
    for (const [name, amount] of [[a, by], [b, by * 0.8]] as const) {
      const bone = this.bones[name], rest = bone && this.rest.get(bone);
      if (!bone || !rest) continue;
      bone.quaternion.copy(rest).multiply(turn.setFromAxisAngle(this.v[5].set(1, 0, 0), by ? amount : 0));
    }
  }

  /** Bends shoulder and elbow so that the wrist is at `target`; the elbow hangs down and out. */
  private arm(s: "l" | "r", target: Vector3, weight: number) {
    const upper = this.bones[`upperarm_${s}`], lower = this.bones[`lowerarm_${s}`], hand = this.bones[`hand_${s}`];
    if (!upper?.parent || !lower || !hand) return;
    const [a, b, c, , , pole, want, bend] = this.v;
    upper.updateWorldMatrix(true, true);
    upper.getWorldPosition(a); lower.getWorldPosition(b); hand.getWorldPosition(c);
    const goal = want.copy(c).lerp(target, weight), l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    const reach = clamp(a.distanceTo(goal), 0.05, (l1 + l2) * 0.995), along = goal.clone().sub(a).normalize();
    const yaw = this.model.rotation.y, out = s === "l" ? 1 : -1;
    pole.set(Math.cos(yaw) * out * 0.45, -1, -Math.sin(yaw) * out * 0.45);
    bend.copy(pole).addScaledVector(along, -pole.dot(along)).normalize();
    // The elbow keeps the bend of the clip while the arm is only partly guided.
    const natural = b.clone().sub(a); natural.addScaledVector(along, -natural.dot(along));
    if (natural.lengthSq() > 1e-5) bend.lerp(natural.normalize(), 1 - weight).normalize();
    const cos = clamp((l1 * l1 + reach * reach - l2 * l2) / (2 * l1 * reach), -1, 1), sin = Math.sqrt(1 - cos * cos);
    const elbow = a.clone().addScaledVector(along, l1 * cos).addScaledVector(bend, l1 * sin), wrist = a.clone().addScaledVector(along, reach);
    this.swing(upper, b.clone().sub(a), elbow.clone().sub(a));
    lower.getWorldPosition(b); hand.getWorldPosition(c);
    this.swing(lower, c.clone().sub(b), wrist.sub(b));
  }

  private swing(bone: Object3D, from: Vector3, to: Vector3) {
    const [parent, q] = this.q;
    bone.parent!.getWorldQuaternion(parent);
    q.setFromUnitVectors(from.normalize(), to.normalize());
    bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
    bone.updateMatrixWorld(true);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
  }
}
