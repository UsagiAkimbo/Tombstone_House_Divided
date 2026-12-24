// Packs Mr. Pena's Union infantryman (art/union/Union_Infantry_LOD0-2.glb, his 24-joint rig) into src/union.js.
// Per LOD: bind-pose positions in game units (int16), normals int8, uv uint16, 4 joints uint8, 4 weights uint8, indices uint16,
// zlib + base64 like the buildings. Also the rig (parents and rest joint heads, game units) and the LOD0 albedo as a webp data URI.
// The clips are not stored: src/unionAnim.js builds them from code at load time. Run: npm run pack:union
import fs from 'fs'; import zlib from 'zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const H = 1.4; // model height in game units (the instance scale 1.35 makes him the same size as every other figure)
const chunks = []; let off = 0;
const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } const o = off; chunks.push(b); off += b.length; return o; };
const world = (n) => { const m = new THREE.Matrix4().fromArray(n.getMatrix()); let p = n.getParentNode(); while (p) { m.premultiply(new THREE.Matrix4().fromArray(p.getMatrix())); p = p.getParentNode(); } return m; };
let G = null, rig = null; const lods = []; let lod0 = null, albedo = null;
for (let li = 0; li < 2; li++) {
  const doc = await io.read(`art/union/Union_Infantry_LOD${li}.glb`); await doc.transform(dequantize());
  const root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), ibm = skin.getInverseBindMatrices().getArray();
  const SK = joints.map((j, i) => world(j).multiply(new THREE.Matrix4().fromArray(ibm.slice(i * 16, i * 16 + 16))));
  const prim = root.listMeshes()[0].listPrimitives()[0];
  const Pa = prim.getAttribute('POSITION'), Na = prim.getAttribute('NORMAL'), Ua = prim.getAttribute('TEXCOORD_0'), Ja = prim.getAttribute('JOINTS_0'), Wa = prim.getAttribute('WEIGHTS_0');
  const n = Pa.getCount(), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  const v = [], nn = [], jj = [], ww = [], a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), tn = new THREE.Vector3(), m3 = new THREE.Matrix3();
  const J = new Uint8Array(n * 4), Wt = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    Pa.getElement(i, v); Na.getElement(i, nn); Ja.getElement(i, jj); Wa.getElement(i, ww);
    a.set(0, 0, 0); b.set(0, 0, 0);
    // keep the 4 influences, sorted by weight, renormalised and rounded to bytes that sum to 255
    const inf = [0, 1, 2, 3].map(k => [jj[k], ww[k]]).sort((x, y) => y[1] - x[1]); const s = inf.reduce((q, e) => q + e[1], 0) || 1;
    let left = 255;
    inf.forEach((e, k) => { const w = e[1] / s; const q = k === 3 ? left : Math.min(left, Math.round(w * 255)); left -= q; J[i * 4 + k] = q ? e[0] : 0; Wt[i * 4 + k] = q;
      if (w > 0) { t.set(v[0], v[1], v[2]).applyMatrix4(SK[e[0]]); a.addScaledVector(t, w); m3.getNormalMatrix(SK[e[0]]); tn.set(nn[0], nn[1], nn[2]).applyMatrix3(m3); b.addScaledVector(tn, w); } });
    pos.set([a.x, a.y, a.z], i * 3); b.normalize(); nrm.set([b.x, b.y, b.z], i * 3);
  }
  if (!G) { // game frame from LOD0: feet on y=0, hips over the origin, scaled to H; he faces +Z already
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, pos[i * 3 + 1]); y1 = Math.max(y1, pos[i * 3 + 1]); }
    const hip = new THREE.Vector3().setFromMatrixPosition(world(joints[0])), s = H / (y1 - y0);
    G = { s, ox: -hip.x, oy: -y0, oz: -hip.z };
    rig = { names: joints.map(j => j.getName()), parent: joints.map(j => joints.indexOf(j.getParentNode())),
      rest: joints.map(j => { const p = new THREE.Vector3().setFromMatrixPosition(world(j)); return [(p.x + G.ox) * s, (p.y + G.oy) * s, (p.z + G.oz) * s].map(x => +x.toFixed(5)); }) };
  }
  for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] + G.ox) * G.s; pos[i * 3 + 1] = (pos[i * 3 + 1] + G.oy) * G.s; pos[i * 3 + 2] = (pos[i * 3 + 2] + G.oz) * G.s; }
  const P = new Int16Array(n * 3), N = new Int8Array(n * 3), U = new Uint16Array(n * 2), uv = [];
  for (let i = 0; i < n * 3; i++) { P[i] = Math.round(pos[i] * 10000); N[i] = Math.round(nrm[i] * 127); }
  for (let i = 0; i < n; i++) { Ua.getElement(i, uv); U[i * 2] = Math.round(Math.min(1, Math.max(0, uv[0])) * 65535); U[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, uv[1])) * 65535); }
  const I = new Uint16Array(prim.getIndices().getArray());
  lods.push({ n, t: I.length / 3, p: push(P), nr: push(N), u: push(U), j: push(J), w: push(Wt), i: push(I), ni: I.length });
  if (li === 0) lod0 = { n, pos, U, J, Wt, I };
  if (li === 0) { // albedo: the base colour texture, as a 1024 webp (shared by all three LODs; mipmaps handle distance)
    const tex = prim.getMaterial().getBaseColorTexture();
    const img = await sharp(Buffer.from(tex.getImage())).resize(1024, 1024).webp({ quality: 82 }).toBuffer();
    lods.tex = 'data:image/webp;base64,' + img.toString('base64');
    albedo = await sharp(Buffer.from(tex.getImage())).resize(256, 256).blur(1.2).removeAlpha().raw().toBuffer();
  }
}
// LOD2 (far away, under ~40 px tall): his LOD0 welded by position (the texture's many UV seams stop a normal simplify
// near 1,900 triangles), simplified to ~650 triangles, with the albedo baked into vertex colours, so no texture lookups.
{
  const { n, pos, U, J: J0, Wt: W0, I: I0 } = lod0; const key = new Map(), remap = new Uint32Array(n), keep = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 2000)},${Math.round(pos[i * 3 + 1] * 2000)},${Math.round(pos[i * 3 + 2] * 2000)}`; let r = key.get(k); if (r === undefined) { r = keep.length; key.set(k, r); keep.push(i); } remap[i] = r; }
  const m = keep.length, wp = new Float32Array(m * 3), col = new Float32Array(m * 3), cnt = new Float32Array(m);
  const s2l = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  for (let i = 0; i < n; i++) { const r = remap[i]; const u = U[i * 2] / 65535, v = U[i * 2 + 1] / 65535; const x = Math.min(255, Math.floor(u * 256)), y = Math.min(255, Math.floor(v * 256)), o = (y * 256 + x) * 3;
    for (let c = 0; c < 3; c++) col[r * 3 + c] += s2l(albedo[o + c]); cnt[r]++; }
  keep.forEach((i, r) => { for (let c = 0; c < 3; c++) { wp[r * 3 + c] = pos[i * 3 + c]; col[r * 3 + c] /= cnt[r]; } });
  const idx = new Uint32Array(I0.length); for (let i = 0; i < I0.length; i++) idx[i] = remap[I0[i]];
  const [sidx] = MeshoptSimplifier.simplify(idx, wp, 3, 1950, 0.03, ['LockBorder'].filter(() => false));
  const used = new Map(), order = []; for (const v of sidx) if (!used.has(v)) { used.set(v, order.length); order.push(v); }
  const k = order.length, P = new Int16Array(k * 3), N = new Int8Array(k * 3), U2 = new Uint16Array(k * 2), J = new Uint8Array(k * 4), Wt = new Uint8Array(k * 4), Cl = new Uint8Array(k * 3);
  const I = new Uint16Array(sidx.length); for (let i = 0; i < sidx.length; i++) I[i] = used.get(sidx[i]);
  const nrm = new Float32Array(k * 3); // smooth normals of the simplified mesh
  for (let t = 0; t < I.length; t += 3) { const a = order[I[t]], b = order[I[t + 1]], c = order[I[t + 2]];
    const ax = wp[a * 3], ay = wp[a * 3 + 1], az = wp[a * 3 + 2], e1 = [wp[b * 3] - ax, wp[b * 3 + 1] - ay, wp[b * 3 + 2] - az], e2 = [wp[c * 3] - ax, wp[c * 3 + 1] - ay, wp[c * 3 + 2] - az];
    const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const q of [I[t], I[t + 1], I[t + 2]]) for (let cc = 0; cc < 3; cc++) nrm[q * 3 + cc] += fn[cc]; }
  order.forEach((r, q) => { const i = keep[r]; const L = Math.hypot(nrm[q * 3], nrm[q * 3 + 1], nrm[q * 3 + 2]) || 1;
    for (let c = 0; c < 3; c++) { P[q * 3 + c] = Math.round(wp[r * 3 + c] * 10000); N[q * 3 + c] = Math.round(nrm[q * 3 + c] / L * 127); Cl[q * 3 + c] = Math.round(Math.sqrt(Math.min(1, col[r * 3 + c])) * 255); }
    for (let c = 0; c < 4; c++) { J[q * 4 + c] = J0[i * 4 + c]; Wt[q * 4 + c] = W0[i * 4 + c]; } });
  lods.push({ n: k, t: I.length / 3, p: push(P), nr: push(N), u: push(U2), j: push(J), w: push(Wt), i: push(I), ni: I.length, c: push(Cl) });
}
const raw = Buffer.concat(chunks), z = zlib.deflateSync(raw, { level: 9 });
const meta = { H, G, rig, lods: lods.map(({ n, t, p, nr, u, j, w, i, ni, c }) => ({ n, t, p, nr, u, j, w, i, ni, c })) };
const out = `// Generated by tools/pack_union.mjs from art/union/Union_Infantry_LOD0-2.glb (Mr. Pena's Union infantryman, his rig). Do not edit by hand.
export const UNION_META = ${JSON.stringify(meta)};
export const UNION_DATA = '${z.toString('base64')}';
export const UNION_TEX = '${lods.tex}';
`;
fs.writeFileSync(process.argv[2] || 'src/union.js', out);
console.log('union.js', (out.length / 1024).toFixed(0) + ' KB', 'raw', raw.length, 'z', z.length, 'tex', lods.tex.length, meta.lods.map(l => `${l.t} tris/${l.n} v`).join(', '));
console.log(JSON.stringify(rig.rest));
