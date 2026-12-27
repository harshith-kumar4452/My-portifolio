import { BufferGeometry, MeshBasicMaterial, Object3D, SkinnedMesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { SOUNDS } from "@/lib/mini/face";
import { Person } from "@/workspace/person";
import { SEAT } from "@/workspace/plan";
import { turnBy } from "@/workspace/walker";

/** A stand-in with a head and the shapes of a face, but nothing to look at. */
function him() {
  const model = new Object3D(), head = new Object3D(), face = new SkinnedMesh(new BufferGeometry(), new MeshBasicMaterial());
  head.name = "Head";
  const names = ["Neutral", "Smiling", "BrowL", "BrowR", ...SOUNDS];
  face.morphTargetDictionary = Object.fromEntries(names.map((n, i) => [n, i]));
  face.morphTargetInfluences = names.map(() => 0);
  model.add(head.add(face));
  const person = new Person(model, [], null), eye = new Vector3(0, 1.4, 4);
  const now = (name: string) => face.morphTargetInfluences![names.indexOf(name)];
  return { person, head, now, run: (seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 1 / 60) { each?.(); person.update(1 / 60, eye); } }, off: (yaw: number) => Math.abs(turnBy(model.rotation.y, yaw)) };
}

describe("while he speaks", () => {
  it("his mouth goes where the sound is within a twentieth of a second, and shuts when it is over", () => {
    const { person, now, run } = him();
    run(1);
    expect(now("AA")).toBeLessThan(0.01);
    run(0.05, () => person.speak({ mouth: { AA: 0.9 }, beat: 0 }));
    expect(now("AA")).toBeGreaterThan(0.6);
    run(0.05, () => person.speak({ mouth: { MBP: 1 }, beat: 0 }));
    expect(now("MBP")).toBeGreaterThan(0.65);
    expect(now("AA")).toBeLessThan(0.3);
    run(0.2, () => person.speak(null));
    for (const n of SOUNDS) expect(now(n), n).toBeLessThan(0.02);
  });
  it("his brows and his head go with what he stresses", () => {
    const { person, head, now, run } = him();
    run(1); run(0.4, () => person.speak({ mouth: {}, beat: 0 }));
    const calm = { brow: now("BrowL"), head: head.quaternion.clone() };
    run(0.4, () => person.speak({ mouth: {}, beat: 1 }));
    expect(now("BrowL") - calm.brow).toBeGreaterThan(0.4);
    expect(head.quaternion.angleTo(calm.head)).toBeGreaterThan(0.03);
  });
  it("he turns from his screens to the visitor, and stays a moment after his last word", () => {
    const { person, run, off } = him();
    run(1);
    expect(off(SEAT.desk)).toBeLessThan(0.01);
    run(2, () => person.speak({ mouth: { EE: 0.4 }, beat: 0 }));
    expect(off(SEAT.hello)).toBeLessThan(0.1);
    run(1, () => person.speak(null));
    expect(off(SEAT.hello)).toBeLessThan(0.1);
    run(6);
    expect(off(SEAT.desk)).toBeLessThan(0.1);
  });
});
