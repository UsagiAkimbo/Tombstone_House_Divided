// Free Play 3.4 test: each power's own kit (looks, buildings, names) and its one unique unit. Pure simulation, no browser.
// Usage: npm run test:factions
import { Sim } from '../src/sim.js';
import { ROLES, UNIT_MULT, UNIQUE_UNITS, BUILD_NAMES } from '../src/data.js';
import { INTERIORS, MODEL_KEYS } from '../src/interiors.js';
import { BUILDING_META } from '../src/buildings.js';
import { garKey } from '../src/garrison.js';
import { STATES } from '../src/geo.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fp = (size, state = 'MS', seed = 51) => { const s = new Sim({ seed, difficulty: 'normal', fp: { size, state }, noon: 99999 }); s.init(); return s; };
const slot = (s, role) => s.roster.findIndex(d => d && d.role === role);

const s = fp('nation', 'VA', 31);
const B = slot(s, 'barons'), U = slot(s, 'union'), A = slot(s, 'alliance'), R = slot(s, 'rival'), O = slot(s, 'outsider'), P = s.player;
ok(B >= 0 && U >= 0 && A >= 0 && R >= 0 && O >= 0, `Nation map has every kind of power (barons ${B}, union ${U}, alliance ${A}, rival ${R}, outsider ${O})`);
ok(s.lookKey(R) === 'rival' && s.lookKey(O) === 'outsider' && s.lookKey(B) === 'barons' && s.lookKey(P) === 'compact', 'each power wears its own look (you keep the Compact soldier)');

// ---- buildings: every new model is packed, has LODs and window posts, and is picked for the right power
const NEW = ['townhall_barons', 'house_barons', 'barracks_barons', 'market_barons', 'townhall_union', 'barracks_union', 'barracks_cherokee', 'barracks_rival', 'barracks_outsider', 'house_outsider'];
for (const k of NEW) {
  const meta = BUILDING_META[k], it = INTERIORS[k];
  ok(!!meta && meta.lods.length === 3 && meta.lods[0].t < 4600 && MODEL_KEYS.includes(k) && it && it.posts.length >= 4, `${k}: 3 LODs (${meta && meta.lods.map(l => l.t).join('/')} tris), ${it ? it.posts.length : 0} posts`);
}
const mk = (type, f) => s.modelKey({ type, f });
ok(mk('townhall', B) === 'townhall_barons' && mk('house', B) === 'house_barons' && mk('barracks', B) === 'barracks_barons' && mk('market', B) === 'market_barons', 'the Robber Barons build a company town: headquarters, row houses, agency barracks, company store');
ok(mk('townhall', U) === 'townhall_union' && mk('barracks', U) === 'barracks_union' && mk('fort', U) === 'fort_union' && mk('chapel', U) === 'chapel_union', 'the Union builds Federal headquarters, barracks, redoubts and meeting houses');
ok(mk('barracks', A) === 'barracks_cherokee' && mk('townhall', A) === 'townhall_cherokee' && mk('house', A) === 'house_comanche', 'the Alliance builds a Lighthorse hall, council house and family lodges');
ok(mk('townhall', R) === 'townhall_plantation' && mk('barracks', R) === 'barracks_rival' && mk('house', R) === 'house', 'Rival planters build plantation houses and Greek Revival militia halls');
ok(mk('townhall', O) === 'townhall_plantation' && mk('barracks', O) === 'barracks_outsider' && mk('house', O) === 'house_outsider', 'Outsiders build plantation houses, state armories and dogtrot cabins');
ok(mk('barracks', P) === 'barracks' && mk('townhall', P) === 'townhall_plantation', 'your own kit is unchanged');
ok(garKey('barracks', 'alliance', false) === 'barracks_cherokee', 'a borrowed kit uses the posts of the model it draws');
ok(s.buildingName(B, 'barracks') === 'Agency Barracks' && s.buildingName(U, 'townhall') === 'Federal Headquarters' && s.buildingName(O, 'house') === 'Dogtrot Cabin' && s.buildingName(R, 'townhall') === 'Plantation House', `building names follow the power (${s.buildingName(B, 'barracks')}, ${s.buildingName(O, 'house')})`);
ok(Object.values(BUILD_NAMES.barons).filter(n => n === 'Company Store').length === 1, 'only one Company Store');

// ---- unit names
const adj = STATES[s.roster[O].state].adj;
ok(s.unitName(O, 'line') === `${adj} Volunteers` && s.unitName(O, 'cav') === `${adj} Rangers`, `Outsiders' units carry their state (${s.unitName(O, 'line')})`);
ok(s.unitName(R, 'line') === 'Estate Militia' && s.unitName(B, 'line') === 'Company Guards' && s.unitName(A, 'sharp') === 'Apache Scouts' && s.unitName(U, 'line') === 'Federal Infantry', 'each power names its own troops');
ok(!/\{adj\}/.test(s.unitName(O, 'art')) && s.unitName(P, 'line') === 'Compact Infantry', 'no placeholders left; yours are unchanged');

// ---- unique units
const st = (f, role, k) => s.stat(f, role, k);
ok(Math.abs(st(B, 'line', 'rof') - ROLES.line.rof * 0.75) < 1e-9 && st(B, 'line', 'range') < st(P, 'line', 'range'), `Company Guards fire faster (every ${st(B, 'line', 'rof').toFixed(2)} s) at shorter range (${st(B, 'line', 'range').toFixed(1)} m)`);
ok(st(R, 'cav', 'hp') > st(P, 'cav', 'hp') && st(R, 'cav', 'dmg') > st(P, 'cav', 'dmg'), 'Estate Horse are tougher and hit harder');
ok(s.costOf(O, 'line').food < s.costOf(P, 'line').food * 0.9 || s.costOf(O, 'line').food < ROLES.line.cost.food, `State Volunteers cost less (${s.costOf(O, 'line').food} food)`);
ok(st(A, 'sharp', 'speed') > ROLES.sharp.speed * 1.1 && st(A, 'sharp', 'range') > ROLES.sharp.range, 'Apache Scouts are quicker and shoot further');
ok(s.costOf(U, 'art').wood === Math.round(ROLES.art.cost.wood * 0.8), `Union artillery is 20% cheaper, not 36% (${s.costOf(U, 'art').wood} timber)`);
ok(['barons', 'union', 'alliance', 'rival', 'outsider'].every(k => UNIQUE_UNITS[k] && ROLES[UNIQUE_UNITS[k].role]), 'every power has a unique unit described');

// ---- a fight: the repeaters win at close range, lose at long range (same squad sizes, open ground)
const duel = (range, seed) => {
  const d = fp('nation', 'MS', seed), b = slot(d, 'barons'), p = d.player;
  for (let a = 0; a < d.NS; a++) for (let c = 0; c < d.NS; c++) if (a !== c) d.war[a][c] = false;
  d.war[b][p] = d.war[p][b] = true;
  const x = 200, z = 200; d.squads.length = 0;
  const g = d.spawnSquad(b, 'line', x, z), m = d.spawnSquad(p, 'line', x + range, z);
  for (const q of [g, m]) { q.hold = true; q.stance = 'hold'; }
  for (let i = 0; i < 20 * 20; i++) d.step(1 / 20);
  const hp = (q) => q.m.reduce((a, mm) => a + Math.max(0, mm.hp), 0);
  return { guards: hp(g), foe: hp(m) };
};
let gs = 0, fs = 0; for (const seed of [31, 32, 33, 34, 35]) { const r = duel(11, seed); gs += r.guards; fs += r.foe; }
ok(gs > fs, `close in, Company Guards outshoot line infantry over 5 fights (${Math.round(gs)} vs ${Math.round(fs)} hp left)`);

console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
