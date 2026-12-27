// 4.2: puts the Compact Infantry soldier (src/soldier.js, three LODs made 2026-12-19 from Mr. Pena's Soldier_TPose.glb) on
// the same 24-joint rig as his Union infantryman, so the Union's clips (src/unionAnim.js) drive him too.
// 1. Joints: fitted to the soldier's own mesh (he stands with arms down and forearms forward, the rifle at the trail).
// 2. Weights: his Union infantryman (art/union/Union_Infantry_LOD0.glb, artist-weighted) is bent into the soldier's pose
//    and scaled bone by bone onto his joints; every soldier vertex takes the weights of the closest point on that surface,
//    limited to the matching body part (arm, leg, or body) so an arm hanging by the coat never picks up hip weights.
//    LOD1 and LOD2 then copy from the rigged LOD0 the same way. Vertices that share a position share their weights.
// Writes src/soldierSkin.js: the rig and, per LOD, 4 joints + 4 weights per vertex (same vertex order as soldier.js).
// Run: node tools/rig_soldier.mjs [src/soldierSkin.js]
import fs from 'fs'; import zlib from 'zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { SOLDIER } from '../src/soldier.js';
import { UNION_META } from '../src/union.js';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const b64 = (s, T) => { const u = Buffer.from(s, 'base64'); return new T(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)); };
const RIG = UNION_META.rig, NJ = RIG.names.length, PARENT = RIG.parent;
const JI = Object.fromEntries(RIG.names.map((n, i) => [n, i]));

// ---------- 1. the soldier's joints (game units, he is 1.4 tall, faces +Z, +X is his left) ----------
// Measured from his LOD0: shoulders at the top of the sleeve, elbows where the sleeve turns forward (y 0.875), wrists at
// the top of the skin-coloured hands (the dark cuffs), hips/knees/ankles from leg cross-sections. Spine and head follow
// the Union rig (same height, same build), moved onto his centre line.
const sym = (x, y, z) => [[x, y, z], [-x, y, z]];
const J = {};
J.Hips = [0, 0.735, 0.0];
J.Spine02 = [0, 0.835, -0.006]; J.Spine01 = [0, 0.935, -0.011]; J.Spine = [0, 1.035, -0.017];
J.neck = [0, 1.122, -0.022]; J.Head = [0, 1.18, -0.022]; J.head_end = [0, 1.39, 0.0]; J.headfront = [0, 1.18, 0.105];
[J.LeftShoulder, J.RightShoulder] = sym(0.035, 1.09, -0.02);
[J.LeftArm, J.RightArm] = sym(0.158, 1.088, -0.032);
J.LeftForeArm = [0.158, 0.878, -0.002]; J.RightForeArm = [-0.156, 0.876, 0.0];
J.LeftHand = [0.212, 0.806, 0.128]; J.RightHand = [-0.203, 0.80, 0.145];
[J.LeftUpLeg, J.RightUpLeg] = sym(0.068, 0.668, -0.004);
J.LeftLeg = [0.074, 0.39, 0.004]; J.RightLeg = [-0.08, 0.39, 0.004];
J.LeftFoot = [0.078, 0.098, -0.022]; J.RightFoot = [-0.07, 0.098, -0.022];
J.LeftToeBase = [0.088, 0.03, 0.078]; J.RightToeBase = [-0.08, 0.03, 0.078];
const REST = RIG.names.map(n => J[n]);
if (REST.some(r => !r)) throw new Error('joint missing');

// ---------- the soldier's LODs ----------
const sol = SOLDIER.lods.map((L) => {
  const P16 = b64(L.p, Int16Array), A16 = b64(L.l, Int16Array), I = b64(L.i, Uint16Array);
  const n = P16.length / 3, pos = new Float32Array(n * 3), limb = new Float32Array(n);
  for (let i = 0; i < n * 3; i++) pos[i] = P16[i] / 10000; for (let i = 0; i < n; i++) limb[i] = A16[i] / 100;
  return { n, pos, limb, I };
});

// body part of a vertex from the old limb-swing codes: 5 legs, 6 arms, with a weight in the fraction (see assets.js)
const ARM_L = new Set([9, 10, 11]), ARM_R = new Set([13, 14, 15]), LEG_L = new Set([16, 17, 18, 19]), LEG_R = new Set([20, 21, 22, 23]);
const groupOfJoint = (j) => ARM_L.has(j) ? 1 : ARM_R.has(j) ? 2 : LEG_L.has(j) ? 3 : LEG_R.has(j) ? 4 : 0;
// allowed groups (bit mask) for a soldier vertex
function allowed(limb, x) {
  const a = Math.abs(limb), code = Math.floor(a), w = a >= 4.5 ? 1 - (a % 1) / 0.45 : 1, L = x > 0;
  if (code === 6) return w > 0.5 ? 1 << (L ? 1 : 2) : (1 << 0) | (1 << (L ? 1 : 2));
  if (code === 5) return w > 0.5 ? 1 << (L ? 3 : 4) : (1 << 0) | (1 << (L ? 3 : 4));
  return 1 << 0;
}

// ---------- closest point on a triangle (Ericson) ----------
const _ab = V(), _ac = V(), _ap = V(), _bp = V(), _cp = V();
function closest(p, a, b, c, out) { // returns barycentric [u,v,w] in out, distance squared
  _ab.subVectors(b, a); _ac.subVectors(c, a); _ap.subVectors(p, a);
  const d1 = _ab.dot(_ap), d2 = _ac.dot(_ap); if (d1 <= 0 && d2 <= 0) { out[0] = 1; out[1] = 0; out[2] = 0; return p.distanceToSquared(a); }
  _bp.subVectors(p, b); const d3 = _ab.dot(_bp), d4 = _ac.dot(_bp); if (d3 >= 0 && d4 <= d3) { out[0] = 0; out[1] = 1; out[2] = 0; return p.distanceToSquared(b); }
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); out[0] = 1 - v; out[1] = v; out[2] = 0; return p.distanceToSquared(V().copy(a).addScaledVector(_ab, v)); }
  _cp.subVectors(p, c); const d5 = _ab.dot(_cp), d6 = _ac.dot(_cp); if (d6 >= 0 && d5 <= d6) { out[0] = 0; out[1] = 0; out[2] = 1; return p.distanceToSquared(c); }
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); out[0] = 1 - w; out[1] = 0; out[2] = w; return p.distanceToSquared(V().copy(a).addScaledVector(_ac, w)); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); out[0] = 0; out[1] = 1 - w; out[2] = w; return p.distanceToSquared(V().copy(b).lerp(c, w)); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; out[0] = 1 - v - w; out[1] = v; out[2] = w;
  return p.distanceToSquared(V().copy(a).addScaledVector(_ab, v).addScaledVector(_ac, w));
}

// transfer: target positions + allowed masks <- source positions, per-vertex dense weights (NJ floats), triangles, tri groups
function transfer(tgt, src) {
  const W = new Float32Array(tgt.n * NJ), bc = [0, 0, 0], p = V(), a = V(), b = V(), c = V();
  const nt = src.I.length / 3, tb = []; // triangle bounding spheres for a quick reject
  for (let t = 0; t < nt; t++) { const i0 = src.I[t * 3], i1 = src.I[t * 3 + 1], i2 = src.I[t * 3 + 2];
    a.fromArray(src.pos, i0 * 3); b.fromArray(src.pos, i1 * 3); c.fromArray(src.pos, i2 * 3); const m = V().add(a).add(b).add(c).multiplyScalar(1 / 3);
    tb.push({ m, r: Math.sqrt(Math.max(m.distanceToSquared(a), m.distanceToSquared(b), m.distanceToSquared(c))), g: src.tg[t] }); }
  let far = 0;
  for (let i = 0; i < tgt.n; i++) {
    p.fromArray(tgt.pos, i * 3); const mask = tgt.mask[i]; let best = 1e9, bt = -1, bb = [0, 0, 0];
    for (let t = 0; t < nt; t++) { const T = tb[t]; if (!(mask & (1 << T.g))) continue; const dm = Math.sqrt(p.distanceToSquared(T.m)) - T.r; if (dm > 0 && dm * dm > best) continue;
      const i0 = src.I[t * 3], i1 = src.I[t * 3 + 1], i2 = src.I[t * 3 + 2]; a.fromArray(src.pos, i0 * 3); b.fromArray(src.pos, i1 * 3); c.fromArray(src.pos, i2 * 3);
      const d = closest(p, a, b, c, bc); if (d < best) { best = d; bt = t; bb = bc.slice(); } }
    if (bt < 0) throw new Error('no triangle for vertex ' + i);
    far = Math.max(far, Math.sqrt(best));
    for (let k = 0; k < 3; k++) { const s = src.I[bt * 3 + k]; for (let j = 0; j < NJ; j++) W[i * NJ + j] += bb[k] * src.W[s * NJ + j]; }
  }
  return { W, far };
}
// vertices at the same position share weights; then a light smoothing over the welded mesh
function weldSmooth(m, W, iters = 1, lam = 0.35) {
  const key = new Map(), rep = new Int32Array(m.n);
  for (let i = 0; i < m.n; i++) { const k = `${Math.round(m.pos[i * 3] * 5000)},${Math.round(m.pos[i * 3 + 1] * 5000)},${Math.round(m.pos[i * 3 + 2] * 5000)}`; let r = key.get(k); if (r === undefined) { r = key.size; key.set(k, r); } rep[i] = r; }
  const nr = key.size, Wr = new Float32Array(nr * NJ), cnt = new Float32Array(nr), maskR = new Int32Array(nr).fill(-1);
  for (let i = 0; i < m.n; i++) { const r = rep[i]; cnt[r]++; maskR[r] &= m.mask[i]; for (let j = 0; j < NJ; j++) Wr[r * NJ + j] += W[i * NJ + j]; }
  for (let r = 0; r < nr; r++) for (let j = 0; j < NJ; j++) Wr[r * NJ + j] /= cnt[r];
  const nb = Array.from({ length: nr }, () => new Set());
  for (let t = 0; t < m.I.length; t += 3) { const q = [rep[m.I[t]], rep[m.I[t + 1]], rep[m.I[t + 2]]]; for (const x of q) for (const y of q) if (x !== y) nb[x].add(y); }
  for (let it = 0; it < iters; it++) {
    const nw = Wr.slice();
    for (let r = 0; r < nr; r++) { if (!nb[r].size) continue; const acc = new Float32Array(NJ); for (const s of nb[r]) for (let j = 0; j < NJ; j++) acc[j] += Wr[s * NJ + j];
      for (let j = 0; j < NJ; j++) nw[r * NJ + j] = Wr[r * NJ + j] * (1 - lam) + acc[j] / nb[r].size * lam; }
    Wr.set(nw);
  }
  // a pure arm/leg vertex keeps no weight from the other side's limbs
  for (let r = 0; r < nr; r++) for (let j = 0; j < NJ; j++) { const g = groupOfJoint(j); if (g && !(maskR[r] & (1 << g)) && maskR[r] !== -1 && !(maskR[r] & 1)) Wr[r * NJ + j] = 0; }
  const out = new Float32Array(m.n * NJ); for (let i = 0; i < m.n; i++) for (let j = 0; j < NJ; j++) out[i * NJ + j] = Wr[rep[i] * NJ + j];
  return out;
}
// dense -> 4 influences, bytes summing to 255
function quantize(n, W) {
  const Jb = new Uint8Array(n * 4), Wb = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const inf = []; for (let j = 0; j < NJ; j++) if (W[i * NJ + j] > 1e-4) inf.push([j, W[i * NJ + j]]);
    inf.sort((x, y) => y[1] - x[1]); const top = inf.slice(0, 4).filter(e => e[1] > 0.02 || e === inf[0]); const s = top.reduce((q, e) => q + e[1], 0) || 1;
    let left = 255; top.forEach((e, k) => { const q = k === top.length - 1 ? left : Math.min(left, Math.round(e[1] / s * 255)); left -= q; Jb[i * 4 + k] = q ? e[0] : 0; Wb[i * 4 + k] = q; });
  }
  return { Jb, Wb };
}

// ---------- 2. the Union infantryman, bent onto the soldier's skeleton ----------
const world = (n) => { const m = new THREE.Matrix4().fromArray(n.getMatrix()); let p = n.getParentNode(); while (p) { m.premultiply(new THREE.Matrix4().fromArray(p.getMatrix())); p = p.getParentNode(); } return m; };
const doc = await io.read('art/union/Union_Infantry_LOD0.glb'); await doc.transform(dequantize());
const root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), ibm = skin.getInverseBindMatrices().getArray();
const SK = joints.map((j, i) => world(j).multiply(new THREE.Matrix4().fromArray(ibm.slice(i * 16, i * 16 + 16))));
const jmap = joints.map(j => JI[j.getName()]);
const prim = root.listMeshes()[0].listPrimitives()[0];
const Pa = prim.getAttribute('POSITION'), Ja = prim.getAttribute('JOINTS_0'), Wa = prim.getAttribute('WEIGHTS_0');
const G = UNION_META.G, UR = RIG.rest.map(r => V(...r));
const un = Pa.getCount(), uW = new Float32Array(un * NJ), uPos = new Float32Array(un * 3);
{ const v = [], jj = [], ww = [], t = V(), a = V();
  for (let i = 0; i < un; i++) { Pa.getElement(i, v); Ja.getElement(i, jj); Wa.getElement(i, ww); a.set(0, 0, 0); let sw = 0;
    for (let k = 0; k < 4; k++) if (ww[k] > 0) { t.set(v[0], v[1], v[2]).applyMatrix4(SK[jj[k]]); a.addScaledVector(t, ww[k]); sw += ww[k]; uW[i * NJ + jmap[jj[k]]] += ww[k]; }
    a.multiplyScalar(1 / (sw || 1)); for (let j = 0; j < NJ; j++) uW[i * NJ + j] /= sw || 1;
    uPos[i * 3] = (a.x + G.ox) * G.s; uPos[i * 3 + 1] = (a.y + G.oy) * G.s; uPos[i * 3 + 2] = (a.z + G.oz) * G.s; } }
// per joint: union rest segment -> soldier rest segment (rotation that aligns the bone, stretch along it, move the head)
const SR = REST.map(r => V(...r));
const CHILD = { Hips: 'Spine02', Spine02: 'Spine01', Spine01: 'Spine', Spine: 'neck', neck: 'Head', LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand',
  RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };
const LEAF = { Head: 'neck', head_end: 'neck', headfront: 'neck', LeftHand: 'LeftForeArm', RightHand: 'RightForeArm', LeftToeBase: 'LeftFoot', RightToeBase: 'RightFoot' };
const XF = new Array(NJ);
for (let j = 0; j < NJ; j++) {
  const name = RIG.names[j]; let q = new THREE.Quaternion(), s = 1, du = V(0, 1, 0);
  if (CHILD[name]) { const c = JI[CHILD[name]]; du = UR[c].clone().sub(UR[j]); const ds = SR[c].clone().sub(SR[j]); s = THREE.MathUtils.clamp(ds.length() / du.length(), 0.7, 1.5); q.setFromUnitVectors(du.normalize(), ds.normalize()); }
  XF[j] = { q, s, du, name };
}
for (let j = 0; j < NJ; j++) { const n = RIG.names[j]; if (LEAF[n]) { const p = XF[JI[LEAF[n]]]; XF[j].q = p.q.clone(); XF[j].s = 1; } }
const M = XF.map((x, j) => { // T(soldier head) * R * stretch(du, s) * T(-union head)
  const d = x.du.clone().normalize(), S = new THREE.Matrix4().set(
    1 + (x.s - 1) * d.x * d.x, (x.s - 1) * d.x * d.y, (x.s - 1) * d.x * d.z, 0,
    (x.s - 1) * d.y * d.x, 1 + (x.s - 1) * d.y * d.y, (x.s - 1) * d.y * d.z, 0,
    (x.s - 1) * d.z * d.x, (x.s - 1) * d.z * d.y, 1 + (x.s - 1) * d.z * d.z, 0, 0, 0, 0, 1);
  return new THREE.Matrix4().makeTranslation(SR[j].x, SR[j].y, SR[j].z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(x.q)).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-UR[j].x, -UR[j].y, -UR[j].z));
});
const bent = new Float32Array(un * 3); { const t = V(), a = V(); for (let i = 0; i < un; i++) { a.set(0, 0, 0); for (let j = 0; j < NJ; j++) { const w = uW[i * NJ + j]; if (w > 0) { t.fromArray(uPos, i * 3).applyMatrix4(M[j]); a.addScaledVector(t, w); } } a.toArray(bent, i * 3); } }
const uI = prim.getIndices().getArray();
const domG = (W, i) => { let bj = 0, bw = -1; for (let j = 0; j < NJ; j++) if (W[i * NJ + j] > bw) { bw = W[i * NJ + j]; bj = j; } return groupOfJoint(bj); };
const triGroups = (I, W) => { const tg = new Uint8Array(I.length / 3); for (let t = 0; t < tg.length; t++) { const g = [domG(W, I[t * 3]), domG(W, I[t * 3 + 1]), domG(W, I[t * 3 + 2])]; tg[t] = g[0] === g[1] || g[0] === g[2] ? g[0] : g[1] === g[2] ? g[1] : 0; } return tg; };
const unionSrc = { pos: bent, I: uI, W: uW, tg: triGroups(uI, uW) };
fs.mkdirSync('shots', { recursive: true });
{ // the bent Union man as an OBJ, to look at next to the soldier
  let o = ''; for (let i = 0; i < un; i++) o += `v ${bent[i * 3]} ${bent[i * 3 + 1]} ${bent[i * 3 + 2]}\n`; for (let t = 0; t < uI.length; t += 3) o += `f ${uI[t] + 1} ${uI[t + 1] + 1} ${uI[t + 2] + 1}\n`; fs.writeFileSync('shots/union_bent.obj', o); }

// ---------- 3. transfer to LOD0, then LOD0 -> LOD1, LOD2 ----------
const out = []; let lod0W = null;
sol.forEach((m, li) => {
  m.mask = new Int32Array(m.n); for (let i = 0; i < m.n; i++) m.mask[i] = allowed(m.limb[i], m.pos[i * 3]);
  const src = li === 0 ? unionSrc : { pos: sol[0].pos, I: sol[0].I, W: lod0W, tg: triGroups(sol[0].I, lod0W) };
  const { W, far } = transfer(m, src);
  const Ws = weldSmooth(m, W, li === 0 ? 2 : 1, li === 0 ? 0.35 : 0.2);
  if (li === 0) lod0W = Ws;
  const q = quantize(m.n, Ws); out.push(q);
  const used = new Set(); for (let i = 0; i < m.n * 4; i++) if (q.Wb[i]) used.add(q.Jb[i]);
  console.log(`LOD${li}: ${m.n} vertices, farthest from the source surface ${far.toFixed(3)}, joints used ${used.size}`);
});

// ---------- write ----------
const chunks = []; let off = 0;
const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const o = off; chunks.push(b); off += b.length; return o; };
const lods = out.map((q, i) => ({ n: sol[i].n, j: push(q.Jb), w: push(q.Wb) }));
const z = zlib.deflateSync(Buffer.concat(chunks), { level: 9 });
const meta = { H: 1.4, rig: { names: RIG.names, parent: PARENT, rest: REST }, lods };
fs.writeFileSync(process.argv[2] || 'src/soldierSkin.js', `// Generated by tools/rig_soldier.mjs: the Compact Infantry soldier (src/soldier.js) on the Union infantryman's 24-joint rig,
// joints fitted to his mesh, weights carried over from the Union man. Same vertex order as soldier.js. Do not edit by hand.
export const SOLDIER_SKIN = ${JSON.stringify(meta)};
export const SOLDIER_SKIN_DATA = '${z.toString('base64')}';
`);
console.log('soldierSkin.js', (z.length / 1024).toFixed(1) + ' KB zlib');
