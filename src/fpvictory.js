// 3.3 Free Play victories besides conquest: culture (subsume every other culture), science (a continuous railroad from
// edge to edge) and diplomacy (Statehood, then the Confederated Free-States of America, then agreements of
// non-aggression with the Union and the Apache-Cherokee Alliance). All three read and change the sim; the sim calls
// fpVictoryTick once a second and checks the results in checkVictory.
import { BUILDINGS } from './data.js';
import { STATES, CSA } from './geo.js';
import { W, H } from './map.js';
import { heavyBest } from './trains.js';

// ---------- culture ----------
// A power's culture each second: what its cultural buildings make (influence and renown, after ground bonuses), its towns
// and capitols, its notables and its land. Each power presses on every other: when its culture beats the other's (the
// Union's and the Alliance's count 2.5 times), the difference builds up sway; enough sway and the weaker culture is
// subsumed: that power joins the stronger as a free ally. The player can be subsumed too, and loses.
export const HARD = 2.5, SWAY_K = 0.06, SWAY_DECAY = 0.25, CULT_START = 300;
// 4.0: culture paced by map size. In 3.9 a Nation game could be won over in 12 minutes. Sway now starts later, builds more
// slowly and needs more on bigger maps (start in seconds, need multiplier, rate multiplier on SWAY_K).
export const CULT_PACE = { state: { start: 900, need: 1.5, k: 0.6 }, region: { start: 1500, need: 2.0, k: 0.5 }, nation: { start: 2100, need: 2.6, k: 0.45 } };
const pace = (sim) => CULT_PACE[sim.fp && sim.fp.size] || { start: CULT_START, need: 1, k: 1 };
export const cultStart = (sim) => pace(sim).start;
export const CULT_WARN = [0.5, 0.8]; // warn the player when a rival's sway on them passes half and four fifths of what it needs
export const hardOf = (sim, t) => { const r = sim.roster && sim.roster[t]; return r && (r.role === 'union' || r.role === 'alliance') ? HARD : 1; };
export function cultureRate(sim, f) {
  const fc = sim.factions[f]; if (!fc || !fc.alive) return 0;
  let r = 0;
  for (const b of sim.buildings) {
    if (b.f !== f || !b.built) continue;
    const D = BUILDINGS[b.type];
    if (D.influence) r += D.influence * (b.tb && b.tb.res === 'influence' ? b.tb.m : 1);
    if (D.renown) for (const k in D.renown) r += D.renown[k] * (b.tb && (b.tb.res === 'renown' || b.tb.res === 'influence') ? b.tb.m : 1);
    if (b.type === 'town') r += b.capitol ? 1.0 : 0.4;
  }
  r += 0.25 * (fc.notables || []).length;
  for (const g of sim.regions) if (g.owner === f) r += 0.02;
  const tr = sim.trait(f); if (tr && tr.influence) r *= tr.influence;
  return r;
}
export function swayNeed(sim, t) { return Math.round((100 + 40 * sim.seatsOf(t) + 15 * (sim.factions[t].notables || []).length) * pace(sim).need); }
function cultureTick(sim, dt) {
  const civ = sim.civSlots().filter(i => sim.factions[i].alive && !sim.roster[i].absent);
  const base = {}; for (const i of civ) base[i] = cultureRate(sim, i);
  const cr = {}; // a power's allies lend it half their culture
  for (const i of civ) { cr[i] = base[i]; for (const j of civ) if (sim.factions[j].joined === i) cr[i] += base[j] * 0.5; }
  sim.cultRate = cr;
  const P = pace(sim);
  if (sim.t < P.start) return;
  const S = sim.sway || (sim.sway = {}), K = SWAY_K * P.k;
  for (const a of civ) {
    if (sim.factions[a].joined >= 0) continue; // a subsumed or joined power presses for its patron only
    for (const t of civ) {
      if (t === a || sim.factions[t].joined >= 0) continue;
      const key = a + ':' + t, d = cr[a] - hardOf(sim, t) * cr[t];
      S[key] = Math.max(0, (S[key] || 0) + (d > 0 ? d * K : d * K * SWAY_DECAY) * dt);
      if (S[key] >= swayNeed(sim, t)) {
        S[key] = 0;
        sim.factions[t].subsumed = a;
        sim.joinFaction(t, a);
        sim.say(`${sim.factions[t].name} is won over by the culture of ${sim.factions[a].name}.`, true);
        sim.ev.push({ k: 'subsumed', f: t, by: a });
        if (t === sim.player) sim.end('lose', 'culture', a);
      }
    }
  }
  cultureWarn(sim);
}
// 4.0: the player hears it coming. A rival's sway on you is announced at half and at four fifths of what it needs (once
// each, again only after it has fallen back below a third), and sim.cultClose feeds the HUD box from half on.
function cultureWarn(sim) {
  const p = sim.player; if (!sim.factions[p] || !sim.factions[p].alive || sim.factions[p].joined >= 0) { sim.cultClose = null; return; }
  const W = sim.cultWarn || (sim.cultWarn = {}), need = swayNeed(sim, p), close = [];
  for (const a of sim.civSlots()) {
    if (a === p || !sim.factions[a].alive || sim.factions[a].joined >= 0) continue;
    const fr = swayOn(sim, a, p) / need, lv = W[a] || 0;
    if (fr >= 0.5) close.push({ f: a, fr });
    if (fr < 0.33 && lv) W[a] = 0;
    for (let i = CULT_WARN.length - 1; i >= 0; i--) if (fr >= CULT_WARN[i] && lv < i + 1) {
      W[a] = i + 1;
      sim.say(`Warning: the culture of ${sim.factions[a].name} is ${Math.round(fr * 100)}% of the way to winning you over. If it gets there, you lose. Raise your own culture (chapels, gazette presses, opera houses, lyceums, notables, towns and Capitols) above theirs and their sway fades; more seats of your own make you harder to win over.`, true);
      sim.ev.push({ k: 'cultWarn', f: a, fr });
      break;
    }
  }
  close.sort((x, y) => y.fr - x.fr); sim.cultClose = close;
}
export function swayOn(sim, a, t) { return sim.sway ? sim.sway[a + ':' + t] || 0 : 0; }

// ---------- railroad ----------
// Track is laid two clicks at a time, like a berm, once Railroads is researched. Stretches within RAIL_LINK of each
// other are joined. A line counts when one joined run of your finished track touches both edges (within RAIL_EDGE).
export const RAIL_LINK = 5.2, RAIL_EDGE = 16, RAIL_MAX = 60, BRIDGE_COST = 3;
export const railDirs = (size) => size === 'state' ? ['ns', 'ew'] : size === 'region' ? ['ns'] : ['ew'];
export function railNet(sim, f) {
  const segs = sim.buildings.filter(b => b.f === f && b.type === 'rail' && b.built);
  const n = segs.length, comp = new Int32Array(n).fill(-1), L2 = RAIL_LINK * RAIL_LINK;
  // bucket the stretches on a coarse grid so joining stays cheap with hundreds of them
  const CS = RAIL_LINK, cols = Math.ceil(W / CS) + 1, grid = new Map();
  segs.forEach((b, i) => { const k = Math.floor(b.z / CS) * cols + Math.floor(b.x / CS); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  let best = { ns: 0, ew: 0, done: null };
  for (let i0 = 0; i0 < n; i0++) {
    if (comp[i0] >= 0) continue;
    const q = [i0]; comp[i0] = i0; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    while (q.length) {
      const i = q.pop(), b = segs[i];
      x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); z0 = Math.min(z0, b.z); z1 = Math.max(z1, b.z);
      const ci = Math.floor(b.x / CS), cj = Math.floor(b.z / CS);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        for (const j of grid.get((cj + dj) * cols + ci + di) || []) {
          if (comp[j] >= 0) continue; const o = segs[j];
          if ((o.x - b.x) ** 2 + (o.z - b.z) ** 2 <= L2) { comp[j] = i0; q.push(j); }
        }
      }
    }
    // how much of the map this run spans each way (1 = edge to edge)
    const ns = Math.min(1, (Math.min(z1, H - RAIL_EDGE) - Math.max(z0, RAIL_EDGE)) / (H - 2 * RAIL_EDGE));
    const ew = Math.min(1, (Math.min(x1, W - RAIL_EDGE) - Math.max(x0, RAIL_EDGE)) / (W - 2 * RAIL_EDGE));
    best.ns = Math.max(best.ns, ns); best.ew = Math.max(best.ew, ew);
    if (z0 <= RAIL_EDGE && z1 >= H - RAIL_EDGE) best.done = best.done || 'ns';
    if (x0 <= RAIL_EDGE && x1 >= W - RAIL_EDGE) best.done = best.done || 'ew';
  }
  best.segs = n;
  return best;
}

// ---------- diplomacy ----------
// State map: Reaffirm Statehood: hold your state's Capitol, be at peace with every power of your state, then call a
// convention (influence); it sits for CONV_TIME; when it ends, the powers of your state vote (yes at relations 20 or more,
// or when they have joined you). A majority of all votes, yours included, wins.
// Region map: declare the Confederated Free-States of America: the Freedom Decree passed, the Capitols of three Southern
// states held (or all of them on the map if fewer), peace with every Southern power, then a convention of the Southern
// powers. Nation map: the same declaration first, then agreements of non-aggression with the Union and the Alliance.
// 3.6: the computer powers play by the same rules. Who may try: on a State map the rival plantations of your state; on
// Region and Nation maps the rivals and the Outsiders (the Southern powers). The Robber Barons, the Union and the
// Alliance never do: statehood and the Free-States are not theirs to declare. Only one convention sits at a time, and
// once one power has declared the Free-States on a Nation map nobody else can. The player's vote at a rival's convention
// is No unless the player casts it for them (Victory panel); powers joined to the player vote the way the player does.
export const convCost = (sim, f) => Math.round(CONV_COST[sim.fp.size] * (sim.factions[f].mon === 'TN' ? 0.5 : 1)); // 3.9 Tennessee State Capitol
export const CONV_TIME = 120, CONV_COOL = 180, CONV_COST = { state: 300, region: 500, nation: 500 }, PACT_COST = 300, PACT_REL = 30, VOTE_REL = 20;
const southern = (sim, i) => { const r = sim.roster[i]; return r && (r.role === 'rival' || r.role === 'outsider' || r.role === 'player'); };
export function diploEligible(sim, f) {
  const r = sim.fp && sim.roster && sim.roster[f]; if (!r || r.absent) return false;
  return sim.fp.size === 'state' ? (r.role === 'player' || r.role === 'rival') : southern(sim, f);
}
export const diploRivals = (sim) => sim.fp ? sim.civSlots().filter(i => i !== sim.player && diploEligible(sim, i) && sim.factions[i].alive && sim.factions[i].joined < 0) : [];
export function conventionVoters(sim, f = sim.player) {
  const size = sim.fp.size;
  return sim.civSlots().filter(i => i !== f && sim.factions[i].alive && !sim.roster[i].absent && (size === 'state' ? (sim.roster[i].role === 'rival' || sim.roster[i].role === 'player') : southern(sim, i)));
}
export function capitolsHeld(sim, f) { return sim.buildings.filter(b => b.type === 'town' && b.capitol && b.f === f).map(b => b.capitol); }
export function southernCapitols(sim) { return sim.buildings.filter(b => b.type === 'town' && b.capitol && CSA.includes(b.capitol)); }
export const cfsaHolder = (sim) => { for (const i of sim.civSlots()) if (sim.factions[i].cfsa) return i; return -1; };
// how a voter votes at f's convention: yes if joined to f, as the player votes if joined to the player, else by relations
export function votesYes(sim, i, f) {
  const fi = sim.factions[i], p = sim.player;
  if (fi.joined === f) return true;
  if (f !== p && (i === p || fi.joined === p)) return !!(sim.conv && sim.conv.f === f && sim.conv.pv);
  return sim.rel[i][f] >= VOTE_REL;
}
export function voteCount(sim, f) { const v = conventionVoters(sim, f); return { yes: 1 + v.filter(i => votesYes(sim, i, f)).length, total: 1 + v.length }; }
// what still stands in the way of f's convention: [ [text, done], ... ] (written to the player; rivalReqs words it for a rival)
export function diploReqs(sim, f = sim.player) {
  const fc = sim.factions[f], size = sim.fp.size, st = sim.fp.state, S = STATES[st];
  const voters = conventionVoters(sim, f), atWar = voters.filter(i => sim.war[f][i] && sim.factions[i].joined !== f);
  const req = [];
  if (size === 'state') {
    req.push([`Hold the Capitol at ${S.capital[0]} (win the town with influence)`, capitolsHeld(sim, f).includes(st)]);
  } else {
    const all = southernCapitols(sim).length, need = Math.min(3, all), have = capitolsHeld(sim, f).filter(k => CSA.includes(k)).length;
    req.push(['Pass the Freedom Decree: the Free-States hold no slaves', !!fc.accord]);
    req.push([`Hold ${need} Southern Capitols (${have} held)`, have >= need]);
  }
  const who = (i) => i === sim.player && f !== sim.player ? 'you' : sim.factions[i].name;
  req.push([`Peace with every ${size === 'state' ? `power of ${S.name}` : 'Southern power'}${atWar.length ? ` (at war with ${atWar.map(who).join(', ')})` : ''}`, !atWar.length]);
  return req;
}
export function convOk(sim, f) {
  if (!sim.fp || !diploEligible(sim, f)) return f === sim.player ? 'Not possible' : 'Not a Southern power';
  const fc = sim.factions[f], size = sim.fp.size;
  if (!fc.alive || fc.joined >= 0) return 'Not possible';
  if (fc.cfsa && size !== 'state') return 'The Free-States are already declared';
  const h = cfsaHolder(sim); if (h >= 0 && size !== 'state') return `${sim.factions[h].name} has already declared the Free-States`;
  if (sim.conv) return sim.conv.f === f ? 'A convention is already sitting' : `${sim.factions[sim.conv.f].name}'s convention is sitting`;
  if (fc.convCool && sim.t < fc.convCool) return `The next convention can sit in ${Math.ceil(fc.convCool - sim.t)} s`;
  const open = diploReqs(sim, f).filter(r => !r[1]); if (open.length) return open[0][0];
  const cost = convCost(sim, f); if (fc.influence < cost) return `Need ${cost} influence`;
  return null;
}
export function cmdConvention(sim, f) {
  const e = convOk(sim, f); if (e) return e;
  const fc = sim.factions[f], size = sim.fp.size, p = sim.player, S = STATES[sim.fp.state];
  fc.influence -= convCost(sim, f);
  sim.conv = { f, t0: sim.t, end: sim.t + CONV_TIME, pv: false };
  if (f === p) sim.say(size === 'state' ? `The Statehood Convention of ${S.name} is sitting. Keep the Capitol and the peace for ${CONV_TIME} s.` : `A convention of the Southern states is sitting to declare the Confederated Free-States of America. Keep the Capitols and the peace for ${CONV_TIME} s.`, true);
  else {
    const v = voteCount(sim, f);
    sim.say(size === 'state'
      ? `Warning: ${fc.name} has called the Statehood Convention of ${S.name}. If it votes yes in ${CONV_TIME} s (${v.yes} of ${v.total} for it now), ${fc.name} wins. Take the Capitol at ${S.capital[0]}, or go to war with ${fc.name} or a voter, to break it up.`
      : `Warning: ${fc.name} has called a convention to declare the Confederated Free-States of America. If it votes yes in ${CONV_TIME} s (${v.yes} of ${v.total} for it now), ${fc.name} ${size === 'region' ? 'wins' : 'is one step from winning'}. Take one of its Capitols, or go to war with ${fc.name} or a voter, to break it up.`, true);
  }
  sim.ev.push({ k: 'convention', f });
  return null;
}
function conventionTick(sim) {
  const c = sim.conv; if (!c) return;
  const f = c.f === undefined ? sim.player : c.f, fc = sim.factions[f], p = sim.player, mine = f === p;
  if (!fc || !fc.alive || fc.joined >= 0) { sim.conv = null; return; }
  const open = diploReqs(sim, f).filter(r => !r[1]);
  if (open.length) {
    sim.conv = null; fc.convCool = sim.t + CONV_COOL;
    sim.say(mine ? `The convention breaks up: ${open[0][0].toLowerCase()}.` : `${fc.name}'s convention breaks up: it no longer has ${/^Peace/.test(open[0][0]) ? 'peace with every voter' : /Capitol/.test(open[0][0]) ? 'the Capitols it needs' : 'what it needs'}.`, true);
    sim.ev.push({ k: 'convBroken', f });
    return;
  }
  if (!mine && !c.warned30 && c.end - sim.t <= 30) { c.warned30 = true; const v = voteCount(sim, f); sim.say(`${Math.ceil(c.end - sim.t)} s left in ${fc.name}'s convention: ${v.yes} of ${v.total} votes are for it${v.yes * 2 > v.total ? ', enough to pass' : ''}.`, true); }
  if (sim.t < c.end) return;
  sim.conv = null;
  const { yes, total } = voteCount_(sim, f, c);
  fc.lastVote = sim.lastVote = { yes, total, t: sim.t, f };
  if (yes * 2 <= total) {
    fc.convCool = sim.t + CONV_COOL;
    sim.say(mine ? `The convention votes ${yes} to ${total - yes} against. Win friends (envoys, gifts, relations ${VOTE_REL} or more) and call it again.` : `${fc.name}'s convention votes ${yes} to ${total - yes} against.`, true);
    sim.ev.push({ k: 'convFailed', f });
    return;
  }
  if (sim.fp.size === 'state') {
    sim.say(`The convention votes ${yes} to ${total - yes}: ${STATES[sim.fp.state].name} reaffirms its statehood${mine ? '' : ` under ${fc.name}`}.`, true);
    sim.end(mine ? 'win' : 'lose', 'diplomacy', mine ? undefined : f); return;
  }
  fc.cfsa = true;
  sim.say(`The convention votes ${yes} to ${total - yes}: ${mine ? 'the' : `${fc.name} declares the`} Confederated Free-States of America${mine ? ' are declared' : ''}, a confederacy without slavery.${!mine && sim.fp.size === 'nation' ? ` Warning: once it signs non-aggression with the Union and the Alliance, ${fc.name} wins.` : ''}`, true);
  sim.ev.push({ k: 'cfsa', f });
  if (sim.fp.size === 'region') sim.end(mine ? 'win' : 'lose', 'diplomacy', mine ? undefined : f);
}
// the vote as the convention ends (the player's choice is read from the sitting convention, which is cleared just before)
function voteCount_(sim, f, c) { const was = sim.conv; sim.conv = c; const v = voteCount(sim, f); sim.conv = was; return v; }
// the player casts a vote at a rival's sitting convention
export function cmdVote(sim, yes) { const c = sim.conv; if (!c || c.f === sim.player) return 'No rival convention is sitting'; c.pv = !!yes; return null; }
// Nation map: agreements of non-aggression with the Union and the Alliance, once the Free-States are declared
export const pactPowers = (sim) => sim.civSlots().filter(i => sim.roster[i] && (sim.roster[i].role === 'union' || sim.roster[i].role === 'alliance'));
export function pactOk(sim, f, t) {
  const fc = sim.factions[f], ft = sim.factions[t];
  if (!sim.fp || sim.fp.size !== 'nation' || !pactPowers(sim).includes(t)) return 'Only with the Union and the Alliance on a Nation map';
  if (!fc.cfsa) return 'Declare the Confederated Free-States of America first';
  if (!ft.alive) return 'Gone';
  if ((fc.pacts || {})[t]) return 'Already agreed';
  if (sim.war[f][t]) return 'Make peace first';
  if (sim.rel[t][f] < PACT_REL) return `Relations must be ${PACT_REL} or more`;
  if (fc.influence < PACT_COST) return `Need ${PACT_COST} influence`;
  return null;
}
export function cmdPact(sim, f, t) {
  const e = pactOk(sim, f, t); if (e) return e;
  const fc = sim.factions[f]; fc.influence -= PACT_COST; (fc.pacts || (fc.pacts = {}))[t] = true;
  const left = pactPowers(sim).filter(i => !fc.pacts[i] && sim.factions[i].alive);
  sim.say(f === sim.player ? `The Confederated Free-States and ${sim.factions[t].name} sign an agreement of non-aggression.`
    : `${sim.factions[f].name}'s Free-States sign non-aggression with ${sim.factions[t].name}.${left.length ? ` Warning: one more, with ${left.map(i => sim.factions[i].name).join(' and ')}, and ${sim.factions[f].name} wins.` : ''}`, true);
  sim.ev.push({ k: 'pact', f, t });
  return null;
}
// a pact breaks if either side goes to war
function pactTick(sim) {
  for (const f of sim.civSlots()) {
    const fc = sim.factions[f]; if (!fc.pacts) continue;
    for (const t in fc.pacts) if (fc.pacts[t] && sim.war[f][t]) { fc.pacts[t] = false; if (f === sim.player || +t === sim.player) sim.say(`The agreement with ${sim.factions[f === sim.player ? t : f].name} is broken by war.`, true); else sim.say(`${sim.factions[t].name} and ${fc.name} go to war: their agreement is broken.`, true); }
  }
}
// a rival's road to a diplomatic win, for the Victory panel and the warnings: steps done of steps in all
export function rivalDiplo(sim, f) {
  const fc = sim.factions[f], size = sim.fp.size, steps = [];
  if (size !== 'nation' || !fc.cfsa) for (const [t, d] of diploReqs(sim, f)) steps.push([t, d]);
  if (size === 'nation') {
    steps.push(['Declare the Free-States', !!fc.cfsa]);
    for (const t of pactPowers(sim)) if (sim.factions[t].alive || (fc.pacts || {})[t]) steps.push([`Non-aggression with ${sim.factions[t].name}`, !!(fc.pacts || {})[t]]);
  } else steps.push([size === 'state' ? 'Win the Statehood vote' : 'Win the convention vote', false]);
  const done = steps.filter(s => s[1]).length, sitting = sim.conv && sim.conv.f === f ? Math.max(0, Math.ceil(sim.conv.end - sim.t)) : 0;
  const ready = !fc.cfsa && diploReqs(sim, f).every(r => r[1]);
  return { f, steps, done, total: steps.length, sitting, ready, votes: voteCount(sim, f), close: !!sitting || ready || (fc.cfsa && size === 'nation' && done >= steps.length - 1) };
}
// warnings for the player: once when a rival could call its convention, once when it is one agreement from winning
function warnTick(sim) {
  const W = sim.dipWarn || (sim.dipWarn = {});
  // the rivals near a diplomatic win, most advanced first (the HUD warning reads this)
  sim.dipClose = diploRivals(sim).map(f => rivalDiplo(sim, f)).filter(r => r.close).sort((a, b) => b.sitting - a.sitting || (b.done / b.total) - (a.done / a.total)).map(r => ({ f: r.f, done: r.done, total: r.total, ready: r.ready }));
  for (const f of diploRivals(sim)) {
    const fc = sim.factions[f], w = W[f] || (W[f] = {});
    if (!fc.cfsa) {
      const ready = diploReqs(sim, f).every(r => r[1]);
      if (ready && !w.ready && !(sim.conv && sim.conv.f === f)) { w.ready = true; sim.say(`Warning: ${fc.name} has everything it needs to call ${sim.fp.size === 'state' ? 'the Statehood Convention' : 'a convention of the Free-States'}. Its votes now: ${voteCount(sim, f).yes} of ${voteCount(sim, f).total}.`, true); sim.ev.push({ k: 'dipWarn', f }); }
      else if (!ready) w.ready = false;
    }
  }
}

// ---------- the once-a-second tick and the checks ----------
export function fpVictoryTick(sim, dt) {
  cultureTick(sim, dt);
  conventionTick(sim);
  pactTick(sim);
  sim.warnT = (sim.warnT || 0) + dt;
  if (sim.warnT >= 2) { sim.warnT = 0; warnTick(sim); }
  sim.railT = (sim.railT || 0) + dt;
  if (sim.railT >= 3) { sim.railT = 0; sim.railBest = railNet(sim, sim.player); sim.heavyBest = heavyBest(sim, sim.player); }
}
export function fpVictoryCheck(sim) {
  const p = sim.player, fc = sim.factions[p];
  // culture: every other power has been subsumed by you (or joined you) or is gone, and at least one was subsumed
  const rivals = sim.civSlots().filter(i => i !== p && !sim.roster[i].absent).map(i => sim.factions[i]);
  if (rivals.every(f => !f.alive || f.joined === p) && rivals.some(f => f.alive && f.subsumed === p)) return 'culture';
  // science: the railroad crosses the map the way this map size asks
  // 3.8: the scientific victory is now the through train's arrival (src/trains.js trainTick ends the game)
  // diplomacy (Nation): Free-States declared and both agreements signed (State and Region end at the vote)
  const pp = pactPowers(sim), pacted = (g) => pp.length && pp.every(t => (g.pacts || {})[t] || !sim.factions[t].alive);
  if (sim.fp.size === 'nation' && fc.cfsa && pacted(fc)) return 'diplomacy';
  // 3.6: a rival's Free-States at peace with the Union and the Alliance: the player loses
  if (sim.fp.size === 'nation') for (const f of diploRivals(sim)) if (sim.factions[f].cfsa && pacted(sim.factions[f])) { sim.end('lose', 'diplomacy', f); return null; }
  return null;
}
