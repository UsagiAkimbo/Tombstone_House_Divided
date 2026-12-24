// Free Play 3.9 test: the state monuments. One per Southern state, raised only by a power of that state, once per game
// (first to finish keeps it, the others' works come down with half the cost back), each with its gift. Pure simulation.
// Usage: npm run test:monuments
import { Sim } from '../src/sim.js';
import { runAIs } from '../src/ai.js';
import { BUILDINGS } from '../src/data.js';
import { BUILDING_META } from '../src/buildings.js';
import { INTERIORS } from '../src/interiors.js';
import { MONUMENTS, monState, monumentOk } from '../src/monuments.js';
import { CSA } from '../src/geo.js';
import { trainCost, relayCost } from '../src/trains.js';
import { convCost } from '../src/fpvictory.js';
import { rpRate } from '../src/techtree.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, sec) => { for (let i = 0; i < sec * 20; i++) sim.step(1 / 20); };
const fp = (size = 'state', state = 'MS', seed = 51) => { const s = new Sim({ seed, difficulty: 'normal', fp: { size, state }, noon: 99999 }); s.init(); for (const fc of s.factions) if (fc.kind === 'civ') { fc.res = { food: 99999, wood: 99999, silver: 99999, glass: 9999, dread: 0 }; fc.influence = 9999; } return s; };
const slot = (s, role, n = 0) => s.roster.map((d, i) => d && d.role === role ? i : -1).filter(i => i >= 0)[n];
const seatOf = (s, f) => s.buildings.find(b => b.f === f && b.type === 'townhall');
const lvl2 = (s, f) => { const T = s.factions[f].techs; T.minie = T.croprot = T.sawmill = true; };
const spot = (s, f, type, near) => { for (let r = 8; r < 80; r += 1.5) for (let a = 0; a < 24; a++) { const x = near.x + Math.cos(a / 24 * 6.283) * r, z = near.z + Math.sin(a / 24 * 6.283) * r; if (!s.placementOk(f, type, x, z)) return { x, z }; } return null; };
const place = (s, f, type, near, done = true) => { const p = spot(s, f, type, near); if (!p) return null; const b = s.placeBuilding(f, type, p.x, p.z); if (done) s.completeBuilding(b); return b; };

// ---- data and art
{
  const states = CSA;
  ok(states.every(k => MONUMENTS[k]) && Object.keys(MONUMENTS).length === 11, `a monument for each of the ${states.length} Confederate states`);
  ok(states.every(k => BUILDING_META['monument_' + k]), 'each has its own Blender model');
  const tris = states.map(k => BUILDING_META['monument_' + k].lods[0].t);
  ok(tris.every(t => t < 4000), `models stay light (largest ${Math.max(...tris)} triangles)`);
  const inside = states.filter(k => INTERIORS['monument_' + k]);
  ok(inside.length >= 8, `${inside.length} of them can be garrisoned (${inside.join(' ')})`);
  ok(BUILDINGS.monument.fpOnly && BUILDINGS.monument.tlvl === 2 && BUILDINGS.monument.limit === 1, 'Free Play only, opens at tech level 2, one a power');
}
// ---- who may raise it, and the race
{
  const s = fp('region', 'MS'), P = s.player, fp0 = s.factions[P], R = slot(s, 'rival'), O = slot(s, 'outsider'), B = slot(s, 'barons');
  const seat = seatOf(s, P);
  ok(monState(s, P) === 'MS' && monState(s, R) === 'MS' && monState(s, O) === s.roster[O].state && monState(s, B) === null, 'you and your rivals hold your state\'s monument; Outsiders their own; the Barons none');
  ok(s.placementOk(P, 'monument', seat.x + 30, seat.z) === 'Opens at level 2 of the tech tree', 'shut until tech level 2');
  lvl2(s, P); lvl2(s, R); lvl2(s, B);
  ok(monumentOk(s, B) === 'Only the Southern states raise monuments', 'Barons cannot raise one');
  const mine = place(s, P, 'monument', seat, false);
  ok(mine && mine.mst === 'MS' && s.buildingName(P, 'monument') === 'Natchez Landing', 'yours goes up as Natchez Landing');
  ok(s.placementOk(P, 'monument', seat.x - 40, seat.z) === 'You are already raising it' || s.placementOk(P, 'monument', seat.x - 40, seat.z), 'only one at a time');
  const theirs = place(s, R, 'monument', seatOf(s, R), false);
  ok(theirs && theirs.mst === 'MS', 'a rival of your state can race you for it');
  const w0 = s.factions[R].res.wood;
  s.completeBuilding(mine); run(s, 1.2);
  ok(fp0.mon === 'MS', 'finishing it gives you its gift');
  ok(!s.buildings.includes(theirs), 'the rival\'s half-built one comes down');
  ok(Math.abs(s.factions[R].res.wood - w0 - s.bcost(R, 'monument').wood * 0.5) < 1, 'and half its cost goes back to them');
  ok(/already stands/.test(monumentOk(s, R) || ''), `no second one: "${monumentOk(s, R)}"`);
  ok(s.msgs.some(m => /Natchez Landing is finished/.test(m.text)), 'you are told what it gives');
  // a saved game keeps it
  const s2 = Sim.load(s.serialize());
  const m2 = s2.buildings.find(b => b.type === 'monument');
  ok(s2.factions[P].mon === 'MS' && m2 && m2.mst === 'MS', 'a saved game keeps the monument and its gift');
  // lose it, lose the gift
  s.destroyBuilding(mine, null);
  ok(fp0.mon === null && !monumentOk(s, R), 'if it falls the gift goes, and your state\'s other powers may raise it again');
}
// ---- the gifts
{
  const pair = (state, size = 'state') => { const a = fp(size, state), b = fp(size, state); return [a, b]; };
  // MS: river trade food
  { const [a, b] = pair('MS'); b.factions[b.player].mon = 'MS'; const fa = a.factions[a.player].res.food, fb = b.factions[b.player].res.food; run(a, 10); run(b, 10);
    const d = (b.factions[b.player].res.food - fb) - (a.factions[a.player].res.food - fa); ok(d > 24, `Natchez Landing: ${d.toFixed(0)} more food in 10 s`); }
  // AL: track and train cheaper
  { const s = fp('state', 'AL'), P = s.player, c0 = trainCost(s, P).silver, r0 = relayCost(s, P).wood, k0 = s.bcost(P, 'rail').wood;
    s.factions[P].mon = 'AL';
    ok(trainCost(s, P).silver === Math.round(c0 * 0.6) && relayCost(s, P).wood === Math.round(r0 * 0.6) && relayCost(s, P).silver === Math.round(6 * 0.6), 'Tannehill Furnace: re-laying and the train 40% cheaper'); }
  // GA: guns
  { const s = fp('state', 'GA'), P = s.player, d0 = s.stat(P, 'art', 'dmg'), c0 = s.costOf(P, 'art').silver;
    s.factions[P].mon = 'GA'; ok(Math.abs(s.stat(P, 'art', 'dmg') / d0 - 1.15) < 1e-6 && s.costOf(P, 'art').silver === Math.round(c0 * 0.85), 'Augusta Powder Works: guns 15% harder and 15% cheaper'); }
  // FL: forts tougher
  { const s = fp('state', 'FL'), P = s.player, t0 = place(s, P, 'tower', seatOf(s, P)), m0 = t0.max; lvl2(s, P);
    const m = place(s, P, 'monument', seatOf(s, P)); const t1 = place(s, P, 'tower', seatOf(s, P));
    ok(s.factions[P].mon === 'FL' && Math.abs(t0.max / m0 - 1.5) < 1e-6 && Math.abs(t1.max / m0 - 1.5) < 1e-6, 'Fort Jefferson: towers standing and new ones half as strong again'); }
  // SC / TN / LA influence
  for (const [st, want] of [['TN', 1], ['LA', 0.5]]) { const [a, b] = pair(st); b.factions[b.player].mon = st; const ia = a.factions[a.player].influence, ib = b.factions[b.player].influence; run(a, 10); run(b, 10);
    const d = (b.factions[b.player].influence - ib) - (a.factions[a.player].influence - ia); ok(d > want * 10 * 0.8, `${MONUMENTS[st].name}: +${(d / 10).toFixed(2)} influence a second`); }
  { const s = fp('state', 'TN'), P = s.player, c0 = convCost(s, P); s.factions[P].mon = 'TN'; ok(convCost(s, P) === Math.round(c0 * 0.5), 'Tennessee State Capitol: conventions cost half'); }
  // NC sight, TX hp
  { const s = fp('state', 'NC'), P = s.player, v0 = s.stat(P, 'line', 'sight'); s.factions[P].mon = 'NC'; ok(Math.abs(s.stat(P, 'line', 'sight') / v0 - 1.15) < 1e-6, 'Cape Hatteras Light: troops see 15% further'); }
  { const s = fp('state', 'TX'), P = s.player, v0 = s.stat(P, 'line', 'hp'); s.factions[P].mon = 'TX'; ok(Math.abs(s.stat(P, 'line', 'hp') / v0 - 1.1) < 1e-6, 'The Alamo: line infantry 10% tougher'); }
  // VA research
  { const s = fp('state', 'VA'), P = s.player, r0 = rpRate(s, P); s.factions[P].mon = 'VA'; ok(Math.abs(rpRate(s, P) - r0 - 3) < 1e-6, 'Rotunda of the Old Dominion: +3 research a second'); }
  // AR mending at home
  { const s = fp('state', 'AR'), P = s.player, q = s.squads.find(x => x.f === P && x.m.length > 1); s.factions[P].mon = 'AR';
    for (const m of q.m) m.hp = m.max * 0.5; q.lastHit = -99; const h0 = q.m[0].hp; run(s, 5); ok(q.m[0].hp > h0 + 2, `Hot Springs Bathhouses: a squad at home mends (${h0.toFixed(0)} -> ${q.m[0].hp.toFixed(0)})`); }
}
// ---- the computer powers raise theirs
{
  const s = fp('region', 'VA', 31); s.aiHook = runAIs; const R = slot(s, 'rival'), O = slot(s, 'outsider');
  for (const f of [R, O]) lvl2(s, f);
  for (const f of [R, O]) s.factions[f].ai.t = 1100;
  for (let k = 0; k < 20 && !s.buildings.some(b => b.type === 'monument'); k++) run(s, 30);
  const got = s.buildings.filter(b => b.type === 'monument' && (b.f === R || b.f === O));
  ok(got.length >= 1, `the computer powers lay out their monuments (${got.map(b => MONUMENTS[b.mst].name).join(', ') || 'none'})`);
  ok(got.every(b => b.mst === monState(s, b.f)), 'each its own state\'s');
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
