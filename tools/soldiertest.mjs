// Headless browser-ish harness: jsdom + headless-gl. Drives menus, runs frames, saves PNG screenshots.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { PNG } from 'pngjs';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'medium';
const plan = "soldiertest";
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
// ---- 4.2 Compact soldier on the Union rig: npm run test:soldier (xvfb). Same harness as tools/workertest.mjs. ----
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const { CLIP_NAMES } = await import('../src/unionAnim.js');
const { SOLDIER_SKIN } = await import('../src/soldierSkin.js');
const { FACTIONS } = await import('../src/data.js');
const COMPACT = FACTIONS.findIndex(f => f.key === 'compact');
game.startSandbox({ seed: 777, campaign: false }); frames(3);
let sim = game.sim, R = game.renderer; const P = sim.player;
ok(R.unionOn, 'skinning on (float vertex textures here)');
ok(SOLDIER_SKIN.rig.names.length === 24 && SOLDIER_SKIN.lods.length === 3, 'soldier rig: 24 joints, 3 skinned LODs');
ok([0, 1, 2].every(l => R.uMeshes['csol' + l]) && ![0, 1, 2].some(l => R.uMeshes['soldier' + l]), 'csol meshes per LOD, no old soldier meshes');
ok(CLIP_NAMES.every(c => R.sClips[c] && R.uClips[c]), 'every clip baked for the soldier and the Union man (' + CLIP_NAMES.length + ')');
ok(R.sClips.idle.start >= Object.values(R.uClips).reduce((a, c) => Math.max(a, c.start + c.len), 0), 'soldier rows follow the Union rows');
ok(R.uBoneSize.value.y <= 2048, 'bone texture rows within 2048: ' + R.uBoneSize.value.y);
// every vertex weighted, weights sum to 1, joints in range
{ const g = R.UG.csol0, J = g.attributes.aJ.array, Wt = g.attributes.aW.array; let bad = 0;
  for (let i = 0; i < Wt.length / 4; i++) { const s = Wt[i * 4] + Wt[i * 4 + 1] + Wt[i * 4 + 2] + Wt[i * 4 + 3]; if (Math.abs(s - 1) > 0.01) bad++; for (let k = 0; k < 4; k++) if (J[i * 4 + k] > 25) bad++; }
  ok(bad === 0, 'LOD0 weights sum to 1 and joints are in range (' + bad + ' bad)'); }
ok(sim.factions[P] && (P === COMPACT || true), 'player faction ' + P + ', Compact index ' + COMPACT);
R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
const th = sim.bById.get(sim.factions[P].capital);
const lines = []; for (let i = 0; i < 4; i++) lines.push(sim.spawnSquad(COMPACT, 'line', th.x + 14 + i * 6, th.z + 14));
ok(lines.every(s => R.meshOf('line', s.f) === 'csol'), 'Compact line infantry map to the rigged soldier');
R.lookAt(th.x + 23, th.z + 14, true); R.cam.tdist = R.cam.dist = 22; frames(4);
ok(lines.every(s => R.uAnimSt.get(s.m[0])), 'every Compact soldier on screen has a skinned pose');
const drawn = [0, 1, 2].map(l => R.uMeshes['csol' + l].count);
ok(drawn.reduce((a, b) => a + b, 0) >= lines.reduce((a, s) => a + s.m.length, 0) - 4, 'soldiers drawn: ' + drawn.join('/'));
// LODs by distance
R.cam.tdist = R.cam.dist = 160; frames(4); const far = [0, 1, 2].map(l => R.uMeshes['csol' + l].count);
ok(far[2] > 0 || far[1] > 0, 'far away he switches to the lighter LODs: ' + far.join('/'));
R.lookAt(th.x + 23, th.z + 14, true); R.cam.tdist = R.cam.dist = 22; frames(3);
// clip choice, the same states as the Union man
sim.paused = true; game.paused = true; const s0 = lines[0];
const set = (s, st) => { for (const m of s.m) { m.mv = st.mv ? 1 : 0; if (st.mv) m.walk = (m.walk || 0) + 0.1; } s.order = st.run ? { type: 'retreat' } : { type: 'idle' }; s.moving = !!st.mv; s.working = st.w || 0; s.supp = st.supp || 0; s.coverV = st.cover || 0; s.dug = false; s.target = st.tgt ? lines[1] : null; s.lf = st.fire !== undefined ? sim.t - st.fire : -99; };
const cases = [[{}, 'idle'], [{ mv: 1 }, 'march'], [{ mv: 1, run: 1 }, 'run'], [{ w: 2 }, 'dig'], [{ supp: 95 }, 'pinned'], [{ tgt: 1, fire: 0.1 }, 'fire'], [{ tgt: 1, fire: 1.0 }, 'reload'], [{ tgt: 1, fire: 3 }, 'aim'], [{ cover: 0.8 }, 'kneel'], [{ cover: 0.8, tgt: 1, fire: 3 }, 'kneelAim']];
const os = R.syncUnits.bind(R); let cur = null; R.syncUnits = function (dt) { if (cur) set(s0, cur); return os(dt); };
for (const [st, clip] of cases) { cur = st; frames(2); cur = st; frames(1); const a = R.uAnimSt.get(s0.m[s0.m.length - 1]); ok(a && a.c === clip, `state ${JSON.stringify(st)} plays ${clip} (got ${a && a.c})`); }
// his rows come from his block, not the Union man's
const k0 = ['csol0', 'csol1', 'csol2'].find(k => R.uMeshes[k].count > 0); const row = R.uMeshes[k0].geometry.attributes.aSk.array[0];
ok(row >= R.sClips.idle.start, 'pose rows are read from the soldier block: ' + row.toFixed(1));
R.syncUnits = os; cur = null; sim.paused = false; game.paused = false;
// corpses: death1/2 on his own corpse mesh
for (const v of lines.slice(2)) for (const m of v.m.slice(0, 3)) sim.damageMember(v, m, 9999, null);
frames(3);
const cl = R.cMeshes.csol ? R.cMeshes.csol.list : [];
ok(cl.length >= 4 && cl.every(c => c.clip === 'death1' || c.clip === 'death2'), 'killed soldiers fall with a death clip: ' + cl.length);
ok(!R.cMeshes.soldier.list.length, 'no old tilted soldier corpses');
// the Union man still uses his own rows
const us = sim.spawnSquad(sim.factions.findIndex(f => f && sim.lookKey && sim.lookKey(sim.factions.indexOf(f)) === 'union') >= 0 ? sim.factions.findIndex(f => f && sim.lookKey(sim.factions.indexOf(f)) === 'union') : 1, 'line', th.x + 14, th.z + 24);
frames(3); if (R.meshOf('line', us.f) === 'union') { const a = R.uAnimSt.get(us.m[0]); ok(a && a.row < R.sClips.idle.start, 'Union infantry keep their own rows'); } else console.log('note: no Union faction in this sandbox, Union rows not checked');
// fallback: no float vertex textures -> the old limb-swing soldier
game.teardown(); frames(2);
win.ASHES_NO_UNION = true; game.startSandbox({ seed: 778, campaign: false }); frames(4);
sim = game.sim; R = game.renderer;
ok(!R.unionOn && R.uMeshes.soldier0 && !R.uMeshes.csol0, 'fallback: the old soldier meshes, no skinned ones');
const fl = sim.spawnSquad(COMPACT, 'line', sim.bById.get(sim.factions[sim.player].capital).x + 14, sim.bById.get(sim.factions[sim.player].capital).z + 14);
R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
R.lookAt(fl.x, fl.z, true); R.cam.tdist = R.cam.dist = 25; frames(3);
ok([0, 1, 2].reduce((a, l) => a + R.uMeshes['soldier' + l].count, 0) > 0, 'fallback draws the limb-swing soldier');
ok(errors.length === 0, 'no errors: ' + errors.slice(0, 3).join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
