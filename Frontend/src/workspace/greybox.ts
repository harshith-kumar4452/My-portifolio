import { BoxGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, SpotLight, type Scene } from "three";
import { bay, DESK, HOOKS, PRINTS, ROOM, SCHOOLS, SEAT, SHELF } from "./plan";

export type Mood = { hour: number; tint: Color; tinted: number; bay: number };
export type Room = { chair: Group; update(dt: number, mood: Mood): void; dispose(): void };

/** The room in plain boxes, at full size. It is what the journey is tried out in before the real one is built. */
export function greybox(scene: Scene): Room {
  const all = new Group(), kinds = new Map<string, MeshStandardMaterial>();
  const paint = (c: string, rough = 0.85) => { let m = kinds.get(c); if (!m) kinds.set(c, (m = new MeshStandardMaterial({ color: c, roughness: rough }))); return m; };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, into: Group = all) => {
    const m = new Mesh(new BoxGeometry(w, h, d), paint(c));
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; into.add(m); return m;
  };
  const W = ROOM.right - ROOM.left, D = ROOM.front - ROOM.back, mx = 0, mz = (ROOM.front + ROOM.back) / 2;
  const floor = new Mesh(new PlaneGeometry(W, D), paint("#6b5443", 0.6)); floor.rotation.x = -Math.PI / 2; floor.position.set(mx, 0, mz); floor.receiveShadow = true; all.add(floor);
  box(mx, ROOM.height + 0.05, mz, W, 0.1, D, "#8d8478"); box(mx, ROOM.height / 2, ROOM.back - 0.05, W, ROOM.height, 0.1, "#a89a88");
  const wall = box(ROOM.right + 0.05, ROOM.height / 2, mz, 0.1, ROOM.height, D, "#b5aca0");
  box(ROOM.left - 0.05, 0.22, mz, 0.1, 0.44, D, "#a89a88"); box(ROOM.left - 0.05, 2.8, mz, 0.1, 0.24, D, "#a89a88"); box(ROOM.left - 0.05, 1.5, 2.45, 0.1, 2.4, 2.1, "#a89a88"); box(ROOM.left - 0.05, 1.5, -2.85, 0.1, 2.4, 0.7, "#a89a88");
  const sky = new Mesh(new PlaneGeometry(9, 6), new MeshStandardMaterial({ color: "#000", emissive: "#ffb070", emissiveIntensity: 1.2 })); sky.position.set(ROOM.left - 1.6, 1.8, -0.5); sky.rotation.y = Math.PI / 2; all.add(sky);

  box(DESK.x, DESK.height - 0.02, DESK.z, DESK.width, 0.04, DESK.depth, "#4a3426");
  for (const s of [-1, 1]) box(DESK.x + s * (DESK.width / 2 - 0.05), DESK.height / 2 - 0.02, DESK.z, 0.05, DESK.height - 0.04, DESK.depth - 0.1, "#22201e");
  for (const s of [-1, 1]) { const m = box(DESK.x + s * 0.33, 1.16, -2.93, 0.62, 0.36, 0.03, "#15161a"); m.rotation.y = -s * 0.2; const on = new Mesh(new PlaneGeometry(0.59, 0.33), new MeshStandardMaterial({ color: "#000", emissive: s < 0 ? "#6fa8c9" : "#9fc56a", emissiveIntensity: 0.7 })); on.position.z = 0.017; m.add(on); box(DESK.x + s * 0.33, 0.86, -2.98, 0.05, 0.24, 0.05, "#15161a"); }
  box(DESK.x, 0.755, -2.47, 0.44, 0.025, 0.14, "#d8d4cc"); box(DESK.x + 0.36, 0.755, -2.45, 0.06, 0.03, 0.1, "#d8d4cc"); box(-1.42, 0.98, -2.9, 0.04, 0.48, 0.04, "#c9a35a");

  for (let i = 0; i <= SHELF.across; i++) box(SHELF.x + (i - 1) * 1.12, SHELF.height / 2, SHELF.z, 0.04, SHELF.height, 0.34, "#3c2b20");
  for (let i = 0; i <= SHELF.down; i++) box(SHELF.x, 0.04 + i * 0.69, SHELF.z, SHELF.width, 0.04, 0.34, "#3c2b20");
  const things = ["#c9584a", "#5b86c9", "#e0b13f", "#6d7480", "#54a07c", "#b98952"].map((c, i) => { const [x, y, z] = bay(i); return box(x, y - 0.13, z, 0.42, 0.34, 0.2, c); });

  box(3.2, 0.4, -2.98, 1.5, 0.8, 0.42, "#5a4030");
  for (const [x, y, z] of SCHOOLS) box(x, y, z, 0.5, 0.36, 0.03, "#e8e1d2");
  for (const [x, y, z] of HOOKS) { box(x, y, z, 0.03, 0.04, 0.04, "#22201e"); box(x - 0.01, y - 0.24, z, 0.01, 0.44, 0.03, "#5b86c9"); box(x - 0.02, y - 0.52, z, 0.01, 0.15, 0.11, "#e8e1d2"); }
  for (const [x, y, z] of PRINTS) box(x, y, z, 0.03, 0.62, 0.46, "#c5f467");
  box(-3.35, 0.35, 2.05, 0.8, 0.7, 0.8, "#7a4a34"); box(-3.75, 0.6, -1.6, 0.4, 1.2, 0.4, "#40603f");

  const chair = new Group(); chair.position.set(SEAT.x, 0, SEAT.z); chair.rotation.y = SEAT.desk; all.add(chair);
  const cyl = (r: number, h: number, y: number, c: string) => { const m = new Mesh(new CylinderGeometry(r, r, h, 24), paint(c)); m.position.y = y; m.castShadow = true; chair.add(m); };
  cyl(0.04, 0.36, 0.24, "#1b1c1f"); cyl(0.3, 0.03, 0.06, "#1b1c1f"); box(0, 0.42, 0, 0.5, 0.07, 0.48, "#2a2c30", chair); box(0, 0.78, -0.26, 0.46, 0.56, 0.05, "#2a2c30", chair);

  const day = new HemisphereLight("#dfe6ff", "#5a4636", 0.7), sun = new DirectionalLight("#ffc890", 3.2), lamp = new PointLight("#ffb566", 5, 6, 1.6), wash = [-0.5, 1.4, 3.1].map((z) => { const l = new SpotLight("#fff", 22, 5.5, 1.05, 0.9, 1.4); l.position.set(2.5, 2.85, z); l.target.position.set(4.2, 0.9, z); all.add(l, l.target); return l; });
  sun.position.set(-7, 4.4, 1.6); sun.target.position.set(-0.6, 0.6, -1.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 3.2, bottom: -3.2, near: 1, far: 14 });
  lamp.position.set(-1.45, 1.26, -2.62);
  all.add(day, sun, sun.target, lamp); scene.add(all);
  const warm = new Color("#ffb070"), night = new Color("#1b2b4d");
  return {
    chair,
    update(dt, { hour, tint, tinted, bay: at }) {
      sun.intensity = 3.2 * (1 - hour) ** 1.4; day.intensity = 0.7 - hour * 0.42; lamp.intensity = 1 + hour * 6;
      (sky.material as MeshStandardMaterial).emissive.copy(warm).lerp(night, hour);
      wash.forEach((l) => { l.color.copy(tint); l.intensity = 2 + tinted * 46; });
      things.forEach((t, i) => { const s = i === at ? 1.12 : 1; t.scale.lerp(t.scale.clone().setScalar(s), 1 - Math.exp(-dt * 8)); });
      void wall;
    },
    dispose() { scene.remove(all); all.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); kinds.forEach((m) => m.dispose()); },
  };
}
