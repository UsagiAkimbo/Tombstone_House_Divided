// 4.2: writes the Compact soldier (LOD0) on his 24-joint rig with every clip as glTF animations, plus the rifle (with
// bayonet) and spade as animated nodes, for Blender or Unity: node tools/export_soldier_glb.mjs [out.glb]
// The clips come from src/unionAnim.js, the same code the game bakes. The root node scales him from game units (1.4 tall)
// to about 1.82 m.
import fs from 'fs';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import * as THREE from 'three';
import { SOLDIER_RIG_META, makeSoldierSkinGeos, SOLDIER_TEX_URI } from '../src/assets.js';
import { bakeUnionClips, CLIP_NAMES, FPS, RIFLE, SPADE } from '../src/unionAnim.js';
const outF = process.argv[2] || 'art/soldier/Compact_Infantry_Animated.glb';
const meta = SOLDIER_RIG_META, rig = meta.rig, nJ = rig.names.length, rest = rig.rest.map(p => new THREE.Vector3(...p));
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('Scene');
const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
const root = doc.createNode('Compact_Infantry').setScale([1.3, 1.3, 1.3]); scene.addChild(root);
// skeleton: rest rotations are identity, so each joint's local translation is the offset from its parent's head
const jn = rig.names.map((n, j) => { const p = rig.parent[j], t = p < 0 ? rest[j] : rest[j].clone().sub(rest[p]); return doc.createNode(n).setTranslation(t.toArray()); });
jn.forEach((n, j) => { const p = rig.parent[j]; (p < 0 ? root : jn[p]).addChild(n); });
const ibm = new Float32Array(nJ * 16); rest.forEach((r, j) => ibm.set(new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z).elements, j * 16));
const skin = doc.createSkin('Compact_Infantry_Rig').setSkeleton(jn[0]).setInverseBindMatrices(acc('MAT4', ibm)); jn.forEach(n => skin.addJoint(n));
// body mesh: LOD0 without the props (they are their own nodes)
const g = makeSoldierSkinGeos()[0], part = g.attributes.aPart.array; const body = []; for (let i = 0; i < part.length; i++) if (part[i] < 4.5) body.push(i);
const remap = new Map(body.map((v, k) => [v, k])), I = g.index.array, idx = [];
for (let t = 0; t < I.length; t += 3) if (remap.has(I[t]) && remap.has(I[t + 1]) && remap.has(I[t + 2])) idx.push(remap.get(I[t]), remap.get(I[t + 1]), remap.get(I[t + 2]));
const pick = (a, k, T = Float32Array) => { const o = new T(body.length * k); body.forEach((v, i) => { for (let c = 0; c < k; c++) o[i * k + c] = a[v * k + c]; }); return o; };
const png = await sharp(Buffer.from(SOLDIER_TEX_URI.split(',')[1], 'base64')).png().toBuffer();
const tex = doc.createTexture('soldier_albedo').setImage(png).setMimeType('image/png');
const mat = doc.createMaterial('Compact_Infantry').setBaseColorTexture(tex).setRoughnessFactor(0.9).setMetallicFactor(0);
const W = pick(g.attributes.aW.array, 4); for (let i = 0; i < body.length; i++) { const s = W[i * 4] + W[i * 4 + 1] + W[i * 4 + 2] + W[i * 4 + 3]; for (let c = 0; c < 4; c++) W[i * 4 + c] /= s; }
const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(idx)))
  .setAttribute('POSITION', acc('VEC3', pick(g.attributes.position.array, 3))).setAttribute('NORMAL', acc('VEC3', pick(g.attributes.normal.array, 3)))
  .setAttribute('TEXCOORD_0', acc('VEC2', pick(g.attributes.uv.array, 2)))
  .setAttribute('JOINTS_0', acc('VEC4', Uint16Array.from(pick(g.attributes.aJ.array, 4)))).setAttribute('WEIGHTS_0', acc('VEC4', W));
root.addChild(doc.createNode('Compact_Infantry_Body').setMesh(doc.createMesh('Compact_Infantry_Body').addPrimitive(prim)).setSkin(skin));
// props
const propNodes = {};
for (const [bi, name] of [[RIFLE, 'Rifle'], [SPADE, 'Spade']]) {
  const vs = []; for (let i = 0; i < part.length; i++) if (part[i] > 4.5 && g.attributes.aJ.array[i * 4] === bi) vs.push(i);
  const pos = [], nrm = [], col = []; const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
  for (const i of vs) { pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nrm.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); col.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2], 1); }
  const pp = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nrm)))
    .setAttribute('COLOR_0', acc('VEC4', new Float32Array(col))).setMaterial(doc.createMaterial(name + 'Mat').setRoughnessFactor(0.7).setMetallicFactor(0));
  propNodes[bi] = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pp)); root.addChild(propNodes[bi]);
}
// clips
const B = bakeUnionClips(meta, { keepPoses: true });
for (const name of CLIP_NAMES) {
  const frames = B.poses.filter(p => p.clip === name), anim = doc.createAnimation(name);
  const tAcc = acc('SCALAR', new Float32Array(frames.length).map((_, i) => i / FPS));
  const nodes = [...jn, propNodes[RIFLE], propNodes[SPADE]], tracks = nodes.map(() => ({ t: [], r: [], s: [] }));
  for (const f of frames) {
    const world = []; for (let j = 0; j < nJ; j++) world[j] = new THREE.Matrix4().compose(f.p[j], f.c[j], new THREE.Vector3(1, 1, 1));
    const out = (k, L) => { const t = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); L.decompose(t, q, sc); tracks[k].t.push(...t.toArray()); tracks[k].r.push(...q.toArray()); tracks[k].s.push(...sc.toArray()); };
    for (let j = 0; j < nJ; j++) { const p = rig.parent[j]; out(j, p < 0 ? world[j] : world[p].clone().invert().multiply(world[j])); }
    [[nJ, f.rifle], [nJ + 1, f.spade]].forEach(([k, T]) => out(k, T ? new THREE.Matrix4().compose(T.p, T.q, new THREE.Vector3(1, 1, 1)) : new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4)));
  }
  nodes.forEach((node, k) => {
    for (const [path, arr, type] of [['translation', tracks[k].t, 'VEC3'], ['rotation', tracks[k].r, 'VEC4'], ['scale', tracks[k].s, 'VEC3']]) {
      const smp = doc.createAnimationSampler().setInput(tAcc).setOutput(acc(type, new Float32Array(arr))).setInterpolation('LINEAR');
      anim.addSampler(smp).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(smp));
    }
  });
}
fs.mkdirSync(outF.replace(/\/[^/]*$/, ''), { recursive: true });
await new NodeIO().write(outF, doc);
console.log('wrote', outF, (fs.statSync(outF).size / 1024).toFixed(0) + ' KB', CLIP_NAMES.length, 'clips');
