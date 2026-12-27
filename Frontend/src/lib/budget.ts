/** What this device should be given: the full models, the light ones, or none. */
export type Quality = "full" | "lite";

export function budget(): Quality | null {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (innerWidth <= 900 && ((nav.deviceMemory ?? 8) <= 2 || nav.hardwareConcurrency <= 2))) return null;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return null;
  gl.getExtension("WEBGL_lose_context")?.loseContext(); // this one was only to ask, and a browser keeps just a few
  const modest = matchMedia("(pointer: coarse)").matches || innerWidth < 900 || (nav.deviceMemory ?? 8) <= 4 || nav.hardwareConcurrency <= 4;
  return modest ? "lite" : "full";
}
