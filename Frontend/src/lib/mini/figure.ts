import {
  AnimationMixer, BoxGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, Euler, Group, HemisphereLight,
  LoopOnce, LoopRepeat, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene,
  SkinnedMesh, SRGBColorSpace, Vector3, WebGLRenderer, type AnimationAction, type Object3D, type Texture,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { shadersReady } from "@/lib/shaders-ready";
import { CLIPS, type ClipName } from "./clips";

/** Drawing area in CSS pixels. Wide enough for a football, and moved around the page as one small layer. */
export const STAGE = { w: 620, h: 420, ground: 76 };
const FOV = 18;

export const FACES = {
  calm: { smile: 0.45 },
  happy: { smile: 0.7, grin: 0.25, brow_up: 0.25 },
  joy: { grin: 1, brow_up: 0.6 },
  curious: { smile: 0.35, brow_left: 0.9 },
  thinking: { smile: 0.15, brow_left: 0.6, brow_worry: 0.25 },
  focused: { smile: 0.25, brow_down: 0.3 },
  surprised: { oh: 0.5, brow_up: 1 },
  sorry: { sad: 0.4, brow_worry: 0.9 },
  effort: { ee: 0.35, smile: 0.2, brow_down: 0.5 },
} as const;
export type FaceName = keyof typeof FACES;
export type Mouth = { aa: number; ee: number; oh: number };

const damp = MathUtils.damp;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

/** A bone that code turns on top of whatever the current clip is doing. Axes are the figure's own at rest. */
class Joint {
  private x: Vector3;
  private y: Vector3;
  private rest: Quaternion;
  private q = new Quaternion();
  constructor(private bone: Object3D) {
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

export class Figure {
  /** Direction his body faces, in radians. 0 is towards the visitor, positive is to the right of the screen. */
  yaw = 0;
  heading = 0;
  /** Extra lean while flying. */
  roll = 0;
  gaze = { yaw: 0, pitch: 0 };
  mouth: Mouth = { aa: 0, ee: 0, oh: 0 };
  private textures = new Set<Texture>();
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, STAGE.w / STAGE.h, 1, 60);
  private body = new Group();
  private mixer: AnimationMixer;
  private actions = new Map<ClipName, AnimationAction>();
  private current: AnimationAction | null = null;
  private faces: SkinnedMesh[] = [];
  private weights: Record<string, number> = {};
  private want: Record<string, number> = { ...FACES.calm };
  private ball: Object3D | undefined;
  private laptop: Object3D | undefined;
  private stool: Mesh;
  private shadow: Mesh<CircleGeometry, MeshBasicMaterial>;
  private head: Joint;
  private neck: Joint;
  private eyes: Joint[];
  private lids: { upper: Joint; lower: Joint }[];
  private look = { yaw: 0, pitch: 0 };
  private blink = { at: 2, t: 1 };
  private time = 0;
  private scale = 0;

  static async load(canvas: HTMLCanvasElement, url: string, ratio: number) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const figure = new Figure(canvas, await loader.parseAsync(await unpack(url), ""), ratio);
    // Shaders are prepared off the main thread and pictures sent over one at a time, so his arrival does not stall scrolling.
    await shadersReady(figure.renderer, figure.scene, figure.camera);
    for (const texture of figure.textures) {
      figure.renderer.initTexture(texture);
      await new Promise((r) => setTimeout(r, 16));
    }
    return figure;
  }

  readonly renderer: WebGLRenderer;

  private constructor(canvas: HTMLCanvasElement, gltf: GLTF, ratio: number) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(STAGE.w, STAGE.h, false);

    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const bone = (name: string) => {
      const b = model.getObjectByName(name);
      if (!b) throw new Error(`Mini Harshith is missing the bone ${name}`);
      return b;
    };
    this.head = new Joint(bone("head"));
    this.neck = new Joint(bone("neck"));
    this.eyes = [new Joint(bone("eyeL")), new Joint(bone("eyeR"))];
    this.lids = ["L", "R"].map((s) => ({ upper: new Joint(bone(`lid_up${s}`)), lower: new Joint(bone(`lid_lo${s}`)) }));

    const edge = new Color(0.62, 0.66, 0.6);
    const done = new Set<MeshStandardMaterial>();
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      o.frustumCulled = false; // bounds are those of the rest pose
      if (o.morphTargetDictionary) this.faces.push(o);
      const m = o.material as MeshStandardMaterial;
      if (done.has(m)) return;
      done.add(m);
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.emissiveMap]) if (t) this.textures.add(t);
      // A soft edge light, so a black jacket still reads against a dark page.
      const rim = { value: edge.clone().multiplyScalar(m.name === "skin" || m.name === "hair" ? 0.14 : 0.9) }; // it is for the dark clothes
      m.onBeforeCompile = (s) => {
        s.uniforms.uRim = rim;
        s.fragmentShader = `uniform vec3 uRim;\n${s.fragmentShader.replace(
          "#include <opaque_fragment>",
          "outgoingLight += uRim * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.2);\n#include <opaque_fragment>",
        )}`;
      };
    });
    this.ball = model.getObjectByName("Ball");
    this.laptop = model.getObjectByName("Laptop");

    this.mixer = new AnimationMixer(model);
    for (const clip of gltf.animations) this.actions.set(clip.name as ClipName, this.mixer.clipAction(clip));

    this.stool = cubeStool();
    this.shadow = new Mesh(new CircleGeometry(1, 40), new MeshBasicMaterial({ map: softDisc(), transparent: true, depthWrite: false, color: 0x000000 }));
    this.shadow.position.set(0, 0.004, -0.4);
    this.body.add(model, this.stool);

    const key = new DirectionalLight(0xfff1df, 2.5);
    key.position.set(-1.6, 2.4, 3);
    const fill = new DirectionalLight(0xdfe8ff, 0.9);
    fill.position.set(2.6, 1, 2);
    const back = new DirectionalLight(0xffffff, 2.4);
    back.position.set(1.6, 2.6, -2.4);
    const side = new DirectionalLight(0xf0f4d8, 0.9);
    side.position.set(-3, 1.4, -1.6);
    this.scene.add(this.body, this.shadow, key, fill, back, side, new HemisphereLight(0xffffff, 0x8a8074, 1.25));
    this.setScale(110);
    this.play("idle", 0);
  }

  /** Pixels for one figure unit. He is about 1.75 units tall. */
  setScale(scale: number) {
    if (Math.abs(scale - this.scale) < 0.05) return;
    this.scale = scale;
    this.camera.position.set(0, (STAGE.h / 2 - STAGE.ground) / scale, STAGE.h / scale / (2 * Math.tan(MathUtils.degToRad(FOV / 2))));
    this.camera.updateProjectionMatrix();
  }

  setRatio(ratio: number) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(STAGE.w, STAGE.h, false);
  }

  play(name: ClipName, fade = 0.28, speed = 1) {
    const next = this.actions.get(name);
    if (!next) return;
    this.stool.visible = false;
    if (this.ball) this.ball.visible = name === "dribble" || name === "kick" || name === "juggle";
    if (this.laptop) this.laptop.visible = name === "laptop";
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
    this.want = { ...FACES[name] };
  }

  update(dt: number) {
    this.time += dt;
    this.head.reset();
    this.neck.reset();
    this.mixer.update(dt);
    this.head.take();
    this.neck.take();

    this.yaw = dampAngle(this.yaw, this.heading, 9, dt);
    this.body.rotation.set(0, this.yaw, damp(this.body.rotation.z, this.roll, 8, dt));

    // Gaze is shared between neck, head and eyes, less when he is turned away.
    const facing = Math.max(0, Math.cos(this.yaw));
    this.look.yaw = damp(this.look.yaw, MathUtils.clamp(this.gaze.yaw, -0.95, 0.95) * facing, 6, dt);
    this.look.pitch = damp(this.look.pitch, MathUtils.clamp(this.gaze.pitch, -0.45, 0.5) * facing, 6, dt);
    this.neck.turn(this.look.pitch * 0.2, this.look.yaw * 0.25);
    this.head.turn(this.look.pitch * 0.4, this.look.yaw * 0.4);
    this.eyes.forEach((e) => e.turn(this.look.pitch * 0.35, this.look.yaw * 0.3));

    // Blinks: a quick close and a slower open, sometimes twice.
    if (this.time > this.blink.at) {
      this.blink.t = 0;
      this.blink.at = this.time + (Math.random() < 0.18 ? 0.28 : 2.2 + Math.random() * 3.4);
    }
    this.blink.t = Math.min(1, this.blink.t + dt / 0.2);
    const shut = this.blink.t < 0.35 ? this.blink.t / 0.35 : 1 - (this.blink.t - 0.35) / 0.65;
    const squint = Math.min(1, (this.weights.grin ?? 0) * 0.24 + (this.weights.smile ?? 0) * 0.1);
    const close = Math.max(shut, squint);
    this.lids.forEach(({ upper, lower }) => {
      upper.turn(0.9 * close + this.look.pitch * 0.18);
      lower.turn(-0.42 * close);
    });

    const names = ["smile", "grin", "aa", "ee", "oh", "sad", "brow_up", "brow_down", "brow_worry", "brow_left"];
    const talking = Math.min(1, this.mouth.aa + this.mouth.ee + this.mouth.oh);
    for (const n of names) {
      let target = this.want[n] ?? 0;
      if (n === "grin" || n === "smile") target *= 1 - talking * 0.65;
      if (n === "aa" || n === "ee" || n === "oh") target = Math.max(target * (1 - talking), this.mouth[n]);
      this.weights[n] = damp(this.weights[n] ?? 0, target, n === "aa" || n === "ee" || n === "oh" ? 26 : 9, dt);
    }
    for (const mesh of this.faces) for (const n of names) {
      const i = mesh.morphTargetDictionary![n];
      if (i !== undefined) mesh.morphTargetInfluences![i] = this.weights[n];
    }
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

  dispose() {
    this.mixer.stopAllAction();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as MeshStandardMaterial[]) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.dispose();
      }
    });
    this.renderer.dispose();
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

/** The site's cube, small enough to sit on. */
function cubeStool() {
  const size = 0.3;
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
