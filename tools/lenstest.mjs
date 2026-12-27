// 4.4: the interior lens. Levels of every garrisonable model, the floor boards, which level is in focus for a selection,
// stepping levels, which men dim, and the lens's own cost per frame on a big Nation map. node tools/lenstest.mjs
import { Sim } from '../src/sim.js';
import { GARRISON, levelsOf, lensCut, MODEL_Y, STOREY_SHOW } from '../src/garrison.js';
import { lensFrame, manDim, slabLevels, roomRect, OPEN_WORKS } from '../src/lens.js';
import { ROOMS } from '../src/rooms.js';
import { makeBlenderBuildingGeos } from '../src/assets.js';
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

// ---- levels ----
let bad = [];
for (const k in GARRISON) {
  const d = GARRISON[k], lv = levelsOf(d), L = lv.levels;
  for (let i = 1; i < L.length; i++) if (!(L[i].y >= L[i - 1].y - 1e-6)) bad.push(k + ' order');
  if (L.filter(x => x.base).length > 1 || (L.some(x => x.base) && !L[0].base)) bad.push(k + ' basement not first');
  for (const p of d.posts) { const li = lv.secLevel[p.sec], Lv = L[li], y = p.y + MODEL_Y; if (!(y >= Lv.lo && y < Lv.hi)) bad.push(`${k} post y ${p.y} outside ${Lv.name}`); }
  for (const x of L) if (!x.look && x.y > lv.roofCut) bad.push(k + ' storey above the roof cut');
  if (!(lv.roofCut > L[lv.ground].y)) bad.push(k + ' cut below the main floor');
}
ok(!bad.length, `levels of all ${Object.keys(GARRISON).length} garrisonable models: in order, basement first, every post inside its level's band, roof cut above every storey${bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''}`);
const show = (k) => levelsOf(GARRISON[k]).levels.map(L => (L.base ? 'B ' : L.look ? 'L ' : '') + L.name).join(' / ');
ok(show('townhall') === 'B Cellar / Ground floor / Upper floor / L Cupola', `Town hall: ${show('townhall')}`);
ok(show('hq') === 'B Cellar / Ground floor / Upper floor', `Headquarters: ${show('hq')}`);
ok(show('bank') === 'B Vault / Banking hall / Offices', `Bank: ${show('bank')}`);
ok(show('hospital') === 'Left ward & Right ward', `Field Hospital's two wards are one level: ${show('hospital')}`);
ok(show('fort').startsWith('B Bombproof'), `Fort's bombproof is its basement: ${show('fort')}`);
ok(show('chapel').endsWith('L Belfry'), `Chapel's belfry is a lookout above the roof cut: ${show('chapel')}`);
{ const lv = levelsOf(GARRISON.chapel), bel = lv.levels.length - 1; ok(lensCut(lv, bel) > lv.levels[bel].y + STOREY_SHOW && lensCut(lv, -1) === lv.roofCut, 'focusing a lookout raises the cut to show it; otherwise the roof line holds'); }

// ---- floor boards ----
const BG = makeBlenderBuildingGeos(); bad = []; let slabs = 0;
for (const k in GARRISON) {
  const lv = levelsOf(GARRISON[k]), want = slabLevels(lv, k), R = ROOMS[k] || {};
  if (OPEN_WORKS.has(k) && want.length) bad.push(k + ' open work has floors');
  for (const L of want) {
    const r = R[L.idx]; if (!r) { if (BG[k]) bad.push(`${k} ${L.name} has no boards`); continue; } slabs++;
    for (const si of L.secs) for (const p of GARRISON[k].posts) if (p.sec === si && !(p.x >= r[0] - 1e-6 && p.x <= r[2] + 1e-6 && p.z >= r[1] - 1e-6 && p.z <= r[3] + 1e-6)) bad.push(`${k} post off the ${L.name} boards`);
    const bb = BG[k][0].userData.bbox; if (r[0] < bb[0] - 0.01 || r[2] > bb[3] + 0.01 || r[1] < bb[2] - 0.01 || r[3] > bb[5] + 0.01) bad.push(`${k} ${L.name} boards stick out of the model`);
    const fresh = roomRect(BG[k][0].attributes.position.array, BG[k][0].index.array, bb, L).map(v => +v.toFixed(2));
    if (fresh.some((v, i) => Math.abs(v - r[i]) > 0.011)) bad.push(`${k} src/rooms.js out of date (run node tools/pack_rooms.mjs)`);
  }
}
ok(!bad.length && slabs > 30, `${slabs} floor boards: every post stands on its level's boards, inside the model, rooms.js up to date${bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''}`);

// ---- focus from a selection ----
const s = new Sim({ seed: 51, difficulty: 'normal', fp: { size: 'nation', state: 'MS' }, noon: 99999 }); s.init();
const P = s.player, fc = s.factions[P]; fc.res = { food: 99999, wood: 99999, silver: 99999, glass: 0, dread: 0 };
const home = s.bById.get(fc.capital);
const spot = (dx, dz) => ({ x: home.x + dx, z: home.z + dz });
const place = (t, dx, dz) => { const p = spot(dx, dz); return s.placeBuilding(P, t, p.x, p.z, true); };
const hq = place('hq', 22, 0), house = place('house', -22, 0); s.rebuildGrids();
const gd = (b) => s.garDef(b);
const garIn = (b, k = 1, role = 'line') => { const out = []; for (let i = 0; i < k; i++) { const q = s.spawnSquad(P, role, b.x, b.z + 6); s.enterGarrison(q, b); out.push(q); } return out; };
const men = garIn(hq, 3); garIn(house, 1, 'sharp');
for (let i = 0; i < 30; i++) s.step(0.1);
const lv = levelsOf(gd(hq));
const levelOf = (q) => q.m.map(m => lv.secLevel[gd(hq).posts[m.post].sec]);
const counts = (q) => { const c = new Array(lv.levels.length).fill(0); for (const l of levelOf(q)) c[l]++; return c; };
const majority = (q) => { const c = counts(q); let b = -1, bn = 0; c.forEach((v, i) => { if (v >= bn && v > 0) { bn = v; b = i; } }); return b; };
for (const q of men) {
  const F = lensFrame(s, new Set([q.id]), false, null, gd), e = F.get(hq.id);
  ok(e && e.focus === majority(q) && e.cut === lensCut(lv, e.focus), `a squad on ${lv.levels[majority(q)].name} (${levelOf(q).map(l => lv.levels[l].name[0]).join('')}): that floor is in focus with the lens off too`);
  const dims = q.m.map(m => manDim(e, gd(hq).posts[m.post])), want = levelOf(q).map(l => l !== e.focus);
  ok(dims.join() === want.join(), '  and exactly his men on other floors dim');
}
{ const F = lensFrame(s, new Set([men[0].id]), false, { bid: hq.id, lvl: 0 }, gd); ok(F.get(hq.id).focus === 0, `Page Up/Down's pick wins: ${lv.levels[0].name}`); }
{ const F = lensFrame(s, new Set([men[0].id]), false, { bid: house.id, lvl: 0 }, gd); ok(F.get(hq.id).focus === majority(men[0]), 'a pick for another building changes nothing here'); }
{ const F = lensFrame(s, new Set(), false, null, gd); ok(F.size === 0, 'lens off, nothing selected: no building is cut'); }
{ const F = lensFrame(s, new Set([s.squads.find(q => q.gar === house.id).id]), false, null, gd); ok(!F.has(house.id), 'a one-storey house with the lens off stays roofed (nothing to tell apart)'); }
{ const F = lensFrame(s, new Set(), true, null, gd); const want = s.buildings.filter(b => b.built && gd(b)).length;
  ok(F.size === want && [...F.values()].every(e => e.focus === -1 && e.cut === e.lv.roofCut), `lens on: all ${want} holdable buildings lose their roofs, nothing dims`); }

// ---- cost: a crowded Nation map, the lens on, a squad selected inside ----
for (let i = 0; i < 260; i++) { const a = i * 2.39996, r = 40 + Math.sqrt(i) * 9; const t = ['house', 'barracks', 'chapel', 'academy', 'hq', 'bank'][i % 6]; const p = spot(Math.cos(a) * r, Math.sin(a) * r); s.placeBuilding(P, t, p.x, p.z, true); }
const nb = s.buildings.filter(b => b.built && gd(b)).length, sel = new Set([men[0].id]);
let t0 = performance.now(); for (let i = 0; i < 2000; i++) lensFrame(s, sel, true, null, gd); const per = (performance.now() - t0) / 2000;
t0 = performance.now(); for (let i = 0; i < 2000; i++) lensFrame(s, sel, false, null, gd); const per0 = (performance.now() - t0) / 2000;
ok(per < 0.25, `lens bookkeeping per frame with ${nb} holdable buildings: ${per.toFixed(3)} ms with the lens on, ${per0.toFixed(3)} ms off (budget 0.25 ms)`);

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
