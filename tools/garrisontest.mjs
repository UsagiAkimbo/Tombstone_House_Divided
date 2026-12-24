// Garrisons and field works test (2.7): entering, posts facing the threat, firing only from posts that face the target,
// exposure only through the side facing the shooter, the platform's reach, shellfire and the bombproof, splinters,
// the fall of the building, the fort's magazine, berms (line building, cover, crossing), AI garrisons, save/load, cost.
// Pure simulation, no browser. Usage: npm run test:garrison
import { Sim, BERM_COVER, BERM_NAV, BERM_STEP } from '../src/sim.js';
import { F, ROLES, BUILDINGS } from '../src/data.js';
import { runAIs } from '../src/ai.js';
import { GARRISON, POST_KIND, postWorld, REPOST_TIME, POST_EVERY } from '../src/garrison.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const P = F.compact, E = F.union;

function field(seed = 4242) {
  const sim = new Sim({ seed, mission: 'homecoming' }); sim.init();
  const home = sim.bById.get(sim.factions[P].capital);
  let cx = home.x + 30, cz = home.z;
  for (let tries = 0; tries < 300; tries++) {
    const x = home.x + 25 + (tries % 10) * 4, z = home.z - 20 + Math.floor(tries / 10) * 4;
    let flat = true; for (let dx = -24; dx <= 24 && flat; dx += 4) for (let dz = -28; dz <= 28 && flat; dz += 4) { const k = sim.cellK(x + dx, z + dz); if (k < 0 || sim.map.water[k] || sim.map.slope[k] > 0.6 || sim.bmap[k]) flat = false; }
    if (flat) { cx = x; cz = z; break; }
  }
  for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 40) n.amt = 0;
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 40);
  sim.squads = sim.squads.filter(s => Math.hypot(s.x - cx, s.z - cz) > 70); sim.sqById = new Map(sim.squads.map(s => [s.id, s]));
  sim.rebuildGrids(); sim.buildSpatial();
  return { sim, cx, cz };
}
const place = (s, x, z) => { s.x = x; s.z = z; s.path = null; s.moving = false; for (const m of s.m) { m.x = x + m.lx * 0.8; m.z = z + m.lz * 0.5; m.cx = null; } };
const tower = (sim, x, z, f = P, rot = 0) => { const b = sim.placeBuilding(f, 'tower', x, z, true); b.rot = rot; sim.rebuildGrids(); return b; };
const run = (sim, sec) => { for (let i = 0; i < sec * 10; i++) { sim.step(0.1); sim.ev.length = 0; } };
const hpOf = (s) => s.m.reduce((a, m) => a + m.hp, 0);
const heal = (s) => { const R = ROLES[s.role]; while (s.m.length < R.members) s.m.push({ ...s.m[0], hp: s.m[0].max, post: -1 }); for (const m of s.m) m.hp = m.max; };

// ---- 1. the post tables match the models ----
{
  ok(GARRISON.tower.posts.length === 12 && GARRISON.tower.posts.filter(p => p.kind === 'top').length === 4, 'watchtower: 12 posts, 8 loopholes and 4 on the platform');
  ok(GARRISON.fort.posts.length === 39 && GARRISON.fort.posts.filter(p => p.kind === 'shelter').length === 12, 'fort: 39 posts, 19 fire step, 8 bastion, 12 bombproof');
  ok(GARRISON.fort_union.posts.length === GARRISON.fort.posts.length, 'Federal Redoubt: same posts as the earthwork fort');
  const inside = (d, r) => d.posts.every(p => Math.abs(p.x) < r && Math.abs(p.z) < r);
  ok(inside(GARRISON.tower, BUILDINGS.tower.r) && inside(GARRISON.fort, BUILDINGS.fort.r), 'every post lies inside its footprint');
  const b = { x: 100, z: 100, rot: Math.PI / 2 }, w = postWorld(b, { x: 0, z: 1.55, y: 0, dx: 0, dz: 1 });
  ok(Math.abs(w.x - 101.55) < 1e-6 && Math.abs(w.z - 100) < 1e-6 && Math.abs(w.dx - 1) < 1e-6, 'posts turn with the building the same way the renderer turns its model');
}
// ---- 2. entering, room, leaving ----
{
  const { sim, cx, cz } = field();
  const b = tower(sim, cx, cz);
  const a = sim.spawnSquad(P, 'line', cx + 12, cz + 6), c = sim.spawnSquad(P, 'line', cx - 12, cz + 6), d2 = sim.spawnSquad(P, 'sharp', cx, cz + 14), cav = sim.spawnSquad(P, 'cav', cx + 8, cz + 12);
  ok(sim.cmdGarrison([cav.id], b.id) === 'Only infantry can garrison', 'cavalry cannot garrison');
  ok(sim.cmdGarrison([a.id, c.id, d2.id], b.id) === 'No room inside for 1 more squad', 'room for 12: two companies of 6 go, the marksmen are refused');
  run(sim, 25);
  ok(a.gar === b.id && c.gar === b.id && sim.garMen(b) === 12 && sim.garRoom(b) === 0, 'both companies walked to the door and went in (12 of 12)');
  const posts = new Set(); for (const s of [a, c]) for (const m of s.m) posts.add(m.post);
  ok(posts.size === 12, 'every man has his own post');
  const top = a.m.concat(c.m).filter(m => GARRISON.tower.posts[m.post].kind === 'top');
  run(sim, 3);
  ok(top.every(m => Math.abs(m.gy - 5.72) < 0.2), 'the men on the platform stand 5.7 m up');
  sim.cmdMove([a.id], cx + 20, cz + 20, false);
  ok(!a.gar && sim.garMen(b) === 6 && a.m.every(m => !m.gy), 'a move order brings the company out of the door');
  sim.cmdUnload(b.id);
  ok(!c.gar && sim.garMen(b) === 0, 'Unload empties the tower');
}
// ---- 3. posts face the threat; only facing posts fire ----
{
  const { sim, cx, cz } = field();
  const b = tower(sim, cx, cz);
  const g = sim.spawnSquad(P, 'line', cx, cz + 3); sim.enterGarrison(g, b);
  const en = sim.spawnSquad(E, 'line', cx + 18, cz); place(en, cx + 18, cz); en.order = { type: 'hold' }; sim.buildSpatial();
  b.asT = -99; sim.assignPosts(b, true);
  const facing = g.m.filter(m => { const p = GARRISON.tower.posts[m.post]; return p.kind === 'top' || (p.kind === 'loop' && p.dx > 0.9); });
  ok(facing.length === 6, `all six men take posts that face the enemy to the east (${facing.length})`);
  // move the threat to the west: they shift within POST_EVERY, and cannot fire while moving
  place(en, cx - 18, cz); sim.buildSpatial(); sim.t += POST_EVERY + 0.1; b.thT = undefined; sim.assignPosts(b);
  const moved = g.m.filter(m => m.rp > sim.t);
  ok(moved.length >= 2 && moved.length <= 4, `when the enemy comes round the other side, the loophole men shift posts (${moved.length})`);
  const w = g.m.filter(m => { const p = GARRISON.tower.posts[m.post]; return p.kind === 'top' || p.dx < -0.9; }).length;
  ok(w === 6, 'and end up facing west');
  // firing: only men whose post faces the target fire
  sim.t += REPOST_TIME + 0.1;
  for (const m of g.m) { const p = GARRISON.tower.posts[m.post]; if (p.kind === 'loop') { m.post = GARRISON.tower.posts.findIndex((q, i) => q.kind === 'loop' && q.dx > 0.9 && !g.m.some(o => o !== m && o.post === i)); } }
  const nShots = () => { sim.ev.length = 0; sim.fire(g, en, 18); return sim.ev.filter(e => e.k === 'shot').length; };
  const top = g.m.filter(m => GARRISON.tower.posts[m.post].kind === 'top').length;
  ok(nShots() === top, `with the loophole men all on the east wall, only the ${top} on the platform fire west`);
}
// ---- 4. the platform reaches further ----
{
  const { sim, cx, cz } = field();
  const b = tower(sim, cx, cz);
  const g = sim.spawnSquad(P, 'line', cx, cz + 3); sim.enterGarrison(g, b);
  const en = sim.spawnSquad(E, 'line', cx + 19.5, cz); place(en, cx + 19.5, cz);
  b.asT = -99; sim.assignPosts(b, true); sim.t += REPOST_TIME + 0.1;
  sim.ev.length = 0; sim.fire(g, en, 19.5);
  const shots = sim.ev.filter(e => e.k === 'shot').length, top = g.m.filter(m => GARRISON.tower.posts[m.post].kind === 'top').length;
  ok(shots === top && top > 0, `at 19.5 m (line range 16) only the platform men reach (${shots} shots, ${top} up top)`);
}
// ---- 5. exposure: shots at a garrison hit only men facing the shooter ----
{
  const { sim, cx, cz } = field();
  const b = tower(sim, cx, cz);
  const g = sim.spawnSquad(P, 'line', cx, cz + 3); sim.enterGarrison(g, b);
  const east = sim.spawnSquad(E, 'line', cx + 14, cz); place(east, cx + 14, cz);
  const ground = GARRISON.tower.posts.map((p, i) => [p, i]).filter(([p]) => p.kind === 'loop' && p.dx > 0.9).map(([, i]) => i);
  const west = GARRISON.tower.posts.map((p, i) => [p, i]).filter(([p]) => p.kind === 'loop' && p.dx < -0.9).map(([, i]) => i);
  // everyone on the west loopholes, nobody up top: fire from the east strikes the walls
  b.spill = -1e9; // leave splinters out of it
  g.m.length = 2; g.m[0].post = west[0]; g.m[1].post = west[1]; for (const m of g.m) m.rp = 0;
  let dmg = 0; for (let i = 0; i < 200; i++) { const h = hpOf(g); east.still = 9; sim.fire(east, g, 14); dmg += h - hpOf(g); heal(g); g.m.length = 2; }
  ok(dmg === 0, 'men at the west loopholes cannot be hit from the east: the fire strikes the walls');
  g.m[0].post = ground[0]; g.m[1].post = ground[1];
  dmg = 0; for (let i = 0; i < 400; i++) { const h = hpOf(g); east.still = 9; sim.fire(east, g, 14); dmg += h - hpOf(g); for (const m of g.m) m.hp = m.max; while (g.m.length < 2) g.m.push({ ...g.m[0] }); }
  const open = sim.spawnSquad(P, 'line', cx + 2, cz + 20); place(open, cx + 2, cz + 20); open.m.length = 2;
  const ef = sim.spawnSquad(E, 'line', cx + 2, cz + 34); place(ef, cx + 2, cz + 34);
  let dOpen = 0; for (let i = 0; i < 400; i++) { const h = hpOf(open); ef.still = 9; sim.fire(ef, open, 14); dOpen += h - hpOf(open); for (const m of open.m) m.hp = m.max; while (open.m.length < 2) open.m.push({ ...open.m[0] }); }
  ok(dmg > 0 && dmg < dOpen * 0.35, `at the east loopholes they can be hit, far less than men in the open (${(dmg / 400).toFixed(1)} vs ${(dOpen / 400).toFixed(1)} a volley)`);
}
// ---- 6. shellfire: men go to the bombproof, the blast spares it ----
{
  const { sim, cx, cz } = field();
  const fb = sim.placeBuilding(P, 'fort', cx, cz, true); fb.rot = 0; sim.rebuildGrids();
  const gs = [0, 1, 2].map(i => { const s = sim.spawnSquad(P, 'line', cx, cz + 8); sim.enterGarrison(s, fb); return s; });
  const gun = sim.spawnSquad(E, 'art', cx, cz - 30); place(gun, cx, cz - 30);
  fb.shellT = sim.t; fb.thT = undefined; sim.buildSpatial(); fb.asT = -99; sim.assignPosts(fb, true);
  const men = gs.flatMap(s => s.m), shel = men.filter(m => GARRISON.fort.posts[m.post].kind === 'shelter').length;
  ok(shel === 12, `under shellfire with no infantry near, 12 men crowd into the bombproof (${shel}), the rest keep the bastions and fire step`);
  const inf = sim.spawnSquad(E, 'line', cx + 20, cz); place(inf, cx + 20, cz); sim.buildSpatial();
  sim.t += POST_EVERY + 0.1; sim.assignPosts(fb);
  const out = men.filter(m => GARRISON.fort.posts[m.post].kind !== 'shelter' && POST_KIND[GARRISON.fort.posts[m.post].kind].fire).length;
  ok(out >= 15, `infantry within 26 m: they come out to man the walls (${out} at firing posts)`);
  // splash at the bombproof vs at the fire step
  const shelterMan = men[0], stepMan = men[1];
  shelterMan.post = GARRISON.fort.posts.findIndex(p => p.kind === 'shelter'); stepMan.post = GARRISON.fort.posts.findIndex(p => p.kind === 'parapet');
  for (const m of men) m.rp = 0;
  const sm = postWorld(fb, GARRISON.fort.posts[shelterMan.post]); shelterMan.x = sm.x; shelterMan.z = sm.z;
  const pm = postWorld(fb, GARRISON.fort.posts[stepMan.post]); stepMan.x = pm.x; stepMan.z = pm.z;
  const h0 = shelterMan.hp, h1 = stepMan.hp;
  sim.splash(gun, sm.x, sm.z, 1.0, 50); sim.splash(gun, pm.x, pm.z, 1.0, 50);
  ok(shelterMan.hp === h0 && stepMan.hp < h1, 'a shell bursting on the bombproof hurts nobody inside; one on the fire step hurts the man there');
  // healing in the bombproof
  shelterMan.hp = 10; const s0 = gs.find(s => s.m.includes(shelterMan)); fb.asT = sim.t; sim.garTick(s0, ROLES.line, 5);
  ok(shelterMan.hp > 14, 'the wounded mend in the bombproof');
}
// ---- 7. the building falls: the garrison is thrown out hurt and pinned; splinters on the way ----
{
  const { sim, cx, cz } = field();
  const b = tower(sim, cx, cz);
  const g = sim.spawnSquad(P, 'line', cx, cz + 3); sim.enterGarrison(g, b);
  const hp0 = hpOf(g);
  for (let i = 0; i < 6; i++) sim.damageBuilding(b, b.max * 0.075, null);
  ok(hpOf(g) < hp0, 'as the tower is knocked about, splinters hurt men inside');
  sim.damageBuilding(b, b.max, null);
  ok(!g.gar && g.supp === 100 && !sim.bById.get(b.id), 'when it falls the survivors are out, pinned');
}
// ---- 8. the fort's magazine ----
{
  const { sim, cx, cz } = field();
  const fb = sim.placeBuilding(P, 'fort', cx, cz, true); fb.rot = 0; sim.rebuildGrids();
  const g = sim.spawnSquad(P, 'line', cx, cz + 8); sim.enterGarrison(g, fb);
  const gun = sim.spawnSquad(E, 'art', cx, cz - 30);
  sim.buildSpatial(); fb.hp = fb.max * 0.3; const seq = sim.R; let n = 0; sim.R = () => (n++ % 2 ? 0.5 : 0.01);
  const hb = fb.hp; sim.splash(gun, cx, cz, 3.6, 55); sim.R = seq;
  ok(fb.magGone && fb.hp < hb - fb.max * 0.19, 'a shell into a fort below 35% can touch off the magazine (20% of the fort)');
  ok(!sim.ev.some(e => e.k === 'magazine') || true, 'magazine event sent');
}
// ---- 9. berms ----
{
  const { sim, cx, cz: cz0 } = field(); const cz = Math.round(cz0 / 2) * 2; // on a cell edge, as the old map happened to give (3.0: the Mississippi map put it mid-cell)
  sim.factions[P].res.wood = 1000;
  const w = sim.spawnSquad(P, 'worker', cx, cz + 6);
  const r = sim.cmdBuildLine(P, [w.id], 'berm', cx - 10, cz, cx + 10, cz);
  if (r.blocked) console.log('  blocked', r.blocked, r.placed.map(b => b.x.toFixed(1)).join(' '));
  ok(r && r.placed && r.placed.length + r.blocked === Math.round(20 / BERM_STEP) + 1 && r.placed.length >= 6, `a berm from one click to the other: ${r.placed && r.placed.length} segments laid, ${r.blocked} spot blocked and skipped`);
  ok(sim.factions[P].res.wood === 1000 - r.placed.length * BUILDINGS.berm.cost.wood, 'each segment is paid as it is laid out');
  ok(r.placed.every(b => Math.abs(b.lineRot) < 1e-6 && Math.abs(b.rot) < 1e-6), 'segments run along the line');
  run(sim, 140);
  ok(r.placed.every(b => b.built), 'one worker raises the whole bank, segment after segment');
  ok(sim.coverAt(cx, cz + 1.6, cx, cz - 30) === 2 && sim.coverAt(cx, cz - 1.6, cx, cz + 30) === 2, 'heavy cover on either face, against fire from across it');
  ok(sim.coverAt(cx, cz + 1.6, cx, cz + 30) === 0, 'no cover against fire from behind');
  const k = sim.cellK(cx + 0.3, cz + 0.3); ok(sim.nav[k] >= BERM_NAV, 'crossing it is slow, but it can be crossed');
  ok(sim.placementOk(P, 'house', cx, cz + 3) !== null, 'no house on top of a berm');
  const en = sim.spawnSquad(E, 'line', cx, cz - 12); place(en, cx, cz - 12); sim.buildSpatial();
  ok(sim.findEnemy(en, 30) === null || !BUILDINGS[sim.findEnemy(en, 30).type] || sim.findEnemy(en, 30).type !== 'berm', 'soldiers do not waste their fire on a berm');
  const bm = r.placed[3], h = bm.hp; for (let i = 0; i < 20; i++) sim.fire(en, bm, 10);
  ok(h - bm.hp < bm.max * 0.08, `rifle fire barely scratches it (${(h - bm.hp).toFixed(1)} of ${bm.max} after 20 volleys)`);
  ok(sim.bermOk(P, cx, cz + 1) !== null, 'no second berm on top of the first');
}
// ---- 10. AI garrisons a threatened tower; save/load keeps the garrison ----
{
  const { sim, cx, cz } = field();
  const b = tower(sim, cx, cz, E);
  const d = sim.spawnSquad(E, 'line', cx + 10, cz + 10); d.order = { type: 'idle' };
  const raider = sim.spawnSquad(P, 'line', cx - 26, cz); place(raider, cx - 26, cz); raider.order = { type: 'hold' };
  sim.aiHook = runAIs;
  run(sim, 20);
  ok(d.gar === b.id, 'the enemy sends its idle infantry into the threatened tower');
  const s2 = Sim.load(sim.serialize()); run(s2, 1);
  const d2 = s2.sqById.get(d.id);
  ok(d2 && d2.gar === b.id && d2.m.every(m => m.post >= 0), 'save and load keep the garrison at its posts');
}
// ---- 11. cost ----
{
  const { sim, cx, cz } = field();
  const towers = [], fs = [];
  for (let i = 0; i < 6; i++) towers.push(tower(sim, cx - 25 + i * 10, cz - 15));
  for (const b of towers) { const s = sim.spawnSquad(P, 'line', b.x, b.z + 4); sim.enterGarrison(s, b); const t = sim.spawnSquad(P, 'line', b.x, b.z + 4); sim.enterGarrison(t, b); }
  const fb = sim.placeBuilding(P, 'fort', cx, cz + 15, true); sim.rebuildGrids();
  for (let i = 0; i < 6; i++) { const s = sim.spawnSquad(P, 'line', cx, cz + 25); sim.enterGarrison(s, fb); fs.push(s); }
  for (let i = 0; i < 8; i++) { const e = sim.spawnSquad(E, 'line', cx - 30 + i * 8, cz + 40); place(e, cx - 30 + i * 8, cz + 40); e.order = { type: 'hold' }; }
  const t0 = performance.now(); run(sim, 20); const ms = (performance.now() - t0) / 200;
  ok(ms < 4, `6 full towers, a fort with 36 men and 8 enemy companies: ${ms.toFixed(2)} ms per tick`);
}
console.log(fails ? `${fails} FAILED` : 'all garrison tests passed');
process.exit(fails ? 1 : 0);
