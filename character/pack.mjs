// Compresses one GLB for the web: resampled animation, quantised and meshopt-packed geometry, WebP textures.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, quantize, reorder, meshopt, textureCompress, sparse } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const [, , src, dst, size = '256'] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);
const bytes = (list) => list.reduce((n, a) => n + (a?.getByteLength() ?? 0), 0);
const root = doc.getRoot();
const report = (tag) => {
  const anim = new Set(); root.listAnimations().forEach((a) => a.listSamplers().forEach((s) => { anim.add(s.getInput()); anim.add(s.getOutput()); }));
  const geo = new Set(), morph = new Set();
  root.listMeshes().forEach((m) => m.listPrimitives().forEach((p) => { p.listAttributes().forEach((a) => geo.add(a)); geo.add(p.getIndices()); p.listTargets().forEach((t) => t.listAttributes().forEach((a) => morph.add(a))); }));
  console.log(tag, 'geometry', bytes([...geo]), 'morphs', bytes([...morph]), 'animation', bytes([...anim]), 'textures', root.listTextures().reduce((n, t) => n + t.getImage().byteLength, 0), 'primitives', root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0));
};
report('before');
await doc.transform(dedup(), prune({ keepAttributes: false }), resample({ tolerance: 0.0006 }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [+size, +size] }),
  reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8, quantizeWeight: 8 }), sparse({ ratio: 1 / 3 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
report('after');
// Few hosts compress this kind of file, so it is sent already packed and the page unpacks it.
const raw = await io.writeBinary(doc), packed = gzipSync(raw, { level: 9 });
writeFileSync(dst, packed);
console.log(dst, raw.byteLength, 'packed to', packed.length);
