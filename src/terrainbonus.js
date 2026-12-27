// 3.1 Free Play: where a building stands changes what it gives, as a district's adjacency does in Civ. Each rule
// looks at the ground round the spot (river, coast, the region's land, nearby woods, ore and high ground) and at the
// owner's own buildings near it. The bonus is a single multiplier on the building's work, shown before you place it
// and in its panel. Rules (r: what it multiplies):
//   Farm (food a farmer brings in): river +25%, lowland or plains +15%, bayou -15%, hills -10%.
//   Mill (food dropped there): +5% for each of your farms within 18 m (at most +30%), river +10%.
//   Lumber Camp (timber dropped): +1% for each tree within 18 m (at most +30%), pine woods +10%.
//   Mining Camp (silver and moonglass dropped): red hills or badlands +20%, +10% for each ore within 22 m (at most +20%).
//   Town hall / Plantation House (food and silver dropped there): river +15%, coast +10%.
//   Chapel and Crossroads Lodge (influence): hills +20%, pine woods +15%.
//   Gazette Press (influence): river or coast +20%, within 30 m of your seat +10%.
//   Academy (research): red hills or uplands +25%, river +10%. 3.7: Observatory: high ground +25%, uplands +10%, near
//   your seat -10%. Galvanic Laboratory: river +20%, +10% for each ore within 22 m (at most +20%).
//   Market (prices): river or coast +25%.
//   Bank (interest): river or coast +20%, within 30 m of your seat +10%.
//   Watchtower, Signal Tower, Fort (sight): high ground +20% (at least 1.5 m above the ground round it).
//   Opera House (renown): river or coast +20%, within 30 m of your seat +15%. Military Lyceum (renown): high ground +20%, hills +15%.
// Free Play only; the campaign keeps its own balance.
import { BUILDINGS } from './data.js';
import { dist2 } from './util.js';

export const TB_RES = { farm: 'food', mill: 'food', lumber: 'wood', mine: 'silver', townhall: 'food', chapel: 'influence', lodge: 'influence', gazette: 'influence',
  academy: 'research', observatory: 'research', galvlab: 'research', market: 'prices', bank: 'interest', tower: 'sight', signal: 'sight', fort: 'sight', opera: 'renown', lyceum: 'renown' };
export const TB_WHAT = { food: 'food', wood: 'timber', silver: 'silver and moonglass', influence: 'influence', research: 'research', prices: 'market prices', interest: 'bank interest', sight: 'sight', renown: 'renown' };

const near = (sim, x, z) => { const m = sim.map; if (!m.riverD) return { river: false, coast: false }; const k = sim.cellK(x, z); return { river: k >= 0 && m.riverD[k] < 22, coast: k >= 0 && m.coastD[k] < 26 }; };
function highGround(sim, x, z) {
  const h = sim.map.heightAt(x, z); let s = 0, n = 0;
  for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; s += sim.map.heightAt(x + Math.cos(ang) * 20, z + Math.sin(ang) * 20); n++; }
  return h - s / n;
}
// -> { m, res, notes: [[label, fraction]] } or null when the type has no terrain rule
export function terrainBonus(sim, f, type, x, z) {
  const res = TB_RES[type]; if (!res || !sim.fp) return null;
  const rid = sim.regionAt(x, z), rg = rid !== 255 ? sim.regions[rid] : null, biome = rg ? rg.biome : '';
  const { river, coast } = near(sim, x, z);
  const notes = [];
  const add = (label, v) => { if (v) notes.push([label, v]); };
  const seatNear = () => sim.buildings.some(b => b.f === f && b.type === 'townhall' && dist2(b.x, b.z, x, z) < 900);
  switch (type) {
    case 'farm': add('river', river ? 0.25 : 0); add(biome === 'plains' ? 'plains' : 'lowland', biome === 'lowland' || biome === 'plains' ? 0.15 : 0); add('bayou', biome === 'bayou' ? -0.15 : 0); add('hills', biome === 'hills' ? -0.1 : 0); break;
    case 'mill': { let n = 0; for (const b of sim.buildings) if (b.f === f && b.type === 'farm' && dist2(b.x, b.z, x, z) < 324) n++; add(`${n} farm${n === 1 ? '' : 's'} near`, Math.min(0.3, n * 0.05)); add('river', river ? 0.1 : 0); break; }
    case 'lumber': { let n = 0; const c = 2; // tree cells within 18 m
      for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { if (i * i + j * j > 81) continue; const k = sim.cellK(x + i * c, z + j * c); if (k >= 0 && sim.treeCell[k] >= 0) n++; } add(`${n} trees near`, Math.min(0.3, n * 0.01)); add('pine woods', biome === 'pine' ? 0.1 : 0); break; }
    case 'mine': { let n = 0; for (const t of sim.nodes) if ((t.type === 'silver' || t.type === 'glass') && t.amt > 0 && dist2(t.x, t.z, x, z) < 484) n++; add(biome === 'badlands' ? 'badlands' : 'red hills', biome === 'hills' || biome === 'badlands' ? 0.2 : 0); add(`${n} ore near`, Math.min(0.2, n * 0.1)); break; }
    case 'townhall': add('river', river ? 0.15 : 0); add('coast', coast ? 0.1 : 0); break;
    case 'chapel': case 'lodge': add('hills', biome === 'hills' ? 0.2 : 0); add('pine woods', biome === 'pine' ? 0.15 : 0); break;
    case 'gazette': add(river ? 'river' : 'coast', river || coast ? 0.2 : 0); add('near your seat', seatNear() ? 0.1 : 0); break;
    case 'academy': add('uplands', biome === 'hills' || sim.map.heightAt(x, z) > 9 ? 0.25 : 0); add('river', river ? 0.1 : 0); break;
    case 'observatory': add('high ground', highGround(sim, x, z) > 1.5 ? 0.25 : 0); add('uplands', biome === 'hills' || biome === 'desert' ? 0.1 : 0); add('smoke of a seat', seatNear() ? -0.1 : 0); break; // 3.7
    case 'galvlab': { let n = 0; for (const t of sim.nodes) if ((t.type === 'silver' || t.type === 'glass') && t.amt > 0 && dist2(t.x, t.z, x, z) < 484) n++; add('river', river ? 0.2 : 0); add(`${n} ore near`, Math.min(0.2, n * 0.1)); break; }
    case 'market': add(river ? 'river' : 'coast', river || coast ? 0.25 : 0); break;
    case 'bank': add(river ? 'river' : 'coast', river || coast ? 0.2 : 0); add('near your seat', seatNear() ? 0.1 : 0); break;
    case 'opera': add(river ? 'river' : 'coast', river || coast ? 0.2 : 0); add('near your seat', seatNear() ? 0.15 : 0); break; // 3.2: a river town draws the crowds
    case 'lyceum': add('high ground', highGround(sim, x, z) > 1.5 ? 0.2 : 0); add('uplands', biome === 'hills' ? 0.15 : 0); break;
    case 'tower': case 'signal': case 'fort': add('high ground', highGround(sim, x, z) > 1.5 ? 0.2 : 0); break;
  }
  let m = 1; for (const [, v] of notes) m += v;
  return { m: Math.max(0.5, +m.toFixed(3)), res, notes };
}
// a short line for the placement ghost and the building panel
export function tbText(tb) {
  if (!tb) return '';
  const pct = Math.round((tb.m - 1) * 100);
  const parts = (tb.notes || []).map(([l, v]) => `${l} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%`);
  return `${pct >= 0 ? '+' : ''}${pct}% ${TB_WHAT[tb.res]}${parts.length ? ` (${parts.join(', ')})` : ' (no bonus here)'}`;
}
// the rules whose numbers change as the land changes (farms built, trees felled, ore mined) are looked at again now and then
export const TB_LIVE = new Set(['mill', 'lumber', 'mine', 'gazette', 'bank', 'observatory', 'galvlab']);
export { BUILDINGS };
