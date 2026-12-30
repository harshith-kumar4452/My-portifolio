import {
  Color, DepthTexture, DoubleSide, FrontSide, HalfFloatType, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  MeshDepthMaterial, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, UnsignedIntType, Vector3, Vector4, WebGLRenderTarget,
  type IUniform, type Object3D, type Side, type Texture, type WebGLRenderer,
} from "three";
import { ROOM, SHELF, WINDOW } from "./plan";

/**
 * The light in the room is computed once, in Blender, and only shown here. It is stored in five layers, one for each group of
 * lamps, so that the evening can pass and the walls can take on the colour of a project (see /workspace/bake.py).
 */
export const GROUPS = ["sun", "sky", "desk", "room", "wash"] as const;
export type Group5 = Record<(typeof GROUPS)[number], number>;
export type Mood = { hour: number; tint: Color; tinted: number; bay: number };
/** What the model file says about the light that belongs to it. */
export type Facts = { light: Group5; mirror: Group5; air: Group5; grid: { xs: number[]; ys: number[]; zs: number[] } };

/** The last sun comes in low from the left. The same direction as in /workspace/room.py. */
const [LOW, TURN] = [15, 27].map((d) => (d * Math.PI) / 180);
export const SUN = new Vector3(Math.cos(LOW) * Math.cos(TURN), -Math.sin(LOW), -Math.cos(LOW) * Math.sin(TURN));
/** Layer that everything which throws a moving shadow belongs to. */
export const CASTS = 1;
/** The lamp on the desk: where its bulb is, and where it points. */
const LAMP = { place: new Vector3(-1.452, 1.3, -2.822), aim: new Vector3(-0.268, -0.56, 0.302).normalize() };

const late = (hour: number, a: number, b: number) => Math.min(1, Math.max(0, (hour - a) / (b - a)));

/** Shared by every surface: reading the stored light, reflections, and how bright values become colours on a screen. */
export const COMMON = /* glsl */ `
#define CURVE 50.0
uniform float uTop[5]; uniform vec3 uGroup[5];
uniform sampler2D tMirror; uniform float uSharp; uniform vec3 uBoxLow, uBoxHigh, uEye;
vec3 stored(vec3 v, float top) { return (exp2(v * log2(1.0 + CURVE * top)) - 1.0) / CURVE; }
vec3 mirrored(vec3 p, vec3 r, float rough) {
  vec3 a = (uBoxHigh - p) / r, b = (uBoxLow - p) / r, m = max(a, b);
  float t = min(min(m.x, m.y), m.z);
  vec3 d = p + r * t - uEye;
  float far = length(d); d /= far;
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  // A rough surface gathers its reflection from a wider part of the room.
  float wide = rough * rough * 260.0 * clamp(t / far, 0.04, 1.6);
  return textureLod(tMirror, uv, clamp(log2(max(wide, 1.0)) - uSharp, 0.0, 9.0)).rgb;
}
vec2 gloss(float rough, float nv) {
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = rough * c0 + c1;
  return vec2(-1.04, 1.04) * (min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y) + r.zw;
}
vec3 bumped(vec3 n, vec3 p, vec2 uv, vec2 xy, float k) {
  vec3 dx = dFdx(p), dy = dFdy(p); vec2 ux = dFdx(uv), uy = dFdy(uv);
  vec3 cx = cross(dy, n), cy = cross(n, dx), t = cx * ux.x + cy * uy.x, b = cx * ux.y + cy * uy.y;
  float m = inversesqrt(max(dot(t, t), dot(b, b)) + 1e-20);
  return normalize((t * xy.x + b * xy.y) * m * k + n * sqrt(max(0.05, 1.0 - dot(xy, xy))));
}
vec3 graded(vec3 c) {
  c = pow(toneMapping(c), vec3(1.105));
  return max(vec3(0.0), mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.1));
}
void show(vec3 c, float a) {
  gl_FragColor = linearToOutputTexel(vec4(graded(c), a));
  // Hides the steps between dark tones.
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}
uniform highp sampler2DShadow tShade; uniform mat4 uShade; uniform float uShadeOn;
float shaded(vec3 p, float bias) {
  if (uShadeOn < 0.5) return 1.0;
  vec3 q = (uShade * vec4(p, 1.0)).xyz;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  q.z -= bias; float s = 0.0;
  for (int i = 0; i < 4; i++) s += textureLod(tShade, vec3(q.xy + vec2(i < 2 ? -0.7 : 0.7, i % 2 == 0 ? -0.7 : 0.7) / vec2(textureSize(tShade, 0)), q.z), 0.0);
  return s * 0.25;
}`;

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
varying vec3 vWorld, vNormal; varying vec2 vUv, vLight; varying vec4 vTint;
uniform float uTile;
#ifdef STORED
attribute vec2 uv1;
#endif
#ifdef TINTED
attribute vec4 color;
#endif
void main() {
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  mat4 place = modelMatrix;
  #ifdef USE_INSTANCING
  place = modelMatrix * instanceMatrix;
  #endif
  vec4 w = place * vec4(transformed, 1.0);
  vWorld = w.xyz; vNormal = mat3(place) * objectNormal;
  vUv = uv * uTile; vLight = vec2(0.0); vTint = vec4(1.0);
  #ifdef STORED
  vLight = uv1;
  #endif
  #ifdef TINTED
  vTint = color;
  #endif
  #ifdef EACH
  vTint = vec4(instanceColor, 1.0);
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** Paint, wood, cloth and leaves: anything that keeps its place. */
const STILL = /* glsl */ `
varying vec3 vWorld, vNormal; varying vec2 vUv, vLight; varying vec4 vTint;
uniform vec3 uLamp, uSunWay;
uniform sampler2D tSun, tSky, tDesk, tRoom, tWash, tColour, tRelief;
uniform vec3 uTint; uniform vec2 uRough; uniform float uBump; uniform float uBays[6]; uniform vec4 uFeet[4];
#define REST 0.24
${COMMON}
void main() {
  vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
  #ifdef BOTH
  if (!gl_FrontFacing) n = -n;
  #endif
  vec3 colour = uTint; float rough = uRough.y, metal = 0.0;
  #ifdef TINTED
  colour *= vTint.rgb * vTint.rgb; metal = step(0.5, vTint.a); rough = (vTint.a - metal * 0.51) / 0.49;
  #endif
  #ifdef PICTURE
  colour *= texture2D(tColour, vUv).rgb;
  #endif
  #ifdef RELIEF
  vec3 s = texture2D(tRelief, vUv).xyz;
  #ifndef TINTED
  rough = s.z * uRough.x + uRough.y;
  #endif
  vec3 m = bumped(n, vWorld, vUv, s.xy * 2.0 - 1.0, uBump);
  #else
  vec3 m = n;
  #endif
  vec3 sun = vec3(0.0), light = vec3(0.0);
  if (uGroup[0].r > 0.001) {
    sun = stored(texture2D(tSun, vLight).rgb, uTop[0]);
    // Where he stands in the sun, only the light that the room itself throws back is left.
    if (sun.r > REST) { vec3 rest = sun * (REST / sun.r); sun = rest + (sun - rest) * shaded(vWorld, 0.004); }
    sun *= uGroup[0];
  }
  vec3 desk = stored(texture2D(tDesk, vLight).rgb, uTop[2]) * uGroup[2];
  vec3 sky = stored(texture2D(tSky, vLight).rgb, uTop[1]) * uGroup[1];
  #ifdef RELIEF
  // The baked irradiance sees a flat surface. Restore the change in incidence
  // across grain and plaster, keeping indirect light in the grooves.
  vec3 delta = m - n;
  vec3 lamp = normalize(uLamp - vWorld);
  sun *= 1.0 + clamp(dot(delta, -uSunWay) / max(0.32, dot(n, -uSunWay)), -0.42, 0.42);
  desk *= 1.0 + clamp(dot(delta, lamp) * 1.35, -0.32, 0.32);
  sky *= 1.0 + clamp(dot(delta, vec3(-0.64, 0.32, 0.0)), -0.18, 0.18);
  #endif
  light = sky + desk;
  if (uGroup[3].r > 0.001) {
    vec3 lamps = stored(texture2D(tRoom, vLight).rgb, uTop[3]) * uGroup[3];
    // The bay being read is brighter than the others.
    vec2 q = vec2((vWorld.x - ${SHELF.x.toFixed(2)}) / 0.56, (2.12 - vWorld.y) / 0.69);
    if (abs(q.x) < 2.0 && q.y > 0.0 && q.y < 3.0 && vWorld.z < ${(SHELF.z + 0.2).toFixed(2)}) lamps *= uBays[int(q.y) * 2 + (q.x > 0.0 ? 1 : 0)];
    light += lamps;
  }
  if (uGroup[4].r + uGroup[4].g + uGroup[4].b > 0.001) light += stored(texture2D(tWash, vLight).rgb, uTop[4]) * uGroup[4];
  light += sun;
  #ifdef GROUND
  for (int i = 0; i < 4; i++) { vec2 d = (vWorld.xz - uFeet[i].xy) / uFeet[i].z; light *= 1.0 - uFeet[i].w * exp(-dot(d, d) * 2.2); }
  #endif
  vec3 c = colour * light * (1.0 - metal * 0.55), f0 = mix(vec3(0.04), colour, metal);
  vec2 g = gloss(rough, clamp(dot(m, v), 0.02, 1.0));
  // Corners that get no light do not shine either.
  float open = clamp(dot(light, vec3(0.8)) * 9.0, 0.0, 1.0);
  vec3 r = reflect(-v, m); r.y = abs(r.y) * step(0.5, n.y) + r.y * (1.0 - step(0.5, n.y));
  c += mirrored(vWorld, r, rough) * (f0 * g.x + g.y) * mix(0.25, 1.0, open);
  show(c, 1.0);
}`;

/** Anything that moves takes its light from the air around it, from the sun if it stands in it, and from the lamp on the desk. */
const MOVING = /* glsl */ `
varying vec3 vWorld, vNormal; varying vec2 vUv, vLight; varying vec4 vTint;
uniform vec3 uTint, uBack; uniform vec2 uRough; uniform sampler2D tColour; uniform float uPage;
${COMMON}
uniform vec3 uAir[27], uLevels, uSunWay, uLamp, uLampAim, uKey; uniform float uEdge;
vec3 air(vec3 n, float y) {
  float f = clamp(y < uLevels.y ? (y - uLevels.x) / (uLevels.y - uLevels.x) : 1.0 + (y - uLevels.y) / (uLevels.z - uLevels.y), 0.0, 2.0);
  int i = f < 1.0 ? 0 : 9; float t = f < 1.0 ? f : f - 1.0;
  float b[9] = float[9](0.282095, 0.488603 * n.y, 0.488603 * n.z, 0.488603 * n.x, 1.092548 * n.x * n.y, 1.092548 * n.y * n.z, 0.315392 * (3.0 * n.z * n.z - 1.0), 1.092548 * n.x * n.z, 0.546274 * (n.x * n.x - n.y * n.y));
  vec3 s = vec3(0.0);
  for (int k = 0; k < 9; k++) s += mix(uAir[i + k], uAir[i + 9 + k], t) * b[k];
  return max(s, vec3(0.0));
}
/** How much of the sun gets to a point through the panes of the window. */
float sunlit(vec3 p) {
  float t = (p.x - ${ROOM.left.toFixed(2)}) / uSunWay.x; vec2 q = p.yz - uSunWay.yz * t;
  const vec2 lo = vec2(${WINDOW.low.toFixed(2)}, ${WINDOW.back.toFixed(2)}), hi = vec2(${WINDOW.high.toFixed(2)}, ${WINDOW.front.toFixed(2)});
  float s = 0.004 + t * 0.011;
  vec2 e = smoothstep(lo - s, lo + s, q) * (1.0 - smoothstep(hi - s, hi + s, q)), pane = (hi - lo) / vec2(3.0, 5.0);
  vec2 d = abs(fract((q - lo) / pane + 0.5) - 0.5) * pane, b = smoothstep(0.017 - s, 0.017 + s, d);
  return e.x * e.y * b.x * b.y;
}
float spark(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(v + l); float a = rough * rough, d = dot(n, h) * dot(n, h) * (a * a - 1.0) + 1.0, lh = max(0.1, dot(l, h));
  return a * a / (max(0.0001, d * d) * lh * lh * (rough + 0.5) * 12.566);
}
void main() {
  vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
  #ifdef BOTH
  if (!gl_FrontFacing) n = -n;
  #endif
  vec3 colour = uTint; float rough = uRough.y, metal = 0.0;
  #ifdef TINTED
  colour *= vTint.rgb * vTint.rgb; metal = step(0.5, vTint.a); rough = (vTint.a - metal * 0.51) / 0.49;
  #endif
  #ifdef EACH
  // Folded papers on a heap: a little shade along every edge tells one from the next.
  vec2 edge = abs(fract(vUv * 2.0) - 0.5) * 2.0;
  colour *= vTint.rgb * (1.0 - 0.42 * pow(max(edge.x, edge.y), 7.0));
  #endif
  #ifdef PICTURE
  colour *= texture2D(tColour, vUv).rgb;
  #endif
  #ifdef PAGE
  if (!gl_FrontFacing) colour = uBack;
  #endif
  vec3 f0 = mix(vec3(0.04), colour, metal), light = air(n, vWorld.y), extra = vec3(0.0);
  if (uGroup[0].r > 0.001) {
    vec3 l = -uSunWay; float d = max(0.0, dot(n, l));
    if (d > 0.0) {
      vec3 s = uGroup[0] * vec3(9.55, 4.42, 1.35) * d * sunlit(vWorld) * shaded(vWorld + n * 0.006, 0.0035);
      light += s; extra += s * spark(n, v, l, rough) * 3.14159;
    }
  }
  vec3 l = uLamp - vWorld; float far = dot(l, l); l /= sqrt(far);
  float d = max(0.0, dot(n, l)) * smoothstep(0.42, 0.78, dot(-l, uLampAim));
  vec3 s = uGroup[2] * vec3(1.0, 0.474, 0.133) * 0.66 * d / max(0.02, far);
  light += s; extra += s * spark(n, v, l, max(0.2, rough)) * 3.14159;
  #ifdef FOLLOWED
  // A soft light goes with him, a little above and to the side of the visitor, the way it does with an actor.
  vec3 k = normalize(v + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * 0.65 + vec3(0.0, 0.6, 0.0));
  float kd = dot(n, k), wrap = clamp((kd + 0.4) / 1.4, 0.0, 1.0);
  vec3 key = uKey * mix(0.35, 1.0, clamp(vWorld.y / 0.8, 0.0, 1.0)); // on his face more than on his shoes
  light += key * wrap * wrap; extra += key * max(0.0, kd) * spark(n, v, k, max(0.3, rough)) * 3.14159;
  #endif
  vec3 c = colour * light * (1.0 - metal * 0.75) + extra * f0 * 25.0 * mix(0.04, 1.0, metal);
  #ifdef FOLLOWED
  // Black cloth in front of a dark wall is only seen by its edge.
  c += key * uEdge * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.2) * (1.0 - min(1.0, dot(colour, vec3(0.45))));
  #endif
  vec2 g = gloss(rough, clamp(dot(n, v), 0.02, 1.0));
  c += mirrored(vWorld, reflect(-v, n), rough) * (f0 * g.x + g.y) * clamp(dot(light, vec3(0.8)) * 6.0, 0.2, 1.0);
  show(c, 1.0);
  #ifdef PAGE
  // On the page paper has the colour of the page, and in the room that of the room.
  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(colour * mix(0.72, 1.0, abs(dot(n, v))), 1.0)).rgb, uPage);
  #endif
}`;

const BLEND = /* glsl */ `
varying vec2 vUv; uniform sampler2D tAll; uniform float uReach[5]; uniform vec3 uGroup[5];
#define CURVE 50.0
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 5; i++) c += (exp2(texture2D(tAll, vec2(vUv.x, (4.0 - float(i) + clamp(vUv.y, 0.002, 0.998)) / 5.0)).rgb * log2(1.0 + CURVE * uReach[i])) - 1.0) / CURVE * uGroup[i];
  gl_FragColor = vec4(c, 1.0);
}`;

type Uniforms = Record<string, IUniform>;

export class Light {
  /** Shared by every material: changing one here changes it everywhere. */
  readonly u = {
    uGroup: { value: GROUPS.map(() => new Vector3()) }, uTop: { value: [1, 1, 1, 1, 1] },
    tSun: { value: null as Texture | null }, tSky: { value: null as Texture | null }, tDesk: { value: null as Texture | null }, tRoom: { value: null as Texture | null }, tWash: { value: null as Texture | null },
    tMirror: { value: null as Texture | null }, uSharp: { value: 0 },
    uBoxLow: { value: new Vector3(ROOM.left, 0, ROOM.back) }, uBoxHigh: { value: new Vector3(ROOM.right, ROOM.height, ROOM.front) }, uEye: { value: new Vector3(-0.3, 1.25, 0.1) },
    uAir: { value: Array.from({ length: 27 }, () => new Vector3()) }, uLevels: { value: new Vector3() },
    uSunWay: { value: SUN }, uLamp: { value: LAMP.place }, uLampAim: { value: LAMP.aim }, uKey: { value: new Color() },
    tShade: { value: null as Texture | null }, uShade: { value: new Matrix4() }, uShadeOn: { value: 0 },
    uBays: { value: [1, 1, 1, 1, 1, 1] }, uFeet: { value: Array.from({ length: 4 }, () => new Vector4(0, 0, 1, 0)) },
  };
  private target: WebGLRenderTarget;
  private quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private flat = new Scene();
  private lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mixed = new Float32Array(15).fill(-1);
  private shade: WebGLRenderTarget;
  private low = new OrthographicCamera(-1.7, 1.7, 1.45, -1.45, 0.1, 9);
  private depth = new MeshDepthMaterial({ side: DoubleSide });
  private dusk = new Color("#fff0df");
  private night = new Color("#9fbaff");
  private c = new Color();
  private mean: Uint16Array;
  private rest: Int8Array[];
  private made: ShaderMaterial[] = [];

  constructor(private renderer: WebGLRenderer, private facts: Facts, all: Texture, air: ArrayBuffer, lite: boolean) {
    const { u } = this, wide = lite ? 512 : 1024;
    u.uTop.value = GROUPS.map((g) => facts.light[g]);
    u.uSharp.value = lite ? 1 : 0;
    u.uLevels.value.set(...(facts.grid.ys as [number, number, number]));
    this.target = new WebGLRenderTarget(wide, wide / 2, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, depthBuffer: false });
    u.tMirror.value = this.target.texture;
    this.quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: BLEND, depthTest: false, toneMapped: false,
      uniforms: { tAll: { value: all }, uReach: { value: GROUPS.map((g) => facts.mirror[g]) }, uGroup: u.uGroup },
    }));
    this.quad.frustumCulled = false; this.flat.add(this.quad);
    const size = lite ? 512 : 1024;
    this.shade = new WebGLRenderTarget(size, size, { depthTexture: new DepthTexture(size, size, UnsignedIntType) });
    this.shade.depthTexture!.compareFunction = LessEqualCompare;
    this.shade.depthTexture!.minFilter = this.shade.depthTexture!.magFilter = LinearFilter;
    // It has to exist from the start: whoever arrives after sunset never draws it, and without it nothing in the room can be drawn.
    renderer.initRenderTarget(this.shade);
    u.tShade.value = this.shade.depthTexture!;
    this.low.layers.set(CASTS);
    const { xs, ys, zs } = facts.grid, n = xs[2] * ys.length * zs[2], step = n * 3 * 2 + n * 24;
    this.mean = new Uint16Array(n * 3 * 5);
    this.rest = GROUPS.map((_, i) => { this.mean.set(new Uint16Array(air.slice(i * step, i * step + n * 6)), i * n * 3); return new Int8Array(air, i * step + n * 6, n * 24); });
  }

  /** Paint for something that keeps its place. */
  still(kind: Partial<{ colour: Texture; relief: Texture; tint: Color; tile: number; rough: [number, number]; bump: number; tinted: boolean; both: boolean; ground: boolean }>) {
    return this.make(STILL, {
      STORED: "", ...(kind.tinted && { TINTED: "" }), ...(kind.colour && { PICTURE: "" }), ...(kind.relief && { RELIEF: "" }), ...(kind.both && { BOTH: "" }), ...(kind.ground && { GROUND: "" }),
    }, { tColour: { value: kind.colour ?? null }, tRelief: { value: kind.relief ?? null }, uTint: { value: kind.tint ?? new Color("#fff") }, uTile: { value: kind.tile ?? 1 }, uRough: { value: kind.rough ?? [0, 0.6] }, uBump: { value: kind.bump ?? 1 } }, kind.both ? DoubleSide : FrontSide);
  }
  /**
   * Paint for something that moves. With an `edge` it is somebody the light follows, and that is how much his outline catches.
   * `each` is for many folded papers with a colour of their own. With a `back` it is a sheet of the page, whose other side
   * has that colour. `air` is for things that are not where he is.
   */
  moving(kind: Partial<{ tint: Color; rough: number; tinted: boolean; both: boolean; edge: number; each: boolean; colour: Texture; back: Color; air: Vector3[] }>) {
    return this.make(MOVING, {
      ...(kind.tinted && { TINTED: "" }), ...(kind.both && { BOTH: "" }), ...(kind.edge !== undefined && { FOLLOWED: "" }), ...(kind.each && { EACH: "" }), ...(kind.colour && { PICTURE: "" }), ...(kind.back && { PAGE: "" }),
    }, {
      uTint: { value: kind.tint ?? new Color("#fff") }, uTile: { value: 1 }, uRough: { value: [0, kind.rough ?? 0.6] }, uEdge: { value: kind.edge ?? 0 },
      tColour: { value: kind.colour ?? null }, uBack: { value: kind.back ?? new Color() }, uPage: { value: 0 }, ...(kind.air && { uAir: { value: kind.air } }),
    }, kind.both ? DoubleSide : FrontSide);
  }
  private make(fragmentShader: string, defines: Record<string, string>, own: Uniforms, side: Side) {
    const m = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, defines, uniforms: { ...this.u, ...own }, side });
    this.made.push(m);
    return m;
  }

  /** The state of the evening. The rules are the same as in /workspace/room.py, where the pictures to compare with come from. */
  set({ hour, tint, tinted, bay }: Mood, dt: number) {
    const g = this.u.uGroup.value, sky = 0.82 - 0.21 * late(hour, 0, 0.75), c = this.c.copy(this.dusk).lerp(this.night, late(hour, 0.05, 0.6));
    g[0].set(0.51, 0.62, 0.76).multiplyScalar((1 - late(hour, 0, 0.42)) ** 1.4);
    g[1].set(c.r * sky, c.g * sky, c.b * sky);
    g[2].setScalar(0.25 + 1.05 * late(hour, 0, 0.5));
    g[3].set(0.78, 0.86, 1.41).multiplyScalar(0.18 + late(hour, 0.02, 0.4));
    g[4].set(tint.r * tinted, tint.g * tinted, tint.b * tinted);
    this.u.uKey.value.set("#ffe3c4").multiplyScalar(0.16 + 0.1 * late(hour, 0, 0.5));
    const b = this.u.uBays.value, k = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < 6; i++) b[i] += ((bay < 0 ? 1 : i === bay ? 1.75 : 0.5) - b[i]) * k;
    this.blend();
  }

  /** What shiny things reflect, for this moment. Only done again once it has visibly changed. */
  private blend() {
    let far = 0;
    this.u.uGroup.value.forEach((v, i) => { far = Math.max(far, Math.abs(v.x - this.mixed[i * 3]), Math.abs(v.y - this.mixed[i * 3 + 1]), Math.abs(v.z - this.mixed[i * 3 + 2])); });
    if (far < 0.012) return;
    this.u.uGroup.value.forEach((v, i) => v.toArray(this.mixed, i * 3));
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.flat, this.lens);
    this.renderer.setRenderTarget(before);
  }

  /** The light in the air at a place: by default for him, and so for everything that has none of its own. */
  around(x: number, z: number, out = this.u.uAir.value) {
    const { grid: { xs, ys, zs }, air } = this.facts, nx = xs[2], ny = ys.length, nz = zs[2], n = nx * ny * nz;
    const place = (v: number, [a, b, k]: number[]) => { const t = Math.min(k - 1.001, Math.max(0, ((v - a) / (b - a)) * (k - 1))), i = Math.floor(t); return [i, t - i] as const; };
    const [ix, fx] = place(x, xs), [iz, fz] = place(z, zs), group = this.u.uGroup.value;
    out.forEach((v) => v.set(0, 0, 0));
    for (let g = 0; g < 5; g++) {
      const w = group[g];
      if (w.x + w.y + w.z < 0.002) continue;
      const top = air[GROUPS[g]], rest = this.rest[g];
      for (let j = 0; j < 3; j++) for (let c = 0; c < 4; c++) {
        const share = (c & 1 ? fx : 1 - fx) * (c & 2 ? fz : 1 - fz), at = ((iz + (c >> 1)) * ny + j) * nx + ix + (c & 1);
        for (let rgb = 0; rgb < 3; rgb++) {
          const m = (this.mean[(g * n + at) * 3 + rgb] / 65535) ** 2 * top * share * w.getComponent(rgb);
          for (let k = 0; k < 9; k++) {
            const v = out[j * 9 + k];
            v.setComponent(rgb, v.getComponent(rgb) + (k ? (rest[at * 24 + (k - 1) * 3 + rgb] / 127) * 2 * m : m));
          }
        }
      }
    }
  }

  /** Where his feet and the foot of the chair darken the floor: place, size and strength. */
  feet(i: number, x: number, z: number, size: number, dark: number) { this.u.uFeet.value[i].set(x, z, size, dark); }

  /** Draws what the sun sees of him, to know where his shadow falls. */
  cast(world: Scene, x: number, z: number) {
    const on = this.u.uGroup.value[0].x > 0.002;
    this.u.uShadeOn.value = on ? 1 : 0;
    if (!on) return;
    const { low, renderer } = this;
    low.position.set(x, 0.86, z).addScaledVector(SUN, -2.4);
    low.lookAt(x, 0.86, z);
    low.updateMatrixWorld();
    this.u.uShade.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(low.projectionMatrix).multiply(low.matrixWorldInverse);
    const { background, overrideMaterial } = world, before = renderer.getRenderTarget();
    world.background = null; world.overrideMaterial = this.depth;
    renderer.setRenderTarget(this.shade);
    renderer.clear();
    renderer.render(world, low);
    renderer.setRenderTarget(before);
    world.background = background; world.overrideMaterial = overrideMaterial;
  }

  /** Marks things as throwing a moving shadow. */
  casts(o: Object3D) { o.traverse((m) => m.layers.enable(CASTS)); }

  dispose() {
    this.made.forEach((m) => m.dispose());
    this.target.dispose(); this.shade.depthTexture?.dispose(); this.shade.dispose(); this.depth.dispose();
    this.quad.geometry.dispose(); this.quad.material.dispose();
  }
}
