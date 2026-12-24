// Field works in the browser (2.7): right-click garrisons through the real input code, the garrison cursor, Leave and
// Unload on the command card, the floor plan in the selection panel, laying a berm with two clicks (ghost segments),
// the journal's Works bookmark and Shift+Click on a tower, fort and berm, the new models drawn, and their cost.
// Usage: npm run test:works (needs xvfb).

import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { ROLES } from '../src/data.js';
import { PNG } from 'pngjs';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'medium';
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

Object.defineProperty(win.navigator, 'getGamepads', { value: () => [null, null, null, null] });
const code = fs.readFileSync('web/game.js', 'utf8');
try { win.eval(code); } catch (e) { console.log('EVAL ERR', e.stack); process.exit(1); }
win.document.dispatchEvent(new win.Event('DOMContentLoaded'));
win.dispatchEvent(new win.Event('DOMContentLoaded'));
const game = win.game; if (!game) { console.log('no game', errors); process.exit(1); }
const doc = win.document, $ = (id) => doc.getElementById(id);
function frames(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { now += dt * 1000; const q = rafQ; rafQ = []; for (const f of q) { try { f(now); } catch (e) { errors.push('FRAME ' + e.stack); } } } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
frames(2);
game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
const sim = game.sim, ui = game.ui, R = game.renderer, P = sim.player, home = sim.bById.get(sim.factions[P].capital);
if (game.tut) game.tut.enabled = false;
sim.updateVision = function () { this.vis.fill(1); this.explored.fill(1); }; sim.updateVision();
const cx = home.x + 30, cz = home.z + 6;
for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 34) { n.amt = 0; R.removeTree(n.id); }
sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 34 || p.dyn);
sim.rebuildGrids(); R.refreshProps();
const tw = sim.placeBuilding(P, 'tower', cx - 10, cz + 4, true); tw.rot = 0; sim.rebuildGrids();
R.lookAt(tw.x, tw.z + 6, true); R.cam.tdist = R.cam.dist = 40; R.cam.tyaw = R.cam.yaw = 0; frames(4);
const sq = sim.squads.find(s => s.f === P && s.role === 'line');
sq.x = tw.x + 8; sq.z = tw.z + 8; for (const m of sq.m) { m.x = sq.x; m.z = sq.z; } sq.order = { type: 'idle' }; sq.path = null;
const scr = (x, z, y = 1) => R.project(x, R.heightAt(x, z) + y, z);
const mouse = (type, x, z, button = 0, shift = false, y = 1) => { const p = scr(x, z, y); const ev = new win.MouseEvent(type, { bubbles: true, clientX: p.x, clientY: p.y, button, shiftKey: shift });
  if (type === 'mouseup') win.dispatchEvent(ev); else R.canvas.dispatchEvent(ev); };
const move = (x, z, y = 1) => { const p = scr(x, z, y); R.canvas.dispatchEvent(new win.MouseEvent('mousemove', { bubbles: true, clientX: p.x, clientY: p.y })); };
// ---- garrison by right-click ----
ui.sel.clear(); ui.sel.add(sq.id); ui.cardDirty = true; frames(2);
move(tw.x, tw.z, 2); frames(6);
ok(ui.curKind === 'garrison', `the cursor over your own watchtower with infantry selected says garrison (${ui.curKind})`);
mouse('mousedown', tw.x, tw.z, 2, false, 2); mouse('mouseup', tw.x, tw.z, 2, false, 2);
ok(sq.order.type === 'garrison', 'right-click sends the company to the door');
for (let i = 0; i < 200 && !sq.gar; i++) frames(3);
ok(sq.gar === tw.id, 'they walk in by the door');
frames(60); // 4.0: the tick lands a frame later, so give the climb two seconds
const ups = sq.m.filter(m => m.gy > 5).length; ok(ups >= 1, `some climb to the platform (${ups} up top)`);
ui.cardDirty = true; frames(2);
const lbl = () => [...$('card').querySelectorAll('.lbl')].map(e => e.textContent);
ok(lbl().includes('Leave'), 'the squad card has Leave');
ok(/In the Watchtower/.test($('selinfo').textContent), `the panel says where the men are (${$('selinfo').textContent.replace(/\s+/g, ' ').slice(0, 120)})`);
ui.sel.clear(); ui.sel.add(tw.id); ui.cardDirty = true; frames(8);
const dots = $('selinfo').querySelectorAll('.garplan .gp').length, on = $('selinfo').querySelectorAll('.garplan .gp.on, .garplan .gp.mv').length;
ok(dots === 12 && on === 6, `the tower's floor plan: 12 posts, 6 manned (${dots}, ${on})`);
ok(/Ground floor/.test($('selinfo').textContent) && /Platform/.test($('selinfo').textContent), 'and its counts per floor');
ok(lbl().includes('Unload'), 'the tower card has Unload');
ui.onKey({ key: 'u', target: null, preventDefault() {} }, true); frames(2);
ok(!sq.gar && sim.garMen(tw) === 0, 'U (Unload) brings them out');
// ---- Shift+Click: the journal ----
mouse('mousedown', tw.x, tw.z, 0, true, 2); mouse('mouseup', tw.x, tw.z, 0, true, 2); frames(2);
const J = game.journal, jel = $('journal');
ok(J.open && J.cur === 'tower' && /stands at 100%/.test(jel.textContent), 'Shift+Click on the tower opens its journal entry with a note on this tower');
ok(jel.querySelectorAll('.jtab').length === 7 && [...jel.querySelectorAll('.jtab')].some(b => b.textContent === 'Works'), 'the Works bookmark is there');
J.setTab('works'); frames(1);
ok(['berm', 'tower', 'fort', 'garrison', 'shelling', 'magazine'].every(id => jel.querySelector(`[data-jent="${id}"]`)), 'Works holds berm, tower, fort, garrisons, shellfire and the magazine');
J.close(); frames(2);
// ---- laying a berm with two clicks ----
const wk = sim.squads.find(s => s.f === P && s.role === 'worker'); sim.factions[P].res.wood += 400;
wk.x = cx; wk.z = cz - 12; for (const m of wk.m) { m.x = wk.x; m.z = wk.z; } wk.order = { type: 'idle' };
ui.sel.clear(); ui.sel.add(wk.id); ui.setMode('build', 'berm'); frames(2);
const wood0 = sim.factions[P].res.wood;
// 3.1: laid 4 m further east than in 2.7, clear of the river bank on the Mississippi map (picks on the slope fell short)
move(cx - 2, cz - 6); frames(2); mouse('mousedown', cx - 2, cz - 6); frames(2);
ok(!!ui.lineStart && !sim.buildings.some(b => b.type === 'berm'), 'the first click sets where the berm starts');
move(cx + 12, cz - 6); frames(3);
ok(R.ghostLine && R.ghostLine.visible && R.ghostLine.count >= 5, `ghost stretches follow the cursor (${R.ghostLine && R.ghostLine.count})`);
mouse('mousedown', cx + 12, cz - 6); frames(2);
const berms = sim.buildings.filter(b => b.type === 'berm');
ok(berms.length >= 5 && Math.abs(wood0 - sim.factions[P].res.wood - berms.length * 10) < 3, `the second click lays it out (${berms.length} stretches, ${Math.round(wood0 - sim.factions[P].res.wood)} timber)`);
ok(!ui.mode && !(R.ghostLine && R.ghostLine.visible), 'and the build mode ends');
ok(wk.order.type === 'build', 'the worker goes to raise it');
for (const b of berms) sim.completeBuilding(b); frames(4);
R.lookAt(cx + 5, cz - 6, true); R.cam.tdist = R.cam.dist = 26; frames(6);
ok(Object.keys(R.bMeshes).some(k => k.startsWith('berm#') && R.bMeshes[k].count > 0), 'berms are drawn');
mouse('mousedown', berms[2].x, berms[2].z, 0, true, 0.6); mouse('mouseup', berms[2].x, berms[2].z, 0, true, 0.6); frames(2);
ok(J.open && J.cur === 'berm' && /runs east to west|runs west to east/.test(jel.textContent), `Shift+Click on a berm: its entry, and which way it runs`);
J.close(); frames(2);
// ---- fences and walls from Blender ----
for (let i = 0; i < 5; i++) sim.props.push({ x: cx - 18 + i * 2.4, z: cz - 14, rot: 0, type: 1, hp: i === 2 ? 2 : 3 });
for (let i = 0; i < 5; i++) sim.props.push({ x: cx - 20, z: cz - 10 + i * 2.4, rot: Math.PI / 2, type: 0, hp: 1 });
sim.rebuildGrids(); R.refreshProps(); R.lookAt(cx - 16, cz - 10, true); R.cam.tdist = R.cam.dist = 24; frames(6);
const kit = R.kitMeshes.map(l => l.reduce((a, m) => a + m.count, 0));
ok(kit[0] >= 5 && kit[1] >= 4 && kit[2] >= 1, `worm fence, whole walls and the broken one drawn from the Blender kit (${kit.join('/')})`);
R.cam.tdist = R.cam.dist = 170; frames(6);
const lods = R.kitMeshes.map(l => l.map(m => m.count).join(':')).join(' ');
ok(R.kitMeshes.every(l => l[0].count === 0), `far away they use the lighter LODs (${lods})`);
// ---- a garrisoned fort fights; cost ----
const fb = sim.placeBuilding(P, 'fort', cx + 8, cz + 6, true); fb.rot = 0; sim.rebuildGrids();
for (let i = 0; i < 3; i++) { const s = sim.spawnSquad(P, 'line', fb.x, fb.z + 8); sim.enterGarrison(s, fb); }
sim.war[P][1] = sim.war[1][P] = true;
const en = []; for (let i = 0; i < 3; i++) { const e = sim.spawnSquad(1, 'line', fb.x + 22, fb.z - 8 + i * 8); e.order = { type: 'hold' }; en.push(e); }
const hp0 = en.reduce((a, e) => a + e.m.reduce((b, m) => b + m.hp, 0), 0);
R.lookAt(fb.x, fb.z, true); R.cam.tdist = R.cam.dist = 60; frames(4);
const c0 = R.stats().calls;
for (let i = 0; i < 150; i++) frames(1);
const hp1 = en.reduce((a, e) => a + e.m.reduce((b, m) => b + m.hp, 0), 0);
ok(hp1 < hp0, `the fort's garrison fires on the enemy to the east (${Math.round(hp0 - hp1)} damage in 5 s)`);
const east = sim.squads.filter(s => s.gar === fb.id).flatMap(s => s.m).filter(m => { const p = sim.garDef(fb).posts[m.post]; return p && p.dx > 0.5; }).length;
ok(east >= 5, `men took the east fire step and bastions (${east})`);
ok(R.stats().calls - c0 < 12, `draw calls with the garrisoned fort, tower and berms: ${R.stats().calls} (was ${c0} before the fight)`);
console.log('errors', errors.length); for (const e of errors.slice(0, 8)) console.log('  ', e.slice(0, 300));
ok(errors.length === 0, 'no errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
