// 3.7 Free Play: the Years of Rediscovery. After the Black Noon the new energies froze technical progress: boilers burst
// under the black sun, telegraph wires sang with dead voices, powder burned wrong. The game covers the first years of
// rediscovery. Research buildings make research points (RP) every second; a power spends them on one technology at a
// time from the tech tree (Civ-style), with a short queue. Technologies sit in four levels; three technologies of a level
// open the next one. Levels II and IV also move the power into the next era (era 3 and era 4 units and buildings).
// Unit lines change with technology, as in Civ, but in this world's own way: a line gets a stronger form, then a
// moonglass-infused form, then an infused form led by an adept who works the new energies ("the elephant, the stronger
// elephant, the magic elephant, the wizard riding the magic elephant"). The campaign keeps the old Academy research.
import { ROLES, BUILDINGS } from './data.js';

export const TECH_LEVELS = [
  { n: 1, name: 'Salvage', years: '1863-1864', cost: 90, blurb: 'Make the old ways work again under a black sky: powder that burns true, boilers that hold, wire that carries only the living.' },
  { n: 2, name: 'Rediscovery', years: '1864-1866', cost: 180, blurb: 'Steam, steel and the railroad, tamed for the new sky.' },
  { n: 3, name: 'Moonglass Science', years: '1866-1868', cost: 320, blurb: 'The glass that fell at the Black Noon is a fuel, a lens and a ward.' },
  { n: 4, name: 'The Lodestar Years', years: '1868-1870', cost: 520, blurb: 'Galvanic adepts and lodestar engines: the first frontier of a new world.' },
];
export const LEVEL_NEED = 3;          // technologies of a level that open the next level
export const LEVEL_ERA = { 2: 3, 4: 4 }; // opening level II moves a power into era 3, level IV into era 4
export const QUEUE_MAX = 5;

// cost: RP, from the level unless given. Old Academy technologies keep their ids and effects (sim.stat and friends).
export const FP_TECHS = [
  // Level I: Salvage
  { id: 'minie', lvl: 1, name: 'Minié Rounds', icon: 'minie', desc: 'Infantry and sharpshooters hit 15% harder.' },
  { id: 'croprot', lvl: 1, name: 'Crop Rotation', icon: 'croprot', desc: 'Farms bring in 25% more food.' },
  { id: 'sawmill', lvl: 1, name: 'Steam Sawmills', icon: 'sawmill', desc: 'Timber is gathered 20% faster.' },
  { id: 'breech', lvl: 1, name: 'Breech-Loaders', icon: 'line', tier: ['line', 1], desc: 'Line infantry become Breechloader Infantry: they load lying down, fire a third faster and are 10% tougher.' },
  { id: 'remounts', lvl: 1, name: 'Blooded Remounts', icon: 'cav', tier: ['cav', 1], desc: 'Cavalry become Remount Cavalry: 15% tougher and 8% faster.' },
  { id: 'telegraph', lvl: 1, name: 'Shielded Telegraph', icon: 'telegraph', desc: 'Wire that carries only the living: 30% more influence, everyone sees 20% further.' },
  // Level II: Rediscovery
  { id: 'rifled', lvl: 2, name: 'Rifled Cannon', icon: 'rifled', tier: ['art', 1], desc: 'Artillery become Rifled Batteries: 20% more range and damage.' },
  { id: 'whitworth', lvl: 2, name: 'Whitworth Rifles', icon: 'sharp', tier: ['sharp', 1], desc: 'Sharpshooters become Whitworth Marksmen: 12% more range, 8% straighter.' },
  { id: 'hospitals', lvl: 2, name: 'Field Surgery', icon: 'hospitals', tier: ['healer', 1], desc: 'Healers become Field Surgeons and heal 50% more; every squad mends slowly out of fire.' },
  { id: 'rails', lvl: 2, name: 'Railroads', icon: 'rails', desc: 'Lay track (the railroad victory). Everyone moves 12% faster; regions yield 25% more.' },
  { id: 'wards', lvl: 2, name: 'Grave Wards', icon: 'wards', desc: 'Your troops take 25% less damage from the Hollow.' },
  { id: 'shovels', lvl: 2, name: 'Steam Shovels', icon: 'dig', desc: 'Workers build 25% faster and lay track 25% cheaper.' },
  // Level III: Moonglass Science
  { id: 'lenses', lvl: 3, name: 'Moonglass Lenses', icon: 'lenses', desc: 'Sharpshooters and towers see and shoot 20% further.' },
  { id: 'glassrounds', lvl: 3, name: 'Moonglass Rounds', icon: 'glass', tier: [['line', 2], ['sharp', 2]], desc: 'Line infantry become Moonglass Riflemen and sharpshooters Glass-Eye Snipers: rounds cut with fallen glass hit harder, go through cover and burn the Hollow.' },
  { id: 'glasslance', lvl: 3, name: 'Moonglass Lances', icon: 'cav', tier: [['cav', 2], ['art', 2]], desc: 'Cavalry become Moonglass Lancers and artillery Moonglass Batteries: harder hitting, wider blasts, deadly to the Hollow.' },
  { id: 'salves', lvl: 3, name: 'Moonglass Salves', icon: 'healer', tier: ['healer', 2], desc: 'Healers become Lamp Nurses: they reach 40% further and lift curses.' },
  { id: 'galvanic', lvl: 3, name: 'Galvanic Rifles', icon: 'galvanic', desc: 'All ranged troops hit 15% harder.' },
  { id: 'steelrail', lvl: 3, name: 'Steel Rails', icon: 'rails', desc: 'Re-lay track as heavy steel rail and build Locomotive Works. A through train needs heavy rail all the way.' },
  // Level IV: The Lodestar Years
  { id: 'adepts', lvl: 4, name: 'Galvanic Adepts', icon: 'hex', tier: [['line', 3], ['sharp', 3]], desc: 'An adept of the new energies leads each squad: Adept Riflemen cast the Crossroads Hex, Seer Snipers mark a target area.' },
  { id: 'storm', lvl: 4, name: 'Storm Riders', icon: 'galvanic', tier: [['cav', 3], ['art', 3]], desc: 'Galvanic adepts ride with the cavalry (Storm Riders call down a bolt) and lay the guns (Thunder Batteries ignore cover).' },
  { id: 'lamp', lvl: 4, name: 'The Lamp-Bearers', icon: 'rite', tier: ['healer', 3], desc: 'Healers become Lamp-Bearers: an adept\'s working mends every squad around them at once.' },
  { id: 'aether', lvl: 4, name: 'Aether Telegraph', icon: 'telegraph', desc: 'Messages through the aether: 25% more research and influence.' },
  { id: 'lodestar', lvl: 4, name: 'Lodestar Locomotives', icon: 'lodestar_t', desc: 'Engines fired by lodestar glass, which the new energies cannot stall. With heavy rail from edge to edge, Locomotive Works can send the through train: the scientific victory.' },
];
export const TECH_BY = Object.fromEntries(FP_TECHS.map(t => [t.id, t]));
export const techCost = (t) => t.cost || TECH_LEVELS[t.lvl - 1].cost;
const tierList = (t) => !t.tier ? [] : Array.isArray(t.tier[0]) ? t.tier : [t.tier];

// ---- unit lines ----
// m: stat multipliers (full, not on top of the tier before); add: role properties the form gains. glow: moonglass
// shards on each man; adept: the first man of the squad is drawn as the adept. Tier 0 is the power's own unit.
export const UNIT_TIERS = {
  line: [null,
    { name: 'Breechloader Infantry', tech: 'breech', m: { rof: 0.75, hp: 1.1 }, desc: 'Load lying down: fire a third faster, 10% tougher.' },
    { name: 'Moonglass Riflemen', tech: 'glassrounds', m: { rof: 0.75, hp: 1.15, dmg: 1.25, acc: 1.05 }, add: { vsHollow: 2, pierce: 0.35 }, glow: true, desc: 'Glass-cut rounds: 25% harder hitting, a third through cover, double against the Hollow.' },
    { name: 'Adept Riflemen', tech: 'adepts', m: { rof: 0.75, hp: 1.25, dmg: 1.3, acc: 1.08 }, add: { vsHollow: 2.5, pierce: 0.35, ability: 'hex' }, glow: true, adept: true, desc: 'An adept marches with them and casts the Crossroads Hex.' }],
  sharp: [null,
    { name: 'Whitworth Marksmen', tech: 'whitworth', m: { range: 1.12, acc: 1.08 }, desc: '12% more range, 8% straighter.' },
    { name: 'Glass-Eye Snipers', tech: 'glassrounds', m: { range: 1.12, acc: 1.12, dmg: 1.25, sight: 1.2 }, add: { vsHollow: 2, pierce: 0.4 }, glow: true, desc: 'Moonglass sights and rounds: harder hitting, see 20% further, through cover.' },
    { name: 'Seer Snipers', tech: 'adepts', m: { range: 1.15, acc: 1.15, dmg: 1.3, sight: 1.3, hp: 1.15 }, add: { vsHollow: 2.5, pierce: 0.4, ability: 'seer' }, glow: true, adept: true, desc: 'A seer marks a patch of ground: everyone there is shaken and takes more harm.' }],
  cav: [null,
    { name: 'Remount Cavalry', tech: 'remounts', m: { hp: 1.15, speed: 1.08 }, desc: '15% tougher, 8% faster.' },
    { name: 'Moonglass Lancers', tech: 'glasslance', m: { hp: 1.2, speed: 1.08, dmg: 1.3 }, add: { vsHollow: 2, armor: 0.1 }, glow: true, desc: 'Glass-tipped lances: 30% harder charges, a little armour, double against the Hollow.' },
    { name: 'Storm Riders', tech: 'storm', m: { hp: 1.3, speed: 1.12, dmg: 1.35 }, add: { vsHollow: 2.5, armor: 0.15, ability: 'bolt' }, glow: true, adept: true, desc: 'A galvanic adept rides with them and calls down a bolt.' }],
  art: [null,
    { name: 'Rifled Battery', tech: 'rifled', m: {}, desc: 'Rifled bores: more range and damage (from Rifled Cannon).' },
    { name: 'Moonglass Battery', tech: 'glasslance', m: { dmg: 1.15 }, add: { splashM: 1.3, vsHollow: 2 }, glow: true, desc: 'Glass-packed shells: blasts 30% wider, double against the Hollow.' },
    { name: 'Thunder Battery', tech: 'storm', m: { dmg: 1.25, hp: 1.2 }, add: { splashM: 1.4, vsHollow: 2.5, ignoreCover: true }, glow: true, adept: true, desc: 'An adept lays the gun: its blasts ignore cover.' }],
  healer: [null,
    { name: 'Field Surgeons', tech: 'hospitals', m: {}, desc: 'Heal 50% more (from Field Surgery).' },
    { name: 'Lamp Nurses', tech: 'salves', m: { hp: 1.15 }, add: { healRM: 1.4, cure: true }, glow: true, desc: 'Reach 40% further and lift curses.' },
    { name: 'Lamp-Bearers', tech: 'lamp', m: { hp: 1.3, heal: 1.2 }, add: { healRM: 1.4, cure: true, ability: 'mend' }, glow: true, adept: true, desc: 'An adept\'s working mends every squad around them.' }],
};
export const LINES = Object.keys(UNIT_TIERS);
export const tierDef = (role, tier) => tier > 0 && UNIT_TIERS[role] ? UNIT_TIERS[role][tier] : null;
// the role definition of a squad of this form: its base role with the form's properties (cached)
const RT = {};
export function roleT(role, tier) {
  if (!tier) return ROLES[role];
  const k = role + tier; if (RT[k]) return RT[k];
  const T = tierDef(role, tier), R = ROLES[role];
  if (!T) return (RT[k] = R);
  const o = Object.assign({}, R, T.add || {});
  if (o.splashM && R.splash) o.splash = R.splash * o.splashM;
  if (o.healRM && R.healR) o.healR = R.healR * o.healRM;
  return (RT[k] = o);
}
// the best form of a line a power knows
export function tierOf(fc, role) {
  const L = UNIT_TIERS[role]; if (!L || !fc || !fc.techs) return 0;
  for (let t = L.length - 1; t > 0; t--) if (fc.techs[L[t].tech]) return t;
  return 0;
}

// ---- research points ----
// rp: per second from each built research building (after ground bonuses); seats give a little; notables settled as
// scientists add more (3.8). Difficulty scales the computer powers as it scales their gathering.
export const RP_SEAT = 0.3;
export function rpRate(sim, f) {
  const fc = sim.factions[f]; if (!fc || !fc.alive) return 0;
  let r = 0;
  for (const b of sim.buildings) {
    if (b.f !== f || !b.built) continue;
    const D = BUILDINGS[b.type];
    if (D.rp) r += D.rp * (b.tb && b.tb.res === 'research' ? b.tb.m : 1) * (1 + (b.sci || 0));
    else if (b.type === 'townhall') r += RP_SEAT;
  }
  if (fc.mon === 'VA' && sim.fp) r += 3; // 3.9 the Rotunda
  if (fc.techs.aether) r *= 1.25;
  const tr = sim.trait(f); if (tr && tr.research) r /= tr.research; // Georgia: technologies 15% faster
  if (fc.rpBonus) r += fc.rpBonus;
  return r * (f === sim.player ? 1 : sim.diff.gather);
}
export function levelCount(fc, lvl) { let n = 0; for (const t of FP_TECHS) if (t.lvl === lvl && fc.techs[t.id]) n++; return n; }
export function levelOpen(fc, lvl) { return lvl <= 1 || levelCount(fc, lvl - 1) >= LEVEL_NEED; }
export function topLevel(fc) { let l = 1; while (l < 4 && levelOpen(fc, l + 1)) l++; return l; }
// why a power can't research this now (null = it can)
export function techErr(sim, f, id) {
  const T = TECH_BY[id], fc = sim.factions[f];
  if (!T) return 'Unknown';
  if (fc.techs[id]) return 'Already known';
  if (!levelOpen(fc, T.lvl)) return `Opens with ${LEVEL_NEED} technologies of level ${T.lvl - 1}`;
  return null;
}
// pick a technology: start it (if nothing is under way) or queue it. A second click on a queued one takes it out.
export function cmdTech(sim, f, id) {
  if (!sim.fp) return 'Only in Free Play';
  const fc = sim.factions[f], e = techErr(sim, f, id); if (e) return e;
  const q = fc.rq || (fc.rq = []);
  if (fc.rcur && fc.rcur.id === id) return null;
  const i = q.indexOf(id); if (i >= 0) { q.splice(i, 1); return null; }
  if (!fc.rcur) { fc.rcur = { id, rp: 0 }; return null; }
  if (q.length >= QUEUE_MAX) return 'Queue full';
  q.push(id); return null;
}
export function cmdTechNow(sim, f, id) { // start this one now; what was under way keeps its points and goes first in the queue
  const fc = sim.factions[f], e = techErr(sim, f, id); if (e) return e;
  const q = fc.rq || (fc.rq = []); const i = q.indexOf(id); if (i >= 0) q.splice(i, 1);
  if (fc.rcur && fc.rcur.id !== id) { (fc.rsaved || (fc.rsaved = {}))[fc.rcur.id] = fc.rcur.rp; q.unshift(fc.rcur.id); if (q.length > QUEUE_MAX) q.length = QUEUE_MAX; }
  fc.rcur = { id, rp: (fc.rsaved && fc.rsaved[id]) || 0 }; if (fc.rsaved) delete fc.rsaved[id];
  return null;
}
export function techDone(sim, f, id) {
  const fc = sim.factions[f], T = TECH_BY[id];
  const was = topLevel(fc);
  fc.techs[id] = true;
  if (f === sim.player) sim.say(`Research complete: ${T.name}.${tierList(T).length ? ' ' + tierList(T).map(([r, t]) => `New ${UNIT_TIERS[r][t].name} can be trained, and older squads refitted.`).join(' ') : ''}`, true);
  sim.ev.push({ k: 'tech', f, id });
  const now = topLevel(fc);
  if (now > was) {
    const L = TECH_LEVELS[now - 1];
    if (f === sim.player) sim.say(`Level ${now} opens: ${L.name} (${L.years}). ${L.blurb}`, true);
    sim.ev.push({ k: 'techLevel', f, lvl: now });
    const era = LEVEL_ERA[now]; if (era && fc.era < era) { while (fc.era < era) sim.advanceEra(f); }
  }
}
// once a second: points into the technology under way; overflow carries into the next one
export function researchTick(sim, dt) {
  for (const f of sim.civSlots()) {
    const fc = sim.factions[f]; if (!fc.alive || (sim.roster && sim.roster[f] && sim.roster[f].absent)) continue;
    const r = rpRate(sim, f); fc.rpRate = r;
    if (r > 0) sciTick(sim, f, r, dt); // 3.8: great scientists
    fc.rpTotal = (fc.rpTotal || 0) + r * dt;
    let pts = r * dt;
    for (let guard = 0; guard < 4 && pts > 0; guard++) {
      if (!fc.rcur) { const q = fc.rq || []; while (q.length && techErr(sim, f, q[0])) q.shift(); if (!q.length) { fc.rbank = Math.min(400, (fc.rbank || 0) + pts); break; } fc.rcur = { id: q.shift(), rp: 0 }; }
      if (fc.rbank) { pts += fc.rbank; fc.rbank = 0; }
      const T = TECH_BY[fc.rcur.id]; if (!T || fc.techs[T.id]) { fc.rcur = null; continue; }
      const need = techCost(T) - fc.rcur.rp;
      if (pts < need) { fc.rcur.rp += pts; pts = 0; break; }
      pts -= need; const id = fc.rcur.id; fc.rcur = null; techDone(sim, f, id);
    }
  }
}
// ---- refit: an older squad near a building that trains its line takes the newest form, for part of the cost ----
export const REFIT_R = 18, REFIT_SHARE = 0.4;
export function refitCost(sim, s) {
  const fc = sim.factions[s.f], to = tierOf(fc, s.role), from = s.tier || 0; if (to <= from) return null;
  const c = sim.costOf(s.f, s.role), o = {}, m = Math.min(1.2, REFIT_SHARE * (to - from) * (1 + 0.25 * (to - 1))); // 40% a form, dearer for the later ones
  for (const k in c) o[k] = Math.round(c[k] * m);
  return o;
}
export function refitErr(sim, s) {
  if (!sim.fp) return 'Only in Free Play';
  if (!s || !s.m.length || !UNIT_TIERS[s.role]) return 'This squad has no newer form';
  if (!refitCost(sim, s)) return 'Already the newest form';
  if (s.gar) return 'Bring the squad out first';
  const near = sim.buildings.some(b => b.f === s.f && b.built && (BUILDINGS[b.type].trains || []).includes(s.role) && (s.x - b.x) ** 2 + (s.z - b.z) ** 2 < (REFIT_R + b.r) ** 2);
  if (!near) return `Bring the squad within ${REFIT_R} m of a building that trains it`;
  return null;
}
export function cmdRefit(sim, f, ids) {
  let n = 0, err = null;
  for (const id of ids) {
    const s = sim.sqById.get(id); if (!s || s.f !== f) continue;
    const e = refitErr(sim, s); if (e) { err = e; continue; }
    const c = refitCost(sim, s); if (!sim.canAfford(f, c)) { err = 'Not enough resources'; continue; }
    sim.pay(f, c);
    const was = sim.sstat(s, 'hp'); s.tier = tierOf(sim.factions[f], s.role); const now = sim.sstat(s, 'hp');
    for (const m of s.m) { m.max = now; m.hp = Math.min(now, m.hp * now / was); }
    s.acd = 0; n++;
    sim.ev.push({ k: 'refit', f, id: s.id, x: s.x, z: s.z });
  }
  if (n && f === sim.player) sim.say(`${n} squad${n > 1 ? 's' : ''} refitted.`);
  return n ? null : err || 'Nothing to refit';
}
export { tierList };

// ---- 3.8 great scientists ----
// Research also builds up toward a great scientist (Civ's great people), drawn from the real natural philosophers,
// engineers and inventors of the age, each of whom appears once in a game. A scientist can be settled at a research
// building (that building makes 50% more research, 75% if it suits their field; one scientist a building) or spent on a
// breakthrough (research points at once into the technology under way: at least 250, or two minutes of your research).
export const SCI_FIRST = 220, SCI_GROW = 1.5, SCI_SHARE = 0.3;
export const SCIENTISTS = [
  { name: 'Maria Mitchell', field: 'Astronomer', at: 'observatory', blurb: 'found a comet from a Nantucket rooftop in 1847' },
  { name: 'Matthew Fontaine Maury', field: 'Oceanographer', at: 'observatory', blurb: 'the Virginian who charted the winds and currents of the oceans from the Naval Observatory' },
  { name: 'Joseph Henry', field: 'Physicist', at: 'galvlab', blurb: 'built the strongest electromagnets of his day' },
  { name: 'Thomas Edison', field: 'Telegrapher', at: 'galvlab', blurb: 'a young telegraph operator who tinkers with the wires at night' },
  { name: 'John LeConte', field: 'Physicist', at: 'galvlab', blurb: 'the Georgia-born professor of natural philosophy' },
  { name: 'Lewis Latimer', field: 'Draftsman', at: 'galvlab', blurb: 'the self-taught draftsman who later drew the telephone\'s patent drawings' },
  { name: 'Norbert Rillieux', field: 'Engineer', at: 'academy', blurb: 'the New Orleans engineer whose evaporator changed sugar refining' },
  { name: 'Joseph LeConte', field: 'Geologist', at: 'academy', blurb: 'the Georgia geologist and chemist' },
  { name: 'Francis Peyre Porcher', field: 'Botanist', at: 'academy', blurb: 'who catalogued the healing plants of the Southern fields and forests' },
  { name: 'Elizabeth Blackwell', field: 'Physician', at: 'academy', blurb: 'the first woman to earn a medical degree in the United States' },
  { name: 'Mary Edwards Walker', field: 'Surgeon', at: 'academy', blurb: 'the field surgeon who would not be turned away' },
  { name: 'George Washington Rains', field: 'Chemist', at: 'academy', blurb: 'who built the great powder works at Augusta' },
  { name: 'Richard Gatling', field: 'Inventor', at: 'galvlab', blurb: 'the North Carolina doctor who invented the crank-turned gun' },
  { name: 'Thaddeus Lowe', field: 'Aeronaut', at: 'observatory', blurb: 'who watched armies from a balloon and made hydrogen gas in the field' },
  { name: 'George Westinghouse', field: 'Engineer', at: 'loco', blurb: 'whose air brake let trains stop safely' },
  { name: 'Elijah McCoy', field: 'Engineer', at: 'loco', blurb: 'whose oil cup kept locomotives running without a stop' },
  { name: 'Benjamin Montgomery', field: 'Machinist', at: 'loco', blurb: 'the Mississippi machinist who designed a boat propeller' },
  { name: 'Benjamin Bradley', field: 'Inventor', at: 'loco', blurb: 'who built a working steam engine for a warship from scrap' },
  { name: 'Horace Lawson Hunley', field: 'Marine engineer', at: 'loco', blurb: 'who built submarines at New Orleans and Mobile' },
];
const SCI_FALLBACK = ['Professor Ezra Quill', 'Dr. Lavinia Spence', 'Professor Amos Tolliver', 'Dr. Cornelius Brandt', 'Professor Delia Marsh', 'Dr. Silas Whitcombe'];
export const sciNeed = (n) => Math.round(SCI_FIRST * Math.pow(SCI_GROW, n));
export const SETTLE_BONUS = 0.5, SETTLE_FIELD = 0.75, EUREKA_MIN = 250, EUREKA_SEC = 120;
export function sciTick(sim, f, rp, dt) {
  const fc = sim.factions[f];
  fc.sciPts = (fc.sciPts || 0) + rp * SCI_SHARE * dt * (fc.mon === 'VA' ? 1.25 : 1);
  const need = sciNeed(fc.sciN || 0); if (fc.sciPts < need) return;
  fc.sciPts -= need; fc.sciN = (fc.sciN || 0) + 1;
  const used = sim.sciUsed || (sim.sciUsed = []);
  const free = SCIENTISTS.filter(s => !used.includes(s.name));
  let S;
  if (free.length) { S = free[Math.floor(sim.R() * free.length)]; used.push(S.name); }
  else S = { name: SCI_FALLBACK[(fc.sciN + f) % SCI_FALLBACK.length], field: 'Natural philosopher', at: null, blurb: 'a mind sharpened by the strange years' };
  const g = { id: sim.nextId++, name: S.name, field: S.field, at: S.at, blurb: S.blurb };
  (fc.sci || (fc.sci = [])).push(g);
  sim.ev.push({ k: 'scientist', f, id: g.id });
  if (f === sim.player) sim.say(`${g.name}, ${g.field.toLowerCase()}, ${g.blurb}, joins your cause. Open the tech tree (F4) to settle them at a research building or spend them on a breakthrough.`, true);
}
export const sciEureka = (sim, f) => Math.max(EUREKA_MIN, Math.round((sim.factions[f].rpRate || 0) * EUREKA_SEC));
const RB = new Set(['academy', 'observatory', 'galvlab', 'loco']);
// the best free research building for a scientist: one that suits their field first
export function sciSpot(sim, f, g) {
  const bs = sim.buildings.filter(b => b.f === f && b.built && RB.has(b.type) && !b.sciName);
  return bs.find(b => b.type === g.at) || bs[0] || null;
}
export function cmdScientist(sim, f, id, how, bid) {
  const fc = sim.factions[f], i = (fc.sci || []).findIndex(g => g.id === id); if (i < 0) return 'No such scientist';
  const g = fc.sci[i];
  if (how === 'eureka') {
    if (!fc.rcur) return 'Pick a technology first: the breakthrough goes into the one under way';
    const pts = sciEureka(sim, f); fc.rcur.rp += pts; fc.sci.splice(i, 1);
    if (f === sim.player) sim.say(`${g.name} makes a breakthrough: ${pts} research into ${TECH_BY[fc.rcur.id].name}.`, true);
    sim.ev.push({ k: 'sciUsed', f }); return null;
  }
  const b = bid ? sim.bById.get(bid) : sciSpot(sim, f, g);
  if (!b || b.f !== f || !b.built || !RB.has(b.type)) return 'Build a research building first (Academy, Observatory, Galvanic Laboratory or Locomotive Works)';
  if (b.sciName) return `${b.sciName} already works there`;
  b.sci = b.type === g.at ? SETTLE_FIELD : SETTLE_BONUS; b.sciName = g.name; fc.sci.splice(i, 1);
  if (f === sim.player) sim.say(`${g.name} settles at your ${sim.buildingName(f, b.type)}: ${Math.round(b.sci * 100)}% more research there.`, true);
  sim.ev.push({ k: 'sciUsed', f }); return null;
}
