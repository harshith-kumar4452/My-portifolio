import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** The smooth model for computers, and a lighter one for phones. The guide and the room use the same file, so it is fetched once. */
export const modelFile = (lite: boolean) => `/character/mini-harshith${lite ? "-lite" : ""}.glb.gz`;

/** The models are stored packed, because most hosts, Vercel included, send this kind of file as it is. */
export async function loadModel(url: string) {
  const file = await fetch(url);
  if (!file.ok || !file.body) throw new Error(`${url}: ${file.status}`);
  const plain = await new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(plain, "");
}
