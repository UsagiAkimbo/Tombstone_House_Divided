// Selection panel test (4.3). The live 4.2 crashed in the HUD frame when the selection panel drew a squad whose last man
// had just died (or whose homesteaders had just founded a town): the squad keeps an empty member list until the next
// logic step removes it, and the panel read e.m[0].max. This test reproduces that window, then selects every kind of
// thing the panel can show (every role in every tier, for the player and a rival; every building, built and going up,
// with queues, research, trains, scientists, monuments and garrisons; notables; ground; mixed groups) and checks that the
// panel draws each one without an error. Last, a seeded Free Play Virginia game (seed 818711, the crash report's) runs
// past 870 s with the player played by the computer, selecting squads and buildings all the while.
// Usage: npm run test:selpanel (needs xvfb).
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { ROLES, BUILDINGS } from '../src/data.js';
import { UNIT_TIERS } from '../src/techtree.js';
import { NOTABLES } from '../src/notables.js';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/' });
const win = dom.window;
for (const k of ['Float32Array','Float64Array','Int8Array','Int16Array','Int32Array','Uint8Array','Uint16Array','Uint32Array','Uint8ClampedArray','ArrayBuffer','DataView','Array','Object']) win[k] = globalThis[k];
Object.defineProperty(win, 'innerWidth', { value: W }); Object.defineProperty(win, 'innerHeight', { value: H });
Object.defineProperty(win, 'devicePixelRatio', { value: 1 });
win.localStorage.setItem('blacknoon.settings', JSON.stringify({ quality: 'low', dynRes: false, shake: false }));
let gl = null;
const errors = [];
win.console.error = (...a) => { errors.push(a.map(String).join(' ')); };
win.console.warn = (...a) => { const s = a.map(String).join(' '); if (!/extension|precision/i.test(s)) errors.push('WARN ' + s); };
const ctx2d = () => new Proxy({}, { get: (t, k) => k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : k === 'canvas' ? null : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
win.HTMLCanvasElement.prototype.getContext = function (type, attrs) {
  if (type === '2d') return ctx2d();
  if (type === 'webgl2') return null;
  if (type === 'webgl' || type === 'experimental-webgl') {
    if (!gl) gl = createGL(W, H, Object.assign({ preserveDrawingBuffer: true }, attrs || {}));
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
Object.defineProperty(win.navigator, 'getGamepads', { value: () => [null, null, null, null] });
const code = fs.readFileSync(process.env.GAME_JS || 'web/game.js', 'utf8'); // GAME_JS: test an older build
try { win.eval(code); } catch (e) { console.log('EVAL ERR', e.stack); process.exit(1); }
win.document.dispatchEvent(new win.Event('DOMContentLoaded'));
win.dispatchEvent(new win.Event('DOMContentLoaded'));
const game = win.game; if (!game) { console.log('no game', errors); process.exit(1); }
const doc = win.document;
const frameErrs = [];
function frames(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { now += dt * 1000; const q = rafQ; rafQ = []; for (const f of q) { try { f(now); } catch (e) { frameErrs.push(e.stack); } } } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const crashShown = () => !!game.crashed;
const crashMsg = () => { const e = doc.getElementById('crash'); return e ? e.textContent.replace(/\s+/g, ' ').slice(0, 300) : ''; };

game.startFreePlay({ seed: 818711, size: 'state', state: 'VA' }); frames(6);
let ui = game.ui, sim = game.sim, P = sim.player;
ok(sim.fp && sim.fp.state === 'VA', 'Free Play Virginia (seed 818711) started');
const home = sim.bById.get(sim.factions[P].capital) || sim.buildings.find(b => b.f === P);
const rival = sim.civSlots().find(i => i !== P && sim.factions[i] && sim.factions[i].alive);
// draw the panel for one selection; returns the error, or null
const panel = (ids, label) => {
  ui.sel.clear(); for (const id of ids) ui.sel.add(id); ui.selHtml = null; ui._selErr = 0; const ne = errors.length;
  try { ui.renderSel(); } catch (e) { return `${label}: ${e.message}`; }
  if (errors.length > ne) { const m = errors.splice(ne).join(' '); return `${label}: ${m.slice(0, 400)}`; }
  const h = doc.getElementById('selinfo').innerHTML;
  if (!h || /undefined|NaN/.test(h)) return `${label}: panel shows ${h ? 'undefined/NaN' : 'nothing'}`;
  return null;
};
const bad = [];
const spot = (k) => { const a = k * 2.399, r = 22 + (k % 9) * 4; return { x: home.x + Math.cos(a) * r, z: home.z + Math.sin(a) * r }; };
let k = 0;

// ---- 1. the 4.2 crash: a selected squad whose last man just died, before the next step removes it ----
{
  const p = spot(k++); const s = sim.spawnSquad(P, 'line', p.x, p.z);
  for (const m of [...s.m]) sim.damageMember(s, m, 1e6, null);
  ok(s.m.length === 0 && !!sim.sqById.get(s.id), 'a wiped-out squad stays in the game until the next step (the 4.2 crash window)');
  ui.sel.clear(); ui.sel.add(s.id); ui.selHtml = null;
  let err = null; try { ui.renderSel(); } catch (e) { err = e.message; }
  ok(!err, `the panel draws a selected squad with no men left without an error${err ? ` (${err})` : ''}`);
  try { ui.frame(1 / 30); } catch (e) { err = e.message; }
  ok(!ui.sel.has(s.id), 'the HUD frame drops a squad with no men left from the selection');
  // homesteaders that have just founded a town empty out the same way
  const h = sim.spawnSquad(P, Object.keys(ROLES).find(r => ROLES[r].homestead) || 'line', p.x + 4, p.z);
  h.settled = true; h.m.length = 0; ui.sel.clear(); ui.sel.add(h.id); ui.selHtml = null;
  err = null; try { ui.frame(1 / 30); ui.renderSel(); } catch (e) { err = e.message; }
  ok(!err && !ui.sel.has(h.id), `settled homesteaders leave the selection without an error${err ? ` (${err})` : ''}`);
  // a mixed group with one empty squad in it
  const a = sim.spawnSquad(P, 'line', p.x - 4, p.z), b = sim.spawnSquad(P, 'sharp', p.x - 8, p.z);
  b.m.length = 0; err = panel([a.id, b.id], 'mixed group with an empty squad');
  ok(!err, `a group with an empty squad in it draws${err ? ` (${err})` : ''}`);
  frames(4);
}

// ---- 2. every role, every tier, the player's and a rival's ----
const roles = Object.keys(ROLES);
let nRole = 0;
for (const f of [P, rival]) for (const role of roles) {
  const tiers = UNIT_TIERS[role] ? [0, 1, 2, 3] : [0];
  for (const t of tiers) {
    const p = spot(k++); const s = sim.spawnSquad(f, role, p.x, p.z);
    if (t) s.tier = t; else delete s.tier;
    s.supp = (k * 37) % 100; s.coverV = (k % 3) * 0.8; s.vet = k % 5; s.acd = k % 2 ? 4 : 0;
    const e = panel([s.id], `${f === P ? 'your' : 'rival'} ${role} tier ${t}`); if (e) bad.push(e); nRole++;
    // hurt, then down to its last man
    s.m[0].hp *= 0.4; if (s.m.length > 1) s.m.length = 1;
    const e2 = panel([s.id], `${f === P ? 'your' : 'rival'} ${role} tier ${t}, one man left`); if (e2) bad.push(e2);
  }
}
ok(!bad.length, `every role in every tier draws in the panel (${nRole} squads, player and rival)${bad.length ? ': ' + bad.slice(0, 6).join(' | ') : ''}`);
// a squad led by a notable, a worker at work, a freedman
{
  bad.length = 0;
  const p = spot(k++);
  for (const nk of Object.keys(NOTABLES)) { const s = sim.spawnSquad(P, 'line', p.x, p.z); s.nbk = nk; s.nb = 987654; const e = panel([s.id], `notable ${nk}`); if (e) bad.push(e); }
  const w = sim.spawnSquad(P, 'worker', p.x + 3, p.z); sim.markFreed && sim.markFreed(w); w.order = { type: 'gather', node: 0 };
  const e = panel([w.id], 'freed worker gathering'); if (e) bad.push(e);
  ok(!bad.length, `notable-led squads and a freed worker draw${bad.length ? ': ' + bad.join(' | ') : ''}`);
}

// ---- 3. every building, built and going up, the player's and a rival's ----
bad.length = 0; let nB = 0;
const trainable = roles.filter(r => ROLES[r].time > 0);
for (const f of [P, rival]) for (const type of Object.keys(BUILDINGS)) for (const built of [true, false]) {
  const p = spot(k++); let b;
  try { b = sim.placeBuilding(f, type, p.x, p.z, built); } catch (e) { bad.push(`place ${type}: ${e.message}`); continue; }
  const e = panel([b.id], `${f === P ? 'your' : 'rival'} ${type}${built ? '' : ' going up'}`); if (e) bad.push(e); nB++;
  if (built && f === P) { // with a queue, research, a train, a scientist
    b.queue = trainable.slice((k % 5) * 3, (k % 5) * 3 + 3).map(role => ({ role, t: 1 })); b.research = { id: 'era', t: 3, time: 10 };
    b.trainBuild = { t: 2, time: 10 }; b.sciName = 'Maria Mitchell'; b.sci = 0.5; b.tb = b.tb || { m: 1.1, res: 'food', notes: [['river', 0.1]] };
    const e2 = panel([b.id], `your busy ${type}`); if (e2) bad.push(e2);
  }
}
// every role in a queue (the queue shows each role's icon, name and time)
{ const p = spot(k++); const b = sim.placeBuilding(P, 'barracks' in BUILDINGS ? 'barracks' : Object.keys(BUILDINGS)[0], p.x, p.z, true);
  b.queue = roles.map(role => ({ role, t: 0 })); const e = panel([b.id], 'a queue of every role'); if (e) bad.push(e); }
ok(!bad.length, `every building draws in the panel, built and going up, busy or not (${nB} buildings)${bad.length ? ': ' + bad.slice(0, 6).join(' | ') : ''}`);

// ---- 4. garrisons: the building and the squad inside ----
{
  bad.length = 0; let n = 0;
  for (const b of [...sim.buildings]) {
    if (b.f !== P || !sim.garDef(b)) continue;
    const s = sim.spawnSquad(P, 'line', b.x + b.r + 2, b.z);
    if (sim.canGarrison(s, b) && sim.enterGarrison(s, b)) { n++; for (const id of [b.id, s.id]) { const e = panel([id], `garrison ${b.type}`); if (e) bad.push(e); } }
    if (n >= 12) break;
  }
  ok(n > 0 && !bad.length, `garrisoned buildings and the squads in them draw (${n} garrisons)${bad.length ? ': ' + bad.join(' | ') : ''}`);
}

// ---- 5. ground (nothing selected), a big mixed group, ids that are gone ----
{
  ui.sel.clear(); ui.groundInfo = { x: home.x + 30, z: home.z + 30 }; ui.selHtml = null;
  let err = null; try { ui.renderSel(); } catch (e) { err = e.message; } ok(!err, 'the ground panel draws');
  ui.groundInfo = null;
  const all = [...sim.squads.slice(0, 60).map(s => s.id), ...sim.buildings.slice(0, 20).map(b => b.id), 99999999];
  const e = panel(all, 'mixed group of squads, buildings and a gone id'); ok(!e, `a mixed group with buildings and a gone id draws${e ? ` (${e})` : ''}`);
}
ok(!frameErrs.length && !crashShown(), `no frame errors and no crash screen while drawing every selection${frameErrs.length ? ': ' + frameErrs[0].split('\n')[0] : ''}`);

// ---- 6. the crash report's game: Free Play Virginia, seed 818711, played by the computer past 870 s ----
game.startFreePlay({ seed: 818711, size: 'state', state: 'VA' }); frames(4);
ui = game.ui; sim = game.sim; P = sim.player; sim.autoPlayer = true;
const rnd = game.renderer, keepFrame = rnd.frame; rnd.frame = () => {}; // the renderer is tested elsewhere; this run is about the HUD
frameErrs.length = 0;
let pick = 0, picks = 0, emptyDrawn = 0;
const t0 = Date.now();
while (sim.t < 900 && !sim.outcome && !frameErrs.length && !game.crashed && Date.now() - t0 < 900000) {
  // keep something selected: the squads that are fighting first (the ones that die), then anything of ours
  if (!ui.sel.size || pick++ % 30 === 0) {
    const mine = sim.squads.filter(s => s.f === P), hot = mine.filter(s => s.lastHit > sim.t - 2);
    const pool = hot.length ? hot : mine.length ? mine : sim.buildings.filter(b => b.f === P);
    ui.sel.clear(); if (pool.length) { ui.sel.add(pool[(pick * 7) % pool.length].id); picks++; }
    if (pick % 5 === 0) for (const s of hot.slice(0, 8)) ui.sel.add(s.id);
  }
  const before = [...ui.sel].filter(id => sim.sqById.get(id));
  frames(1, 1 / 60); // 60 frames a second, as in the browser: the logic ticks every third of 0.1 s, the HUD every 0.2 s
  for (const id of before) { const e = sim.sqById.get(id); if (!e || !e.m.length) emptyDrawn++; }
}
rnd.frame = keepFrame;
ok(sim.t >= 870 || !!sim.outcome, `Free Play Virginia seed 818711 ran to ${Math.floor(sim.t)} s with the computer playing you${sim.outcome ? ` (game ended: ${sim.outcome.result})` : ''}`);
ok(!frameErrs.length && !crashShown(), `no frame error in that game (${picks} selections, ${emptyDrawn} selected squads wiped out while selected)${frameErrs.length ? ': ' + frameErrs[0].split('\n').slice(0, 2).join(' ') : ''}${game.crashed ? ' crash screen: ' + crashMsg() : ''}`);

const real = errors.filter(e => !/THREE\.|WebGL|extension|GL_|precision/i.test(e));
ok(!real.length, `no console errors${real.length ? ': ' + real.slice(0, 3).join(' | ') : ''}`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
