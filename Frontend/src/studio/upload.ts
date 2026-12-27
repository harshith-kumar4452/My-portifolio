import { finishUpload, startUpload } from "@/lib/studio/actions";
import type { Kind, StoredFile } from "@/lib/studio/uploads";
import { call } from "./store";

const asBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));

/**
 * Draws a picture again, no larger than the site can use, as WebP. That makes it small, and leaves behind whatever
 * a camera wrote into it, such as where it was taken.
 */
export async function shrink(file: Blob, side = 2000): Promise<Blob> {
  const url = URL.createObjectURL(file), picture = new Image();
  try {
    picture.src = url;
    await picture.decode();
    const { naturalWidth: w = 0, naturalHeight: h = 0 } = picture, vector = !w || file.type === "image/svg+xml";
    const fit = vector ? 512 / Math.max(w, h, 1) : Math.min(1, side / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = w ? Math.round(w * fit) : 512;
    canvas.height = h ? Math.round(h * fit) : 512;
    const c = canvas.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const webp = await asBlob(canvas, "image/webp", 0.86);
    if (webp?.type === "image/webp") return webp;
    // A browser that cannot write WebP gives JPEG, which has no see-through parts.
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    return (await asBlob(canvas, "image/jpeg", 0.88))!;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Browsers have several names for the same kind of recording, and sometimes none, so its ending decides. */
const SOUNDS: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav" };
const soundOf = (file: Blob) => SOUNDS[(file instanceof File && /\.(\w+)$/.exec(file.name)?.[1].toLowerCase()) || ""] ?? file.type;

const put = (url: string, body: Blob, onProgress: (part: number) => void) => new Promise<boolean>((done) => {
  const x = new XMLHttpRequest();
  x.open("PUT", url);
  x.setRequestHeader("content-type", body.type);
  x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
  x.onload = () => done(x.status >= 200 && x.status < 300);
  x.onerror = x.onabort = () => done(false);
  x.send(body);
});

/** Sends one file to the private library. The server looks at it before it counts. Its address begins with `as`, if that is given. */
export async function send(kind: Kind, file: Blob, name: string, onProgress: (part: number) => void = () => {}, as = name): Promise<{ file: StoredFile; url: string } | { error: string }> {
  let body = file;
  try {
    if (kind === "picture") body = await shrink(file);
    if (kind === "sound") body = new Blob([file], { type: soundOf(file) });
  } catch {
    return { error: kind === "picture" ? "This browser cannot open that picture. Try a JPEG, PNG or WebP." : "That file could not be read." };
  }
  const started = await call(startUpload({ kind, type: body.type, name: as, bytes: body.size }));
  if (!started.ok) return { error: started.error };
  if (!(await put(started.url, body, onProgress))) return { error: "The upload did not get through. Check your connection and try again." };
  const done = await call(finishUpload(started.path, name));
  return done.ok ? { file: done.file, url: done.url } : { error: done.error };
}
