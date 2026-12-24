// Free Play 3.1 test: homesteaders found Plantation Houses in place of town halls, and the ground under a building
// changes what it gives (terrain bonuses). Pure simulation, no browser. Usage: npm run test:homestead
import { Sim, SETTLE_TIME, SETTLE_MIN_D } from '../src/sim.js';
import { ROLES, BUILDINGS } from '../src/data.js';
import { runAIs } from '../src/ai.js';
import { terrainBonus, tbText } from '../src/terrainbonus.js';
import * as MAP from '../src/map.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, sec) => { for (let i = 0; i < sec * 20; i++) sim.step(1 / 20); };

// ---- outside Free Play the old rules hold
{
  const sim = new Sim({ seed: 31, noon: 9999 }); sim.init();
  const th = sim.buildings.find(b => b.f === sim.player && b.type === 'townhall');
  sim.factions[sim.player].res = { food: 9999, wood: 9999, silver: 9999, glass: 0, dread: 0 };
  ok(sim.cmdTrain(th.id, 'homesteader') === 'Only in Free Play', 'sandbox: homesteaders cannot be trained outside Free Play');
  ok(sim.placementOk(sim.player, 'townhall', th.x + 60, th.z) !== 'In Free Play, Homesteaders found new seats: train them at your seat', 'sandbox: workers still build town halls');
  ok(!sim.buildings.some(b => b.tb), 'sandbox: no terrain bonuses outside Free Play');
}

// ---- Free Play, State map of Mississippi
const sim = new Sim({ seed: 31, difficulty: 'normal', fp: { size: 'state', state: 'MS' }, noon: 9999 }); sim.init();
const P = sim.player, fc = sim.factions[P];
fc.res = { food: 5000, wood: 5000, silver: 5000, glass: 0, dread: 0 };
const seat = sim.buildings.find(b => b.f === P && b.type === 'townhall');
ok(sim.buildingName(P, 'townhall') === 'Plantation House', 'the seat is called a Plantation House');
ok(BUILDINGS.townhall.trains.includes('homesteader'), 'the seat trains homesteaders');
ok(/Homesteaders found new seats/.test(sim.placementOk(P, 'townhall', seat.x + 70, seat.z) || ''), 'workers cannot build a second seat in Free Play');
const c1 = sim.costOf(P, 'homesteader');
ok(c1.food === ROLES.homesteader.cost.food, `first homesteaders cost the base price (${c1.food} food)`);
ok(!sim.cmdTrain(seat.id, 'homesteader'), 'train homesteaders at the seat');
run(sim, ROLES.homesteader.time + 2);
const hs = sim.squads.find(s => s.f === P && s.role === 'homesteader');
ok(!!hs, 'homesteaders come out of the seat');
const c2 = sim.costOf(P, 'homesteader');
ok(c2.food > c1.food, `the next family costs more while one is out (${c2.food} food)`);
// settle rules
const water = (() => { for (let k = 0; k < sim.map.water.length; k += 37) if (sim.map.water[k] === 2) return { x: (k % MAP.GW) * 2 + 1, z: Math.floor(k / MAP.GW) * 2 + 1 }; return null; })();
if (water) ok(!!sim.settleOk(P, water.x, water.z), 'cannot settle in deep water');
ok(/already a seat|Too close/.test(sim.settleOk(P, seat.x + 8, seat.z + 8) || ''), 'cannot settle beside the seat');
// a good spot: the nearest region with no seat, land reachable
let spot = null;
const regs = sim.regions.filter(r => !r.closed && r.owner < 0).sort((a, b) => Math.hypot(a.cx - seat.x, a.cz - seat.z) - Math.hypot(b.cx - seat.x, b.cz - seat.z));
for (const r of regs) { const sp = sim.findSpot(r.cx, r.cz, 6, r.id); if (sp && !sim.settleOk(P, sp.x, sp.z) && sim.sameLand(hs.x, hs.z, sp.x, sp.z)) { spot = { ...sp, r }; break; } }
ok(!!spot, `found open land for a new seat (${spot && spot.r.name})`);
const seats0 = sim.seatsOf(P), workers0 = sim.squads.filter(s => s.f === P && s.role === 'worker').length;
ok(!sim.cmdSettle([hs.id], spot.x, spot.z), 'order the homesteaders to settle there');
let settled = null;
for (let i = 0; i < 20 * 240 && !settled; i++) { sim.step(1 / 20); for (const e of sim.ev) if (e.k === 'settle') settled = e; sim.ev.length = 0; }
ok(!!settled, `they walk there and found the house (t=${sim.t.toFixed(0)} s, ${SETTLE_TIME} s on the spot)`);
run(sim, 1);
const nh = settled && sim.bById.get(settled.id);
ok(nh && nh.type === 'townhall' && nh.built && nh.f === P, 'a finished Plantation House stands there');
ok(sim.seatsOf(P) === seats0 + 1, `seats ${seats0} -> ${sim.seatsOf(P)}`);
ok(!sim.sqById.get(hs.id), 'the homesteader family is gone into the house');
ok(sim.squads.filter(s => s.f === P && s.role === 'worker').length === workers0 + 2, 'two workers come with the house');
ok(nh && sim.regions[nh.region].owner === P, 'the new seat claims its region');
ok(/Too close|already a seat/.test(sim.settleOk(P, nh.x + 10, nh.z) || ''), `no seat within ${SETTLE_MIN_D} m of another`);
ok(sim.costOf(P, 'homesteader').food > c1.food, 'each seat held makes the next family dearer');

// ---- terrain bonuses
{
  // farm by a river vs away from one, on the same land
  let riv = null, dry = null;
  const md = sim.map.riverD;
  for (let tries = 0; tries < 4000 && (!riv || !dry); tries++) {
    const x = 20 + Math.random() * (MAP.W - 40), z = 20 + Math.random() * (MAP.H - 40), k = sim.cellK(x, z), rid = sim.regionAt(x, z);
    if (k < 0 || !sim.regions[rid] || sim.map.water[k] || sim.regions[rid].biome !== 'lowland') continue;
    if (!riv && md[k] < 15) riv = { x, z }; if (!dry && md[k] > 60) dry = { x, z };
  }
  const a = terrainBonus(sim, P, 'farm', riv.x, riv.z), b = terrainBonus(sim, P, 'farm', dry.x, dry.z);
  ok(a.m > b.m, `a farm by the river gives more food (${tbText(a)} vs ${tbText(b)})`);
  ok(terrainBonus(sim, P, 'barracks', riv.x, riv.z) === null, 'buildings with no rule get no bonus');
  // a placed farm keeps its bonus and a farmer brings in more
  const fid = sim.placeBuilding(P, 'farm', riv.x, riv.z, true);
  ok(fid.tb && fid.tb.m === a.m, 'a placed building keeps its terrain bonus');
  const lumber = terrainBonus(sim, P, 'lumber', seat.x + 20, seat.z);
  ok(lumber && lumber.res === 'wood', `a lumber camp counts the trees round it (${tbText(lumber)})`);
  // drop multiplier at a seat with a bonus
  const fake = { type: 'townhall', tb: { m: 1.15, res: 'food', notes: [] } };
  ok(Math.abs(sim.dropMul(fake, 'food') - 1.15) < 1e-9 && Math.abs(sim.dropMul(fake, 'silver') - 1.15) < 1e-9 && sim.dropMul(fake, 'wood') === 1, 'a seat by a river takes in food and silver at +15%');
  const tw = { type: 'tower', tb: { m: 1.2, res: 'sight', notes: [] } };
  ok(sim.bSightMul(tw) === 1.2, 'a tower on high ground sees 20% further');
  // the text shown on the ghost and the panel
  ok(/^\+\d+% food \(river \+25%/.test(tbText(a)), `ghost text reads well: "${tbText(a)}"`);
}

// ---- save and load keep homesteaders, settle orders and bonuses
{
  const s2 = new Sim({ seed: 32, difficulty: 'normal', fp: { size: 'state', state: 'GA' }, noon: 9999 }); s2.init();
  const st = s2.buildings.find(b => b.f === s2.player && b.type === 'townhall');
  s2.factions[s2.player].res.food = s2.factions[s2.player].res.wood = s2.factions[s2.player].res.silver = 3000;
  s2.cmdTrain(st.id, 'homesteader'); run(s2, ROLES.homesteader.time + 2);
  const h = s2.squads.find(s => s.f === s2.player && s.role === 'homesteader');
  s2.cmdSettle([h.id], st.x + 70, st.z + 10);
  const s3 = Sim.load(s2.serialize());
  const h3 = s3.sqById.get(h.id); ok(h3 && h3.order.type === 'settle', 'save/load keeps a settle order');
  ok(s3.buildings.filter(b => b.tb).length === s2.buildings.filter(b => b.tb).length && s3.buildings.some(b => b.tb), 'save/load keeps terrain bonuses');
  ok(s3.fp && s3.fp.state === 'GA' && s3.map.style === 'geo', 'save/load keeps the Free Play map');
}

// ---- the AI uses the same rule: rivals found new houses on their own
{
  const s = new Sim({ seed: 5, difficulty: 'normal', fp: { size: 'state', state: 'MS' }, noon: 480 }); s.init(); s.autoPlayer = true; s.aiHook = runAIs;
  let n = 0; const who = new Set();
  for (let i = 0; i < 20 * 900; i++) { s.step(1 / 20); for (const e of s.ev) if (e.k === 'settle') { n++; who.add(e.f); } s.ev.length = 0; }
  ok(n >= 4, `AI powers found ${n} new Plantation Houses in 15 minutes (${who.size} powers)`);
  ok(!s.buildings.some(b => b.type === 'townhall' && s.regions[b.region] && s.regions[b.region].closed), 'nobody settles in Mexico');
  const per = {}; for (const b of s.buildings) if (b.type === 'townhall') per[b.f] = (per[b.f] || 0) + 1;
  ok(Object.values(per).every(v => v <= 3), `no power goes past 3 seats on a State map (${JSON.stringify(per)})`);
}

console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
