import {
  BufferGeometry, CanvasTexture, Color, CustomBlending, Euler, Group, InstancedMesh, LatheGeometry, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3, type PerspectiveCamera, type Scene,
} from "three";
import { away, END, fall, folds, HOVER, lean, page, spin } from "./flight";
import { COMMON, type Light } from "./light";
import { crease, dice, heap, sheet, SHUT, type Rest } from "./paper";
import { JAR, PAPER } from "./plan";

/** More papers than this are not drawn. By then the jar looks well filled. */
export const MOST = 32;
/** The outside of a sheet that a visitor sends, and of all the others. */
const OWN = "#cdef83", OTHERS = ["#f6f1e4", "#efe0a6", "#fbf9f3", "#bfd6de", "#f3e9d2", "#fbf9f3", "#ecc9a8", "#f6f1e4"];
const { lerp } = MathUtils;
/** Which way the visitor looks at it from, as a turn about the upright axis. */
const FRONT = 1.22;
/** A small lamp of its own hangs over the table, in the same nine numbers that the light in the air is kept in. */
const LAMP = (() => {
  const { x, y, z } = new Vector3(0.62, 0.62, 0.48).normalize(), c = new Color("#ffe6c6"), strength = 0.6 * Math.PI;
  const way = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
  return way.map((v, k) => new Vector3(c.r, c.g, c.b).multiplyScalar(v * strength * (k ? (k < 4 ? 2 / 3 : 1 / 4) : 1.3)));
})();

/** Clear glass: it shows what is around it most where it turns away, and is a little green where one looks along its wall. */
const GLASS = {
  vertexShader: "varying vec3 vWorld, vNormal; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormal = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `varying vec3 vWorld, vNormal;\n${COMMON}
  void main() {
    vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld), r = reflect(-v, n);
    float nv = clamp(dot(n, v), 0.0, 1.0), f = 0.045 + 0.955 * pow(1.0 - nv, 4.2), edge = pow(1.0 - nv, 3.0);
    vec3 lamps = uGroup[3] * 0.16 + uGroup[1] * 0.1 + uGroup[2] * 0.05;
    // A lamp of the room stands in it as an upright streak.
    float a = atan(r.z, r.x), high = smoothstep(-0.5, 0.1, r.y) * (1.0 - smoothstep(0.55, 0.9, r.y));
    float streak = (exp(-pow((a - 0.62) * 13.0, 2.0)) + exp(-pow((a - 1.55) * 20.0, 2.0)) * 0.4) * high;
    vec3 c = mirrored(vWorld, r, 0.06) * f + lamps * (streak * 0.55 + edge * vec3(0.3, 0.4, 0.34));
    show(c, 1.0);
    gl_FragColor.a = edge * 0.3 + 0.02;
  }`,
};

/** Its outline from the axis outwards: a thick foot, a straight wall, a shoulder, and a lip that is round on top. */
function outline() {
  const { radius: r, height: h, neck } = JAR, wall = 0.0055, at: [number, number][] = [];
  const arc = (x: number, y: number, size: number, from: number, to: number, steps: number) => { for (let i = 0; i <= steps; i++) { const a = MathUtils.degToRad(lerp(from, to, i / steps)); at.push([x + Math.cos(a) * size, y + Math.sin(a) * size]); } };
  at.push([0.0001, 0.004]);
  arc(r - 0.018, 0.018, 0.018, -90, 0, 6);
  at.push([r, h * 0.45]);
  arc(r - 0.045, h - 0.085, 0.045, 0, 62, 7);
  at.push([neck + 0.004, h - 0.034]);
  arc(neck + 0.002, h - 0.012, 0.0085, -60, 205, 12); // the lip
  at.push([neck - wall, h - 0.036]);
  arc(r - 0.045, h - 0.085, 0.045 - wall, 62, 0, 7);
  at.push([r - wall, h * 0.45]);
  arc(r - 0.018, 0.024, 0.018 - wall, 0, -90, 5);
  at.push([0.0001, 0.014]);
  return at.map(([x, y]) => new Vector2(x, y));
}

/** What is written on the page, copied word by word to where it stands there. */
function copy(el: HTMLElement) {
  const box = el.getBoundingClientRect(), k = Math.min(devicePixelRatio > 2 ? devicePixelRatio : 2, 1600 / box.width), c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = Math.round(box.width * k); c.height = Math.round(box.height * k);
  g.scale(k, k); g.translate(-box.left, -box.top);
  g.fillStyle = getComputedStyle(el).backgroundColor; g.fillRect(box.left, box.top, box.width, box.height);
  g.fillStyle = "#1b1c2030";
  for (const lines of el.querySelectorAll("[data-rows]")) {
    const r = lines.getBoundingClientRect(), row = parseFloat(getComputedStyle(lines).lineHeight);
    for (let y = r.top + row - 1; y < r.bottom; y += row) g.fillRect(box.left, y, box.width, 1);
  }
  const range = document.createRange(), words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (t) => (t.parentElement!.closest("textarea") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  g.textBaseline = "alphabetic";
  while (words.nextNode()) {
    const node = words.currentNode as Text, style = getComputedStyle(node.parentElement!);
    g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`; g.fillStyle = style.color === "rgba(0, 0, 0, 0)" ? "#1b1c20" : style.color;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText("x");
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      // A long word may go over several lines, so each letter knows its place, and letters on one line are drawn together.
      let from = index, top: number | null = null;
      const draw = (to: number) => { range.setStart(node, from); range.setEnd(node, to); const r = range.getClientRects()[0]; if (r) g.fillText(node.data.slice(from, to), r.left, r.top + (r.height + up - down) / 2); };
      if (word.length > 14) for (let i = index; i < index + word.length; i++) { range.setStart(node, i); range.setEnd(node, i + 1); const r = range.getBoundingClientRect(); if (top !== null && r.top > top + 4) { draw(i); from = i; } top = r.top; }
      draw(index + word.length);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}

function label(text: string) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = 512; c.height = 224;
  g.fillStyle = "#efe7d6"; g.fillRect(0, 0, 512, 224);
  g.strokeStyle = "#1b1c20"; g.lineWidth = 3; g.strokeRect(16, 16, 480, 192);
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-hubot").trim() || "sans-serif";
  let px = 84;
  do g.font = `700 expanded ${px}px ${font}`; while (g.measureText(text).width > 420 && --px > 20);
  g.fillStyle = "#1b1c20"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(text, 256, 112 + px * 0.35);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

type Way = { el: HTMLElement; at: number; to: number; /** The place on the heap it goes to or comes from. */ slot: number; done: (() => void) | null };

/** The jar of questions on the table by the window, and the one sheet that is on its way in or out. */
export class Jar {
  /** Where the visitor's eyes should go, and his: the travelling paper, or the mouth of the jar. */
  readonly focus = new Vector3(JAR.x, JAR.y + JAR.height, JAR.z);
  private all = new Group();
  private air = Array.from({ length: 27 }, () => new Vector3());
  private places: Rest[];
  private pile: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private paper: Mesh<BufferGeometry, ShaderMaterial>;
  private parts: Mesh[] = [];
  /** How many papers lie in it, and which of them the visitor has put there or taken out. */
  private count = 0;
  private own = new Set<number>();
  private kinds: string[];
  private out = -1;
  private way: Way | null = null;
  private time = 0;
  private folded = "";
  private a = new Vector3(); private b = new Vector3(); private c = new Vector3(); private d = new Vector3();
  private p = new Quaternion(); private q = new Quaternion(); private turn = new Quaternion(); private e = new Euler(); private m = new Matrix4();

  constructor(private world: Scene, private light: Light, text: string) {
    const { all, air } = this, w = PAPER.w / 2, h = PAPER.h / 2;
    all.position.set(JAR.x, JAR.y, JAR.z);
    const wall = new Mesh(new LatheGeometry(outline(), 56), new ShaderMaterial({ ...GLASS, uniforms: { ...light.u }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    wall.renderOrder = 4;
    // A paper label goes round the front of it.
    const size = 0.135, strip = new PlaneGeometry(size, size * 0.4375, 14, 1), at = strip.attributes.position, r = JAR.radius + 0.0008;
    for (let i = 0; i < at.count; i++) { const a = at.getX(i) / r; at.setXYZ(i, Math.sin(a) * r, at.getY(i), Math.cos(a) * r); }
    strip.computeVertexNormals();
    const tag = new Mesh(strip, light.moving({ colour: label(text), both: true, rough: 0.7, air }));
    tag.rotation.y = FRONT - 0.2; tag.position.y = JAR.height * 0.56;
    this.parts = [wall, tag];

    const folded = sheet(PAPER.w, PAPER.h, 3, 3);
    crease(folded, PAPER.w, PAPER.h, SHUT.over, SHUT.across);
    this.places = heap(MOST, w, h, JAR.radius - 0.009);
    const random = dice(3);
    this.kinds = this.places.map(() => OTHERS[Math.floor(random() * OTHERS.length)]);
    this.pile = new InstancedMesh(folded, light.moving({ each: true, both: true, rough: 0.8, air }), MOST);
    for (let i = 0; i < MOST; i++) this.pile.setColorAt(i, new Color("#fff"));
    this.pile.count = 0; this.pile.frustumCulled = false; this.pile.position.y = 0.0145;
    all.add(wall, tag, this.pile);

    this.paper = new Mesh(sheet(PAPER.w, PAPER.h, 10, 8), light.moving({ colour: new Texture(), back: new Color(OWN), both: true, rough: 0.8, air }));
    this.paper.visible = false; this.paper.frustumCulled = false;
    world.add(all, this.paper);
  }

  /** How many papers lie in it. A visitor's own ones stay where they are. */
  fill(n: number) { this.count = Math.min(MOST, Math.max(0, n)); this.lay(); }

  private outside(i: number) { return this.own.has(i) ? OWN : this.kinds[i]; }
  private lay() {
    const { pile, places, m } = this, one = this.b.set(1, 1, 1), none = this.c.set(0, 0, 0), top = Math.max(0, ...places.slice(0, this.count).map((r) => r.at[1]));
    const tint = new Color();
    pile.count = this.count;
    for (let i = 0; i < this.count; i++) {
      const { at, turn } = places[i];
      pile.setMatrixAt(i, m.compose(this.a.set(...at), this.q.set(...turn), i === this.out ? none : one));
      // The deeper down, the less light gets there.
      const dark = 0.4 + 0.6 * Math.exp(-Math.max(0, top - at[1] - 0.01) / 0.05);
      pile.setColorAt(i, tint.set(this.outside(i)).multiplyScalar(dark));
    }
    pile.instanceMatrix.needsUpdate = true;
    if (pile.instanceColor) pile.instanceColor.needsUpdate = true;
  }

  /** Whether a paper is on its way or waits above the jar. */
  get busy() { return !!this.way; }

  /** Lifts the sheet off the page, folds it and holds it over the jar. It resolves once it is there. */
  lift(el: HTMLElement) {
    this.dress(el, OWN);
    this.way = { el, at: 0, to: HOVER, slot: Math.min(this.count, MOST - 1), done: null };
    return this.arrival();
  }
  /** Lets go of it. It resolves once it lies on the heap. */
  drop() { return this.send(END); }
  /** Brings it back to the page. It resolves once it lies there, and stays until the page shows it again and calls `finish`. */
  back() { return this.send(0); }
  /** Takes a paper out of the heap, the `i`th from the top that is not the visitor's own, and opens it where `el` is. */
  pull(el: HTMLElement, i: number) {
    const free = [...Array(this.count).keys()].filter((k) => !this.own.has(k)).reverse();
    this.out = free[i % free.length] ?? 0; this.lay();
    this.dress(el, this.outside(this.out));
    this.way = { el, at: END, to: 0, slot: this.out, done: null };
    return this.arrival();
  }
  /** Puts the one that was taken out back in. */
  put(el: HTMLElement) {
    this.dress(el, this.outside(this.out));
    this.way = { el, at: 0, to: END, slot: this.out, done: null };
    return this.arrival();
  }

  private send(to: number) { if (this.way) this.way.to = to; return this.arrival(); }
  private arrival() {
    const { way } = this;
    if (!way || way.at === way.to) return Promise.resolve();
    return new Promise<void>((done) => { way.done?.(); way.done = done; });
  }
  private dress(el: HTMLElement, outside: string) {
    this.finish();
    const { uniforms } = this.paper.material;
    uniforms.uBack.value.set(outside);
    (uniforms.tColour.value as Texture).dispose();
    uniforms.tColour.value = copy(el);
    this.paper.visible = true;
  }
  /** Takes it out of the air. It is where it was going to then: on the page, or on the heap. */
  finish() {
    const { way } = this;
    if (!way) return;
    way.at = way.to === 0 ? 0 : END;
    this.settle(way);
  }
  private settle(way: Way) {
    this.way = null;
    this.paper.visible = false;
    if (way.at === END) {
      if (way.slot === this.out) this.out = -1;
      else { this.own.add(way.slot); this.count = Math.min(MOST, Math.max(this.count, way.slot + 1)); }
      this.lay();
    }
    this.focus.set(JAR.x, JAR.y + JAR.height, JAR.z);
    way.done?.();
  }

  update(dt: number, camera: PerspectiveCamera, view: { w: number; h: number }) {
    this.time += dt;
    const { way } = this, v = this.a.copy(this.all.position).setY(JAR.y + 0.18).project(camera);
    this.all.visible = v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.4;
    if (this.all.visible || way) { this.light.around(JAR.x, JAR.z, this.air); this.air.forEach((v, i) => v.add(LAMP[i % 9])); }
    if (!way) return;
    const step = way.to > way.at ? dt : -dt * 1.4;
    way.at = Math.abs(way.to - way.at) <= Math.abs(step) ? way.to : way.at + step;
    this.pose(way, camera, view);
    if (way.at !== way.to) return;
    const done = way.done;
    way.done = null;
    if (way.to === END) this.settle(way);
    done?.();
  }

  /** Where the sheet is at this moment, and how it is folded. */
  private pose(way: Way, camera: PerspectiveCamera, view: { w: number; h: number }) {
    const { paper, places, a, b, c, d, p, q, turn, e } = this, t = way.at, r = way.el.getBoundingClientRect(), k = away(t), rest = places[way.slot];
    // On the page: exactly as large as it is there, and just where it is, whatever the camera does meanwhile.
    const far = (PAPER.w * view.h) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * r.width);
    const ahead = camera.getWorldDirection(b), ray = a.set(((r.left + r.width / 2) / view.w) * 2 - 1, 1 - ((r.top + r.height / 2) / view.h) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    const start = ray.multiplyScalar(far / ray.dot(ahead)).add(camera.position);
    // Over the mouth of the jar, where it breathes a little until it may fall.
    const f = fall(t), mouth = c.set(JAR.x, JAR.y + JAR.height + 0.15 + Math.sin(this.time * 2.3) * 0.006 * (1 - f.rest), JAR.z);
    // An arc: up and away from the visitor first, then down to it from above.
    const up = 1 - (1 - k) ** 2, s = paper.position.lerpVectors(start, mouth, k);
    s.y += Math.sin(k * Math.PI) * 0.03 + Math.sin(up * Math.PI) * 0.03;
    p.setFromEuler(e.set(-Math.PI / 2 + 0.34, 0, 0.5, "YXZ")).premultiply(turn.setFromEuler(e.set(0, FRONT, 0)));
    q.copy(camera.quaternion).slerp(p, k).multiply(turn.setFromEuler(e.set(lean(t), spin(t), Math.sin(k * Math.PI) * 0.5)));
    if (t > HOVER) {
      const low = d.set(JAR.x + rest.at[0], JAR.y + 0.0145 + rest.at[1], JAR.z + rest.at[2]), fallen = 1 - f.height;
      s.set(lerp(mouth.x, low.x, fallen * fallen) + f.slip, lerp(low.y, mouth.y, f.height), lerp(mouth.z, low.z, fallen * fallen) + f.slip * 0.6);
      q.multiply(turn.setFromEuler(e.set(f.tip * 0.7, f.tip, 0))).slerp(p.set(...rest.turn), f.rest);
    }
    paper.quaternion.copy(q);
    const { over, across, bend } = folds(t), h = lerp((PAPER.w * r.height) / r.width, PAPER.h, Math.min(1, t / 0.7)), now = `${over.toFixed(4)} ${across.toFixed(4)} ${bend.toFixed(3)} ${h.toFixed(4)}`;
    if (now !== this.folded) { this.folded = now; crease(paper.geometry, PAPER.w, h, over, across, bend); }
    paper.material.uniforms.uPage.value = page(t);
    this.focus.copy(s);
  }

  dispose() {
    this.finish();
    this.world.remove(this.all, this.paper);
    for (const m of [...this.parts, this.pile, this.paper]) { m.geometry.dispose(); (m.material as ShaderMaterial).uniforms.tColour?.value?.dispose(); (m.material as ShaderMaterial).dispose(); }
    this.pile.dispose();
  }
}
