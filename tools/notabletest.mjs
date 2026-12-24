// Free Play 3.2 test: cultural buildings make renown, renown brings exceptional individuals, and an individual appointed
// to a squad changes how it fights (Defilade-style). Pure simulation, no browser. Usage: npm run test:notables
import { Sim, DIG_TIME } from '../src/sim.js';
import { ROLES, BUILDINGS } from '../src/data.js';
import { runAIs } from '../src/ai.js';
import { NOTABLES, POOLS, renownNeed, RENOWN_FIRST, APPOINT_R } from '../src/notables.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, sec) => { for (let i = 0; i < sec * 20; i++) sim.step(1 / 20); };
const place = (s, x, z) => { s.x = x; s.z = z; s.path = null; s.moving = false; s.order = { type: 'idle' }; for (const m of s.m) { m.x = x + (m.lx || 0) * 0.8; m.z = z + (m.lz || 0) * 0.5; m.cx = null; } };

// ---- outside Free Play
{
  const sim = new Sim({ seed: 41, noon: 9999 }); sim.init();
  const th = sim.buildings.find(b => b.f === sim.player && b.type === 'townhall');
  ok(sim.placementOk(sim.player, 'opera', th.x + 20, th.z) === 'Only in Free Play' && sim.placementOk(sim.player, 'lyceum', th.x + 20, th.z) === 'Only in Free Play', 'sandbox: no Opera House or Lyceum');
  sim.placeBuilding(sim.player, 'chapel', th.x + 18, th.z + 4, true); run(sim, 20);
  ok(!sim.factions[sim.player].renown, 'sandbox: chapels make no renown');
}

// ---- Free Play: renown and the first notables
const sim = new Sim({ seed: 41, difficulty: 'normal', fp: { size: 'state', state: 'MS' }, noon: 9999 }); sim.init();
const P = sim.player, fc = sim.factions[P];
fc.res = { food: 9000, wood: 9000, silver: 9000, glass: 0, dread: 0 };
const seat = sim.buildings.find(b => b.f === P && b.type === 'townhall');
ok(BUILDINGS.opera.renown.arts > 0 && BUILDINGS.lyceum.renown.war > 0 && BUILDINGS.chapel.renown.faith > 0 && BUILDINGS.gazette.renown.press > 0, 'chapel, gazette, opera house and lyceum each feed a renown pool');
ok(renownNeed(0) === RENOWN_FIRST && renownNeed(1) > RENOWN_FIRST * 1.5, `each notable of a pool needs more renown (${renownNeed(0)}, ${renownNeed(1)}, ${renownNeed(2)})`);
const spot = (type, ang) => { for (let r = 22; r < 70; r += 3) for (let a = ang; a < ang + 6.28; a += 0.3) { const x = seat.x + Math.cos(a) * r, z = seat.z + Math.sin(a) * r; if (!sim.placementOk(P, type, x, z)) return { x, z }; } return null; };
const lsp = spot('lyceum', 0); ok(!!lsp, 'a Military Lyceum fits near the Plantation House');
const ly = sim.placeBuilding(P, 'lyceum', lsp.x, lsp.z, true);
ok(ly.built && ly.tb && ly.tb.res === 'renown', `the lyceum has a terrain bonus line (x${ly.tb && ly.tb.m})`);
let born = []; const t0 = sim.t;
for (let i = 0; i < 20 * 600 && born.length < 2; i++) { sim.step(1 / 20); for (const e of sim.ev) if (e.k === 'notable' && e.f === P) born.push(sim.notable(P, e.id)); sim.ev.length = 0; }
ok(born.length === 2, `the lyceum brings notables in time (${born.map(n => `${n.name}, ${NOTABLES[n.kind].name}`).join('; ')} by ${Math.round(sim.t - t0)} s)`);
ok(born[0] && born[0].kind === 'tactician' && born[1] && born[1].kind === 'engineer', 'the art of war brings a Tactician, then an Engineer (then a Deadeye)');
ok(sim.msgs.some(m => /joins your cause/.test(m.text)), 'a message says who joined and how to appoint');
ok(sim.placementOk(P, 'lyceum', spot('lyceum', 3).x, spot('lyceum', 3).z) === null && (sim.placeBuilding(P, 'lyceum', spot('lyceum', 3).x, spot('lyceum', 3).z, true), sim.placementOk(P, 'lyceum', seat.x - 40, seat.z) === 'At most 2 of these'), 'at most two lyceums');

// ---- appointing
const line = sim.squads.find(s => s.f === P && s.role === 'line');
place(line, seat.x + 200 > 400 ? seat.x - 120 : seat.x + 120, seat.z); sim.rebuildGrids();
const far = sim.cmdAppoint(P, born[0].id, line.id);
ok(/Bring the squad within/.test(far || ''), `a squad far from home cannot take one ("${far}")`);
place(line, seat.x + 12, seat.z + 12);
ok(!sim.cmdAppoint(P, born[0].id, line.id) && line.nbk === 'tactician' && born[0].sq === line.id, 'a squad near the Plantation House takes the Tactician');
const w = sim.squads.find(s => s.f === P && s.role === 'worker'); place(w, seat.x + 10, seat.z - 8);
ok(!!sim.cmdAppoint(P, born[1].id, w.id), 'workers cannot take a notable');
ok(!sim.cmdAppoint(P, born[1].id, line.id) && line.nbk === 'engineer' && born[0].sq === 0, 'a second appointment sends the first notable back to wait');
ok(!sim.cmdRelieve(P, line.id) && !line.nbk && born[1].sq === 0, 'relieve sends the notable back');

// ---- what they do in a fight
{
  const a = sim.squads.filter(s => s.f === P && s.role === 'line')[0], b = sim.spawnSquad(P, 'line', seat.x + 16, seat.z + 16);
  const foe = sim.spawnSquad(1, 'line', seat.x + 40, seat.z + 16);
  const mk = (kind) => { const n = { id: sim.nextId++, kind, name: 'Test ' + kind, sq: 0, t: sim.t }; fc.notables.push(n); return n; };
  // correspondent: sight and spotting
  const r0 = sim.spotRange(b, foe); const c = mk('correspondent'); place(b, seat.x + 16, seat.z + 16); sim.cmdAppoint(P, c.id, b.id);
  const r1 = sim.spotRange(b, foe);
  ok(Math.abs(r1 / r0 - 1.25 * 0.75 / 0.6) < 0.02, `a War Correspondent finds hidden men further off (${r0.toFixed(1)} -> ${r1.toFixed(1)} m)`);
  const inf0 = fc.influence; foe.m[0].hp = 0.1; sim.damageMember(foe, foe.m[0], 5, b);
  ok(Math.abs(fc.influence - inf0 - 1) < 1e-6, 'each man the correspondent\'s squad kills makes 1 influence');
  sim.cmdRelieve(P, b.id);
  // chaplain: suppression shaken off faster, taken less
  const ch = mk('chaplain'); sim.cmdAppoint(P, ch.id, b.id);
  for (const q of [a, b]) { q.supp = 80; q.lastHit = sim.t - 10; }
  run(sim, 1);
  ok(a.supp - b.supp > 5, `a Chaplain's squad shakes off suppression faster (${a.supp.toFixed(1)} vs ${b.supp.toFixed(1)} after 1 s)`);
  sim.cmdRelieve(P, b.id);
  // engineer: digs in twice as fast
  const en = mk('engineer'); sim.cmdAppoint(P, en.id, b.id);
  for (const q of [a, b]) { place(q, q.x, q.z); q.supp = 0; }
  sim.cmdDig([a.id, b.id]); run(sim, DIG_TIME * 0.4);
  const pa = a.dug ? 1 : a.order.p || 0, pb = b.dug ? 1 : b.order.p || 0;
  ok(pb >= Math.min(1, pa * 1.8), `an Engineer's squad digs in faster (${(pa * 100).toFixed(0)}% vs ${(pb * 100).toFixed(0)}%)`);
  sim.cmdRelieve(P, b.id);
  // deadeye: range
  const de = mk('deadeye'); const rg0 = sim.postReach(b, { kind: 'window' }); sim.cmdAppoint(P, de.id, b.id);
  ok(Math.abs(sim.postReach(b, { kind: 'window' }) / rg0 - 1.15) < 0.01, 'a Deadeye adds 15% range');
  sim.cmdRelieve(P, b.id);
  // balladeer: songs reach the squads near the singer
  const ba = mk('balladeer'); sim.cmdAppoint(P, ba.id, b.id); place(a, b.x + 6, b.z); sim.renownTick(0);
  ok(a.aura === NOTABLES.balladeer.fx.auraDecay && b.aura === NOTABLES.balladeer.fx.auraDecay, 'a Balladeer\'s songs steady the squads within 20 m');
  const infB = fc.influence; sim.renownTick(1);
  ok(fc.influence - infB >= NOTABLES.balladeer.fx.inf - 1e-9, 'and make influence while the singer lives');
  // losing a squad loses its notable
  const nN = fc.notables.length; for (const m of b.m) m.hp = 0; b.m.length = 0; run(sim, 0.5);
  ok(fc.notables.length === nN - 1 && !fc.notables.includes(ba) && sim.msgs.some(m => /fell with/.test(m.text)), 'a notable falls with a squad that is wiped out');
}
// ---- save and load
{
  const a = sim.squads.find(s => s.f === P && s.role === 'line'); place(a, seat.x + 12, seat.z + 12);
  const n = fc.notables.find(x => !x.sq); sim.cmdAppoint(P, n.id, a.id);
  const s2 = Sim.load(sim.serialize()), a2 = s2.sqById.get(a.id), f2 = s2.factions[P];
  ok(a2.nbk === n.kind && f2.notables.length === fc.notables.length && f2.notables.find(x => x.id === n.id).sq === a.id && Math.abs(f2.renown.war - fc.renown.war) < 1e-6, 'save and load keep notables, appointments and renown');
}
// ---- the AI builds them and appoints its notables
{
  // two games (3.4: one game alone swings too much with small rule changes to say whether the AI builds them)
  let born = 0, appointed = 0, cult = 0, wrong = 0;
  for (const seed of [5, 7]) {
    const s = new Sim({ seed, difficulty: 'normal', fp: { size: 'state', state: 'MS' }, noon: 480 }); s.init(); s.autoPlayer = true; s.aiHook = runAIs;
    for (let i = 0; i < 20 * 1500; i++) { s.step(1 / 20); for (const e of s.ev) { if (e.k === 'notable') born++; if (e.k === 'appoint') appointed++; } s.ev.length = 0; }
    cult += s.buildings.filter(b => b.type === 'opera' || b.type === 'lyceum').length;
    wrong += s.squads.filter(q => q.nbk && (ROLES[q.role].worker || ROLES[q.role].homestead)).length;
  }
  ok(born >= 12 && appointed >= 10, `AI powers earn ${born} notables and appoint ${appointed} in two 25-minute games`);
  ok(cult >= 1, `AI powers build Opera Houses and Lyceums (${cult})`);
  ok(!wrong, 'no worker or homesteader carries a notable');
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
