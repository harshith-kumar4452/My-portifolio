// Packs a model for the web. Needs the packages named in README.md.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, quantize, reorder } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { statSync } from "node:fs";

const [, , from, to] = process.argv;
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(from);
// The places in the light picture need every step they can get.
await doc.transform(
  reorder({ encoder: MeshoptEncoder, target: "size" }),
  quantize({ quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 16, quantizeColor: 8, cleanup: false }),
  meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 16, quantizeColor: 8 }),
);
await io.write(to, doc);
console.log(`${to.split(/[\\/]/).pop()} ${Math.round(statSync(to).size / 1024)} KB`);
