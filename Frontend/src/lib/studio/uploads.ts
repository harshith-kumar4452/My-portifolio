/** What may be uploaded, for the picker in the browser and for the check on the server. */
export const KINDS = {
  picture: { types: { "image/webp": "webp", "image/jpeg": "jpg" }, most: 4, label: "picture" },
  document: { types: { "application/pdf": "pdf" }, most: 10, label: "PDF" },
  video: { types: { "video/mp4": "mp4", "video/webm": "webm" }, most: 50, label: "video" },
  sound: { types: { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav" }, most: 8, label: "recording" },
} as const satisfies Record<string, { types: Record<string, string>; most: number; label: string }>;
export type Kind = keyof typeof KINDS;
export const MB = 1024 * 1024;

/** An uploaded file, as the Studio's library lists it. */
export type StoredFile = { path: string; kind: Kind; name: string; bytes: number; width: number | null; height: number | null; added_at: string };

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
const u16 = (b: Uint8Array, at: number) => (b[at] << 8) | b[at + 1];

/** Width and height, read from the picture itself. Null if it is not the kind of picture it says it is. */
function measure(b: Uint8Array, type: string) {
  if (type === "image/webp") {
    if (ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 12) !== "WEBP") return null;
    const how = ascii(b, 12, 16);
    if (how === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (how === "VP8L") return { width: 1 + (b[21] | ((b[22] & 63) << 8)), height: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 15) << 10)) };
    if (how === "VP8 ") return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
    return null;
  }
  // JPEG: hop from marker to marker until the one that holds the size.
  if (u16(b, 0) !== 0xffd8) return null;
  for (let at = 2; at + 9 < b.length && b[at] === 0xff; at += 2 + u16(b, at + 2)) {
    const mark = b[at + 1];
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { width: u16(b, at + 7), height: u16(b, at + 5) };
  }
  return null;
}

/** Looks at the start of a file to see whether it really is what its name and type claim. */
export function inspect(kind: Kind, type: string, start: Uint8Array): { width: number | null; height: number | null } | null {
  const nothing = { width: null, height: null };
  if (kind === "picture") {
    const size = measure(start, type);
    return size && size.width > 0 && size.height > 0 && size.width <= 8000 && size.height <= 8000 ? size : null;
  }
  if (kind === "document") return ascii(start, 0, 5) === "%PDF-" ? nothing : null;
  if (kind === "video") return (type === "video/mp4" ? ascii(start, 4, 8) === "ftyp" : u16(start, 0) === 0x1a45 && u16(start, 2) === 0xdfa3) ? nothing : null;
  const sounds: Record<string, boolean> = {
    "audio/mpeg": ascii(start, 0, 3) === "ID3" || (start[0] === 0xff && start[1] >= 0xe0), "audio/mp4": ascii(start, 4, 8) === "ftyp",
    "audio/ogg": ascii(start, 0, 4) === "OggS", "audio/wav": ascii(start, 0, 4) === "RIFF" && ascii(start, 8, 12) === "WAVE",
  };
  return sounds[type] ? nothing : null;
}
