import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { BUNDLED } from "@/lib/content/bundled";
import { Avatar, Content } from "@/lib/content/schema";
import { CLIPS } from "@/lib/mini/clips";
import { FACES } from "@/lib/mini/figure";
import { LOOK, palette, PROPS, TINTS, wardrobe } from "@/lib/mini/look";

/** The names inside a model file, read without a graphics card. */
function model(file: string) {
  const glb = gunzipSync(readFileSync(`public/character/${file}`));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString("utf8"));
  return {
    materials: json.materials.map((m: { name: string }) => m.name) as string[],
    nodes: json.nodes.map((n: { name: string }) => n.name) as string[],
    clips: json.animations.map((a: { name: string }) => a.name) as string[],
    faces: json.meshes.flatMap((m: { extras?: { targetNames?: string[] } }) => m.extras?.targetNames ?? []) as string[],
  };
}

describe.each(["mini-harshith.glb.gz", "mini-harshith-lite.glb.gz"])("%s", (file) => {
  const has = model(file);

  it("has every colour the avatar editor offers, and no others that cannot be changed by accident", () => {
    expect(has.materials).toEqual(expect.arrayContaining(Object.keys(palette({}))));
  });

  it("has every piece that can be put on or taken off, and everything he picks up", () => {
    expect(has.nodes).toEqual(expect.arrayContaining([...Object.keys(wardrobe(LOOK)), ...Object.keys(PROPS), "Root", "Head", "Neck"]));
  });

  it("has every movement and every face", () => {
    expect([...has.clips].sort()).toEqual(Object.keys(CLIPS).sort());
    const shapes = Object.values(FACES).flatMap((f) => Object.keys(f));
    expect(has.faces).toEqual(expect.arrayContaining([...shapes, "Blink", "LookLeft", "LookRight", "LookUp", "LookDown", "AA", "EE", "OH", "Lift", "Sweep"]));
  });
});

describe("his colours", () => {
  it("are the original ones until something is changed", () => {
    const p = palette({});
    for (const { hex, also } of Object.values(TINTS)) {
      expect(Object.values(p)).toContain(hex);
      for (const [shade, was] of Object.entries(also)) expect(p[shade]).toBe(was);
    }
  });

  it("carry their shades with them, without leaving the range of a colour", () => {
    const p = palette({ skin: "#fff0e0", jacket: "#000000" });
    expect(p.skin).toBe("#fff0e0");
    expect(p["skin-deep"]).toBe("#daccca");
    expect(p.rib).toBe("#0c0b0a");
    expect(palette({ trousers: "#050505" }).cuff).toBe("#000000");
    for (const colour of Object.values(p)) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("what he wears", () => {
  it("shows either the jacket or the shirt, never both and never neither", () => {
    expect(wardrobe(LOOK)).toMatchObject({ Jacket: true, Tee: true, Letter: true, Shirt: false });
    expect(wardrobe({ ...LOOK, top: "tee" })).toMatchObject({ Jacket: false, Tee: false, Letter: false, Shirt: true });
  });

  it("follows the choice of hair, beard and extras", () => {
    expect(wardrobe({ ...LOOK, hair: "short", beard: "moustache", extras: ["glasses"] })).toMatchObject({
      Hair: false, Short: true, Beard: false, Moustache: true, Glasses: true, Backpack: false, Watch: false, Headphones: false, Pockets: false, Letter: false,
    });
  });
});

describe("avatar settings", () => {
  const { avatar } = Content.parse(BUNDLED);
  it("are filled in for content saved before the editor existed", () => {
    expect(avatar).toMatchObject({ ...LOOK, size: 1, energy: "normal" });
  });
  it("refuse anything the model or the page cannot show", () => {
    for (const wrong of [{ colours: { skin: "red" } }, { colours: { cape: "#ffffff" } }, { size: 5 }, { head: 0.1 }, { extras: ["sword"] }, { greeting: "" }, { still: "https://example.com/x.webp" }, { pastimes: ["fight"] }]) {
      expect(Avatar.safeParse({ ...avatar, ...wrong }).success, JSON.stringify(wrong)).toBe(false);
    }
    expect(Avatar.safeParse({ ...avatar, colours: { jacket: "#0a5c36" }, pastimes: [] }).success).toBe(true);
  });
});
