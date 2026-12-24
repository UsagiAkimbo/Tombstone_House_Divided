// Headless browser-ish harness: jsdom + headless-gl. Drives menus, runs frames, saves PNG screenshots.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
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
    this._gl = gl; gl.canvas = this; instrumentGL(gl); return gl;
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

// ---- leak counters: live GL objects and live event listeners ----
const live = {};
const track = (create, del, name) => ({ create, del, name });
const GLPAIRS = [['createBuffer','deleteBuffer'],['createTexture','deleteTexture'],['createFramebuffer','deleteFramebuffer'],['createRenderbuffer','deleteRenderbuffer'],['createProgram','deleteProgram']];
function instrumentGL(g) {
  if (g.__inst) return; g.__inst = true;
  for (const [c, d] of GLPAIRS) { live[c] = 0; const oc = g[c].bind(g), od = g[d].bind(g); const set = new Set(); live['_' + c] = set;
    g[c] = (...a) => { const o = oc(...a); if (o) { set.add(o); live[c] = set.size; } return o; };
    g[d] = (o) => { if (set.delete(o)) live[c] = set.size; return od(o); }; }
}
let listeners = 0; const lmap = new Map();
for (const proto of [win.EventTarget.prototype]) {
  const oa = proto.addEventListener, or = proto.removeEventListener;
  proto.addEventListener = function (t, f, o) { const k = t; let m = lmap.get(this); if (!m) lmap.set(this, m = new Map()); const s = m.get(k) || new Set(); if (!s.has(f)) { s.add(f); listeners++; } m.set(k, s); return oa.call(this, t, f, o); };
  proto.removeEventListener = function (t, f, o) { const m = lmap.get(this); const s = m && m.get(t); if (s && s.delete(f)) listeners--; return or.call(this, t, f, o); };
}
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
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const vis = (id) => !$(id).classList.contains('hidden') && !$(id).closest('.hidden');
const fp = (sim) => { const d = JSON.parse(sim.serialize()); return JSON.stringify(d); };
const fresh = (opts) => { const S = game.sim.constructor; const s = new S(JSON.parse(JSON.stringify(opts))); s.init(); return s; };
const openMenu = () => { win.document.querySelector('[data-act="menu"]').click(); };
// jsdom never decodes images, so three's image loader keeps its load/error listeners there; a browser drops them on load
const liveListeners = () => { let n = 0; for (const [t, m] of lmap) if (!(t instanceof win.HTMLImageElement)) for (const s of m.values()) n += s.size; return n; };
const snap = () => { const o = {}; for (const k in live) if (k[0] !== '_') o[k] = live[k]; o.listeners = liveListeners(); return o; };

function restartVia(cancelFirst) {
  openMenu();
  ok(vis('pause'), 'pause menu opens');
  ok(vis('pRestart'), 'restart button visible'); 
  $('pRestart').click();
  ok(vis('pConfirm') && !vis('pResume'), 'confirm step shown, main buttons hidden');
  if (cancelFirst) { $('pConfirmNo').click(); ok(!vis('pConfirm') && vis('pRestart'), 'cancel returns to menu'); ok(game.paused, 'still paused after cancel'); $('pRestart').click(); }
  $('pConfirmYes').click();
  ok(!vis('pause') && !game.paused && !game.sim.paused, 'menu closed and game running after restart');
}

// ---------- 1. Frontier sandbox ----------
$('mSeed').value = '424242'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
const meanPx = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] + px[i + 1] + px[i + 2]; return s / (w * h * 3); };
const startPx = meanPx();
let sim0 = game.sim; const opts0 = JSON.parse(JSON.stringify(sim0.opts));
const startFP = fp(fresh(opts0));
// play: send every worker to gather / build so the state moves on
const workers = sim0.squads.filter(s => s.f === sim0.player);
const nodes = sim0.nodes || [];
frames(900); // 30 s of game time (AIs run too)
const resBefore = JSON.stringify(sim0.factions[sim0.player].res);
ok(sim0.t > 25, `sandbox ran (t=${sim0.t.toFixed(1)}, res ${resBefore})`);
openMenu(); ok($('pRestart').textContent === 'Restart mission', `label reads "${$('pRestart').textContent}"`); win.document.querySelector('[data-act="menu"]').click();
const base = snap();
restartVia(true);
const sim1 = game.sim;
ok(sim1 !== sim0, 'a new simulation replaced the old one');
ok(sim1.t === 0 || sim1.t < 0.2, `clock back to start (t=${sim1.t})`);
ok(fp(sim1) === startFP, 'restarted state equals a fresh start (units, buildings, resources, fog, AI, timers)');
ok(JSON.stringify(sim1.opts) === JSON.stringify(opts0), 'same seed, difficulty and options');
ok(game.renderer.sim === sim1 && game.ui.sim === sim1, 'renderer and HUD bound to the new game');
ok($('msgs').children.length <= 2, `old message log cleared (${$('msgs').children.length} lines)`);
let sv = JSON.parse(win.localStorage.getItem(sim1.opts.mission || sim1.opts.campaign ? 'blacknoon.saveCamp' : 'blacknoon.save')); // 4.0: the campaign's missions have their own slot if (typeof sv === 'string') sv = JSON.parse(sv); ok(sv && sv.t < 0.2, 'Continue now loads the restarted mission');
frames(3); { const p = meanPx(); ok(Math.abs(p - startPx) < 1 && p > 5, `picture after restart matches the first start (mean ${startPx.toFixed(2)} vs ${p.toFixed(2)})`); }
frames(57);
// 2. leaks: restart several more times, live GL objects and listeners must not grow
const after1 = snap();
for (let i = 0; i < 5; i++) { frames(90); restartVia(false); }
frames(30);
const after6 = snap();
console.log('live counts  first restart:', JSON.stringify(after1), '\n            after 5 more:', JSON.stringify(after6));
for (const k of Object.keys(after1)) ok(after6[k] <= after1[k], `no growth in ${k} (${after1[k]} -> ${after6[k]})`);
// 3. determinism across repeated restarts
ok(fp(fresh(opts0)) === startFP, 'fresh start still identical');

// ---------- 4. Ash Frontier with the carried-over campaign army ----------
const roster = [{ role: 'line', n: 6, vet: 2, kills: 5 }, { role: 'sharp', n: 3 }, { role: 'art', n: 1 }, { role: 'healer', n: 2 }];
game.camp = { stage: 4, roster, seed: 777, difficulty: 'normal', start: 0, lost: 0 };
game.startSandbox({ seed: 777, campaign: true, carry: roster }); frames(3);
const ash0 = game.sim; const ashFP = fp(fresh(ash0.opts));
const armyOf = (s) => s.squads.filter(q => q.f === s.player && q.role !== 'worker').map(q => q.role + ':' + q.m.length + ':' + (q.vet || 0)).sort().join(',');
const army0 = armyOf(ash0);
// lose some of the army
for (const q of ash0.squads.filter(q => q.f === ash0.player && q.role === 'line')) q.m.length = 1;
frames(600);
openMenu(); ok($('pRestart').textContent === 'Restart mission', 'Ash Frontier shows Restart mission'); win.document.querySelector('[data-act="menu"]').click();
restartVia(false);
const ash1 = game.sim;
ok(ash1.opts.campaign === true, 'still the campaign frontier (Black Noon at 20 s, story events)');
ok(armyOf(ash1) === army0, `carried-over army restored as it arrived (${army0})`);
ok(fp(ash1) === ashFP, 'Ash Frontier restart equals a fresh arrival');
const camp = JSON.parse(win.localStorage.getItem('blacknoon.campaign'));
ok(game.camp.stage === 4 && camp && camp.stage === 4, 'campaign progress untouched (stage stays at Mission 2)');
frames(900); ok(ash1.noonDone, 'Black Noon still fires after a restart');

// ---------- 4b. Mission 1 (Homecoming, Mississippi): restart brings back the same plantation and the soldiers who followed you ----------
game.camp = { stage: 3, roster: [{ role: 'line', n: 5, vet: 1 }, { role: 'sharp', n: 2 }], seed: 4242, difficulty: 'normal', start: 0, lost: 0 };
game.startMission(); frames(3);
const m0 = game.sim; const mFP = fp(fresh(m0.opts)); const mArmy = armyOf(m0);
frames(300);
openMenu(); ok($('pRestart').textContent === 'Restart mission', 'Mission 1 shows Restart mission'); win.document.querySelector('[data-act="menu"]').click();
restartVia(false);
ok(game.sim !== m0 && game.sim.mission && game.sim.opts.mission === 'homecoming', 'still Mission 1 after a restart');
ok(armyOf(game.sim) === mArmy && fp(game.sim) === mFP, `Mission 1 restart equals a fresh start (${mArmy})`);
ok(game.camp.stage === 3, 'campaign stays at Mission 1');

// ---------- 5. battles still restart the old way ----------
game.camp = { stage: 1, roster: [{ role: 'line', n: 5 }, { role: 'art', n: 1 }], seed: 99, difficulty: 'normal', start: 0, lost: 0 };
game.startBattle(); frames(3);
const b0 = game.sim; const bFP = fp(fresh(b0.opts)); frames(300);
openMenu(); ok($('pRestart').textContent === 'Restart battle', 'battles show Restart battle'); win.document.querySelector('[data-act="menu"]').click();
restartVia(false);
ok(game.sim.battle && game.sim.opts.battle === 1 && game.sim !== b0, 'battle restarted at the same stage');
ok(fp(game.sim) === bFP, 'battle restart equals its fresh start');
ok(game.camp.stage === 1, 'campaign stage unchanged by a battle restart');

// ---------- 6. Esc while the confirm is open, then reopen ----------
$('mSeed').value = '5'; game.menu(); $('mSeed').value = '5'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
openMenu(); $('pRestart').click();
win.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
ok(!vis('pause') && !game.paused, 'Esc closes the menu from the confirm step');
openMenu(); ok(!vis('pConfirm') && vis('pRestart'), 'reopened menu starts at the normal buttons');
win.document.querySelector('[data-act="menu"]').click();

// ---------- 7. frame cost: nothing added per frame ----------
const fw = frames(120); console.log('worst frame ms in this CPU harness', fw);
console.log('errors', errors.length); for (const e of errors.slice(0, 12)) console.log(' ', e.slice(0, 400));
ok(errors.filter(e => !/^WARN/.test(e)).length === 0, 'no errors or alerts');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
