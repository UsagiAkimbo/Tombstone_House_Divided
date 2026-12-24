// 3.4 contact sheet of each power's infantry and rider figures (assets.js KIT), lit plainly with its team colour.
// Checks the geometry itself, not the game shader. Needs xvfb: xvfb-run -a node tools/figures_preview.mjs out.jpg
import fs from 'fs'; import createGL from 'gl'; import { PNG } from 'pngjs'; import sharp from 'sharp';
import * as THREE from 'three';
import { makeUnitGeos } from '../src/assets.js';
const out = process.argv[2] || 'shots/figures_3.4.jpg';
const COLS = [['man', 0x8a7a50, 'Your infantry (base)'], ['man_barons', 0xd8c070, 'Company Guards'], ['man_alliance', 0x2e9a6a, 'Nation Riflemen'], ['man_rival', 0xa03a3a, 'Estate Militia'], ['man_outsider', 0x4a6a9a, 'State Volunteers'],
  ['rider', 0x8a7a50, 'Cavalry (base)'], ['rider_barons', 0xd8c070, 'Railroad Police'], ['rider_alliance', 0x2e9a6a, 'Lighthorse Riders'], ['rider_rival', 0xa03a3a, 'Estate Horse'], ['rider_outsider', 0x4a6a9a, 'State Rangers']];
const CW = 260, CH = 320, PER = 5, W = CW * PER, H = CH * Math.ceil(COLS.length / PER);
const gl = createGL(CW, CH, { preserveDrawingBuffer: true });
const canvas = { width: CW, height: CH, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
const r = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false }); r.setSize(CW, CH, false); r.outputColorSpace = THREE.SRGBColorSpace;
const G = makeUnitGeos();
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9aa4ac);
scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.7)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(2, 4, 3); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshLambertMaterial({ color: 0x6b7a4a })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, CW / CH, 0.1, 50);
const sheet = new PNG({ width: W, height: H }); const px = new Uint8Array(CW * CH * 4);
COLS.forEach(([k, team], i) => {
  const g = G[k].clone(), n = g.attributes.position.count, C = g.attributes.color.array, P = g.attributes.aPart.array, L = g.attributes.aLimb.array, pos = g.attributes.position.array;
  const tc = new THREE.Color(team), skin = new THREE.Color(0xc89a74);
  for (let v = 0; v < n; v++) {
    if (P[v] > 0.5 && P[v] < 1.5) { C[v * 3] *= tc.r; C[v * 3 + 1] *= tc.g; C[v * 3 + 2] *= tc.b; }
    else if (P[v] > 1.5 && P[v] < 2.5) { C[v * 3] = skin.r; C[v * 3 + 1] = skin.g; C[v * 3 + 2] = skin.b; }
    if (Math.abs(L[v]) > 6.5) { pos[v * 3] = 0; pos[v * 3 + 1] = 0.8; pos[v * 3 + 2] = -0.2; } // empty carry load
  }
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); scene.add(mesh);
  const rider = k.startsWith('rider'); cam.position.set(rider ? 3.4 : 2.1, rider ? 2.2 : 1.3, rider ? 4.4 : 2.7); cam.lookAt(0, rider ? 1.2 : 0.7, 0);
  r.render(scene, cam); gl.readPixels(0, 0, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, px); scene.remove(mesh);
  const ox = (i % PER) * CW, oy = Math.floor(i / PER) * CH;
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const s = ((CH - 1 - y) * CW + x) * 4, d = ((oy + y) * W + ox + x) * 4; sheet.data[d] = px[s]; sheet.data[d + 1] = px[s + 1]; sheet.data[d + 2] = px[s + 2]; sheet.data[d + 3] = 255; }
});
fs.mkdirSync(out.replace(/\/[^/]*$/, '') || '.', { recursive: true });
await sharp(PNG.sync.write(sheet)).composite(COLS.map(([, , label], i) => ({ input: Buffer.from(`<svg width="${CW}" height="26"><text x="8" y="19" font-size="16" font-family="sans-serif" fill="#111">${label}</text></svg>`), top: Math.floor(i / PER) * CH, left: (i % PER) * CW }))).jpeg({ quality: 86 }).toFile(out);
console.log('wrote', out, W + 'x' + H);
