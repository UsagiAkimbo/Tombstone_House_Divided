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

// ---- sandbox HUD ----
$('mSeed').value = '777'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(10);
const ui = game.ui, sim = game.sim, P = sim.player;
ok($('resbar').querySelectorAll('svg.ic').length >= 7, `resource bar uses icons (${$('resbar').querySelectorAll('svg.ic').length})`);
ok(!EMOJI.test(visibleText($('hud'))), 'no emoji left in the HUD');
ok(doc.querySelectorAll('#topbtns kbd.hk').length === 4, 'top buttons show hotkeys F2, F4, F1, Esc');
ok(doc.querySelectorAll('#mmbtns button svg.ic').length === 3 && doc.querySelector('#mmbtns [data-act="lens"] svg.ic'), 'minimap strip has home, idle-worker and interior-lens buttons (4.4)');
scan('hud');

// DOM churn: the resource bar is built once and only its numbers change
let structural = 0, valueWrites = 0;
const mo = new win.MutationObserver((ms) => { for (const m of ms) { if (m.type !== 'childList') continue; if (m.target.id === 'resbar' || m.target.id === 'selinfo') structural++; else if (m.target.closest && m.target.closest('#resbar')) valueWrites++; } });
mo.observe($('resbar'), { childList: true, subtree: true }); mo.observe($('selinfo'), { childList: true, subtree: true });
frames(300);
const mList = mo.takeRecords(); mo.disconnect();
ok(structural === 0, `resource bar and selection panel not rebuilt during 10 s of play (${structural} rebuilds)`);
ok(valueWrites < 300, `only changed numbers were written (${valueWrites} small text writes in 300 frames)`);

// ---- workers: orders and build menu ----
const w = sim.squads.find(s => s.f === P && s.role === 'worker');
ui.sel.clear(); ui.sel.add(w.id); ui.cardDirty = true; frames(2);
const cardBtns = () => [...$('card').querySelectorAll('button.cmd')];
ok(cardBtns().length >= 5 && cardBtns().every(b => b.querySelector('svg.ic')), `worker orders have icons (${cardBtns().map(b => b.querySelector('.lbl').textContent).join(', ')})`);
ok($('selinfo').querySelector('.portrait svg.ic use').getAttribute('href') === '#i-worker', 'selection portrait shows the worker icon');
ui.onKey({ key: 'b', target: null, preventDefault() {} }); frames(2);
const bb = cardBtns();
ok(bb.length >= 14 && bb.every(b => b.querySelector('svg.ic') && b.querySelector('.lbl').textContent), `build menu: ${bb.length} buttons, all with icons and names`);
ok(!bb.some(b => ['#i-opera', '#i-lyceum'].includes(b.querySelector('use').getAttribute('href'))), 'no Opera House or Lyceum outside Free Play (3.2)');
ui.onKey({ key: 'z', target: null, preventDefault() {} }); frames(2); const bm = cardBtns(); // 2.8: the Military page
ok(ui.buildPage === 'mil' && bm.length >= 15 && ['hq', 'depot', 'hospital', 'stockade', 'emplacement', 'signal', 'bombproof'].every(k => bm.some(b => b.querySelector('use').getAttribute('href') === '#i-' + k)), `military page: ${bm.map(b => b.querySelector('.lbl').textContent).join(', ')}`);
ok(bb.filter(b => b.querySelector('kbd.key')).length >= bb.length - 0, 'build buttons show their hotkeys');
ok(bm.some(b => b.classList.contains('locked') && b.disabled && b.querySelector('.lockb')), 'era-locked buildings show a padlock and are disabled');
ui.onKey({ key: 'z', target: null, preventDefault() {} }); frames(2); ok(ui.buildPage === 'civ', 'Z turns back to the town page');
scan('build');
const fc = sim.factions[P]; const saved = { ...fc.res }; for (const k in fc.res) fc.res[k] = 0; ui.cardDirty = true; frames(2);
ok(cardBtns().filter(b => b.classList.contains('poor')).length >= 5, 'unaffordable buildings are marked (red), not disabled');
Object.assign(fc.res, saved); ui.cardDirty = true; frames(2);
const houseBtn = cardBtns().find(b => b.querySelector('use').getAttribute('href') === '#i-house');
houseBtn.click(); frames(2);
ok(cardBtns().find(b => b.querySelector('use').getAttribute('href') === '#i-house').classList.contains('on'), 'the building being placed lights up');
ui.setMode(null); ui.onKey({ key: 'x', target: null, preventDefault() {} }); frames(2);

// ---- town hall: training queue ----
const th = sim.bById.get(fc.capital);
ui.sel.clear(); ui.sel.add(th.id); ui.cardDirty = true; frames(8);
ok(cardBtns().some(b => b.querySelector('use').getAttribute('href') === '#i-worker'), 'town hall card trains workers with the worker icon');
ok(!cardBtns().some(b => b.querySelector('use').getAttribute('href') === '#i-claim'), 'no Homesteaders outside Free Play (3.1)');
ok($('selinfo').querySelector('.portrait use').getAttribute('href') === '#i-townhall', 'town hall portrait');
fc.res.food += 500; sim.cmdTrain(th.id, 'worker'); sim.cmdTrain(th.id, 'worker'); frames(8);
const q = $('selinfo').querySelectorAll('.queue .qi');
ok(q.length === 2 && q[0].querySelector('use').getAttribute('href') === '#i-worker', `queue shows unit icons (${q.length})`);
const bar = $('selinfo').querySelector('.qp'); const w0 = bar.style.width;
let rebuilt = 0; const mo2 = new win.MutationObserver((ms) => { for (const m of ms) if (m.type === 'childList' && m.target.id === 'selinfo') rebuilt++; }); mo2.observe($('selinfo'), { childList: true });
frames(60); mo2.disconnect();
ok(bar.isConnected && bar.style.width !== w0, `training progress moves in place (${w0} -> ${bar.style.width}) without rebuilding the panel (${rebuilt} rebuilds)`);
scan('townhall');

// ---- multi selection ----
ui.sel.clear(); for (const s of sim.squads.filter(s => s.f === P)) ui.sel.add(s.id); ui.cardDirty = true; frames(8);
ok($('selinfo').querySelectorAll('.multi .mu svg.ic').length >= 1, `group selection shows unit icons with counts (${$('selinfo').querySelectorAll('.mu').length} types)`);

// ---- panels ----
doc.querySelector('[data-act="diplo"]').click(); frames(2);
ok(!EMOJI.test(visibleText($('panel'))) && $('panel').querySelectorAll('svg.ic').length > 5, 'diplomacy panel uses icons, no emoji');
scan('diplo');
doc.querySelector('[data-act="victory"]').click(); frames(2); ok($('panel').querySelectorAll('h3 svg.ic').length === 3, 'victory panel headings have icons'); scan('victory');
doc.querySelector('[data-act="help"]').click(); frames(2); ok($('panel').querySelectorAll('.help svg.ic').length >= 6, 'help panel has icons'); scan('help');
$('panelClose').click();

// ---- messages ----
ui.addMsg('Test alert', true); ok($('msgs').lastChild.querySelector('use').getAttribute('href') === '#i-bell' && $('msgs').lastChild.textContent === 'Test alert', 'important messages carry a bell icon');

// ---- pause menu ----
doc.querySelector('[data-act="menu"]').click(); frames(1);
ok(['pResume', 'pSave', 'pRestart', 'pMenu'].every(id => $(id).querySelector('svg.ic')), 'pause menu buttons have icons');
ok($('pRestart').textContent === 'Restart mission' && $('pRestart').querySelector('svg.ic'), 'restart label updates and keeps its icon');
$('pRestart').click(); ok($('pConfirmYes').querySelector('svg.ic') && $('pConfirmNo').querySelector('svg.ic'), 'confirm buttons have icons'); $('pConfirmNo').click();
$('pResume').click(); frames(2);
scan('pause');

// ---- tooltip ----
ui.sel.clear(); ui.sel.add(w.id); ui.buildOpen = true; ui.cardDirty = true; frames(2);
cardBtns()[0].onmouseenter(); ok($('tooltip').querySelector('.tiph svg.ic') && $('tooltip').querySelectorAll('.c svg.ic').length >= 1, 'tooltips show the item icon and resource icons for costs'); cardBtns()[0].onmouseleave();

// ---- battle briefing ----
game.menu(); frames(2); $('mCampaign').click(); frames(2); $('stSkip').click(); frames(2);
ok($('bfArmy').querySelectorAll('svg.ic').length >= 3 && !/,\d/.test($('bfArmy').textContent), `briefing lists the army with unit icons ("${$('bfArmy').textContent.slice(0, 80)}...")`);
$('bfGo').click(); frames(10); scan('battle');
ok($('resbar').querySelectorAll('svg.ic').length >= 3, 'battle readout uses icons');

ok(missing.size === 0, `every icon used resolves to a symbol${missing.size ? ': missing ' + [...missing].join(', ') : ''} (${seenRefs.size} distinct icons seen)`);
ok(errors.length === 0, `no console errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
