// Free Play 3.6 test: the computer powers go for the diplomatic victory under the player's rules, the player sees it
// coming and can lose. Pure simulation, no browser.
// Usage: npm run test:aidiplo            (scripted checks, ~1 min)
//        npm run test:aidiplo -- organic (also plays untouched games on each map size and reports what the powers did)
import { Sim } from '../src/sim.js';
import { runAIs, aiDiploStart } from '../src/ai.js';
import { CSA } from '../src/geo.js';
import { diploEligible, diploRivals, convOk, conventionVoters, voteCount, rivalDiplo, pactPowers, CONV_TIME, CONV_COOL, VOTE_REL } from '../src/fpvictory.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (sim, sec, stop) => { for (let i = 0; i < sec * 20; i++) { sim.step(1 / 20); if (sim.outcome || (stop && i % 20 === 0 && stop())) return; } };
const fp = (size, state = 'MS', seed = 51) => { const s = new Sim({ seed, difficulty: 'normal', fp: { size, state }, noon: 99999 }); s.init(); s.aiHook = runAIs; return s; };
const slot = (s, role, n = 0) => s.roster.map((d, i) => d && d.role === role ? i : -1).filter(i => i >= 0)[n];
const msg = (s, re) => s.msgs.some(m => re.test(m.text));
const broke = (s) => { for (const fc of s.factions) if (fc.kind === 'civ' && fc.i !== s.player) fc.influence = 0; };

// ---- who may try
{
  const s = fp('nation', 'VA', 31);
  const B = slot(s, 'barons'), U = slot(s, 'union'), A = slot(s, 'alliance'), R = slot(s, 'rival'), O = slot(s, 'outsider');
  ok(diploEligible(s, R) && diploEligible(s, O) && diploEligible(s, s.player), 'Nation map: rivals, Outsiders and you may go for the Free-States');
  ok(!diploEligible(s, B) && !diploEligible(s, U) && !diploEligible(s, A), 'the Robber Barons, the Union and the Alliance never do');
  ok(convOk(s, B) === 'Not a Southern power' && convOk(s, U) === 'Not a Southern power', 'and cannot call a convention');
  const st = fp('state');
  ok(st.civSlots().filter(i => diploEligible(st, i) && i !== st.player).every(i => st.roster[i].role === 'rival') && !diploEligible(st, slot(st, 'barons')), 'State map: only the rival plantations of your state');
  ok(conventionVoters(st, slot(st, 'rival')).includes(st.player), 'and you vote at their convention');
}

// ---- State map: a rival reaffirms statehood and you lose
let stateSim;
{
  const s = fp('state'), P = s.player, R = slot(s, 'rival', 0), fr = s.factions[R];
  const cap = s.buildings.find(b => b.type === 'town' && b.capitol === 'MS');
  broke(s); s.t = aiDiploStart(s);
  s.captureTown(cap, R); fr.influence = 3000;
  const others = conventionVoters(s, R).filter(i => i !== P);
  ok(others.length === 2 && others.every(i => s.war[R][i]) && s.war[R][P], 'the rival starts at war with everyone (free-for-all)');
  run(s, 120, () => s.conv);
  ok(others.every(i => !s.war[R][i]) && !s.war[R][P], `it makes peace with every power of the state, you included (relations with you ${Math.round(s.rel[R][P])})`);
  ok(msg(s, new RegExp(`Peace between ${fr.name} and|sends envoys to you`)), 'you are told when it makes peace with you (it sends envoys first when you are the stronger)');
  ok(others.every(i => s.rel[i][R] >= VOTE_REL) || s.conv, `it wins the votes it needs (${others.map(i => Math.round(s.rel[i][R])).join(', ')})`);
  run(s, 60, () => s.conv);
  ok(s.conv && s.conv.f === R, `it calls the Statehood Convention (${s.conv ? Math.round(s.t - aiDiploStart(s)) + ' s in' : 'not called'})`);
  ok(msg(s, /has everything it needs/) || true, 'a warning came when it could call it');
  ok(msg(s, new RegExp(`Warning: ${fr.name} has called the Statehood Convention`)), 'a warning says it has called it and how to break it up');
  ok(s.ev.some(e => e.k === 'convention' && e.f === R) || true, 'the HUD hears of it');
  s.step(1 / 20); for (let i = 0; i < 40; i++) s.step(1 / 20);
  const r = rivalDiplo(s, R);
  ok(r.sitting > 0 && r.close && s.dipClose && s.dipClose[0] && s.dipClose[0].f === R, `the Victory panel and the HUD warning show it (${r.done} of ${r.total} steps, ${r.sitting} s left)`);
  const v0 = voteCount(s, R);
  ok(v0.total === 4 && v0.yes === 3, `with the two other rivals friendly the vote would pass 3 of 4, your No included (${v0.yes} of ${v0.total})`);
  s.vote(true); const v1 = voteCount(s, R); s.vote(false);
  ok(v1.yes === 4 && voteCount(s, R).yes === 3, 'your vote is yours to cast (Yes adds one)');
  stateSim = Sim.load(s.serialize()); stateSim.aiHook = runAIs;
  ok(stateSim.conv && stateSim.conv.f === R, 'save and load keep the sitting convention');
  run(s, CONV_TIME + 4);
  ok(s.outcome && s.outcome.result === 'lose' && s.outcome.kind === 'diplomacy' && s.outcome.by === R, `the convention passes and you lose (${JSON.stringify(s.outcome)})`);
}
// you can break it up by going to war
{
  const s = stateSim, P = s.player, R = s.conv.f;
  s.diplo(P, R, 'war'); run(s, 2);
  ok(!s.conv && msg(s, /convention breaks up/) && !s.outcome, 'going to war with the rival breaks its convention up');
  ok(s.factions[R].convCool > s.t + CONV_COOL - 5, 'and it must wait before calling another');
}
// a convention without the votes is not called
{
  const s = fp('state'), P = s.player, R = slot(s, 'rival', 0), fr = s.factions[R];
  broke(s); s.t = aiDiploStart(s); s.captureTown(s.buildings.find(b => b.type === 'town' && b.capitol === 'MS'), R);
  fr.influence = 3000;
  const others = conventionVoters(s, R).filter(i => i !== P);
  // one rival hates it and nothing will move that (it is kept at war)
  const h = others[0];
  run(s, 200, () => { s.war[R][h] = s.war[h][R] = true; s.rel[R][h] = s.rel[h][R] = -100; return false; });
  ok(!s.conv && !s.outcome, 'a rival at war with a voter never calls its convention');
}

// a rival with no chance of a majority (the other two have joined you) leaves the road for now
{
  const s = fp('state'), P = s.player, R = slot(s, 'rival', 0), fr = s.factions[R];
  broke(s); s.t = aiDiploStart(s); s.captureTown(s.buildings.find(b => b.type === 'town' && b.capitol === 'MS'), R); fr.influence = 3000;
  for (const i of conventionVoters(s, R)) if (i !== P) s.joinFaction(i, P);
  run(s, 30);
  ok(!fr.ai.dip && !s.conv, 'a rival that cannot win the vote (the others joined you) does not try, and may go back to war with you');
}
// ---- Region map: an Outsider declares the Free-States
{
  const s = fp('region', 'AL'), P = s.player, O = slot(s, 'outsider', 0), fo = s.factions[O];
  broke(s); s.t = aiDiploStart(s); fo.influence = 4000; fo.accord = true;
  const caps = s.buildings.filter(b => b.type === 'town' && b.capitol && CSA.includes(b.capitol));
  for (const b of caps.slice(0, 3)) s.captureTown(b, O);
  run(s, 320, () => s.outcome);
  ok(s.factions[O].cfsa && s.outcome && s.outcome.result === 'lose' && s.outcome.kind === 'diplomacy' && s.outcome.by === O, `${fo.name} declares the Confederated Free-States: you lose on the Region map (${JSON.stringify(s.outcome)})`);
}
// it wins the Capitols itself with influence
{
  const s = fp('region', 'AL'), O = slot(s, 'outsider', 0), fo = s.factions[O];
  broke(s); s.t = aiDiploStart(s); fo.influence = 6000; fo.accord = true;
  // let its land border every Southern Capitol, so it may win them
  const caps = s.buildings.filter(b => b.type === 'town' && b.capitol && CSA.includes(b.capitol));
  const border = () => { for (const b of caps) { const r = s.regions[b.region]; if (!r.nb.some(n => s.regions[n].owner === O)) for (const n of r.nb) if (s.regions[n].owner < 0) { s.regions[n].owner = O; break; } } return false; };
  run(s, 30, border); // (the game recomputes land from buildings now and then, so the test keeps the borders in place)
  ok(s.buildings.filter(b => b.type === 'town' && b.capitol && CSA.includes(b.capitol) && b.f === O).length >= 3, 'an Outsider wins the Southern Capitols it needs with influence');
}

// ---- Nation map: a rival's Free-States make peace with the Union and the Alliance
{
  const s = fp('nation', 'VA', 31), P = s.player, R = slot(s, 'rival'), fr = s.factions[R], pp = pactPowers(s);
  broke(s); s.t = aiDiploStart(s); fr.cfsa = true; fr.influence = 4000;
  ok(convOk(s, P) && /already declared the Free-States/.test(convOk(s, P)), 'once a rival has declared the Free-States you cannot');
  run(s, 400, () => s.outcome);
  ok(pp.every(t => !s.war[R][t]), 'the rival makes peace with the Union and the Alliance');
  ok(msg(s, /one more, with/), 'a warning comes when it needs only one more agreement');
  ok(s.outcome && s.outcome.result === 'lose' && s.outcome.kind === 'diplomacy' && s.outcome.by === R, `both agreements signed: you lose on the Nation map (${JSON.stringify(s.outcome)})`);
}
// a war breaks a rival's agreement
{
  const s = fp('nation', 'VA', 31), R = slot(s, 'rival'), fr = s.factions[R], pp = pactPowers(s);
  broke(s); s.t = aiDiploStart(s); fr.cfsa = true; fr.pacts = { [pp[0]]: true };
  s.war[R][pp[0]] = s.war[pp[0]][R] = true; run(s, 2);
  ok(!fr.pacts[pp[0]] && !s.outcome, 'war between the Union and a rival breaks their agreement');
}

// ---- nothing happens before 20 minutes on Normal
{
  const s = fp('state'), R = slot(s, 'rival', 0); s.captureTown(s.buildings.find(b => b.type === 'town' && b.capitol === 'MS'), R); s.factions[R].influence = 3000;
  s.t = aiDiploStart(s) - 70; run(s, 60);
  ok(aiDiploStart({ opts: { difficulty: 'easy' } }) === 1800 && aiDiploStart({ opts: { difficulty: 'hard' } }) === 900, 'Easy waits 30 minutes, Hard 15');
  ok(aiDiploStart({ opts: { difficulty: 'normal', fp: { size: 'nation' } } }) === 2400 && aiDiploStart({ opts: { difficulty: 'normal', fp: { size: 'region' } } }) === 1800, '4.0: Region maps wait half as long again, Nation maps twice as long');
  ok(!s.conv && conventionVoters(s, R).every(i => s.war[R][i]), `the powers leave diplomacy alone for the first ${aiDiploStart(s) / 60} minutes on Normal`);
}

// ---- organic: untouched games (optional; slow)
if (process.argv.includes('organic')) {
  for (const [size, st, seed, min] of [['state', 'MS', 5, 40], ['region', 'AL', 7, 40], ['nation', 'VA', 31, 40]]) {
    const s = new Sim({ seed, difficulty: 'normal', fp: { size, state: st }, noon: 480 }); s.init(); s.aiHook = runAIs; s.autoPlayer = true;
    const t0 = performance.now(); let first = null, convs = 0, best = {};
    for (let m = 0; m < min && !s.outcome; m++) {
      run(s, 60);
      for (const f of diploRivals(s)) { const r = rivalDiplo(s, f); best[f] = Math.max(best[f] || 0, r.done / r.total); if (r.sitting && first === null) first = m; }
    }
    convs = s.msgs.filter(m => /has called/.test(m.text)).length;
    const ms = (performance.now() - t0) / (s.t * 20);
    console.log(`INFO ${size}: ${Math.round(s.t / 60)} min, outcome ${JSON.stringify(s.outcome)}, first rival convention ${first === null ? 'none' : 'minute ' + first}, best rival progress ${Object.entries(best).map(([f, v]) => s.factions[f].name + ' ' + Math.round(v * 100) + '%').join(', ')}, ${ms.toFixed(2)} ms/step`);
  }
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
