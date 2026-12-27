// Makes a worker figure's game LODs from Mr. Pena's source model (art/workers/<Name>_source.glb), rig and UVs kept,
// textures shrunk to 1024 webp (the shrunk GLBs are also handy on their own, e.g. for Unity).
// usage: node tools/worker_lods.mjs <Name> [lod0 tris] [lod1 tris]   -> art/workers/<Name>_LOD0.glb, _LOD1.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, weld, simplify, prune, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const name = process.argv[2], targets = [+(process.argv[3] || 7000), +(process.argv[4] || 2000)];
for (let li = 0; li < 2; li++) {
  const doc = await io.read(`art/workers/${name}_source.glb`);
  const p0 = doc.getRoot().listMeshes()[0].listPrimitives()[0], t0 = p0.getIndices().getCount() / 3;
  // weld, then simplify to the target; the error bound is loose so the triangle budget decides
  await doc.transform(dequantize(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: targets[li] / t0, error: li ? 0.12 : 0.05, lockBorder: false }), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 85 }));
  for (const p of doc.getRoot().listMeshes()[0].listPrimitives()) p.setAttribute('TANGENT', null);
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression' || ext.extensionName === 'KHR_mesh_quantization') ext.dispose(); // sources he pre-shrank
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  await doc.transform(prune());
  const out = `art/workers/${name}_LOD${li}.glb`; await io.write(out, doc);
  console.log(out, 'tris', p.getIndices().getCount() / 3, 'verts', p.getAttribute('POSITION').getCount());
}
