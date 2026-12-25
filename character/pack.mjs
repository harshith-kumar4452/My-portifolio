// Compresses one GLB for the web: resampled animation, then quantised and meshopt-packed geometry.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, quantize, reorder, meshopt, sparse } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const [, , src, dst] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);
// Colours are found by material name, so two of the same colour must stay two.
await doc.transform(dedup({ keepUniqueNames: true }), prune({ keepAttributes: false, keepLeaves: true }), resample({ tolerance: 0.0006 }),
  reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeWeight: 8 }), sparse({ ratio: 1 / 3 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
// Few hosts compress this kind of file, so it is sent already packed and the page unpacks it.
const raw = await io.writeBinary(doc), packed = gzipSync(raw, { level: 9 });
writeFileSync(dst, packed);
const root = doc.getRoot();
console.log(dst, raw.byteLength, 'packed to', packed.length, 'draws', root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0), 'clips', root.listAnimations().length, 'materials', root.listMaterials().length);
