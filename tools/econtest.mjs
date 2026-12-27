// Headless browser-ish harness: jsdom + headless-gl. Drives menus, runs frames, saves PNG screenshots.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { PNG } from 'pngjs';
import { ROLES } from '../src/data.js';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'low';
const plan = 'econ';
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
const doc = win.document, $ = (id) => doc.getElementById(id);
function frames(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { now += dt * 1000; const q = rafQ; rafQ = []; for (const f of q) { try { f(now); } catch (e) { errors.push('FRAME ' + e.stack); } } } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const symbols = new Set([...doc.querySelectorAll('#iconSprite symbol')].map(s => s.id));
const seenRefs = new Set(), missing = new Set();
const scan = (label) => { for (const u of doc.querySelectorAll('use')) { const h = (u.getAttribute('href') || '').slice(1); seenRefs.add(h); if (!symbols.has(h)) missing.add(h + ' (' + label + ')'); } };
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const visibleText = (el) => { let t = ''; const w = doc.createTreeWalker(el, 4); while (w.nextNode()) { if (!w.currentNode.parentElement.closest('.hidden')) t += w.currentNode.nodeValue; } return t; };
frames(2);

// ---- menu ----
ok(symbols.size >= 90, `icon sprite installed once (${symbols.size} symbols, ${doc.querySelectorAll('#iconSprite').length} sprite)`);
ok([...doc.querySelectorAll('[data-ic]')].every(e => e.querySelector(':scope > svg.ic')), 'every static button and label carries its icon');
ok(doc.querySelector('#mContinue .t') && doc.querySelector('#mCampaign svg.ic'), 'main menu buttons have icons and keep their labels');
scan('menu');

// ======== AoE-style economy loop, driven through real mouse and key events ========
// Usage: npm run test:econ   (xvfb; headless-gl). Covers both economy modes: Frontier sandbox and the Ash Frontier.
const canvas = () => game.renderer.canvas;
const mouse = (type, x, y, btn, target) => (target || canvas()).dispatchEvent(new win.MouseEvent(type, { clientX: x, clientY: y, button: btn, buttons: btn === 0 ? 1 : 0, bubbles: true }));
const rclick = (x, y) => { mouse('mousedown', x, y, 2); win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: x, clientY: y, button: 2, bubbles: true })); };
const lclick = (x, y) => { mouse('mousemove', x, y, 0, win); mouse('mousedown', x, y, 0); win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: x, clientY: y, button: 0, bubbles: true })); };
const key = (k) => game.ui.onKey({ key: k, target: null, preventDefault() {} }, true);
const onScreen = (p) => p.z < 1 && p.x > 20 && p.x < W - 20 && p.y > 60 && p.y < H - 200;
// fast-forward: step the simulation directly and render one frame in ten (keeps headless GL time down)
const advance = (sec, each) => { const sim = game.sim; for (let i = 0; i < sec * 20; i++) { sim.step(0.05); if (each) each(); if (i % 10 === 9) frames(1); } frames(1); };
const resText = (k) => +($('resbar').querySelector(`[data-v="${k}"]`) || { textContent: 'NaN' }).textContent;

function runMode(label, start) {
  start(); frames(10);
  const ui = game.ui, sim = game.sim, rnd = game.renderer, P = sim.player, fc = sim.factions[P];
  const th = sim.bById.get(fc.capital);
  const ws = sim.squads.filter(s => s.f === P && s.role === 'worker');
  ok(ws.length >= 4 && th, `${label}: start with ${ws.length} workers and a town hall`);
  if (sim.opts.campaign || sim.mission) {
    // 1.9: the army that survived Ashby Crossing is here, with its losses and veterans
    const army = sim.squads.filter(q => q.f === P && !ROLES[q.role].worker);
    const men = army.reduce((a, q) => a + q.m.length, 0);
    ok(army.length === CARRY.length && men === CARRY.reduce((a, r) => a + r.n, 0), `${label}: the carried army marches in (${army.length} companies, ${men} men)`);
    ok(army.some(q => q.vet === 2 && q.m.length === 5) && army.some(q => q.role === 'art'), `${label}: carried companies keep their losses and veteran stars`);
    ok(army.every(q => Math.hypot(q.x - th.x, q.z - th.z) < 18), `${label}: the army is posted round the town hall`);
    ok(sim.msgs.some(m => /marches in: 6 companies|followed you home: 6 companies/.test(m.text)), `${label}: a message says the army arrived`);
  }
  rnd.cam.tdist = 70; rnd.lookAt(th.x, th.z); frames(45);
  const sel = (list) => { ui.sel.clear(); for (const s of list) ui.sel.add(s.id); ui.cardDirty = true; };
  const nearest = (type, x, z, skip = new Set()) => sim.nodes.filter(n => n.type === type && n.amt > 0 && !skip.has(n.id)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));

  // 1. right-click on a tree's canopy (well above the ground) gathers, not moves
  const trees = nearest('tree', th.x, th.z).filter(n => onScreen(rnd.project(n.x, rnd.heightAt(n.x, n.z) + 3.8 * (n.s || 1), n.z)) && Math.hypot(n.x - th.x, n.z - th.z) < 30);
  const t1 = trees[0];
  const ptop = rnd.project(t1.x, rnd.heightAt(t1.x, t1.z) + 3.8 * (t1.s || 1), t1.z);
  sel([ws[0]]); rclick(ptop.x, ptop.y);
  ok(ws[0].order.type === 'gather' && ws[0].order.kind === 'tree', `${label}: right-click on a tree canopy gives a chop order (${ws[0].order.type})`);
  // 2. a resource right next to one of your workers still gets the order (the worker doesn't hide it)
  const t2 = trees.find(n => n.id !== t1.id) || t1;
  ws[1].x = t2.x + 1.1; ws[1].z = t2.z + 0.3; for (const m of ws[1].m) { m.x = ws[1].x; m.z = ws[1].z; }
  const p2 = rnd.project(t2.x, rnd.heightAt(t2.x, t2.z) + 1.5, t2.z);
  sel([ws[1]]); rclick(p2.x, p2.y);
  ok(ws[1].order.type === 'gather', `${label}: right-click on a tree beside your own worker gathers (${ws[1].order.type})`);
  // 3. herd and silver by right-click
  for (const [type, w] of [['herd', ws[2]], ['silver', ws[3]]]) {
    const n = nearest(type, th.x, th.z).find(n => onScreen(rnd.project(n.x, rnd.heightAt(n.x, n.z) + 0.8, n.z)));
    if (!n) { ok(true, `${label}: no ${type} on screen near the town hall (skipped)`); continue; }
    const p = rnd.project(n.x, rnd.heightAt(n.x, n.z) + 0.8, n.z); sel([w]); rclick(p.x, p.y);
    ok(w.order.type === 'gather' && w.order.kind === type, `${label}: right-click on ${type} gathers`);
  }
  // 4. hover cursor tells you what a right-click does
  sel([ws[0]]); mouse('mousemove', ptop.x, ptop.y, -1, win); ui.mouse.inside = true; frames(6);
  ok(/svg/.test(canvas().style.cursor), `${label}: gather cursor over a tree with a worker selected`);
  sel([]);

  // 5. workers carry, walk back, drop off; counters rise on the HUD
  const r0 = { wood: resText('wood'), food: resText('food'), silver: resText('silver') };
  let sawCarry = false, sawWork = false, sawDropState = false, pops = 0;
  advance(70, () => {
    if (ws[0].carry && ws[0].carry.a > 3) sawCarry = true; if (ws[0].working) sawWork = true; if (ws[0].order.st === 'drop') sawDropState = true;
    pops = Math.max(pops, ui.pops.length);
  });
  const r1 = { wood: resText('wood'), food: resText('food'), silver: resText('silver') };
  ok(sawWork && sawCarry && sawDropState, `${label}: worker works the node, fills a load and carries it back (work ${sawWork}, carry ${sawCarry}, return ${sawDropState})`);
  ok(r1.wood >= r0.wood + 20, `${label}: timber counter on the HUD rises (${r0.wood} -> ${r1.wood})`);
  ok(r1.food > r0.food || r1.silver > r0.silver, `${label}: food or silver counter rises (food ${r0.food} -> ${r1.food}, silver ${r0.silver} -> ${r1.silver})`);
  ok(pops > 0, `${label}: "+10" floats up at the drop-off`);
  sel([ws[0]]); frames(8);
  ok(/Chopping|Carrying|walking/.test($('selinfo').textContent), `${label}: selection panel says what the worker is doing (${$('selinfo').querySelector('[data-x="st"]')?.textContent.trim().slice(0, 60)})`);
  // the load on the worker's back reaches the GPU (skin index + 10 x resource)
  // 4.1: the worker figures (wk_<figure><lod> meshes) get the load code in aAnim.z and a work clip in their skinned pose
  let packed = false; for (const k in rnd.uMeshes) { if (k !== 'worker' && !k.startsWith('wk_')) continue; const wm = rnd.uMeshes[k]; const A = wm.geometry.attributes.aAnim.array; for (let i = 0; i < wm.count; i++) if (A[i * 3 + 2] >= 10 || A[i * 3 + 1] > 1.5) packed = true; }
  if (rnd.wAnimSt) for (const w of ws) { const a = w.m[0] && rnd.wAnimSt.get(w.m[0]); if (a && ['chop', 'mine', 'hoe', 'butcher', 'build', 'carry'].includes(a.c)) packed = true; }
  ok(packed, `${label}: work swing and carried load are sent to the worker mesh`);

  // 6. a used-up node: the worker moves on to the nearest tree of the same kind by itself
  const cur = sim.nodeById.get(ws[0].order.node); cur.amt = 0.2; const used = cur.id;
  advance(8);
  ok(ws[0].order.type === 'gather' && ws[0].order.node !== used, `${label}: when the tree is felled the worker moves to the next one (${ws[0].order.type} node ${ws[0].order.node} vs ${used})`);

  // 7. build a House with two workers through the build menu; two builders work faster than one
  const builders = [ws[0], ws[1]]; sel(builders); frames(2);
  key('b'); frames(2); key('e'); frames(2);
  ok(ui.mode === 'build' && ui.buildType === 'house', `${label}: B then E starts placing a House`);
  let spot = null;
  for (let a = 0; a < 24 && !spot; a++) for (const rr of [16, 20, 24]) { const x = th.x + Math.cos(a * 0.26) * rr, z = th.z + Math.sin(a * 0.26) * rr; if (!sim.placementOk(P, 'house', x, z)) { const p = rnd.project(x, rnd.heightAt(x, z), z); if (onScreen(p) && game.renderer.pick(p.x, p.y) && !sim.placementOk(P, 'house', game.renderer.pick(p.x, p.y).x, game.renderer.pick(p.x, p.y).z)) { spot = p; break; } } }
  const nb0 = sim.buildings.length, wood0 = fc.res.wood;
  const he = ui.handleEvents.bind(ui); let dropped = 0; ui.handleEvents = (evs) => { for (const e of evs) if (e.k === 'drop' && e.f === P && e.t === 'wood') dropped += e.a; return he(evs); }; // 4.0: a worker can drop timber during the click
  if (spot) { mouse('mousemove', spot.x, spot.y, -1, win); frames(2); lclick(spot.x, spot.y); }
  ui.handleEvents = he;
  const house = sim.buildings[sim.buildings.length - 1];
  ok(spot && sim.buildings.length === nb0 + 1 && house.type === 'house' && !house.built, `${label}: clicking places a House foundation`);
  ok(Math.round(wood0 + dropped - fc.res.wood) === 60, `${label}: the House cost 60 timber (${Math.round(wood0 + dropped - fc.res.wood)})`);
  ok(builders.every(s => s.order.type === 'build' && s.order.prev), `${label}: both workers go to build it and remember their gathering`);
  let tStart = null;
  for (let i = 0; i < 60 * 10 && !house.built; i++) advance(0.1, () => { if (tStart === null && house.prog > 0) tStart = sim.t; });
  const t2b = sim.t - (tStart ?? sim.t);
  ok(house.built, `${label}: two workers finish the House (${t2b.toFixed(1)} s)`);
  frames(4);
  ok(builders.every(s => s.order.type === 'gather'), `${label}: builders go back to gathering afterwards (${builders.map(s => s.order.type).join(', ')})`);
  const pop = sim.popOf(P);
  ok(pop.cap >= 21, `${label}: the House raises the population cap (${pop.cap})`);
  // one worker on the same building, in a quiet copy of the sim, takes about twice as long
  {
    const S = sim.constructor; const sim2 = S.load(sim.serialize());
    const w = sim2.squads.find(s => s.f === P && s.role === 'worker'); sim2.factions[P].res.wood += 60;
    let b1 = 'no spot'; for (let a = 0; a < 16 && typeof b1 === 'string'; a++) b1 = sim2.cmdBuild(P, [w.id], 'house', th.x + Math.cos(a * 0.4) * 15, th.z + Math.sin(a * 0.4) * 15);
    if (typeof b1 === 'object') { let t0 = null; for (let i = 0; i < 20 * 120 && !b1.built; i++) { sim2.step(0.05); sim2.ev.length = 0; if (t0 === null && b1.prog > 0) t0 = sim2.t; } ok(b1.built && sim2.t - t0 > t2b * 1.4, `${label}: one worker alone takes longer (${(sim2.t - t0).toFixed(1)} s of building vs ${t2b.toFixed(1)} s with two)`); }
    else ok(true, `${label}: one-builder timing skipped (${b1})`);
  }

  // 8. a Lumber Camp by the trees: its builder starts chopping there when it is done
  const alive = (q) => sim.squads.includes(q) && q.m.length > 0;
  const idle = [...ws].reverse().find(q => alive(q) && q.order.type !== 'build') || sim.squads.find(q => q.f === P && q.role === 'worker');
  idle.order = { type: 'idle' }; idle.path = null;
  let camp = null; fc.res.wood += 100;
  for (const wood of nearest('tree', th.x, th.z).filter(n => Math.hypot(n.x - th.x, n.z - th.z) > 12).slice(0, 12)) {
    for (let a = 0; a < 16 && !camp; a++) for (const rr of [5, 7]) { if (camp) break; const x = wood.x + Math.cos(a * 0.4) * rr, z = wood.z + Math.sin(a * 0.4) * rr; const r = sim.cmdBuild(P, [idle.id], 'lumber', x, z); if (typeof r === 'object') camp = r; }
    if (camp) break;
  }
  if (camp) { for (let i = 0; i < 90 * 20 && !camp.built; i++) { sim.step(0.05); sim.ev.length = 0; } for (let i = 0; i < 10; i++) { sim.step(0.05); sim.ev.length = 0; } }
  ok(camp && camp.built && idle.order.type === 'gather' && idle.order.kind === 'tree', `${label}: Lumber Camp builder starts chopping nearby when it is done (${idle.order.type}/${idle.order.kind}; camp ${camp ? camp.prog.toFixed(2) + ' hp ' + Math.round(camp.hp) + '/' + camp.max : 'not placed'}, worker ${idle.m.length ? 'alive' : 'dead'} ${camp ? (Math.hypot(idle.x - camp.x, idle.z - camp.z) - camp.r).toFixed(1) : ''} m away)`);
  // drop-off now goes to the nearest building that takes timber
  if (camp) { const d = sim.nearestBuilding(P, idle.x, idle.z, sim.dropFor(P, 'wood')); ok(d && (d.id === camp.id || Math.hypot(d.x - idle.x, d.z - idle.z) <= Math.hypot(camp.x - idle.x, camp.z - idle.z) + 0.01), `${label}: timber goes to the nearest drop-off (${d && d.type})`); }

  // 9. train a worker with the rally point on a tree: food is paid, pop counts, the new worker gathers
  sel([th]); frames(2);
  const rt = nearest('tree', th.x, th.z).find(n => onScreen(rnd.project(n.x, rnd.heightAt(n.x, n.z) + 2, n.z)));
  const pr = rnd.project(rt.x, rnd.heightAt(rt.x, rt.z) + 2, rt.z); rclick(pr.x, pr.y);
  ok(th.rally && th.rally.node === rt.id, `${label}: right-click on a tree with the town hall selected sets a gather rally`);
  fc.res.food = Math.max(fc.res.food, 120); const food0 = fc.res.food, used0 = sim.popOf(P).used;
  const btn = [...$('card').querySelectorAll('button.cmd')].find(b => b.querySelector('use') && b.querySelector('use').getAttribute('href') === '#i-worker');
  btn && btn.click(); frames(2); const why = btn ? (btn.disabled ? 'button disabled' : '') : 'no button'; const pp = sim.popOf(P);
  ok(Math.round(food0 - fc.res.food) === 50 && th.queue.length === 1, `${label}: training a worker costs 50 food and queues it (${Math.round(food0 - fc.res.food)} ${why} pop ${pp.used}/${pp.cap})`);
  const before = new Set(sim.squads.map(s => s.id));
  for (let i = 0; i < 60 && th.queue.length; i++) advance(0.5);
  frames(3);
  const nw = sim.squads.find(s => !before.has(s.id) && s.f === P);
  ok(nw && nw.role === 'worker' && nw.order.type === 'gather' && sim.popOf(P).used === used0 + 1, `${label}: the new worker walks to the rallied tree and starts gathering (${nw && nw.order.type})`);
  // population cap blocks training
  const popNow = sim.popOf(P); const saveF = fc.res.food; fc.res.food = 99999;
  let msg = null; for (let i = 0; i < 80 && !msg; i++) { const r = sim.cmdTrain(th.id, 'worker'); if (typeof r === 'string') msg = r; }
  ok(msg === 'Need more houses' || msg === 'Queue full', `${label}: the population cap stops training (${msg}, pop ${popNow.used}/${popNow.cap})`);
  while (th.queue.length) sim.cmdCancel(th.id, 0); fc.res.food = saveF;
  // military building rally works the same way for soldiers (move, not gather)
  // 10. idle worker button jumps to an idle worker
  const lazy = ws.find(s => sim.squads.includes(s)); lazy.order = { type: 'idle' }; lazy.path = null; sel([]);
  $('mmbtns').querySelector('[data-act="idle"]').click(); frames(2);
  ok(ui.sel.size === 1 && sim.sqById.get([...ui.sel][0]).order.type === 'idle', `${label}: idle-worker button selects an idle worker`);

  // 11. Defilade combat is untouched: enemy raiders hit the workers, soldiers take cover and fight, workers keep their jobs
  const enemy = sim.spawnSquad(sim.factions.findIndex((f, i) => i !== P && i < 6 && sim.isEnemy(P, i)), 'line', th.x + 22, th.z + 4);
  const mine = sim.spawnSquad(P, 'line', th.x + 10, th.z + 4);
  const gatherers = sim.squads.filter(s => s.f === P && s.role === 'worker' && s.order.type === 'gather');
  let fought = false; advance(30, () => { if (mine.target || enemy.lastHit > 0) fought = true; });
  ok(fought, `${label}: soldiers engage raiders with the existing combat`);
  const still = gatherers.filter(alive); const busy = still.filter(q => q.order.type === 'gather');
  ok(busy.length >= Math.ceil(still.length * 0.8), `${label}: workers keep gathering through the fight (${busy.length}/${still.length} alive gatherers still at it)`);
}

runMode('Frontier sandbox', () => { $('mSeed').value = '777'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); });
// survivors of Ashby Crossing, as rosterOf() writes them after the last battle
const vis = (id) => !$(id).classList.contains('hidden');
const CARRY = [{ role: 'line', n: 5, vet: 2, kills: 9 }, { role: 'line', n: 4, vet: 1 }, { role: 'line', n: 6, vet: 1 }, { role: 'sharp', n: 3, vet: 1 }, { role: 'art', n: 1 }, { role: 'healer', n: 2 }];
// 2.0 Mission 1 (Homecoming): after the prologue battles, Continue takes the survivors home to the plantation in Mississippi
win.localStorage.setItem('blacknoon.campaign', JSON.stringify({ stage: 3, roster: CARRY, seed: 4242, difficulty: 'normal', start: 0, lost: 0, prologue: true }));
win.localStorage.removeItem('blacknoon.save'); win.localStorage.removeItem('blacknoon.saveCamp');
runMode('Mission 1', () => {
  game.teardown(); game.camp = JSON.parse(win.localStorage.getItem('blacknoon.campaign')); game.menu(); frames(2);
  ok(!$('mContinue').classList.contains('hidden') && /Mission 1: Homecoming/.test($('mContinue').textContent), `main menu offers "${$('mContinue').textContent.trim()}" after the prologue`);
  $('mContinue').click();
  const sim = game.sim, P = sim.player;
  ok(sim.mission && sim.map.style === 'geo' && sim.map.stKey === 'MS' && sim.regions.filter(r => r.n).every(r => ['hills', 'pine', 'lowland', 'bayou'].includes(r.biome)), 'Mission 1 plays on the Mississippi map (3.0: delta lowland, piney woods, coast bayou)');
  ok(sim.factions.slice(0, 5).map(f => f.name).join('|') === 'Magnolia Hall|Briar Hollow|Cypress Bend|Sunderland|Black Oak', `your plantation and four rival plantations (${sim.factions.slice(0, 5).map(f => f.name).join(', ')})`);
  ok([1, 2, 3, 4].every(f => sim.war[P][f]) && sim.war[1][2] && sim.war[3][4], 'every plantation for itself (all rivals at war at the start)');
  ok(sim.buildingName(P, 'townhall') === 'Plantation House' && game.renderer.bKey('townhall', P) === 'townhall_plantation' && game.renderer.bKey('townhall', 3) === 'townhall_plantation', 'each settlement is a plantation house (new Blender model)');
  ok(sim.fdef(2).leader === 'Madame Celeste Delacroix' && sim.unitName(3, 'line') === sim.unitName(P, 'line'), 'rivals use plantation names and Compact unit names, not the frontier nations');
  ok(sim.factions[P].accord && sim.squads.filter(q => q.f === P && q.role === 'worker').every(q => q.freed), 'the Freedom Decree is law: the workers are free, paid citizens');
  ok(sim.noonDone && sim.buildings.filter(b => b.type === 'rift').length >= 3 && sim.factions[5].res.dread === 0, 'after the Black Noon: Rifts are open, the dead start with nothing');
  ok(!$('btnVictory').classList.contains('hidden'), 'victory panel is available');
  game.ui.openPanel('victory'); ok(/Mission 1: Homecoming/.test($('panelBody').textContent) && /rival plantation/.test($('panelBody').textContent), 'victory panel explains the mission goal'); game.ui.closePanel();
  game.ui.openPanel('diplo'); ok(/Briar Hollow/.test($('panelBody').textContent) && !/Union resolve|Peace societies/.test($('panelBody').textContent), 'diplomacy lists the plantations, no Union rules'); game.ui.closePanel();
});
// the dead hold back for the grace period, then raid; conquering the rivals wins and opens Mission 2
{
  const S = game.sim.constructor;
  const m = new S({ seed: 99, mission: 'homecoming', carry: [] }); m.init(); m.aiHook = game.sim.aiHook;
  const P = m.player, th = m.bById.get(m.factions[P].capital); let early = 0, raided = false;
  for (let i = 0; i < 20 * 420; i++) { m.step(0.05); m.ev.length = 0; if (i % 20 === 0) for (const q of m.squads) if (q.f === 5 && q.order.type === 'amove') { if (m.t < 300) early++; else raided = true; } }
  ok(early === 0 && raided, `the dead gather for 5 minutes, then raid (${early} early raids, raided after: ${raided})`);
  ok(m.msgs.some(t => /massing at the Rifts/.test(t.text)), 'a warning comes before the first raid');
  const v = new S({ seed: 99, mission: 'homecoming', carry: [] }); v.init();
  for (const f of [1, 2, 3, 4]) { for (const b of v.buildings.filter(b => b.f === f)) v.destroyBuilding(b, null); for (const q of v.squads.filter(q => q.f === f)) v.removeSquad(q); }
  for (let i = 0; i < 30; i++) v.step(0.1);
  ok(v.outcome && v.outcome.result === 'win', `conquering every rival plantation wins Mission 1 (${JSON.stringify(v.outcome)})`);
}
// winning Mission 1 in the game: end screen offers Mission 2, the Ash Frontier, with the survivors
{
  const sim = game.sim; for (const f of [1, 2, 3, 4]) { for (const b of sim.buildings.filter(b => b.f === f)) sim.destroyBuilding(b, null); for (const q of sim.squads.filter(q => q.f === f)) sim.removeSquad(q); }
  for (let i = 0; i < 90 && !vis('endscreen'); i++) frames(1);
  ok(vis('endscreen') && /Mission 1 complete/.test($('esTitle').textContent) && !$('esNext').classList.contains('hidden') && /Ash Frontier/.test($('esNext').textContent), `win screen: "${$('esTitle').textContent}", next "${$('esNext').textContent.trim()}"`);
  ok(game.camp.stage === 4 && game.camp.roster.length > 0, `campaign moves on to Mission 2 with ${game.camp.roster.length} companies`);
  $('endscreen').classList.add('hidden');
}
// 2.2: a brand-new campaign starts at the Prologue battles, which lead into Mission 1 (full flow in npm run test:menu)
{
  game.menu(); frames(2); $('mCampaign').click(); frames(2); if (vis('confirm')) { $('cfYes').click(); frames(2); } $('stSkip').click(); frames(2); // 4.0: it asks first over a campaign in progress
  ok(vis('brief') && /Tallow Creek/.test($('bfTitle').textContent), 'New Campaign starts at the Prologue (first battle briefing)');
}
// Mission 2: the Ash Frontier, reached from the Mission 1 win, with the army
win.localStorage.setItem('blacknoon.campaign', JSON.stringify({ stage: 4, roster: CARRY, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }));
win.localStorage.removeItem('blacknoon.save'); win.localStorage.removeItem('blacknoon.saveCamp');
runMode('Ash Frontier', () => {
  game.teardown(); game.camp = JSON.parse(win.localStorage.getItem('blacknoon.campaign')); game.menu(); frames(2);
  ok(!$('mContinue').classList.contains('hidden') && /Mission 2: The Ash Frontier/.test($('mContinue').textContent), `main menu offers "${$('mContinue').textContent.trim()}" after Mission 1`);
  $('mContinue').click();
});
// a thin or empty army gets stragglers up to a floor of 18 men; a restart brings the same army back
{
  const S = game.sim.constructor;
  const none = new S({ seed: 77, campaign: true, noon: 20, carry: [] }); none.init();
  const nm = none.squads.filter(q => q.f === none.player && !ROLES[q.role].worker);
  ok(nm.reduce((a, q) => a + q.m.length, 0) >= 18 && none.msgs.some(m => /stragglers/.test(m.text)), `no survivors: stragglers bring the Frontier army to ${nm.reduce((a, q) => a + q.m.length, 0)} men`);
  const thin = new S({ seed: 77, campaign: true, noon: 20, carry: [{ role: 'sharp', n: 2, vet: 3 }] }); thin.init();
  const tm = thin.squads.filter(q => q.f === thin.player && !ROLES[q.role].worker);
  ok(tm.some(q => q.role === 'sharp' && q.vet === 3 && q.m.length === 2) && tm.reduce((a, q) => a + q.m.length, 0) >= 18, 'a thin army keeps its veterans and gets stragglers on top');
  const sk = new S({ seed: 77, campaign: false, noon: 480 }); sk.init();
  ok(sk.squads.filter(q => q.f === sk.player && !ROLES[q.role].worker).length === 1, 'the Frontier sandbox (skirmish) start is unchanged: one company');
  const before = game.sim.opts.carry; game.restartMission ? game.restartMission() : null; frames(4);
  const am = game.sim.squads.filter(q => q.f === game.sim.player && !ROLES[q.role].worker);
  ok(game.sim.opts.campaign && am.length === CARRY.length && JSON.stringify(game.sim.opts.carry) === JSON.stringify(before), `Restart mission brings the same army back (${am.length} companies)`);
}

const bad = errors.filter(e => !/GL_INVALID_ENUM|1280|images|navigation/i.test(e));
ok(bad.length === 0, `no console errors (${bad.slice(0, 3).join(' | ')})`);
console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
