import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** The smooth model for computers, and a lighter one for phones. The guide and the room use the same file, so it is fetched once. */
export const modelFile = (lite: boolean) => `/character/mini-harshith${lite ? "-lite" : ""}.glb.gz`;

/** Each file is fetched once and kept, because the room and the guide both read it. Two requests for one file would wait for each other. */
const files = new Map<string, Promise<ArrayBuffer>>();

/** The models are stored packed, because most hosts, Vercel included, send this kind of file as it is. */
async function unpacked(url: string) {
  const file = await fetch(url);
  if (!file.ok || !file.body) throw new Error(`${url}: ${file.status}`);
  return new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

export async function loadModel(url: string) {
  const file = files.get(url) ?? unpacked(url);
  files.set(url, file);
  try {
    return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await file, "");
  } catch (e) {
    files.delete(url); // the next attempt fetches it again
    throw e;
  }
}
