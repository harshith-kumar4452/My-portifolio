import { fileAddress, fileName } from "@/lib/content/files";
import type { Avatar } from "@/lib/content/schema";
import { EXTRAS, LOOK, PICTURES, TINT_NAMES, type Look } from "@/lib/mini/look";
import type { StoredFile } from "@/lib/studio/uploads";
import { keyOf } from "@/lib/voice/take";
import { send } from "./upload";

/** The picture on his round button, as it came with the site. */
export const FACE = "/character/mini-harshith-face.webp";

/** Eight signs that stand for how he looks. The same looks always have the same ones, in whatever order they were chosen. */
export const signOf = (l: Look) => keyOf(JSON.stringify([
  TINT_NAMES.map((t) => l.colours[t] ?? ""), l.hair, l.lift, l.sweep, l.beard, l.top, EXTRAS.filter((e) => l.extras.includes(e)), l.head, l.expression,
]));
/** Whether the picture on his button shows him as he looks now. The name of a new picture says which looks it was taken of. */
export const upToDate = ({ face, ...look }: Avatar) => (signOf(look) === signOf(LOOK) ? face === FACE : !!fileName(face)?.includes(signOf(look)));

/** Takes the picture on a stage of its own, and puts it into the library. Null if this browser cannot draw him, or the way there is blocked. */
export async function newFace(look: Look, files: StoredFile[], added: (file: StoredFile, url: string) => void): Promise<string | null> {
  if (signOf(look) === signOf(LOOK)) return FACE;
  const earlier = files.find((f) => f.path.includes(signOf(look)));
  if (earlier) return fileAddress(earlier.path);
  try {
    const [{ Figure }, { modelFile }] = await Promise.all([import("@/lib/mini/figure"), import("@/lib/mini/model")]);
    const figure = await Figure.load(document.createElement("canvas"), modelFile(false), { ratio: 1, look });
    const picture = await figure.picture(PICTURES.face).finally(() => figure.dispose());
    const sent = await send("picture", picture, "Mini Harshith’s face", undefined, `mini-harshith-${signOf(look)}`);
    if ("error" in sent) return null;
    added(sent.file, sent.url);
    return fileAddress(sent.file.path);
  } catch (e) {
    console.warn("His picture could not be taken.", e);
    return null;
  }
}
