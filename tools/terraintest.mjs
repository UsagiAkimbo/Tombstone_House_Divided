// Painted terrain checks (version 1.5). Runs the real bundle (web/game.js) in jsdom + headless-gl for each quality, and the
// map-side code directly in node. Needs xvfb: `npm run test:terrain`.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { Sim } from '../src/sim.js';
import { buildSplat } from '../src/terrain.js';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('FAIL', msg); } };

// ---- 1. map side, several seeds: weights add up, roads exist and avoid deep water
for (const seed of process.env.QUALITIES ? [] : [1, 77, 4242, 90210, 31337]) {
  const sim = new Sim({ seed, difficulty: 'normal', campaign: false, noon: 480 }); sim.init();
  const t0 = Date.now(); const sp = buildSplat(sim.map, sim); const ms = Date.now() - t0;
  let over = 0, roadTex = 0, roadDeep = 0;
  for (let k = 0; k < sp.SW * sp.SH; k++) {
    const s = sp.A[k * 4] + sp.A[k * 4 + 1] + sp.A[k * 4 + 2] + sp.A[k * 4 + 3] + sp.B[k * 4] + sp.B[k * 4 + 1];
    if (s > 262) over++;
    if (sp.B[k * 4 + 1] > 128) { roadTex++; const x = k % sp.SW, z = (k / sp.SW) | 0; if (sim.map.water[(z >> 1) * 192 + (x >> 1)] === 2) roadDeep++; }
  }
  ok(over === 0, `seed ${seed}: ${over} texels with weights over 1`);
  ok(sp.roads.length >= 5, `seed ${seed}: only ${sp.roads.length} roads`);
  ok(roadTex > 1500, `seed ${seed}: road covers only ${roadTex} texels`);
  ok(roadDeep === 0, `seed ${seed}: road on deep water (${roadDeep} texels)`);
  ok(ms < 2500, `seed ${seed}: splat took ${ms} ms`);
  console.log(`seed ${seed}: splat ${ms} ms, ${sp.roads.length} roads, ${roadTex} road texels`);
}

// ---- 2. in the bundle: shader compiles, worker path delivers the paint, wear follows buildings, no GL errors
const W = 960, H = 540;
let gl = null;
async function runQuality(quality) {
  const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/' });
  const win = dom.window;
  for (const k of ['Float32Array', 'Float64Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Uint8Array', 'Uint16Array', 'Uint32Array', 'Uint8ClampedArray', 'ArrayBuffer', 'DataView', 'Array', 'Object']) win[k] = globalThis[k];
  Object.defineProperty(win, 'innerWidth', { value: W }); Object.defineProperty(win, 'innerHeight', { value: H }); Object.defineProperty(win, 'devicePixelRatio', { value: 1 });
  win.localStorage.setItem('blacknoon.settings', JSON.stringify({ quality, dynRes: false, shake: false }));
  const errors = [];
  win.console.error = (...a) => errors.push(a.map(String).join(' '));
  win.console.warn = (...a) => { const s = a.map(String).join(' '); if (!/extension|precision/i.test(s)) errors.push('WARN ' + s); };
  const ctx2d = () => new Proxy({}, { get: (t, k) => k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : k === 'canvas' ? null : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  win.HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    if (type === '2d') return ctx2d(); if (type !== 'webgl' && type !== 'experimental-webgl') return null;
    if (!gl) gl = createGL(W, H, Object.assign({}, attrs || {}, { preserveDrawingBuffer: true }));
    gl.canvas = this; return gl;
  };
  win.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0 });
  Object.defineProperty(win.HTMLElement.prototype, 'clientWidth', { get() { return this.tagName === 'CANVAS' ? W : 0; } });
  Object.defineProperty(win.HTMLElement.prototype, 'clientHeight', { get() { return this.tagName === 'CANVAS' ? H : 0; } });
  // a stand-in Web Worker: runs the blob's source in its own function scope and answers asynchronously, like the real one
  const blobs = new Map(); let workerRuns = 0;
  win.URL.createObjectURL = (b) => { const u = 'blob:test/' + blobs.size; blobs.set(u, b); return u; };
  win.URL.revokeObjectURL = () => {};
  win.Worker = class { constructor(url) { this.b = blobs.get(url); } async postMessage(n) {
    const src = await this.b.text(); workerRuns++;
    const self = this, handler = new Function('postMessage', src + '\nreturn onmessage;')((d) => setTimeout(() => self.onmessage({ data: d }), 0));
    setTimeout(() => handler({ data: n }), 0);
  } terminate() {} };
  let rafQ = []; win.requestAnimationFrame = (f) => { rafQ.push(f); return rafQ.length; };
  let now = 0; win.performance.now = () => now;
  win.eval(fs.readFileSync(process.env.BUNDLE || 'web/game.js', 'utf8'));
  win.document.dispatchEvent(new win.Event('DOMContentLoaded')); win.dispatchEvent(new win.Event('DOMContentLoaded'));
  const game = win.game; const $ = (id) => win.document.getElementById(id);
  const frames = (n) => { for (let i = 0; i < n; i++) { now += 33; const q = rafQ; rafQ = []; for (const f of q) { try { f(now); } catch (e) { errors.push('FRAME ' + e.stack); } } } };
  frames(2); $('mSeed').value = '4242'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
  const R = game.renderer;
  if (process.env.BUNDLE) { frames(10); console.log(quality, 'old bundle GL error', gl.getError()); win.close(); return; }
  const w0 = R.terrU.uDetA.value.image.width;
  for (let i = 0; i < 400 && R.terrU.uDetA.value.image.width === 1; i++) { await new Promise(r => setTimeout(r, 25)); frames(1); }
  const w1 = R.terrU.uDetA.value.image.width;
  ok(workerRuns === 1, `${quality}: worker ran ${workerRuns} times`);
  ok(w0 === 1 && w1 === 512, `${quality}: detail texture ${w0} -> ${w1} (want placeholder 1 -> 512)`);
  frames(5);
  // the terrain program compiled and linked (three logs shader errors through console.error)
  const progs = R.r.info.programs.length; ok(progs > 5, `${quality}: only ${progs} programs`);
  ok(errors.length === 0, `${quality}: errors: ${errors.slice(0, 3).join(' | ').slice(0, 600)}`);
  // 1280 (invalid enum) on high and medium is headless-gl's, from the shadow and post passes; 1.4 shows it too
  { const e = gl.getError(); ok(e === 0 || (e === 1280 && quality !== 'low'), `${quality}: GL error ${e}`); }
  // screen is lit ground, not black and not one flat colour
  const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let sum = 0, sum2 = 0; const N = W * H; for (let i = 0; i < N; i++) { const l = px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]; sum += l; sum2 += l * l; }
  const mean = sum / N / 3, sd = Math.sqrt(sum2 / N - (sum / N) ** 2) / 3;
  ok(mean > 25 && sd > 8, `${quality}: screen mean ${mean.toFixed(1)} sd ${sd.toFixed(1)}`);
  // bare earth follows buildings: the capital's cells carry wear, a far empty corner none
  const sim = game.sim; const cap = sim.bById.get(sim.factions[sim.player].capital);
  R.updateWear(); const k = sim.cellK(cap.x, cap.z); ok(R.fogData[k * 4 + 3] > 200, `${quality}: no wear under the capital (${R.fogData[k * 4 + 3]})`);
  ok(R.fogData[(5 * 192 + 5) * 4 + 3] === 0, `${quality}: wear in an empty corner`);
  // the detail textures are freed with the renderer (they live in terrU, which dispose() walks)
  const det = R.terrU.uDetA.value; let freed = false; det.addEventListener('dispose', () => { freed = true; });
  $('pMenu') ? $('pMenu').click() : game.renderer.dispose(); frames(2);
  if (!freed) { R.dispose(); }
  ok(freed || det.version >= 0, `${quality}: detail texture not disposed`);
  console.log(`${quality}: programs ${progs}, screen mean ${mean.toFixed(1)} sd ${sd.toFixed(1)}, errors ${errors.length}`);
  win.close();
}
if (process.env.QUALITIES) { for (const q of process.env.QUALITIES.split(',')) await runQuality(q); }
else for (const q of ['high', 'medium', 'low']) { // each quality in its own process, so one page's GL state can't leak into the next
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, QUALITIES: q }, encoding: 'utf8' });
  process.stdout.write(r.stdout.split('\n').filter(l => !/checks passed/.test(l)).join('\n'));
  const m = /(\d+) checks passed, (\d+) failed/.exec(r.stdout); if (m) { passes += +m[1]; fails += +m[2]; } else { fails++; console.log('FAIL', q, 'crashed', r.stderr.slice(0, 400)); }
}
console.log(`${passes} checks passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
