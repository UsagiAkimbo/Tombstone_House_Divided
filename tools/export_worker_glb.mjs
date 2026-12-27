// Writes a worker figure with every clip as glTF animations (tools and load as animated nodes) for Blender or Unity:
// node tools/export_worker_glb.mjs <key> [in.glb] [out.glb]   (key: woman, irish, man; default in = art/workers/<Name>_LOD0.glb)
// The clips come from src/workerAnim.js, the same code the game bakes.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { WORKER_META } from '../src/workers.js';
import { bakeWorkerClips, makeWorkerProps, CLIP_NAMES, FPS, PROPS, PROP_BONE } from '../src/workerAnim.js';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const NAMES = { woman: 'Worker_Woman', irish: 'Worker_Irishman', man: 'Worker_Man' };
const key = process.argv[2] || 'woman', fig = WORKER_META.figs.find(f => f.key === key);
const inF = process.argv[3] || `art/workers/${NAMES[key]}_LOD0.glb`, outF = process.argv[4] || `art/workers/${NAMES[key]}_Animated.glb`;
const doc = await io.read(inF); await doc.transform(dequantize());
for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression' || ext.extensionName === 'KHR_mesh_quantization') ext.dispose();
const root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), buffer = root.listBuffers()[0];
const M4 = (n) => new THREE.Matrix4().fromArray(n.getMatrix());
const worldOf = (n) => { const m = M4(n); let p = n.getParentNode(); while (p) { m.premultiply(M4(p)); p = p.getParentNode(); } return m; };
const W0 = joints.map(worldOf), parentW = joints.map(j => j.getParentNode() ? worldOf(j.getParentNode()) : new THREE.Matrix4());
const { s, ox, oy, oz } = fig.G;
const G = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(ox, oy, oz)), Gi = G.clone().invert();
const B = bakeWorkerClips({ figs: [fig] }, { keepPoses: true }), rest = fig.rig.rest.map(p => new THREE.Vector3(...p));
const ri = joints.map(j => fig.rig.names.indexOf(j.getName())); // -1 for his *_End bones: they follow their parent
const hipsParent = joints[0].getParentNode(); const scene = root.listScenes()[0];
const P = makeWorkerProps(); const propNodes = {};
for (const name of PROPS) { const bi = PROP_BONE[name];
  const pos = [], nrm = [], col = []; for (let i = 0; i < P.bone.length; i++) if (P.bone[i] === bi) { pos.push(P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2]); nrm.push(P.nrm[i * 3], P.nrm[i * 3 + 1], P.nrm[i * 3 + 2]); col.push(P.col[i * 3], P.col[i * 3 + 1], P.col[i * 3 + 2], 1); }
  const label = name[0].toUpperCase() + name.slice(1);
  const prim = doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nrm)).setBuffer(buffer))
    .setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(new Float32Array(col)).setBuffer(buffer))
    .setMaterial(doc.createMaterial(label + 'Mat').setRoughnessFactor(0.7).setMetallicFactor(0));
  const node = doc.createNode(label).setMesh(doc.createMesh(label).addPrimitive(prim));
  if (hipsParent) hipsParent.addChild(node); else scene.addChild(node);
  propNodes[name] = node;
}
const propParentW = hipsParent ? worldOf(hipsParent) : new THREE.Matrix4(), propParentWi = propParentW.clone().invert();
const nJ = joints.length, sc = fig.H / 1.4, props = PROPS.map(n => propNodes[n]);
for (const name of CLIP_NAMES) {
  const frames = B.poses.filter(p => p.clip === name);
  const anim = doc.createAnimation(name), times = new Float32Array(frames.length).map((_, i) => i / FPS);
  const tAcc = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const tracks = [...joints, ...props].map(() => ({ t: [], r: [], s: [] }));
  for (const f of frames) {
    const world = [];
    for (let j = 0; j < nJ; j++) {
      if (ri[j] < 0) { const pj = joints.indexOf(joints[j].getParentNode()); world[j] = world[pj].clone().multiply(W0[pj].clone().invert().multiply(W0[j])); continue; }
      const r = ri[j], A = new THREE.Matrix4().compose(f.p[r], f.c[r], new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-rest[r].x, -rest[r].y, -rest[r].z));
      world[j] = Gi.clone().multiply(A).multiply(G).multiply(W0[j]);
    }
    const out = (k, L) => { const t = new THREE.Vector3(), q = new THREE.Quaternion(), sv = new THREE.Vector3(); L.decompose(t, q, sv); tracks[k].t.push(...t.toArray()); tracks[k].r.push(...q.toArray()); tracks[k].s.push(...sv.toArray()); };
    for (let j = 0; j < nJ; j++) { const pj = joints.indexOf(joints[j].getParentNode()); const PW = pj >= 0 ? world[pj] : parentW[j]; out(j, PW.clone().invert().multiply(world[j])); }
    PROPS.forEach((pn, i) => { const T = f.props[pn];
      const L = T ? propParentWi.clone().multiply(Gi).multiply(new THREE.Matrix4().compose(T.p, T.q, new THREE.Vector3(sc, sc, sc))) : new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
      out(nJ + i, L); });
  }
  [...joints, ...props].forEach((node, k) => {
    for (const [path, arr, type] of [['translation', tracks[k].t, 'VEC3'], ['rotation', tracks[k].r, 'VEC4'], ['scale', tracks[k].s, 'VEC3']]) {
      const smp = doc.createAnimationSampler().setInput(tAcc).setOutput(doc.createAccessor().setType(type).setArray(new Float32Array(arr)).setBuffer(buffer)).setInterpolation('LINEAR');
      anim.addSampler(smp).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(smp));
    }
  });
}
await io.write(outF, doc);
console.log('wrote', outF, CLIP_NAMES.length, 'clips');
