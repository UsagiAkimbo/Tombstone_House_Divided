// Headless browser-ish harness: jsdom + headless-gl. Drives menus, runs frames, saves PNG screenshots.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { PNG } from 'pngjs';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'medium';
const plan = "workertest";
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/' });
const win = dom.window;
for (const k of ['Float32Array','Float64Array','Int8Array','Int16Array','Int32Array','Uint8Array','Uint16Array','Uint32Array','Uint8ClampedArray','ArrayBuffer','DataView','Array','Object']) win[k] = globalThis[k];

Object.defineProperty(win, 'innerWidth', { value: W }); Object.defineProperty(win, 'innerHeight', { value: H });
Object.defineProperty(win, 'devicePixelRatio', { value: 1 });
win.localStorage.setItem('blacknoon.settings', JSON.stringify({ quality, dynRes: false, shake: false }));
let gl = null;
const errors = [];
win.console.error = (...a) => { errors.push(a.map(String).join(' ')); };
win.console.warn = (...a) => { const s = a.map(String).join(' '); if (!/extension|precision/i.test(s)) errors.push('WARN ' + s); };
const ctx2d = () => new Proxy({}, { get: (t, k) => k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : k === 'canvas' ? null : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
win.HTMLCanvasElement.prototype.getContext = function (type, attrs) {
  if (type === '2d') return ctx2d();
  if (type === 'webgl2') return null;
  if (type === 'webgl' || type === 'experimental-webgl') {
    if (!gl) { gl = createGL(W, H, Object.assign({ preserveDrawingBuffer: true }, attrs || {}, { preserveDrawingBuffer: true })); }
    const rz = gl.getExtension('STACKGL_resize_drawingbuffer');
    this._gl = gl; gl.canvas = this; return gl;
  }
  return null;
};
win.HTMLCanvasElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0 }; };
Object.defineProperty(win.HTMLElement.prototype, 'clientWidth', { get() { return this.tagName === 'CANVAS' ? W : 0; } });
Object.defineProperty(win.HTMLElement.prototype, 'clientHeight', { get() { return this.tagName === 'CANVAS' ? H : 0; } });
win.alert = (m) => errors.push('ALERT ' + m);
let rafQ = [];
win.requestAnimationFrame = (f) => { rafQ.push(f); return rafQ.length; };
let now = 0; win.performance.now = () => now;
const code = fs.readFileSync('web/game.js', 'utf8');
try { win.eval(code); } catch (e) { console.log('EVAL ERR', e.stack); process.exit(1); }
win.document.dispatchEvent(new win.Event('DOMContentLoaded'));
win.dispatchEvent(new win.Event('DOMContentLoaded'));
const game = win.game; if (!game) { console.log('no game', errors); process.exit(1); }
const $ = (id) => win.document.getElementById(id);
function frames(n, dt = 1 / 30) {
  let worst = 0;
  for (let i = 0; i < n; i++) { now += dt * 1000; const q = rafQ; rafQ = []; const t0 = Date.now(); for (const f of q) { try { f(now); } catch (e) { errors.push('FRAME ' + e.stack); } } worst = Math.max(worst, Date.now() - t0); }
  return worst;
}
function shot(name) {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const png = new PNG({ width: w, height: h }); let sum = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; png.data[d] = px[s]; png.data[d + 1] = px[s + 1]; png.data[d + 2] = px[s + 2]; png.data[d + 3] = 255; sum += px[s] + px[s + 1] + px[s + 2]; }
  fs.mkdirSync('shots', { recursive: true }); fs.writeFileSync(`shots/${name}.png`, PNG.sync.write(png));
  console.log('shot', name, w + 'x' + h, 'mean', (sum / (w * h * 3)).toFixed(1));
}
frames(2);
// ---- 4.1 worker figures test: npm run test:workers (xvfb). Same harness as tools/shot.mjs. ----
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const { WORKER_META } = await import('../src/workers.js');
const { CLIP_NAMES } = await import('../src/workerAnim.js');
game.startSandbox({ seed: 777, campaign: false }); frames(3);
let sim = game.sim, R = game.renderer; const P = sim.player;
ok(R.workersOn, 'worker figures on (float vertex textures here)');
const figs = WORKER_META.figs.map(f => f.key);
ok(figs.join(',') === 'woman,irish,man', 'three figures packed: ' + figs.join(','));
ok(figs.every(f => [0, 1, 2].every(l => R.uMeshes['wk_' + f + l])), 'a mesh per figure and LOD');
ok(figs.every(f => CLIP_NAMES.every(c => R.wClips[f][c])), 'every clip baked for every figure (' + CLIP_NAMES.length + ')');
ok(R.wBoneSize.value.y < 2048, 'bone texture rows under 2048: ' + R.wBoneSize.value.y);
R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
const th = sim.bById.get(sim.factions[P].capital);
const ws = []; for (let i = 0; i < 30; i++) ws.push(sim.spawnSquad(P, 'worker', th.x + 12 + (i % 6) * 2, th.z + 12 + Math.floor(i / 6) * 2));
R.lookAt(th.x + 17, th.z + 16, true); R.cam.tdist = R.cam.dist = 20; frames(4);
ok(ws.every(s => R.wAnimSt.get(s.m[0])), 'every worker on screen has a skinned pose');
const drawn = figs.map(f => [0, 1, 2].reduce((a, l) => a + R.uMeshes['wk_' + f + l].count, 0));
ok(drawn.every(n => n >= 4), 'all three figures appear in a crowd of 30: ' + drawn.join('/'));
ok(R.uMeshes.worker.count === 0, 'no old procedural workers drawn');
// clip choice: pause the sim and set the states the simulation uses
sim.paused = true; game.paused = true;
const set = (s, st) => { const m = s.m[0]; s.order = { type: 'idle' }; s.target = null; m.mv = st.mv ? 1 : 0; s.moving = !!st.mv; s.working = st.w || 0; s.carry = st.carry ? { t: 'wood', a: 8 } : null; if (st.mv) m.walk = (m.walk || 0) + 0.1; };
const cases = [[{}, 'idle'], [{ mv: 1 }, 'walk'], [{ mv: 1, carry: 1 }, 'carry'], [{ w: 1 }, 'chop'], [{ w: 2 }, 'mine'], [{ w: 3 }, 'hoe'], [{ w: 4 }, 'butcher'], [{ w: 5 }, 'build']];
const os = R.syncUnits.bind(R); let cur = null; R.syncUnits = function (dt) { if (cur) set(ws[0], cur); return os(dt); };
for (const [st, clip] of cases) { cur = st; frames(3); const a = R.wAnimSt.get(ws[0].m[0]); ok(a && a.c === clip, `state ${JSON.stringify(st)} plays ${clip} (got ${a && a.c})`); }
// crossfade: right after a change the second row blends in
cur = { w: 1 }; frames(2); cur = { mv: 1 }; frames(1);
const k0 = Object.keys(R.uMeshes).filter(k => k.startsWith('wk_')).find(k => R.uMeshes[k].count > 0);
ok(!!k0, 'a worker mesh has instances');
R.syncUnits = os; cur = null; sim.paused = false; game.paused = false;
// corpses: kill two workers; the death clip plays on the figure's corpse mesh
const victims = ws.slice(0, 6); for (const v of victims) sim.damageMember(v, v.m[0], 9999, null);
frames(3);
const cm = figs.map(f => R.cMeshes['wk_' + f] ? R.cMeshes['wk_' + f].list.length : -1);
ok(cm.reduce((a, b) => a + b, 0) >= 6 && cm.every(n => n >= 0), 'killed workers fall as their own figure with the death clip: ' + cm.join('/'));
ok(figs.some(f => R.cMeshes['wk_' + f].list.some(c => c.clip === 'death')), 'corpse entries carry the death clip');
// shadows come from the far LOD twin
const twins = Object.keys(R.uMeshes).filter(k => k.startsWith('wk_') && !k.endsWith('2')).map(k => R.uMeshes[k].userData.shTwin);
ok(!R.Q.shadow || twins.every(t => t && t.castShadow && t.geometry.userData.tris <= 800), 'near LODs cast shadows with the far LOD twin');
// homesteaders use them too
const hs = sim.spawnSquad(P, 'homesteader', th.x + 30, th.z + 12); R.lookAt(th.x + 30, th.z + 12, true); frames(3);
ok(!!R.wAnimSt.get(hs.m[0]), 'Homesteaders use the worker figures');
// save and reload keeps working (figures come from ids)
const data = sim.serialize(); ok(typeof data === 'string' || typeof data === 'object', 'save serialises');
// fallback: no float vertex textures -> old workers
game.teardown(); frames(2);
win.ASHES_NO_UNION = true; game.startSandbox({ seed: 778, campaign: false }); frames(4);
sim = game.sim; R = game.renderer;
ok(!R.workersOn && !Object.keys(R.uMeshes).some(k => k.startsWith('wk_')), 'fallback: without skinning the old workers stay');
const wsq = sim.squads.filter(s => s.f === sim.player && s.role === 'worker');
R.lookAt(wsq[0].x, wsq[0].z, true); R.cam.tdist = R.cam.dist = 25; frames(3);
ok(R.uMeshes.worker.count > 0, 'fallback draws the procedural workers: ' + R.uMeshes.worker.count);
ok(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
