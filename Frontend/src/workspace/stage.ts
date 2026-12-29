import { roomResolution, softwareRendering } from "@/lib/budget";
import gsap from "gsap";
import { AgXToneMapping, Color, MathUtils, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer, type AnimationClip, type Object3D } from "three";
import type { SectionId } from "@/lib/content/schema";
import type { Quality } from "@/lib/budget";
import { palette, type Look } from "@/lib/mini/look";
import { loadModel, modelFile } from "@/lib/mini/model";
import { shadersReady } from "@/lib/shaders-ready";
import type { Speech } from "@/lib/voice/take";
import { getFloor } from "./bus";
import { furnishCorner, type Position } from "./furniture";
import { Jar } from "./jar";
import { fovFor, sceneAt, shotAt, whereAt, type Place, type Stretch } from "./journey";
import type { Mood } from "./light";
import { Person, SIZE } from "./person";
import { bay, HOME, READING, SPOTS, STATIONS, type Shot, type Station, type V3 } from "./plan";
import { furnish, type Room } from "./room";
import { SCREEN } from "./rail";
import { Screens } from "./screens";

const { damp, clamp } = MathUtils;
/** Turned to the long wall, where the projects hang. */
const TO_WALL = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
export type SceneId = SectionId | "home" | "hobbies";
type Listener = (scene: SceneId) => void;

/** Everything three-dimensional behind the page: the room, Mini Harshith, the camera and the light. */
export class Stage {
  private nextDraw = 0;
  person!: Person;
  /** The jar of questions, if the page has them. */
  jar: Jar | null = null;
  /** The scene the visitor is in. */
  scene: SceneId = "home";
  /** Something lies over the whole page, so there is nothing to draw. */
  covered = false;
  /** What he is saying right now. Whoever makes him speak sets this. */
  speech: (() => Speech | null) | null = null;
  afterDraw: (() => void) | null = null;
  /** The graphics card has taken the drawing surface away. Nothing on this stage can be drawn any more. */
  onlost: (() => void) | null = null;
  private renderer: WebGLRenderer;
  private world = new Scene();
  private camera = new PerspectiveCamera(40, 1, 0.05, 120);
  private room!: Room;
  private corner!: ReturnType<typeof furnishCorner>;
  reading(color: string | null) { this.corner.reading(color); this.stale = true; }
  position(board: Position) { this.corner.game(board); this.stale = true; }
  private paintHim!: ReturnType<Room["dress"]>;
  private screens: Screens | null = null;
  /** The buttons in the room, and where they are. Without a place it is the one above his head. */
  private spots: { el: HTMLElement; at: Vector3 | null }[] = [];
  private page: Stretch[] = [];
  private ids: SceneId[] = [];
  private stations: Station[] = [];
  private index = -1;
  /** For a visitor who asked for less motion: the picture on screen is out of date. */
  private stale = true;
  private place: Place = { from: 0, to: 0, travel: 0, read: 0 };
  private shot: Shot | null = null;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  private mood: Mood = { hour: 0, tint: new Color("#c98a3a"), tinted: 0, bay: -1 };
  private tint = new Color("#c98a3a");
  private shown: V3 | null = null;
  private size = { w: 1, h: 1 };
  /** The part at the foot of the window that something else covers. */
  private floor = 0;
  /** Whether his captions are on the page, and how far the camera has made room for them. */
  private talks = false;
  private said = 0;
  private ratio: number;
  private ceiling = 1;
  private minimum = 1;
  /** The part of the window the middle screen is to fill, and how far the camera has gone there. */
  private lies: Pick<DOMRect, "left" | "top" | "width" | "height"> | null = null;
  private close = { k: 0 };
  private pace = { sum: 0, n: 0, calm: 0 };
  private listeners = new Set<Listener>();
  private v = new Vector3();
  private w = new Vector3();
  private watch: ResizeObserver;
  private off: (() => void)[] = [];

  static async create(canvas: HTMLCanvasElement, quality: Quality, still: boolean, look: Look) {
    const lite = quality === "lite", stage = new Stage(canvas, quality, still);
    try {
      const [room, him] = await Promise.all([furnish(stage.renderer, stage.world, lite), loadModel(modelFile(lite))]);
      stage.room = room;
      stage.fill(him.scene, him.animations);
      stage.wear(look);
      await shadersReady(stage.renderer, stage.world, stage.camera);
      stage.start();
      return stage;
    } catch (e) {
      stage.dispose();
      throw e;
    }
  }

  private constructor(private canvas: HTMLCanvasElement, private quality: Quality, private still: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: !softwareRendering(), powerPreference: "high-performance" });
    this.renderer.toneMapping = AgXToneMapping;
    this.renderer.toneMappingExposure = 2.83;
    this.ratio = 1;
    this.world.background = new Color("#101112");
    this.watch = new ResizeObserver(() => this.measure());
  }

  private fill(model: Object3D, clips: AnimationClip[]) {
    this.corner = furnishCorner(this.world, this.room.light);
    this.person = new Person(model, clips, this.room.chair);
    this.paintHim = this.room.dress(model);
    this.world.add(model);
    const show = document.querySelector<HTMLElement>(".show");
    if (show && !this.still) this.screens = new Screens(show, this.world);
    const questions = document.getElementById("questions");
    if (questions) this.jar = new Jar(this.world, this.room.light, questions.dataset.label ?? "");
    this.spots = [...document.querySelectorAll<HTMLElement>("[data-spot]")].map((el) => {
      const at = el.dataset.spot === "books" ? bay(0) : el.dataset.spot === "drawer" ? bay(Number(el.dataset.bay)) : SPOTS[el.dataset.spot as keyof typeof SPOTS];
      if (at && el.dataset.spot === "drawer") return { el, at: new Vector3(at[0], at[1]-.183, at[2]+.22) };
      return { el, at: at ? new Vector3(...at) : null };
    });
  }

  private phase() { return document.documentElement.dataset.theme === "light" ? 0 : 1; }

  private start() {
    this.mood.hour = this.phase();
    const theme = new MutationObserver(() => { this.stale = true; });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    this.off.push(() => theme.disconnect());
    this.measure();
    this.watch.observe(document.body);
    this.watch.observe(this.canvas);
    this.place = whereAt(scrollY, innerHeight, this.page);
    if (!this.still) { this.index = sceneAt(this.place, -1); this.scene = this.ids[this.index]; this.person.put(this.goal()); }
    const move = (e: PointerEvent) => { this.pointer.x = (e.clientX / innerWidth) * 2 - 1; this.pointer.y = (e.clientY / innerHeight) * 2 - 1; };
    if (!this.still && matchMedia("(hover: hover)").matches) { addEventListener("pointermove", move, { passive: true }); this.off.push(() => removeEventListener("pointermove", move)); }
    const lost = () => { this.covered = true; this.onlost?.(); };
    this.canvas.addEventListener("webglcontextlost", lost);
    const tick = (_: number, ms: number) => {
      if (this.covered || document.hidden || !this.page.length) return;
      if (this.still) this.photograph();
      else this.frame(Math.min(ms, 1000) / 1000);
    };
    gsap.ticker.add(tick);
    this.off.push(() => gsap.ticker.remove(tick), () => this.canvas.removeEventListener("webglcontextlost", lost));
  }

  /** What he looks like. The guide and the Studio use the same settings. */
  wear(look: Look) { this.person.wear(look); this.paintHim(palette(look.colours)); this.stale = true; }
  /** There is only one of him: while he is out on the page to help somebody, he is not in his room. */
  set away(yes: boolean) {
    const { model } = this.person;
    if (!yes && !model.visible) this.person.put(this.goal()); // back where he belongs
    model.visible = !yes;
    this.stale = true;
  }
  /** Where he is in the window, for when he comes out of the room: his feet, and the size of one figure unit. */
  get door() {
    const { person: { model, position: { x, z } }, camera, size } = this;
    if (this.covered || this.still || !model.visible || !this.sees(model.position)) return null;
    const foot = this.v.set(x, 0, z).project(camera), up = this.w.set(x, SIZE, z).project(camera);
    return { x: (foot.x * 0.5 + 0.5) * size.w, y: (0.5 - foot.y * 0.5) * size.h, scale: (up.y - foot.y) * 0.5 * size.h };
  }
  /** Whether the visitor can see him move. */
  get alive() { return !this.still && !this.covered && this.person.model.visible; }
  /** Whether a paper can fly from the page into the jar. */
  get flies() { return !this.still && !this.covered && !document.hidden && !!this.jar; }
  /** He is glad about something the visitor did. */
  thumbs() { if (this.alive) this.person.gesture("thumbs"); }
  /** Whether his captions are on the page. On phones the camera makes room for them. */
  set captions(on: boolean) { this.talks = on; this.stale = true; }
  /** How many papers lie in the jar. */
  papers(n: number) { this.jar?.fill(n); this.stale = true; }
  /** Tells when the visitor comes into another scene, and at once about the present one. */
  onScene(f: Listener) { this.listeners.add(f); f(this.scene); return () => { this.listeners.delete(f); }; }
  /** The colour of the project being shown. */
  paint(colour: string) { this.tint.set(colour); this.stale = true; }
  /** Goes up to the project in the middle until its screen fills this part of the window, or back again. */
  approach(part: Stage["lies"]) {
    if (part) this.lies = part;
    gsap.to(this.close, { k: part ? 1 : 0, duration: part ? 1 : 0.9, ease: "power2.inOut", overwrite: true });
  }
  /** Which group of skills is being read. */
  shelf(i: number) { this.mood.bay = i; this.shown = i < 0 ? null : bay(i); this.stale = true; if (!this.still && this.scene === "stack") this.person.go(this.goal()); }

  /** Reads where the sections are. Any order works, and hidden ones are simply not visited. */
  measure() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (w && h) {
      const { ceiling, minimum } = roomResolution(w, h, devicePixelRatio, this.quality, softwareRendering());
      if (w !== this.size.w || h !== this.size.h || ceiling !== this.ceiling) {
        this.size = { w, h };
        this.minimum = minimum;
        this.ratio = this.ceiling = ceiling;
        this.resize();
      }
    }
    const parts = [...document.querySelectorAll<HTMLElement>("[data-scene]")];
    this.ids = parts.map((el) => el.dataset.scene as SceneId);
    this.stations = this.ids.map((id) => (id === "home" ? HOME : id === "hobbies" ? READING : STATIONS[id]));
    this.page = parts.map((el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, height: r.height }; });
    this.stale = true;
  }

  private resize() {
    this.renderer.setDrawingBufferSize(this.size.w, this.size.h, this.ratio);
  }

  private get tall() { return this.size.w / this.size.h < 1; }
  private goal() {
    const s = this.stations[this.index] ?? HOME;
    return { lounge: s === READING, mark: (this.tall && s.markTall) || s.mark, act: s.act, hello: s.hello, show: s.show ?? (this.ids[this.index] === "stack" ? this.shown : s.act === "present" ? ([4.2, 1.35, 1.5] as V3) : null) };
  }

  /** One still picture for each scene. Only the minute clock needs a refresh between scenes. */
  private photograph() {
    this.place = whereAt(scrollY, innerHeight, this.page);
    const now = sceneAt(this.place, this.index), { mood } = this;
    const changed = this.room.clock(true);
    if (now === this.index && !this.stale && this.floor === getFloor()) {
      if (changed) this.draw();
      return;
    }
    this.floor = getFloor();
    this.stale = false;
    if (now !== this.index) { this.index = now; this.scene = this.ids[now]; this.listeners.forEach((f) => f(this.scene)); }
    const at = { from: now, to: now, travel: 0, read: 0 };
    this.aim(shotAt(at, this.stations, this.size.w / this.size.h, this.talks ? 1 : 0), this.size.w / this.size.h, 0);
    this.camera.updateMatrixWorld();
    mood.hour = this.phase(); mood.tint.copy(this.tint); mood.tinted = this.scene === "work" ? 0.35 : 0;
    this.room.update(1, mood);
    this.person.put(this.goal(), true);
    for (let i = 0; i < 30; i++) this.person.update(0.06, this.camera.position);
    this.jar?.update(1, this.camera, this.size);
    this.pin();
    this.draw();
  }

  private frame(dt: number) {
    this.place = whereAt(scrollY, innerHeight, this.page);
    const now = sceneAt(this.place, this.index), aspect = this.size.w / this.size.h;
    if (now !== this.index) this.enter(now);
    this.said = damp(this.said, this.talks ? 1 : 0, 2.6, dt);
    const want = shotAt(this.place, this.stations, aspect, this.said), s = this.shot;
    // The page itself already scrolls smoothly, so the camera only takes the last sharpness off.
    if (!s) this.shot = want;
    else {
      const k = 1 - Math.exp(-dt * 7), to = (a: number, b: number) => a + (b - a) * k;
      this.shot = { eye: s.eye.map((v, i) => to(v, want.eye[i])) as unknown as V3, at: s.at.map((v, i) => to(v, want.at[i])) as unknown as V3, fov: to(s.fov, want.fov), sx: to(s.sx, want.sx), sy: to(s.sy, want.sy) };
    }
    this.floor = damp(this.floor, getFloor(), 5, dt);
    this.aim(this.shot!, aspect, dt);
    if (this.close.k && this.lies && this.screens) this.nearer(this.close.k, this.lies, this.screens.hang);
    const { mood } = this;
    mood.hour = damp(mood.hour, this.phase(), 2.5, dt);
    mood.tint.lerp(this.tint, 1 - Math.exp(-dt * 3.2));
    // The wall calms down once the last project has gone by.
    mood.tinted = damp(mood.tinted, this.scene === "work" ? 1 - (this.screens?.past ?? 0) * 0.72 : 0, 2.6, dt);
    this.room.clock(false);
    this.room.update(dt, mood);
    this.camera.updateMatrixWorld();
    this.jar?.update(dt, this.camera, this.size);
    if (this.person.model.visible) {
      this.person.watching = this.jar?.busy ? this.jar.focus : this.scene === "hobbies" && this.person.seated ? this.corner.focus : null;
      // Nobody waits for someone to cross a room they cannot see.
      if (!this.person.there && !this.sees(this.person.position)) this.person.hasten();
      this.person.speak(this.speech?.() ?? null);
      this.person.update(dt, this.camera.position);
    }
    this.screens?.update(clamp((mood.tinted - 0.12) / 0.6, 0, 1), this.camera, this.size, this.close.k);
    this.pin();
    // Keep the scene, paper and controls moving on wall time even when a
    // software renderer cannot paint every frame at the native resolution.
    if (performance.now() >= this.nextDraw) {
      this.draw();
      if (softwareRendering()) this.nextDraw = performance.now() + (this.jar?.busy ? 180 : 500);
    }
    this.adapt(dt);
  }

  private draw() {
    const { light, chair } = this.room, { x, z } = this.person.position;
    light.around(x, z);
    light.feet(0, chair.position.x, chair.position.z, 0.36, 0.5);
    light.feet(1, x, z, 0.3, !this.person.model.visible ? 0 : this.person.seated ? 0.3 : 0.62);
    this.corner.draw(this.mood.hour, this.mood.bay, this.scene === "hobbies", this.scene === "stack");
    this.canvas.dataset.seat = this.scene === "hobbies" && this.person.there ? "window" : "";
    light.cast(this.world, x, z);
    this.renderer.render(this.world, this.camera);
    this.afterDraw?.();
  }

  private enter(i: number) {
    this.index = i;
    this.scene = this.ids[i];
    this.person.go(this.goal());
    this.listeners.forEach((f) => f(this.scene));
  }

  private sees(p: Vector3) {
    const v = new Vector3(p.x, 1.1, p.z).project(this.camera);
    return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.4;
  }

  private aim({ eye, at, fov, sx, sy }: Shot, aspect: number, dt: number) {
    const { camera, pointer: p, size } = this;
    p.sx = damp(p.sx, p.x, 2.4, dt); p.sy = damp(p.sy, p.y, 2.4, dt);
    camera.position.set(eye[0], eye[1], eye[2]);
    camera.lookAt(at[0], at[1], at[2]);
    camera.translateX(p.sx * 0.07); camera.translateY(-p.sy * 0.035);
    camera.lookAt(at[0], at[1], at[2]);
    // The picture is framed for the free part of the window, and goes on behind what covers the rest.
    const free = 1 - Math.min(0.6, this.floor / size.h);
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fovFor(fov, aspect / free) / 2)) / free));
    camera.aspect = aspect;
    camera.setViewOffset(size.w, size.h, -sx * size.w, (sy * free + (1 - free) / 2) * size.h, size.w, size.h);
  }

  private nearer(k: number, part: NonNullable<Stage["lies"]>, hang: Screens["hang"]) {
    const { camera, size } = this, fov = 34, far = (SCREEN.width * hang.size * size.h) / (part.width * 2 * Math.tan(MathUtils.degToRad(fov / 2)));
    const x = camera.view?.offsetX ?? 0, y = camera.view?.offsetY ?? 0, to = MathUtils.lerp;
    camera.position.lerp(this.v.set(hang.x - far, hang.y, hang.z), k);
    camera.quaternion.slerp(TO_WALL, k);
    camera.fov = to(camera.fov, fov, k);
    camera.setViewOffset(size.w, size.h, to(x, size.w / 2 - part.left - part.width / 2, k), to(y, size.h / 2 - part.top - part.height / 2, k), size.w, size.h);
  }

  /** Keeps the buttons for things in the room on those things, unless he is in front of them. */
  private pin() {
    const near = this.scene === "home", { person } = this, { x, z } = person.position, eye = this.camera.position, here = person.model.visible;
    const him = this.w.set(x, person.top, z).project(this.camera), top = him.y, mid = him.x, far = Math.hypot(x - eye.x, z - eye.z);
    const wide = person.half / (far * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    for (const { el, at } of this.spots) {
      const v = (at ? this.v.copy(at) : this.v.set(x, person.top + 0.13, z)).project(this.camera);
      const behind = at ? here && Math.abs(v.x - mid) < wide && v.y < top && Math.hypot(at.x - eye.x, at.z - eye.z) > far : !here;
      const available = el.dataset.spot === "books" || el.dataset.spot === "drawer"
        ? this.scene === "stack"
        : near && (el.dataset.spot !== "monitor" || !!document.getElementById("work"));
      const on = available && !behind && v.z < 1 && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.9;
      if (on) el.style.transform = `translate(${((v.x * 0.5 + 0.5) * this.size.w).toFixed(1)}px, ${((0.5 - v.y * 0.5) * this.size.h).toFixed(1)}px)`;
      if (el.hidden === on) el.hidden = !on;
    }
  }

  /** Draws fewer points when a device cannot keep up, and more again when it can. */
  private adapt(dt: number) {
    const p = this.pace;
    p.sum += dt; p.n++;
    if (p.n < 45) return;
    const ms = (p.sum / p.n) * 1000;
    p.sum = p.n = 0;
    p.calm = ms < 18.5 ? p.calm + 1 : 0;
    if (ms > 21 && this.ratio > this.minimum) this.ratio = Math.max(this.minimum, this.ratio * clamp(17 / ms, 0.72, 0.92));
    else if (p.calm >= 3 && this.ratio < this.ceiling) this.ratio = Math.min(this.ceiling, this.ratio + 0.125);
    else return;
    p.calm = 0;
    this.resize();
  }

  dispose() {
    this.off.forEach((f) => f());
    this.watch.disconnect();
    this.screens?.dispose();
    this.jar?.dispose();
    this.corner?.dispose();
    this.person?.dispose();
    this.room?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
