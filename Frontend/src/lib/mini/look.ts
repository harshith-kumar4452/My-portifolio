/**
 * What Mini Harshith can be made to look like. The website, the Studio's avatar editor and the check before
 * publishing all read this one list, so the editor cannot offer anything the model does not have.
 *
 * Every colour is a material in the model, found by name. The defaults are the ones he was designed with.
 */
export const TINTS = {
  skin: { label: "Skin", hex: "#ab6243", also: { "skin-deep": "#863e2d" } },
  hair: { label: "Hair and beard", hex: "#19151a", also: { "hair-shine": "#29232a", brows: "#19151a", beard: "#21191a" } },
  iris: { label: "Eyes", hex: "#713818", also: {} },
  jacket: { label: "Jacket", hex: "#191a21", also: { rib: "#25252b" } },
  letter: { label: "Letter on the jacket", hex: "#fffaf3", also: {} },
  tee: { label: "T-shirt", hex: "#f3f2f6", also: {} },
  trousers: { label: "Trousers", hex: "#25252b", also: { cuff: "#191a21", pocket: "#303039" } },
  shoes: { label: "Shoes", hex: "#f3f2f6", also: { laces: "#fffaf3" } },
  trim: { label: "Bright details", hex: "#ff7610", also: {} },
  gear: { label: "Backpack", hex: "#191a21", also: { panel: "#303039" } },
  phones: { label: "Headphones", hex: "#191a21", also: {} },
  book: { label: "Book", hex: "#087ac4", also: {} },
} as const satisfies Record<string, { label: string; hex: string; also: Record<string, string> }>;
export type Tint = keyof typeof TINTS;
export const TINT_NAMES = Object.keys(TINTS) as [Tint, ...Tint[]];

export const HAIR = ["quiff", "short"] as const;
export const BEARDS = ["full", "moustache", "none"] as const;
export const TOPS = ["jacket", "tee"] as const;
export const EXTRAS = ["letter", "headphones", "backpack", "watch", "pockets", "glasses"] as const;
export type Extra = (typeof EXTRAS)[number];
export const EXPRESSIONS = ["smile", "grin", "serious"] as const;
export const ENERGY = ["calm", "normal", "lively"] as const;
export const PASTIMES = [
  "stroll", "juggle", "dribble", "explore", "perch", "laptop", "read", "music", "orbs", "dance", "stretch", "jump", "ponder", "watch", "nap",
] as const;
export type Pastime = (typeof PASTIMES)[number];

export type Look = {
  /** Only the colours that differ from the original. */
  colours: Partial<Record<Tint, string>>;
  hair: (typeof HAIR)[number];
  /** How high his quiff stands, and how far it falls to the side. 0 is as designed. */
  lift: number;
  sweep: number;
  beard: (typeof BEARDS)[number];
  top: (typeof TOPS)[number];
  extras: Extra[];
  /** Size of his head against the rest of him. 1 is as designed. */
  head: number;
  expression: (typeof EXPRESSIONS)[number];
};

export const LOOK: Look = {
  colours: {}, hair: "quiff", lift: 0, sweep: 0, beard: "full", top: "jacket",
  extras: ["letter", "headphones", "backpack", "watch", "pockets"], head: 1, expression: "smile",
};

const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Every material and its colour. Shades that belong to a colour keep their distance from it. */
export function palette(colours: Look["colours"]) {
  const out: Record<string, string> = {};
  for (const name of TINT_NAMES) {
    const { hex, also } = TINTS[name], chosen = colours[name] ?? hex;
    out[name] = chosen;
    const from = parts(hex), to = parts(chosen);
    for (const [shade, was] of Object.entries(also)) {
      out[shade] = `#${parts(was).map((v, i) => Math.min(255, Math.max(0, to[i] + v - from[i])).toString(16).padStart(2, "0")).join("")}`;
    }
  }
  return out;
}

/** Which pieces of the model are on show. Names are the ones in character/figure.py. */
export function wardrobe(look: Pick<Look, "hair" | "beard" | "top" | "extras">): Record<string, boolean> {
  const has = (e: Extra) => look.extras.includes(e), jacket = look.top === "jacket";
  return {
    Hair: look.hair === "quiff", Short: look.hair === "short",
    Beard: look.beard === "full", Moustache: look.beard !== "none",
    Jacket: jacket, Tee: jacket, Letter: jacket && has("letter"), Shirt: !jacket,
    Headphones: has("headphones"), Backpack: has("backpack"), Watch: has("watch"), Pockets: has("pockets"), Glasses: has("glasses"),
  };
}

/** The things he picks up, and what he does with them. */
export const PROPS: Record<string, readonly string[]> = {
  football: ["dribble", "kick", "juggle"], laptop: ["laptop"], book: ["read"], orbs: ["orbs"],
};

/** How his still pictures are framed: all of him, and his face for the round button, which the Studio takes again whenever his looks change. */
export const PICTURES = {
  still: { w: 336, h: 800, middle: 0.892, tall: 1.88, turn: -0.3, clip: "idle", at: 0.6, face: "calm", shadow: true },
  face: { w: 224, h: 224, middle: 1.455, tall: 0.64, turn: -0.14, clip: "idle", at: 0.6, face: "happy", shadow: false },
} as const;
