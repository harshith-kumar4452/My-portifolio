/** What this device should be given: the full models, the light ones, or none. */
export type Quality = "full" | "lite";

// CPU rasterisers compete with input, captions and scrolling for the same cores.
let software = false;
export const softwareRendering = () => software;

export function budget(): Quality | null {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (innerWidth <= 900 && ((nav.deviceMemory ?? 8) <= 2 || nav.hardwareConcurrency <= 2))) return null;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  if (info) software = /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  gl.getExtension("WEBGL_lose_context")?.loseContext(); // this one was only to ask, and a browser keeps just a few
  const modest = matchMedia("(pointer: coarse)").matches || innerWidth < 900 || (nav.deviceMemory ?? 8) <= 4 || nav.hardwareConcurrency <= 4;
  return modest || software ? "lite" : "full";
}

/** Leave headroom for antialiasing on large displays. On dense phones keep
 * fine edges above CSS resolution even when frames are slow. */
export function roomResolution(w: number, h: number, dpr: number, quality: Quality, software: boolean) {
  const pixels = software ? 1_400_000 : quality === "lite" ? 2_000_000 : 4_200_000;
  const limit = Math.max(1, Math.sqrt(pixels / (w * h)));
  const ceiling = Math.min(limit, Math.max(1, dpr), software ? 1.5 : 2);
  return { ceiling, minimum: Math.min(ceiling, software ? 1 : 1.5) };
}
