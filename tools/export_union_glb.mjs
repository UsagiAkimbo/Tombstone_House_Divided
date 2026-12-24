// Writes his model with every clip as glTF animations (and the rifle and spade as animated nodes) for Blender or Unity:
// node tools/export_union_glb.mjs [in.glb] [out.glb]. The clips come from src/unionAnim.js, the same code the game bakes.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { UNION_META } from '../src/union.js';
import { bakeUnionClips, makeUnionProps, CLIP_NAMES, FPS, RIFLE, SPADE } from '../src/unionAnim.js';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const inF = process.argv[2] || 'art/union/Union_Soldier_source.glb', outF = process.argv[3] || 'art/union/Union_Infantry_Animated.glb';
const doc = await io.read(inF); await doc.transform(dequantize());
for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression' || ext.extensionName === 'KHR_mesh_quantization') ext.dispose();
const root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), buffer = root.listBuffers()[0];
const M4 = (n) => new THREE.Matrix4().fromArray(n.getMatrix());
const worldOf = (n) => { const m = M4(n); let p = n.getParentNode(); while (p) { m.premultiply(M4(p)); p = p.getParentNode(); } return m; };
const W0 = joints.map(worldOf), parentW = joints.map(j => j.getParentNode() ? worldOf(j.getParentNode()) : new THREE.Matrix4());
const { s, ox, oy, oz } = UNION_META.G;
const G = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(ox, oy, oz)), Gi = G.clone().invert();
const B = bakeUnionClips(UNION_META, { keepPoses: true }), rest = UNION_META.rig.rest.map(p => new THREE.Vector3(...p));
// props: one vertex-coloured mesh each, parented next to the skeleton's root
const hipsParent = joints[0].getParentNode(); const scene = root.listScenes()[0];
const P = makeUnionProps(); const propNodes = {};
for (const [bi, name] of [[RIFLE, 'Rifle'], [SPADE, 'Spade']]) {
  const pos = [], nrm = [], col = []; for (let i = 0; i < P.bone.length; i++) if (P.bone[i] === bi) { pos.push(P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2]); nrm.push(P.nrm[i * 3], P.nrm[i * 3 + 1], P.nrm[i * 3 + 2]); col.push(P.col[i * 3], P.col[i * 3 + 1], P.col[i * 3 + 2], 1); }
  const prim = doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nrm)).setBuffer(buffer))
    .setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(new Float32Array(col)).setBuffer(buffer))
    .setMaterial(doc.createMaterial(name + 'Mat').setRoughnessFactor(0.7).setMetallicFactor(0));
  const node = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
  if (hipsParent) hipsParent.addChild(node); else scene.addChild(node);
  propNodes[bi] = node;
}
const propParentW = hipsParent ? worldOf(hipsParent) : new THREE.Matrix4(), propParentWi = propParentW.clone().invert();
const nJ = joints.length;
for (const name of CLIP_NAMES) {
  const info = B.clips[name], frames = B.poses.filter(p => p.clip === name);
  const anim = doc.createAnimation(name), times = new Float32Array(frames.length).map((_, i) => i / FPS);
  const tAcc = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const tracks = [...joints, propNodes[RIFLE], propNodes[SPADE]].map(() => ({ t: [], r: [], s: [] }));
  for (const f of frames) {
    const world = [];
    for (let j = 0; j < nJ; j++) {
      const A = new THREE.Matrix4().compose(f.p[j], f.c[j], new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-rest[j].x, -rest[j].y, -rest[j].z));
      world[j] = Gi.clone().multiply(A).multiply(G).multiply(W0[j]);
    }
    const out = (k, L) => { const t = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); L.decompose(t, q, sc); tracks[k].t.push(...t.toArray()); tracks[k].r.push(...q.toArray()); tracks[k].s.push(...sc.toArray()); };
    for (let j = 0; j < nJ; j++) { const pj = joints.indexOf(joints[j].getParentNode()); const PW = pj >= 0 ? world[pj] : parentW[j]; out(j, PW.clone().invert().multiply(world[j])); }
    for (const [k, bi] of [[nJ, RIFLE], [nJ + 1, SPADE]]) { const T = bi === RIFLE ? f.rifle : f.spade;
      const L = T ? propParentWi.clone().multiply(Gi).multiply(new THREE.Matrix4().compose(T.p, T.q, new THREE.Vector3(1, 1, 1))) : new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
      out(k, L); }
  }
  [...joints, propNodes[RIFLE], propNodes[SPADE]].forEach((node, k) => {
    for (const [path, arr, type] of [['translation', tracks[k].t, 'VEC3'], ['rotation', tracks[k].r, 'VEC4'], ['scale', tracks[k].s, 'VEC3']]) {
      const smp = doc.createAnimationSampler().setInput(tAcc).setOutput(doc.createAccessor().setType(type).setArray(new Float32Array(arr)).setBuffer(buffer)).setInterpolation('LINEAR');
      anim.addSampler(smp).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(smp));
    }
  });
}
await io.write(outF, doc);
console.log('wrote', outF, CLIP_NAMES.length, 'clips');
