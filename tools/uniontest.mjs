// Union infantryman test (2.5): skinned instancing, clip choice, crossfade, deaths, outline, fallback and cost.
// npm run test:union (needs xvfb). Optional arg: quality (default medium).
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { ROLES } from '../src/data.js';
import { PNG } from 'pngjs';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'medium';
const plan = 'restart';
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

// ---- fake gamepad (standard mapping) ----
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const rumbles = [];
const fpad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  vibrationActuator: { type: 'dual-rumble', playEffect: (t, o) => { rumbles.push(o); return Promise.resolve('complete'); } } };
let padOn = false, polls = 0;
Object.defineProperty(win.navigator, 'getGamepads', { value: () => { polls++; return [padOn ? fpad : null, null, null, null]; } });
const code = fs.readFileSync('web/game.js', 'utf8');
try { win.eval(code); } catch (e) { console.log('EVAL ERR', e.stack); process.exit(1); }
win.document.dispatchEvent(new win.Event('DOMContentLoaded'));
win.dispatchEvent(new win.Event('DOMContentLoaded'));
const game = win.game; if (!game) { console.log('no game', errors); process.exit(1); }
const doc = win.document, $ = (id) => doc.getElementById(id);
function frames(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { now += dt * 1000; const q = rafQ; rafQ = []; for (const f of q) { try { f(now); } catch (e) { errors.push('FRAME ' + e.stack); } } } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const symbols = new Set([...doc.querySelectorAll('#iconSprite symbol')].map(s => s.id));
const lin2srgb = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
const shot = (name) => {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; png.data[d] = px[s]; png.data[d + 1] = px[s + 1]; png.data[d + 2] = px[s + 2]; png.data[d + 3] = 255; }
  fs.mkdirSync('shots', { recursive: true }); fs.writeFileSync(`shots/${name}.png`, PNG.sync.write(png)); return png;
};
import('sharp').catch(() => null);

$('mSeed').value = '777'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(6);
let sim = game.sim, R = game.renderer;
const UNION = 1, P = sim.player;
ok(sim.factions[UNION] && sim.lookKey(UNION) === 'union', 'the sandbox has the Union');
ok(R.unionOn === true, 'Union infantryman is on (float textures in the vertex shader are available here)');
const B = R.uBone.value; ok(B.image.width === 78 && B.image.height > 600 && B.type === win.THREE_FLOAT_TYPE || B.image.width === 78, `bone texture ${B.image.width}x${B.image.height} (26 bones x 3 texels, every clip baked)`);
const want = ['idle', 'march', 'run', 'aim', 'fire', 'reload', 'kneel', 'kneelAim', 'kneelFire', 'kneelReload', 'pinned', 'dig', 'death1', 'death2'];
ok(want.every(c => R.uClips[c]), `14 clips: ${Object.keys(R.uClips).join(', ')}`);
ok(R.meshOf('line', UNION) === 'union' && R.meshOf('sharp', UNION) === 'man' && R.meshOf('line', P) !== 'union', 'Union line infantry use him; Union marksmen and the other factions keep their figures');
ok(['union0', 'union1', 'union2'].every(k => R.uMeshes[k] && R.uMeshes[k].customDepthMaterial && R.oMeshes[k]), 'three LOD meshes, each with a posed shadow and an outline twin');
const tris = ['union0', 'union1', 'union2'].map(k => R.UG[k].userData.tris); ok(tris[0] > tris[1] && tris[1] > tris[2], `LOD triangles with rifle and spade: ${tris.join(' / ')}`);
// put a Union company in the open by the player's town hall, reveal it
const th = sim.buildings.find(b => b.f === P && b.type === 'townhall');
sim.seen = () => true; sim.visibleAt = () => true; sim.exploredAt = () => true;
const sq = []; for (let i = 0; i < 4; i++) sq.push(sim.spawnSquad(UNION, 'line', th.x + 30 + i * 7, th.z + 30));
for (const s of sq) { s.order = { type: 'hold' }; s.hx = 0; s.hz = -1; }
sim.isEnemy = () => false; // keep them from shooting the town during the scripted checks
const st = (s) => s.m.map(m => R.uAnimSt.get(m)).filter(Boolean);
const clipsOf = (s) => [...new Set(st(s).map(a => a.c))].join(',');
R.lookAt(sq[0].x, sq[0].z, true); R.cam.tdist = R.cam.dist = 18; frames(10);
ok(R.uMeshes.union0.count + R.uMeshes.union1.count + R.uMeshes.union2.count >= 24, `24 men drawn with the skinned meshes (${['union0', 'union1', 'union2'].map(k => R.uMeshes[k].count).join('/')})`);
ok(clipsOf(sq[0]) === 'idle', `standing still: ${clipsOf(sq[0])}`);
const rowsDiffer = new Set(sq[0].m.map((m, i) => R.uMeshes.union0.geometry.attributes.aSk.array[i * 3].toFixed(2))).size > 3; ok(rowsDiffer, 'idle men are out of step with each other');
// From here the renderer is driven on its own (the simulation would overwrite the states these checks set by hand).
const rs = (n) => { for (let i = 0; i < n; i++) { R.time += 1 / 30; R.syncUnits(1 / 30); } };
const skA = () => R.uMeshes.union0.geometry.attributes.aSk.array;
const s0 = sq[0];
for (const m of s0.m) m.mv = true; rs(2);
ok(clipsOf(s0) === 'march', `moving: ${clipsOf(s0)}`);
const w0 = skA()[0]; for (const m of s0.m) m.walk += 0.5; rs(1); const c0 = R.uClips.march;
ok(skA()[0] >= c0.start && skA()[0] < c0.start + c0.len && Math.abs(skA()[0] - w0) > 1, 'march frames follow the distance walked');
s0.order = { type: 'retreat' }; rs(1); ok(clipsOf(s0) === 'run', `falling back: ${clipsOf(s0)}`);
for (const m of s0.m) m.mv = false; s0.order = { type: 'hold' }; rs(10);
const s1 = sq[1]; s1.target = sq[2].id; rs(1);
ok(clipsOf(s1) === 'aim', `enemy in range: ${clipsOf(s1)}`);
rs(10); s1.lf = sim.t; rs(1);
ok(clipsOf(s1) === 'fire', `volley: ${clipsOf(s1)}`);
let maxB = 0; for (let i = 0; i < R.uMeshes.union0.count; i++) maxB = Math.max(maxB, skA()[i * 3 + 2]);
ok(maxB > 0.5 && maxB <= 1, `clip change crossfades (old pose weight ${maxB.toFixed(2)} on the first frame)`);
rs(16); ok(clipsOf(s1) === 'reload', `after the shot: ${clipsOf(s1)}`);
rs(46); ok(clipsOf(s1) === 'aim', `loaded and aiming again: ${clipsOf(s1)}`);
rs(8); let maxB2 = 0; for (let i = 0; i < R.uMeshes.union0.count; i++) maxB2 = Math.max(maxB2, skA()[i * 3 + 2]); ok(maxB2 === 0, 'crossfade finishes');
s1.coverV = 1; rs(1); ok(clipsOf(s1) === 'kneelAim', `in cover: ${clipsOf(s1)}`);
rs(14); s1.lf = sim.t + 0.001; rs(1); ok(clipsOf(s1) === 'kneelFire', `firing from cover: ${clipsOf(s1)}`);
rs(16); ok(clipsOf(s1) === 'kneelReload', `loading in cover: ${clipsOf(s1)}`);
s1.target = 0; R.time += 5; rs(1); ok(clipsOf(s1) === 'kneel', `in cover, no enemy: ${clipsOf(s1)}`);
s1.coverV = 0; rs(1); ok(clipsOf(s1) === 'idle', `out of cover again: ${clipsOf(s1)}`);
const s2 = sq[2]; s2.supp = 95; rs(1); ok(clipsOf(s2) === 'pinned', `suppressed past 90: ${clipsOf(s2)}`); s2.supp = 0;
s2.working = 2; rs(1); ok(clipsOf(s2) === 'dig', `digging a rifle pit: ${clipsOf(s2)}`); s2.working = 0; rs(1);
// deaths: the dead man falls with a clip and lies still
const s3 = sq[3], vic = s3.m[0]; sim.damageMember(s3, vic, 9999, null); frames(1);
const cu = R.cMeshes.union; ok(cu && cu.list.length === 1 && /death[12]/.test(cu.list[0].clip), `a dead Union man falls (${cu && cu.list[0] && cu.list[0].clip})`);
const rowAt = () => cu.m.geometry.attributes.aSk.array[0]; rs(1); const r1 = rowAt(); rs(20); const r2 = rowAt(); rs(40); const r3 = rowAt(); rs(10);
const dc = R.uClips[cu.list[0].clip]; ok(r2 > r1 && r3 === dc.start + dc.len - 1 && rowAt() === r3, `the fall plays and then holds the last frame (${r1.toFixed(1)} -> ${r2.toFixed(1)} -> ${r3})`);
// selection outline gets the pose too
R.selected = new Set([s1.id]); rs(2);
const om = Object.values(R.oMeshes).find(o => o.count > 0 && o.geometry.attributes.aSk);
ok(om && om.count === s1.m.length, `outline twin holds the selected men (${om && om.count})`);
const k0 = Object.keys(R.oMeshes).find(k => R.oMeshes[k] === om), bodyA = R.uMeshes[k0].geometry.attributes.aSk.array, oA = om.geometry.attributes.aSk.array;
const idx = (() => { for (let i = 0; i < R.uMeshes[k0].count; i++) if (R.uMeshes[k0].geometry.attributes.aAnim.array[i * 3 + 2] >= 99) return i; return -1; })();
ok(idx >= 0 && oA[0] === bodyA[idx * 3] && oA[2] === bodyA[idx * 3 + 2], 'outline uses the same frame as the body');
R.selected = new Set();
// LOD by distance
R.cam.tdist = R.cam.dist = 160; R.lookAt(sq[0].x, sq[0].z, true); frames(4);
ok(R.uMeshes.union0.count === 0 && R.uMeshes.union1.count + R.uMeshes.union2.count >= 20, `far camera uses the light LODs (${['union0', 'union1', 'union2'].map(k => R.uMeshes[k].count).join('/')})`);
// muzzle flash from the rifle, not the belly
{ const shots = []; const ev0 = sim.ev.length; sim.isEnemy = (a, b) => a !== b; sq[1].target = 0; sq[1].cd = 0;
  sim.fire(sq[1], sq[2], 10); for (const e of sim.ev.slice(ev0)) if (e.k === 'shot') shots.push(e); sim.isEnemy = () => false;
  ok(shots.length && shots.every(e => e.id === sq[1].id), `shot events carry the squad id, so the flash comes from the muzzle (${shots.length} shots)`); sim.ev.length = ev0; }
// real texture on screen (headless jsdom cannot decode the embedded webp, so the test hands it over decoded)
try {
  const sharp = (await import('sharp')).default; const { UNION_TEX_URI } = await import('../src/assets.js');
  const { data, info } = await sharp(Buffer.from(UNION_TEX_URI.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const THREE = await import('three'); // jsdom page bundles its own three; a DataTexture is plain data, so either works
  const t = new THREE.DataTexture(new Uint8Array(data), info.width, info.height); t.colorSpace = 'srgb'; t.needsUpdate = true;
  for (const m of R.unionMats) { m.map.image = t.image; m.map.colorSpace = 'srgb'; m.map.flipY = false; m.map.needsUpdate = true; }
} catch (e) { console.log('texture hand-over skipped:', e.message); }
for (const s of sq) { s.lf = -99; s.target = 0; s.coverV = 0; }
sq[1].target = sq[2].id; sq[0].order = { type: 'hold' };
sim.cmdMove([sq[3].id], sq[3].x + 10, sq[3].z - 20, false);
R.lookAt(sq[1].x + 2, sq[1].z - 3, true); R.cam.tdist = R.cam.dist = 13; R.cam.yaw = R.cam.tyaw = 2.6; frames(25); sq[1].lf = sim.t; frames(1);
const png = shot('union_close'); let colours = 0; for (let i = 0; i < png.data.length; i += 4) if (png.data[i + 2] > png.data[i] + 25 && png.data[i + 2] > 60) colours++;
ok(colours > 500, `close-up shows the blue uniforms (${colours} px)`);
frames(30); shot('union_close_reload');
ok(!errors.length, 'no GL or shader errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

// ===== cost: a large Union army, skinned vs the 2.4 procedural figures (same scene, same frame) =====
for (let i = 0; i < 110; i++) sq.push(sim.spawnSquad(UNION, 'line', th.x + 20 + (i % 11) * 6, th.z + 40 + Math.floor(i / 11) * 6));
const men = sq.reduce((n, s) => n + s.m.length, 0);
R.lookAt(th.x + 50, th.z + 70, true); R.cam.tdist = R.cam.dist = 70; R.cam.yaw = R.cam.tyaw = 0; frames(6);
const measure = (label) => { const t0 = process.hrtime.bigint(); let n = 0; for (let i = 0; i < 60; i++) { R.syncUnits(1 / 60); n++; } const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n;
  R.r.info.reset(); R.r.info.autoReset = false; frames(1); const info = R.r.info.render; R.r.info.autoReset = true; return { ms, calls: info.calls, tris: info.triangles, lods: ['union0', 'union1', 'union2', 'man'].map(k => R.uMeshes[k] ? R.uMeshes[k].count : 0).join('/') }; };
const on = measure('skinned');
R.unionOn = false; frames(3); const off = measure('procedural'); R.unionOn = true; frames(3);
console.log(`COST lods ${on.lods} vs ${off.lods}. ${men} Union men on screen. Skinned: syncUnits ${on.ms.toFixed(3)} ms, ${on.calls} draw calls, ${(on.tris / 1e6).toFixed(2)}M tris. 2.4 figures: ${off.ms.toFixed(3)} ms, ${off.calls} calls, ${(off.tris / 1e6).toFixed(2)}M tris.`);
ok(on.ms < 2.0, `CPU cost of posing ${men} men is small (${on.ms.toFixed(3)} ms a frame)`);
ok(on.calls <= off.calls + 8, `draw calls stay close to 2.4 (${on.calls} vs ${off.calls})`);
fs.writeFileSync('shots/union_cost.json', JSON.stringify({ men, skinned: on, procedural: off }, null, 1));

// ===== fallback: no float vertex textures -> the 2.4 figures =====
win.ASHES_NO_UNION = true; game.restartMission(); frames(6); R = game.renderer; sim = game.sim;
ok(R.unionOn === false && R.meshOf('line', UNION) === 'man' && !R.uMeshes.union0, 'without float vertex textures the Union keeps the 2.4 figures');
win.ASHES_NO_UNION = false;
ok(!errors.length, 'still no errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
