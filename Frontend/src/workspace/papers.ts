import { CanvasTexture, SRGBColorSpace } from "three";
import slots from "./papers.json";

type Slot = Exclude<keyof typeof slots, "size">;
type Pen = CanvasRenderingContext2D;

const INK = "#1b1c20", CREAM = "#ece4d5";
const family = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "sans-serif";
const texts = (id: string, tag: string) => [...document.querySelectorAll<HTMLElement>(`#${id} .facts > li`)].map((li) => li.querySelector<HTMLElement>(tag)?.textContent?.trim() ?? "");

/** Breaks a text into lines that fit. */
function lines(g: Pen, text: string, width: number) {
  const out = [""];
  for (const word of text.split(" ")) {
    const longer = out.at(-1) ? `${out.at(-1)} ${word}` : word;
    if (g.measureText(longer).width > width && out.at(-1)) out.push(word); else out[out.length - 1] = longer;
  }
  return out;
}
/** The largest size at which a text fits. */
function fit(g: Pen, font: (px: number) => string, text: string, width: number, rows: number, from: number) {
  for (let px = from; px > 9; px -= 1) { g.font = font(px); const l = lines(g, text, width); if (l.length <= rows && l.every((t) => g.measureText(t).width <= width)) return { px, l }; }
  return { px: 9, l: [text] };
}

/**
 * Everything on paper in the room: the names of his schools, his roles and his results. It is drawn from what the page itself
 * says, so a change in the Studio changes the frames too. They are signs and not copies of certificates.
 */
export function papers() {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, head = family("--font-hubot"), body = family("--font-mona");
  [c.width, c.height] = slots.size;
  g.fillStyle = CREAM; g.fillRect(0, 0, c.width, c.height);
  const on = (name: Slot, draw: (w: number, h: number) => void) => {
    const [x, y, w, h] = slots[name];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore();
  };
  const fill = (colour: string, x: number, y: number, w: number, h: number) => { g.fillStyle = colour; g.fillRect(x, y, w, h); };

  const place = texts("achievements", "strong"), title = texts("achievements", "h3");
  const looks = [{ paper: "#a5dfba", ink: INK }, { paper: CREAM, ink: INK }, { paper: "#a9492b", ink: CREAM }];
  (["result0", "result1", "result2"] as const).forEach((name, i) => on(name, (w, h) => {
    const { paper, ink } = looks[i], [big = "", ...rest] = (place[i] ?? "").split(" ");
    fill(paper, 0, 0, w, h);
    g.fillStyle = ink; g.textBaseline = "alphabetic";
    if (!place[i]) return;
    // The number fills the sheet, and its small letters stand next to it.
    const digit = big.replace(/\D+$/, "") || big, tail = big.slice(digit.length);
    g.font = `800 330px ${head}`; g.fillText(digit, 18, 290);
    const x = 18 + g.measureText(digit).width + 8;
    g.font = `700 74px ${head}`; g.fillText(tail, x, 116);
    g.font = `600 30px ${body}`; g.fillText(rest.join(" "), 28, 340);
    g.fillRect(28, 366, w - 56, 3);
    const t = fit(g, (px) => `700 ${px}px ${head}`, title[i], w - 56, 3, 34);
    t.l.forEach((l, k) => g.fillText(l, 28, 408 + k * t.px * 1.14));
  }));

  const school = texts("education", "h3"), degree = texts("education", "p");
  (["school0", "school1"] as const).forEach((name, i) => on(name, (w, h) => {
    fill("#e9e1d1", 0, 0, w, h); fill("#f3eddf", 38, 38, w - 76, h - 76);
    g.strokeStyle = "#c8bda8"; g.lineWidth = 2; g.strokeRect(38, 38, w - 76, h - 76);
    if (!school[i]) return;
    g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "alphabetic";
    const s = fit(g, (px) => `700 ${px}px ${head}`, school[i], w - 130, 3, 58), d = fit(g, (px) => `500 ${px}px ${body}`, degree[i] ?? "", w - 150, 2, 19);
    const tall = s.l.length * s.px * 1.12 + 26 + d.l.length * d.px * 1.35;
    g.font = `700 ${s.px}px ${head}`;
    let y = (h - tall) / 2 + s.px * 0.86;
    for (const l of s.l) { g.fillText(l, w / 2, y); y += s.px * 1.12; }
    g.font = `500 ${d.px}px ${body}`; g.fillStyle = "#5a564e"; y += 14;
    for (const l of d.l) { g.fillText(l, w / 2, y); y += d.px * 1.35; }
  }));

  const role = texts("leadership", "h3"), org = texts("leadership", "p");
  (["badge0", "badge1", "badge2"] as const).forEach((name, i) => on(name, (w, h) => {
    fill("#f3eee2", 0, 0, w, h); fill(["#2d4f8f", "#a8472a", "#3f7d5a"][i], 0, 0, w, 40);
    if (!role[i]) return;
    g.textBaseline = "alphabetic"; g.fillStyle = INK;
    const r = fit(g, (px) => `700 ${px}px ${head}`, role[i], w - 20, 3, 21), o = fit(g, (px) => `500 ${px}px ${body}`, org[i] ?? "", w - 20, 3, 13);
    g.font = `700 ${r.px}px ${head}`; r.l.forEach((l, k) => g.fillText(l, 10, 72 + k * r.px * 1.1));
    g.font = `500 ${o.px}px ${body}`; g.fillStyle = "#5a564e"; o.l.forEach((l, k) => g.fillText(l, 10, h - 12 - (o.l.length - 1 - k) * o.px * 1.25));
  }));

  // The books in the first bay carry the names of the languages he writes.
  const names = [...document.querySelectorAll<HTMLElement>("#stack .shelf-group:first-child [data-skill] span")].map((s) => s.textContent ?? "");
  const cloth = ["#2f5f6b", "#c9a03f", "#a8472a", "#e2dacb", "#3a3d43", "#7d8f52"];
  (["spine0", "spine1", "spine2", "spine3", "spine4", "spine5"] as const).forEach((name, i) => on(name, (w, h) => {
    fill(cloth[i], 0, 0, w, h);
    const ink = i === 1 || i === 3 ? INK : CREAM;
    fill(ink, 0, 22, w, 3); fill(ink, 0, h - 25, w, 3);
    if (!names[i]) return;
    g.translate(w / 2, h / 2); g.rotate(Math.PI / 2);
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    fit(g, (px) => `700 ${px}px ${head}`, names[i], h - 80, 1, 40);
    g.fillText(names[i], 0, 3);
  }));

  on("clock", (w) => {
    fill("#efe8da", 0, 0, w, w); g.translate(w / 2, w / 2); g.fillStyle = INK;
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * Math.PI * 2); const five = i % 5 === 0; g.fillRect(five ? -2.5 : -0.8, -w / 2 + 14, five ? 5 : 1.6, five ? 22 : 9); g.restore(); }
  });
  on("small", (w, h) => {
    fill("#d9a441", 0, 0, w, h); g.fillStyle = "#a8472a"; g.beginPath(); g.arc(w * 0.5, h * 0.42, w * 0.27, 0, 7); g.fill();
    ["#27566b", "#1f4152", "#17303e"].forEach((colour, i) => { g.fillStyle = colour; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.6 + i * 0.13) + Math.sin(x / (22 - i * 5) + i * 2) * (7 - i * 1.5)); g.lineTo(w, h); g.fill(); });
  });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
