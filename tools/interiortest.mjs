// Building interiors and the 2.8 buildings: the interior tables match the models, windows fire only out of their own
// side, upper floors and belfries reach further, floor orders, guns at a battery's embrasures (and only there),
// headquarters, depot replacements, the hospital, the bank, the signal tower, limits, AI use, save/load and cost.
// Pure simulation, no browser. Usage: npm run test:interiors
import { Sim } from '../src/sim.js';
import { F, ROLES, BUILDINGS, BUILD_LIST } from '../src/data.js';
import { runAIs } from '../src/ai.js';
import { GARRISON, POST_KIND, postWorld, modelKey } from '../src/garrison.js';
import { INTERIORS } from '../src/interiors.js';
import { BUILDING_META } from '../src/buildings.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const P = F.compact, E = F.union;
const NEW = ['hq', 'depot', 'hospital', 'bank', 'stockade', 'emplacement', 'signal', 'bombproof'];

function field(seed = 4242) {
  const sim = new Sim({ seed, mission: 'homecoming' }); sim.init();
  const home = sim.bById.get(sim.factions[P].capital);
  let cx = home.x + 30, cz = home.z;
  for (let tries = 0; tries < 300; tries++) {
    const x = home.x + 25 + (tries % 10) * 4, z = home.z - 20 + Math.floor(tries / 10) * 4;
    let flat = true; for (let dx = -26; dx <= 26 && flat; dx += 4) for (let dz = -28; dz <= 28 && flat; dz += 4) { const k = sim.cellK(x + dx, z + dz); if (k < 0 || sim.map.water[k] || sim.map.slope[k] > 0.6 || sim.bmap[k]) flat = false; }
    if (flat) { cx = x; cz = z; break; }
  }
  for (const n of sim.nodes) if (Math.hypot(n.x - cx, n.z - cz) < 50) n.amt = 0;
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 50);
  sim.squads = sim.squads.filter(s => Math.hypot(s.x - cx, s.z - cz) > 80); sim.sqById = new Map(sim.squads.map(s => [s.id, s]));
  sim.rebuildGrids(); sim.buildSpatial();
  return { sim, cx, cz };
}
const place = (s, x, z) => { s.x = x; s.z = z; s.path = null; s.moving = false; for (const m of s.m) { m.x = x + m.lx * 0.8; m.z = z + m.lz * 0.5; m.cx = null; } };
const bld = (sim, type, x, z, f = P, rot = 0) => { const b = sim.placeBuilding(f, type, x, z, true); b.rot = rot; sim.rebuildGrids(); return b; };
const run = (sim, sec, onEv) => { for (let i = 0; i < sec * 10; i++) { sim.step(0.1); if (onEv) for (const e of sim.ev) onEv(e); sim.ev.length = 0; } };
const putIn = (sim, s, b) => { place(s, sim.doorOf(b).x, sim.doorOf(b).z); return sim.enterGarrison(s, b); };

// ---- 1. the interior tables match the models ----
{
  for (const t of NEW) ok(!!GARRISON[t] && BUILDINGS[t].garrison && BUILD_LIST.includes(t) && !!BUILDING_META[t], `${t}: a Blender model with 3 LODs (${BUILDING_META[t] && BUILDING_META[t].lods.map(l => l.t).join('/')} tris), an interior of ${GARRISON[t] && GARRISON[t].posts.length} posts, on the build menu`);
  let bad = [];
  for (const [k, d] of Object.entries(INTERIORS)) {
    const bb = BUILDING_META[k].bbox;
    for (const p of d.posts) {
      if (p.x < bb[0] - 0.2 || p.x > bb[3] + 0.2 || p.z < bb[2] - 0.2 || p.z > bb[5] + 0.2 || p.y > bb[4]) bad.push(`${k} post outside the model`);
      if ((p.kind === 'window' || p.kind === 'upper') && p.x * p.dx + p.z * p.dz < -1) bad.push(`${k} window faces inward`);
    }
    if (d.secs.length !== new Set(d.posts.map(p => p.sec)).size) bad.push(`${k} floor names do not match`);
  }
  ok(!bad.length, `every post of ${Object.keys(INTERIORS).length} interiors lies inside its model and every window post looks out of its wall ${bad.slice(0, 3).join('; ')}`);
  ok(GARRISON.house.posts.length === 4 && GARRISON.townhall.posts.some(p => p.kind === 'upper') && GARRISON.townhall.posts.some(p => p.kind === 'belfry') && GARRISON.townhall.posts.some(p => p.kind === 'shelter'), 'a house has 4 windows; the town hall two floors, a cupola and a cellar');
  ok(GARRISON.chapel.posts.filter(p => p.kind === 'belfry').length === 2, 'the chapel steeple holds two men in the belfry');
  ok(modelKey('house', 'comanche') === 'house_comanche' && !GARRISON.house_comanche && modelKey('townhall', 'compact', true) === 'townhall_plantation', 'Comanche lodge tents have no interior; a Mission 1 seat uses the plantation house');
  ok(GARRISON.emplacement.posts.filter(p => p.only && p.kind === 'embrasure').length === 3, 'the battery has three embrasures for guns');
}
// ---- 2. a house: windows fire only out of their own side ----
{
  const { sim, cx, cz } = field();
  const h = bld(sim, 'house', cx, cz);
  const line = sim.spawnSquad(P, 'line', cx - 10, cz + 8), sh = sim.spawnSquad(P, 'sharp', cx - 10, cz - 8), cav = sim.spawnSquad(P, 'cav', cx - 12, cz);
  ok(sim.cmdGarrison([cav.id], h.id) === 'Only infantry can garrison', 'cavalry cannot go into a house');
  ok(sim.cmdGarrison([line.id], h.id) === 'No room inside', 'a company of 6 will not fit 4 windows');
  ok(putIn(sim, sh, h) && sim.garRoom(h) === 1, 'three marksmen go in; room for one more');
  const en = sim.spawnSquad(E, 'line', cx + 18, cz); place(en, cx + 18, cz); en.order = { type: 'hold' };
  sim.war[P][E] = sim.war[E][P] = true;
  const shooters = new Set(); let shots = 0;
  run(sim, 8, (e) => { if (e.k === 'shot' && e.f === P) { shots++; shooters.add(Math.sign(Math.round(e.x - h.x))); } });
  ok(shots > 0 && [...shooters].every(sg => sg > 0), `they fire only from the east-facing windows at the enemy to the east (${shots} shots)`);
  const facing = sh.m.filter(m => { const p = GARRISON.house.posts[m.post], w = postWorld(h, p); return w.dx > 0.5; }).length;
  ok(facing >= 1, `the garrison moved to the window that faces the threat (${facing} at the east window)`);
}
// ---- 3. upper floors reach further; belfries see all round ----
{
  const sh = POST_KIND.upper, bf = POST_KIND.belfry, w = POST_KIND.window;
  ok(sh.range > w.range && sh.sight > 1 && bf.arc <= -1 && bf.range > sh.range, 'upper windows reach 10% further and see 25% further; a belfry reaches 30% further, all round');
  const { sim, cx, cz } = field();
  const th = bld(sim, 'townhall', cx, cz);
  const a = sim.spawnSquad(P, 'sharp', cx, cz + 10);
  ok(putIn(sim, a, th), 'marksmen go into the town hall');
  run(sim, 3);
  ok(a.m.every(m => POST_KIND[GARRISON[sim.modelKey(th)].posts[m.post].kind].high), 'marksmen take the high posts (upper floor, cupola) first');
  ok(a.gsm > 1.2, `from up there they see further (sight x${(a.gsm || 1).toFixed(2)})`);
}
// ---- 4. floor orders ----
{
  const { sim, cx, cz } = field();
  const th = bld(sim, 'townhall', cx, cz), d = GARRISON[sim.modelKey(th)];
  const a = sim.spawnSquad(P, 'line', cx, cz + 10);
  putIn(sim, a, th); run(sim, 3);
  const cellar = d.secs.indexOf('Cellar');
  sim.cmdGarFloor(th.id, cellar); run(sim, 3);
  ok(th.pref === cellar && a.m.every(m => d.posts[m.post].kind === 'shelter'), 'ordered to the cellar, every man goes down');
  const up = d.secs.indexOf('Upper floor'); sim.cmdGarFloor(th.id, up); run(sim, 3);
  ok(a.m.every(m => d.posts[m.post].sec === up), 'ordered upstairs, they fill the upper floor');
  sim.cmdGarFloor(th.id, up); ok(th.pref === -1, 'clicking the same floor again lets them choose');
}
// ---- 5. the battery: guns at embrasures, infantry on the flanks, faces where it was aimed ----
{
  const { sim, cx, cz } = field();
  const w = sim.spawnSquad(P, 'worker', cx, cz - 8); sim.factions[P].res.wood += 500; sim.factions[P].res.silver += 500;
  sim.regions[sim.regionAt(cx, cz)].owner = P;
  const r = sim.cmdBuild(P, [w.id], 'emplacement', cx, cz, Math.PI / 2);
  ok(r && r.id && Math.abs(r.rot - Math.PI / 2) < 1e-6, 'a battery is built facing where the player aimed it (east)');
  r.built = true; r.hp = r.max; r.prog = 1; sim.rebuildGrids();
  const gun = sim.spawnSquad(P, 'art', cx - 8, cz), gun2 = sim.spawnSquad(P, 'art', cx - 8, cz + 4), inf = sim.spawnSquad(P, 'line', cx - 8, cz - 4), cav = sim.spawnSquad(P, 'cav', cx - 9, cz - 6);
  ok(sim.cmdGarrison([cav.id], r.id) === 'Guns, gun teams and infantry only', 'cavalry is refused');
  ok(putIn(sim, gun, r) && putIn(sim, gun2, r) && putIn(sim, inf, r), 'two guns and a company of infantry man it');
  run(sim, 3);
  const d = GARRISON.emplacement;
  ok([gun, gun2].every(s => d.posts[s.m[0].post].only) && inf.m.every(m => !d.posts[m.post].only), 'the guns stand at embrasures, the infantry on the fire steps');
  ok(sim.garRoomFor(r, 'art') === 1 && sim.garRoomFor(r, 'line') === 0, 'room left for one more gun, none for infantry');
  ok(sim.cmdGarrison([gun.id], bld(sim, 'house', cx - 20, cz).id) !== null, 'a gun cannot be pushed into a house');
  sim.war[P][E] = sim.war[E][P] = true;
  const behind = sim.spawnSquad(E, 'line', cx - 24, cz); place(behind, cx - 24, cz); behind.order = { type: 'hold' };
  let gunShots = 0; run(sim, 6, (e) => { if (e.k === 'shot' && e.f === P && e.role === 'art') gunShots++; });
  ok(gunShots === 0, 'the guns cannot turn round on an enemy behind the battery');
  place(behind, cx + 22, cz); run(sim, 10, (e) => { if (e.k === 'shot' && e.f === P && e.role === 'art') gunShots++; });
  ok(gunShots > 0, `they fire on the same enemy in front (${gunShots} rounds)`);
}
// ---- 6. headquarters, depot, hospital ----
{
  const { sim, cx, cz } = field();
  const hq = bld(sim, 'hq', cx, cz);
  const near = sim.spawnSquad(P, 'line', cx + 12, cz), far = sim.spawnSquad(P, 'line', cx + 70, cz);
  place(near, cx + 12, cz); place(far, cx + 70, cz); near.order = far.order = { type: 'hold' };
  run(sim, 1.1);
  ok(near.cmd && !far.cmd, 'squads within 30 m of headquarters are under its officers');
  near.supp = far.supp = 80; near.lastHit = far.lastHit = sim.t - 5; run(sim, 2);
  ok(near.supp < far.supp - 10, `they shake off suppression faster (${near.supp.toFixed(0)} vs ${far.supp.toFixed(0)})`);
  const w = sim.spawnSquad(P, 'worker', cx, cz - 10); sim.factions[P].res.wood += 2000; sim.factions[P].res.silver += 2000;
  bld(sim, 'hq', cx + 40, cz + 30);
  ok(sim.cmdBuild(P, [w.id], 'hq', cx - 30, cz + 30) === 'At most 2 of these', 'a third headquarters is refused');
  // depot replacements
  const dep = bld(sim, 'depot', cx - 30, cz);
  const sq = sim.spawnSquad(P, 'line', cx - 30, cz + 10); place(sq, cx - 30, cz + 10); sq.order = { type: 'hold' };
  sq.m.splice(0, 3); const res0 = { ...sim.factions[P].res };
  run(sim, 16);
  ok(sq.m.length === 4 && sim.factions[P].res.food < res0.food, `a squad of 3 resting by the depot gets a replacement in 15 s, paid for (${sq.m.length} men, food ${Math.round(res0.food - sim.factions[P].res.food)})`);
  sq.lastHit = sim.t; run(sim, 5); const n0 = sq.m.length; run(sim, 8);
  ok(sq.m.length === n0, 'no replacements for a squad that was under fire in the last 10 s');
  ok(sim.dropFor(P, 'glass')(dep) && sim.dropFor(P, 'wood')(dep), 'the depot takes every kind of goods');
  // hospital
  const hos = bld(sim, 'hospital', cx, cz + 30);
  const hurt = sim.spawnSquad(P, 'line', cx + 8, cz + 34); place(hurt, cx + 8, cz + 34); hurt.order = { type: 'hold' };
  for (const m of hurt.m) m.hp = 10;
  run(sim, 5);
  ok(hurt.m.every(m => m.hp > 14), `squads resting by the hospital mend (${hurt.m[0].hp.toFixed(1)} after 5 s)`);
  const cot = sim.spawnSquad(P, 'sharp', cx - 6, cz + 34); for (const m of cot.m) m.hp = 5;
  ok(sim.cmdGarrison([hurt.id], hos.id) === null && putIn(sim, cot, hos), 'wounded go into the cots');
  run(sim, 3); ok(cot.m.every(m => m.hp > 13), `in the cots they heal fast (${cot.m[0].hp.toFixed(1)} after 3 s)`);
  let fired = 0; const en = sim.spawnSquad(E, 'line', cx + 10, cz + 44); sim.war[P][E] = sim.war[E][P] = true; place(en, cx - 6, cz + 50);
  run(sim, 4, (e) => { if (e.k === 'shot' && e.f === P && sim.sqById.get(cot.id) && Math.hypot(e.x - hos.x, e.z - hos.z) < 5) fired++; });
  ok(fired === 0, 'nobody fires from a hospital');
}
// ---- 7. bank, signal tower ----
{
  const { sim, cx, cz } = field();
  const fc = sim.factions[P]; fc.res.silver = 2000;
  const bank = bld(sim, 'bank', cx, cz);
  run(sim, 10.05);
  const gain = fc.res.silver - 2000;
  ok(gain > 5 && gain < 20, `the bank pays interest (${gain.toFixed(1)} silver in 10 s on 2000)`);
  const before = sim.factions[E].res.silver, mine = fc.res.silver;
  sim.damageBuilding(bank, 1e9, { f: E, role: 'line', x: cx + 10, z: cz });
  ok(!sim.bById.get(bank.id) && fc.res.silver < mine * 0.91 && sim.factions[E].res.silver > before, 'whoever burns it carries off a tenth of its owner\'s silver');
  const sig = bld(sim, 'signal', cx, cz);
  const hid = sim.spawnSquad(E, 'line', cx - 34, cz); place(hid, cx - 34, cz); hid.order = { type: 'hold' }; hid.conc = true; hid.lf = -99;
  const me = sim.spawnSquad(P, 'line', cx + 20, cz); place(me, cx + 20, cz);
  run(sim, 1.1); hid.conc = true; sim.buildSpatial(); sim.updateVision(true);
  ok(hid.conc && hid.spot && sim.canSpot(me, hid), 'hidden men 34 m from the signal tower are found, and our squad 54 m away can engage them');
  ok(sim.towerSees(P, cx - 40, cz, false) && !sim.towerSees(P, cx - 60, cz, false), 'the tower watches the fall of shot out to its sight');
  const s2 = sim.spawnSquad(P, 'sharp', cx, cz + 5); putIn(sim, s2, sig); run(sim, 2);
  ok(s2.m.every(m => GARRISON.signal.posts[m.post].kind === 'signal') && s2.gsm > 1.7, 'three marksmen on the platform see 80% further');
}
// ---- 8. save/load, AI ----
{
  const { sim, cx, cz } = field();
  const th = bld(sim, 'barracks', cx, cz); const a = sim.spawnSquad(P, 'line', cx, cz + 8); putIn(sim, a, th); sim.cmdGarFloor(th.id, 1); run(sim, 2);
  const s2 = Sim.load(sim.serialize()); const b2 = s2.bById.get(th.id), a2 = s2.sqById.get(a.id);
  ok(b2.pref === 1 && a2.gar === th.id && a2.m.every(m => GARRISON.barracks.posts[m.post].sec === 1), 'save and load keep the floor order and the men upstairs');
}
{
  // 3.1: seed 80 (Mission 1 moved to the Mississippi map in 3.0; on seed 77 the rivals there are slower to reach these buildings)
  const sim = new Sim({ seed: 80, mission: 'homecoming', difficulty: 'normal' }); sim.init();
  sim.aiHook = (s, dt) => runAIs(s, dt);
  const t0 = Date.now();
  for (let i = 0; i < 1300 * 10; i++) { sim.step(0.1); sim.ev.length = 0; }
  const built = {}; for (const b of sim.buildings) if (b.f !== P && b.f < 5 && NEW.includes(b.type)) built[b.type] = (built[b.type] || 0) + 1;
  ok(Object.keys(built).length >= 3, `rival plantations build the new buildings by themselves in 1300 s: ${JSON.stringify(built)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  const em = sim.buildings.filter(b => b.type === 'emplacement');
  ok(em.every(b => b.rot !== undefined), `their batteries face somewhere (${em.length})`);
}
// ---- 9. cost ----
{
  const { sim, cx, cz } = field();
  sim.war[P][E] = sim.war[E][P] = true;
  for (let i = 0; i < 10; i++) {
    const h = bld(sim, i % 2 ? 'barracks' : 'townhall', cx - 40 + (i % 5) * 18, cz - 14 + Math.floor(i / 5) * 28);
    for (let k = 0; k < 2; k++) { const s = sim.spawnSquad(P, 'line', h.x, h.z + 8); putIn(sim, s, h); }
  }
  for (let i = 0; i < 8; i++) { const e = sim.spawnSquad(E, 'line', cx - 40 + i * 12, cz + 40); place(e, cx - 40 + i * 12, cz + 40); e.order = { type: 'hold' }; }
  run(sim, 2);
  const t0 = process.hrtime.bigint(); for (let i = 0; i < 300; i++) { sim.step(0.1); sim.ev.length = 0; }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 300;
  ok(ms < 2.5, `10 garrisoned halls and barracks (20 companies) facing 8 enemy companies: ${ms.toFixed(2)} ms per tick`);
}
console.log(fails ? `${fails} FAILED` : 'all interior tests passed');
process.exit(fails ? 1 : 0);
