import type { Camera, Scene, WebGLRenderer } from "three";

/**
 * Waits until every shader a scene needs is ready, so its first frame does not freeze the page.
 * three.js has compileAsync for this, but it follows only one program per material, and a material shared
 * by an ordinary mesh and one with moving parts needs two. It fails if the graphics card takes the drawing surface away
 * meanwhile, because then the answer would never come.
 */
export async function shadersReady(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  renderer.debug.checkShaderErrors = process.env.NODE_ENV === "development"; // reading the logs back waits for the driver
  renderer.compile(scene, camera);
  if (!renderer.extensions.has("KHR_parallel_shader_compile")) return; // cannot ask, so go ahead
  const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
  const late = performance.now() + 20_000;
  while (!programs.every((p) => p.isReady())) {
    if (renderer.getContext().isContextLost()) throw new Error("The drawing surface was taken away.");
    if (performance.now() > late) return; // a driver that does not answer: the first frame may stall a little
    await new Promise((r) => setTimeout(r, 24));
  }
}
