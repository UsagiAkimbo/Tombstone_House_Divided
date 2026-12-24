// 3.0 Free Play: the old sandbox, now played on a State, Region or Nation map of the South. The player leads one of
// the eleven Southern states; the powers around it depend on the map size. Every power plays by the same rules
// (AoE-style economy and building, Defilade-style fighting) with its own troops, buildings and colours.
//   State:  you, three rival plantation owners of your state, the Robber Barons.
//   Region: you, one rival plantation owner, Outsiders from the three neighbouring states, the Robber Barons.
//   Nation: you, one rival, Outsiders from two other Southern states, the Robber Barons, the Union and the
//           Apache-Cherokee Alliance.
// The Hollow (the restless dead) wake at the Black Noon on every map, as before.
// Faction slots: 0-4 civilised powers, 5 the Hollow, 6 neutral towns, 7 and up further powers (the old code keeps its
// fixed indices for the Hollow and the neutral towns).
import { STATES, CSA, SIZES } from './geo.js';
import { ROLES, UNIQUE_UNITS } from './data.js';
import { dist2 } from './util.js';

export const HOLLOW = 5, NEUTRAL = 6;
export const FP_SLOTS = [0, 1, 2, 3, 4, 7, 8];

const RIVALS = [
  ['Briar Hollow', 'Colonel Josiah Pell', 'A blue briar rose', 0x3c64c8], ['Cypress Bend', 'Madame Celeste Delacroix', 'A green cypress on white', 0x2e9a6a],
  ['Sunderland', 'Judge Amos Sunderland', 'Orange scales of justice', 0xd2662a], ['Black Oak', 'Captain Lucius Vane', 'A black oak on grey', 0x8a8a8a],
  ['Rosewood', 'Major Thaddeus Grier', 'A red rose on cream', 0xb04a6a], ['Belle Rive', 'Widow Honoria Fairchild', 'A silver river on blue', 0x6a8ab0],
  ['Oakhurst', 'Senator Cyrus Whitlow', 'Three acorns on green', 0x6a8a3a], ['Shadow Lawn', 'Dr. Ambrose Calloway', 'A white heron on black', 0x5a5a7a],
];
const GOVERNORS = ['Governor Zebulon Hatch', 'Governor Eliza Pryor-Ward', 'Governor Lysander Coles', 'Governor Absalom Reece', 'Governor Ophelia Marchbanks', 'Governor Thaddeus Rowe', 'Governor Cassius Delane', 'Governor Winifred Ashby-Crane'];
export const BARONS = { name: 'The Robber Barons', short: 'Barons', leader: 'Augustus Crane-Mercer, chairman of the Gulf & Western Consolidated', banner: 'A gold eagle gripping two rails, on black',
  color: 0xd8c070, color2: 0x1a1a1a, trait: 'Railroad, bank and mining money. Company towns everywhere: on Region and Nation maps they start with more than one seat. Silver is mined 15% faster and their banks pay 30% more interest.' };
export const UNION_FP = { name: 'The Union', short: 'Union', leader: 'Field Marshal Josiah Crane', banner: 'Federal blue with a ring of white stars', color: 0x3c64c8, color2: 0xdddddd,
  trait: 'Every state that stayed loyal, from Kansas to the Atlantic. It starts with two cities. Artillery costs 20% less and gun teams hit 10% harder.' };
export const ALLIANCE = { name: 'The Apache-Cherokee Alliance', short: 'Alliance', leader: 'The National Council at Tahlequah and the Chiricahua band leaders', banner: 'A seven-pointed star and a sun disc on green and burnt orange',
  color: 0x2e9a6a, color2: 0xd2662a, trait: 'The Cherokee Nation and the Apache bands, allied against everyone who would take their land, with a council fire in each homeland. Cavalry rides faster and is tougher, scouts shoot further, farms and diplomacy are stronger.' };

// neighbours by real geography, nearest capital first (for Outsiders)
function neighboursOf(st, keys) {
  const c = STATES[st].capital;
  return keys.filter(k => k !== st).sort((a, b) => dist2(STATES[a].capital[1], STATES[a].capital[2], c[1], c[2]) - dist2(STATES[b].capital[1], STATES[b].capital[2], c[1], c[2]));
}

// roster: one entry per faction slot (0..NS-1); index 5 is the Hollow and 6 the neutral towns
export function buildRoster(size, st, seed, presentStates) {
  const S = STATES[st];
  const pick = (arr, i) => arr[(i + seed) % arr.length];
  const slots = [];
  slots[0] = { role: 'player', state: st, key: 'state', look: 'compact', name: S.name, short: S.name, leader: 'You', banner: `The ${S.adj} colours`, color: S.color, color2: S.color2,
    trait: `${TRAITS[st].text} Your capital is ${S.capital[0]}.` };
  slots[1] = { role: 'barons', key: 'barons', look: 'barons', ...BARONS };
  const rivalN = size === 'state' ? 3 : 1;
  const rivals = [];
  for (let i = 0; i < rivalN; i++) { const [nm, ld, bn, col] = pick(RIVALS, i * 3); rivals.push({ role: 'rival', state: st, key: 'rival', look: 'rival', name: nm, short: nm, leader: ld, banner: bn, color: col, color2: 0xe8dcc0,
    trait: `A rival plantation of ${S.name}: it means to rule ${S.name} itself. ${TRAITS[st].text}` }); }
  const outsiders = [];
  if (size !== 'state') {
    const cand = neighboursOf(st, CSA.filter(k => presentStates.has(k)));
    const n = size === 'region' ? 3 : 2;
    cand.slice(0, n).forEach((k, i) => { const O = STATES[k]; outsiders.push({ role: 'outsider', state: k, key: 'outsider', look: 'outsider', name: O.name, short: O.name, leader: pick(GOVERNORS, i), banner: `The ${O.adj} colours`,
      color: O.color, color2: O.color2, trait: `Outsiders from ${O.name}. ${TRAITS[k].text}` }); });
  }
  const order = [...rivals, ...outsiders];
  if (size === 'nation') order.push({ role: 'union', key: 'union', look: 'union', state: null, ...UNION_FP }, { role: 'alliance', key: 'alliance', look: 'alliance', state: null, ...ALLIANCE });
  let at = 2;
  for (const d of order) { while (at === HOLLOW || at === NEUTRAL) at++; slots[at++] = d; }
  for (let i = 2; i < 5; i++) if (!slots[i]) slots[i] = { role: 'absent', key: 'absent', look: 'compact', name: '—', short: '—', leader: '', banner: '', color: 0x777777, color2: 0x777777, trait: '', absent: true };
  slots[HOLLOW] = { role: 'hollow', key: 'hollow', look: 'hollow', name: 'The Hollow', short: 'Hollow', leader: 'The Gaunt Choir', banner: 'None. Only a cold violet glow.', color: 0x8a40c8, color2: 0x1a0a20,
    trait: 'The restless dead. They wake at the Black Noon, spread blight from their Rifts and raid everyone. Seal every Rift to banish them.' };
  slots[NEUTRAL] = { role: 'neutral', key: 'neutral', look: 'neutral', name: 'Towns and capitols', short: 'Towns', color: 0x9a8a6a };
  for (let i = 0; i < slots.length; i++) if (!slots[i]) slots[i] = { role: 'absent', key: 'absent', look: 'compact', name: '—', short: '—', color: 0x777777, absent: true };
  // 3.4: each power's unique unit, told where its trait is told (Diplomacy panel)
  for (const d of slots) { const u = UNIQUE_UNITS[d.role]; if (u && d.trait && !d.unique) { d.unique = u.role; d.trait += ' Unique: ' + u.text; } }
  return slots;
}

// ---- traits: small rules each power plays by (Free Play only). gather: per resource; herd: food from herds;
// bcost / ucost: building and unit cost; ustat: unit stats; influence; research: time; bayou: bayou region yield;
// interest: bank interest. A state's trait applies to every power from that state (you, your rivals, its Outsiders).
export const TRAITS = {
  MS: { gather: { food: 1.1 }, text: 'Cotton and river country: food is gathered 10% faster.' },
  AL: { bcost: { mine: 0.85, foundry: 0.85 }, text: 'Black Belt cotton and hill iron: Mining Camps and Foundries cost 15% less.' },
  GA: { research: 0.85, text: 'The Empire State of the South: technologies are researched 15% faster.' },
  FL: { bayou: 1.3, text: 'Swamp, salt and sea: bayou regions yield 30% more.' },
  SC: { influence: 1.15, text: 'First to leave the Union: 15% more influence.' },
  NC: { gather: { wood: 1.15 }, text: 'Tar, pitch and turpentine: timber is gathered 15% faster.' },
  TN: { ucost: { cav: 0.9 }, bcost: { stables: 0.85 }, text: 'Horse country: cavalry costs 10% less and Stables 15% less.' },
  VA: { ustat: { line: { acc: 1.05 }, sharp: { acc: 1.05 } }, text: 'The Old Dominion\'s officers: infantry and sharpshooters shoot 5% straighter.' },
  LA: { gather: { silver: 1.1 }, interest: 1.2, text: 'Sugar, rice and the great port: silver is gathered 10% faster and banks pay 20% more interest.' },
  AR: { ustat: { sharp: { sight: 1.15 } }, text: 'Frontier hunters: sharpshooters see 15% further.' },
  TX: { ustat: { cav: { speed: 1.08 } }, herd: 1.2, text: 'Longhorns and open range: cavalry rides 8% faster and herds give 20% more food.' },
  barons: { gather: { silver: 1.15 }, interest: 1.3, text: 'Silver is mined 15% faster and banks pay 30% more interest.' },
  union: { text:   // (its unit bonuses come from UNIT_MULT.union, shared with the campaign)
    'Artillery costs 20% less and gun teams hit 10% harder.' },
  alliance: { ustat: { cav: { speed: 1.1, hp: 1.1 }, sharp: { range: 1.1 } }, gather: { food: 1.1 }, influence: 1.15, text: 'Cavalry rides faster and is tougher, scouts shoot further, farms and diplomacy are stronger.' },
};
export function traitOf(d) { return d ? TRAITS[d.role === 'barons' || d.role === 'union' || d.role === 'alliance' ? d.role : d.state] || null : null; }

// the four roads to victory, scaled to the map (wording shared by the Victory panel and the end screen)
export function victoryGoals(size, st) {
  const S = STATES[st];
  return {
    military: 'Eliminate every enemy power. Powers that have joined you count as yours; the Hollow need not be banished.',
    culture: 'Subsume every other culture with your own. The Union and the Apache-Cherokee Alliance resist it hardest.',
    science: size === 'state' ? `Lay a continuous railroad across ${S.name}, from the north edge of the map to the south or from the east edge to the west.`
      : size === 'region' ? 'Lay a continuous railroad from the north edge of the map to the south.' : 'Lay a continuous railroad from the east edge of the map to the west: Atlantic to the deserts.',
    diplomacy: size === 'state' ? `Reaffirm Statehood: hold ${S.capital[0]} and win the vote of a convention of ${S.name}.`
      : size === 'region' ? 'Declare the Confederated Free-States of America, a confederacy without slavery, with the support of the region\'s states.'
      : 'Declare the Confederated Free-States of America, then sign agreements of non-aggression with the Union and the Apache-Cherokee Alliance.',
    // 3.6: the rival Southern powers try it too
    diplomacy2: size === 'state' ? `Your rival plantations can reaffirm statehood the same way, and you lose if one does.` : 'Rival Southern powers can declare the Free-States the same way, and you lose if one wins this way.',
  };
}

export const SIZE_LIST = Object.keys(SIZES);
export function rosterSummary(size, st) {
  if (size === 'state') return `3 rival plantation owners of ${STATES[st].name} and the Robber Barons.`;
  if (size === 'region') return 'A rival plantation owner, Outsiders from the three nearest states and the Robber Barons.';
  return 'A rival plantation owner, Outsiders from two other states, the Robber Barons, the Union and the Apache-Cherokee Alliance.';
}

// ---- starts ----
// pick a home region for each power: inside its state (the Union and the Alliance in their own lands), well away from
// every other start, on dry level land, not the capital's region. Returns [slot, region] pairs.
export function chooseStarts(sim, roster) {
  const map = sim.map, regs = sim.regions.filter(r => r.n > 140 && !r.closed);
  const capRegions = new Set(map.capitals.map(c => c.region));
  const taken = [];
  const far = (r, d) => taken.every(t => dist2(t.cx, t.cz, r.cx, r.cz) > d * d);
  const blocs = { union: new Set(['KY', 'MO', 'WV', 'MD', 'DE', 'PA', 'NJ', 'OH', 'IN', 'IL', 'KS', 'CO']), alliance: new Set(['IT', 'NM']) };
  const homeOf = (d) => d.role === 'union' ? (r) => blocs.union.has(r.state) : d.role === 'alliance' ? (r) => blocs.alliance.has(r.state)
    : d.role === 'barons' ? (sim.fp && sim.fp.size === 'state' ? (r) => r.state === sim.fp.state : () => true) : (r) => r.state === d.state;
  const out = [];
  // the player first (near the middle of their state), then the rest by how cramped their homeland is
  const order = roster.map((d, i) => [i, d]).filter(([i, d]) => !d.absent && i !== NEUTRAL && i !== HOLLOW);
  const minD = Math.max(60, Math.sqrt(sim.map.regions.length) * 6);
  for (const [i, d] of order) {
    const ok = homeOf(d);
    let cands = regs.filter(r => ok(r) && !capRegions.has(r.id) && !taken.includes(r));
    if (!cands.length) cands = regs.filter(r => !taken.includes(r) && !capRegions.has(r.id));
    let best = null, bs = -1e9;
    for (const r of cands) {
      const nearest = taken.length ? Math.min(...taken.map(t => Math.sqrt(dist2(t.cx, t.cz, r.cx, r.cz)))) : 200;
      let sc = Math.min(nearest, minD * 2.2) + sim.R() * 8 + (r.biome === 'lowland' ? 6 : r.biome === 'bayou' ? -8 : 0) - (r.closed ? 999 : 0);
      if (i === 0) { const cap = map.capitals.find(c => c.state === d.state); sc = (cap ? -Math.abs(Math.sqrt(dist2(cap.x, cap.z, r.cx, r.cz)) - 70) : 0) + sim.R() * 10 + (r.biome === 'lowland' ? 10 : 0); }
      if (d.role === 'barons' && !far(r, minD * 1.2)) sc -= 200;
      if (sc > bs) { bs = sc; best = r; }
    }
    if (!best) continue;
    taken.push(best); out.push([i, best.id]);
  }
  return out;
}
export { ROLES };
