import { MathUtils, SkinnedMesh, type Object3D } from "three";

const { damp } = MathUtils;
/** The mouth shapes that sounds are made with. The voice files name them, and the model has one shape for each. */
export const VISEMES = ["sil", "PP", "FF", "TH", "DD", "kk", "CH", "SS", "nn", "RR", "aa", "E", "I", "O", "U"] as const;
export type Viseme = (typeof VISEMES)[number];
/** From which moment, in seconds, the mouth is in which shape, and how wide open. */
export type Sounds = readonly (readonly [at: number, shape: Viseme, how: number])[];

/** Blinking, small looks, a hint of a smile, and a mouth that follows the sounds being spoken. */
export class Face {
  /** Seconds into the line being spoken, or null. The narrator sets it from the sound itself. */
  clock: (() => number | null) | null = null;
  sounds: Sounds = [];
  smile = 0.25;
  private parts: SkinnedMesh[] = [];
  private value: Record<string, number> = {};
  private want: Record<string, number> = {};
  private blink = { at: 1.5, t: 1 };
  private look = { x: 0, y: 0 };

  constructor(model: Object3D) {
    model.traverse((o) => { if (o instanceof SkinnedMesh && o.morphTargetDictionary) this.parts.push(o); });
  }

  gaze(yaw: number, pitch: number) { this.look.x = yaw; this.look.y = pitch; }

  update(dt: number, talking: boolean) {
    const { want, value } = this;
    for (const k in want) want[k] = 0;
    this.blink.at -= dt;
    if (this.blink.at < 0) this.blink = { at: 1.8 + Math.random() * 3.6, t: 0 };
    this.blink.t = Math.min(1, this.blink.t + dt / 0.2);
    const shut = Math.sin(this.blink.t * Math.PI) ** 0.7;
    want.eyeBlinkLeft = want.eyeBlinkRight = shut;
    want.mouthSmileLeft = want.mouthSmileRight = this.smile * (talking ? 0.6 : 1);
    const { x, y } = this.look;
    want.eyeLookOutLeft = want.eyeLookInRight = Math.max(0, x * 2.4);
    want.eyeLookInLeft = want.eyeLookOutRight = Math.max(0, -x * 2.4);
    want.eyeLookDownLeft = want.eyeLookDownRight = Math.max(0, y * 2.4);
    want.eyeLookUpLeft = want.eyeLookUpRight = Math.max(0, -y * 2.4);
    const now = this.clock?.();
    if (now != null) {
      // A mouth is always on its way to the next sound, so the shape around this one counts as well.
      const i = this.at(now + 0.03), here = this.sounds[i], next = this.sounds[i + 1];
      if (here) want[`viseme_${here[1]}`] = here[2];
      if (next && next[0] - now < 0.07) want[`viseme_${next[1]}`] = Math.max(want[`viseme_${next[1]}`] ?? 0, next[2] * (1 - (next[0] - now) / 0.07));
      want.browInnerUp = Math.max(0, Math.sin(now * 1.9)) * 0.22;
    }
    for (const k in want) value[k] = k.startsWith("eyeBlink") ? want[k] : damp(value[k] ?? 0, want[k], k.startsWith("viseme") ? 26 : 9, dt);
    for (const part of this.parts) for (const k in value) {
      const at = part.morphTargetDictionary![k];
      if (at !== undefined) part.morphTargetInfluences![at] = value[k];
    }
  }

  private at(t: number) {
    let a = 0, b = this.sounds.length - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (this.sounds[m][0] <= t) a = m; else b = m - 1; }
    return a;
  }
}
