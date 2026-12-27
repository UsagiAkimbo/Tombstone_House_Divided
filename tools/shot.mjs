// Headless browser-ish harness: jsdom + headless-gl. Drives menus, runs frames, saves PNG screenshots.
import fs from 'fs';
import { JSDOM } from 'jsdom';
import createGL from 'gl';
import { PNG } from 'pngjs';
const W = 1280, H = 720;
const html = fs.readFileSync('web/index.html', 'utf8').replace('<script src="game.js"></script>', '');
const quality = process.argv[2] || 'medium';
const plan = process.argv[3] || 'battle';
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
if (plan === 'probe') {
  game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
  const px = new Uint8Array(4); gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); console.log('center', px, 'buf', gl.drawingBufferWidth, gl.drawingBufferHeight, 'canvas', game.canvas.width, game.canvas.height);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.clearColor(1,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); console.log('after clear', px);
  const r = game.renderer.r; console.log('tm', r.toneMapping, 'exp', r.toneMappingExposure, 'ctx lost', gl.isContextLost && gl.isContextLost(), 'glErr', gl.getError());
  r.setRenderTarget(null); r.setClearColor(0x00ff00,1); r.clear(); gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); console.log('three clear', px);
  r.render(game.renderer.scene, game.renderer.camera); gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); console.log('three render', px, 'glErr', gl.getError());
  console.log('cam', JSON.stringify(game.renderer.camera.position), JSON.stringify(game.renderer.cam), 'near', game.renderer.camera.near, game.renderer.camera.far, 'aspect', game.renderer.camera.aspect);
  { const T = game.renderer.camera.constructor; const sc2 = new game.renderer.scene.constructor(); const box = game.renderer.marker.clone(); box.position.set(0,0,-5); box.scale.set(3,3,3); box.visible=true; box.material = box.material.clone(); box.material.opacity=1; box.material.transparent=false; box.rotation.x = 1.2; sc2.add(box); const c2 = new T(60,1,0.1,100); gl.getError(); r.render(sc2, c2); console.log('simple scene err', gl.getError()); const prog = gl.getParameter(gl.CURRENT_PROGRAM); gl.validateProgram(prog); console.log('validate', gl.getProgramParameter(prog, gl.VALIDATE_STATUS), gl.getProgramInfoLog(prog)); const na = gl.getParameter(gl.MAX_VERTEX_ATTRIBS); for (let i=0;i<na;i++){ const en = gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_ENABLED); if (en) console.log('attr', i, 'buf', !!gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), 'size', gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_SIZE)); } console.log('fb', gl.checkFramebufferStatus(gl.FRAMEBUFFER), 'vp', gl.getParameter(gl.VIEWPORT)); gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); console.log(' px', px); }
  const sc = game.renderer.scene; const vis=[]; sc.traverse(o=>{ if (o.isMesh||o.isPoints||o.isLine) vis.push(o); });
  for (const o of vis) { const keep = o.visible; sc.traverse(q=>{ if(q!==sc && (q.isMesh||q.isPoints||q.isLine)) q.userData._v = q.visible; }); for (const q of vis) q.visible = (q===o); gl.getError(); r.render(sc, game.renderer.camera); const e = gl.getError(); gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); console.log((o.name||o.type).padEnd(16), o.material && (o.material.type||''), o.material && o.material.name||'', 'err', e, Array.from(px).join(',')); for (const q of vis) q.visible = q.userData._v; }
} else if (plan === 'battle') {
  $('mCampaign').click(); $('stSkip').click(); console.log('brief:', $('bfTitle').textContent); $('bfGo').click();
  let w = frames(3); console.log('first frames worst ms', w, 'renderer', !!game.renderer);
  shot(`b0_${quality}_start`);
  // order the army forward
  const sim = game.sim; const ids = sim.squads.filter(s => s.f === sim.player).map(s => s.id);
  sim.cmdMove(ids, sim.battle.def.anchor[0] - 30, sim.battle.def.anchor[1], true);
  w = frames(450); console.log('worst ms 450f', w);
  const a = sim.squads.find(s => s.f === sim.player); if (a) game.renderer.lookAt(a.x + 10, a.z, true);
  game.renderer.cam.tdist = game.renderer.cam.dist = 45; frames(3);
  shot(`b0_${quality}_fight`);
  console.log('stats', JSON.stringify(game.renderer.stats()), 'fps text', $('fps').textContent);
} else if (plan === 'union') {
  // 2.5: the Union infantryman in the first Prologue battle: close-ups standing, marching, fighting
  $('mCampaign').click(); $('stSkip').click(); $('bfGo').click(); frames(3);
  const sim = game.sim, R = game.renderer; console.log('unionOn', R.unionOn, 'clips', R.uClips && Object.keys(R.uClips).length);
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
  sim.seen = () => true;
  const en = sim.squads.filter(s => s.f !== sim.player && s.role === 'line');
  console.log('enemy line squads', en.length, 'mesh', en[0] && R.meshOf('line', en[0].f));
  const look = (s, d, yaw) => { R.lookAt(s.x, s.z, true); R.cam.tdist = R.cam.dist = d; if (yaw !== undefined) R.cam.yaw = R.cam.tyaw = yaw; frames(4); };
  look(en[0], 14, Math.atan2(en[0].hx, en[0].hz) + Math.PI); shot('u_idle_close');
  look(en[0], 40); shot('u_idle_mid');
  const ids = sim.squads.filter(s => s.f === sim.player).map(s => s.id);
  sim.cmdMove(ids, en[0].x, en[0].z + 30, true); frames(240);
  const fighting = sim.squads.filter(s => s.f !== sim.player && s.role === 'line' && (s.target || sim.t - (s.lf ?? -99) < 3));
  console.log('union squads fighting', fighting.length);
  const f0 = fighting[0] || en[0]; look(f0, 16, Math.atan2(f0.hx, f0.hz) + Math.PI * 0.75); shot('u_fight_close');
  frames(5); shot('u_fight_close2');
  look(f0, 45); shot('u_fight_mid');
  const st = {}; for (const m of f0.m) { const a = R.uAnimSt.get(m); if (a) st[a.c] = (st[a.c] || 0) + 1; } console.log('clips in that squad', JSON.stringify(st));
  console.log('stats', JSON.stringify(R.stats()));
} else if (plan === 'unionpreview') {
  // 2.5 preview: a Union company in the open by the town, in every state, with the real albedo (jsdom cannot decode webp)
  if ($('mSeed')) $('mSeed').value = '777'; game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(4);
  const sim = game.sim, R = game.renderer;
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } if (this.updateWear) this.updateWear(); this.fogTex.needsUpdate = true; }; R.updateFog();
  sim.seen = () => true; sim.visibleAt = () => true; sim.isEnemy = () => false;
  const sharp = (await import('sharp')).default; const { UNION_TEX_URI } = await import('../src/assets.js');
  const { data, info } = await sharp(Buffer.from(UNION_TEX_URI.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const m of R.unionMats) { m.map.image = { data: new Uint8Array(data), width: info.width, height: info.height }; m.map.flipY = false; m.map.needsUpdate = true; }
  const th = sim.buildings.find(b => b.f === sim.player && b.type === 'townhall');
  const x0 = th.x + 34, z0 = th.z + 26; const sq = [];
  for (let i = 0; i < 5; i++) { const s = sim.spawnSquad(1, 'line', x0 + (i % 3) * 7.5, z0 + Math.floor(i / 3) * 8); s.hx = 0; s.hz = -1; s.order = { type: 'hold' }; sq.push(s); }
  const rs = (n) => { for (let i = 0; i < n; i++) { R.time += 1 / 30; R.syncUnits(1 / 30); } };
  sq[0].target = sq[1].id; sq[1].target = sq[0].id; sq[1].coverV = 1; sq[2].supp = 95; sq[3].working = 2;
  for (const m of sq[4].m) m.mv = true;
  sim.paused = true; frames(2);
  sim.t = Number(process.env.T || 300); R.lookAt(x0 + 6, z0 + 3, true); R.cam.tdist = R.cam.dist = 22; R.cam.yaw = R.cam.tyaw = Number(process.env.YAW || 0); R.cam.pitch = 0.75;
  rs(40); sq[0].lf = sim.t; sq[1].lf = sim.t - 0.6; rs(2); for (const m of sq[4].m) m.walk += 0.06; frames(3); shot('union_preview_a');
  rs(14); for (const m of sq[4].m) m.walk += 0.4; frames(3); shot('union_preview_b');
  R.cam.tdist = R.cam.dist = 11; R.lookAt(sq[0].x, sq[0].z - 1, true); frames(3); shot('union_preview_c');
  R.cam.tdist = R.cam.dist = 12; R.lookAt(sq[2].x, sq[2].z, true); frames(3); shot('union_preview_pinned'); R.lookAt(sq[4].x, sq[4].z, true); frames(3); shot('union_preview_march');
  R.cam.tdist = R.cam.dist = 60; R.cam.pitch = 0.95; frames(3); shot('union_preview_far');
} else if (plan === 'terrain') {
  // painted ground tour: whole map revealed, daylight, one shot per biome (version 1.5)
  if ($('mSeed')) $('mSeed').value = process.env.SEED || '4242';
  game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer;
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } if (this.updateWear) this.updateWear(); this.fogTex.needsUpdate = true; };
  R.updateFog();
  if (process.argv[6] === 'ash') sim.noonDone = true; // the Ash Frontier, after the Black Noon
  const spots = (process.argv[4] || 'home:325:175:60,desert:40:200:55,badlands:115:205:60,bayou:285:205:55,ford:0:0:45,hills:185:100:60,coast:330:236:55,plains:100:60:60,far:200:128:170').split(',');
  for (const sp of spots) {
    let [name, x, z, d] = sp.split(':'); x = +x; z = +z; d = +d;
    if (name === 'ford') { const fz = sim.map.fords[1]; z = fz; x = 250 + Math.sin(z * 0.035 + sim.map.seed * 0.7) * 14 + Math.sin(z * 0.011 + sim.map.seed) * 10; }
    sim.t = Number(process.argv[5] || 300); R.lookAt(x, z, true); R.cam.tdist = R.cam.dist = d; frames(8);
    shot(`ter_${quality}_${name}${process.argv[6] === 'ash' ? '_ash' : ''}`);
  }
  console.log('clock', sim.clock().toFixed(2), 'stats', JSON.stringify(R.stats()));
} else if (plan === 'perf') {
  // relative terrain cost: render the terrain alone N times and time it (software GL, so only a comparison between builds)
  if ($('mSeed')) $('mSeed').value = process.env.SEED || '4242';
  game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer; sim.t = 300; R.lookAt(325, 175, true); R.cam.tdist = R.cam.dist = 60; frames(8);
  const sc = R.scene, keep = []; sc.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o !== R.terrain) { keep.push([o, o.visible]); o.visible = false; } });
  const r = R.r; r.setRenderTarget(null); r.render(sc, R.camera); gl.finish();
  let t0 = Date.now(); const N = 20; for (let i = 0; i < N; i++) r.render(sc, R.camera); gl.finish();
  console.log('terrain-only ms/frame', ((Date.now() - t0) / N).toFixed(1));
  for (const [o, v] of keep) o.visible = v;
  t0 = Date.now(); for (let i = 0; i < N; i++) r.render(sc, R.camera); gl.finish(); console.log('whole scene (no post) ms/frame', ((Date.now() - t0) / N).toFixed(1));
  if (R.updateWear) { t0 = performance.now ? Date.now() : 0; for (let i = 0; i < 50; i++) R.updateWear(); console.log('updateWear ms', ((Date.now() - t0) / 50).toFixed(2)); }
  { let t1 = Date.now(); for (let i = 0; i < 20; i++) R.updateFog(); console.log('updateFog ms', ((Date.now() - t1) / 20).toFixed(2)); }
  console.log('info', JSON.stringify(r.info.memory), 'programs', r.info.programs.length);
} else if (plan === 'freeplay') {
  // 3.0 Free Play: each map size, home view, a far view and the stats (SIZE / STATE env pick one)
  for (const [size, st] of (process.env.SIZE ? [[process.env.SIZE, process.env.STATE || 'MS']] : [['state', 'MS'], ['region', 'GA'], ['nation', 'VA']])) {
    game.startFreePlay({ seed: +(process.env.SEED || 4242), size, state: st }); frames(4);
    const sim = game.sim, R = game.renderer, th = sim.bById.get(sim.factions[sim.player].capital);
    if (process.env.REVEAL) sim.updateVision = () => { sim.vis.fill(1); sim.explored.fill(1); };
    for (let i = 0; i < 20 * 30; i++) sim.step(0.05); sim.ev.length = 0;
    if (process.env.LOOK) { const [lx, lz, ld] = process.env.LOOK.split(',').map(Number); R.lookAt(lx, lz, true); R.cam.tdist = R.cam.dist = ld || 80; frames(20); shot(`fp_${size}_${st}_look`); continue; }
    R.lookAt(th.x, th.z + 2, true); R.cam.tdist = R.cam.dist = 45; let w = frames(20); shot(`fp_${size}_${st}_home`); console.log(size, 'stats home', JSON.stringify(R.stats()), 'worst frame ms', w);
    R.cam.tdist = R.cam.dist = 140; w = frames(20); shot(`fp_${size}_${st}_far`); console.log(size, 'stats far', JSON.stringify(R.stats()), 'worst frame ms', w);
    const cap = sim.buildings.find(b => b.capitol); if (cap) { R.lookAt(cap.x, cap.z, true); R.cam.tdist = R.cam.dist = 60; frames(20); shot(`fp_${size}_${st}_capitol`); }
  }
} else if (plan === 'homestead') {
  // 3.1: a Plantation House founded by homesteaders, with the settle ghost beside it
  game.startFreePlay({ seed: +(process.env.SEED || 4242), size: process.env.SIZE || 'state', state: process.env.STATE || 'MS' }); frames(4);
  const sim = game.sim, R = game.renderer, P = sim.player;
  sim.updateVision = () => { sim.vis.fill(1); sim.explored.fill(1); };
  sim.autoPlayer = true; // the game already runs the powers' turns; this lets one play for you too
  let nh = null; for (let i = 0; i < 20 * 900 && !nh; i++) { sim.step(0.05); for (const e of sim.ev) if (e.k === 'settle' && e.f === P) nh = sim.bById.get(e.id); sim.ev.length = 0; }
  for (let i = 0; i < 20 * 20; i++) sim.step(0.05); sim.ev.length = 0;
  if (nh) { R.lookAt(nh.x, nh.z + 2, true); R.cam.tdist = R.cam.dist = 48; frames(20); shot(`homestead_${quality}_new_house`); console.log('new house at', sim.regions[nh.region].name, 'bonus', JSON.stringify(nh.tb), 'stats', JSON.stringify(R.stats())); }
  else console.log('no house founded');
} else if (plan === 'notables') {
  // 3.2: the Opera House and the Military Lyceum beside a Plantation House, and a squad with a notable's star
  game.startFreePlay({ seed: +(process.env.SEED || 4242), size: 'state', state: process.env.STATE || 'MS' }); frames(4);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital);
  sim.updateVision = () => { sim.vis.fill(1); sim.explored.fill(1); };
  const put = (type, a0) => { for (let r = 18; r < 60; r += 2) for (let a = a0; a < a0 + 6.28; a += 0.25) { const x = th.x + Math.cos(a) * r, z = th.z + Math.sin(a) * r; if (!sim.placementOk(P, type, x, z)) { sim.clearTreesNear(x, z, 7); return sim.placeBuilding(P, type, x, z, true); } } };
  const op = put('opera', 0.3), ly = put('lyceum', 2.6);
  const ln = sim.squads.find(q => q.f === P && q.role === 'line'); const fc = sim.factions[P];
  (fc.notables = fc.notables || []).push({ id: 990002, kind: 'tactician', name: 'Maj. Shot', sq: 0, t: 0 });
  ln.x = th.x + 8; ln.z = th.z + 14; for (const m of ln.m) { m.x = ln.x + (m.lx || 0); m.z = ln.z + (m.lz || 0); } sim.cmdAppoint(P, 990002, ln.id);
  for (let i = 0; i < 20 * 6; i++) sim.step(0.05); sim.ev.length = 0;
  R.lookAt((op.x + ly.x + th.x) / 3, (op.z + ly.z + th.z) / 3 + 4, true); R.cam.tdist = R.cam.dist = 62; frames(20); shot(`notables_${quality}_town`);
  R.lookAt(op.x, op.z + 3, true); R.cam.tdist = R.cam.dist = 26; frames(20); shot(`notables_${quality}_opera`);
  R.lookAt(ly.x, ly.z + 3, true); R.cam.tdist = R.cam.dist = 26; frames(20); shot(`notables_${quality}_lyceum`);
  console.log('stats', JSON.stringify(R.stats()));
} else if (plan === 'rail') {
  // 3.3: railroad track over land and a trestle over a river
  game.startFreePlay({ seed: +(process.env.SEED || 4242), size: 'state', state: process.env.STATE || 'MS' }); frames(4);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital), fc = sim.factions[P];
  sim.updateVision = () => { sim.vis.fill(1); sim.explored.fill(1); };
  fc.techs.rails = true; fc.res.wood = fc.res.silver = 99999; for (let a = 0; a < sim.NS; a++) for (let b = 0; b < sim.NS; b++) sim.war[a][b] = false;
  // find the nearest river cell to the seat and lay track across it
  let best = null, bd = 1e9; const md = sim.map.riverD;
  for (let a = 0; a < 6.28; a += 0.05) for (let r = 10; r < 120; r += 2) { const x = th.x + Math.cos(a) * r, z = th.z + Math.sin(a) * r, k = sim.cellK(x, z); if (k >= 0 && sim.map.water[k] && md[k] < 10 && r < bd) { bd = r; best = { x, z, a }; } }
  const cx = best ? best.x : th.x + 30, cz = best ? best.z : th.z;
  const r = sim.cmdBuildLine(P, [], 'rail', cx - 40, cz - 6, cx + 40, cz + 6); for (const b of sim.buildings) if (b.type === 'rail' && !b.built) { b.hp = b.max; sim.completeBuilding(b); }
  for (let i = 0; i < 20 * 3; i++) sim.step(0.05); sim.ev.length = 0;
  R.lookAt(cx, cz + 4, true); R.cam.tdist = R.cam.dist = 40; frames(20); shot(`rail_${quality}_river`);
  console.log('placed', typeof r === 'string' ? r : r.placed.length, 'bridges', typeof r === 'string' ? 0 : r.placed.filter(b => b.bridge).length, 'stats', JSON.stringify(R.stats()));
} else if (plan === 'factions') {
  // 3.4: each Free Play power's own kit side by side: its seat, barracks, house (and the Barons' company store) with its troops
  game.startFreePlay({ seed: +(process.env.SEED || 31), size: 'nation', state: process.env.STATE || 'VA' }); frames(4);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital);
  sim.updateVision = () => { sim.vis.fill(1); sim.explored.fill(1); }; sim.ai = []; sim.tickAI = () => {}; sim.seen = () => true; if (process.env.PLAINMAT) { for (const k in R.uMeshes) if (k.startsWith('man_')) { const m0 = R.uMeshes[k].material; R.uMeshes[k].material = new m0.constructor({ vertexColors: true, flatShading: true }); } } if (process.env.BASEMAN) { const mo = R.meshOf.bind(R); R.meshOf = (r, f) => { const k = mo(r, f); return k.startsWith('man_') ? 'man' : k; }; } // still men in cover would hide from the camera
  for (let a = 0; a < sim.NS; a++) for (let b = 0; b < sim.NS; b++) sim.war[a][b] = false;
  const slot = (role) => sim.roster.findIndex(d => d && d.role === role);
  const rows = [['barons', ['townhall', 'barracks', 'market', 'house']], ['union', ['townhall', 'barracks', 'fort', 'chapel']], ['alliance', ['townhall', 'barracks', 'house', 'stables']],
    ['rival', ['townhall', 'barracks', 'house']], ['outsider', ['townhall', 'barracks', 'house']]];
  const SP = 17, RW = 5 * 22, H = (x, z) => sim.map.heightAt(x, z);
  // an open, dry, gentle patch near the capital for the showcase
  let cx = th.x + 10, cz = th.z + 30, bestS = 1e9;
  for (let r = 20; r < 260; r += 12) for (let a = 0; a < 6.28; a += 0.4) {
    const x0 = th.x + Math.cos(a) * r, z0 = th.z + Math.sin(a) * r; let wet = 0, lo = 1e9, hi = -1e9;
    for (let x = x0 - 20; x <= x0 + 70; x += 5) for (let z = z0 - 10; z <= z0 + RW; z += 5) { const k = sim.cellK(x, z); if (k < 0 || sim.map.water[k] || sim.map.riverD[k] < 6) wet++; else { const h = H(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); } }
    let tr = 0; for (const n of sim.nodes) if (n.amt > 0 && n.x > x0 - 30 && n.x < x0 + 80 && n.z > z0 - 20 && n.z < z0 + RW + 10) tr++;
    const sc = wet * 3 + (hi - lo) + tr * 0.5; if (hi >= lo && sc < bestS) { bestS = sc; cx = x0; cz = z0; }
  }
  console.log('showcase at', Math.round(cx), Math.round(cz), 'score', bestS.toFixed(1));
  for (const pr of sim.props) if (pr.x > cx - 30 && pr.x < cx + 80 && pr.z > cz - 20 && pr.z < cz + RW + 10) pr.hp = 0; R.refreshProps();
  for (const q of sim.squads) if (q.x > cx - 35 && q.x < cx + 85 && q.z > cz - 25 && q.z < cz + RW + 15) q.m.length = 0;
  for (const bb of sim.buildings.slice()) if (bb.x > cx - 35 && bb.x < cx + 85 && bb.z > cz - 25 && bb.z < cz + RW + 15) sim.destroyBuilding(bb, null);
  rows.forEach(([role, list], r) => { const f = slot(role); if (f < 0) return;
    list.forEach((type, i) => { const b = sim.placeBuilding(f, type, cx + i * SP, cz + r * 22, true); if (b) { b.rot = 0; b.hp = b.max; } });
    ['line', 'cav', 'sharp'].forEach((ro, k) => { const q = sim.spawnSquad(f, ro, cx - 16 + (k - 1) * 4.5, cz + r * 22 + 6); if (q) { q.hx = 0; q.hz = 1; q.hold = true; } }); });
  for (let i = 0; i < 20 * 2; i++) sim.step(0.05); sim.ev.length = 0;
  for (const bb of sim.buildings) if (bb.x > cx - 35 && bb.x < cx + 85 && bb.z > cz - 25 && bb.z < cz + RW + 15 && bb.type === 'rubble') bb.hp = 0;
  const at = (x, z, d, yaw = 0) => { sim.t = 480 + 1080 * 0.18; R.lookAt(x, z, true); R.cam.tdist = R.cam.dist = d; R.cam.tyaw = R.cam.yaw = yaw; frames(20); };
  rows.forEach(([role], r) => { at(cx + 14, cz + r * 22 + 2, 36, 0.35); shot(`factions_${quality}_${role}`); });
  const mid = (role) => { const f = slot(role), qs = sim.squads.filter(q => q.f === f && q.m.length && Math.abs(q.x - (cx - 16)) < 20 && q.z > cz - 20 && q.z < cz + RW + 20); return qs.length ? [qs.reduce((a, q) => a + q.x, 0) / qs.length, qs.reduce((a, q) => a + q.z, 0) / qs.length] : [cx - 16, cz]; };
  for (const role of ['barons', 'union', 'alliance', 'rival', 'outsider']) { const [x, z] = mid(role); console.log(role, 'troops at', Math.round(x), Math.round(z), sim.squads.filter(q => q.f === slot(role) && q.m.length && Math.abs(q.z - cz - 50) < 90 && Math.abs(q.x - cx) < 80).map(q => q.role + '@' + Math.round(q.x) + ',' + Math.round(q.z) + ' n' + q.m.length).slice(0, 6).join(' ')); at(x, z, 15, 0.5); console.log('cam', R.cam.x|0, R.cam.z|0, R.cam.dist, 'counts', ['man_barons','man_rival','man_outsider','man_alliance','rider_barons','union0','union1','union2'].map(k => k + ':' + (R.uMeshes[k] ? R.uMeshes[k].count + (R.uMeshes[k].visible ? 'v' : 'h') : '-')).join(' ')); shot(`factions_${quality}_troops_${role}`); }
  at(cx + 18, cz + 50, 100, 0.25); shot(`factions_${quality}_all`); console.log('stats', JSON.stringify(R.stats()));
} else if (plan === 'mission') {
  // Mission 1: Magnolia Hall, the Mississippi map, a rival plantation (2.0)
  game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(4);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital);
  for (let i = 0; i < 20 * 20; i++) sim.step(0.05); sim.ev.length = 0;
  R.lookAt(th.x, th.z + 2, true); R.cam.tdist = R.cam.dist = 30; frames(20); shot(`mission_${quality}_home_close`);
  R.cam.tdist = R.cam.dist = 70; frames(20); shot(`mission_${quality}_home`);
  const rv = sim.bById.get(sim.factions[3].capital); if (rv) { R.lookAt(rv.x, rv.z, true); R.cam.tdist = R.cam.dist = 45; frames(20); shot(`mission_${quality}_rival`); }
  console.log('stats', JSON.stringify(R.stats()));
} else if (plan === 'workers') {
  // economy close-ups: workers chopping, mining, hunting and carrying loads home (1.8)
  if ($('mSeed')) $('mSeed').value = '777';
  game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital);
  const ws = sim.squads.filter(q => q.f === P && q.role === 'worker');
  const types = ['tree', 'tree', 'herd', 'silver', 'tree'];
  ws.forEach((w, i) => { const n = sim.nearestNode(types[i], th.x, th.z); if (n) sim.cmdGather([w.id], n.id); });
  for (let k = 0; k < 4; k++) { sim.squads.filter(q => q.f === P && q.role === 'worker'); }
  sim.factions[P].res.food += 200; for (let i = 0; i < 3; i++) sim.cmdTrain(th.id, 'worker');
  for (let i = 0; i < 20 * 26; i++) sim.step(0.05); sim.ev.length = 0;
  const cx = ws.reduce((a, w) => a + w.x, 0) / ws.length, cz = ws.reduce((a, w) => a + w.z, 0) / ws.length;
  R.lookAt(cx, cz, true); R.cam.tdist = R.cam.dist = 26; frames(20); shot(`workers_${quality}_close`);
  R.cam.tdist = R.cam.dist = 55; frames(20); shot(`workers_${quality}_default`);
  console.log('stats', JSON.stringify(R.stats()), 'xray meshes drawn', Object.values(R.uMeshes).filter(m => m.userData.xray && m.userData.xray.visible).length);
  console.log('worker states', ws.map(w => `${w.order.type}/${w.order.st}/${w.working}/${w.carry ? w.carry.a.toFixed(0) : 0}`).join(' '));
} else if (plan === 'wk41') {
  // 4.1: Mr. Pena's worker figures close up at each job (trees hidden for the close-ups), then the usual RTS view
  if ($('mSeed')) $('mSeed').value = '777';
  game.startSandbox({ seed: 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital);
  console.log('workersOn', R.workersOn, 'figs', R.wClips && Object.keys(R.wClips).join(','));
  { // jsdom loads no images: decode the figures' albedo here and hand it to their materials, as the browser would
    const { WORKER_TEX } = await import('../src/workers.js'); const sharp = (await import('sharp')).default; const THREE = await import('three');
    for (const f in WORKER_TEX) { const { data, info } = await sharp(Buffer.from(WORKER_TEX[f].split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const t = new THREE.DataTexture(new Uint8Array(data), info.width, info.height); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
      for (const m of R.workerMats) if (m.map === R.workerTex[f]) { m.map = t; m.needsUpdate = true; } R.workerTex[f] = t; } }
  sim.factions[P].res.food += 600; sim.factions[P].res.wood += 400; for (let i = 0; i < 6; i++) sim.cmdTrain(th.id, 'worker');
  for (let i = 0; i < 20 * 40; i++) sim.step(0.05);
  const ws = sim.squads.filter(q => q.f === P && q.role === 'worker');
  const types = ['tree', 'herd', 'silver', 'tree', 'silver', 'tree', 'herd', 'tree', 'tree', 'tree', 'tree'];
  ws.forEach((w, i) => { const n = sim.nearestNode(types[i % types.length], th.x, th.z); if (n) sim.cmdGather([w.id], n.id); });
  for (let i = 0; i < 20 * 30; i++) sim.step(0.05); sim.ev.length = 0;
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
  frames(5);
  const hideTrees = (h) => R.treeMeshes.forEach(l => l.forEach(m => { m.userData.hid = h; })); const ou = R.updateTrees ? R.updateTrees.bind(R) : null;
  if (ou) R.updateTrees = function (...a) { ou(...a); if (this._hideT) this.treeMeshes.forEach(l => l.forEach(m => { m.visible = false; if (m.userData.xray) m.userData.xray.visible = false; })); };
  R._hideT = true;
  const seenJob = new Set(); let n = 0;
  for (const w of ws) {
    const job = w.order && w.order.type === 'gather' ? (w.moving ? (w.carry && w.carry.a > 0.5 ? 'carry' : 'walk') : 'work' + w.working) : 'idle';
    if (seenJob.has(job) || n >= 6) continue; seenJob.add(job); n++;
    R.lookAt(w.x, w.z, true); R.cam.tdist = R.cam.dist = 11; frames(6);
    shot(`wk41_${job}_${quality}`);
    const st = R.wAnimSt.get(w.m[0]); console.log(job, 'clip', st && st.c, 'fig', R.meshOf(w.role, w.f));
  }
  { // showcase: a row of workers at every job, two factions (paused, so the poses hold)
    const other = sim.factions.findIndex((f, i) => i !== P && f && !f.hollow && f.key !== sim.factions[P].key); const row = [];
    const jobs = ['idle', 'walk', 'carry', 1, 2, 3, 4, 5, 'carry', 'walk', 1, 2];
    const bx = th.x + 14, bz = th.z + 16;
    jobs.forEach((j, i) => { const s = sim.spawnSquad(i % 2 ? (other >= 0 ? other : P) : P, 'worker', bx + (i % 6) * 2.6, bz + Math.floor(i / 6) * 3.4); s.hx = 0.5; s.hz = 0.86; row.push([s, j]); });
    sim.paused = true; game.paused = true;
    const setJ = () => { for (const [s, j] of row) { const m = s.m[0]; s.order = { type: 'idle' }; s.target = null;
      if (j === 'walk' || j === 'carry') { m.mv = 1; s.moving = true; m.walk = (m.walk || 0) + 0.05; s.working = 0; s.carry = j === 'carry' ? { t: ['wood', 'food', 'silver', 'glass'][Math.floor(Math.random() * 4)], a: 8 } : null; }
      else { m.mv = 0; s.moving = false; s.working = j === 'idle' ? 0 : j; s.carry = null; } } };
    const ou2 = R.syncUnits.bind(R); R.syncUnits = function (dt) { setJ(); return ou2(dt); };
    R.lookAt(bx + 6.5, bz + 1.7, true); R.cam.tdist = R.cam.dist = 15; frames(8); shot(`wk41_row_close_${quality}`);
    frames(7); shot(`wk41_row_close2_${quality}`);
    R.cam.tdist = R.cam.dist = 34; frames(8); shot(`wk41_row_mid_${quality}`);
    R._hideT = false; R.cam.tdist = R.cam.dist = 55; frames(8); shot(`wk41_row_far_${quality}`);
    R.syncUnits = ou2; sim.paused = false; game.paused = false; for (const [s] of row) { s.m.length = 0; }
  }
  R._hideT = false;
  const cx = ws.reduce((a, w) => a + w.x, 0) / ws.length, cz = ws.reduce((a, w) => a + w.z, 0) / ws.length;
  R.lookAt(cx, cz, true); R.cam.tdist = R.cam.dist = 30; frames(20); shot(`wk41_close_${quality}`);
  R.cam.tdist = R.cam.dist = 55; frames(20); shot(`wk41_default_${quality}`);
  console.log('stats', JSON.stringify(R.stats()));
  console.log('worker states', ws.map(w => `${w.order.type}/${w.order.st}/${w.working}/${w.carry ? w.carry.a.toFixed(0) : 0}`).join(' '));
} else if (plan === 'wkperf') {
  // 4.1: cost of many workers. Same scene for any build: N workers by the Town Hall, a third walking, a third gathering.
  game.startSandbox({ seed: 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital), N = +(process.env.NW || 240);
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
  const ids = []; for (let i = 0; i < N; i++) { const s = sim.spawnSquad(P, 'worker', th.x + 10 + (i % 16) * 1.6, th.z + 10 + Math.floor(i / 16) * 1.6); ids.push(s.id); }
  const tr = sim.nearestNode('tree', th.x, th.z);
  sim.cmdMove(ids.filter((_, i) => i % 3 === 0), th.x - 30, th.z + 25, false); if (tr) sim.cmdGather(ids.filter((_, i) => i % 3 === 1), tr.id);
  for (let i = 0; i < 40; i++) sim.step(0.05);
  for (const d of [30, 55]) {
    R.lookAt(th.x + 22, th.z + 22, true); R.cam.tdist = R.cam.dist = d; frames(10);
    let t0 = performance.now ? 0 : 0; const T = Date.now; let a = T(); for (let i = 0; i < 200; i++) R.syncUnits(1 / 60); const sy = (T() - a) / 200;
    a = T(); frames(15); const fr = (T() - a) / 15;
    console.log(`dist ${d}: syncUnits ${sy.toFixed(3)} ms, frame (software GL) ${fr.toFixed(1)} ms`, JSON.stringify(R.stats()));
  }
} else if (plan === 'solperf') {
  // 4.2: cost of a big Compact army (line infantry). Same scene for any build: N squads by the Town Hall, a third marching.
  game.startSandbox({ seed: 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer, P = sim.player, th = sim.bById.get(sim.factions[P].capital), N = +(process.env.NS || 40);
  const C = sim.factions.findIndex((f, i) => f && sim.lookKey(i) === 'compact'); const F = C >= 0 ? C : P;
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
  const ids = []; for (let i = 0; i < N; i++) { const s = sim.spawnSquad(F, 'line', th.x + 12 + (i % 8) * 7, th.z + 12 + Math.floor(i / 8) * 7); ids.push(s.id); }
  sim.cmdMove(ids.filter((_, i) => i % 3 === 0), th.x - 30, th.z + 60, false);
  for (let i = 0; i < 40; i++) sim.step(0.05);
  let men = 0; for (const id of ids) men += sim.sqById.get(id).m.length; console.log('men', men, 'mesh', R.meshOf('line', F));
  for (const d of [30, 55, 100]) {
    R.lookAt(th.x + 36, th.z + 26, true); R.cam.tdist = R.cam.dist = d; frames(10);
    const T = Date.now; let a = T(); for (let i = 0; i < 200; i++) R.syncUnits(1 / 60); const sy = (T() - a) / 200;
    a = T(); frames(15); const fr = (T() - a) / 15;
    console.log(`dist ${d}: syncUnits ${sy.toFixed(3)} ms, frame (software GL) ${fr.toFixed(1)} ms`, JSON.stringify(R.stats()));
  }
} else if (plan === 'sol42') {
  // 4.2: the rigged Compact soldier in the first Prologue battle: your line infantry close up, idle, marching and fighting
  $('mCampaign').click(); $('stSkip').click(); $('bfGo').click(); frames(3);
  const sim = game.sim, R = game.renderer; console.log('unionOn', R.unionOn);
  R.updateFog = function () { const D = this.fogData; for (let k = 0; k < D.length; k += 4) { D[k] = 255; D[k + 1] = 255; } this.fogTex.needsUpdate = true; }; R.updateFog();
  sim.seen = () => true;
  const mine = sim.squads.filter(s => s.f === sim.player && s.role === 'line');
  console.log('my line squads', mine.length, 'mesh', mine[0] && R.meshOf('line', mine[0].f));
  const look = (s, d, yaw) => { R.lookAt(s.x, s.z, true); R.cam.tdist = R.cam.dist = d; if (yaw !== undefined) R.cam.yaw = R.cam.tyaw = yaw; frames(4); };
  look(mine[0], 12, Math.atan2(mine[0].hx, mine[0].hz) + Math.PI); shot(`s_idle_close_${quality}`);
  look(mine[0], 40); shot(`s_idle_mid_${quality}`);
  const en = sim.squads.filter(s => s.f !== sim.player && s.role === 'line');
  sim.cmdMove(mine.map(s => s.id), en[0].x, en[0].z + 30, true); frames(60);
  look(mine[0], 13, Math.atan2(mine[0].hx, mine[0].hz) + Math.PI * 0.7); shot(`s_march_close_${quality}`);
  frames(200);
  const fighting = mine.filter(s => s.target || sim.t - (s.lf ?? -99) < 3);
  console.log('my squads fighting', fighting.length);
  const f0 = fighting[0] || mine[0]; look(f0, 13, Math.atan2(f0.hx, f0.hz) + Math.PI * 0.75); shot(`s_fight_close_${quality}`);
  frames(7); shot(`s_fight_close2_${quality}`);
  look(f0, 45); shot(`s_fight_mid_${quality}`);
  const st = {}; for (const s of mine) for (const m of s.m) { const a = R.uAnimSt.get(m); if (a) st[a.c] = (st[a.c] || 0) + 1; } console.log('clips across my line', JSON.stringify(st));
  console.log('stats', JSON.stringify(R.stats()));
} else if (plan === 'buildings') {
  // building showcase: every building type (and each faction version) around the capital, some under construction,
  // some damaged and one collapsed; screenshots at close, default and far zoom plus a night shot; draw calls and triangles.
  game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3);
  const sim = game.sim, R = game.renderer; sim.updateVision = function () { this.vis.fill(1); this.explored.fill(1); }; sim.updateVision(); sim.ai = []; sim.tickAI = () => {};
  const th = sim.bById.get(sim.factions[sim.player].capital); const cx = th.x, cz = th.z;
  for (const s of sim.squads.slice()) if (Math.hypot(s.x - cx, s.z - cz + 40) < 90) s.m.length = 0;
  for (const n of sim.nodes) if (n.type === 'tree' && n.x > cx - 75 && n.x < cx + 75 && n.z > cz + 8 && n.z < cz + 85) { n.amt = 0; R.removeTree(n.id); }
  for (const p of sim.props) if (p.x > cx - 75 && p.x < cx + 75 && p.z > cz + 8 && p.z < cz + 85) p.hp = 0; R.refreshProps();
  const base = ['house', 'farm', 'mill', 'lumber', 'mine', 'outpost', 'barracks', 'stables', 'foundry', 'chapel', 'academy', 'gazette', 'tower', 'fort', 'lodge', 'market', 'lodestar', 'town', 'rift'];
  const rows = [[0, base], [3, ['townhall', 'house', 'stables', 'chapel']], [4, ['townhall', 'house', 'chapel', 'academy', 'gazette']], [2, ['townhall', 'chapel']], [1, ['chapel', 'fort', 'townhall']]];
  const placed = []; let gx = 0, gz = 0; const SP = 15;
  for (const [f, list] of rows) for (const type of list) {
    const x = cx - 60 + (gx % 9) * SP, z = cz + 18 + Math.floor(gx / 9) * SP; gx++;
    const b = sim.placeBuilding(type === 'town' ? 6 : type === 'rift' ? 5 : f, type, x, z, true); if (b) { b.rot = 0; placed.push(b); }
  }
  // construction stages and damage on the first row
  [0.15, 0.45, 0.8].forEach((p, i) => { const b = placed[i + 6]; if (b) { b.built = false; b.prog = p; } });
  [0.55, 0.3, 0.12].forEach((h, i) => { const b = placed[i + 1]; if (b) b.hp = b.max * h; });
  const gone = placed[5]; if (gone) sim.destroyBuilding(gone, null);
  frames(4);
  const midx = cx, midz = cz + 40;
  const at = (x, z, d, yaw = 0) => { R.lookAt(x, z, true); R.cam.tdist = R.cam.dist = d; R.cam.tyaw = R.cam.yaw = yaw; frames(3); };
  sim.t = 480 + 1080 * 0.12; // morning light
  at(midx, midz, 70); shot(`bl_${quality}_default`); console.log('default', JSON.stringify(R.stats()), JSON.stringify(R.bStats || {}));
  at(cx - 52, cz + 22, 32, 0.5); shot(`bl_${quality}_close_build`); console.log('close', JSON.stringify(R.stats()), JSON.stringify(R.bStats || {}));
  at(cx + 20, cz + 35, 34, -0.6); shot(`bl_${quality}_close_factions`); console.log('close2', JSON.stringify(R.stats()), JSON.stringify(R.bStats || {}));
  at(cx + 40, cz + 55, 40, 0.3); shot(`bl_${quality}_close_variants`);
  at(midx, midz, 165); shot(`bl_${quality}_far`); console.log('far', JSON.stringify(R.stats()), JSON.stringify(R.bStats || {}));
  sim.t = 480 + 1080 * 0.47; frames(30); at(cx - 30, cz + 25, 45, 0.2); shot(`bl_${quality}_night`);
  let worst = frames(120); console.log('worst frame ms (headless, software GL)', worst);
} else if (plan === 'cmp') {
  game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
  const sim = game.sim, R = game.renderer, home = sim.bById.get(sim.factions[sim.player].capital);
  for (const [name, d] of [['close', 30], ['default', 70], ['far', 170]]) { R.lookAt(home.x, home.z + 30, true); R.cam.tdist = R.cam.dist = d; frames(8); console.log('VIEW', name, JSON.stringify(R.stats()), R.treeStats ? JSON.stringify(R.treeStats) : ''); shot('cmp_' + name); }
} else if (plan === 'cover') {
  // 2.4: rifle pits, a shell crater, fallen logs and the cover preview marks round the cursor, in Mission 1
  game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
  const sim = game.sim, R = game.renderer, ui = game.ui, P = sim.player, home = sim.bById.get(sim.factions[P].capital);
  const army = sim.squads.filter(s => s.f === P && s.role === 'line');
  const sq = army[0]; const cx = home.x + 22, cz = home.z + 4;
  for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 14) n.amt = 0;
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 14 || p.dyn);
  for (let i = 0; i < 4; i++) sim.props.push({ x: cx - 4 + i * 2.4, z: cz - 6, rot: 0, type: 1, hp: 3 });
  for (let i = 0; i < 3; i++) sim.props.push({ x: cx + 6, z: cz + 2 + i * 2.4, rot: Math.PI / 2, type: 0, hp: 1 });
  sim.addNode('tree', cx - 7, cz + 5, 120, { kind: 1, s: 1, rot: 0 }); sim.addNode('tree', cx - 6, cz + 7, 120, { kind: 1, s: 1.1, rot: 1 });
  sim.rebuildGrids(); R.refreshProps(); R.refreshResources && R.refreshResources(); if (R.buildTrees) { /* trees added after build: keep */ }
  sq.x = cx; sq.z = cz + 5; for (const m of sq.m) { m.x = cx + (Math.random() - 0.5) * 5; m.z = cz + 5 + (Math.random() - 0.5) * 2; }
  sq.thX = cx; sq.thZ = cz - 40; sq.thT = sim.t; sim.cmdDig([sq.id]); for (let i = 0; i < 200; i++) sim.step(0.05);
  const gun = sim.squads.find(s => s.f === P && s.role === 'art') || sim.spawnSquad(P, 'art', cx, cz + 30);
  sim.splash(gun, cx - 6, cz + 6, 3.6, 0); sim.splash(gun, cx + 2, cz - 12, 3.6, 0);
  sim.rebuildGrids(); R.refreshProps(); sim.ev.length = 0;
  R.lookAt(cx, cz, true); R.cam.tdist = R.cam.dist = 34; frames(10);
  const st0 = R.stats();
  ui.sel.clear(); ui.sel.add(sq.id);
  const enemy = sim.spawnSquad(1, 'line', cx, cz - 40); sim.updateVision(true);
  const p0 = R.project(cx, R.heightAt(cx, cz), cz); ui.mouse.x = p0.x; ui.mouse.y = p0.y; ui.mouse.inside = true; frames(10);
  shot(`cover_${quality}_preview`); const st1 = R.stats();
  console.log('pits', sim.props.filter(p => p.type === 3).length, 'craters', sim.props.filter(p => p.type === 4).length, 'logs', sim.props.filter(p => p.type === 5).length, 'marks', 0);
  console.log('calls without/with preview', st0.calls, st1.calls, 'tris', st0.tris, st1.tris);
  R.cam.tdist = R.cam.dist = 18; frames(10); shot(`cover_${quality}_close`);
} else if (plan === 'works') {
  // 2.7: fences, stone walls (whole and broken), an earthen berm, a garrisoned watchtower and fort under fire, in Mission 1
  game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
  const sim = game.sim, R = game.renderer, ui = game.ui, P = sim.player, home = sim.bById.get(sim.factions[P].capital);
  sim.updateVision = function () { this.vis.fill(1); this.explored.fill(1); }; sim.updateVision();
  const cx = home.x + 30, cz = home.z + 6;
  for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 34) { n.amt = 0; R.removeTree(n.id); }
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 34 || p.dyn);
  for (const s of sim.squads.slice()) if (Math.hypot(s.x - cx, s.z - cz) < 40 && s.f !== P) s.m.length = 0;
  for (let i = 0; i < 5; i++) sim.props.push({ x: cx - 18 + i * 2.4, z: cz - 14, rot: 0, type: 1, hp: i === 2 ? 2 : 3 });
  for (let i = 0; i < 5; i++) sim.props.push({ x: cx - 20, z: cz - 10 + i * 2.4, rot: Math.PI / 2, type: 0, hp: 1 });
  sim.rebuildGrids(); R.refreshProps();
  const fb = sim.placeBuilding(P, 'fort', cx + 6, cz + 2, true); fb.rot = 0;
  const tw = sim.placeBuilding(P, 'tower', cx - 10, cz + 4, true); tw.rot = 0;
  sim.factions[P].res.wood += 500;
  const r = sim.cmdBuildLine(P, [], 'berm', cx - 14, cz - 4, cx + 2, cz - 8); for (const b of r.placed || []) sim.completeBuilding(b);
  sim.rebuildGrids();
  const line = sim.squads.filter(s => s.f === P && s.role === 'line');
  for (let i = 0; i < 4; i++) { const s = line[i] || sim.spawnSquad(P, 'line', cx, cz + 14); sim.enterGarrison(s, i < 2 ? tw : fb); }
  const sh = sim.spawnSquad(P, 'sharp', cx, cz + 14); sim.enterGarrison(sh, fb);
  const behind = sim.spawnSquad(P, 'line', cx - 6, cz - 3); behind.x = cx - 6; behind.z = cz - 3.6; for (const m of behind.m) { m.x = cx - 9 + Math.random() * 7; m.z = cz - 3.2 - Math.random() * 0.6; } behind.order = { type: 'hold' };
  for (let i = 0; i < 3; i++) { const e = sim.spawnSquad(1, 'line', cx + 40, cz - 14 + i * 10); e.order = { type: 'hold' }; }
  sim.war[P][1] = sim.war[1][P] = true;
  for (let i = 0; i < 60; i++) { sim.step(0.1); if (i % 3 === 0) frames(1); }
  sim.t = 480 + 1080 * 0.18;
  const at = (x, z, d, yaw = 0) => { R.lookAt(x, z, true); R.cam.tdist = R.cam.dist = d; R.cam.tyaw = R.cam.yaw = yaw; frames(4); };
  at(cx - 2, cz - 2, 62, 0.3); shot(`works_${quality}_default`); console.log('default', JSON.stringify(R.stats()), JSON.stringify(R.bStats), JSON.stringify(R.kitStats));
  at(fb.x, fb.z, 26, 0.6); shot(`works_${quality}_fort`); console.log('fort', JSON.stringify(R.stats()));
  at(tw.x, tw.z, 20, -0.5); shot(`works_${quality}_tower`);
  at(cx - 12, cz - 9, 22, 0.15); shot(`works_${quality}_berm_walls`); console.log('kit', JSON.stringify(R.kitStats));
  at(cx - 2, cz - 2, 160, 0.3); shot(`works_${quality}_far`); console.log('far', JSON.stringify(R.stats()), JSON.stringify(R.kitStats));
  ui.sel.clear(); ui.sel.add(tw.id); ui.cardDirty = true; frames(8);
  console.log('PANEL', $('selinfo').textContent.replace(/\s+/g, ' ').slice(0, 300));
  console.log('PLAN dots', $('selinfo').querySelectorAll('.garplan .gp').length, 'on', $('selinfo').querySelectorAll('.garplan .gp.on').length);
  console.log('CARD', [...$('card').querySelectorAll('.lbl')].map(e => e.textContent).join(' | '));
  console.log('garrisons', sim.garMen(tw), sim.garMen(fb), 'posts', JSON.stringify(sim.squads.filter(s => s.gar).map(s => s.m.map(m => m.post))));
} else if (plan === 'interiors') {
  // 2.8: the new military and management buildings beside the plantation, held, with a firefight round a garrisoned house
  game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
  const sim = game.sim, R = game.renderer, ui = game.ui, P = sim.player, home = sim.bById.get(sim.factions[P].capital);
  sim.updateVision = function () { this.vis.fill(1); this.explored.fill(1); }; sim.updateVision();
  const cx = home.x - 34, cz = home.z + 4;
  for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 42) { n.amt = 0; R.removeTree(n.id); }
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 42 || p.dyn);
  for (const s of sim.squads.slice()) if (Math.hypot(s.x - cx, s.z - cz) < 46 && s.f !== P) s.m.length = 0;
  sim.rebuildGrids(); R.refreshProps();
  const put = (t, x, z, rot = 0) => { const b = sim.placeBuilding(P, t, cx + x, cz + z, true); b.rot = rot; return b; };
  const B = { hq: put('hq', -14, -12), depot: put('depot', 0, -13), hospital: put('hospital', 14, -12), bank: put('bank', 26, -12),
    stockade: put('stockade', -16, 8), emplacement: put('emplacement', 2, 14, Math.PI), signal: put('signal', 14, 8), bombproof: put('bombproof', 24, 9), house: put('house', 0, 2) };
  sim.rebuildGrids();
  const gar = (t, role, n = 1) => { for (let i = 0; i < n; i++) { const s = sim.spawnSquad(P, role, B[t].x, B[t].z + 6); sim.enterGarrison(s, B[t]); } };
  gar('stockade', 'line', 3); gar('emplacement', 'art', 3); gar('emplacement', 'line'); gar('signal', 'sharp'); gar('hq', 'line', 2); gar('house', 'sharp'); gar('bank', 'line', 2);
  for (let i = 0; i < 3; i++) { const e = sim.spawnSquad(1, 'line', cx + 6 + i * 8, cz + 44); e.order = { type: 'hold' }; }
  sim.war[P][1] = sim.war[1][P] = true;
  for (let i = 0; i < 50; i++) { sim.step(0.1); if (i % 3 === 0) frames(1); }
  sim.t = 480 + 1080 * 0.2;
  const at = (x, z, d, yaw = 0) => { R.lookAt(x, z, true); R.cam.tdist = R.cam.dist = d; R.cam.tyaw = R.cam.yaw = yaw; frames(4); };
  at(cx + 5, cz, 78, 0.25); shot(`int_${quality}_default`); console.log('default', JSON.stringify(R.stats()), JSON.stringify(R.bStats));
  at(cx - 4, cz - 12, 30, 0.35); shot(`int_${quality}_hq_depot`);
  at(cx + 20, cz - 12, 30, 0.35); shot(`int_${quality}_hospital_bank`);
  at(cx - 10, cz + 10, 32, 2.6); shot(`int_${quality}_stockade_battery`);
  at(cx + 18, cz + 8, 30, 2.8); shot(`int_${quality}_signal_bombproof`);
  at(cx + 5, cz, 170, 0.25); shot(`int_${quality}_far`); console.log('far', JSON.stringify(R.stats()), JSON.stringify(R.bStats));
  ui.sel.clear(); ui.sel.add(B.hq.id); ui.cardDirty = true; frames(8);
  console.log('PANEL', $('selinfo').textContent.replace(/\s+/g, ' ').slice(0, 320));
  console.log('FLOORS', [...$('selinfo').querySelectorAll('[data-floor]')].map(e => e.textContent).join(' | '));
  shot(`int_${quality}_hq_selected`);
  console.log('garrisons', Object.entries(B).map(([k, b]) => `${k} ${sim.garMen(b)}`).join(', '));
} else if (plan === 'lens') {
  // 4.4: the interior lens (roofs off) and the floor focus on multi-level buildings, with men on every floor
  game.camp = { stage: 3, roster: null, seed: 4242, difficulty: 'normal', start: 0, lost: 0 }; game.startMission(); frames(6);
  const sim = game.sim, R = game.renderer, ui = game.ui, P = sim.player, home = sim.bById.get(sim.factions[P].capital);
  sim.updateVision = function () { this.vis.fill(1); this.explored.fill(1); }; sim.updateVision();
  // dry, open ground near home: every sample in 30 m above the water and no buildings
  let cx = home.x - 34, cz = home.z + 4, bestS = -1;
  for (let a = 0; a < 24; a++) for (const rr of [40, 55, 70]) {
    const x = home.x + Math.cos(a / 24 * 6.283) * rr, z = home.z + Math.sin(a / 24 * 6.283) * rr; let ok = 0;
    for (let q = 0; q < 40; q++) { const qa = q * 2.4, qr = Math.sqrt(q / 40) * 30, px = x + Math.cos(qa) * qr, pz = z + Math.sin(qa) * qr; if (R.heightAt(px, pz) > 0.6 && !sim.buildings.some(b => Math.hypot(b.x - px, b.z - pz) < b.r + 3)) ok++; }
    if (ok > bestS) { bestS = ok; cx = x; cz = z; }
  }
  console.log('site', cx.toFixed(0), cz.toFixed(0), bestS + '/40 dry');
  for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 70) { n.amt = 0; R.removeTree(n.id); }
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 42 || p.dyn);
  for (const s of sim.squads.slice()) if (Math.hypot(s.x - cx, s.z - cz) < 46 && s.f !== P) s.m.length = 0;
  sim.rebuildGrids(); R.refreshProps();
  const put = (t, x, z, rot = 0) => { const b = sim.placeBuilding(P, t, cx + x, cz + z, true); b.rot = rot; return b; };
  const B = { hq: put('hq', -14, -12), bank: put('bank', 0, -13), barracks: put('barracks', 14, -12), house: put('house', 26, -12), chapel: put('chapel', -8, 6), academy: put('academy', 8, 6) };
  sim.rebuildGrids();
  const gar = (t, role, n = 1) => { const out = []; for (let i = 0; i < n; i++) { const s = sim.spawnSquad(P, role, B[t].x, B[t].z + 6); sim.enterGarrison(s, B[t]); out.push(s); } return out; };
  const hqMen = gar('hq', 'line', 3); gar('bank', 'line', 2); gar('barracks', 'line', 2); gar('house', 'sharp'); gar('chapel', 'sharp', 2); gar('academy', 'line', 2);
  for (let i = 0; i < 40; i++) { sim.step(0.1); if (i % 4 === 0) frames(1); }
  sim.t = 480 + 1080 * 0.2;
  const at = (x, z, d, yaw = 0, pitch) => { R.lookAt(x, z, true); R.cam.tdist = R.cam.dist = d; R.cam.tyaw = R.cam.yaw = yaw; frames(4); };
  const lvOf = (s) => { const d = sim.garDef(B.hq); return s.m.map(m => d.posts[m.post] ? d.posts[m.post].sec : -1).join(','); };
  console.log('hq secs per squad', hqMen.map(lvOf).join(' | '));
  const sel = (ids) => { ui.sel.clear(); for (const id of ids) ui.sel.add(id); ui.cardDirty = true; frames(3); };
  const stats = (tag) => console.log(tag, JSON.stringify(R.stats()), 'slabs', R.slabStats, 'lensed', R.lensMap.size);
  at(cx + 2, cz - 4, 70, 0.3); shot(`lens_${quality}_off`); stats('off');
  ui.toggleLens(true); frames(3); shot(`lens_${quality}_on`); stats('on');
  at(B.hq.x, B.hq.z, 15, 0.45); shot(`lens_${quality}_hq_on`);
  // a squad on the upper floor of the HQ, then step down through the floors
  const d = sim.garDef(B.hq); const up = hqMen.find(s => s.m.some(m => d.posts[m.post] && d.posts[m.post].sec === 1)) || hqMen[0];
  sel([up.id]); shot(`lens_${quality}_hq_focus_auto`); stats('focus');
  console.log('focus', JSON.stringify([...R.lensMap].map(([k, e]) => [sim.bById.get(k).type, e.focus, +e.cut.toFixed(2)]).filter(x => x[1] >= 0)));
  for (const [tag, dir] of [['down1', -1], ['down2', -1], ['up', 1]]) { ui.stepLevel(dir); frames(3); shot(`lens_${quality}_hq_${tag}`); console.log(tag, JSON.stringify([...R.lensMap].filter(([, e]) => e.focus >= 0).map(([k, e]) => [sim.bById.get(k).type, e.lv.levels[e.focus].name]))); }
  ui.toggleLens(false); frames(3); shot(`lens_${quality}_hq_focus_lensoff`);
  sel([]); at(B.bank.x, B.bank.z, 14, 2.6); ui.toggleLens(true); sel([B.bank.id]); ui.stepLevel(-1); ui.stepLevel(-1); ui.stepLevel(-1); frames(3); shot(`lens_${quality}_bank_vault`);
  { const e = R.lensMap.get(B.bank.id); console.log('bank lens', e && e.focus, e && e.cut, 'slabs', R.slabStats, JSON.stringify([...R.slabs.geometry.attributes.aSlab.array.slice(0, R.slabStats)].map(v => +v.toFixed(2))));
    const um = Object.values(R.uMeshes).filter(m => m.count); const codes = []; for (const m of um) { const A = m.geometry.attributes.aAnim.array; for (let i = 0; i < m.count; i++) if (A[i * 3 + 2] >= 999) codes.push(Math.round(A[i * 3 + 2])); } console.log('dim codes', codes.slice(0, 40).join(',')); }
  sel([]); at(B.chapel.x + 8, B.chapel.z, 24, 0.9); shot(`lens_${quality}_chapel_academy`);
  // frame cost: the same view with the lens off and on, 120 frames each
  at(cx + 2, cz - 4, 70, 0.3); const T = () => { const t0 = Date.now(); frames(60); return (Date.now() - t0) / 60; };
  ui.toggleLens(false); sel([]); frames(10); const off = T(); ui.toggleLens(true); sel([up.id]); frames(10); const on = T();
  console.log('frame ms (this machine, software GL) off', off.toFixed(1), 'on', on.toFixed(1), JSON.stringify(R.stats()));
  console.log('errors', errors.length, errors.slice(0, 5).join('\n'));
} else if (plan === 'sandbox') {
  game.startSandbox({ seed: +$('mSeed').value || 777, campaign: false }); frames(3); shot(`sb_${quality}_start`);
  const sim = game.sim; const cam = () => JSON.stringify(game.renderer.cam, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v);
  sim.t = 470; let w = frames(300); console.log('worst ms', w, 'noon', sim.noonDone, 'clock', sim.clock().toFixed(2), cam());
  shot(`sb_${quality}_noon`); w = frames(1800); console.log('clock', sim.clock().toFixed(2), cam()); shot(`sb_${quality}_noon2`);
  sim.t = 480 + 1080 * 0.45; frames(60); console.log('clock', sim.clock().toFixed(2)); shot(`sb_${quality}_night`);
  game.renderer.cam.tdist = 160; frames(30); shot(`sb_${quality}_far`);
  console.log('res bar', $('resbar').textContent.slice(0, 160));
}
console.log('errors', errors.length); for (const e of errors.slice(0, 12)) console.log(' ', e.slice(0, 400));
process.exit(0);
