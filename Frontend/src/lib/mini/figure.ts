import {
  AnimationMixer, BoxGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, Euler, Group, HemisphereLight,
  LoopOnce, LoopRepeat, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene,
  SkinnedMesh, SRGBColorSpace, Vector3, WebGLRenderer, type AnimationAction, type Object3D,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { shadersReady } from "@/lib/shaders-ready";
import { CLIPS, SEAT, type ClipName } from "./clips";
import { LOOK, palette, PROPS, wardrobe, type Look } from "./look";

/** Drawing area in CSS pixels. Wide enough for a football, and moved around the page as one small layer. */
export const STAGE = { w: 620, h: 420, ground: 76 };
const FOV = 18;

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
const SHAPES = [...new Set(Object.values(FACES).flatMap((f) => Object.keys(f))), "AA", "OH"];
export type Mouth = { aa: number; ee: number; oh: number };

const { damp, clamp } = MathUtils;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

/** A bone that code turns on top of whatever the current clip is doing. Axes are the figure's own at rest. */
class Joint {
  private x: Vector3;
  private y: Vector3;
  private rest: Quaternion;
  private q = new Quaternion();
  constructor(readonly bone: Object3D) {
    const world = bone.getWorldQuaternion(new Quaternion()).invert();
    this.x = X.clone().applyQuaternion(world);
    this.y = Y.clone().applyQuaternion(world);
    this.rest = bone.quaternion.clone();
  }
  /** Undo last frame's turn. The mixer only writes values that changed, so without this the turns would pile up. */
  reset() {
    this.bone.quaternion.copy(this.rest);
  }
  /** Take the clip's value as the new starting point. */
  take() {
    this.rest.copy(this.bone.quaternion);
  }
  turn(pitch: number, yaw = 0) {
    this.bone.quaternion.copy(this.rest).multiply(this.q.setFromAxisAngle(this.y, yaw)).multiply(this.q.setFromAxisAngle(this.x, pitch));
  }
}

/** The models are stored packed, because most hosts, Vercel included, send this kind of file as it is. */
async function unpack(url: string) {
  const file = await fetch(url);
  if (!file.ok || !file.body) throw new Error(`${url}: ${file.status}`);
  return new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

type Options = { ratio: number; look?: Look; stage?: typeof STAGE };

export class Figure {
  /** Direction his body faces, in radians. 0 is towards the visitor, positive is to the right of the screen. */
  yaw = 0;
  heading = 0;
  /** Extra lean while flying. */
  roll = 0;
  gaze = { yaw: 0, pitch: 0 };
  mouth: Mouth = { aa: 0, ee: 0, oh: 0 };
  /** How fast he is being carried over the page, in figure units a second. His hair feels it. */
  drift = { x: 0, y: 0 };
  readonly renderer: WebGLRenderer;
  private stage: typeof STAGE;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private body = new Group();
  private model: Object3D;
  private mixer: AnimationMixer;
  private actions = new Map<ClipName, AnimationAction>();
  private current: AnimationAction | null = null;
  private playing: ClipName = "idle";
  private materials = new Map<string, MeshStandardMaterial>();
  private faces: SkinnedMesh[] = [];
  private hair: SkinnedMesh[] = [];
  private weights: Record<string, number> = {};
  private resting: Record<string, number> = FACES.calm;
  private want: Record<string, number> = FACES.calm;
  private stool = cubeStool();
  private shadow: Mesh<CircleGeometry, MeshBasicMaterial>;
  private root: Object3D;
  private head: Joint;
  private neck: Joint;
  private look = { yaw: 0, pitch: 0 };
  private style = { lift: 0, sweep: 0, head: 1 };
  private quiff = { lift: 0, sweep: 0, vl: 0, vs: 0, y: 0 };
  private blink = { at: 2, t: 1 };
  private time = 0;
  private scale = 0;

  static async load(canvas: HTMLCanvasElement, url: string, options: Options) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const figure = new Figure(canvas, await loader.parseAsync(await unpack(url), ""), options);
    await shadersReady(figure.renderer, figure.scene, figure.camera); // prepared off the main thread, so his arrival does not stall scrolling
    return figure;
  }

  private constructor(canvas: HTMLCanvasElement, gltf: GLTF, { ratio, look = LOOK, stage = STAGE }: Options) {
    this.stage = stage;
    this.camera = new PerspectiveCamera(FOV, stage.w / stage.h, 0.5, 60);
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.setRatio(ratio);

    const model = (this.model = gltf.scene);
    model.updateMatrixWorld(true);
    const bone = (name: string) => {
      const b = model.getObjectByName(name);
      if (!b) throw new Error(`Mini Harshith is missing the bone ${name}`);
      return b;
    };
    this.root = bone("Root");
    this.head = new Joint(bone("Head"));
    this.neck = new Joint(bone("Neck"));

    const edge = new Color(0.62, 0.66, 0.6);
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      o.frustumCulled = false; // bounds are those of the rest pose
      if (o.morphTargetDictionary) (o.morphTargetDictionary.Lift === undefined ? this.faces : this.hair).push(o);
      const m = o.material as MeshStandardMaterial;
      if (this.materials.has(m.name)) return;
      this.materials.set(m.name, m);
      // A soft edge light, so a black jacket still reads against a dark page. His face does not need it.
      const rim = { value: edge.clone().multiplyScalar(/^(skin|hair|brows|beard|eye|iris|pupil|mouth|tongue)/.test(m.name) ? 0.14 : 0.62) };
      const shine = { value: m.roughness < 0.5 ? 1 : 0.36 }; // cloth, not plastic
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uRim: rim, uShine: shine });
        s.fragmentShader = `uniform vec3 uRim;\nuniform float uShine;\n${s.fragmentShader
          .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColorBlended *= uShine;\nmaterial.specularF90 *= uShine;")
          .replace("#include <opaque_fragment>", "outgoingLight += uRim * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.2);\n#include <opaque_fragment>")}`;
      };
    });

    this.mixer = new AnimationMixer(model);
    for (const clip of gltf.animations) this.actions.set(clip.name as ClipName, this.mixer.clipAction(clip));

    this.shadow = new Mesh(new CircleGeometry(1, 40), new MeshBasicMaterial({ map: softDisc(), transparent: true, depthWrite: false, color: 0x000000 }));
    this.shadow.position.set(0, 0.004, -0.4);
    this.body.add(model, this.stool);

    const light = (colour: number, power: number, x: number, y: number, z: number) => {
      const l = new DirectionalLight(colour, power);
      l.position.set(x, y, z);
      return l;
    };
    this.scene.add(
      this.body, this.shadow, new HemisphereLight(0xffffff, 0x8a8074, 1.25),
      light(0xfff1df, 2.5, -1.6, 2.4, 3), light(0xdfe8ff, 0.9, 2.6, 1, 2), light(0xffffff, 2.4, 1.6, 2.6, -2.4), light(0xf0f4d8, 0.9, -3, 1.4, -1.6),
    );
    this.setScale(110);
    this.dress(look);
    this.play("idle", 0);
  }

  /** Clothes, colours and hair. Cheap enough to call while a slider is being dragged. */
  dress(look: Look) {
    for (const [name, colour] of Object.entries(palette(look.colours))) this.materials.get(name)?.color.set(colour);
    for (const [name, on] of Object.entries(wardrobe(look))) {
      const piece = this.model.getObjectByName(name);
      if (piece) piece.visible = on;
    }
    this.style = { lift: look.lift, sweep: look.sweep, head: look.head };
    if (this.want === this.resting) this.want = RESTING[look.expression];
    this.resting = RESTING[look.expression];
  }

  /** Pixels for one figure unit. He is about 1.75 units tall. */
  setScale(scale: number) {
    if (Math.abs(scale - this.scale) < 0.05) return;
    this.scale = scale;
    this.frame((this.stage.h / 2 - this.stage.ground) / scale, this.stage.h / scale);
  }

  /** Points the camera at a height, with so many figure units from top to bottom. */
  private frame(middle: number, tall: number) {
    this.camera.position.set(0, middle, tall / (2 * Math.tan(MathUtils.degToRad(FOV / 2))));
    this.camera.updateProjectionMatrix();
  }

  setRatio(ratio: number) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.stage.w, this.stage.h, false);
  }

  seconds(name: ClipName) {
    return this.actions.get(name)?.getClip().duration ?? CLIPS[name].seconds;
  }

  play(name: ClipName, fade = 0.28, speed = 1) {
    const next = this.actions.get(name);
    if (!next) return;
    this.stool.visible = false;
    for (const [prop, clips] of Object.entries(PROPS)) {
      const thing = this.model.getObjectByName(prop);
      if (thing) thing.visible = clips.includes(name);
    }
    this.playing = name;
    next.setEffectiveTimeScale(speed);
    if (next === this.current && CLIPS[name].loop) return;
    next.reset().setLoop(CLIPS[name].loop ? LoopRepeat : LoopOnce, Infinity);
    next.clampWhenFinished = true;
    next.setEffectiveWeight(1).play();
    if (this.current && this.current !== next && fade) {
      next.fadeIn(fade);
      this.current.fadeOut(fade);
    } else if (this.current !== next) this.current?.stop();
    this.current = next;
  }

  /** A small cube to sit on when there is no ledge about. */
  sitOnCube() {
    this.stool.visible = true;
  }

  face(name: FaceName) {
    this.want = name === "calm" ? this.resting : FACES[name];
  }

  update(dt: number) {
    this.time += dt;
    this.head.reset();
    this.neck.reset();
    this.mixer.update(dt);
    this.head.take();
    this.neck.take();
    this.head.bone.scale.setScalar(this.style.head);

    this.yaw = dampAngle(this.yaw, this.heading, 9, dt);
    this.body.rotation.set(0, this.yaw, damp(this.body.rotation.z, this.roll, 8, dt));

    // Gaze is shared between neck, head and eyes, less when he is turned away. Reading and sleeping keep their own.
    const facing = Math.max(0, Math.cos(this.yaw)) * (this.playing === "read" || this.playing === "sleep" ? 0 : 1);
    this.look.yaw = damp(this.look.yaw, clamp(this.gaze.yaw, -0.95, 0.95) * facing, 6, dt);
    this.look.pitch = damp(this.look.pitch, clamp(this.gaze.pitch, -0.45, 0.5) * facing, 6, dt);
    this.neck.turn(this.look.pitch * 0.2, this.look.yaw * 0.25);
    this.head.turn(this.look.pitch * 0.4, this.look.yaw * 0.4);

    // Blinks: a quick close and a slower open, sometimes twice.
    if (this.time > this.blink.at) {
      this.blink.t = 0;
      this.blink.at = this.time + (Math.random() < 0.18 ? 0.28 : 2.2 + Math.random() * 3.4);
    }
    this.blink.t = Math.min(1, this.blink.t + dt / 0.2);
    const shut = this.blink.t < 0.35 ? this.blink.t / 0.35 : 1 - (this.blink.t - 0.35) / 0.65;

    const w = this.weights, talking = Math.min(1, this.mouth.aa + this.mouth.ee + this.mouth.oh);
    const said: Record<string, number> = { AA: this.mouth.aa, EE: this.mouth.ee, OH: this.mouth.oh };
    for (const n of SHAPES) {
      let target = (this.want[n] ?? 0) * (n.startsWith("Brow") ? 1 : 1 - talking * (n === "Neutral" ? 1 : 0.65));
      if (n in said) target = Math.max(target, said[n]);
      w[n] = damp(w[n] ?? 0, target, n in said ? 26 : 9, dt);
    }
    w.LookRight = Math.max(0, this.look.yaw * 1.35);
    w.LookLeft = Math.max(0, -this.look.yaw * 1.35);
    w.LookDown = Math.max(0, this.look.pitch * 2.8);
    w.LookUp = Math.max(0, -this.look.pitch * 2.8);
    // Smiles already narrow the eyes a little, and a sleeper's are closed.
    w.Blink = shut * Math.max(0, 1 - 0.1 * w.Smiling - w.Sleeping);
    shape(this.faces, w);
    this.breeze(dt);
  }

  /** His quiff trails behind him, lifts as he comes down, and swings back when he stops. */
  private breeze(dt: number) {
    const q = this.quiff, height = this.root.position.y;
    const fall = clamp((q.y - height) / Math.max(dt, 1e-3), -2, 2) - this.drift.y;
    q.y = height;
    const along = Math.abs(this.drift.x * Math.sin(this.yaw)), across = this.drift.x * Math.cos(this.yaw);
    const flutter = Math.min(1, along * 0.2) * 0.16 * Math.sin(this.time * 19);
    const lift = clamp(along * 0.2 + fall * 0.3 + flutter, -0.25, 1), sweep = clamp(across * 0.22 + flutter, -0.4, 0.8);
    const step = Math.min(dt, 0.05);
    q.vl += ((lift - q.lift) * 110 - q.vl * 9) * step;
    q.vs += ((sweep - q.sweep) * 90 - q.vs * 8) * step;
    q.lift += q.vl * step;
    q.sweep += q.vs * step;
    shape(this.hair, { Lift: this.style.lift + q.lift, Sweep: this.style.sweep + q.sweep });
  }

  /** height is how far off the ground he is, which softens the shadow. floor is where that ground is drawn. */
  render(height = 0, floor = 0) {
    this.shadow.position.y = 0.004 + floor;
    const near = Math.max(0, 1 - height / 1.2);
    this.shadow.visible = near > 0;
    this.shadow.material.opacity = 0.42 * near * near;
    this.shadow.scale.set(0.34 + height * 0.1, 0.042, 1);
    this.renderer.render(this.scene, this.camera);
  }

  /** One still picture on a clear background, for wherever there is no 3D. Turns are in radians. */
  picture(o: { w: number; h: number; middle: number; tall: number; turn: number; clip: ClipName; at: number; face: FaceName; shadow: boolean }) {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(o.w, o.h, false);
    this.camera.aspect = o.w / o.h;
    this.frame(o.middle, o.tall);
    this.play(o.clip, 0);
    this.face(o.face);
    this.yaw = this.heading = o.turn;
    this.blink = { at: Infinity, t: 1 };
    this.gaze = { yaw: -o.turn * 0.5, pitch: 0 };
    for (let i = 0; i < 60; i++) this.update(o.at / 60); // long enough for his face to settle
    this.render(o.shadow ? 0 : 9);
    return new Promise<Blob>((done, fail) => this.renderer.domElement.toBlob((b) => (b ? done(b) : fail(new Error("No picture"))), "image/webp", 0.9));
  }

  dispose() {
    this.mixer.stopAllAction();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as MeshStandardMaterial[]) {
        m.map?.dispose();
        m.dispose();
      }
    });
    this.renderer.dispose();
  }
}

function shape(meshes: SkinnedMesh[], weights: Record<string, number>) {
  for (const mesh of meshes) for (const name in weights) {
    const i = mesh.morphTargetDictionary![name];
    if (i !== undefined) mesh.morphTargetInfluences![i] = weights[name];
  }
}

function dampAngle(a: number, b: number, rate: number, dt: number) {
  const d = MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI;
  return a + d * (1 - Math.exp(-rate * dt));
}

function softDisc() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#fff");
  r.addColorStop(0.45, "#ffffffb0");
  r.addColorStop(1, "#fff0");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/** The site's cube, just high enough for his feet to reach the ground. */
function cubeStool() {
  const size = SEAT - 0.008;
  const sides = ["#c4262b", "#e8762c", "#ece7dc", "#f0c534", "#1f5fe0", "#2f9e4f"].map((colour) => {
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    const g = c.getContext("2d")!;
    g.fillStyle = "#101012";
    g.fillRect(0, 0, 96, 96);
    g.fillStyle = colour;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.roundRect(4 + (i % 3) * 30, 4 + Math.floor(i / 3) * 30, 27, 27, 5);
      g.fill();
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    return new MeshStandardMaterial({ map, roughness: 0.45 });
  });
  const cube = new Mesh(new BoxGeometry(size, size, size), sides);
  cube.position.set(0, -size / 2 - 0.004, -0.03);
  cube.setRotationFromEuler(new Euler(0, 0.5, 0));
  cube.visible = false;
  return cube;
}
