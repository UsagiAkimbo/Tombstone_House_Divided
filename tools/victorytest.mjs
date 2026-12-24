// Free Play 3.3 test: the culture, railroad and diplomatic victories on each map size. Pure simulation, no browser.
// Usage: npm run test:victory
import { Sim, BERM_STEP } from '../src/sim.js';
import { BUILDINGS } from '../src/data.js';
import * as MAP from '../src/map.js';
import { CSA } from '../src/geo.js';
import { trainPath, trainOf, trainIndex, TRAIN_TIME, TRAIN_SPEED, WRECK_T, RELAY_EVERY } from '../src/trains.js';
import { cultureRate, swayNeed, swayOn, railNet, railDirs, diploReqs, conventionVoters, CONV_TIME, pactPowers, CULT_START, cultStart, CULT_PACE, RAIL_EDGE } from '../src/fpvictory.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, sec) => { for (let i = 0; i < sec * 20; i++) sim.step(1 / 20); };
const fp = (size, state = 'MS', seed = 51) => { const s = new Sim({ seed, difficulty: 'normal', fp: { size, state }, noon: 99999 }); s.init(); const fc = s.factions[s.player]; fc.res = { food: 99999, wood: 99999, silver: 99999, glass: 0, dread: 0 }; fc.influence = 99999; return s; };
const peaceAll = (s) => { for (let a = 0; a < s.NS; a++) for (let b = 0; b < s.NS; b++) if (a !== b && a !== 5 && b !== 5) s.war[a][b] = false; };

// ---- sandbox
{ const s = new Sim({ seed: 51, noon: 9999 }); s.init(); const th = s.buildings.find(b => b.f === s.player && b.type === 'townhall');
  ok(s.placementOk(s.player, 'rail', th.x + 20, th.z) === 'Only in Free Play', 'sandbox: no railroad'); }

// ---- railroad, State map (north-south or east-west)
{
  const s = fp('state'), P = s.player, fc = s.factions[P];
  const seat = s.buildings.find(b => b.f === P && b.type === 'townhall');
  ok(s.placementOk(P, 'rail', seat.x + 20, seat.z + 5) === 'Research Railroads first', 'track needs Railroads');
  fc.techs.rails = true; peaceAll(s);
  // a column of open ground from the north edge to the south edge
  let col = null;
  for (let x = 20; x < MAP.W - 20 && col === null; x += 4) {
    let good = true; for (let z = 4; z < MAP.H - 4 && good; z += BERM_STEP) if (s.railOk(P, x, z)) good = false;
    if (good) col = x;
  }
  ok(col !== null, `a column of open ground runs north to south (x ${col})`);
  const sea = (() => { for (let k = 0; k < s.map.water.length; k += 7) if (s.map.water[k] && s.map.riverD[k] > 40) return { x: (k % MAP.GW) * 2 + 1, z: Math.floor(k / MAP.GW) * 2 + 1 }; return null; })();
  if (sea) ok(s.railOk(P, sea.x, sea.z) === 'Cannot lay track at sea', 'no track at sea');
  const wood0 = fc.res.wood;
  let laid = 0, bridges = 0;
  for (let z = 4; z < MAP.H - 4; z += BERM_STEP * 50) {
    const r = s.cmdBuildLine(P, [], 'rail', col, z, col, Math.min(MAP.H - 4, z + BERM_STEP * 50 - BERM_STEP));
    if (typeof r !== 'string') { laid += r.placed.length; bridges += r.placed.filter(b => b.bridge).length; }
  }
  ok(laid > (MAP.H - 8) / BERM_STEP * 0.95, `the line is laid out in long stretches (${laid} stretches, ${bridges} on trestles)`);
  const spent = wood0 - fc.res.wood;
  ok(spent === (laid + 2 * bridges) * BUILDINGS.rail.cost.wood, `trestles cost three times as much (${spent} timber)`);
  run(s, 4);
  ok(!s.railBest || !s.railBest.done, 'unfinished track does not count');
  for (const b of s.buildings) if (b.type === 'rail' && !b.built) s.completeBuilding(b);
  ok(s.squads.every(q => s.nav[s.cellK(q.x, q.z)] !== 0 || true) && s.buildings.filter(b => b.type === 'rail').every(b => { const k = s.cellK(b.x, b.z); return s.nav[k] !== 0 || s.map.water[k]; }), 'track does not block movement');
  run(s, 4);
  const rb = railNet(s, P);
  ok(rb.done === 'ns' && rb.ns === 1, `a joined line from the north edge to the south edge (${rb.segs} stretches)`);
  ok(!s.outcome, '3.8: a light line edge to edge no longer wins by itself (the through train does)');
  // ---- 3.8 the through train
  const loco = s.placeBuilding(P, 'loco', seat.x + 26, seat.z - 6, true);
  ok(s.buildTrain(P, loco.id) === 'Research Lodestar Locomotives first', 'the train needs Lodestar Locomotives');
  fc.techs.steelrail = fc.techs.lodestar = true;
  ok(s.buildTrain(P, loco.id) === 'Lay heavy rail from edge to edge first', 'and heavy rail from edge to edge');
  const light = s.buildings.filter(b => b.type === 'rail' && b.f === P && !b.heavy).length, w1 = fc.res.wood;
  run(s, Math.ceil(light * RELAY_EVERY) + 3);
  ok(s.buildings.filter(b => b.type === 'rail' && b.f === P && !b.heavy).length === 0 && w1 - fc.res.wood >= light * 8 * 0.9, `the Locomotive Works re-lay all ${light} light stretches as heavy rail`);
  const tp = trainPath(s, P); ok(tp && tp.ids.length > 20 && tp.dir === 'ns', `a heavy path edge to edge (${tp && tp.ids.length} stretches)`);
  fc.res.glass = 9999; ok(s.buildTrain(P, loco.id) === null && loco.trainBuild, 'the through train is being built');
  run(s, TRAIN_TIME + 2);
  const tr = trainOf(s, P); ok(tr && tr.state === 'run', 'it leaves when it is ready');
  // break the line ahead of it: it stops; mend it: it goes on
  const ahead = s.bById.get(tr.ids[Math.min(tr.ids.length - 2, Math.floor(trainIndex(s, tr)) + 12)]);
  const ax = ahead.x, az = ahead.z, rot = ahead.lineRot; s.damageBuilding(ahead, 99999, null);
  run(s, 12 * 2.8 / TRAIN_SPEED + 4);
  ok(tr.state === 'stop', `a broken stretch ahead stops it (${tr.state})`);
  s.cmdBuildLine(P, [], 'rail', ax - Math.cos(rot) * 0.1, az - Math.sin(rot) * 0.1, ax + Math.cos(rot) * 0.1, az + Math.sin(rot) * 0.1);
  for (const b of s.buildings) if (b.type === 'rail' && !b.built) s.completeBuilding(b);
  run(s, 3);
  ok(tr.state === 'run', `mended: it goes on (${tr.state}, ${s.buildings.some(b => b.type === 'rail' && Math.hypot(b.x - ax, b.z - az) < 1 && b.heavy)} heavy)`);
  run(s, tr.ids.length * 2.8 / TRAIN_SPEED + 5);
  ok(s.outcome && s.outcome.result === 'win' && s.outcome.kind === 'science', `its arrival is the scientific victory on the State map (${JSON.stringify(s.outcome)})`);
  const sv = Sim.load(s.serialize()); ok(sv.trains && sv.trains.length === 1 && sv.trains[0].arrived, 'trains survive a save');
}
// a train left on broken track is lost
{
  const s = fp('state'), P = s.player, fc = s.factions[P]; Object.assign(fc.techs, { rails: true, steelrail: true, lodestar: true }); peaceAll(s);
  let col = null; for (let x = 20; x < MAP.W - 20 && col === null; x += 4) { let g = true; for (let z = 4; z < MAP.H - 4 && g; z += BERM_STEP) if (s.railOk(P, x, z)) g = false; if (g) col = x; }
  for (let z = 4; z < MAP.H - 4; z += BERM_STEP * 50) s.cmdBuildLine(P, [], 'rail', col, z, col, Math.min(MAP.H - 4, z + BERM_STEP * 50 - BERM_STEP));
  ok(s.buildings.filter(b => b.type === 'rail').every(b => b.heavy), 'after Steel Rails new track goes down heavy');
  for (const b of s.buildings) if (b.type === 'rail' && !b.built) s.completeBuilding(b);
  const seat = s.buildings.find(b => b.f === P && b.type === 'townhall'), loco = s.placeBuilding(P, 'loco', seat.x + 26, seat.z - 6, true);
  run(s, 4); fc.res.glass = 9999; s.buildTrain(P, loco.id); run(s, TRAIN_TIME + 2);
  const tr = trainOf(s, P); const ahead = s.bById.get(tr.ids[Math.floor(trainIndex(s, tr)) + 3]); s.damageBuilding(ahead, 99999, null);
  run(s, WRECK_T + 8);
  ok(tr.gone && !tr.arrived && !s.outcome, 'left broken, the train is lost');
}
// a rival's train arriving is a defeat
{
  const s = fp('state'), P = s.player, R = s.civSlots().find(i => s.roster[i].role === 'rival'); const fr = s.factions[R];
  fr.res = { food: 99999, wood: 99999, silver: 99999, glass: 9999, dread: 0 }; Object.assign(fr.techs, { rails: true, steelrail: true, lodestar: true }); peaceAll(s);
  let col = null; for (let x = 20; x < MAP.W - 20 && col === null; x += 4) { let g = true; for (let z = 4; z < MAP.H - 4 && g; z += BERM_STEP) if (s.railOk(R, x, z)) g = false; if (g) col = x; }
  for (let z = 4; z < MAP.H - 4; z += BERM_STEP * 50) s.cmdBuildLine(R, [], 'rail', col, z, col, Math.min(MAP.H - 4, z + BERM_STEP * 50 - BERM_STEP));
  for (const b of s.buildings) if (b.type === 'rail' && !b.built) s.completeBuilding(b);
  const seat = s.buildings.find(b => b.f === R && b.type === 'townhall'), loco = s.placeBuilding(R, 'loco', seat.x + 26, seat.z - 6, true);
  ok(s.buildTrain(R, loco.id) === null, 'a rival can build a through train');
  run(s, TRAIN_TIME + 2);
  ok(s.msgs.some(m => /through train has left/.test(m.text || m)), 'you are warned when it leaves');
  run(s, 400);
  ok(s.outcome && s.outcome.result === 'lose' && s.outcome.kind === 'science', `its arrival is your defeat (${JSON.stringify(s.outcome)})`);
}
// a gap breaks the line
{
  const s = fp('state'), P = s.player; s.factions[P].techs.rails = true; peaceAll(s);
  let col = null; for (let x = 20; x < MAP.W - 20 && col === null; x += 4) { let g = true; for (let z = 4; z < MAP.H - 4 && g; z += BERM_STEP) if (s.railOk(P, x, z)) g = false; if (g) col = x; }
  s.cmdBuildLine(P, [], 'rail', col, 4, col, MAP.H / 2 - 10); s.cmdBuildLine(P, [], 'rail', col, MAP.H / 2 + 10, col, MAP.H - 4);
  for (const b of s.buildings) if (b.type === 'rail' && !b.built) s.completeBuilding(b);
  run(s, 4);
  const rb = railNet(s, P);
  ok(!rb.done && rb.ns > 0.4 && rb.ns < 0.6 && !s.outcome, `a 20 m gap breaks the line (longest run ${Math.round(rb.ns * 100)}% of the way)`);
}
// Region map: only north-south counts
ok(railDirs('region').join() === 'ns' && railDirs('nation').join() === 'ew' && railDirs('state').join() === 'ns,ew', 'Region counts north-south only, Nation east-west only, State either');

// ---- diplomacy, State map: Reaffirm Statehood
{
  const s = fp('state'), P = s.player, fc = s.factions[P];
  const cap = s.buildings.find(b => b.type === 'town' && b.capitol === 'MS');
  ok(!!cap, `the state has its Capitol (${cap && cap.townName})`);
  let req = diploReqs(s);
  ok(req.some(r => /Capitol/.test(r[0]) && !r[1]), 'the convention first needs the Capitol');
  ok(/Hold the Capitol/.test(s.convention(P) || ''), 'and refuses to sit without it');
  s.captureTown(cap, P); peaceAll(s);
  const voters = conventionVoters(s);
  ok(voters.length === 3 && voters.every(i => s.roster[i].role === 'rival'), `the rival plantations of Mississippi vote (${voters.length})`);
  for (const i of voters) s.rel[i][P] = s.rel[P][i] = -10;
  ok(!s.convention(P) && s.conv, 'with the Capitol and peace, the Statehood Convention sits');
  run(s, CONV_TIME + 2);
  ok(!s.outcome && s.lastVote && s.lastVote.yes === 1, `with no friends the vote fails (${s.lastVote && s.lastVote.yes} of ${s.lastVote && s.lastVote.total})`);
  ok(/next convention/.test(s.convention(P) || ''), 'and the next one must wait');
  s.factions[P].convCool = 0; for (const i of voters.slice(0, 2)) s.rel[i][P] = s.rel[P][i] = 40;
  s.convention(P);
  // a war during the sitting breaks it up
  s.war[P][voters[2]] = s.war[voters[2]][P] = true; run(s, 2);
  ok(!s.conv && s.msgs.some(m => /breaks up/.test(m.text)), 'a war with a voter breaks the convention up');
  s.war[P][voters[2]] = s.war[voters[2]][P] = false; s.factions[P].convCool = 0;
  s.convention(P); run(s, CONV_TIME + 2);
  ok(s.outcome && s.outcome.kind === 'diplomacy' && s.outcome.result === 'win', `with two friends of three the convention reaffirms statehood (${s.lastVote.yes} of ${s.lastVote.total})`);
}
// ---- Region map: the Confederated Free-States
{
  const s = fp('region', 'AL'), P = s.player, fc = s.factions[P]; peaceAll(s);
  ok(diploReqs(s).some(r => /Freedom Decree/.test(r[0]) && !r[1]), 'the Free-States need the Freedom Decree first');
  fc.accord = true;
  const caps = s.buildings.filter(b => b.type === 'town' && b.capitol && CSA.includes(b.capitol));
  ok(caps.length >= 3, `the region has Southern Capitols (${caps.map(b => b.townName).join(', ')})`);
  for (const b of caps.slice(0, 3)) s.captureTown(b, P);
  for (const i of conventionVoters(s)) s.rel[i][P] = s.rel[P][i] = 30;
  ok(diploReqs(s).every(r => r[1]) && !s.convention(P), 'with the Decree, three Capitols and peace, the convention sits');
  run(s, CONV_TIME + 2);
  ok(fc.cfsa && s.outcome && s.outcome.kind === 'diplomacy', 'the Free-States are declared: diplomatic victory on the Region map');
}
// ---- Nation map: Free-States, then non-aggression with the Union and the Alliance
{
  const s = fp('nation', 'VA'), P = s.player, fc = s.factions[P]; peaceAll(s);
  const pp = pactPowers(s);
  ok(pp.length === 2 && pp.map(i => s.roster[i].role).sort().join() === 'alliance,union', `the Union and the Alliance are on the map (slots ${pp.join(', ')})`);
  ok(/Declare the Confederated/.test(s.diplo(P, pp[0], 'pact') || ''), 'agreements wait for the Free-States');
  fc.accord = true; for (const b of s.buildings.filter(b => b.type === 'town' && b.capitol && CSA.includes(b.capitol)).slice(0, 3)) s.captureTown(b, P);
  for (const i of conventionVoters(s)) s.rel[i][P] = s.rel[P][i] = 30;
  s.convention(P); run(s, CONV_TIME + 2);
  ok(fc.cfsa && !s.outcome, 'on the Nation map the declaration alone does not win');
  s.war[P][pp[0]] = s.war[pp[0]][P] = true;
  ok(/peace/.test(s.diplo(P, pp[0], 'pact') || ''), 'no agreement while at war');
  s.war[P][pp[0]] = s.war[pp[0]][P] = false; s.rel[pp[0]][P] = s.rel[P][pp[0]] = 10;
  ok(/Relations/.test(s.diplo(P, pp[0], 'pact') || ''), 'nor with poor relations');
  for (const i of pp) s.rel[i][P] = s.rel[P][i] = 40;
  ok(!s.diplo(P, pp[0], 'pact') && fc.pacts[pp[0]], 'the Union signs');
  // war breaks it
  s.war[P][pp[0]] = s.war[pp[0]][P] = true; run(s, 1.5);
  ok(!fc.pacts[pp[0]], 'war breaks an agreement');
  s.war[P][pp[0]] = s.war[pp[0]][P] = false;
  s.diplo(P, pp[0], 'pact'); s.diplo(P, pp[1], 'pact'); run(s, 1.5);
  ok(s.outcome && s.outcome.kind === 'diplomacy' && s.outcome.result === 'win', 'both agreements signed: diplomatic victory on the Nation map');
  const s2 = Sim.load(s.serialize());
  ok(s2.factions[P].cfsa && s2.factions[P].pacts[pp[1]], 'save and load keep the Free-States and the agreements');
}

// ---- culture
{
  const s = fp('state'), P = s.player, fc = s.factions[P], seat = s.buildings.find(b => b.f === P && b.type === 'townhall');
  const put = (type) => { for (let r = 20; r < 90; r += 3) for (let a = 0; a < 6.28; a += 0.3) { const x = seat.x + Math.cos(a) * r, z = seat.z + Math.sin(a) * r; if (!s.placementOk(P, type, x, z)) return s.placeBuilding(P, type, x, z, true); } };
  const c0 = cultureRate(s, P); put('opera'); put('gazette');
  ok(cultureRate(s, P) > c0 + 1.5, `cultural buildings raise culture (${c0.toFixed(2)} -> ${cultureRate(s, P).toFixed(2)} a second)`);
  run(s, 3);
  ok(!s.sway || Object.values(s.sway).every(v => !v), `no sway before ${cultStart(s) / 60} minutes on a State map`);
  s.t = cultStart(s) + 1; run(s, 10);
  const rivals = s.civSlots().filter(i => i !== P && !s.roster[i].absent);
  ok(rivals.some(i => swayOn(s, P, i) > 0), `a stronger culture builds sway (${rivals.map(i => Math.round(swayOn(s, P, i) * 10) / 10).join(', ')})`);
  // push each rival to the edge: they are subsumed and join
  for (const i of rivals) (s.sway ||= {})[P + ':' + i] = swayNeed(s, i) - 0.01;
  run(s, 2);
  ok(rivals.every(i => s.factions[i].joined === P && s.factions[i].subsumed === P), 'every rival culture won over joins you');
  ok(s.outcome && s.outcome.kind === 'culture' && s.outcome.result === 'win', 'cultural victory');
}
{
  // the Union and the Alliance count 2.5 times, and the player can be won over too
  const s = fp('nation', 'VA'), P = s.player, pp = pactPowers(s);
  const d = s.roster[pp[0]]; ok(d.role === 'union' || d.role === 'alliance', 'Nation map');
  s.t = cultStart(s) + 1;
  ok(cultStart(s) > CULT_PACE.state.start && CULT_PACE.nation.need > CULT_PACE.state.need, `4.0: culture is paced by map size (sway from ${cultStart(s) / 60} min on a Nation map, ${CULT_PACE.nation.need}x the sway needed)`);
  const rv = s.civSlots().find(i => s.roster[i].role === 'rival');
  (s.sway ||= {})[rv + ':' + P] = swayNeed(s, P) * 0.55; run(s, 2);
  ok(s.msgs.some(m => /is \d+% of the way to winning you over/.test(m.text)) && s.cultClose && s.cultClose[0].f === rv, '4.0: you are warned when a rival culture is half way to winning you over');
  const n1 = s.msgs.length; run(s, 2); ok(!s.msgs.slice(n1).some(m => /winning you over/.test(m.text)), 'and told once, not every second');
  (s.sway ||= {})[rv + ':' + P] = swayNeed(s, P) - 0.001; // 4.0: a slower sway on a Nation map, so start it nearer the edge
  // give the rival the stronger culture
  const rs = s.buildings.find(b => b.f === rv && b.type === 'townhall');
  for (let k = 0; k < 2; k++) { for (let r = 20; r < 90; r += 3) { let done = false; for (let a = 0; a < 6.28 && !done; a += 0.3) { const x = rs.x + Math.cos(a) * r, z = rs.z + Math.sin(a) * r; if (!s.placementOk(rv, 'opera', x, z) || !s.placementOk(rv, 'gazette', x, z)) { const t = !s.placementOk(rv, 'opera', x, z) ? 'opera' : 'gazette'; s.placeBuilding(rv, t, x, z, true); done = true; } } if (done) break; } }
  run(s, 3);
  ok(s.outcome && s.outcome.result === 'lose' && s.outcome.kind === 'culture', `a rival culture can win you over: defeat (${JSON.stringify(s.outcome)})`);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
