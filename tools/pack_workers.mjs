// Packs Mr. Pena's worker figures (art/workers/<Name>_LOD0-1.glb, made by tools/worker_lods.mjs from his models) into src/workers.js.
// Same layout as tools/pack_union.mjs, one block per figure: per LOD bind-pose positions (int16, game units), normals int8,
// uv uint16, 4 joints + 4 weights uint8, indices uint16, a team-colour mask byte (his headgear: headwrap, cap), and a far LOD2
// with the albedo baked into vertex colours. The *_End bones of his rig are dropped, so the joint order is the Union rig's 24.
// The clips are not stored: src/workerAnim.js builds them from code at load time. Run: npm run pack:workers
// To add a figure: put <Name>_source.glb in art/workers, run node tools/worker_lods.mjs <Name>, add a line to FIGURES, repack.
import fs from 'fs'; import zlib from 'zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
// key, file name, height in game units (instance scale 1.35, like every figure), headgear mask: source height (m) above which
// non-skin-coloured head vertices take the team colour (hatY: fraction of the figure's height; r/g ratio below hatRG, his skin
// tones sit above it). The Black man is bareheaded (hatRG 0): his jacket and shirt carry the team tint like everyone's clothing.
const FIGURES = [
  { key: 'woman', name: 'Worker_Woman', label: 'Black woman, headwrap', H: 1.34, hatY: 0.9, hatRG: 1.42 },
  { key: 'irish', name: 'Worker_Irishman', label: 'Irishman, brown cap', H: 1.4, hatY: 0.9, hatRG: 1.42 },
  { key: 'man', name: 'Worker_Man', label: 'Black man, brown jacket', H: 1.4, hatY: 0.9, hatRG: 0, tint: 0.68 },
];
const RIG24 = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const chunks = []; let off = 0;
const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } const o = off; chunks.push(b); off += b.length; return o; };
const world = (n) => { const m = new THREE.Matrix4().fromArray(n.getMatrix()); let p = n.getParentNode(); while (p) { m.premultiply(new THREE.Matrix4().fromArray(p.getMatrix())); p = p.getParentNode(); } return m; };
const figs = [], texs = {};
for (const F of FIGURES) {
  if (!fs.existsSync(`art/workers/${F.name}_LOD0.glb`)) { console.log('skip', F.name, '(no LODs yet)'); continue; }
  let G = null, rig = null; const lods = []; let lod0 = null, albedo = null;
  for (let li = 0; li < 2; li++) {
    const doc = await io.read(`art/workers/${F.name}_LOD${li}.glb`); await doc.transform(dequantize());
    const root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), ibm = skin.getInverseBindMatrices().getArray();
    const SK = joints.map((j, i) => world(j).multiply(new THREE.Matrix4().fromArray(ibm.slice(i * 16, i * 16 + 16))));
    // his joint -> our 24 (an *_End bone hands its weight to its parent)
    const map = joints.map(j => { let n = j; while (n && !RIG24.includes(n.getName())) n = n.getParentNode(); return n ? RIG24.indexOf(n.getName()) : 0; });
    const byName = Object.fromEntries(joints.map(j => [j.getName(), j]));
    const prim = root.listMeshes()[0].listPrimitives()[0];
    const tex = prim.getMaterial().getBaseColorTexture();
    if (li === 0) albedo = await sharp(Buffer.from(tex.getImage())).resize(256, 256).removeAlpha().raw().toBuffer();
    const Pa = prim.getAttribute('POSITION'), Na = prim.getAttribute('NORMAL'), Ua = prim.getAttribute('TEXCOORD_0'), Ja = prim.getAttribute('JOINTS_0'), Wa = prim.getAttribute('WEIGHTS_0');
    const n = Pa.getCount(), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    const v = [], nn = [], jj = [], ww = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), tn = new THREE.Vector3(), m3 = new THREE.Matrix3();
    const J = new Uint8Array(n * 4), Wt = new Uint8Array(n * 4), TM = new Uint8Array(n);
    let ya = 1e9, yb = -1e9; // the figure's height in his units, for the headgear line
    for (let i = 0; i < n; i++) { Pa.getElement(i, v); Ja.getElement(i, jj); Wa.getElement(i, ww); let y = 0, sw = 0;
      for (let k = 0; k < 4; k++) if (ww[k] > 0) { t.set(v[0], v[1], v[2]).applyMatrix4(SK[jj[k]]); y += t.y * ww[k]; sw += ww[k]; } y /= sw || 1; ya = Math.min(ya, y); yb = Math.max(yb, y); }
    const hatLine = ya + (yb - ya) * F.hatY;
    for (let i = 0; i < n; i++) {
      Pa.getElement(i, v); Na.getElement(i, nn); Ja.getElement(i, jj); Wa.getElement(i, ww); Ua.getElement(i, uv);
      a.set(0, 0, 0); b.set(0, 0, 0);
      // merge influences that map to the same joint, keep the 4 biggest, renormalise, bytes summing to 255
      const acc = new Map(); for (let k = 0; k < 4; k++) if (ww[k] > 0) { const q = map[jj[k]]; acc.set(q, (acc.get(q) || 0) + ww[k]); }
      for (let k = 0; k < 4; k++) if (ww[k] > 0) { t.set(v[0], v[1], v[2]).applyMatrix4(SK[jj[k]]); a.addScaledVector(t, ww[k]); m3.getNormalMatrix(SK[jj[k]]); tn.set(nn[0], nn[1], nn[2]).applyMatrix3(m3); b.addScaledVector(tn, ww[k]); }
      const sw = ww[0] + ww[1] + ww[2] + ww[3] || 1; a.multiplyScalar(1 / sw);
      const inf = [...acc.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4); const s = inf.reduce((q, e) => q + e[1], 0) || 1;
      let left = 255;
      inf.forEach((e, k) => { const q = k === inf.length - 1 ? left : Math.min(left, Math.round(e[1] / s * 255)); left -= q; J[i * 4 + k] = q ? e[0] : 0; Wt[i * 4 + k] = q; });
      pos.set([a.x, a.y, a.z], i * 3); b.normalize(); nrm.set([b.x, b.y, b.z], i * 3);
      // team-colour mask: his headgear (head-weighted, high up, not skin-coloured)
      if (inf[0] && (inf[0][0] === 5 || inf[0][0] === 6 || inf[0][0] === 7) && a.y > hatLine) {
        const x = Math.min(255, Math.floor(Math.min(1, Math.max(0, uv[0])) * 256)), y = Math.min(255, Math.floor(Math.min(1, Math.max(0, uv[1])) * 256)), o = (y * 256 + x) * 3;
        if (albedo[o] / Math.max(1, albedo[o + 1]) < F.hatRG) TM[i] = 1;
      } else if (inf[0] && [1, 2, 3, 8, 12].includes(inf[0][0])) { // upper clothing (not skin): a lighter team tint, so a worker reads at a distance
        const x = Math.min(255, Math.floor(Math.min(1, Math.max(0, uv[0])) * 256)), y = Math.min(255, Math.floor(Math.min(1, Math.max(0, uv[1])) * 256)), o = (y * 256 + x) * 3;
        if (albedo[o] / Math.max(1, albedo[o + 1]) < F.hatRG) TM[i] = 2;
      }
    }
    if (!G) { // game frame from LOD0: feet on y=0, hips over the origin, scaled to H; faces +Z, +X is the figure's left
      let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, pos[i * 3 + 1]); y1 = Math.max(y1, pos[i * 3 + 1]); }
      const hip = new THREE.Vector3().setFromMatrixPosition(world(byName.Hips)), s = F.H / (y1 - y0);
      G = { s, ox: -hip.x, oy: -y0, oz: -hip.z };
      rig = { names: RIG24, parent: RIG24.map(nm => RIG24.indexOf(byName[nm].getParentNode()?.getName())),
        rest: RIG24.map(nm => { const p = new THREE.Vector3().setFromMatrixPosition(world(byName[nm])); return [(p.x + G.ox) * s, (p.y + G.oy) * s, (p.z + G.oz) * s].map(x => +x.toFixed(5)); }) };
    }
    for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] + G.ox) * G.s; pos[i * 3 + 1] = (pos[i * 3 + 1] + G.oy) * G.s; pos[i * 3 + 2] = (pos[i * 3 + 2] + G.oz) * G.s; }
    const P = new Int16Array(n * 3), N = new Int8Array(n * 3), U = new Uint16Array(n * 2);
    for (let i = 0; i < n * 3; i++) { P[i] = Math.round(pos[i] * 10000); N[i] = Math.round(nrm[i] * 127); }
    for (let i = 0; i < n; i++) { Ua.getElement(i, uv); U[i * 2] = Math.round(Math.min(1, Math.max(0, uv[0])) * 65535); U[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, uv[1])) * 65535); }
    const I = new Uint16Array(prim.getIndices().getArray());
    lods.push({ n, t: I.length / 3, p: push(P), nr: push(N), u: push(U), j: push(J), w: push(Wt), i: push(I), ni: I.length, m: push(TM) });
    if (li === 0) {
      lod0 = { n, pos, U, J, Wt, I, TM };
      const img = await sharp(Buffer.from(tex.getImage())).resize(1024, 1024).webp({ quality: 80 }).toBuffer();
      texs[F.key] = 'data:image/webp;base64,' + img.toString('base64');
    }
  }
  // LOD2: LOD0 welded by position, simplified to ~600 triangles, albedo baked into vertex colours (no texture lookups far away)
  {
    const { n, pos, U, J: J0, Wt: W0, I: I0, TM: M0 } = lod0; const key = new Map(), remap = new Uint32Array(n), keep = [];
    for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 2000)},${Math.round(pos[i * 3 + 1] * 2000)},${Math.round(pos[i * 3 + 2] * 2000)}`; let r = key.get(k); if (r === undefined) { r = keep.length; key.set(k, r); keep.push(i); } remap[i] = r; }
    const m = keep.length, wp = new Float32Array(m * 3), col = new Float32Array(m * 3), cnt = new Float32Array(m), tm = new Uint8Array(m);
    const s2l = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    for (let i = 0; i < n; i++) { const r = remap[i]; const u = U[i * 2] / 65535, v = U[i * 2 + 1] / 65535; const x = Math.min(255, Math.floor(u * 256)), y = Math.min(255, Math.floor(v * 256)), o = (y * 256 + x) * 3;
      for (let c = 0; c < 3; c++) col[r * 3 + c] += s2l(albedo[o + c]); cnt[r]++; if (M0[i]) tm[r] = Math.max(tm[r], M0[i]); }
    keep.forEach((i, r) => { for (let c = 0; c < 3; c++) { wp[r * 3 + c] = pos[i * 3 + c]; col[r * 3 + c] /= cnt[r]; } });
    const idx = new Uint32Array(I0.length); for (let i = 0; i < I0.length; i++) idx[i] = remap[I0[i]];
    const [sidx] = MeshoptSimplifier.simplify(idx, wp, 3, 1800, 0.03, []);
    const used = new Map(), order = []; for (const v of sidx) if (!used.has(v)) { used.set(v, order.length); order.push(v); }
    const k = order.length, P = new Int16Array(k * 3), N = new Int8Array(k * 3), U2 = new Uint16Array(k * 2), J = new Uint8Array(k * 4), Wt = new Uint8Array(k * 4), Cl = new Uint8Array(k * 3), TM = new Uint8Array(k);
    const I = new Uint16Array(sidx.length); for (let i = 0; i < sidx.length; i++) I[i] = used.get(sidx[i]);
    const nrm = new Float32Array(k * 3);
    for (let t = 0; t < I.length; t += 3) { const a = order[I[t]], b = order[I[t + 1]], c = order[I[t + 2]];
      const ax = wp[a * 3], ay = wp[a * 3 + 1], az = wp[a * 3 + 2], e1 = [wp[b * 3] - ax, wp[b * 3 + 1] - ay, wp[b * 3 + 2] - az], e2 = [wp[c * 3] - ax, wp[c * 3 + 1] - ay, wp[c * 3 + 2] - az];
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const q of [I[t], I[t + 1], I[t + 2]]) for (let cc = 0; cc < 3; cc++) nrm[q * 3 + cc] += fn[cc]; }
    order.forEach((r, q) => { const i = keep[r]; const L = Math.hypot(nrm[q * 3], nrm[q * 3 + 1], nrm[q * 3 + 2]) || 1; TM[q] = tm[r];
      for (let c = 0; c < 3; c++) { P[q * 3 + c] = Math.round(wp[r * 3 + c] * 10000); N[q * 3 + c] = Math.round(nrm[q * 3 + c] / L * 127); Cl[q * 3 + c] = Math.round(Math.sqrt(Math.min(1, col[r * 3 + c])) * 255); }
      for (let c = 0; c < 4; c++) { J[q * 4 + c] = J0[i * 4 + c]; Wt[q * 4 + c] = W0[i * 4 + c]; } });
    lods.push({ n: k, t: I.length / 3, p: push(P), nr: push(N), u: push(U2), j: push(J), w: push(Wt), i: push(I), ni: I.length, c: push(Cl), m: push(TM) });
  }
  figs.push({ key: F.key, label: F.label, H: F.H, tint: F.tint || 0.42, G, rig, lods });
  console.log(F.name, lods.map(l => `${l.t} tris/${l.n} v`).join(', '), 'mask', lods.map(l => { let c = 0; const a = new Uint8Array(Buffer.concat(chunks).buffer, 0); return ''; }).join(''));
}
const raw = Buffer.concat(chunks), z = zlib.deflateSync(raw, { level: 9 });
const out = `// Generated by tools/pack_workers.mjs from art/workers/*_LOD0-1.glb (Mr. Pena's worker figures, his rig). Do not edit by hand.
export const WORKER_META = ${JSON.stringify({ figs })};
export const WORKER_DATA = '${z.toString('base64')}';
export const WORKER_TEX = ${JSON.stringify(texs)};
`;
fs.writeFileSync(process.argv[2] || 'src/workers.js', out);
console.log('workers.js', (out.length / 1024).toFixed(0) + ' KB', 'raw', raw.length, 'z', z.length, 'figures', figs.map(f => f.key).join(', '));
