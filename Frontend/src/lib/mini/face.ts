import { MathUtils, SkinnedMesh, type Object3D } from "three";
import type { Look } from "./look";

/** Blends of the face shapes that come with the model. "calm" is how he looks when nothing is going on. */
export const FACES = {
  calm: { Neutral: 0.6, Smiling: 0.7 },
  happy: { Smiling: 0.85 },
  joy: { Excited: 0.7, Smiling: 0.3 },
  curious: { Neutral: 0.6, Smiling: 0.45, BrowL: 1.1 },
  thinking: { Thinking: 0.75, BrowL: 0.6 },
  focused: { Neutral: 0.85, Smiling: 0.2, BrowL: -0.45, BrowR: -0.45 },
  surprised: { Surprised: 1 },
  sorry: { Concerned: 1 },
  effort: { EE: 0.55, Neutral: 0.2, BrowL: -0.55, BrowR: -0.55 },
  asleep: { Sleeping: 1 },
} as const satisfies Record<string, Record<string, number>>;
export type FaceName = keyof typeof FACES;
const RESTING: Record<Look["expression"], Record<string, number>> = { smile: FACES.calm, grin: FACES.happy, serious: { Neutral: 1 } };

/** The shapes his mouth takes while he speaks: open, wide, round, pursed, closed, and the jaw on its own. */
export const SOUNDS = ["AA", "EE", "OH", "OU", "MBP", "Jaw"] as const;
export type Mouth = Partial<Record<(typeof SOUNDS)[number], number>>;
const SHAPES = [...new Set<string>([...Object.values(FACES).flatMap((f) => Object.keys(f)), ...SOUNDS])];

const { damp } = MathUtils;

/** Sets the shapes of a model by name, and leaves out the ones it does not have. */
export function shape(meshes: SkinnedMesh[], weights: Record<string, number>) {
  for (const mesh of meshes) for (const name in weights) {
    const i = mesh.morphTargetDictionary![name];
    if (i !== undefined) mesh.morphTargetInfluences![i] = weights[name];
  }
}

/** His expression, his blinking, where his eyes go and what his mouth does. The same for the guide and for the one in the room. */
export class Face {
  mouth: Mouth = {};
  /** How much he stresses what he is saying, from 0 to 1. His brows go up with it. */
  stress = 0;
  private parts: SkinnedMesh[] = [];
  private weights: Record<string, number> = {};
  private resting: Record<string, number> = FACES.calm;
  private want: Record<string, number> = FACES.calm;
  private blink = { at: 2, t: 1 };
  private time = 0;

  constructor(model: Object3D) {
    model.traverse((o) => { if (o instanceof SkinnedMesh && o.morphTargetDictionary && o.morphTargetDictionary.Lift === undefined) this.parts.push(o); });
  }

  /** How he looks when nothing is going on. */
  rest(expression: Look["expression"]) {
    if (this.want === this.resting) this.want = RESTING[expression];
    this.resting = RESTING[expression];
  }
  show(name: FaceName) { this.want = name === "calm" ? this.resting : FACES[name]; }
  /** For a still picture, in which his eyes should be open. */
  awake() { this.blink = { at: Infinity, t: 1 }; }

  /** Directions are in radians: a positive yaw is to his left, a positive pitch is down. */
  update(dt: number, look: { yaw: number; pitch: number }) {
    this.time += dt;
    // Blinks: a quick close and a slower open, sometimes twice.
    if (this.time > this.blink.at) {
      this.blink.t = 0;
      this.blink.at = this.time + (Math.random() < 0.18 ? 0.28 : 2.2 + Math.random() * 3.4);
    }
    this.blink.t = Math.min(1, this.blink.t + dt / 0.2);
    const shut = this.blink.t < 0.35 ? this.blink.t / 0.35 : 1 - (this.blink.t - 0.35) / 0.65;

    const w = this.weights, said: Record<string, number | undefined> = this.mouth, talking = Math.min(1, 1.6 * SOUNDS.reduce((sum, n) => sum + (said[n] ?? 0), 0));
    for (const n of SHAPES) {
      const sound = (SOUNDS as readonly string[]).includes(n), brow = n.startsWith("Brow");
      let target = this.want[n] ?? 0;
      if (sound) target = Math.max(target, said[n] ?? 0);
      else if (brow) target += this.stress * 0.55;
      // His lips belong to the words now. A little of the smile stays, but not on an m, for which they have to meet.
      else target *= 1 - talking * (n === "Neutral" ? 1 : Math.min(1, 0.72 + 0.4 * (said.MBP ?? 0)));
      w[n] = damp(w[n] ?? 0, target, sound ? 32 : brow || !talking ? 9 : 22, dt);
    }
    w.LookRight = Math.max(0, look.yaw * 1.35);
    w.LookLeft = Math.max(0, -look.yaw * 1.35);
    w.LookDown = Math.max(0, look.pitch * 2.8);
    w.LookUp = Math.max(0, -look.pitch * 2.8);
    // Smiles already narrow the eyes a little, and a sleeper's are closed.
    w.Blink = shut * Math.max(0, 1 - 0.1 * w.Smiling - w.Sleeping);
    shape(this.parts, w);
  }
}
