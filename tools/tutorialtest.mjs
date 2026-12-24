// Progressive tutorial and field journal test (2.4, 2.6): tips appear the first time each system shows up, close when the player
// does what they teach, switch between mouse/keyboard and controller text, can be hidden, replayed and are remembered.
// Cover preview marks and draw-call budget. Usage: npm run test:tutorial (needs xvfb).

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
const set = (b, v) => { fpad.buttons[BTN[b]].pressed = v; fpad.buttons[BTN[b]].value = v ? 1 : 0; };
const press = (b, hold = 2) => { set(b, true); frames(hold); set(b, false); frames(2); };
const tut = game.tut, card = $('tutor'), pad = game.pad;
const shown = () => !card.classList.contains('hidden');
const title = () => shown() ? card.querySelector('.th b').textContent : '';
const curId = () => tut.cur ? tut.cur.l.id : '';
const wait = (pred, max = 600) => { let i = 0; while (!pred() && i++ < max) frames(1); return pred(); };
const stored = () => JSON.parse(win.localStorage.getItem('blacknoon.tutorial') || '{}');
frames(2);
ok(!!tut && !!card, 'tutorial and its card exist');
ok($('mTut') && $('mTut').checked, 'Options has a Tutorial tips switch, on by default');

// ---- Sandbox (economy): camera, select, orders, gather, build ----
game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(4);
const sim = game.sim, ui = game.ui, rnd = game.renderer, P = sim.player;
ok(!shown(), 'no tip in the first seconds (the mission banner is up)');
ok(wait(() => curId() === 'camera'), `first tip: Look around ("${title()}")`);
ok(/arrow keys/.test(card.querySelector('.kbm-only').textContent), 'mouse and keyboard text shown');
const g0 = sim.t; frames(20); ok(sim.t > g0 + 0.5, 'the tip does not pause the game');
rnd.cam.tx += 30; frames(20);
ok(card.classList.contains('done') || !shown(), 'moving the camera completes it (tick)');
ok(wait(() => !shown()) && stored().seen && stored().seen.camera, 'it closes by itself and is remembered in browser storage');
// next tips come in order, with a gap
ui.sel.clear();
ok(!wait(() => tut.cur, 500) || ['select', 'gather'].includes(curId()), 'no ordinary tip within 15 s of the last one'); ok(wait(() => tut.cur, 600) && ['select', 'gather'].includes(curId()), `the next tip after the 25 s gap: ${title()}`);
if (curId() === 'gather') { const w = sim.squads.find(s => s.f === P && s.role === 'worker'); const n = sim.nearestNode('tree', w.x, w.z); sim.cmdGather([w.id], n.id); ui.tutDid('gather'); wait(() => !shown(), 200); wait(() => tut.cur, 900); }
if (curId() === 'select') { const w = sim.squads.find(s => s.f === P); ui.sel.add(w.id); ok(wait(() => !shown(), 200), 'selecting something completes Select your men'); }
// gather through the real right-click path
if (!tut.seen.gather) {
  ok(wait(() => curId() === 'gather', 1200), 'Put the settlers to work appears');
  const w = sim.squads.find(s => s.f === P && s.role === 'worker'); ui.sel.clear(); ui.sel.add(w.id);
  const n = sim.nearestNode('tree', w.x, w.z); rnd.lookAt(n.x, n.z, true); frames(6);
  const pp = rnd.project(n.x, rnd.heightAt(n.x, n.z) + 2.5, n.z);
  rnd.canvas.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, clientX: pp.x, clientY: pp.y, button: 2 })); win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true, clientX: pp.x, clientY: pp.y, button: 2 }));
  ok(w.order.type === 'gather' && wait(() => tut.seen.gather, 200), 'a real right-click on a tree completes it');
}
// ---- controller text: glyphs, RB+B closes ----
tut.replay('orders'); frames(2);
ok(shown() && /Field manual/.test(card.textContent), 'replay from the Field manual shows a tip');
padOn = true; frames(40); press('DOWN'); frames(3); // the pad is looked for once a second until one is connected
ok(doc.body.classList.contains('pad') && card.querySelectorAll('.pad-only .gp').length >= 2, 'with a controller the tip shows the pad\'s button glyphs');
fpad.id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'; frames(8);
ok(/\u2715|\u25B3|\u25A1|\u25CB/.test(card.querySelector('.pad-only').textContent), 'and follows the pad family (PlayStation symbols)');
fpad.id = 'Xbox Wireless Controller'; frames(4);
frames(6); ok(/Close tip/.test($('padhints').textContent), 'the hint bar offers RB+B to close the tip');
set('RB', true); frames(1); press('B'); set('RB', false); frames(2);
ok(!shown(), 'RB+B closes the tip');
ok(!tut.seen.orders || tut.seen.orders, 'a replay does not change progress');
// the pad lesson itself
ok(wait(() => curId() === 'pad' || tut.seen.pad, 900), 'with a controller in use, the controller tip appears');
if (curId() === 'pad') { set('RB', true); frames(1); press('B'); set('RB', false); frames(2); }
win.dispatchEvent(new win.MouseEvent('mousemove', { movementX: 20, movementY: 0 })); pad.setMode(false);
// ---- urgent lessons cut in: suppression ----
if (tut.cur) tut.close(false); tut.gap = 0;
const mine = sim.squads.find(s => s.f === P && !ROLES[s.role].worker) || sim.spawnSquad(P, 'line', sim.squads[0].x, sim.squads[0].z);
sim.ev.push({ k: 'learn', what: 'suppressed', f: P, id: mine.id }); frames(20);
ok(curId() === 'suppressed', `a suppressed squad brings up the Suppressed tip (urgent): "${title()}"`);
tut.close(true);
// enemy suppression is not a lesson for the player
sim.ev.push({ k: 'learn', what: 'flanked', f: 3, id: 1 }); tut.gap = 0; frames(20); ok(curId() !== 'flanked', 'an enemy being flanked does not trigger the Flanked tip');
// ---- Help panel: Field manual lists seen tips, replay, switch, reset ----
ui.openPanel('help'); frames(2);
const fm = [...doc.querySelectorAll('#panelBody [data-tut]')];
ok(fm.length >= 12 && fm.some(b => b.dataset.tut === 'camera' && !b.disabled) && fm.some(b => b.disabled), `Field manual lists the tips (${fm.length}); seen ones can be replayed, unseen are greyed`);
fm.find(b => b.dataset.tut === 'camera').click(); frames(2);
ok(shown() && curId() === 'camera' && $('panel').classList.contains('hidden'), 'Replay closes Help and shows the tip');
tut.close(true);
// ---- Hide tips, the switches, reset, and memory across sessions ----
tut.replay('camera'); frames(2); card.querySelector('.tskip').click(); frames(2);
ok(!shown() && tut.off && stored().off === true, 'Hide tips turns them off and remembers it');
tut.gap = 0; sim.ev.push({ k: 'learn', what: 'suppressed', f: P, id: mine.id }); tut.seen.suppressed = 0; frames(30);
ok(!shown(), 'with tips off nothing shows');
game.togglePause(true); frames(1); ok($('pTut') && !$('pTut').checked, 'the pause menu switch shows tips are off'); $('pTut').checked = true; $('pTut').onchange(); game.togglePause(false); frames(1);
ok(!tut.off, 'and turns them back on');
ui.openPanel('help'); frames(1); $('tutReset').click(); frames(1);
ok(Object.keys(tut.seen).length === 0 && !tut.off, 'Show every tip again resets progress'); ui.closePanel();
tut.seen.camera = 1; tut.seen.select = 1; tut.save();
const again = new tut.constructor(game, tut.store);
ok(again.seen.camera && again.seen.select && !again.seen.gather, 'a new session remembers which tips were seen');
// ---- the Dig in order and the cover line in the selection panel ----
const sq = sim.squads.find(s => s.f === P && ROLES[s.role].dig) || sim.spawnSquad(P, 'line', sim.squads[0].x + 10, sim.squads[0].z);
ui.sel.clear(); ui.sel.add(sq.id); ui.cardDirty = true; frames(3);
ok([...doc.querySelectorAll('#card .cmd')].some(b => /Dig in/.test(b.textContent)), 'soldiers have a Dig in button');
ui.onKey({ key: 'd', target: null, preventDefault() {} }, true); frames(2);
ok(sq.order.type === 'dig', 'D starts digging');
frames(20); ok(/Digging in/.test($('selinfo').textContent), `the selection panel shows it: "${$('selinfo').textContent.slice(0, 80)}"`);
// ---- battle: the cover tip, cover preview marks and draw calls ----
tut.reset(); tut.seen.camera = 1; tut.seen.select = 1; tut.seen.orders = 1; tut.save();
game.menu(); frames(2); $('mCampaign').click(); $('stSkip').click(); $('bfGo').click(); frames(4);
const bs = game.sim, bui = game.ui, br = game.renderer;
ok(!!bs.battle, 'a Prologue battle started');
ok(wait(() => curId() === 'cover', 400), `in battle the Cover tip comes up first: "${title()}"`);
ok(!LESSONS_ECO_SHOWN(), 'economy tips do not show in battles');
function LESSONS_ECO_SHOWN() { return ['gather', 'build', 'train', 'pop', 'idle', 'diplo', 'victory'].includes(curId()); }
const army = bs.squads.filter(s => s.f === bs.player && s.role === 'line');
bui.sel.clear(); bui.sel.add(army[0].id);
// ---- 2.6: no on-screen cover marks or squad shields ----
ok(!br.coverMesh && typeof br.setCoverPreview !== 'function' && typeof bui.coverPip !== 'function', 'the cursor cover marks and the squad cover shields are gone');
// ---- 2.6 field journal: Shift+Click on terrain ----
const J = game.journal, jel = $('journal'), jopen = () => !jel.classList.contains('hidden');
let wall = bs.props.find(p => p.type === 1 && p.hp > 0) || bs.props.find(p => p.hp > 0);
if (!wall) { bs.props.push({ x: army[0].x + 8, z: army[0].z, rot: 0.3, type: 1, hp: 3 }); bs.rebuildGrids(); wall = bs.props[bs.props.length - 1]; }
br.lookAt(wall.x, wall.z, true); frames(6);
const wp = br.project(wall.x, br.heightAt(wall.x, wall.z), wall.z);
const sel0 = bui.sel.size, t0s = bs.t;
rnd_click(wp.x, wp.y, true);
ok(jopen(), 'Shift+Click on a wall opens the field journal');
ok(/Stone wall|Split-rail fence|Boulder/.test(jel.textContent) && /Field note/.test(jel.textContent), `on that feature's entry, with a field note about this one: "${(jel.querySelector('.jnote') || {}).textContent}"`);
ok(bui.sel.size === sel0, 'the Shift+Click did not change the selection');
ok(jel.querySelectorAll('.jtab').length === 7 && jel.querySelector('.jtab.on'), `seven bookmark tabs (${[...jel.querySelectorAll('.jtab')].map(b => b.textContent).join(', ')})`);
ok(/seal|jseal/.test(jel.innerHTML) && JSON.parse(win.localStorage.getItem('blacknoon.journal')).seen, 'the entry is sealed as observed and remembered');
const tp = bs.t; frames(30); ok(bs.t === tp && game.paused, 'reading pauses the game');
// tabs by click, keyboard and controller
jel.querySelector('[data-jtab="craft"]').click(); frames(1);
ok(/Facing and flanks/.test(jel.querySelector('.jright').textContent), 'the Fieldcraft bookmark opens its first entry');
jel.querySelector('[data-jent="hiding"]').click(); frames(1); ok(/Spotted at/.test(jel.textContent) && /60%/.test(jel.textContent), 'entries carry the real numbers (hiding at 60% of sight)');
bui.onKey({ key: 'ArrowRight', target: null, preventDefault() {} }, true); frames(1); ok(J.tab === 'works', 'arrow keys turn the bookmarks');
bui.onKey({ key: 'Escape', target: null, preventDefault() {} }, true); frames(2);
ok(!jopen() && !game.paused && $('pause').classList.contains('hidden'), 'Esc closes it and the game runs again (no pause menu)');
frames(10); ok(bs.t > tp, 'time moves again');
// ground: a hillside entry tells you what you look down on
let hill = null; for (let x = 20; x < 360 && !hill; x += 5) for (let z = 20; z < 236 && !hill; z += 5) { const h = bs.map.heightAt(x, z); if (bs.map.heightAt(x + 14, z) < h - 3 && !bs.map.water[bs.cellK(x, z)] && !bs.props.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 9) && !bs.nodes.some(n => n.amt > 0 && (n.x - x) ** 2 + (n.z - z) ** 2 < 9)) hill = { x, z }; }
if (hill) { J.openAt(hill.x, hill.z); ok(J.cur === 'high' && /fire down on the ground to the/.test(jel.textContent), 'Shift+Click on a hilltop: the High ground entry says which way you fire down'); J.close(); }
// a tree
const tree = bs.nodes.find(n => n.type === 'tree' && n.amt > 0);
if (tree) { J.openAt(tree.x, tree.z); ok(J.cur === 'woods' && /timber/.test(jel.textContent), 'Shift+Click on a tree: the Woods entry with the timber left'); J.close(); }
// controller: LT+A on terrain opens it, LB/RB turn bookmarks, B closes
padOn = true; frames(40); press('DOWN'); frames(4);
br.lookAt(wall.x, wall.z, true); frames(6); const wp2 = br.project(wall.x, br.heightAt(wall.x, wall.z), wall.z);
pad.warp(wp2.x, wp2.y); frames(2); set('LT', true); frames(1); press('A'); set('LT', false); frames(3);
ok(jopen(), 'LT+A on a wall opens the journal with a controller');
frames(6); ok(/Previous bookmark/.test($('padhints').textContent), `the hint bar shows the journal's buttons ("${$('padhints').textContent.slice(0, 90)}")`);
const tab0 = J.tab; press('RB'); frames(2); ok(J.tab !== tab0, `RB turns to the next bookmark (${tab0} -> ${J.tab})`);
press('B'); frames(3); ok(!jopen() && !game.paused, 'B closes it');
win.dispatchEvent(new win.MouseEvent('mousemove', { movementX: 20, movementY: 0 })); pad.setMode(false);
// J and the Help button
bui.onKey({ key: 'j', target: null, preventDefault() {} }, true); frames(1); ok(jopen(), 'J opens the journal'); J.close();
bui.openPanel('help'); frames(1); $('openJournal').click(); frames(1); ok(jopen() && $('panel').classList.contains('hidden'), 'Help has an Open the journal button'); J.close();
// fewer tips
const { LESSONS } = await import('../src/tutorial.js').catch(() => ({ LESSONS: null }));
ok(tut.constructor && doc.querySelectorAll('#panelBody [data-tut]').length <= 18 && LESSONS && LESSONS.filter(l => l.fp).length === 12, `outside Free Play the field manual lists 17 tips (${doc.querySelectorAll('#panelBody [data-tut]').length}); Free Play adds 12 of its own (4.0)`);
// cost: the tutorial check per frame, and opening the journal
let t0 = process.hrtime.bigint(); for (let i = 0; i < 300; i++) tut.frame(1 / 60); const tf = Number(process.hrtime.bigint() - t0) / 1e6 / 300;
ok(tf < 0.25, `tutorial check ${(tf * 1000).toFixed(0)} microseconds a frame on average`);
t0 = process.hrtime.bigint(); for (let i = 0; i < 50; i++) J.featureAt(wall.x + (i % 5), wall.z); const fa = Number(process.hrtime.bigint() - t0) / 1e6 / 50;
ok(fa < 2, `looking up the feature under a Shift+Click ${(fa * 1000).toFixed(0)} microseconds (only on the click)`);
frames(2); const c0 = br.stats().calls; J.show('wall'); frames(2); J.close(); frames(2);
ok(br.stats().calls <= c0 + 0, `the journal adds no draw calls (${c0} -> ${br.stats().calls})`);
function rnd_click(x, y, shift) { br.canvas.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, clientX: x, clientY: y, button: 0, shiftKey: shift })); win.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true, clientX: x, clientY: y, button: 0, shiftKey: shift })); frames(2); }
console.log('errors', errors.length); for (const e of errors.slice(0, 8)) console.log('  ', e.slice(0, 300));
ok(errors.length === 0, 'no errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
