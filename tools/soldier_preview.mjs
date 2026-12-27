// 4.2: contact sheet of the Compact soldier's clips on his rig, skinned on the CPU from the baked bone texture (checks the
// clip data and his weights, not the game shader). xvfb-run -a node tools/soldier_preview.mjs out.jpg [lod] [view] [clips] [cols]
import fs from 'fs'; import createGL from 'gl'; import { PNG } from 'pngjs'; import sharp from 'sharp';
import * as THREE from 'three';
import { makeSoldierSkinGeos, SOLDIER_TEX_URI, SOLDIER_RIG_META } from '../src/assets.js';
import { bakeUnionClips, CLIP_NAMES, NBONES } from '../src/unionAnim.js';
const out = process.argv[2] || 'shots/soldier_sheet.jpg', lod = +(process.argv[3] || 0), view = process.argv[4] || 'q';
const only = process.argv[5] && process.argv[5] !== 'all' ? process.argv[5].split(',') : CLIP_NAMES;
const COLS = +(process.argv[6] || 6), CW = +(process.env.CW || 220), CH = +(process.env.CH || 280), W = CW * COLS, H = CH * only.length;
const gl = createGL(CW, CH, { preserveDrawingBuffer: true });
const canvas = { width: CW, height: CH, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
const r = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false }); r.setSize(CW, CH, false); r.outputColorSpace = THREE.SRGBColorSpace;
const B = bakeUnionClips(SOLDIER_RIG_META);
const g = makeSoldierSkinGeos()[lod].clone();
const P0 = g.attributes.position.array.slice(), N0 = g.attributes.normal.array.slice(), AJ = g.attributes.aJ.array, AW = g.attributes.aW.array;
const img = Buffer.from(SOLDIER_TEX_URI.split(',')[1], 'base64'); const { data, info } = await sharp(img).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const tex = new THREE.DataTexture(new Uint8Array(data), info.width, info.height); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.needsUpdate = true;
const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true });
mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; varying float vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart;').replace('#include <map_fragment>', 'vec4 dc0 = diffuseColor;\n#include <map_fragment>\nif (vPart > 4.5) diffuseColor = dc0;'); };
const mesh = new THREE.Mesh(g, mat);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9aa4ac); scene.add(mesh);
scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(2, 4, 3); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshLambertMaterial({ color: 0x6b7a4a })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, CW / CH, 0.1, 50);
const views = { q: [2.4, 1.3, 3.0], f: [0, 1.0, 3.6], s: [3.6, 1.0, 0], b: [-2.2, 1.4, -2.8], t: [0.01, 4.2, 0.6], r: [-3.6, 1.0, 0.2], c: [0.9, 1.1, 1.4] };
cam.position.set(...views[view]); cam.lookAt(0, view === 'c' ? 0.9 : 0.62, 0);
const mats = []; for (let j = 0; j < NBONES; j++) mats.push(new THREE.Matrix4());
const sheet = new PNG({ width: W, height: H }); const px = new Uint8Array(CW * CH * 4);
const v = new THREE.Vector3(), acc = new THREE.Vector3(), nv = new THREE.Vector3(), nacc = new THREE.Vector3(), m3 = new THREE.Matrix3();
only.forEach((name, ri) => {
  const c = B.clips[name], frames = c.loop ? c.len : c.len - 1;
  for (let ci = 0; ci < COLS; ci++) {
    const row = c.start + Math.round(ci / (COLS - (c.loop ? 0 : 1)) * frames) % (c.loop ? frames : frames + 1);
    for (let j = 0; j < NBONES; j++) { const o = (row * B.width + j * 3) * 4, d = B.data; mats[j].set(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], d[o + 11], 0, 0, 0, 1); }
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length / 3; i++) { acc.set(0, 0, 0); nacc.set(0, 0, 0);
      for (let k = 0; k < 4; k++) { const w = AW[i * 4 + k]; if (!w) continue; const Mj = mats[AJ[i * 4 + k]]; v.set(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]).applyMatrix4(Mj); acc.addScaledVector(v, w); m3.setFromMatrix4(Mj); nv.set(N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2]).applyMatrix3(m3); nacc.addScaledVector(nv, w); }
      P[i * 3] = acc.x; P[i * 3 + 1] = acc.y; P[i * 3 + 2] = acc.z; nacc.normalize(); N[i * 3] = nacc.x; N[i * 3 + 1] = nacc.y; N[i * 3 + 2] = nacc.z; }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    r.render(scene, cam); gl.readPixels(0, 0, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const s = ((CH - 1 - y) * CW + x) * 4, dd = ((ri * CH + y) * W + ci * CW + x) * 4; sheet.data[dd] = px[s]; sheet.data[dd + 1] = px[s + 1]; sheet.data[dd + 2] = px[s + 2]; sheet.data[dd + 3] = 255; }
  }
});
fs.mkdirSync(out.replace(/\/[^/]*$/, '') || '.', { recursive: true });
await sharp(PNG.sync.write(sheet)).composite(only.map((n, i) => ({ input: Buffer.from(`<svg width="200" height="24"><text x="6" y="18" font-size="16" font-family="sans-serif" fill="#000">${n}</text></svg>`), top: i * CH, left: 0 }))).jpeg({ quality: 85 }).toFile(out);
console.log('wrote', out, W + 'x' + H, 'maxErr', B.maxErr.toFixed(3));
