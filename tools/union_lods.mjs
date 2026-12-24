// Makes the Union infantryman's lighter LODs from his source model (art/union/Union_Soldier_source.glb), rig and UVs kept.
// usage: node tools/union_lods.mjs <ratio> <error> <out.glb>   (LOD0 stays the 8,260-triangle file made on 2026-12-21)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, weld, simplify, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [ratio, error, out] = [+process.argv[2], +process.argv[3], process.argv[4]];
const doc = await io.read('art/union/Union_Soldier_source.glb');
await doc.transform(dequantize(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }), prune());
for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression' || ext.extensionName === 'KHR_mesh_quantization') ext.dispose();
const p = doc.getRoot().listMeshes()[0].listPrimitives()[0]; console.log(out, 'tris', p.getIndices().getCount() / 3, 'verts', p.getAttribute('POSITION').getCount());
await io.write(out, doc);
