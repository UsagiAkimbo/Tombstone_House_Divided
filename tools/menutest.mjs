// Headless browser-ish harness: jsdom + headless-gl. Drives menus, runs frames, saves PNG screenshots.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { PNG } from 'pngjs';
import { ROLES, GAME_VERSION } from '../src/data.js';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'low';
const plan = 'menu';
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


// ---- 2.2 start screen: Continue, New Campaign, Sandbox ----
const vis = (id) => !$(id).classList.contains('hidden') && !$(id).closest('.hidden');
const menuBtns = () => [...doc.querySelectorAll('#menu button')].filter(b => !b.closest('.hidden') && !b.classList.contains('hidden'));
win.localStorage.removeItem('blacknoon.campaign'); win.localStorage.removeItem('blacknoon.save'); game.camp = null; game.menu(); frames(2);
ok(menuBtns().map(b => b.id).join(',') === 'mCampaign,mSkirmish,mOptions', `no save: start screen shows New Campaign, Free Play and the small Options button (${menuBtns().map(b => b.id).join(', ')})`);
ok(!vis('mContinue'), 'Continue is hidden when there is nothing to continue');
ok(!$('mPrologue') && $('mCampaign').textContent.trim() === 'New Campaign' && $('mSkirmish').textContent.trim() === 'Free Play', `labels: "${$('mCampaign').textContent.trim()}", "${$('mSkirmish').textContent.trim()}"; no separate Prologue button`);
ok(!vis('mDiff') && !vis('mQuality') && !vis('mSeed'), 'difficulty, graphics and seed are off the start screen');
// Options panel
$('mOptions').click(); frames(1);
ok(vis('mOpts') && vis('mDiff') && vis('mQuality') && vis('mSeed') && !vis('mMain') && !vis('mOptions'), 'Options opens difficulty, graphics and the sandbox map seed in place of the buttons');
$('mDiff').value = 'hard'; $('mDiff').dispatchEvent(new win.Event('change')); $('mQuality').value = 'medium'; $('mQuality').dispatchEvent(new win.Event('change'));
ok(game.settings.difficulty === 'hard' && game.settings.quality === 'medium' && JSON.parse(win.localStorage.getItem('blacknoon.settings')).difficulty === 'hard', 'options still change and save the settings');
$('mOptsBack').click(); frames(1);
ok(!vis('mOpts') && vis('mMain') && vis('mOptions'), 'Back returns to the three choices');
$('mOptions').click(); doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); frames(1);
ok(!vis('mOpts') && vis('mMain'), 'Esc also closes Options');
$('mOptions').click(); game.menu(); frames(1);
ok(!vis('mOpts') && vis('mMain'), 'coming back to the start screen always shows the three choices');
$('mDiff').value = 'normal'; $('mDiff').dispatchEvent(new win.Event('change')); $('mQuality').value = quality; $('mQuality').dispatchEvent(new win.Event('change'));

// New Campaign = Prologue (3 battles) -> Black Noon -> Mission 1 -> Mission 2
$('mCampaign').click(); frames(2);
ok(vis('story') && game.camp && game.camp.stage === 0 && game.camp.roster === null, `New Campaign opens the Prologue story ("${$('stTitle').textContent}"), campaign at stage 0`);
$('stSkip').click(); frames(2);
ok(vis('brief') && /Tallow Creek/.test($('bfTitle').textContent) && /Battle 1 of 3/.test($('bfYear').textContent), `then the first battle briefing (${$('bfTitle').textContent}, ${$('bfYear').textContent})`);
// Continue mid-prologue
game.menu(); frames(2);
ok(vis('mContinue') && menuBtns().map(b => b.id).join(',') === 'mContinue,mCampaign,mSkirmish,mOptions' && /Prologue: Tallow Creek/.test($('mContSub').textContent) , `with a campaign going, Continue is first ("${$('mContinue').textContent.trim()}")`);
ok(doc.querySelector('#mContinue .t').textContent === 'Continue', 'the Continue button itself just says Continue');
$('mContinue').click(); frames(2);
ok(vis('brief') && /Tallow Creek/.test($('bfTitle').textContent), 'Continue goes back to the battle briefing');
const names = [];
for (let b = 0; b < 3; b++) {
  $('bfGo').click(); frames(4);
  ok(game.sim && game.sim.battle && game.camp.stage === b, `battle ${b + 1} starts (${game.sim && game.sim.battle && game.sim.battle.def.name})`);
  names.push(game.sim.battle.def.name);
  game.afterBattle({ kind: 'battle', result: 'win', text: '' }); frames(1);
  ok(vis('after') && game.camp.stage === b + 1 && game.camp.roster.length > 0, `win: after-battle screen, ${game.camp.roster.length} companies march on`);
  $('afNext').click(); frames(2);
  if (b < 2) ok(vis('brief'), `next briefing: ${$('bfTitle').textContent}`);
}
ok(vis('story') && /Black Noon|sun went black/i.test($('stTitle').textContent + $('stText').textContent), `after the last battle: the Black Noon story ("${$('stTitle').textContent}")`);
const carried = game.camp.roster.reduce((a, r) => a + r.n, 0);
$('stSkip').click(); frames(4);
ok(game.sim && game.sim.mission && game.sim.mission.n === 1 && game.camp.stage === 3 && game.sim.opts.carry && game.sim.opts.carry.length === game.camp.roster.length, `then Mission 1 (${game.sim && game.sim.mission && game.sim.mission.name}) with the ${carried} prologue survivors`);
// Continue mid-mission (no save): Mission 1
win.localStorage.removeItem('blacknoon.save'); game.menu(); frames(2);
ok(/Mission 1: Homecoming/.test($('mContSub').textContent), `Continue offers "${$('mContSub').textContent}"`);
$('mContinue').click(); frames(3);
ok(game.sim && game.sim.mission, 'and goes back into Mission 1');
ok(game.sim.map.stKey === 'MS' && game.sim.regions.some(r => r.name === 'Vicksburg' || r.name === 'Natchez' || r.name === 'Jackson'), 'Mission 1 is on the Mississippi map, with Mississippi place names');
// with a save, Continue says Saved game and loads it
game.togglePause(true); $('pSave').click(); frames(1); game.menu(); frames(2);
ok(/Mission 1: Homecoming/.test($('mContSub').textContent) && win.localStorage.getItem('blacknoon.saveCamp') && win.localStorage.getItem('blacknoon.saveCamp') !== 'null', `4.0: with a saved mission (its own campaign slot), Continue offers "${$('mContSub').textContent}"`);
$('mContinue').click(); frames(3);
ok(game.sim && game.sim.mission, 'and loads it');
// Mission 1 won -> Mission 2
{ const sim = game.sim; for (const f of [1, 2, 3, 4]) { for (const b of sim.buildings.filter(b => b.f === f)) sim.destroyBuilding(b, null); for (const q of sim.squads.filter(q => q.f === f)) sim.removeSquad(q); } }
for (let i = 0; i < 90 && !vis('endscreen'); i++) frames(1);
ok(vis('endscreen') && vis('esNext'), 'Mission 1 won: end screen offers the Ash Frontier');
$('esNext').click(); frames(3);
ok(game.sim && !game.sim.mission && game.sim.opts.campaign && game.camp.stage === 4, 'Mission 2: the Ash Frontier');
win.localStorage.removeItem('blacknoon.save'); game.menu(); frames(2);
ok(/Mission 2: The Ash Frontier/.test($('mContSub').textContent), `Continue offers "${$('mContSub').textContent}"`);

// 3.0 Mission 1 is in Mississippi now (his answer, 2026-12-22)
ok(true, 'Mission 1 map checked above');
// the old Frontier sandbox still starts from code (Mission 2 uses it; the older tests drive it directly)
$('mSeed').value = '777'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
ok(game.sim && game.mode === 'sandbox' && !game.sim.opts.campaign && !game.sim.mission && game.sim.opts.seed === 777, 'the Frontier sandbox still starts with the seed from Options');
ok(game.camp.stage === 4, 'starting the sandbox leaves the campaign where it was');
// ---- 3.0 Free Play: pick a state and a map size ----
game.menu(); frames(2);
$('mSkirmish').click(); frames(1);
ok(vis('mFree') && !vis('mMain') && doc.querySelectorAll('#fpStates button').length === 11 && doc.querySelectorAll('#fpSizes button').length === 3, `Free Play opens its setup: ${doc.querySelectorAll('#fpStates button').length} states, ${doc.querySelectorAll('#fpSizes button').length} map sizes`);
ok(/Mississippi/.test(doc.querySelector('#fpStates button.on').textContent) && /State/.test(doc.querySelector('#fpSizes button.on').textContent), 'Mississippi and the State map are picked first');
doc.querySelector('#fpStates button[data-st="AL"]').click(); doc.querySelector('#fpSizes button[data-sz="region"]').click(); frames(1);
ok(/Alabama/.test($('fpTrait').textContent) && /Outsiders/.test($('fpRoster').textContent) && game.settings.fpState === 'AL' && game.settings.fpSize === 'region', `picking Alabama and Region updates the notes ("${$('fpTrait').textContent.slice(0, 60)}...") and the settings`);
doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); frames(1);
ok(!vis('mFree') && vis('mMain'), 'Esc closes the Free Play setup');
$('mSkirmish').click(); frames(1);
ok(doc.querySelector('#fpStates button.on').dataset.st === 'AL', 'the setup remembers the last state');
$('mSeed').value = '31'; $('fpGo').click(); frames(3);
ok(game.sim && game.sim.fp && game.sim.fp.size === 'region' && game.sim.fp.state === 'AL' && game.sim.map.G.W === 448 && game.sim.map.G.H === 576, `Begin starts Free Play: ${game.sim && game.sim.fp && game.sim.fp.state} on a ${game.sim && game.sim.map.G && game.sim.map.G.W} x ${game.sim && game.sim.map.G && game.sim.map.G.H} Region map`);
ok(game.sim.fdef(0).name === 'Alabama' && game.sim.civSlots().some(i => game.sim.roster[i].role === 'outsider') && game.sim.civSlots().some(i => game.sim.roster[i].role === 'barons'), 'you lead Alabama, with Outsiders and the Robber Barons on the map');
game.togglePause(true); $('pSave').click(); frames(1); game.menu(); frames(2);
ok(/Free Play: Alabama, Region map/.test($('mContSub').textContent), `with a Free Play save, Continue says "${$('mContSub').textContent}"`);
$('mContinue').click(); frames(3);
ok(game.sim && game.sim.fp && game.sim.fp.state === 'AL' && game.sim.map.G.W === 448, 'and loads it on the same map');
// ---- 3.1 homesteaders and terrain bonuses on screen ----
{
  const sim = game.sim, ui = game.ui, P = sim.player, fc = sim.factions[P];
  const cardBtns = () => [...$('card').querySelectorAll('button.cmd')];
  const seat = sim.buildings.find(b => b.f === P && b.type === 'townhall');
  ui.sel.clear(); ui.sel.add(seat.id); ui.cardDirty = true; frames(3);
  const hb = cardBtns().find(b => b.querySelector('use') && b.querySelector('use').getAttribute('href') === '#i-claim');
  ok(!!hb && /Homesteaders/.test(hb.textContent), `the Plantation House trains Homesteaders (${hb && hb.querySelector('.lbl').textContent})`);
  const h = sim.spawnSquad(P, 'homesteader', seat.x + 12, seat.z + 12);
  ui.sel.clear(); ui.sel.add(h.id); ui.cardDirty = true; frames(3);
  const fb = cardBtns().find(b => /Found Plantation House/.test(b.textContent));
  ok(!!fb && fb.querySelector('kbd.key'), 'selected homesteaders show "Found Plantation House" with its key');
  ui.onKey({ key: 'f', target: null, preventDefault() {} }); frames(1);
  ok(ui.mode === 'settle', 'F starts choosing where to settle');
  ui.mouse.x = win.innerWidth / 2; ui.mouse.y = win.innerHeight / 2; ui.mouse.inside = true; frames(3);
  const hint = doc.getElementById('tbHint');
  ok(hint && hint.style.display === 'block' && /%/.test(hint.textContent), `the cursor shows what the ground adds: "${hint && hint.textContent}"`);
  ok(game.renderer.ghost.visible && game.renderer.ghostType === 'townhall', 'a Plantation House ghost follows the cursor');
  ui.onRight({ clientX: 10, clientY: 10, button: 2, preventDefault() {} }); frames(2);
  ok(!ui.mode && hint.style.display === 'none' && !game.renderer.ghost.visible, 'right-click cancels and hides the ghost and the note');
  const lc = sim.placeBuilding(P, 'lumber', seat.x - 24, seat.z + 6, true);
  ui.sel.clear(); ui.sel.add(lc.id); ui.cardDirty = true; frames(8);
  ok(/Ground: [+-]\d+% timber/.test($('selinfo').textContent), `the building panel shows its ground bonus ("${($('selinfo').textContent.match(/Ground:[^)]*\)?/) || [''])[0]}")`);
  ui.sel.clear(); frames(2);
  // ---- 3.2 cultural buildings and notables on screen ----
  const wk = sim.squads.find(q => q.f === P && q.role === 'worker');
  ui.sel.clear(); ui.sel.add(wk.id); ui.cardDirty = true; frames(2); ui.onKey({ key: 'b', target: null, preventDefault() {} }); frames(2);
  const bl = cardBtns().map(b => b.querySelector('use') && b.querySelector('use').getAttribute('href'));
  ok(bl.includes('#i-opera') && bl.includes('#i-lyceum'), 'Free Play build menu offers the Opera House and the Military Lyceum');
  ui.onKey({ key: 'x', target: null, preventDefault() {} }); frames(1);
  const ln = sim.squads.find(q => q.f === P && q.role === 'line'); ln.x = seat.x + 10; ln.z = seat.z + 10; for (const m of ln.m) { m.x = ln.x; m.z = ln.z; } ln.order = { type: 'idle' }; ln.path = null;
  (fc.notables || (fc.notables = [])).push({ id: 990001, kind: 'tactician', name: 'Maj. Test Hollis', sq: 0, t: sim.t }); sim.ev.push({ k: 'notable', f: P, id: 990001 });
  ui.sel.clear(); ui.sel.add(ln.id); ui.cardDirty = true; frames(3);
  const ap = cardBtns().find(b => /Appoint \(1\)/.test(b.textContent));
  ok(!!ap && ap.querySelector('kbd.key'), 'a squad near home shows Appoint (1) with its key');
  ui.onKey({ key: 'n', target: null, preventDefault() {} }); frames(2);
  const nb = cardBtns().find(b => /Maj\. Test Hollis/.test(b.textContent));
  ok(!!nb, 'N lists the waiting notables');
  nb.click(); frames(10);
  ok(ln.nbk === 'tactician' && /Maj\. Test Hollis, Tactician/.test($('selinfo').textContent), `clicking appoints, and the panel names the notable ("${($('selinfo').textContent.match(/Maj[^·]*/) || [''])[0].trim()}")`);
  ok(game.renderer.nbMarks.count >= 1, 'a gold star floats over the squad');
  game.ui.openPanel('victory'); frames(1);
  ok(/Renown and notables/.test($('panel').textContent) && /Maj\. Test Hollis/.test($('panel').textContent), 'the Victory panel lists renown and notables');
  // ---- 3.3 the three new roads to victory ----
  game.ui.openPanel('victory'); frames(1);
  const vt = $('panel').textContent;
  ok(/Your culture:/.test(vt) && /Research Railroads/.test(vt) && /Votes if called now/.test(vt) && $('conv') && $('conv').disabled, 'the Victory panel shows culture and sway, the railroad, and the convention with what it still needs');
  ok(/Rivals on this road/.test(vt) && /Rival Southern powers can declare|rival plantations can reaffirm/.test(vt), 'the Victory panel lists the rivals on the diplomatic road and says they can win it');
  // ---- 3.7 the tech tree on screen ----
  { ok(!$('btnTech').classList.contains('hidden'), 'Free Play shows the Tech button');
    ui.onKey({ key: 'F4', target: null, preventDefault() {} }); frames(1);
    const pt = $('panel').textContent;
    ok(ui.panel === 'tech' && /Level 1: Salvage/.test(pt) && /Level 4: The Lodestar Years/.test(pt) && /Unit lines/.test(pt) && $('panel').classList.contains('wide'), 'F4 opens the tech tree: four levels and the unit lines, in a wide panel');
    const bt = doc.querySelector('#panel [data-t="breech"]'); bt.click(); frames(1);
    ok(fc.rcur && fc.rcur.id === 'breech' && doc.querySelector('#panel [data-t="breech"]').classList.contains('cur'), 'clicking a technology starts it and marks it under way');
    doc.querySelector('#panel [data-t="minie"]').click(); frames(1);
    ok(fc.rq && fc.rq[0] === 'minie' && /Next: Minié Rounds/.test($('panel').textContent), 'a second pick waits in the queue');
    ok(doc.querySelector('#panel [data-t="rails"]').classList.contains('locked'), 'level 2 is shown shut');
    frames(40); ok(/Breech-Loaders \d+%/.test(doc.querySelector('#resbar').textContent), `the top bar shows the research under way ("${(doc.querySelector('[data-v="rs"]') || {}).textContent}")`);
    fc.rcur.rp = 9999; frames(25);
    ok(fc.techs.breech && /Breechloader Infantry/.test($('panel').textContent), 'when it is done, the unit line shows the new form');
    game.ui.closePanel();
    const bar = sim.buildings.find(b => b.f === P && b.type === 'barracks') || sim.placeBuilding(P, 'barracks', seat.x + 18, seat.z - 14, true);
    ui.sel.clear(); ui.sel.add(bar.id); ui.cardDirty = true; frames(3);
    ok(cardBtns().some(b => /Breechloader Infantry/.test(b.textContent)), 'the barracks trains Breechloader Infantry now');
    const old = sim.spawnSquad(P, 'line', bar.x + 6, bar.z + 6); old.tier = 0;
    ui.sel.clear(); ui.sel.add(old.id); ui.cardDirty = true; frames(3);
    const rf = cardBtns().find(b => /Refit \(1\)/.test(b.textContent));
    ok(!!rf && rf.querySelector('kbd.key'), 'an older squad near the barracks shows Refit (1)');
    ui.onKey({ key: 'v', target: null, preventDefault() {} }); frames(8);
    ok(old.tier === 1 && /Breechloader Infantry/.test($('selinfo').textContent), 'V refits it and the panel shows its new name');
    fc.techs.glassrounds = true; const gl = sim.spawnSquad(P, 'line', seat.x + 8, seat.z + 8); frames(3);
    ok(gl.tier === 2 && game.renderer.glowMarks.count >= gl.m.length, `moonglass shards on infused squads (${game.renderer.glowMarks.count})`);
    fc.techs.adepts = true; const ad = sim.spawnSquad(P, 'line', seat.x + 9, seat.z + 4); const c0 = game.renderer.uMeshes.conjurer.count; frames(3);
    ok(game.renderer.uMeshes.conjurer.count >= c0 + 1 || game.renderer.uMeshes.conjurer.count >= 1, 'an adept walks with Adept Riflemen');
    ui.sel.clear(); ui.sel.add(ad.id); ui.cardDirty = true; frames(3);
    ok(cardBtns().some(b => /Crossroads Hex/.test(b.textContent)), 'Adept Riflemen have the Hex on their card');
    ui.sel.clear(); frames(1); }
  // ---- 3.8 scientists, the Locomotive Works and the trains on screen ----
  { fc.sciPts = 1e5; frames(25);
    ok(fc.sci && fc.sci.length >= 1, `a great scientist arrives (${fc.sci && fc.sci[0] && fc.sci[0].name})`);
    const ob = sim.placeBuilding(P, 'observatory', seat.x - 18, seat.z - 16, true);
    game.ui.openPanel('tech'); frames(1);
    ok(/Great scientists/.test($('panel').textContent) && doc.querySelector('#panel [data-how="settle"]') && doc.querySelector('#panel [data-how="eureka"]'), 'the tech tree lists the scientist with Settle and Breakthrough');
    const nm = fc.sci[0].name; doc.querySelector('#panel [data-how="settle"]').click(); frames(1);
    ok(sim.buildings.some(b => b.sciName === nm) && /Working for you/.test($('panel').textContent), `settling puts ${nm} to work and the panel says where`);
    game.ui.closePanel();
    Object.assign(fc.techs, { rails: true, steelrail: true });
    const lw = sim.placeBuilding(P, 'loco', seat.x + 30, seat.z + 22, true);
    ui.sel.clear(); ui.sel.add(lw.id); ui.cardDirty = true; frames(3);
    const tb = cardBtns().find(b => /Through train/.test(b.textContent)), rb2 = cardBtns().find(b => /Re-lay/.test(b.textContent));
    ok(tb && tb.classList.contains('locked') && rb2, 'the Locomotive Works offer the through train (locked until the line and the techs are ready) and the re-lay switch');
    ui.sel.clear(); frames(1);
    game.ui.openPanel('victory'); frames(1);
    ok(/Research Lodestar Locomotives/.test($('panel').textContent) && /Heavy rail from edge to edge/.test($('panel').textContent), 'the Victory panel lists the steps to the through train');
    game.ui.closePanel();
    // a rival's train on its way shows in the top-left box and is drawn
    const R2 = sim.civSlots().find(i => sim.roster[i].role === 'rival'); const st = sim.placeBuilding(R2, 'rail', seat.x + 40, seat.z + 40, true); const st2 = sim.placeBuilding(R2, 'rail', seat.x + 42.8, seat.z + 40, true);
    (sim.trains || (sim.trains = [])).push({ id: 999001, f: R2, ids: [st.id, st2.id, st.id, st2.id, st.id, st2.id, st.id, st2.id, st.id, st2.id], dir: 'ew', i: 0, i0: 0, t0: sim.t, state: 'stop', stopT: 0 });
    frames(8);
    ok(/through train/.test($('objective').textContent) && !$('objective').classList.contains('hidden'), `the top-left box warns of a rival's train ("${$('objective').textContent.trim().slice(0, 50)}")`);
    ok(game.renderer.bMeshes['train_loco#0'] || game.renderer.bMeshes['train_loco#1'] || game.renderer.bMeshes['train_loco#2'], 'the train is drawn');
    sim.trains.length = 0; fc.techs.rails = fc.techs.steelrail = false; frames(4); }
  // ---- 3.9 the state monument on screen ----
  { frames(2); const dc0 = game.renderer.stats(); const st = sim.roster[P].state, mb = sim.placeBuilding(P, 'monument', seat.x - 34, seat.z + 26, true); frames(3); const dc1 = game.renderer.stats();
    console.log(`  draw calls ${dc0.calls} -> ${dc1.calls} with the monument, tris ${dc0.tris} -> ${dc1.tris}`); ok(dc1.calls - dc0.calls <= 3, `the monument costs at most 3 draw calls (${dc1.calls - dc0.calls})`);
    ok(mb && mb.mst === st && fc.mon === st, `your state's monument stands (${mb && sim.buildingName(P, 'monument')})`);
    ok(Object.keys(game.renderer.bMeshes).some(k => k.startsWith('monument_' + st)), `it is drawn with its own model (monument_${st})`);
    ui.sel.clear(); ui.sel.add(mb.id); ui.cardDirty = true; frames(15);
    ok(/Its gift/.test($('selinfo').textContent), `its panel says what it gives ("${$('selinfo').textContent.trim().slice(0, 120)}")`);
    ui.sel.clear(); game.ui.openPanel('victory'); frames(1);
    ok(/State monuments/.test($('panel').textContent) && /raised by you/.test($('panel').textContent), 'the Victory panel lists the monuments and who holds them');
    game.ui.closePanel(); sim.destroyBuilding(mb, null); frames(3);
    ok(!fc.mon, 'pulled down, its gift goes'); }
  // ---- 3.6 a rival's convention on screen ----
  { const R = sim.civSlots().find(i => sim.roster[i].role === 'rival'), cap = sim.buildings.find(b => b.type === 'town' && b.capitol === sim.fp.state);
    if (sim.fp.size === 'state') sim.captureTown(cap, R); else { sim.factions[R].accord = true; for (const b of sim.buildings.filter(b => b.type === 'town' && b.capitol && b.f === 6).slice(0, 3)) sim.captureTown(b, R); }
    for (const a of sim.civSlots()) for (const b of sim.civSlots()) if (a !== b) { sim.war[a][b] = false; sim.rel[a][b] = 30; }
    sim.factions[R].influence = 1000; const ce = sim.convention(R); frames(10);
    ok(!ce && sim.conv && sim.conv.f === R, `a rival calls its convention (${ce || 'sitting'})`);
    ok(!$('objective').classList.contains('hidden') && $('objective').classList.contains('dipwarn') && /convention/.test($('objective').textContent) && /s left/.test($('objective').textContent), `the top-left warning shows it with its countdown ("${$('objective').textContent.trim().slice(0, 60)}")`);
    game.ui.openPanel('victory'); frames(1);
    ok(/convention is sitting/.test($('panel').textContent) && $('vote') && /Your vote: No/.test($('vote').textContent) && !$('conv'), 'the Victory panel shows the rival convention and your No vote, and your own button steps aside');
    $('vote').click(); frames(1);
    ok(sim.conv.pv === true && /Your vote: Yes/.test($('vote').textContent), 'you can change your vote');
    sim.diplo(P, R, 'war'); frames(30);
    ok(!sim.conv && $('objective').classList.contains('hidden') === !(sim.dipClose && sim.dipClose.length), 'going to war breaks it up and the warning clears');
    game.ui.closePanel(); }
  game.ui.closePanel(); ui.sel.clear(); frames(2);
  ui.sel.add(wk.id); ui.cardDirty = true; frames(2); ui.onKey({ key: 'b', target: null, preventDefault() {} }); frames(2);
  const rb = cardBtns().find(b => b.querySelector('use') && b.querySelector('use').getAttribute('href') === '#i-rails');
  ok(!!rb && rb.classList.contains('locked'), `the build menu offers Railroad track, locked until Railroads is researched (${cardBtns().map(b => b.querySelector('use') && b.querySelector('use').getAttribute('href')).join(' ')})`);
  ui.onKey({ key: 'x', target: null, preventDefault() {} }); ui.sel.clear(); frames(1);
}
{ // Nation map: the Union and the Alliance (slots 7 and 8) are in the Diplomacy panel, with the non-aggression button
  game.startFreePlay({ seed: 31, size: 'nation', state: 'VA' }); frames(3);
  game.ui.openPanel('diplo'); frames(1);
  const dt = $('panel').textContent;
  ok(/The Union/.test(dt) && /Alliance/.test(dt) && doc.querySelectorAll('#panel [data-d="pact"]').length === 2, `Nation map: the Union and the Alliance are in Diplomacy with Non-aggression (${doc.querySelectorAll('#panel [data-d="pact"]').length})`);
  game.ui.closePanel(); frames(1);
  // ---- 3.4 each power's own kit on screen ----
  ok(/Unique: Company Guards/.test(dt) && /Unique: Apache Scouts/.test(dt), 'Diplomacy tells each power\'s unique unit');
  const sim = game.sim, R = game.renderer, slotOf = (role) => sim.roster.findIndex(d => d && d.role === role);
  const B = slotOf('barons'), A = slotOf('alliance'), Rv = slotOf('rival'), O = slotOf('outsider'), U = slotOf('union');
  ok(R.meshOf('line', B) === 'man_barons' && R.meshOf('cav', A) === 'rider_alliance' && R.meshOf('sharp', Rv) === 'man_rival' && R.meshOf('line', O) === 'man_outsider' && ['soldier', 'csol'].includes(R.meshOf('line', sim.player)) && R.meshOf('worker', B) === 'worker',
    `troops wear their power's kit (${R.meshOf('line', B)}, ${R.meshOf('cav', A)}, ${R.meshOf('sharp', Rv)}, ${R.meshOf('line', O)}, union ${R.meshOf('line', U)})`);
  ok(R.bKey('townhall', B) === 'townhall_barons' && R.bKey('barracks', A) === 'barracks_cherokee' && R.bKey('house', O) === 'house_outsider' && R.bKey('barracks', U) === 'barracks_union', 'buildings are drawn from each power\'s kit');
  const seatB = sim.buildings.find(b => b.f === B && b.type === 'townhall');
  for (const [f, role] of [[B, 'line'], [A, 'cav'], [O, 'line']]) sim.spawnSquad(f, role, seatB.x + 10, seatB.z + 10);
  const jn = [B, A, O].map(f => sim.factions[f].joined); for (const f of [B, A, O]) sim.factions[f].joined = sim.player; // seen through the fog for this check
  frames(3);
  ok(R.uMeshes.man_barons.count >= 6 && R.uMeshes.rider_alliance.count >= 1 && R.uMeshes.man_outsider.count >= 6, `each power's squads are drawn with their own figures (${R.uMeshes.man_barons.count}, ${R.uMeshes.rider_alliance.count}, ${R.uMeshes.man_outsider.count})`);
  ok(Object.values(R.uMeshes).every(m => m.visible === m.count > 0), 'empty figure kits draw nothing');
  [B, A, O].forEach((f, i) => { sim.factions[f].joined = jn[i]; });
}
game.settings.fpState = 'MS'; game.settings.fpSize = 'state'; game.saveSettings();
// starting a new campaign over an old one resets it
game.menu(); frames(2);
const fpBefore = win.localStorage.getItem('blacknoon.save');
$('mCampaign').click(); frames(2);
if (game.camp && game.camp.stage > 0 || win.localStorage.getItem('blacknoon.saveCamp') && win.localStorage.getItem('blacknoon.saveCamp') !== 'null') {
  ok(vis('confirm') && /new campaign/i.test($('cfTitle').textContent), `4.0: New Campaign over a campaign in progress asks first ("${$('cfText').textContent}")`);
  $('cfYes').click(); frames(2);
}
ok(game.camp.stage === 0 && game.camp.roster === null && win.localStorage.getItem('blacknoon.saveCamp') === 'null', 'New Campaign starts over at the Prologue and clears the old campaign save');
ok(win.localStorage.getItem('blacknoon.save') === fpBefore, '4.0: and leaves the Free Play save alone');

// ---- 4.0: launch fixes
{
  game.menu(); frames(2);
  ok($('mVer').textContent.includes('Version ' + GAME_VERSION) && !vis('touchNote'), `4.0: the menu shows the version ("${$('mVer').textContent}") and no touch notice on a mouse device`);
  $('mSkirmish').click(); frames(1); $('fpGo').click(); frames(2);
  if (vis('confirm')) { ok(/Free Play/.test($('cfTitle').textContent), '4.0: a new Free Play game over a saved one asks first'); $('cfYes').click(); frames(3); }
  ok(game.sim && game.sim.fp, '4.0: Free Play starts');
  ok($('fps').classList.contains('hidden'), '4.0: the frame-rate readout is off until F3 or the pause menu turns it on');
  game.ui.openPanel('help'); frames(1);
  ok(/Four roads to victory/.test($('panelBody').textContent) && /Homesteaders/.test($('panelBody').textContent) && /Conventions/.test($('panelBody').textContent), '4.0: Help has a Free Play section');
  game.ui.closePanel();
  game.ui.openPanel('diplo'); frames(1);
  const wb = $('panelBody').querySelector('[data-d="war"]');
  if (wb) { const f = +wb.dataset.f, was = game.sim.war[game.sim.player][f]; wb.click(); frames(1);
    ok(vis('confirm') && /Declare war/.test($('cfTitle').textContent) && game.sim.war[game.sim.player][f] === was, '4.0: Declare war asks first');
    $('cfNo').click(); frames(1); ok(!vis('confirm') && game.sim.war[game.sim.player][f] === was, '4.0: and Cancel keeps the peace'); }
  game.ui.closePanel();
  // an error inside a frame shows the crash screen, and the page keeps running
  for (let i = 0; i < 12; i++) frames(60); // past the first autosave (10 s in)
  const realStep = game.sim.step; game.sim.step = () => { throw new Error('test boom'); };
  frames(2);
  ok(vis('crash') && /test boom/.test($('crDetail').textContent) && $('crDetail').textContent.includes(GAME_VERSION), '4.0: an error shows the crash screen with its details instead of freezing');
  $('crMenu').click(); frames(3);
  ok(!vis('crash') && vis('menu') && !game.crashed, '4.0: Main menu on the crash screen goes back to the menu');
  ok(win.localStorage.getItem('blacknoon.save') && win.localStorage.getItem('blacknoon.save') !== 'null', '4.0: the Free Play save is kept after a crash');
  // a save that will not load is set aside, not deleted
  win.localStorage.setItem('blacknoon.save', JSON.stringify('{"broken": tru'));
  game.menu(); frames(2); ($('mContSub').textContent.startsWith('Free Play') ? $('mContinue') : $('mContinue2')).click(); frames(2);
  ok(vis('confirm') && /could not be loaded/.test($('cfTitle').textContent) && win.localStorage.getItem('blacknoon.saveBad'), '4.0: a broken save is set aside with a message');
  $('cfYes').click(); frames(1);
}

const realErrors = errors.filter(e => !/test boom|Unexpected end of JSON/.test(e)); // the crash-screen and broken-save checks fail on purpose
ok(realErrors.length === 0, `no errors (${realErrors.slice(0, 3).join(' | ')})`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
