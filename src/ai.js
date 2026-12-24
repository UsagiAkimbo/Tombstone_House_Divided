// Computer opponents. Runs once a second per faction.
import { F, ROLES, BUILDINGS, TECHS, ERAS } from './data.js';
import { fitScore, NOTABLES } from './notables.js';
import { dist2 } from './util.js';
import { FP_TECHS, techErr, topLevel, tierOf, refitErr, refitCost, cmdRefit, cmdTech, cmdScientist, sciSpot } from './techtree.js';
import { monumentOk } from './monuments.js';
import { trainPath, trainOf, cmdBuildTrain, TRAIN_COST } from './trains.js';
import { RAIL_MAX, railDirs, convCost } from './fpvictory.js';
import { BERM_STEP } from './sim.js';
import { W, H } from './map.js';
import { NEUTRAL } from './sim.js';
import { diploEligible, conventionVoters, diploReqs, cfsaHolder, southernCapitols, pactPowers, cmdConvention, convOk, cmdPact, voteCount, PACT_REL, PACT_COST, VOTE_REL, CONV_COST } from './fpvictory.js';

const BUILD_ORDER = {
  // 3.0 Free Play powers
  barons: [['barracks', 40], ['house', 0], ['mine', 40], ['lumber', 70], ['bank', 160], ['mill', 160], ['market', 260], ['stables', 300], ['academy', 340], ['observatory', 380], ['galvlab', 760], ['observatory', 980], ['tower', 300], ['foundry', 420], ['hq', 520], ['depot', 580], ['gazette', 600], ['lyceum', 480], ['opera', 560], ['bank', 700], ['barracks', 760], ['stockade', 800], ['signal', 860], ['fort', 1000], ['foundry', 1100]],
  alliance: [['stables', 40], ['house', 0], ['lumber', 40], ['mill', 80], ['mine', 120], ['barracks', 200], ['chapel', 240], ['gazette', 300], ['lyceum', 480], ['opera', 560], ['academy', 340], ['observatory', 380], ['galvlab', 760], ['observatory', 980], ['stables', 400], ['hospital', 450], ['signal', 500], ['depot', 520], ['foundry', 620], ['tower', 520], ['stockade', 760], ['fort', 900], ['stables', 1100]],
  default: [['barracks', 50], ['house', 0], ['lumber', 40], ['mine', 90], ['mill', 120], ['chapel', 200], ['academy', 260], ['observatory', 380], ['galvlab', 760], ['monument', 840], ['observatory', 980], ['stables', 330], ['foundry', 420], ['gazette', 380], ['lyceum', 480], ['opera', 560], ['tower', 360], ['depot', 450], ['hq', 520], ['hospital', 600], ['signal', 660], ['market', 700], ['emplacement', 760], ['fort', 800], ['barracks', 900], ['bank', 950], ['academy', 1000], ['tower', 1100], ['stockade', 1150], ['stables', 1200], ['foundry', 1300]],
  comanche: [['stables', 40], ['house', 0], ['lumber', 40], ['mill', 80], ['mine', 120], ['barracks', 220], ['chapel', 260], ['academy', 320], ['stables', 400], ['hospital', 450], ['depot', 520], ['foundry', 600], ['gazette', 500], ['tower', 500], ['signal', 700], ['market', 800], ['fort', 900], ['stables', 1100]],
  outlaws: [['barracks', 40], ['house', 0], ['mine', 40], ['lumber', 70], ['stables', 150], ['mill', 160], ['chapel', 300], ['tower', 300], ['academy', 400], ['bank', 420], ['foundry', 450], ['hq', 520], ['depot', 580], ['gazette', 600], ['barracks', 700], ['stockade', 800], ['fort', 1000]],
  compact: [['barracks', 50], ['house', 0], ['lumber', 40], ['mine', 90], ['mill', 120], ['chapel', 200], ['lodge', 240], ['academy', 260], ['observatory', 380], ['galvlab', 760], ['monument', 840], ['observatory', 980], ['stables', 330], ['foundry', 420], ['gazette', 380], ['lyceum', 480], ['opera', 560], ['tower', 360], ['depot', 450], ['hq', 520], ['hospital', 600], ['signal', 660], ['market', 700], ['emplacement', 760], ['fort', 800], ['barracks', 900], ['bank', 950], ['academy', 1000], ['lodge', 1100]],
};
const ARMY_MIX = {
  barons: { line: 4, sharp: 3, cav: 2, art: 1, healer: 0.6, elite: 2, titan: 0.6 },
  alliance: { line: 2, sharp: 3, cav: 5, art: 0.5, healer: 1, elite: 1, titan: 0.4 },
  state: { line: 4, sharp: 2, cav: 2, art: 1, healer: 1, elite: 1, titan: 0.5, root: 2, elder: 0.4 },
  rival: { line: 4, sharp: 2, cav: 2, art: 1, healer: 1, elite: 1, titan: 0.5, root: 2, elder: 0.4 },
  outsider: { line: 4, sharp: 2, cav: 2, art: 1, healer: 1, elite: 1, titan: 0.5, root: 2, elder: 0.4 },
  default: { line: 5, sharp: 2, cav: 2, art: 1.2, healer: 0.8, elite: 1.2, titan: 0.5, root: 0, elder: 0 },
  compact: { line: 4, sharp: 2, cav: 2, art: 1, healer: 1, elite: 1, titan: 0.5, root: 3, elder: 0.6 },
  comanche: { line: 2, sharp: 2, cav: 6, art: 0.4, healer: 0.8, elite: 1.2, titan: 0.4 },
  outlaws: { line: 4, sharp: 3, cav: 4, art: 1, healer: 0.6, elite: 1, titan: 0.4 },
  union: { line: 6, sharp: 2, cav: 2, art: 2, healer: 1, elite: 1.5, titan: 0.6 },
};

BUILD_ORDER.state = BUILD_ORDER.rival = BUILD_ORDER.outsider = BUILD_ORDER.compact;

export function runAIs(sim, dt) {
  for (let f = 0; f < sim.factions.length; f++) runAI(sim, f, dt);
}
// one power's turn (3.0: the big maps spread the powers' turns over the second, so no single frame carries them all)
export function runAI(sim, f, dt) {
  const fc = sim.factions[f];
  if (f === NEUTRAL || !fc || !fc.alive || !fc.active) return;
  if (f === sim.player && !sim.autoPlayer) return;
  if (fc.kind === 'hollow') hollowAI(sim, fc, dt); else civAI(sim, fc, dt);
}
runAIs.one = runAI;

function spotNear(sim, f, type, x, z, rmin = 6, rmax = 26) {
  for (let t = 0; t < 30; t++) {
    const a = sim.R() * Math.PI * 2, d = rmin + sim.R() * (rmax - rmin);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (!sim.placementOk(f, type, px, pz)) return { x: px, z: pz };
  }
  return null;
}

const HS_MAX = { state: 3, region: 4, nation: 5 }; // seats an AI power aims for on each map size
function aiHomestead(sim, fc, A, dt, cap, ths, mine) {
  const f = fc.i, res = fc.res;
  A.hsT = (A.hsT || 0) + dt; if (A.hsT < 5) return; A.hsT = 0;
  const homes = mine.filter(s => ROLES[s.role].homestead);
  const queued = sim.buildings.some(b => b.f === f && b.queue && b.queue.some(q => q.role === 'homesteader'));
  const seats = sim.seatsOf(f), want = HS_MAX[sim.fp.size] || 3;
  A.hsSave = null;
  if (!homes.length && !queued && seats < want && A.t > 200 + 160 * seats) {
    const c = sim.costOf(f, 'homesteader'); let ok = true; for (const k in c) if (res[k] < c[k]) ok = false;
    if (ok && sim.popOf(f).used <= sim.popOf(f).cap - ROLES.homesteader.pop) sim.cmdTrain(cap.id, 'homesteader');
    else { A.hsWait = (A.hsWait || 0) + 5; if (A.hsWait < 120) A.hsSave = c; else if (A.hsWait > 240) A.hsWait = 0; } // save up for them for two minutes at most
  } else A.hsWait = 0;
  for (const h of homes) {
    if (h.order.type === 'settle') continue;
    // the nearest region of its own or nobody's with no seat in it, reachable over land
    const cand = [];
    for (const r of sim.regions) {
      if (r.closed || r.blight > 0.5 || (r.owner >= 0 && r.owner !== f)) continue;
      const d = dist2(r.cx, r.cz, cap.x, cap.z); if (d > 170 * 170 || d < 30 * 30) continue;
      cand.push({ r, d: d * (r.owner === f ? 0.6 : 1) * (sim.map.riverD && sim.map.riverD[sim.cellK(r.cx, r.cz)] < 22 ? 0.8 : 1) });
    }
    cand.sort((a, b) => a.d - b.d);
    let done = false;
    for (const { r } of cand.slice(0, 8)) {
      const sp = sim.findSpot(r.cx, r.cz, 6, r.id);
      if (sp && !sim.settleOk(f, sp.x, sp.z) && sim.sameLand(h.x, h.z, sp.x, sp.z)) { sim.cmdSettle([h.id], sp.x, sp.z); done = true; break; }
    }
    if (!done) { h.order = { type: 'idle' }; }
  }
}
// 3.2: hand each waiting notable to the squad it suits best among those near a seat or cultural building
function aiNotables(sim, fc, army) {
  for (const n of fc.notables) {
    if (n.sq) continue;
    let best = null, bs = -1;
    const any = sim.t - n.t > 180; // after three minutes any squad will do
    for (const s of army) { if (s.nb || (!any && !NOTABLES[n.kind].fits.includes(s.role)) || sim.appointOk(s)) continue; const sc = fitScore(n.kind, s); if (sc > bs) { bs = sc; best = s; } }
    if (best) sim.cmdAppoint(fc.i, n.id, best.id);
  }
}
// 3.6: a Southern power goes for the diplomatic win under the player's rules. From 20 minutes in (30 on Easy, 15 on
// Hard) it wins the Capitols
// it needs with influence (or grows its land toward them, or marches on one an enemy holds), makes peace with every
// voter, sends envoys (and silver when rich) until the voters it needs stand at relations 25, and calls the convention
// once the vote would pass with the player voting No. On a Nation map it then makes peace with the Union and the
// Alliance, wins their good will and signs both agreements.
export const AI_DIPLO = { start: { easy: 1800, normal: 1200, hard: 900 }, every: 4, keep: 40, aim: VOTE_REL + 5, richSilver: 650 };
// 4.0: bigger maps wait longer (in 3.9 a rival won a Nation map by diplomacy at 25 minutes): State x1, Region x1.5, Nation x2
const DIPLO_SIZE = { state: 1, region: 1.5, nation: 2 };
export const aiDiploStart = (sim) => (AI_DIPLO.start[sim.opts.difficulty] || AI_DIPLO.start.normal) * (DIPLO_SIZE[sim.opts.fp && sim.opts.fp.size] || 1); // seconds into the game
function aiDiplomacy(sim, fc, A, dt, cap) {
  const f = fc.i, size = sim.fp.size, p = sim.player;
  A.dipT = (A.dipT || 0) + dt; if (A.dipT < AI_DIPLO.every) return; A.dipT = 0;
  A.dip = false; A.dipCap = null; A.dipTown = null; A.dipSave = 0;
  if (sim.t < aiDiploStart(sim) || fc.joined >= 0 || !diploEligible(sim, f)) return;
  const h = cfsaHolder(sim); if (h >= 0 && h !== f) return; // somebody else declared the Free-States first
  if (!fc.cfsa && !(sim.conv && sim.conv.f === f)) { // no chance of a majority (you and the powers joined to you vote No): leave it for now
    const vs = conventionVoters(sim, f), could = 1 + vs.filter(i => i !== p && sim.factions[i].joined !== p).length;
    if (could * 2 <= 1 + vs.length) return;
  }
  A.dip = true;
  let spent = false; // one envoy or gift a turn
  const envoy = (t) => !spent && fc.influence >= 40 + AI_DIPLO.keep && !sim.diplo(f, t, 'envoy') && (spent = true);
  const gift = (t) => !spent && fc.res.silver >= AI_DIPLO.richSilver && !sim.diplo(f, t, 'gift') && (spent = true);
  const befriend = (t, need) => { if (sim.rel[t][f] >= need) return true; if (!envoy(t)) gift(t); return false; };
  const makePeace = (t) => { if (sim.rel[t][f] > -25 || sim.strength(t) < sim.strength(f) * 0.6) return !sim.diplo(f, t, 'peace'); befriend(t, 100); return false; };
  if (fc.cfsa) { // Nation map: the agreements
    for (const t of pactPowers(sim)) {
      if (!sim.factions[t].alive || (fc.pacts || {})[t]) continue;
      if (sim.war[f][t]) { makePeace(t); continue; }
      if (!befriend(t, PACT_REL + 2)) continue;
      if (fc.influence >= PACT_COST) cmdPact(sim, f, t);
    }
    return;
  }
  // the Capitols
  const want = size === 'state' ? sim.buildings.filter(b => b.type === 'town' && b.capitol === sim.fp.state) : southernCapitols(sim);
  const need = size === 'state' ? 1 : Math.min(3, want.length);
  const held = want.filter(b => b.f === f).length;
  if (held < need) {
    const cand = want.filter(b => b.f !== f).sort((a, b) => (a.f === NEUTRAL ? 0 : 1) - (b.f === NEUTRAL ? 0 : 1) || dist2(a.x, a.z, cap.x, cap.z) - dist2(b.x, b.z, cap.x, cap.z));
    for (const b of cand.slice(0, need - held + 1)) {
      if (b.f === NEUTRAL) {
        if (!sim.canWinTown(f, b)) { if (fc.influence >= sim.townCost(f)) sim.cmdWinTown(f, b.id); else A.dipSave = sim.townCost(f); break; }
        if (!A.dipCap) A.dipCap = { x: b.x, z: b.z };
      } else if (sim.war[f][b.f] && b.f !== NEUTRAL) { if (A.dipTown === null) A.dipTown = b.id; }
    }
  }
  // peace and votes (the player's own vote is theirs: no envoys to the player, only peace)
  const voters = conventionVoters(sim, f);
  let busy = held < need && fc.influence < sim.townCost(f) + 40;
  for (const v of voters) {
    const fv = sim.factions[v]; if (fv.joined === f) continue;
    if (sim.war[f][v]) { makePeace(v); continue; } // envoys to you too, until you would take peace (you can go back to war)
    if (v === p || fv.joined === p || busy) continue;
    befriend(v, AI_DIPLO.aim);
  }
  // the convention, when the vote would pass with the player voting No
  if (!convOk(sim, f)) { const vc = voteCount(sim, f); if (vc.yes * 2 > vc.total) cmdConvention(sim, f); }
}
function civAI(sim, fc, dt) {
  const f = fc.i; const A = fc.ai; const key = sim.ruleKey(f);
  A.t = (A.t || 0) + dt;
  const mine = sim.squads.filter(s => s.f === f);
  const workers = mine.filter(s => s.role === 'worker');
  const army = mine.filter(s => s.role !== 'worker' && !s.gar && !ROLES[s.role].homestead); // garrisons stay at their walls
  const blds = sim.buildings.filter(b => b.f === f);
  const ths = blds.filter(b => (b.type === 'townhall' || b.type === 'town') && b.built);
  const cap = ths[0] || blds[0];
  if (!cap) {
    // try to rebuild a town hall
    if (workers.length && sim.canAfford(f, sim.bcost(f, 'townhall'))) {
      const w = workers[0]; const sp = spotNear(sim, f, 'townhall', w.x, w.z, 4, 30);
      if (sp) sim.cmdBuild(f, [w.id], 'townhall', sp.x, sp.z);
    }
    return;
  }
  const res = fc.res; const pop = sim.popOf(f);
  const mf = sim.mission && sim.mission.factions[f];
  const aggr = (sim.diff.aggression || 1) * (mf ? (mf.aggr || 1) : key === 'outlaws' || key === 'barons' ? 1.2 : key === 'cherokee' || key === 'alliance' ? 0.8 : 1);

  // ----- builders for unfinished buildings -----
  // 3.8: track and berms are laid by a small gang (at most RAIL_GANG workers), not by everyone
  const lineB = (id) => { const o = sim.bById.get(id); return o && BUILDINGS[o.type].line; };
  let gang = workers.filter(w => w.order.type === 'build' && lineB(w.order.b));
  const gangMax = workers.length >= 14 ? RAIL_GANG : workers.length >= 9 ? 2 : 1;
  for (const w of gang.slice(gangMax)) { w.order = { type: 'idle' }; w.path = null; }
  gang = gang.slice(0, gangMax);
  // a stretch nobody can reach (across a river, past an enemy) is set aside for five minutes after a minute without progress
  for (const w of gang) { const b = sim.bById.get(w.order.b); if (!b) continue; if (b.aiT0 === undefined || sim.t - b.aiT0 > 400) { b.aiT0 = sim.t; b.aiP0 = b.prog; }
    else if (sim.t - b.aiT0 > 60 && b.prog - b.aiP0 < 0.05) { b.aiSkip = sim.t; b.aiT0 = undefined; for (const o of gang) if (o.order.b === b.id) { o.order = { type: 'idle' }; o.path = null; } } }
  gang = gang.filter(w => w.order.type === 'build');
  let lineTodo = null, ld = Infinity;
  for (const b of blds) if (!b.built && BUILDINGS[b.type].line && !(b.aiSkip && sim.t - b.aiSkip < 300)) { const d = (b.x - cap.x) ** 2 + (b.z - cap.z) ** 2; if (d < ld) { ld = d; lineTodo = b; } }
  if (lineTodo && gang.length < gangMax) { const w = closest(workers.filter(w => w.order.type !== 'build'), lineTodo.x, lineTodo.z); if (w) sim.cmdRepair([w.id], lineTodo.id); }
  for (const b of blds) {
    if (b.built || BUILDINGS[b.type].line) continue;
    const builders = workers.filter(w => w.order.type === 'build' && w.order.b === b.id).length;
    if (builders < (b.type === 'townhall' || b.type === 'lodestar' ? 4 : 2)) {
      const w = closest(workers.filter(w => w.order.type !== 'build'), b.x, b.z);
      if (w) { const prev = w.order.type === 'gather' ? w.order : null; sim.cmdRepair([w.id], b.id); if (prev) w.order.prev = prev; }
    }
  }

  // ----- workers -----
  const wantW = [0, 16, 24, 30, 34][fc.era] + (f === sim.player ? 4 : 0);
  if (workers.length < wantW && res.food >= 50) {
    for (const th of ths) if (th.queue.length < 2 && workers.length + th.queue.length < wantW) sim.cmdTrain(th.id, 'worker');
  }
  // houses
  const housing = blds.some(b => b.type === 'house' && !b.built);
  if (pop.cap - pop.used < 6 && pop.cap < 200 && !housing && res.wood >= 60) buildNear(sim, fc, workers, 'house', cap.x, cap.z, 8, 24);

  // gather assignment
  const want = { food: 0.42, wood: 0.3, silver: 0.22, glass: sim.noonDone ? 0.12 : 0 };
  const count = { food: 0, wood: 0, silver: 0, glass: 0 };
  for (const w of workers) if (w.order.type === 'gather') { const k = w.order.kind; const r = k === 'tree' ? 'wood' : (k === 'farm' || k === 'herd') ? 'food' : k; if (count[r] !== undefined) count[r]++; }
  // bias by stock
  const stockW = (r) => 1 / (1 + (res[r] || 0) / 400);
  const idle = workers.filter(w => w.order.type === 'idle');
  for (const w of idle) {
    let bestR = 'food', bs = -1e9;
    for (const r of ['food', 'wood', 'silver', 'glass']) {
      if (!want[r]) continue;
      const sc = want[r] * workers.length - count[r] + stockW(r) * 2;
      if (sc > bs) { bs = sc; bestR = r; }
    }
    if (assignGather(sim, fc, w, bestR, cap, blds, workers)) count[bestR]++;
    else if (assignGather(sim, fc, w, 'food', cap, blds, workers)) count.food++;
  }

  // ----- build order -----
  const order = BUILD_ORDER[key] || BUILD_ORDER.default;
  const have = {};
  for (const b of blds) have[b.type] = (have[b.type] || 0) + 1;
  const need = {};
  let started = blds.filter(b => !b.built && !BUILDINGS[b.type].line).length; // 3.8: laid-out track and berms do not hold up the build order
  for (const [type, t] of order) {
    need[type] = (need[type] || 0) + 1;
    if (A.t < t || started >= 2) continue;
    if ((have[type] || 0) >= need[type]) continue;
    if (type === 'house') continue;
    const def = BUILDINGS[type];
    if ((def.era || 1) > fc.era || (def.accord && !fc.accord) || (def.fpOnly && !sim.fp) || (def.tlvl && topLevel(fc) < def.tlvl)) continue;
    if (type === 'monument' && (monumentOk(sim, f) || (have.monument || 0) > 0)) continue; // 3.9: someone else of its state raised it
    if (['lumber', 'mine', 'mill'].includes(type)) { if (dropBuild(sim, fc, workers, type, cap)) started++; continue; }
    if (!sim.canAfford(f, sim.bcost(f, type))) { if (type === 'monument') continue; break; } // 3.9: the monument goes up when the coffers allow, it does not hold up the rest
    if (buildNear(sim, fc, workers, type, cap.x, cap.z, 10, 34)) started++;
    break;
  }
  // more drops as workers spread
  if (A.t % 30 < dt * 1.01) for (const t of ['lumber', 'mine', 'mill']) dropBuild(sim, fc, workers, t, cap);

  // ----- expansion -----
  A.expandT = (A.expandT || 0) + dt * aggr;
  if (A.expandT > (f === sim.player ? 70 : 90) && res.wood >= 120) {
    A.expandT = 0;
    let best = null, bd = 1e12;
    for (const r of sim.regions) {
      if (!r.n || !sim.canClaimRegion(f, r.id) || r.owner >= 0 && r.owner !== F.hollow) continue;
      if (sim.buildings.some(b => b.region === r.id && (b.type === 'rift' || b.type === 'town'))) continue;
      let d = dist2(r.cx, r.cz, cap.x, cap.z);
      if (A.dipCap) d = Math.min(d, dist2(r.cx, r.cz, A.dipCap.x, A.dipCap.z) * 0.5); // 3.6: grow toward the Capitol it wants
      if (d < bd) { bd = d; best = r; }
    }
    if (best) {
      const sp = sim.findSpot(best.cx, best.cz, 2.5, best.id);
      if (sp && !sim.placementOk(f, 'outpost', sp.x, sp.z)) { const w = closest(workers, sp.x, sp.z); if (w) sim.cmdBuild(f, [w.id], 'outpost', sp.x, sp.z); }
      else if (fc.influence >= sim.cultCost(f)) sim.cmdCultClaim(f, best.id);
    }
  }
  // 3.1 Free Play: homesteaders found new plantation houses (the campaign keeps the second town hall below)
  if (sim.fp) aiHomestead(sim, fc, A, dt, cap, ths, mine);
  if (sim.fp && fc.notables && A.t % 5 < dt * 1.01) aiNotables(sim, fc, army);
  if (sim.fp && f !== sim.player) aiDiplomacy(sim, fc, A, dt, cap); // 3.6: statehood, the Free-States and the agreements
  // second town hall
  A.thT = (A.thT || 0) + dt;
  if (!sim.fp && A.thT > 240 && res.wood > 450 && res.silver > 200 && ths.length < 4) {
    A.thT = 0;
    const owned = sim.regions.filter(r => r.owner === f && !sim.buildings.some(b => b.region === r.id && b.f === f && (b.type === 'townhall' || b.type === 'town')));
    owned.sort((a, b) => dist2(a.cx, a.cz, cap.x, cap.z) - dist2(b.cx, b.cz, cap.x, cap.z));
    for (const r of owned) { const sp = sim.findSpot(r.cx, r.cz, 5, r.id); if (sp && !sim.placementOk(f, 'townhall', sp.x, sp.z)) { const w = closest(workers, sp.x, sp.z); if (w) { sim.cmdBuild(f, [w.id], 'townhall', sp.x, sp.z); break; } } }
  }
  // influence: decree, towns
  if (sim.canDecree(f) && (fc.offerAccord || (sim.fp && sim.t >= 150)) && !fc.accord && fc.influence >= 60) sim.cmdDecree(f);
  if (fc.influence >= sim.townCost(f) + (A.dipSave || 0)) {
    for (const b of sim.buildings) if (b.type === 'town' && b.f === NEUTRAL && !sim.canWinTown(f, b)) { sim.cmdWinTown(f, b.id); break; }
  }

  // ----- research -----
  if (sim.fp) { aiResearch(sim, fc, A, key, army, dt); if (f !== sim.player || sim.autoPlayer) aiRail(sim, fc, A, dt, cap, workers, army); }
  else if (sim.noonDone && fc.era < 4 && fc.era >= 2) {
    const E = ERAS[fc.era];
    const ready = A.t > sim.opts.noon + 150 * (fc.era - 1);
    if (ready && sim.canAfford(f, E.cost) && !blds.some(b => b.research && b.research.id === 'era')) sim.cmdResearch(cap.id, 'era');
  }
  if (!sim.fp) for (const ac of blds.filter(b => b.type === 'academy' && b.built && !b.research)) {
    for (const T of TECHS) {
      if (fc.techs[T.id] || T.era > fc.era) continue;
      if (blds.some(b => b.research && b.research.id === T.id)) continue;
      if (T.id === 'lodestar' && f !== sim.player && A.t < sim.opts.noon + 1500) continue;
      if (sim.canAfford(f, T.cost) && res.food > 200) { sim.cmdResearch(ac.id, T.id); break; }
    }
  }
  if (fc.techs.lodestar && !have.lodestar && sim.canAfford(f, BUILDINGS.lodestar.cost)) buildNear(sim, fc, workers, 'lodestar', cap.x, cap.z, 12, 40);

  // ----- military production -----
  const mix = ARMY_MIX[key] || ARMY_MIX.default;
  const reserveOk = workers.length >= Math.min(wantW, 10);
  if (reserveOk && pop.used < pop.cap - 2) {
    for (const b of blds) {
      if (!b.built || b.queue.length >= 2) continue;
      const trains = BUILDINGS[b.type].trains; if (!trains || b.type === 'townhall') continue;
      const opts = trains.filter(r => mix[r] && ROLES[r].era <= fc.era && (!ROLES[r].accord || fc.accord));
      if (!opts.length) continue;
      let tot = 0; for (const r of opts) tot += mix[r];
      let pick = sim.R() * tot, role = opts[0];
      for (const r of opts) { pick -= mix[r]; if (pick <= 0) { role = r; break; } }
      const c = sim.costOf(f, role);
      let ok = true; for (const k in c) if (res[k] < c[k] + (k === 'food' ? 50 : 0) + (A.hsSave && A.hsSave[k] || 0)) ok = false;
      if (ok) sim.cmdTrain(b.id, role);
    }
  }

  // ----- garrisons (2.7): when a watchtower or fort is threatened, the nearest idle infantry go inside -----
  if (A.t % 2 < dt * 1.01) aiGarrison(sim, f, army, blds);
  // ----- army control -----
  const fighters = army.filter(s => !ROLES[s.role].heal || ROLES[s.role].dmg > 0);
  const healers = army.filter(s => s.role === 'healer');
  const rally = { x: cap.x + 12, z: cap.z + 12 };
  // defence
  if (fc.lastAttacked > sim.t - 6 && fc.lastAttackPos) {
    const p = fc.lastAttackPos; const rid = sim.regionAt(p.x, p.z);
    if (rid !== 255 && sim.regions[rid].owner === f) {
      const def = fighters.filter(s => dist2(s.x, s.z, p.x, p.z) < 90 * 90 && s.order.type !== 'attack');
      if (def.length) sim.cmdMove(def.map(s => s.id), p.x, p.z, true);
      A.defending = sim.t;
    }
  }
  A.waveT = (A.waveT || 0) + dt * aggr;
  const idleArmy = fighters.filter(s => s.order.type === 'idle' || s.order.type === 'hold');
  const threshold = Math.round((sim.noonDone ? 6 + A.t / 100 : 9 + A.t / 60) / aggr);
  const enemies = [];
  for (let o = 0; o < sim.factions.length; o++) if (o !== NEUTRAL && sim.war[f][o] && sim.factions[o].alive && sim.factions[o].active) enemies.push(o);
  if (enemies.length && fighters.length >= threshold && A.waveT > 60 && (!A.defending || sim.t - A.defending > 20)) {
    A.waveT = 0;
    // pick target: hollow rift close by first, then the nearest enemy building
    let tgt = null, bd = 1e12;
    for (const b of sim.buildings) {
      if (!enemies.includes(b.f) || BUILDINGS[b.type].noTarget) continue;
      let d = dist2(b.x, b.z, cap.x, cap.z);
      if (b.type === 'rift') d *= 0.5;
      if (A.dipTown === b.id) d *= 0.3; // 3.6: a Capitol it needs and an enemy holds
      if (b.f === sim.player && f !== sim.player) d *= 0.85 / aggr;
      if (!sim.noonDone && b.type === 'townhall' && b.f !== sim.player) d *= 4;
      if (d < bd) { bd = d; tgt = b; }
    }
    if (tgt) { sim.cmdMove(fighters.map(s => s.id), tgt.x, tgt.z, true); A.attacking = { id: tgt.id, n: fighters.length, t: sim.t }; }
  } else if (A.attacking) {
    const t = sim.bById.get(A.attacking.id);
    if (!t || fighters.length < A.attacking.n * 0.35) {
      if (t) sim.cmdMove(fighters.map(s => s.id), rally.x, rally.z, false);
      A.attacking = null;
    } else if (idleArmy.length) sim.cmdMove(idleArmy.map(s => s.id), t.x, t.z, true);
  } else {
    const far = idleArmy.filter(s => dist2(s.x, s.z, rally.x, rally.z) > 30 * 30);
    if (far.length) sim.cmdMove(far.map(s => s.id), rally.x, rally.z, false);
  }
  // healers trail the army
  if (fighters.length && healers.length && A.t % 5 < dt * 1.01) {
    let cx = 0, cz = 0; for (const s of fighters) { cx += s.x; cz += s.z; } cx /= fighters.length; cz /= fighters.length;
    sim.cmdMove(healers.filter(h => dist2(h.x, h.z, cx, cz) > 15 * 15).map(h => h.id), cx, cz, false);
  }
  // abilities
  for (const s of army) {
    if (!ROLES[s.role].ability || s.acd > 0) continue;
    const e = sim.findEnemy(s, 22);
    if (e && e.m && e.m.length >= 2) sim.cmdAbility([s.id], e.x, e.z);
  }

  if (f === sim.player && sim.autoPlayer && A.t % 10 < dt * 1.01) autoDiplo(sim, fc);
  // ----- diplomacy -----
  if (f !== sim.player && fc.joined < 0) {
    const p = sim.player; const pf = sim.factions[p];
    if (pf.alive) {
      const border = sim.regions.some(r => r.owner === f && r.nb.some(n => sim.regions[n].owner === p));
      let rel = sim.rel[f][p];
      if (border) rel -= 0.02;
      if (sim.noonDone && sim.factions[F.hollow].alive) rel += 0.03;
      sim.rel[f][p] = sim.rel[p][f] = Math.max(-100, Math.min(100, rel));
      const pact = pf.pacts && pf.pacts[f]; // 3.3: a power that signed non-aggression with the Free-States keeps it
      if (!pact && !A.dip && !sim.war[f][p] && !(sim.hasUnion() && f === F.union) && rel < -45 && sim.strength(f) > sim.strength(p) * 1.2) sim.diplo(f, p, 'war');
      if (sim.war[f][p] && !(sim.hasUnion() && f === F.union) && key !== 'outlaws' && rel > -15 && A.t % 60 < dt * 1.01) { sim.war[f][p] = sim.war[p][f] = false; sim.say(`${fc.name} offers peace, and the guns fall quiet.`, true); }
    }
  }
}

export function aiGarrison(sim, f, army, blds) {
  for (const b of blds) {
    if (!b.built || !BUILDINGS[b.type].garrison) continue;
    // 4.0: the cheap test (is anyone threatening it?) first; the post and room checks only for buildings under threat
    let threat = b.lastHit > sim.t - 10;
    if (!threat && sim.sgrid) sim.query(b.x, b.z, 32, (t) => { if (!threat && sim.isEnemy(f, t.f) && t.m.length) threat = true; });
    if (!threat) continue;
    const gd = sim.garDef(b); if (!gd || gd.posts.every(p => p.kind === 'shelter')) continue; // nobody fights from a hospital
    const pend = sim.pendingRoles(b);
    if (sim.garRoomFor(b, 'line', pend) < 3 && sim.garRoomFor(b, 'art', pend) < 1) continue;
    const cand = army.filter(s => dist2(s.x, s.z, b.x, b.z) < 40 * 40 && sim.canGarrison(s, b) && s.m.length <= sim.garRoomFor(b, s.role, pend) && s.order.type !== 'attack' && s.order.type !== 'garrison' && !s.gar && dist2(s.x, s.z, b.x, b.z) < 40 * 40);
    const s = closest(cand, b.x, b.z);
    if (s) sim.cmdGarrison([s.id], b.id);
  }
}
function closest(list, x, z) {
  let best = null, bd = 1e12;
  for (const s of list) { const d = dist2(s.x, s.z, x, z); if (d < bd) { bd = d; best = s; } }
  return best;
}
function freeWorker(workers, x, z) {
  const pool = workers.filter(w => w.order.type === 'idle' || (w.order.type === 'gather' && w.order.kind !== 'farm'));
  return closest(pool.length ? pool : workers, x, z);
}
function buildNear(sim, fc, workers, type, x, z, rmin, rmax) {
  const f = fc.i; const def = BUILDINGS[type];
  if (!sim.canAfford(f, sim.bcost(f, type))) return false;
  const sp = spotNear(sim, f, type, x, z, rmin, rmax); if (!sp) return false;
  const w = freeWorker(workers, sp.x, sp.z); if (!w) return false;
  const prev = w.order.type === 'gather' ? w.order : null;
  let rot; // 2.8: a battery faces the nearest enemy building
  if (def.aim) { let bd = 1e12; for (const o of sim.buildings) if (sim.isEnemy(f, o.f) && o.f !== NEUTRAL) { const d = dist2(o.x, o.z, sp.x, sp.z); if (d < bd) { bd = d; rot = Math.atan2(o.x - sp.x, o.z - sp.z); } } }
  const r = sim.cmdBuild(f, [w.id], type, sp.x, sp.z, rot);
  if (r && r.id && prev) w.order.prev = prev;
  return !!(r && r.id);
}
function dropBuild(sim, fc, workers, type, cap) {
  const f = fc.i;
  if (sim.buildings.some(b => b.f === f && b.type === type && !b.built)) return false;
  const res = type === 'lumber' ? 'tree' : type === 'mine' ? (sim.noonDone && sim.R() < 0.4 ? 'glass' : 'silver') : 'herd';
  const drops = sim.buildings.filter(sim.dropFor(f, type === 'lumber' ? 'wood' : type === 'mine' ? 'silver' : 'food'));
  // a resource in our territory far from any drop
  let best = null, bd = 1e12;
  for (const n of sim.nodes) {
    if (n.type !== res || n.amt <= 0) continue;
    const rid = sim.regionAt(n.x, n.z); if (rid === 255 || sim.regions[rid].owner !== f) continue;
    let dd = 1e12; for (const d of drops) dd = Math.min(dd, dist2(d.x, d.z, n.x, n.z));
    if (dd < 26 * 26) continue;
    const dc = dist2(n.x, n.z, cap.x, cap.z);
    if (dc < bd) { bd = dc; best = n; }
  }
  if (!best) return false;
  return buildNear(sim, fc, workers, type, best.x, best.z, 4, 12);
}
function assignGather(sim, fc, w, r, cap, blds, workers) {
  const f = fc.i;
  const inLand = (n) => { const rid = sim.regionAt(n.x, n.z); return rid !== 255 && (sim.regions[rid].owner === f || sim.regions[rid].owner < 0); };
  if (r === 'food') {
    const farm = blds.find(b => b.type === 'farm' && b.built && (!b.farmer || !sim.sqById.has(b.farmer)));
    if (farm) { sim.cmdGather([w.id], farm.id); return true; }
    const herd = sim.nearestNode('herd', w.x, w.z, 60, inLand);
    if (herd) { sim.cmdGather([w.id], herd.id); return true; }
    if (fc.res.wood >= 60 && !blds.some(b => b.type === 'farm' && !b.built)) {
      const anchor = blds.find(b => b.type === 'mill' && b.built) || cap;
      return buildNear(sim, fc, [w], 'farm', anchor.x, anchor.z, 7, 22);
    }
    return false;
  }
  const type = r === 'wood' ? 'tree' : r;
  const drops = sim.buildings.filter(sim.dropFor(f, r));
  let best = null, bd = 1e12;
  for (const n of sim.nodes) {
    if (n.type !== type || n.amt <= 0 || !inLand(n)) continue;
    let dd = 1e12; for (const d of drops) dd = Math.min(dd, dist2(d.x, d.z, n.x, n.z));
    const score = dd + dist2(n.x, n.z, w.x, w.z) * 0.3;
    if (score < bd) { bd = score; best = n; }
  }
  if (best && bd < 130 * 130) { sim.cmdGather([w.id], best.id); return true; }
  return false;
}

// ---------------- Hollow ----------------
function hollowAI(sim, fc, dt) {
  const f = fc.i; const A = fc.ai;
  A.t = (A.t || 0) + dt;
  const rifts = sim.buildings.filter(b => b.f === f && b.type === 'rift');
  if (!rifts.length) return;
  const mine = sim.squads.filter(s => s.f === f);
  const M = sim.mission, grace = M ? M.raidGrace || 0 : 0, since = Math.max(0, sim.t - grace);
  // mission: a few horrors per Rift at first, growing as time goes on (raiders, not an army)
  const cap = M ? Math.min(10 + Math.floor((sim.t - sim.opts.noon) / 70) * sim.diff.hollow, rifts.length + 2 + Math.floor(since / 75 * sim.diff.hollow))
    : 10 + Math.floor((sim.t - sim.opts.noon) / 70) * sim.diff.hollow;
  // spawn
  if (mine.length < cap) {
    const late = fc.era >= 3;
    const table = late ? [['ghoul', 4], ['hound', 2.5], ['wailer', 2.5], ['colossus', 0.7], ['haint', 1.5]] : [['ghoul', 5], ['hound', 2], ['wailer', 2]];
    let tot = 0; for (const [, w] of table) tot += w;
    let p = sim.R() * tot, role = 'ghoul';
    for (const [r, w] of table) { p -= w; if (p <= 0) { role = r; break; } }
    const c = ROLES[role].cost.dread;
    if (fc.res.dread >= c) {
      fc.res.dread -= c;
      const rift = rifts[(sim.R() * rifts.length) | 0];
      const a = sim.R() * 6.28;
      const s = sim.spawnSquad(f, role, rift.x + Math.cos(a) * (rift.r + 3), rift.z + Math.sin(a) * (rift.r + 3));
      s.home = rift.id;
      sim.ev.push({ k: 'rise', x: s.x, z: s.z });
    }
  }
  // waves
  A.waveT = (A.waveT || 0) + dt;
  const idle = mine.filter(s => s.order.type === 'idle');
  const waveSize = 3 + Math.floor((sim.t - sim.opts.noon) / 200);
  // in a mission the dead gather at their Rifts for a while before the first raid (AoE's barbarians come late too)
  if (sim.t < grace) { if (!A.warned && sim.t > grace - 40) { A.warned = true; sim.say('The dead are massing at the Rifts. They will march on the plantations soon.', true); } return; }
  if ((idle.length >= waveSize && A.waveT > 45) || A.waveT > 120) {
    A.waveT = 0;
    // keep a guard at each rift
    const guards = new Set(); for (const r of rifts) { const g = closest(idle.filter(s => !guards.has(s)), r.x, r.z); if (g) guards.add(g); }
    let group = idle.filter(s => !guards.has(s));
    if (M) group = group.slice(0, 2 + Math.floor(since / 150)); // raids grow from a couple of packs
    if (!group.length) return;
    let cx = 0, cz = 0; for (const s of group) { cx += s.x; cz += s.z; } cx /= group.length; cz /= group.length;
    let tgt = null, bd = 1e12;
    for (const b of sim.buildings) {
      if (b.f === f || b.f === NEUTRAL || BUILDINGS[b.type].noTarget) continue;
      let d = dist2(b.x, b.z, cx, cz);
      if (b.f === sim.player && !M) d *= 0.8; // in a mission the dead raid whichever plantation is nearest
      if (d < bd) { bd = d; tgt = b; }
    }
    if (tgt) sim.cmdMove(group.map(s => s.id), tgt.x, tgt.z, true);
  }
}

function autoDiplo(sim, fc) {
  const f = fc.i;
  for (let o = 0; o < 5; o++) {
    if (o === f) continue; const t = sim.factions[o];
    if (!t.alive || t.joined >= 0) continue;
    if (sim.hasUnion() && o === F.union) { if (fc.influence > 300) sim.diplo(f, o, 'pressure'); continue; }
    if (sim.war[f][o] && fc.influence > 200) sim.diplo(f, o, 'peace');
    if (!sim.war[f][o] && sim.rel[o][f] < 60 && fc.influence > 140) sim.diplo(f, o, 'envoy');
    if (!sim.war[f][o] && sim.rel[o][f] >= 60) sim.diplo(f, o, 'join');
  }
}

// 3.7 Free Play: the computer powers pick technologies from the tree by a priority list (their army's lines first, the
// railroad when they go for the scientific victory), and refit older squads that stand near a building that trains them.
const TECH_PRI = {
  default: ['breech', 'minie', 'croprot', 'remounts', 'sawmill', 'telegraph', 'rails', 'rifled', 'hospitals', 'whitworth', 'shovels', 'wards', 'glassrounds', 'steelrail', 'galvanic', 'glasslance', 'lenses', 'salves', 'adepts', 'lodestar', 'storm', 'aether', 'lamp'],
  alliance: ['remounts', 'croprot', 'minie', 'breech', 'telegraph', 'sawmill', 'whitworth', 'hospitals', 'rails', 'wards', 'rifled', 'shovels', 'glasslance', 'glassrounds', 'lenses', 'galvanic', 'salves', 'steelrail', 'storm', 'adepts', 'aether', 'lodestar', 'lamp'],
  barons: ['sawmill', 'breech', 'minie', 'croprot', 'telegraph', 'remounts', 'rails', 'shovels', 'rifled', 'whitworth', 'hospitals', 'wards', 'steelrail', 'glassrounds', 'galvanic', 'glasslance', 'lenses', 'salves', 'lodestar', 'adepts', 'storm', 'aether', 'lamp'],
};
function aiResearch(sim, fc, A, key, army, dt) {
  const f = fc.i;
  if (!fc.rcur && !(fc.rq && fc.rq.length)) {
    const pri = TECH_PRI[key] || TECH_PRI.default;
    if (!A.techJit) { A.techJit = Math.floor(sim.R() * 3); }
    const avail = pri.filter(id => !techErr(sim, f, id));
    const pick = avail[Math.min(avail.length - 1, A.techJit % 2)] || FP_TECHS.find(t => !techErr(sim, f, t.id))?.id;
    if (pick) cmdTech(sim, f, pick);
  }
  A.refitT = (A.refitT || 0) + dt; if (A.refitT < 15) return; A.refitT = 0;
  for (const s of army) {
    if (s.order.type === 'attack' || !refitCost(sim, s) || refitErr(sim, s)) continue;
    const c = refitCost(sim, s); let ok = true; for (const k in c) if (fc.res[k] < c[k] + 120) ok = false;
    if (ok) cmdRefit(sim, f, [s.id]);
  }
}

// 3.8: the railroad race. A power that goes for it (its research is strong, or the seed says so, or the game is long)
// researches the railroad line of the tree, lays a line edge to edge near its seat in long stretches, builds
// Locomotive Works (which re-lay the track as heavy rail by themselves) and sends the through train. Powers at war
// with a power whose train is running send troops to break its track ahead of it. Scientists are settled at a free
// research building, or spent on a breakthrough.
const RAIL_TECHS = ['rails', 'steelrail', 'lodestar'];
const RAIL_GANG = 3;
function routeScore(sim, f, dir, c) {
  let bad = 0; const L = dir === 'ns' ? H : W;
  for (let u = 4; u < L - 4; u += BERM_STEP * 2) { const x = dir === 'ns' ? c : u, z = dir === 'ns' ? u : c; const e = sim.railOk(f, x, z, true); if (e) bad++; }
  return bad;
}
function planRoute(sim, f, cap) {
  let best = null;
  for (const dir of railDirs(sim.fp.size)) {
    const c0 = dir === 'ns' ? cap.x : cap.z, lim = dir === 'ns' ? W : H;
    for (let d = -70; d <= 70; d += 7) {
      const c = c0 + d; if (c < 12 || c > lim - 12) continue;
      const sc = routeScore(sim, f, dir, c) + Math.abs(d) * 0.04;
      if (!best || sc < best.sc) best = { dir, c, sc };
    }
  }
  return best;
}
export function aiRail(sim, fc, A, dt, cap, workers, army) {
  const f = fc.i;
  // scientists: settle where they suit, else a breakthrough
  if (fc.sci && fc.sci.length) { const g = fc.sci[0]; const b = sciSpot(sim, f, g); if (b) cmdScientist(sim, f, g.id, 'settle', b.id); else if (fc.rcur) cmdScientist(sim, f, g.id, 'eureka'); }
  // defend against a rival's train: break its track ahead of it
  A.trDefT = (A.trDefT || 0) + dt;
  if (A.trDefT >= 6) {
    A.trDefT = 0;
    for (const t of sim.trains || []) {
      if (t.gone || t.f === f || !sim.war[f][t.f]) continue;
      const i = Math.floor(t.state === 'run' ? Math.min(t.ids.length - 1, t.i0 + (sim.t - t.t0) * 1.5) : t.i);
      let tgt = null, bd = 1e12;
      for (let k = i + 6; k < t.ids.length; k += 4) { const s = sim.bById.get(t.ids[k]); if (!s) continue; const d = (s.x - cap.x) ** 2 + (s.z - cap.z) ** 2; if (d < bd) { bd = d; tgt = s; } }
      const onIt = army.filter(s => s.order.type === 'attack' && t.ids.includes(s.order.id)).length;
      if (tgt && onIt < 4) { const ids = army.filter(s => !(s.order.type === 'attack' && t.ids.includes(s.order.id)) && !ROLES[s.role].homestead).slice(0, 4 - onIt).map(s => s.id); if (ids.length) sim.cmdAttack(ids, tgt.id); }
      break;
    }
  }
  if (A.goRail === undefined) A.goRail = sim.R() < 0.5 ? 1 : 0;
  const want = A.goRail || (fc.rpRate || 0) >= 4 || A.t > 1800;
  if (!want || !fc.techs.rails) return;
  // research the railroad line next
  if (!fc.rcur || !RAIL_TECHS.includes(fc.rcur.id)) { const id = RAIL_TECHS.find(t => !fc.techs[t] && !techErr(sim, f, t)); if (id && !(fc.rq || []).includes(id)) (fc.rq || (fc.rq = [])).unshift(id); }
  // Locomotive Works
  if (fc.techs.steelrail && !sim.buildings.some(b => b.f === f && b.type === 'loco') && sim.canAfford(f, sim.bcost(f, 'loco'))) {
    for (let t = 0; t < 30; t++) { const a = sim.R() * 6.283, d = 12 + sim.R() * 26, x = cap.x + Math.cos(a) * d, z = cap.z + Math.sin(a) * d; if (!sim.placementOk(f, 'loco', x, z)) { const ws = workers.slice(0, 3).map(w => w.id); sim.cmdBuild(f, ws, 'loco', x, z); break; } }
  }
  // the through train
  const works = sim.buildings.find(b => b.f === f && b.type === 'loco' && b.built);
  if (works && fc.techs.lodestar && !trainOf(sim, f) && !works.trainBuild && sim.canAfford(f, TRAIN_COST) && trainPath(sim, f)) cmdBuildTrain(sim, f, works.id);
  // lay track: one chunk at a time along the planned route
  A.railT = (A.railT || 0) + dt; if (A.railT < 20) return; A.railT = 0;
  if (!A.route || sim.t - (A.routeT || 0) > 240) { A.route = planRoute(sim, f, cap); A.routeT = sim.t; }
  const R = A.route; if (!R) return;
  if (workers.length < 8 || sim.buildings.filter(b => b.f === f && b.type === 'rail' && !b.built).length > 10) return;
  const L = R.dir === 'ns' ? H : W, CH = Math.floor(RAIL_MAX / 2) * BERM_STEP;
  const has = (x, z) => sim.buildings.some(b => b.type === 'rail' && b.f === f && (b.x - x) ** 2 + (b.z - z) ** 2 < 2.6);
  // chunks from the seat outward, so the line grows from home
  const chunks = []; for (let u = 4; u < L - 4; u += CH) chunks.push([u, Math.min(L - 4, u + CH - BERM_STEP)]);
  const home = R.dir === 'ns' ? cap.z : cap.x; chunks.sort((a, b) => Math.abs((a[0] + a[1]) / 2 - home) - Math.abs((b[0] + b[1]) / 2 - home));
  // track may not cross the land of a power it is at war with: a railroad power seeks peace with whoever blocks its route
  A.railPeaceT = (A.railPeaceT || 0) + 20;
  if (A.railPeaceT >= 60) {
    A.railPeaceT = 0; const L2 = R.dir === 'ns' ? H : W;
    for (let u = 4; u < L2 - 4; u += BERM_STEP * 3) { const x = R.dir === 'ns' ? R.c : u, z = R.dir === 'ns' ? u : R.c;
      if (sim.railOk(f, x, z) !== 'Enemy land') continue;
      const o = sim.regions[sim.regionAt(x, z)].owner; if (o < 0 || !sim.war[f][o]) continue;
      if (o === sim.player && !sim.autoPlayer) { if (fc.influence >= 60 && sim.rel[f][o] < 30) sim.diplo(f, o, 'envoy'); } // the player answers for themselves
      else if (sim.rel[f][o] < 0 && fc.influence >= 60) sim.diplo(f, o, 'envoy'); else sim.diplo(f, o, 'peace');
      break; }
  }
  for (const [u0, u1] of chunks) {
    let missing = 0; for (let u = u0; u <= u1; u += BERM_STEP) { const x = R.dir === 'ns' ? R.c : u, z = R.dir === 'ns' ? u : R.c; if (!has(x, z) && !sim.railOk(f, x, z)) missing++; }
    if (!missing) continue;
    if (fc.res.wood < missing * 16 + 80 || fc.res.silver < missing * 7 + 60) return;
    const ws = workers.filter(w => w.order.type !== 'build').slice(0, 3).map(w => w.id);
    const [x0, z0, x1, z1] = R.dir === 'ns' ? [R.c, u0, R.c, u1] : [u0, R.c, u1, R.c];
    sim.cmdBuildLine(f, ws, 'rail', x0, z0, x1, z1);
    return;
  }
}
