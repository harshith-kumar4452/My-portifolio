import type { Camera, Scene, WebGLRenderer } from "three";

/**
 * Waits until every shader a scene needs is ready, so its first frame does not freeze the page.
 * three.js has compileAsync for this, but it follows only one program per material, and a material shared
 * by an ordinary mesh and one with moving parts needs two.
 */
export async function shadersReady(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  renderer.debug.checkShaderErrors = process.env.NODE_ENV === "development"; // reading the logs back waits for the driver
  renderer.compile(scene, camera);
  if (!renderer.extensions.has("KHR_parallel_shader_compile")) return; // cannot ask, so go ahead
  const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
  while (!programs.every((p) => p.isReady())) await new Promise((r) => setTimeout(r, 24));
}
