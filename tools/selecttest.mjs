// Selection highlight, unit outline and Blender tree test (2.3). npm run test:select [quality]
// game's real input paths. Usage: npm run test:pad (needs xvfb).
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
const shot = (name) => {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; png.data[d] = px[s]; png.data[d + 1] = px[s + 1]; png.data[d + 2] = px[s + 2]; png.data[d + 3] = 255; }
  fs.mkdirSync('shots', { recursive: true }); fs.writeFileSync(`shots/${name}.png`, PNG.sync.write(png)); return png;
};
// screen pixels near a target colour inside a box (x0,y0,x1,y1 in image coords, top-left origin)
const countNear = (png, rgb, tol, box) => { let n = 0; const [x0, y0, x1, y1] = box || [0, 0, png.width, png.height];
  for (let y = Math.max(0, y0); y < Math.min(png.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(png.width, x1); x++) { const d = (y * png.width + x) * 4;
    if (Math.abs(png.data[d] - rgb[0]) + Math.abs(png.data[d + 1] - rgb[1]) + Math.abs(png.data[d + 2] - rgb[2]) < tol) n++; } return n; };
const set = (b, v) => { fpad.buttons[BTN[b]].pressed = v; fpad.buttons[BTN[b]].value = v ? 1 : 0; };
const press = (b, hold = 2) => { set(b, true); frames(hold); set(b, false); frames(2); };
const lin2srgb = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));

// ================= selection ring + outline (sandbox) =================
$('mSeed').value = '777'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(6);
let ui = game.ui, sim = game.sim, rnd = game.renderer, P = sim.player;
const th = sim.bById.get(sim.factions[P].capital);
const figs = (ids) => ids.reduce((a, id) => a + (sim.sqById.get(id) ? sim.sqById.get(id).m.length : 0), 0);
const outlined = () => Object.values(rnd.oMeshes).reduce((a, o) => a + (o.visible ? o.count : 0), 0);
const flagged = () => { let n = 0; for (const k in rnd.uMeshes) { const m = rnd.uMeshes[k], A = m.geometry.attributes.aAnim.array; for (let i = 0; i < m.count; i++) if (A[i * 3 + 2] >= 99.5) n++; } return n; };
// one squad selected, camera close
const line = sim.squads.find(s => s.f === P && s.role !== 'worker' && s.m.length > 3) || sim.squads.find(s => s.f === P);
ui.sel.clear(); ui.sel.add(line.id); rnd.lookAt(line.x, line.z, true); rnd.cam.tdist = rnd.cam.dist = 28; frames(4);
ok(rnd.rings.count >= 1, `selection ring drawn (${rnd.rings.count})`);
const rc = [...rnd.rings.instanceColor.array.slice(0, 3)];
ok(Math.abs(rc[0] - 0.5707) < 1e-3 && Math.abs(rc[1] - 0.2874) < 1e-3, `ring colour is the palette gold (pre-tone-map ${rc.map(v => v.toFixed(3)).join(',')})`);
const rsh = rnd.rings.material.onBeforeCompile.toString();
ok(/RING_W|0\.045|hw/.test(rsh) || rnd.rings.geometry.type === 'PlaneGeometry', 'ring drawn by the thin anti-aliased band shader on a quad');
ok(outlined() === figs([line.id]), `outline twin holds exactly the selected figures (${outlined()} of ${figs([line.id])})`);
ok(flagged() === figs([line.id]), `selected figures carry the selection flag for the see-through silhouette (${flagged()})`);
const oa = Object.values(rnd.oMeshes).find(o => o.visible);
ok(oa && oa.material.side === 1 && oa.renderOrder > 0.6 && !oa.castShadow, 'outline is an inverted hull (back faces), drawn after the figures, no shadow');
ok(oa && oa.geometry.attributes.aOutN && oa.geometry.attributes.aOutN.count === oa.geometry.attributes.position.count, 'outline hull has smoothed normals for every vertex');
ok(rnd.uOW.value > 0 && rnd.uOW.value < 0.01, `outline width is set from the viewport (${rnd.uOW.value.toFixed(5)} rad, ~1.6 px)`);
let png = shot('sel_close');
const gold = [0xd8, 0xb0, 0x4a];
const ps = rnd.project(line.x, rnd.heightAt(line.x, line.z), line.z);
const box = [ps.x - 260, ps.y - 220, ps.x + 260, ps.y + 160].map(Math.round);
const nGold = countNear(png, gold, 70, box);
ok(nGold > 120, `gold highlight pixels on screen round the squad (${nGold})`);
// unselected: no outline, no ring, no flag
ui.sel.clear(); frames(3);
ok(outlined() === 0 && flagged() === 0 && Object.values(rnd.oMeshes).every(o => !o.visible), 'clearing the selection removes outline and flag');
png = shot('sel_none'); const nGold0 = countNear(png, gold, 70, box);
ok(nGold0 < nGold * 0.35, `gold pixels drop when nothing is selected (${nGold0} vs ${nGold})`);
// thinner ring: measure stroke thickness along a radius on screen at default zoom
ui.sel.add(line.id); rnd.cam.tdist = rnd.cam.dist = 70; frames(4);
// controller selection (2.1): LB selects the soldiers on screen
ui.sel.clear(); padOn = true; frames(40); press('DOWN'); frames(2);
rnd.lookAt(th.x, th.z, true); rnd.cam.tdist = rnd.cam.dist = 90; frames(6);
press('LB'); frames(4);
const padSel = [...ui.sel].filter(id => sim.sqById.get(id));
ok(padSel.length > 0, `controller LB selected ${padSel.length} squads`);
const vis = padSel.filter(id => { const s = sim.sqById.get(id); return s.f === P; });
ok(outlined() === figs(vis), `controller selection is outlined (${outlined()} figures of ${figs(vis)})`);
// large selection: every squad of yours plus a spawned army, cost of the copy
for (let i = 0; i < 30; i++) { const s = sim.spawnSquad ? sim.spawnSquad(P, 'line', th.x + 20 + (i % 6) * 6, th.z + 20 + Math.floor(i / 6) * 6) : null; }
ui.sel.clear(); for (const s of sim.squads) if (s.f === P) ui.sel.add(s.id); frames(4);
const all = [...ui.sel]; const t0 = Date.now(); for (let i = 0; i < 20; i++) rnd.syncUnits(0.016); const syncMs = (Date.now() - t0) / 20;
ok(outlined() === figs(all) && outlined() > 60, `large selection: ${outlined()} figures outlined (syncUnits ${syncMs.toFixed(2)} ms, software)`);
const vcalls = Object.values(rnd.oMeshes).filter(o => o.visible).length;
ok(vcalls <= 4, `outline costs one draw call per figure type with a selection (${vcalls})`);
png = shot('sel_army');
// enemy selection uses the red
const foe = sim.squads.find(s => s.f !== P && s.m.length);
if (foe) { ui.sel.clear(); ui.sel.add(foe.id); sim.updateVision && (sim.vis.fill(1)); frames(3);
  const c = [...rnd.rings.instanceColor.array.slice(0, 3)]; ok(Math.abs(c[0] - 0.4042) < 1e-3, `enemy selection ring uses the palette red (${c.map(v => v.toFixed(3)).join(',')})`); }
ui.sel.clear(); padOn = false; frames(40);

// ================= trees: Mission 1 (Mississippi) =================
game.teardown(); game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
sim = game.sim; rnd = game.renderer; ui = game.ui; P = sim.player;
const TK = ['tree_longleaf', 'tree_loblolly', 'tree_liveoak', 'tree_magnolia', 'tree_cypress', 'tree_deadpine', 'tree_deadoak', 'cactus'];
const vc = TK.map(() => 0); for (const t of rnd.trees) vc[t.v]++;
console.log('  Mississippi tree models:', TK.map((k, i) => `${k.replace('tree_', '')} ${vc[i]}`).join(', '));
ok(rnd.trees.length === sim.nodes.filter(n => n.type === 'tree').length, `every tree node has a tree (${rnd.trees.length})`);
ok(vc[0] > 50 && vc[1] > 50 && vc[2] > 30 && vc[3] > 10 && vc[4] > 20 && vc[7] === 0, 'Mississippi uses longleaf, loblolly, live oak, magnolia and cypress, no cactus');
ok(vc[5] + vc[6] > 0 && vc[5] + vc[6] < rnd.trees.length * 0.06, `a few dead snags among the living (${vc[5] + vc[6]})`);
const home = sim.bById.get(sim.factions[P].capital);
// zoomed in, default and fully out: LOD buckets and draw calls
const lodCounts = () => [0, 1, 2].map(l => rnd.treeMeshes.reduce((a, lods) => a + (lods[l] && lods[l].visible ? lods[l].count : 0), 0));
const stat = {};
for (const [name, d] of [['close', 30], ['default', 70], ['far', 170]]) {
  rnd.lookAt(home.x, home.z + 30, true); rnd.cam.tdist = rnd.cam.dist = d; frames(8);
  stat[name] = { lod: lodCounts(), ...rnd.treeStats, total: rnd.stats() };
  console.log(`  trees ${name}: drawn ${rnd.treeStats.drawn}/${rnd.trees.length}, LOD0/1/2 ${stat[name].lod.join('/')}, tree tris ${rnd.treeStats.tris}, tree calls ${rnd.treeStats.calls}, rebucket ${rnd.treeStats.ms.toFixed(2)} ms; frame calls ${stat[name].total.calls}, tris ${stat[name].total.tris}`);
  shot(`trees_m1_${name}`);
}
ok(stat.close.lod[0] > 0, 'close zoom: nearby trees at LOD0');
ok(stat.far.lod[0] === 0 && stat.far.lod[2] > stat.far.lod[1], 'full zoom-out: no LOD0, most trees at LOD2');
ok(stat.default.drawn < rnd.trees.length && stat.close.drawn < stat.default.drawn, 'trees outside the view are skipped');
ok(Math.max(stat.close.calls, stat.default.calls, stat.far.calls) <= 18, `tree draw calls stay low (max ${Math.max(stat.close.calls, stat.default.calls, stat.far.calls)})`);
ok(stat.default.tris < 250000 && stat.far.tris < 250000, `tree triangles in budget (default ${stat.default.tris}, far ${stat.far.tris})`);
// felling: a tree lies down, then goes; picking uses the model's own shape
const near = rnd.trees.filter(t => t.st === 0 && t.kind !== 3).sort((a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z));
const oak = near.find(t => t.v === 2) || near[0];
const shp = rnd.treeShape(oak.n);
ok(shp && shp[0] > 3 && shp[0] < 8 && shp[1] > 1, `picking shape from the model (h ${shp[0].toFixed(1)} m, crown ${shp[1].toFixed(1)} m)`);
rnd.lookAt(oak.x, oak.z, true); rnd.cam.tdist = rnd.cam.dist = 45; frames(6);
const pc = rnd.project(oak.x + shp[1] * 0.5, rnd.heightAt(oak.x, oak.z) + shp[0] * 0.75, oak.z);
const hitE = ui.entityAt(pc.x - 0, pc.y - 0, { order: true });
ok(hitE && hitE.node && hitE.node.id === oak.id, `clicking the canopy of a ${TK[oak.v].replace('tree_', '')} picks that tree (${hitE && hitE.node ? hitE.node.id : JSON.stringify(hitE && Object.keys(hitE))})`);
oak.n.amt = 0; rnd.removeTree(oak.id); frames(2);
ok(oak.st === 1, 'felled tree lies down');
frames(30 * 26);
ok(oak.st === 2, 'and is gone after 25 s');
// blight: a region turning blighted swaps its trees to snags
const map = sim.map; const ridOf = (t) => map.regionMap[Math.floor(t.z / 2) * (map.VW - 1) + Math.floor(t.x / 2)];
const rt = rnd.trees.find(t => t.v <= 4 && t.st === 0 && ridOf(t) !== 255 && sim.regions[ridOf(t)].owner < 0); const rid = ridOf(rt); // unclaimed land (claimed land loses blight)
sim.regions[rid].blight = 1; frames(45);
ok(rt.v === 5 || rt.v === 6, `blight turns a region's trees to dead snags (${TK[rt.v]})`);
const inR = rnd.trees.filter(t => t.kind !== 3 && map.regionMap[Math.floor(t.z / 2) * (map.VW - 1) + Math.floor(t.x / 2)] === rid);
ok(inR.every(t => t.v === 5 || t.v === 6), `all ${inR.length} trees in the blighted region are snags`);
sim.regions[rid].blight = 0; frames(45);
ok(rt.v <= 4, 'reclaimed land grows its living trees back');
// silhouettes under trees still drawn
rnd.lookAt(home.x, home.z + 30, true); rnd.cam.tdist = rnd.cam.dist = 70; frames(4);
ok(Object.values(rnd.uMeshes).some(m => m.userData.xray && m.userData.xray.visible), 'see-through silhouettes still on');
// close-up shots of the new trees in their regions
const showV = (v, name) => { const t = rnd.trees.find(q => q.v === v && q.st === 0); if (!t) return; rnd.lookAt(t.x, t.z, true); rnd.cam.tdist = rnd.cam.dist = 26; frames(8); shot('trees_m1_' + name); };
showV(2, 'liveoak'); showV(4, 'cypress'); showV(0, 'longleaf');
console.log('errors', errors.length); for (const e of errors.slice(0, 8)) console.log(' ', e.slice(0, 300));
ok(errors.length === 0, 'no console errors');
console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
