import {
  CanvasTexture, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3,
  type PerspectiveCamera, type Scene, type Texture,
} from "three";
import { ROOM } from "./plan";
import { centre, SCREEN, slot, through } from "./rail";

/** Where the middle screen hangs, and where a smaller one hangs in the narrow picture of a phone. */
const HANG = { x: ROOM.right - 1.05, y: 1.55, z: 1.7, size: 1 }, HIGH = { ...HANG, y: 1.98, size: 0.84 };

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** A picture with round corners. Colours are shown as they are, because these are screens and not paint. */
const PICTURE = /* glsl */ `
uniform sampler2D map; uniform vec2 size; uniform float light, shown, ready; uniform vec3 tint;
varying vec2 vUv;
void main() {
  vec2 p = abs((vUv - 0.5) * size) - size * 0.5 + 0.045;
  float d = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - 0.045, edge = fwidth(d);
  float inside = 1.0 - smoothstep(-edge, edge, d);
  vec3 picture = mix(tint * 0.5, texture2D(map, vUv).rgb, ready);
  gl_FragColor = vec4(mix(tint * 0.06, picture, light), inside * shown);
  #include <colorspace_fragment>
}`;
const NUMBER = /* glsl */ `
uniform sampler2D map; uniform float shown; uniform vec3 tint;
varying vec2 vUv;
void main() { gl_FragColor = vec4(tint, texture2D(map, vUv).a * shown); 
  #include <colorspace_fragment>
}`;

type Card = { li: HTMLElement; group: Group; screen: ShaderMaterial; number: ShaderMaterial; img: HTMLImageElement | null };

/** The projects as large screens along the wall. The page's own list supplies pictures and words and is moved to fit. */
export class Screens {
  private all = new Group();
  private cards: Card[] = [];
  private plane = new PlaneGeometry(SCREEN.width, SCREEN.height, 24, 1);
  private accent = new Color("#a5dfba");
  private quiet = new Color("#f4f2ed");
  private a = new Vector3();
  private b = new Vector3();
  private seen = false;
  /** Where the middle one hangs at present. */
  hang = HANG;
  /** How far the visitor is past the last one. */
  past = 0;

  constructor(private show: HTMLElement, private world: Scene) {
    const at = this.plane.attributes.position;
    for (let i = 0; i < at.count; i++) at.setZ(i, -(at.getX(i) ** 2) / 7);
    const items = [...show.querySelectorAll<HTMLElement>(".show-rail > li")];
    this.cards = items.map((li, i) => {
      const img = li.querySelector("img"), tint = new Color(li.dataset.tint ?? "#c98a3a");
      const base = { vertexShader: VERTEX, transparent: true, depthWrite: false };
      const screen = new ShaderMaterial({ ...base, fragmentShader: PICTURE, uniforms: { map: { value: null }, size: { value: [SCREEN.width, SCREEN.height] }, light: { value: 1 }, shown: { value: 0 }, ready: { value: 0 }, tint: { value: tint } } });
      const number = new ShaderMaterial({ ...base, side: DoubleSide, fragmentShader: NUMBER, uniforms: { map: { value: digits(i + 1) }, shown: { value: 0 }, tint: { value: this.quiet.clone() } } });
      const group = new Group(), face = new Mesh(this.plane, screen), n = new Mesh(new PlaneGeometry(1.32, 0.88), number);
      n.position.set(-SCREEN.width / 2 + 0.56, SCREEN.height / 2 + 0.1, -0.16);
      n.renderOrder = 2; face.renderOrder = 3; n.name = "number";
      group.add(n, face);
      this.all.add(group);
      return { li, group, screen, number, img };
    });
    this.all.visible = false;
    world.add(this.all);
    show.dataset.in3d = "";
  }

  /** Whether the visitor is close enough for the pictures to be worth fetching. */
  private fetch() {
    if (this.seen) return;
    this.seen = true;
    for (const { li, img, screen } of this.cards) {
      if (!img) { screen.uniforms.map.value = sign(li.querySelector("h3")?.textContent ?? "", li.dataset.tint ?? "#444"); screen.uniforms.ready.value = 1; continue; }
      img.loading = "eager";
      void img.decode().catch(() => {}).then(() => {
        if (!img.naturalWidth) return;
        // Drawn once onto a canvas, because the size a responsive picture reports is not the size of its file.
        const c = document.createElement("canvas"), scale = Math.max(1, SCREEN.width / SCREEN.height / (img.naturalWidth / img.naturalHeight));
        c.width = Math.min(img.naturalWidth, innerWidth < 900 ? 1080 : 1440); c.height = Math.round((c.width * SCREEN.height) / SCREEN.width);
        // It fills the screen, and the top of the page stays in view.
        const h = c.height * scale, w = (h * img.naturalWidth) / img.naturalHeight;
        const context = c.getContext("2d")!;
        context.imageSmoothingQuality = "high";
        context.drawImage(img, (c.width - w) / 2, 0, w, h);
        const t = new CanvasTexture(c);
        t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
        screen.uniforms.map.value = t; screen.uniforms.ready.value = 1;
      });
    }
  }

  /** `shown` fades the row in and out as the visitor comes and goes. `close` leaves only the middle one. */
  update(shown: number, camera: PerspectiveCamera, view: { w: number; h: number }, close = 0) {
    const hang = (this.hang = view.w < view.h ? HIGH : HANG);
    this.all.visible = shown > 0.01;
    const { p, past } = through(this.show);
    this.past = past;
    const words = shown * Math.max(0, 1 - past * 2.6);
    this.show.style.setProperty("--shown", words.toFixed(3));
    if (!this.all.visible) return;
    this.fetch();
    // After the last one the row goes on its way, and the wall is free.
    const at = centre(p, this.cards.length) + past * past * 2.4;
    this.cards.forEach(({ li, group, screen, number }, i) => {
      group.getObjectByName("number")!.visible = hang === HANG; // on a phone there is no room for it
      const s = slot(i - at, i), out = Math.max(0, 1 - Math.max(0, Math.abs(i - at) - 1.1) * 1.4) * (Math.abs(i - at) < 0.5 ? 1 : 1 - close);
      group.position.set(hang.x + s.back, hang.y + s.up, hang.z + s.along * hang.size);
      group.rotation.y = -Math.PI / 2 - s.turn;
      group.scale.setScalar(s.size * hang.size);
      screen.uniforms.light.value = 0.12 + s.light * 0.88;
      screen.uniforms.shown.value = shown * out;
      // Those that have had their turn give way to the heading.
      number.uniforms.shown.value = shown * out * (1 - close) * (0.25 + s.light * 0.75) * Math.min(1, Math.max(0, 1 + (i - at) * 1.6));
      number.uniforms.tint.value.copy(this.quiet).lerp(this.accent, s.words);
      group.visible = out > 0;
      group.updateMatrixWorld(true);
      // The words stand under the screen and the link covers it, both as ordinary parts of the page.
      const corner = (x: number, y: number, v: Vector3) => { v.set(x * SCREEN.width / 2, y * SCREEN.height / 2, 0).applyMatrix4(group.matrixWorld).project(camera); return { x: (v.x * 0.5 + 0.5) * view.w, y: (0.5 - v.y * 0.5) * view.h, z: v.z }; };
      const tl = corner(-1, 1, this.a), br = corner(1, -1, this.b), left = Math.min(tl.x, br.x), width = Math.abs(br.x - tl.x);
      const st = li.style;
      st.setProperty("--x", `${left.toFixed(1)}px`); st.setProperty("--y", `${tl.y.toFixed(1)}px`);
      st.setProperty("--w", `${width.toFixed(1)}px`); st.setProperty("--h", `${(br.y - tl.y).toFixed(1)}px`);
      st.setProperty("--words", (s.words * words).toFixed(3));
      st.visibility = out > 0.05 && words > 0.1 ? "" : "hidden";
    });
  }

  dispose() {
    delete this.show.dataset.in3d;
    this.world.remove(this.all);
    this.plane.dispose();
    for (const { screen, number, group, li } of this.cards) {
      li.removeAttribute("style");
      li.style.setProperty("--tint", li.dataset.tint ?? "");
      (screen.uniforms.map.value as Texture | null)?.dispose(); (number.uniforms.map.value as Texture).dispose();
      screen.dispose(); number.dispose();
      (group.children[0] as Mesh).geometry.dispose();
    }
  }
}

/** For a project without a picture: its name. */
function sign(name: string, tint: string) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = 1024; c.height = 640;
  g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#f4f2ed"; g.textBaseline = "alphabetic";
  g.font = `700 150px ${getComputedStyle(document.documentElement).getPropertyValue("--font-hubot") || "sans-serif"}`;
  g.fillText(name, 60, 570, 900);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** A number drawn as an outline, in the type of the page. */
function digits(n: number) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = 768; c.height = 512;
  g.font = `800 440px ${getComputedStyle(document.documentElement).getPropertyValue("--font-mona") || "sans-serif"}`;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 9; g.strokeStyle = "#fff"; g.lineJoin = "round";
  g.strokeText(String(n).padStart(2, "0"), 384, 268);
  // The letter itself is cut out again, and with it the lines where its parts overlap.
  g.globalCompositeOperation = "destination-out";
  g.fillText(String(n).padStart(2, "0"), 384, 268);
  const t = new CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
