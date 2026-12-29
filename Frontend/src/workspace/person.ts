import {
  AnimationMixer, LoopOnce, LoopRepeat, MathUtils, Quaternion, SkinnedMesh, Vector3,
  type AnimationAction, type AnimationClip, type Object3D,
} from "three";
import { CHAIR, CLIPS, SPEED, type ClipName } from "@/lib/mini/clips";
import { Face, shape, type FaceName } from "@/lib/mini/face";
import { PROPS, wardrobe, type Look } from "@/lib/mini/look";
import type { Speech } from "@/lib/voice/take";
import { LOUNGE, SCREENS, SEAT, type Act, type Mark, type V3 } from "./plan";
import { turnBy, Walker } from "./walker";

const { clamp, damp, smoothstep } = MathUtils;
const UP = new Vector3(0, 1, 0);
/** Metres in one figure unit: as large as the chair needs him to be. */
export const SIZE = SEAT.height / CHAIR.chair;
/** How far in front of the middle of the chair he sits, so that his legs hang over its edge. */
const FORE = 0.06;
const LEGS = /^(Root|Hips|Leg|Knee|Foot|Toe)/;
/** Bones that are turned by code after the clip has set them. */
const GUIDED = ["Chest", "Neck", "Head", "ArmL", "ArmR", "ElbowL", "ElbowR"];
/** What he may do while a visitor reads, so that he never just stands there. */
const PASTIMES: ClipName[] = ["nod", "think", "watch", "nod", "stretch"];

/** Where he should be and what he should do there. No mark means at his desk. */
export type Goal = { lounge?: boolean; mark?: Mark; act: Act; /** What he shows or presents. */ show?: V3 | null; /** What he does once when he gets there. */ hello?: ClipName };
type Part = "legs" | "body";
type Layer = { now: AnimationAction | null; name: ClipName | null };

/**
 * Mini Harshith in his room. He is given a goal and gets there by himself: off the chair, across the floor, and back to
 * his desk. His legs and his upper body are separate layers, so he can point or talk whatever his feet are doing.
 */
export class Person {
  readonly walker = new Walker({ x: 0, z: 0, yaw: 0 });
  readonly face: Face;
  /** True while he says something. */
  private talking = false;
  private stress = 0;
  /** Something that moves and that he follows with his eyes, such as a paper on its way into the jar. */
  watching: Vector3 | null = null;
  private mixer: AnimationMixer;
  private clips = new Map<string, AnimationClip>();
  private layers: Record<Part, Layer> = { legs: { now: null, name: null }, body: { now: null, name: null } };
  private bones = new Map<string, Object3D>();
  private clean = new Map<Object3D, Quaternion>();
  private hair: SkinnedMesh[] = [];
  private head = 1;
  private goal: Goal = { act: "type" };
  private pose: "seated" | "rising" | "standing" | "sitting" = "seated";
  private time = 0;
  /** The way he and his chair face while he sits. */
  private seat = SEAT.desk;
  private atWindow = false;
  private get chairSite() { return this.atWindow ? LOUNGE : SEAT; }
  private get leaving() { return !!this.goal.mark || this.atWindow !== !!this.goal.lounge; }
  private look = new Vector3(...SCREENS);
  private eyes = { yaw: 0, pitch: 0 };
  private glance = { at: 3, x: 0, y: 0 };
  /** What his hands are busy with, until when, and when they will be again. */
  private hands: { name: ClipName | null; until: number; next: number; met: boolean } = { name: null, until: 0, next: 0, met: false };
  /** While he works he looks round now and then to whoever has come in. */
  private visitor = { at: 2.4, until: 0 };
  /** How far a pointing arm has turned from where the clip holds it to what he means. */
  private reach = 0;
  private aim = new Vector3();
  private q = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];
  private v = Array.from({ length: 5 }, () => new Vector3());

  constructor(readonly model: Object3D, clips: AnimationClip[], private chair: Object3D | null) {
    model.scale.setScalar(SIZE);
    model.traverse((o) => {
      if (o.name && !this.bones.has(o.name)) this.bones.set(o.name, o);
      if (!(o instanceof SkinnedMesh)) return;
      o.frustumCulled = false; // bounds are those of the rest pose
      if (o.morphTargetDictionary?.Lift !== undefined) this.hair.push(o);
    });
    for (const name of GUIDED) { const b = this.bones.get(name); if (b) this.clean.set(b, b.quaternion.clone()); }
    this.face = new Face(model);
    this.mixer = new AnimationMixer(model);
    for (const c of clips) for (const part of ["legs", "body"] as const) {
      const clip = c.clone();
      clip.tracks = c.tracks.filter((t) => LEGS.test(t.name) === (part === "legs"));
      this.clips.set(`${c.name}:${part}`, clip);
    }
    this.sit(SEAT.desk);
    this.both("desk", 0);
  }

  /** Clothes and hair. His backpack stays off in here, and what he plays with elsewhere is put away. */
  wear(look: Look) {
    for (const [name, on] of Object.entries({ ...wardrobe(look), ...Object.fromEntries(Object.keys(PROPS).map((p) => [p, false])), Backpack: false })) {
      const piece = this.bones.get(name);
      if (piece) piece.visible = on;
    }
    this.head = look.head;
    this.face.rest(look.expression);
    shape(this.hair, { Lift: look.lift, Sweep: look.sweep });
  }

  /** Whether he is where he was sent. */
  get there() { return (this.pose !== "seated" || !this.leaving) && this.pose === (this.goal.mark ? "standing" : "seated") && (this.pose === "seated" || this.walker.left < 0.3); }
  get seated() { return this.pose === "seated"; }
  get position() { return this.model.position; }
  /** The height of the top of his hair, and how far he reaches to either side, in metres. */
  get top() { return (this.pose === "seated" ? 1.69 : 1.75) * SIZE; }
  readonly half = 0.24 * SIZE;

  go(goal: Goal) {
    const { mark, show } = this.goal, same = mark === goal.mark && this.goal.act === goal.act;
    this.goal = goal;
    if (!same || show !== goal.show) { this.hands.name = null; this.hands.next = 0; }
    if (!same) this.hands.met = false;
    if (goal.mark && this.pose === "standing") this.walker.to(goal.mark);
  }

  /**
   * What he is saying at this moment, or null. His mouth and brows follow it, his head nods along, and he turns to the
   * visitor for it. Where the voice comes from makes no difference to him.
   */
  speak(now: Speech | null) {
    const { face, hands, goal } = this;
    // The first words of a greeting go with a wave.
    if (now && !this.talking && (goal.act === "type" || goal.hello === "wave") && hands.name !== "wave") { hands.name = "wave"; hands.until = this.time + CLIPS.wave.seconds; hands.met = true; }
    // After the last one he does not turn away at once.
    if (!now && this.talking) { hands.next = Math.max(hands.next, this.time + 2); this.visitor.until = Math.max(this.visitor.until, this.time + 1.6); }
    this.talking = !!now;
    this.stress = now?.beat ?? 0;
    face.mouth = now?.mouth ?? {};
    face.stress = this.stress;
  }

  /** Does something with his hands now, whatever they were busy with. */
  gesture(name: ClipName) { const { hands, time } = this; hands.name = name; hands.until = time + CLIPS[name].seconds; hands.next = hands.until + 2.5; }

  /** At once, for when nobody can see it. For a still picture he looks at the visitor, even from his desk. */
  put(goal: Goal, still = false) {
    this.goal = goal;
    this.hands = { name: null, until: 0, next: 0, met: false };
    if (goal.mark) { this.pose = "standing"; this.walker.place(goal.mark); this.both("idle", 0); return; }
    this.atWindow = !!goal.lounge;
    this.visitor = { at: this.time + 2.4, until: still ? Infinity : 0 };
    this.pose = "seated";
    this.sit(this.facing());
    this.both(this.busy ? "desk" : "chair", 0);
  }

  /** Shortens a way that is out of sight: he is in his chair, or a step or two from where he is going. */
  hasten(steps = 1.3) {
    const { mark } = this.goal;
    if (!mark) return this.put(this.goal);
    if (this.pose !== "standing") { this.pose = "standing"; this.walker.place(this.front()); }
    this.walker.to(mark);
    this.walker.skip(steps);
  }

  /** At his keys, and not looking round at somebody. */
  private get busy() { return !this.goal.mark && this.goal.act === "type" && !this.talking && this.time >= this.visitor.until; }
  private facing() { return this.atWindow || this.leaving ? this.chairSite.out : this.busy ? SEAT.desk : this.goal.act === "type" ? SEAT.hello : SEAT.talk; }
  private front(site = this.chairSite): Mark {
    const far = FORE + CHAIR.slide * SIZE;
    return { x: site.x + Math.sin(site.out) * far, z: site.z + Math.cos(site.out) * far, yaw: site.out };
  }
  /** Turns him about the axis of the chair, not about his own feet. `ahead` is how far he has moved off the seat. */
  private sit(yaw: number, ahead = 0) {
    this.seat = yaw;
    const far = FORE + ahead * CHAIR.slide * SIZE;
    this.model.position.set(this.chairSite.x + Math.sin(yaw) * far, 0, this.chairSite.z + Math.cos(yaw) * far);
    this.model.rotation.y = yaw;
  }

  private play(part: Part, name: ClipName, fade = 0.3, rate = 1) {
    const layer = this.layers[part], other = this.layers[part === "legs" ? "body" : "legs"], clip = this.clips.get(`${name}:${part}`);
    if (layer.name === name || !clip) { layer.now?.setEffectiveTimeScale(rate); return; }
    const next = this.mixer.clipAction(clip), { loop } = CLIPS[name];
    next.reset().setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
    next.clampWhenFinished = true;
    if (other.name === name && other.now) next.time = other.now.time; // arms and legs keep step
    next.setEffectiveTimeScale(rate).setEffectiveWeight(1).play();
    if (layer.now && fade) { next.fadeIn(fade); layer.now.fadeOut(fade); } else layer.now?.stop();
    layer.now = next;
    layer.name = name;
  }
  private both(name: ClipName, fade = 0.3, rate = 1) { this.play("legs", name, fade, rate); this.play("body", name, fade, rate); }
  /** How far through its clip his lower half is, from 0 to 1. */
  private get done() { const { now } = this.layers.legs; return now ? now.time / now.getClip().duration : 1; }

  update(dt: number, eye: Vector3) {
    this.time += dt;
    this.decide(dt);
    // The mixer writes only values that changed, so last frame's turns are taken back first or they would pile up.
    this.clean.forEach((q, bone) => bone.quaternion.copy(q));
    this.mixer.update(dt);
    this.clean.forEach((q, bone) => q.copy(bone.quaternion));
    this.bones.get("Head")?.scale.setScalar(this.head);
    if (this.pose === "rising") this.sit(this.chairSite.out, smoothstep(this.done, ...CHAIR.rise));
    if (this.pose === "sitting") this.sit(this.chairSite.out, 1 - smoothstep(this.done, ...CHAIR.settle));
    this.model.updateMatrixWorld(true);
    this.attend(dt, eye);
    this.point(dt);
    this.face.show(this.mood());
    this.face.update(dt, this.eyes);
  }

  private decide(dt: number) {
    const { goal, walker, chair } = this;
    if (this.pose === "seated") {
      const off = turnBy(this.seat, this.facing()), turned = Math.abs(off) < 0.12;
      if (goal.act === "type" && !goal.mark && this.time > this.visitor.at) this.visitor = { until: this.time + 4.1, at: this.time + 21 + Math.random() * 8 };
      // Hands off the keys first, then the chair turns.
      if (this.layers.legs.name !== "desk" || turned) this.sit(this.seat + clamp(off * 3.4, -2.7, 2.7) * dt);
      if (this.busy && turned) this.both("desk", 0.35);
      else {
        this.play("legs", "chair", 0.3);
        this.play("body", (turned && !goal.mark && this.occupied()) || "chair", 0.35);
      }
      if (this.leaving && Math.abs(off) < 0.09) { this.pose = "rising"; this.both("rise", 0.16); }
      if (chair && !this.atWindow) { chair.position.set(SEAT.x, 0, SEAT.z); chair.rotation.y = this.seat; }
      return;
    }
    if (this.pose === "rising") {
      this.push(this.done);
      if (this.done < 0.995) return;
      this.pose = "standing";
      walker.place(this.front());
      if (goal.mark) walker.to(goal.mark);
    }
    if (this.pose === "sitting") {
      this.push(1 - this.done);
      if (this.done >= 0.995) this.pose = "seated";
      return;
    }
    // On his feet. He jogs when it is far.
    if (!goal.mark) walker.to(this.front(goal.lounge ? LOUNGE : SEAT));
    walker.step(dt, walker.left > 2.6 ? 1.5 : 1.08);
    this.model.position.set(walker.x, 0, walker.z);
    this.model.rotation.y = walker.yaw;
    if (!goal.mark && walker.arrived) { this.atWindow = !!goal.lounge; this.pose = "sitting"; this.both("settle", 0.2); return; }
    const pace = walker.speed / SIZE, gait: ClipName = pace > 1.35 ? "run" : pace > 0.75 ? "stride" : "walk";
    const doing = walker.left < 0.4 && this.occupied();
    if (pace > 0.1) { const rate = clamp(pace / SPEED[gait as keyof typeof SPEED], 0.6, 1.5); this.play("legs", gait, 0.22, rate); this.play("body", doing || gait, 0.3, doing ? 1 : rate); }
    else if (Math.abs(walker.turning) > 0.5) { this.play("legs", "walk", 0.25, 0.95); this.play("body", doing || "idle", 0.35); }
    else { this.play("legs", "idle", 0.3); this.play("body", doing || "idle", 0.35); }
  }

  /** What he does with his hands once he is where he should be. */
  private occupied(): ClipName | null {
    const { hands, goal, time } = this, rest = this.talking ? "talk" : null;
    if (hands.name && time < hands.until && (!rest || goal.show || hands.name === "wave")) return hands.name;
    if (time < hands.next || (rest && !goal.show)) { hands.name = null; return rest; }
    if (goal.show && goal.mark) {
      // The arm on that side of him once he has turned the way he will stand.
      const side = turnBy(goal.mark.yaw, Math.atan2(goal.show[0] - goal.mark.x, goal.show[2] - goal.mark.z)) > 0;
      hands.name = goal.act === "present" && side ? "present" : side ? "point_left" : "point_right";
      hands.until = time + 5.2; hands.next = hands.until + (this.talking ? 1.4 : 4.5);
      return hands.name;
    }
    hands.name = hands.met ? PASTIMES[Math.floor(Math.random() * PASTIMES.length)] : goal.act === "type" ? "wave" : (goal.hello ?? "nod");
    hands.met = goal.act !== "type"; // he waves every time he looks up from his work
    hands.until = time + CLIPS[hands.name].seconds; hands.next = hands.until + 7 + Math.random() * 7;
    return hands.name;
  }

  private mood(): FaceName {
    const { name } = this.hands;
    if (this.pose === "seated" && this.layers.body.name === "desk") return "focused";
    return name === "wave" || name === "thumbs" ? "joy" : name === "think" ? "thinking" : name || this.talking ? "happy" : "calm";
  }

  /** The chair rolls back a little as he gets up, and comes forward again when he sits down. */
  private push(t: number) {
    if (!this.chair || this.atWindow) return;
    const by = smoothstep(t, 0.15, 0.95) * 0.22;
    this.chair.position.set(SEAT.x - Math.sin(SEAT.out) * by, 0, SEAT.z - Math.cos(SEAT.out) * by);
    this.chair.rotation.y = SEAT.out;
  }

  /** His eyes go first, his head follows, and his back helps a little. */
  private attend(dt: number, eye: Vector3) {
    const { goal, glance, model, v: [at, from] } = this, head = this.bones.get("Head");
    if (!head) return;
    glance.at -= dt;
    if (glance.at < 0) Object.assign(glance, { at: 1.4 + Math.random() * 2.6, x: (Math.random() - 0.5) * 0.16, y: (Math.random() - 0.5) * 0.08 });
    const showing = this.hands.name === "present" || this.hands.name?.startsWith("point");
    if (this.watching) at.copy(this.watching);
    else if (this.pose === "seated" && this.busy) at.set(SCREENS[0] + glance.x * 3, SCREENS[1] + glance.y * 2, SCREENS[2]);
    else if (goal.show && showing && this.hands.until - this.time > 2.6) at.set(...goal.show);
    else if (this.walker.left > 1.2 && this.pose === "standing") at.set(model.position.x + Math.sin(this.walker.yaw) * 3, 1.3, model.position.z + Math.cos(this.walker.yaw) * 3);
    else at.copy(eye);
    this.look.lerp(at, 1 - Math.exp(-dt * 5));
    head.getWorldPosition(from).y += 0.2 * SIZE;
    at.subVectors(this.look, from);
    const yaw = clamp(turnBy(model.rotation.y, Math.atan2(at.x, at.z)), -1.2, 1.2), pitch = clamp(-Math.atan2(at.y, Math.hypot(at.x, at.z)), -0.42, 0.42);
    const own = this.layers.body.name === "watch" ? 0 : 1; // his eyes are on his wrist
    this.turn("Chest", yaw * 0.12 * own, 0);
    this.turn("Neck", yaw * 0.28 * own, pitch * 0.3 * own + this.stress * 0.025);
    this.turn("Head", yaw * 0.45 * own, pitch * 0.5 * own + this.stress * 0.06);
    this.eyes.yaw = yaw * 0.2 * own + glance.x; this.eyes.pitch = pitch * 0.2 * own + glance.y;
  }

  /** Turns a bone about the room's own upright and his side, on top of what the clip does. */
  private turn(name: string, yaw: number, pitch: number) {
    const bone = this.bones.get(name);
    if (!bone?.parent) return;
    const [world, parent, a, b] = this.q, facing = this.model.rotation.y;
    bone.parent.getWorldQuaternion(parent);
    world.setFromAxisAngle(UP, yaw).multiply(a.setFromAxisAngle(this.v[2].set(Math.cos(facing), 0, -Math.sin(facing)), pitch));
    b.copy(parent).invert().multiply(world).multiply(parent);
    bone.quaternion.premultiply(b);
    bone.updateMatrixWorld(true);
  }

  /** The clip holds out his arm, and here the whole arm is turned until it points at the thing itself. */
  private point(dt: number) {
    const { goal, hands } = this, doing = hands.name, on = !!goal.show && (doing === "present" || !!doing?.startsWith("point")) && this.layers.body.name === doing;
    this.reach = damp(this.reach, on ? 1 : 0, 5, dt);
    if (!goal.show || this.reach < 0.01 || !doing) return;
    const s = doing === "point_right" ? "R" : "L", arm = this.bones.get(`Arm${s}`), hand = this.bones.get(`Digit${s}0`), elbow = this.bones.get(`Elbow${s}`);
    if (!arm?.parent || !hand || !elbow) return;
    const [shoulder, now, want] = this.v, [parent, q] = this.q;
    if (doing !== "present") { elbow.quaternion.slerp(q.identity(), this.reach * 0.8); elbow.updateMatrixWorld(true); }
    this.aim.lerp(want.set(...goal.show), this.reach < 0.1 ? 1 : 1 - Math.exp(-dt * 5));
    arm.getWorldPosition(shoulder); hand.getWorldPosition(now).sub(shoulder).normalize();
    want.subVectors(this.aim, shoulder).normalize();
    want.y = clamp(want.y, -0.4, 0.42); // his head is in the way of anything higher
    q.setFromUnitVectors(now, want.normalize());
    arm.parent.getWorldQuaternion(parent);
    q.premultiply(this.q[2].copy(parent).invert()).multiply(parent);
    arm.quaternion.premultiply(this.q[3].identity().slerp(q, this.reach * (doing === "present" ? 0.55 : 0.9)));
    arm.updateMatrixWorld(true);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
  }
}
