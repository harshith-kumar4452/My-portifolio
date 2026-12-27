import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, PlaneGeometry,
  RepeatWrapping, ShaderMaterial, SRGBColorSpace, Texture, type Material, type MeshStandardMaterial, type Object3D, type Scene, type WebGLRenderer,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Displays } from "./displays";
import { COMMON, GROUPS, Light, type Facts, type Mood } from "./light";
import { papers } from "./papers";
import { ROOM, SEAT, WINDOW } from "./plan";

export type Room = {
  chair: Group; light: Light;
  /** Gives something that moves its light. The function that comes back sets the colours of its materials by name. */
  dress(model: Object3D): (colours: Record<string, string>) => void;
  update(dt: number, mood: Mood): void; dispose(): void;
};

const HOME = "/workspace/";
/** Lamps: milk glass that glows most where you look straight into it, and takes the light of the room while it is off. */
const GLOW = {
  vertexShader: "attribute vec4 color; varying vec3 vTint, vWorld, vNormal; void main() { vTint = color.rgb * color.rgb; vNormal = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `varying vec3 vTint, vWorld, vNormal;\n${COMMON}\nuniform int uOwn;
  void main() {
    vec3 g = uGroup[uOwn], n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
    float top = max(g.r, max(g.g, g.b)), nv = clamp(dot(n, v), 0.0, 1.0);
    vec3 own = vTint * top * mix(0.34, 1.3, nv * nv) * (uOwn == 4 ? mix(vec3(1.0), g / max(0.001, top), 0.7) : vec3(1.0));
    vec3 milk = mirrored(vWorld, n, 1.0) * 0.62 + mirrored(vWorld, reflect(-v, n), 0.12) * (0.04 + 0.5 * pow(1.0 - nv, 5.0));
    show(own + milk, 1.0);
  }`,
};
const next = () => new Promise((r) => requestAnimationFrame(r));

/** Pictures are unpacked away from the page's own thread, and sent to the graphics card one at a time. */
async function picture(name: string, { colour = false, tiled = false } = {}) {
  const bitmap = await new ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }).loadAsync(`${HOME}${name}.webp`);
  const t = new Texture(bitmap as unknown as HTMLImageElement);
  t.flipY = false; t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  if (tiled) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; } else { t.generateMipmaps = false; t.minFilter = LinearFilter; }
  t.needsUpdate = true;
  return t;
}

/** The room itself, from the files that /workspace makes. */
export async function furnish(renderer: WebGLRenderer, world: Scene, lite: boolean): Promise<Room> {
  const small = lite ? "-s" : "", tiled = { tiled: true }, both = { tiled: true, colour: true };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [model, air, mirror, town, floor, floorN, walnut, walnutN, rug, rugN, wallN, things, thingsN, ...lights] = await Promise.all([
    loader.loadAsync(`${HOME}room.glb`), fetch(`${HOME}air.bin`).then((r) => { if (!r.ok) throw new Error("no light"); return r.arrayBuffer(); }),
    picture(`mirror${small}`), picture("town", { colour: true }), picture("floor", both), picture("floor-n", tiled), picture("walnut", both), picture("walnut-n", tiled),
    picture("rug", both), picture("rug-n", tiled), picture("wall-n", tiled), picture("things", both), picture("things-n", tiled), ...GROUPS.map((g) => picture(`light-${g}${small}`)),
  ]);
  const light = new Light(renderer, model.scene.userData as Facts, mirror, air, lite), { u } = light;
  [u.tSun.value, u.tSky.value, u.tDesk.value, u.tRoom.value, u.tWash.value] = lights;
  const pictures = [mirror, town, floor, floorN, walnut, walnutN, rug, rugN, wallN, things, thingsN, ...lights];
  await document.fonts.ready;
  const paper = papers(), displays = new Displays(light, lite);
  for (const t of [...pictures, paper]) { renderer.initTexture(t); await next(); }

  const tint = (r: number, g: number, b: number) => new Color(r, g, b), all = new Group(), live: Record<string, Object3D> = {};
  // Everything of one kind is one piece, so the whole room is drawn in a dozen strokes.
  const paints: Record<string, (tile: number) => Material> = {
    floor: (tile) => light.still({ colour: floor, relief: floorN, tile, tint: tint(0.9, 0.85, 0.8), rough: [0.55, 0.16], ground: true }),
    walnut: (tile) => light.still({ colour: walnut, relief: walnutN, tile, tint: tint(0.72, 0.65, 0.6), rough: [0.7, 0.12], bump: 0.5 }),
    rug: (tile) => light.still({ colour: rug, relief: rugN, tile, tint: tint(0.82, 0.8, 0.78), rough: [1, 0], ground: true }),
    plaster: (tile) => light.still({ relief: wallN, tile, tinted: true, bump: 1.3 }),
    paint: () => light.still({ tinted: true, ground: true }),
    asset: () => light.still({ colour: things, relief: thingsN, rough: [1, 0] }),
    leaf: () => light.still({ colour: things, relief: thingsN, rough: [1, 0], both: true }),
    paper: () => light.still({ colour: paper, rough: [0, 0.55] }),
  };
  const lamps = { "glow desk": 2, "glow room": 3, "glow wash": 4 };
  const sources: ShaderMaterial[] = [];
  for (const o of [...model.scene.children]) {
    const kind = o.userData.kind as string | undefined, tile = (o.userData.tile as number) ?? 1;
    o.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      (m.material as Material).dispose();
      const name = m.name.replaceAll("_", " ");
      if (kind === "glow") {
        const s = new ShaderMaterial({ ...GLOW, uniforms: { ...u, uOwn: { value: lamps[name as keyof typeof lamps] ?? 3 } } });
        sources.push(s); m.material = s;
      } else if (kind) m.material = paints[kind](tile);
      else if (displays.paint[m.name]) m.material = displays.paint[m.name];
      else { m.material = light.moving({ tinted: true }); live[m.name] = o; }
      m.frustumCulled = !kind;
    });
    all.add(o);
  }

  // His chair turns about its own foot.
  const chair = new Group();
  chair.position.set(SEAT.x, 0, SEAT.z); chair.rotation.y = SEAT.desk;
  chair.add(live.chair);
  light.casts(chair);
  all.add(chair);

  const view = outside(town), glass = pane(light);
  all.add(view, glass);
  world.add(all);
  const hands = [live.hour_hand, live.minute_hand];
  const start = new Date();

  return {
    chair, light,
    dress(body) {
      const paint = new Map<string, ShaderMaterial>();
      body.traverse((m) => {
        if (!(m instanceof Mesh)) return;
        const old = m.material as MeshStandardMaterial;
        if (!paint.has(old.name)) paint.set(old.name, light.moving({ tint: old.color.clone(), rough: old.roughness, edge: /^(skin|hair|brows|beard|eye|iris|pupil|mouth|tongue)/.test(old.name) ? 0.1 : 0.45 }));
        m.material = paint.get(old.name)!;
        old.dispose();
      });
      light.casts(body);
      return (colours) => paint.forEach((m, name) => { if (colours[name]) (m.uniforms.uTint.value as Color).set(colours[name]); });
    },
    update(dt, mood) {
      light.set(mood, dt);
      displays.update(dt);
      (view.material as ShaderMaterial).uniforms.uNight.value = Math.min(1, Math.max(0, (mood.hour - 0.18) / 0.5));
      // The clock shows the visitor's own time.
      const now = start.getHours() * 60 + start.getMinutes();
      hands[0]?.rotation.set(0, 0, -(now / 720) * Math.PI * 2); hands[1]?.rotation.set(0, 0, -((now % 60) / 60) * Math.PI * 2);
    },
    dispose() {
      world.remove(all);
      all.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
      [...pictures, paper].forEach((t) => { (t.image as unknown as ImageBitmap | undefined)?.close?.(); t.dispose(); });
      sources.forEach((m) => m.dispose()); displays.dispose(); light.dispose();
      (view.material as Material).dispose(); (glass.material as Material).dispose();
    },
  };
}

/** The town across the lake: one long picture for the last sun and one for the night, bent round the window. */
function outside(map: Texture) {
  const far = 60, [from, to, low, high] = [-70, 50, -19, 23].map((d) => (d * Math.PI) / 180), nx = 32, ny = 10;
  const at: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const a = to + ((from - to) * i) / nx, e = low + ((high - low) * j) / ny;
    at.push(ROOM.left - Math.cos(a) * far, 1.5 + Math.tan(e) * far, -0.55 + Math.sin(a) * far); uv.push(i / nx, j / ny);
    if (i < nx && j < ny) { const k = j * (nx + 1) + i; index.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index);
  const m = new Mesh(g, new ShaderMaterial({
    toneMapped: false, uniforms: { map: { value: map }, uNight: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float uNight;
    void main() {
      vec2 a = vec2(vUv.x, 0.5 + clamp(vUv.y, 0.002, 0.998) * 0.5); float t = smoothstep(0.0, 1.0, uNight);
      vec3 day = texture2D(map, a).rgb * 1.35, night = texture2D(map, a - vec2(0.0, 0.5)).rgb;
      gl_FragColor = linearToOutputTexel(vec4(mix(day, night, t), 1.0));
    }`,
  }));
  m.frustumCulled = false;
  return m;
}

/** The glass. By day nobody sees it; at night the room looks back out of it. */
function pane(light: Light) {
  const w = WINDOW.front - WINDOW.back, h = WINDOW.high - WINDOW.low;
  const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...light.u },
    vertexShader: "varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vWorld;\n${COMMON}\nvoid main() { vec3 v = normalize(cameraPosition - vWorld); float f = 0.05 + 0.95 * pow(1.0 - clamp(v.x, 0.0, 1.0), 5.0); show(mirrored(vWorld, vec3(abs(v.x), -v.yz), 0.05) * f * 1.3, 1.0); }`,
  }));
  m.rotation.y = Math.PI / 2; m.position.set(ROOM.left - 0.22, (WINDOW.low + WINDOW.high) / 2, (WINDOW.back + WINDOW.front) / 2);
  m.renderOrder = 1;
  return m;
}
