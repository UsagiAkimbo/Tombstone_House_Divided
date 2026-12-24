// Free Play 3.7 test: the tech tree (research points, levels, queue, eras), unit forms and refits, the adepts'
// abilities, research buildings, saves and the computer powers' research. Pure simulation, no browser.
// Usage: npm run test:tech
import { Sim } from '../src/sim.js';
import { runAIs } from '../src/ai.js';
import { ROLES, BUILDINGS, ABILITIES } from '../src/data.js';
import { SCIENTISTS, SCI_FIRST, SETTLE_FIELD, SETTLE_BONUS } from '../src/techtree.js';
import { FP_TECHS, TECH_BY, TECH_LEVELS, UNIT_TIERS, LEVEL_NEED, techCost, rpRate, levelOpen, topLevel, tierOf, roleT, refitCost, refitErr, RP_SEAT } from '../src/techtree.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, sec) => { for (let i = 0; i < sec * 20; i++) sim.step(1 / 20); };
const fp = (size = 'state', state = 'MS', seed = 51, noon = 99999) => { const s = new Sim({ seed, difficulty: 'normal', fp: { size, state }, noon }); s.init(); const fc = s.factions[s.player]; fc.res = { food: 99999, wood: 99999, silver: 99999, glass: 9999, dread: 0 }; fc.influence = 9999; return s; };
const seatOf = (s, f) => s.buildings.find(b => b.f === f && b.type === 'townhall');
const place = (s, f, type, near) => { for (let r = 10; r < 60; r += 2) for (let a = 0; a < 12; a++) { const x = near.x + Math.cos(a / 12 * 6.283) * r, z = near.z + Math.sin(a / 12 * 6.283) * r; if (!s.placementOk(f, type, x, z)) { const b = s.placeBuilding(f, type, x, z); s.completeBuilding(b); return b; } } return null; };

// ---- data sanity
{
  ok(TECH_LEVELS.length === 4 && FP_TECHS.length >= 20, `${TECH_LEVELS.length} levels, ${FP_TECHS.length} technologies`);
  for (const L of TECH_LEVELS) ok(FP_TECHS.filter(t => t.lvl === L.n).length >= LEVEL_NEED, `level ${L.n} (${L.name}) has at least ${LEVEL_NEED} technologies`);
  let tiersOk = true; for (const role in UNIT_TIERS) for (let t = 1; t <= 3; t++) { const D = UNIT_TIERS[role][t]; if (!D || !TECH_BY[D.tech] || !D.name) tiersOk = false; }
  ok(tiersOk, 'every unit line has three later forms, each opened by a technology in the tree');
  let abil = true; for (const role in UNIT_TIERS) { const R3 = roleT(role, 3); if (R3.ability && !ABILITIES[R3.ability]) abil = false; } ok(abil, 'every adept ability exists');
  ok(roleT('line', 3).ability === 'hex' && roleT('sharp', 3).ability === 'seer' && roleT('cav', 3).ability === 'bolt' && roleT('healer', 3).ability === 'mend', 'adepts: Hex, Seer\'s Mark, Galvanic Bolt, Lamp Working');
  ok(roleT('art', 2).splash > ROLES.art.splash && roleT('healer', 2).healR > ROLES.healer.healR, 'moonglass batteries blast wider, lamp nurses reach further');
}
// ---- research points and the queue
{
  const s = fp(), P = s.player, fc = s.factions[P], seat = seatOf(s, P);
  run(s, 1.2);
  ok(Math.abs(fc.rpRate - RP_SEAT) < 1e-6, `a seat alone makes ${RP_SEAT} research a second (${fc.rpRate})`);
  const ac = place(s, P, 'academy', seat), ob = place(s, P, 'observatory', seat);
  ok(ac && ob, 'an Academy and an Observatory go up');
  ok(s.placementOk(P, 'galvlab', seat.x + 30, seat.z) === 'Opens at level 2 of the tech tree', 'the Galvanic Laboratory opens at level 2');
  run(s, 1.2);
  const want = (RP_SEAT + 1.0 * (ac.tb && ac.tb.res === 'research' ? ac.tb.m : 1) + 1.6 * (ob.tb && ob.tb.res === 'research' ? ob.tb.m : 1)) / 1;
  ok(Math.abs(fc.rpRate - want) < 0.01, `research a second adds up (${fc.rpRate.toFixed(2)} = ${want.toFixed(2)})`);
  ok(s.cmdResearch(ac.id, 'minie') === 'In Free Play, research comes from the tech tree', 'the Academy has no research buttons of its own in Free Play');
  ok(s.tech(P, 'breech') === null && fc.rcur.id === 'breech', 'picking a technology starts it');
  ok(s.tech(P, 'minie') === null && s.tech(P, 'croprot') === null && fc.rq.join() === 'minie,croprot', 'more picks wait in the queue');
  s.tech(P, 'minie'); ok(fc.rq.join() === 'croprot', 'a second click takes a queued one out');
  ok(s.tech(P, 'rails') === `Opens with ${LEVEL_NEED} technologies of level 1`, 'level 2 is shut at first');
  const t0 = s.t; run(s, techCost(TECH_BY.breech) / fc.rpRate + 2.5);
  ok(fc.techs.breech && fc.rcur && fc.rcur.id === 'croprot', `Breech-Loaders done in about ${Math.round(s.t - t0)} s, the queue moves on`);
  s.techNow(P, 'sawmill'); ok(fc.rcur.id === 'sawmill' && fc.rq[0] === 'croprot', 'Shift+click starts one now; the one under way goes first in the queue');
  fc.techs.croprot = fc.techs.sawmill = true; fc.rcur = null; fc.rq = [];
  ok(levelOpen(s.factions[P], 2) && topLevel(fc) === 2, `${LEVEL_NEED} technologies of level 1 open level 2`);
  s.tech(P, 'rails'); fc.rcur.rp = techCost(TECH_BY.rails) - 0.01; run(s, 1.2);
  ok(fc.era >= 1 && fc.techs.rails, 'Railroads is now in the tree (level 2)');
  // level 2 -> era 3 when a third of level 1... (already open) -> era moves when the level opens
}
{
  const s = fp(), P = s.player, fc = s.factions[P];
  const era0 = fc.era; for (const id of ['minie', 'croprot']) fc.techs[id] = true;
  s.tech(P, 'sawmill'); fc.rcur.rp = 9999; run(s, 1.2);
  ok(fc.era === Math.max(era0, 3), `opening level 2 brings era 3 (era ${fc.era})`);
  for (const id of ['rails', 'rifled', 'wards', 'lenses', 'galvanic']) fc.techs[id] = true;
  s.tech(P, 'salves'); fc.rcur.rp = 9999; run(s, 1.2);
  ok(topLevel(fc) === 4 && fc.era === 4, `level 4 brings era 4 (level ${topLevel(fc)}, era ${fc.era})`);
  ok(s.placementOk(P, 'lodestar', seatOf(s, P).x + 20, seatOf(s, P).z) && /Not in Free Play/.test(s.placementOk(P, 'lodestar', seatOf(s, P).x + 20, seatOf(s, P).z)), 'no Lodestar Engine in Free Play');
}
// ---- unit forms and refits
{
  const s = fp(), P = s.player, fc = s.factions[P], seat = seatOf(s, P);
  const bar = place(s, P, 'barracks', seat);
  const a = s.spawnSquad(P, 'line', bar.x + 6, bar.z);
  ok(!a.tier && s.unitName(P, 'line', 0) === s.unitName(P, 'line'), 'before Breech-Loaders: the power\'s own infantry');
  fc.techs.breech = true;
  const b = s.spawnSquad(P, 'line', bar.x + 6, bar.z + 3);
  ok(b.tier === 1 && s.unitName(P, 'line', 1) === 'Breechloader Infantry', 'after it, new squads come as Breechloader Infantry');
  ok(Math.abs(b.m[0].max - a.m[0].max * 1.1) < 0.01 && Math.abs(s.sstat(b, 'rof') - s.sstat(a, 'rof') * 0.75) < 1e-6, `10% tougher (${a.m[0].max} -> ${b.m[0].max.toFixed(1)}), fire a third faster`);
  const c = refitCost(s, a); ok(c && c.food > 0, `the old squad can be refitted (${JSON.stringify(c)})`);
  const trainers = s.buildings.filter(q => q.f === P && (BUILDINGS[q.type].trains || []).includes('line'));
  let fx = bar.x, fz = bar.z; for (let r = 40; r < 200; r += 10) { const px = Math.min(s.map.W ? s.map.W - 10 : 400, bar.x + r), pz = bar.z; if (trainers.every(q => Math.hypot(q.x - px, q.z - pz) > 40)) { fx = px; fz = pz; break; } }
  const far = s.spawnSquad(P, 'line', fx, fz); far.tier = 0;
  ok(/Bring the squad within/.test(refitErr(s, far)), `only near a building that trains it (${refitErr(s, far)})`);
  const food0 = fc.res.food; ok(s.refit(P, [a.id]) === null && a.tier === 1 && fc.res.food === food0 - c.food, 'refitting changes the form and costs what it says');
  ok(Math.abs(a.m[0].max - b.m[0].max) < 0.01, 'the refitted men are as tough as new ones');
  fc.techs.glassrounds = fc.techs.adepts = true;
  const d = s.spawnSquad(P, 'line', bar.x + 6, bar.z - 3);
  ok(d.tier === 3 && s.rd(d).ability === 'hex' && s.rd(d).pierce > 0, 'with Galvanic Adepts, line infantry come as Adept Riflemen with the Hex');
  ok(refitCost(s, a) && refitCost(s, a).food > c.food, 'refitting two forms up costs more');
}
// ---- the adepts' abilities and moonglass rounds
{
  const s = fp(), P = s.player, fc = s.factions[P], seat = seatOf(s, P);
  const E = s.civSlots().find(i => i !== P && s.war[P][i]);
  fc.techs.whitworth = fc.techs.glassrounds = fc.techs.adepts = true;
  const seer = s.spawnSquad(P, 'sharp', seat.x + 20, seat.z);
  const tgt = s.spawnSquad(E, 'line', seat.x + 36, seat.z);
  s.castAbility(seer, tgt.x, tgt.z);
  ok(tgt.markT > 0 && tgt.supp >= ABILITIES.seer.supp - 1, 'the Seer\'s Mark shakes the target and marks it');
  const m = tgt.m[0], hp0 = m.hp; s.damageMember(tgt, m, 10, null); ok(Math.abs(hp0 - m.hp - 13) < 1e-6, 'marked men take 30% more harm');
  fc.techs.remounts = fc.techs.glasslance = fc.techs.storm = true;
  const rider = s.spawnSquad(P, 'cav', seat.x + 22, seat.z + 4);
  const t2 = s.spawnSquad(E, 'line', seat.x + 30, seat.z + 10); const hpA = t2.m.reduce((a, q) => a + q.hp, 0);
  s.castAbility(rider, t2.x, t2.z); const hpB = t2.m.reduce((a, q) => a + q.hp, 0);
  ok(rider.tier === 3 && s.rd(rider).ability === 'bolt' && hpB < hpA * 0.75, `Storm Riders' bolt (${Math.round(hpA)} -> ${Math.round(hpB)} health)`);
  fc.techs.hospitals = fc.techs.salves = fc.techs.lamp = true;
  const lamp = s.spawnSquad(P, 'healer', seat.x + 15, seat.z - 5), hurt = s.spawnSquad(P, 'line', seat.x + 18, seat.z - 6);
  for (const q of hurt.m) q.hp = q.max * 0.3; hurt.supp = 80;
  s.castAbility(lamp, hurt.x, hurt.z);
  ok(hurt.m.every(q => q.hp > q.max * 0.3 + 1) && hurt.supp === 0, 'Lamp-Bearers mend and steady the squads around them');
  // moonglass rounds go through cover: the same volley against a dug-in squad hits more often
  const volley = (tier) => { let hits = 0; for (let k = 0; k < 6; k++) { const ss = fp('state', 'MS', 51 + k); const PP = ss.player, se = seatOf(ss, PP), EE = ss.civSlots().find(i => i !== PP);
    if (tier) ss.factions[PP].techs.breech = ss.factions[PP].techs.glassrounds = true;
    const sh = ss.spawnSquad(PP, 'line', se.x + 20, se.z); const tg = ss.spawnSquad(EE, 'line', se.x + 32, se.z); sh.still = 9;
    for (const q of tg.m) ss.addDynProp(3, q.x, q.z, Math.PI, 3);
    const before = tg.m.reduce((a, q) => a + q.hp, 0); for (let v = 0; v < 5; v++) ss.fire(sh, tg, 12); hits += before - tg.m.reduce((a, q) => a + q.hp, 0); } return hits; };
  const plain = volley(0), glass = volley(1);
  ok(glass > plain * 1.45, `moonglass rounds do more through cover (${Math.round(plain)} -> ${Math.round(glass)} damage in the same volleys)`);
}
// ---- saves keep research, the queue and squad forms
{
  const s = fp(), P = s.player, fc = s.factions[P];
  fc.techs.breech = true; s.tech(P, 'minie'); s.tech(P, 'remounts'); fc.rcur.rp = 33;
  const sq = s.spawnSquad(P, 'line', seatOf(s, P).x + 15, seatOf(s, P).z);
  const t = Sim.load(s.serialize()), tf = t.factions[t.player];
  ok(tf.rcur && tf.rcur.id === 'minie' && tf.rcur.rp === 33 && tf.rq.join() === 'remounts', 'research under way and the queue survive a save');
  ok(t.sqById.get(sq.id).tier === 1, 'squad forms survive a save');
}
// ---- the campaign and sandbox keep the old Academy
{
  const s = new Sim({ seed: 51, noon: 9999 }); s.init(); const P = s.player, fc = s.factions[P]; fc.res = { food: 9999, wood: 9999, silver: 9999, glass: 0, dread: 0 };
  const th = seatOf(s, P); const ac = place(s, P, 'academy', th);
  ok(s.cmdResearch(ac.id, 'minie') === null, 'sandbox: the Academy still researches');
  const sq = s.spawnSquad(P, 'line', th.x + 10, th.z); ok(!sq.tier, 'sandbox: no unit forms');
  ok(s.placementOk(P, 'observatory', th.x + 20, th.z) === 'Only in Free Play', 'sandbox: no Observatory');
}
// ---- the computer powers research and refit
{
  const s = new Sim({ seed: 7, difficulty: 'normal', fp: { size: 'state', state: 'GA' }, noon: 600 }); s.init(); s.aiHook = runAIs;
  run(s, 1500);
  const ai = s.civSlots().filter(i => i !== s.player && s.factions[i].alive);
  const n = ai.map(i => Object.keys(s.factions[i].techs).filter(k => TECH_BY[k]).length);
  ok(n.length && Math.max(...n) >= 5, `computer powers research (${n.join(', ')} technologies after 25 minutes)`);
  const tiers = s.squads.filter(q => ai.includes(q.f) && q.tier).length;
  ok(tiers > 0, `computer squads in later forms (${tiers})`);
  const obs = s.buildings.filter(b => ai.includes(b.f) && (b.type === 'observatory' || b.type === 'galvlab')).length;
  ok(obs > 0, `computer powers build research buildings (${obs})`);
}
// ---- 3.8 great scientists
{
  const s = fp(), P = s.player, fc = s.factions[P], seat = seatOf(s, P);
  const ob = place(s, P, 'observatory', seat), ac = place(s, P, 'academy', seat);
  run(s, 1.2); const r0 = fc.rpRate;
  fc.sciPts = SCI_FIRST - 0.01; run(s, 1.2);
  ok(fc.sci && fc.sci.length === 1 && SCIENTISTS.some(g => g.name === fc.sci[0].name), `research brings a great scientist (${fc.sci && fc.sci[0] && fc.sci[0].name})`);
  ok(s.msgs.some(m => /joins your cause/.test(m.text)), 'you are told');
  const g = fc.sci[0], want = g.at === 'observatory' ? ob : g.at === 'academy' ? ac : null;
  ok(s.scientist(P, g.id, 'settle') === null && (fc.sci || []).length === 0, `settling ${g.name} (field ${g.field}, suits ${g.at})`);
  const at = s.buildings.find(b => b.sciName === g.name); run(s, 1.2);
  ok(at && (want ? at === want && at.sci === SETTLE_FIELD : at.sci === SETTLE_BONUS) && fc.rpRate > r0 + 0.4, `research goes up where they settle (${r0.toFixed(2)} -> ${fc.rpRate.toFixed(2)} a second, +${Math.round(at.sci * 100)}% at the ${at.type})`);
  fc.sciPts = 9999; run(s, 1.2); const g2 = fc.sci[0];
  ok(s.scientist(P, g2.id, 'eureka') === 'Pick a technology first: the breakthrough goes into the one under way', 'a breakthrough needs a technology under way');
  s.tech(P, 'minie'); const rp0 = fc.rcur.rp; ok(s.scientist(P, g2.id, 'eureka') === null && fc.rcur.rp - rp0 >= 250, `a breakthrough pours research into it (+${Math.round(fc.rcur.rp - rp0)})`);
  const names = new Set(); let dup = false; for (let k = 0; k < 25; k++) { fc.sciPts = 1e6; run(s, 1.1); } for (const q of [...(fc.sci || [])]) { if (names.has(q.name)) dup = true; names.add(q.name); }
  ok(!dup && names.size >= 10, `each scientist appears once in a game (${names.size} more, no repeats)`);
  const t2 = Sim.load(s.serialize()); ok(t2.sciUsed && t2.sciUsed.length === s.sciUsed.length && t2.buildings.some(b => b.sciName === g.name), 'scientists survive a save');
}
// ---- 3.8 the computer powers lay railroads, build Locomotive Works and settle scientists
{
  const s = new Sim({ seed: 11, difficulty: 'normal', fp: { size: 'state', state: 'MS' }, noon: 400 }); s.init(); s.aiHook = runAIs; s.autoPlayer = true;
  for (const i of s.civSlots()) if (i !== s.player) { const fc = s.factions[i]; Object.assign(fc.techs, { minie: true, croprot: true, sawmill: true, rails: true, shovels: true }); fc.ai.goRail = 1; fc.res.wood += 3000; fc.res.silver += 2000; }
  run(s, 1100);
  const ai = s.civSlots().filter(i => i !== s.player);
  const rails = ai.map(i => s.buildings.filter(b => b.f === i && b.type === 'rail').length);
  ok(Math.max(...rails) >= 60, `computer powers lay railroads (${rails.join(', ')} stretches)`);
  const works = s.buildings.filter(b => ai.includes(b.f) && b.type === 'loco').length, steel = ai.filter(i => s.factions[i].techs.steelrail).length;
  ok(steel > 0, `they research Steel Rails (${steel})`);
  ok(works > 0 || !steel, `and build Locomotive Works (${works})`);
  const settled = s.buildings.filter(b => ai.includes(b.f) && b.sciName).length;
  ok(settled > 0, `and settle scientists (${settled})`);
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
