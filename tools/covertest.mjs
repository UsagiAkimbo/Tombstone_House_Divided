// Cover system test (2.4): directional cover, flanks, high ground, settled aim, cover seeking, dig in, craters and logs,
// concealment, save/load and cost. Pure simulation, no browser. Usage: npm run test:cover
import { Sim, PROP_COVER, PIT, CRATER, LOG, DIG_TIME, AUTO_DIG, SETTLE, COVER_MUL } from '../src/sim.js';
import { F, ROLES } from '../src/data.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const P = F.compact, E = F.union;

// a quiet test field: Mission 1 map, an open patch near Magnolia Hall with nothing on it
function field(seed = 4242) {
  const sim = new Sim({ seed, mission: 'homecoming' }); sim.init();
  const home = sim.bById.get(sim.factions[P].capital);
  // find a flat open spot away from buildings
  let cx = home.x + 30, cz = home.z;
  for (let tries = 0; tries < 200; tries++) {
    const x = home.x + 25 + (tries % 10) * 4, z = home.z - 20 + Math.floor(tries / 10) * 4;
    let flat = true; for (let dx = -16; dx <= 16 && flat; dx += 4) for (let dz = -24; dz <= 24 && flat; dz += 4) { const k = sim.cellK(x + dx, z + dz); if (k < 0 || sim.map.water[k] || sim.map.slope[k] > 0.6 || sim.bmap[k]) flat = false; }
    if (flat) { cx = x; cz = z; break; }
  }
  for (const n of sim.nodes) if (n.type === 'tree' && Math.hypot(n.x - cx, n.z - cz) < 30) n.amt = 0;
  sim.props = sim.props.filter(p => Math.hypot(p.x - cx, p.z - cz) > 30);
  sim.squads = sim.squads.filter(s => Math.hypot(s.x - cx, s.z - cz) > 60); sim.sqById = new Map(sim.squads.map(s => [s.id, s]));
  sim.rebuildGrids();
  return { sim, cx, cz };
}
const wall = (sim, x, z, n, rot = 0, type = 1) => { for (let i = 0; i < n; i++) sim.props.push({ x: x + Math.cos(rot) * (i - (n - 1) / 2) * 2.4, z: z + Math.sin(rot) * (i - (n - 1) / 2) * 2.4, rot, type, hp: 3 }); sim.rebuildGrids(); };
const place = (s, x, z) => { s.x = x; s.z = z; s.path = null; s.moving = false; for (const m of s.m) { m.x = x + m.lx * 0.8; m.z = z + m.lz * 0.5; m.cx = null; } };
// damage taken by squad t from n volleys of shooter s (both standing still), averaged over runs
function damage(sim, s, t, n = 160) {
  let tot = 0;
  for (let i = 0; i < n; i++) {
    const before = t.m.reduce((a, m) => a + m.hp, 0);
    s.still = SETTLE; t.supp = 0; sim.fire(s, t, Math.hypot(s.x - t.x, s.z - t.z));
    tot += before - t.m.reduce((a, m) => a + m.hp, 0);
    for (const m of t.m) m.hp = m.max; // keep the target whole
    if (t.m.length < ROLES[t.role].members) { while (t.m.length < ROLES[t.role].members) t.m.push({ ...t.m[0], hp: t.m[0].max }); }
  }
  return tot / n;
}

// ---- 1. directional cover in the grid ----
{
  const { sim, cx, cz } = field();
  wall(sim, cx, cz, 4, 0); // a stone wall along x at cz
  const south = { x: cx, z: cz + 1.3 }, north = { x: cx, z: cz - 1.3 };
  ok(sim.coverAt(south.x, south.z, cx, cz - 30) === 2, 'behind a stone wall, fire from across it: heavy cover');
  ok(sim.coverAt(south.x, south.z, cx, cz + 30) === 0 && sim.lastFlank, 'same spot, fire from behind: no cover, flanked');
  ok(sim.coverAt(south.x, south.z, cx + 30, cz + 2) <= 1, 'same spot, fire from the side (along the wall): at most light cover');
  ok(sim.coverAt(north.x, north.z, cx, cz + 30) === 2, 'the far side of the wall covers against fire from the other way');
  ok(sim.coverAt(cx, cz + 8, cx, cz - 30) === 0, 'open ground: no cover');
  wall(sim, cx + 10, cz + 10, 1, 0, 2); // a boulder
  ok(sim.coverAt(cx + 13, cz + 10, cx - 20, cz + 10) === 2 && sim.coverAt(cx + 13, cz + 10, cx + 40, cz + 10) === 0, 'a boulder covers only men on its far side from the enemy');
  sim.addNode('tree', cx - 12, cz + 12, 120, { kind: 1, s: 1, rot: 0 }); sim.rebuildGrids();
  ok(sim.coverAt(cx - 12, cz + 12, cx - 40, cz + 12) === 1 && sim.coverAt(cx - 12, cz + 12, cx + 20, cz + 12) === 1, 'woods: light cover from every side');
}
// ---- 2. hit chance follows the cover and the flank ----
{
  const { sim, cx, cz } = field();
  wall(sim, cx, cz, 5, 0);
  const tgt = sim.spawnSquad(P, 'line', cx, cz + 1.4); place(tgt, cx, cz + 1.4); for (const m of tgt.m) m.z = cz + 1.3;
  const front = sim.spawnSquad(E, 'line', cx, cz - 14); place(front, cx, cz - 14);
  const rear = sim.spawnSquad(E, 'line', cx, cz + 16); place(rear, cx, cz + 16);
  const open = sim.spawnSquad(P, 'line', cx + 40, cz + 1.4); place(open, cx + 40, cz + 1.4);
  const frontOpen = sim.spawnSquad(E, 'line', cx + 40, cz - 14); place(frontOpen, cx + 40, cz - 14);
  const dFront = damage(sim, front, tgt), dRear = damage(sim, rear, tgt), dOpen = damage(sim, frontOpen, open);
  console.log(`  damage per volley: from the front ${dFront.toFixed(1)}, from behind ${dRear.toFixed(1)}, in the open ${dOpen.toFixed(1)}`);
  ok(dFront < dOpen * 0.6, 'heavy cover facing the shooter cuts damage by more than 40%');
  ok(dRear > dFront * 1.8, 'the same men shot from behind take far more (flanked)');
  // suppression soaks up in cover, piles on when flanked
  tgt.supp = 0; front.still = SETTLE; for (let i = 0; i < 4; i++) sim.fire(front, tgt, 15); const sFront = tgt.supp;
  tgt.supp = 0; for (let i = 0; i < 4; i++) sim.fire(rear, tgt, 15); const sRear = tgt.supp;
  ok(sRear > sFront * 1.6, `suppression: ${sFront.toFixed(0)} from the front vs ${sRear.toFixed(0)} from behind`);
  ok(tgt.thT === sim.t && Math.abs(tgt.thZ - rear.z) < 0.01, 'the target remembers where the fire came from');
  // settled aim
  const t2 = sim.spawnSquad(P, 'line', cx + 40, cz + 20); place(t2, cx + 40, cz + 20);
  let wild = 0, settled = 0; for (let i = 0; i < 200; i++) { for (const m of t2.m) m.hp = m.max; const b = t2.m.reduce((a, m) => a + m.hp, 0); frontOpen.still = 0; sim.fire(frontOpen, t2, 20); wild += b - t2.m.reduce((a, m) => a + m.hp, 0); }
  for (let i = 0; i < 200; i++) { for (const m of t2.m) m.hp = m.max; while (t2.m.length < 6) t2.m.push({ ...t2.m[0] }); const b = t2.m.reduce((a, m) => a + m.hp, 0); frontOpen.still = SETTLE; sim.fire(frontOpen, t2, 20); settled += b - t2.m.reduce((a, m) => a + m.hp, 0); }
  ok(wild < settled * 0.85, `a squad that just stopped fires wild (${(wild / settled * 100).toFixed(0)}% of settled damage)`);
}
// ---- 3. high ground ----
{
  const sim = new Sim({ seed: 4242, mission: 'homecoming' }); sim.init();
  // find two points 18 m apart with a height difference over 3 m
  let a = null, b = null;
  outer: for (let x = 20; x < 360; x += 6) for (let z = 20; z < 236; z += 6) {
    const h = sim.map.heightAt(x, z); for (const [dx, dz] of [[18, 0], [0, 18], [-18, 0], [0, -18]]) { const h2 = sim.map.heightAt(x + dx, z + dz); const k1 = sim.cellK(x, z), k2 = sim.cellK(x + dx, z + dz); if (h - h2 > 3.2 && !sim.map.water[k1] && !sim.map.water[k2] && sim.nav[k1] && sim.nav[k2]) { a = { x, z }; b = { x: x + dx, z: z + dz }; break outer; } }
  }
  ok(!!a, 'found a hillside for the high-ground check');
  if (a) {
    const hi = sim.spawnSquad(E, 'line', a.x, a.z); place(hi, a.x, a.z); const lo = sim.spawnSquad(E, 'line', b.x, b.z); place(lo, b.x, b.z);
    const tl = sim.spawnSquad(P, 'line', b.x, b.z); place(tl, b.x, b.z); const th = sim.spawnSquad(P, 'line', a.x, a.z); place(th, a.x, a.z);
    for (const s of [hi, lo, tl, th]) for (const m of s.m) { m.x = s.x; m.z = s.z; }
    for (const s of [tl, th]) s.moving = false;
    sim.cover.fill(0);
    const down = damage(sim, hi, tl, 300), up = damage(sim, lo, th, 300);
    ok(down > up * 1.1, `firing downhill hits more often (${down.toFixed(1)} vs ${up.toFixed(1)} uphill)`);
  }
}
// ---- 4. men re-take cover to face the fire ----
{
  const { sim, cx, cz } = field();
  wall(sim, cx, cz, 4, 0);
  // squad stands on the north side of the wall; the enemy is north, so they are exposed: they should move south of it
  const s = sim.spawnSquad(P, 'line', cx, cz - 1.5); place(s, cx, cz - 1.5); for (const m of s.m) m.z = cz - 1.3; s.order = { type: 'idle' };
  const e = sim.spawnSquad(E, 'line', cx, cz - 24); place(e, cx, cz - 24);
  sim.cmdHold([e.id]); sim.cmdHold([s.id]);
  s.thX = e.x; s.thZ = e.z; s.thT = sim.t; s.supp = 50;
  for (let i = 0; i < 20; i++) { sim.step(0.1); s.thT = sim.t; }
  const after = s.m.reduce((a, m) => a + sim.coverAt(m.x, m.z, e.x, e.z), 0) / s.m.length;
  ok(after >= 1.3, `flanked men shift to the side of the wall that faces the fire (cover vs the shooter ${after.toFixed(2)})`);
  ok(s.flk < 0.34, 'and are no longer flanked');
}
// ---- 5. dig in ----
{
  const { sim, cx, cz } = field();
  const s = sim.spawnSquad(P, 'line', cx, cz); place(s, cx, cz);
  s.thX = cx; s.thZ = cz - 40; s.thT = 0;
  sim.cmdDig([s.id]);
  ok(s.order.type === 'dig', 'Dig in starts digging');
  for (let i = 0; i < (DIG_TIME + 1) * 10; i++) sim.step(0.1);
  const pits = sim.props.filter(p => p.type === PIT);
  ok(pits.length >= 5 && s.dug && s.order.type === 'hold', `digging leaves rifle pits (${pits.length}) and the squad holds dug in`);
  const fr = s.m.reduce((a, m) => a + sim.coverAt(m.x, m.z, cx, cz - 40), 0) / s.m.length, bk = s.m.reduce((a, m) => a + sim.coverAt(m.x, m.z, cx, cz + 40), 0) / s.m.length;
  ok(fr >= 1.9 && bk >= 0.9 && bk < 1.5, `rifle pits: heavy from the front (${fr.toFixed(2)}), light from behind (${bk.toFixed(2)})`);
  // auto dig on hold in the open
  const s2 = sim.spawnSquad(P, 'sharp', cx + 30, cz); place(s2, cx + 30, cz); s2.thX = cx + 30; s2.thZ = cz - 40; s2.thT = 0;
  sim.cmdHold([s2.id]);
  for (let i = 0; i < (AUTO_DIG + DIG_TIME + 2) * 10; i++) sim.step(0.1);
  ok(s2.dug && sim.props.filter(p => p.type === PIT && Math.abs(p.x - (cx + 30)) < 6).length >= 2, 'a squad on Hold in the open digs in by itself');
  // moving clears the dug flag; pits stay for anyone
  sim.cmdMove([s.id], cx, cz + 30, false); for (let i = 0; i < 20; i++) sim.step(0.1);
  ok(!s.dug && sim.props.filter(p => p.type === PIT).length === pits.length + sim.props.filter(p => p.type === PIT && Math.abs(p.x - (cx + 30)) < 6).length, 'moving off leaves the pits for anyone to use');
  // cavalry and workers can't dig
  const cav = sim.spawnSquad(P, 'cav', cx - 30, cz); sim.cmdDig([cav.id]); ok(cav.order.type !== 'dig', 'cavalry cannot dig in');
}
// ---- 6. shells: craters, logs, caved-in pits, caps ----
{
  const { sim, cx, cz } = field();
  for (let i = 0; i < 6; i++) sim.addNode('tree', cx + Math.cos(i) * 1.5, cz + Math.sin(i) * 1.5, 120, { kind: 1, s: 1, rot: 0 });
  sim.props.push({ x: cx + 1, z: cz - 1, rot: 0, type: PIT, hp: 1, dyn: 1, t: 0 });
  sim.rebuildGrids();
  const gun = sim.spawnSquad(E, 'art', cx, cz + 30); sim.buildSpatial();
  const trees0 = sim.nodes.filter(n => n.type === 'tree' && n.amt > 0 && Math.hypot(n.x - cx, n.z - cz) < 3).length;
  for (let i = 0; i < 3; i++) sim.splash(gun, cx + i * 0.3, cz, 3.6, 10);
  const craters = sim.props.filter(p => p.type === CRATER), logs = sim.props.filter(p => p.type === LOG);
  const trees1 = sim.nodes.filter(n => n.type === 'tree' && n.amt > 0 && Math.hypot(n.x - cx, n.z - cz) < 3).length;
  ok(craters.length === 1, `a shell leaves a crater (close hits share one: ${craters.length})`);
  ok(logs.length > 0 && trees1 < trees0, `shells knock trees flat into logs (${trees0 - trees1} felled, ${logs.length} logs)`);
  ok(sim.coverAt(cx, cz, cx + 30, cz) >= 1 && sim.coverAt(cx, cz, cx - 30, cz) >= 1, 'a crater is light cover from every side');
  ok(sim.props.find(p => p.type === PIT).hp <= 0, 'a shell caves in a rifle pit');
  for (let i = 0; i < 150; i++) sim.splash(gun, 10 + (i % 15) * 6, 10 + Math.floor(i / 15) * 6, 3.6, 0);
  ok(sim.props.filter(p => p.type === CRATER).length <= 110, `craters are capped (${sim.props.filter(p => p.type === CRATER).length})`);
  const melee = sim.spawnSquad(F.hollow, 'colossus', cx, cz + 40); sim.buildSpatial(); const n0 = sim.props.length; sim.splash(melee, cx + 50, cz + 40, 3, 10);
  ok(sim.props.length === n0, 'melee splash (a Bone Colossus stomp) leaves no crater');
}
// ---- 7. concealment ----
{
  const { sim, cx, cz } = field();
  wall(sim, cx, cz, 4, 0);
  const hid = sim.spawnSquad(E, 'line', cx, cz + 1.3); place(hid, cx, cz + 1.3); for (const m of hid.m) m.z = cz + 1.3; hid.order = { type: 'hold' };
  const far = sim.spawnSquad(P, 'line', cx, cz - 19); place(far, cx, cz - 19); far.order = { type: 'hold' };
  for (let i = 0; i < 45; i++) sim.step(0.1); // quiet for 3+ s
  ok(hid.conc, 'still, in cover and quiet: hidden');
  const spot = sim.spotRange(far, hid);
  ok(Math.abs(spot - ROLES.line.sight * 0.6) < 0.01, `spotted only within ${spot.toFixed(1)} m (60% of sight)`);
  ok(!sim.findEnemy(far, 30) || sim.findEnemy(far, 30).id !== hid.id, 'an enemy 20 m away cannot pick out the hidden squad');
  sim.updateVision(true); ok(!sim.seen(hid), 'the player does not see it either');
  place(far, cx, cz - 9); sim.buildSpatial(); sim.updateVision(true);
  ok(sim.findEnemy(far, 30) && sim.findEnemy(far, 30).id === hid.id && sim.seen(hid), 'close up (10 m) it is spotted');
  place(far, cx, cz - 19); sim.buildSpatial(); sim.updateVision(true); hid.spot = false; hid.lastHit = -99; sim.updateVision(true);
  sim.fire(hid, far, 20); sim.step(0.1); sim.step(0.1);
  ok(!hid.conc, 'firing gives a hidden squad away');
  const ghoul = sim.spawnSquad(F.hollow, 'ghoul', cx, cz - 17); place(ghoul, cx, cz - 17);
  for (let i = 0; i < 45; i++) { hid.lf = -99; sim.step(0.1); }
  ok(hid.conc && sim.canSpot(ghoul, hid), 'the dead ignore concealment');
  const sh = sim.spawnSquad(E, 'sharp', cx + 3, cz + 1.3); place(sh, cx + 3, cz + 1.3); for (let i = 0; i < 45; i++) sim.step(0.1);
  ok(sim.spotRange(far, sh) < spot, 'sharpshooters hide better');
}
// ---- 8. save and load keep the new cover (a plain map: field() edits the generated props, which a save rebuilds) ----
{
  const sim = new Sim({ seed: 4242, mission: 'homecoming' }); sim.init();
  const h = sim.bById.get(sim.factions[P].capital), cx = h.x + 30, cz = h.z;
  const s = sim.spawnSquad(P, 'line', cx, cz); place(s, cx, cz); s.thX = cx; s.thZ = cz - 40; s.thT = 0; sim.cmdDig([s.id]);
  for (let i = 0; i < (DIG_TIME + 1) * 10; i++) sim.step(0.1);
  const g2 = sim.spawnSquad(E, 'art', cx, cz + 30); sim.buildSpatial(); sim.splash(g2, cx + 12, cz, 3.6, 0);
  const json = sim.serialize(); const back = Sim.load(json);
  const dyn = (q) => q.props.filter(p => p.dyn).map(p => p.type + ':' + p.x.toFixed(1) + ':' + p.z.toFixed(1)).join(',');
  ok(dyn(back) === dyn(sim) && dyn(back).length > 0, `rifle pits, craters and logs survive save and load (${sim.props.filter(p => p.dyn).length})`);
  // values must match exactly; a direction may differ by one step (1.4 degrees) from rounding the saved positions
  let same = true; for (let k = 0; k < sim.cover.length; k++) if (sim.cover[k] !== back.cover[k] || Math.abs(sim.coverDir[k] - back.coverDir[k]) > 1) { same = false; break; }
  ok(same, 'the cover grids match after loading');
}
// ---- 9. every prop type has cover data ----
ok([0, 1, 2, 3, 4, 5].every(t => PROP_COVER[t]) && COVER_MUL.length === 3, 'cover data for fences, walls, boulders, pits, craters, logs');
// ---- 10. cost ----
{
  const { sim, cx, cz } = field();
  wall(sim, cx, cz, 4, 0);
  let t0 = performance.now(); let acc = 0; for (let i = 0; i < 200000; i++) acc += sim.coverAt(cx + (i % 40) - 20, cz + (i % 7) - 3, cx, cz - 30); const per = (performance.now() - t0) / 200000 * 1e6;
  ok(per < 400, `coverAt costs ${per.toFixed(0)} ns`);
  t0 = performance.now(); for (let i = 0; i < 20; i++) sim.rebuildGrids(); const rg = (performance.now() - t0) / 20;
  ok(rg < 8, `full cover rebuild ${rg.toFixed(2)} ms (only when cover is taken away; adding cover is stamped in place)`);
  // a big sandbox game: average and worst tick
  const { runAIs } = await import('../src/ai.js');
  const sb = new Sim({ seed: 1234, campaign: false, noon: 480 }); sb.init(); sb.aiHook = runAIs;
  let worst = 0, tot = 0, n = 0; for (let i = 0; i < 600 * 30; i++) { const a = performance.now(); sb.step(1 / 30); sb.ev.length = 0; const d = performance.now() - a; if (i > 300) { tot += d; n++; worst = Math.max(worst, d); } }
  const conc = sb.squads.filter(q => q.conc).length;
  ok(tot / n < 0.5, `10 minutes of sandbox with ${sb.squads.length} squads: ${(tot / n).toFixed(3)} ms a frame on average (worst ${worst.toFixed(1)} ms), ${conc} squads hidden`);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
