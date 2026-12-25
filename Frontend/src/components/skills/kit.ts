import * as THREE from "three";
import type { Pit } from "./pit";

export type BallLook = { id: string; name: string; color: string };

const INK = "#181715";
const CELL = 192; // pixels for one logo on the sheet
const INSET = 6 / CELL; // keeps neighbours on the sheet from bleeding in at small sizes

/** The balls as drawn: one shape, one sheet of logos, one material, so all of them cost a single draw. */
export class Kit {
  readonly shape = ballShape();
  readonly paint: THREE.MeshStandardMaterial;
  private readonly spheres: THREE.Vector4[];
  private readonly floor = { value: 0 };
  private readonly grown: number[];

  constructor(private looks: BallLook[], stage: HTMLElement | null) {
    const across = Math.ceil(Math.sqrt(looks.length));
    this.shape.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(looks.flatMap((_, i) => [i % across, Math.floor(i / across)])), 2));
    this.spheres = looks.map(() => new THREE.Vector4(0, 0, 0, 0));
    this.grown = looks.map(() => 1);
    this.paint = new THREE.MeshStandardMaterial({ map: sheet(looks, across, stage), roughness: 0.36 });
    this.paint.onBeforeCompile = (s) => shade(s, looks.length, across, { balls: { value: this.spheres }, floorAt: this.floor });
    this.paint.customProgramCacheKey = () => `skills-${looks.length}-${across}`;
  }

  /** Puts every ball where the physics says it is. Returns true while any is still changing size. */
  pose(mesh: THREE.InstancedMesh, pit: Pit, size: (id: string) => number, dt: number) {
    let changing = false;
    pit.balls.forEach((b, i) => {
      const want = size(b.id);
      this.grown[i] = THREE.MathUtils.damp(this.grown[i], want, 12, Math.min(dt, 0.05));
      if (Math.abs(this.grown[i] - want) > 0.002) changing = true;
      const r = pit.space.r * this.grown[i];
      mesh.setMatrixAt(i, at.compose(b.p, b.q, scale.setScalar(r)));
      this.spheres[i].set(b.p.x, b.p.y, b.p.z, r);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.floor.value = pit.space.floor;
    return changing;
  }

  dispose() {
    this.shape.dispose();
    this.paint.map?.dispose();
    this.paint.dispose();
  }
}

const at = new THREE.Matrix4(), scale = new THREE.Vector3();

/** A ball made from a cube, so the same logo can be printed on six sides and one is always in view. */
function ballShape() {
  const g = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute("normal", p.clone()); // on a ball of radius one, the way out is the position itself
  return g;
}

/**
 * Picks each ball's logo from the sheet, and darkens it where other balls come close. Every ball is a perfect
 * sphere, so both the soft contact shade and the shadow of the main light can be worked out exactly instead of
 * drawing the scene a second time for a shadow map.
 */
function shade(s: THREE.WebGLProgramParametersWithUniforms, count: number, across: number, uniforms: Record<string, THREE.IUniform>) {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = `attribute vec2 cell; varying vec3 vSpot; varying vec3 vMiddle;\n${s.vertexShader}`
    .replace("#include <uv_vertex>", `#include <uv_vertex>
      vMapUv = (uv * ${(1 - 2 * INSET).toFixed(5)} + ${INSET.toFixed(5)} + vec2(cell.x, ${(across - 1).toFixed(1)} - cell.y)) / ${across.toFixed(1)};`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      vSpot = (instanceMatrix * vec4(transformed, 1.0)).xyz;
      vMiddle = instanceMatrix[3].xyz;`);
  s.fragmentShader = `varying vec3 vSpot; varying vec3 vMiddle; uniform vec4 balls[${count}]; uniform float floorAt;\n${s.fragmentShader}`
    .replace("#include <aomap_fragment>", `
      vec3 out1 = normalize(vSpot - vMiddle);
      const vec3 light = vec3(0.316, 0.711, 0.632);
      float open = 1.0, lit = 1.0;
      for (int i = 0; i < ${count}; i++) {
        vec3 to = balls[i].xyz - vSpot;
        if (distance(balls[i].xyz, vMiddle) < 0.001) continue;
        float far2 = dot(to, to), r2 = balls[i].w * balls[i].w;
        open *= 1.0 - clamp(max(0.0, dot(out1, to)) / sqrt(far2) * r2 / far2, 0.0, 1.0);
        float along = dot(to, light), miss = sqrt(max(0.0, far2 - along * along));
        if (along > 0.0) lit = min(lit, smoothstep(-0.35, 0.35, (miss - balls[i].w) / (0.35 + along * 0.4)));
      }
      open *= 1.0 - 0.55 * max(0.0, -out1.y) * smoothstep(1.0, 0.0, vSpot.y - floorAt);
      reflectedLight.indirectDiffuse *= open;
      reflectedLight.directDiffuse *= mix(0.22, 1.0, lit) * mix(0.55, 1.0, open);
      reflectedLight.directSpecular *= lit * open;`);
}

/** Short enough to print on a ball: SQL, RAG, XGB, REST. */
export function short(name: string) {
  if (name.length <= 4) return name;
  const first = name.split(" ")[0];
  if (first !== name) return first.slice(0, 5);
  const capitals = name.replace(/[^A-Z]/g, "");
  return capitals.length > 1 && capitals.length < 5 ? capitals : name.slice(0, 3);
}

/** Waits for the logos that are pictures. One that does not arrive is replaced by letters. */
export const picturesReady = (stage: HTMLElement) =>
  Promise.all([...stage.querySelectorAll<HTMLImageElement>("[data-slot] img")].map((img) => img.decode().catch(() => {})));

/** All the logos on one sheet. Their shapes come from the icons already on the page, so nothing is downloaded twice. */
function sheet(looks: BallLook[], across: number, stage: HTMLElement | null) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = across * CELL;
  const c = canvas.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily;
  looks.forEach(({ id, name, color }, i) => {
    c.setTransform(1, 0, 0, 1, (i % across) * CELL, Math.floor(i / across) * CELL);
    c.fillStyle = color;
    c.fillRect(0, 0, CELL, CELL);
    const { r, g, b } = new THREE.Color(color);
    c.fillStyle = 0.21 * r + 0.72 * g + 0.07 * b > 0.24 ? INK : "#ffffff";
    const slot = stage?.querySelector(`[data-slot="${id}"]`), path = slot?.querySelector("path")?.getAttribute("d"), picture = slot?.querySelector("img");
    if (picture?.naturalWidth) {
      const { naturalWidth: w, naturalHeight: h } = picture, fit = (CELL * 0.6) / Math.max(w, h);
      c.drawImage(picture, (CELL - w * fit) / 2, (CELL - h * fit) / 2, w * fit, h * fit);
    } else if (path) {
      const size = CELL * 0.55;
      c.translate((CELL - size) / 2, (CELL - size) / 2);
      c.scale(size / 24, size / 24);
      c.fill(new Path2D(path));
    } else {
      const text = short(name);
      c.font = `800 ${Math.min(66, 160 / text.length)}px ${font}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, CELL / 2, CELL / 2 + 4);
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
