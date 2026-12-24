// Opening campaign: three tactical battles against the Union. Survivors carry over from battle to battle,
// then the Black Noon falls and the open game of building and territory begins.
import { F, ROLES } from './data.js';
import { dist2 } from './util.js';

export const BATTLES = [
  {
    key: 'tallow', name: 'Tallow Creek', year: 'Summer 1861', clock: 8.5, clockRate: 0.6,
    brief: 'The first summer of the war. A Union column has crossed into Compact land and dug in along Tallow Creek. Drive them off the field. Every soldier you lose here is a soldier you will not have later.',
    goal: 'Rout every Union squad on the field.', type: 'rout',
    anchor: [318, 112],
    start: [0, 32],
    army: [['line', 4], ['sharp', 1], ['cav', 1], ['art', 1], ['healer', 1]],
    union: [
      { role: 'line', at: [-8, -12], post: 1 }, { role: 'line', at: [6, -13], post: 1 },
      { role: 'sharp', at: [-18, -16], post: 1 }, { role: 'art', at: [3, -24], post: 1 }, { role: 'line', at: [-2, -30], reserve: 1 },
    ],
    fences: [[-6, -7, 0], [8, -7, 0]],
    waves: [{ t: 120, squads: [['line', 1], ['cav', 1]], from: [10, -80] }],
  },
  {
    key: 'harlan', name: "Harlan's Ridge", year: 'Autumn 1862', clock: 14.5, clockRate: 0.6,
    brief: 'The Union holds the high ground at Harlan\'s Ridge behind an earthwork fort. Your veterans march with a few fresh companies. Break the fort, and the road north opens. Your cannon outrange the fort\'s guns: shell it from a distance while your infantry guard the guns.',
    goal: 'Destroy the Union fort on the ridge.', type: 'destroy',
    anchor: [292, 66],
    start: [12, 44],
    reinforce: [['line', 2], ['art', 1]], minMen: 30,
    fort: [0, -4], towers: [[-16, 6], [16, 4]],
    union: [
      { role: 'line', at: [-8, 12], post: 1 }, { role: 'line', at: [9, 13], post: 1 },
      { role: 'sharp', at: [-22, 10], post: 1 }, { role: 'sharp', at: [22, 9], post: 1 }, { role: 'art', at: [-6, -16], post: 1 }, { role: 'art', at: [8, -16], post: 1 },
      { role: 'cav', at: [26, -6], reserve: 1 }, { role: 'line', at: [0, -24], reserve: 1 }, { role: 'healer', at: [-2, -10], post: 1 },
    ],
    fences: [[-12, 18, 0], [0, 20, 0], [12, 18, 0], [-24, 14, 0.5], [24, 13, -0.5]],
    waves: [{ t: 120, squads: [['line', 1]], from: [30, -60] }, { t: 220, squads: [['line', 1], ['cav', 1]], from: [-30, -60] }, { t: 330, squads: [['line', 2], ['art', 1]], from: [0, -70] }],
  },
  {
    key: 'ashby', name: 'Ashby Crossing', year: 'Spring 1863', clock: 10.6, clockRate: 1.4 * 60 / 255,
    brief: 'Two years of war have bled the Compact white. The Union\'s great push is coming down on Ashby Crossing, and your worn-out army is all that stands in the way. Hold the fort until midday. The conjure folk say something is coming at noon.',
    goal: 'Hold Fort Ashby until midday.', type: 'survive', duration: 315, noonAt: 255,
    anchor: [318, 164],
    start: [0, 8],
    reinforce: [['line', 1], ['sharp', 1], ['healer', 1]], minMen: 26,
    playerFort: [0, 0], playerTowers: [[-14, -10], [14, -10]],
    union: [],
    fences: [[-10, -12, 0], [0, -14, 0], [10, -12, 0], [-18, -6, 0.8], [18, -6, -0.8]],
    waves: [
      { t: 25, squads: [['line', 2], ['art', 1]], from: [0, -70] },
      { t: 80, squads: [['line', 2], ['sharp', 1]], from: [40, -60] },
      { t: 135, squads: [['line', 2], ['cav', 1], ['art', 1]], from: [-40, -60] },
      { t: 190, squads: [['line', 3], ['sharp', 1], ['elite', 1]], from: [0, -70] },
      { t: 235, squads: [['line', 2], ['cav', 2]], from: [30, -65] },
    ],
  },
];

const NEUTRAL = 6;

// Set up a battle inside an initialised Sim (map, nodes and grids already built).
export function setupBattle(sim) {
  const idx = sim.opts.battle; const def = BATTLES[idx];
  sim.battle = { idx, def, phase: 'fight', routed: 0, lost: 0, waveI: 0, startT: 0 };
  for (const fc of sim.factions) { if (fc.i !== F.compact && fc.i !== F.union && fc.i !== F.hollow) { fc.alive = false; fc.active = false; } }
  sim.factions[F.hollow].active = false;
  const [ax, az] = def.anchor;
  const spot = (dx, dz, r = 2) => sim.findSpot(ax + dx, az + dz, r);
  // field works
  for (const [dx, dz, rot] of def.fences || []) {
    for (let i = -1; i <= 1; i++) {
      const x = ax + dx + Math.cos(rot) * i * 2.6, z = az + dz + Math.sin(rot) * i * 2.6;
      const k = sim.cellK(x, z); if (k < 0 || sim.map.water[k] || !sim.nav[k]) continue;
      sim.props.push({ x, z, rot, type: idx === 1 ? 1 : 0, hp: idx === 1 ? 3 : 1, added: 1 });
    }
  }
  sim.clearTreesNear(ax, az - 8, 10);
  if (def.fort) { const p = spot(def.fort[0], def.fort[1], 6); const fb = sim.placeBuilding(F.union, 'fort', p.x, p.z, true); fb.max *= 1.4; fb.hp = fb.max; sim.battle.fortPos = p; sim.clearTreesNear(p.x, p.z, 8); }
  for (const t of def.towers || []) { const p = spot(t[0], t[1], 2.5); sim.placeBuilding(F.union, 'tower', p.x, p.z, true); }
  if (def.playerFort) { const p = spot(def.playerFort[0], def.playerFort[1], 6); const b = sim.placeBuilding(F.compact, 'fort', p.x, p.z, true); b.max *= 1.6; b.hp = b.max; sim.battle.holdId = b.id; sim.battle.fortPos = p; sim.clearTreesNear(p.x, p.z, 8); sim.factions[F.compact].capital = b.id; }
  for (const t of def.playerTowers || []) { const p = spot(t[0], t[1], 2.5); sim.placeBuilding(F.compact, 'tower', p.x, p.z, true); }
  sim.rebuildGrids();
  // Union defenders
  for (const u of def.union) {
    const p = spot(u.at[0], u.at[1]);
    const s = sim.spawnSquad(F.union, u.role, p.x, p.z); thinUnion(sim, s);
    s.hx = 0; s.hz = 1; s.bai = { post: { x: p.x, z: p.z }, reserve: !!u.reserve, size: s.m.length };
    if (!u.reserve) sim.takeCover(s);
  }
  // 2.7: the nearest posted company holds each Union watchtower from the start (the rest of the fort's men come in when it is attacked)
  for (const b of sim.buildings.filter(b => b.f === F.union && b.type === 'tower')) {
    let best = null, bd = 16 * 16;
    for (const s of sim.squads) if (s.f === F.union && !s.gar && s.bai && !s.bai.reserve && sim.canGarrison(s, b) && s.m.length <= sim.garRoomFor(b, s.role)) { const d = dist2(s.x, s.z, b.x, b.z); if (d < bd) { bd = d; best = s; } }
    if (best) sim.enterGarrison(best, b);
  }
  // player army: carried-over survivors, then fresh companies
  const roster = sim.opts.roster || (def.army || BATTLES[0].army).flatMap(([role, n]) => Array.from({ length: n }, () => ({ role })));
  const fresh = (def.reinforce || []).flatMap(([role, n]) => Array.from({ length: n }, () => ({ role, fresh: 1 })));
  // a floor under the carried army, so a costly win never leaves the next battle unwinnable
  const men = (r) => r.n !== undefined ? r.n : ROLES[r.role].members;
  let total = roster.concat(fresh).reduce((a, r) => a + men(r), 0), extra = 0;
  while (def.minMen && total < def.minMen && extra < 4) { fresh.push({ role: 'line', fresh: 1 }); total += ROLES.line.members; extra++; }
  if (extra) sim.say(`${extra} fresh ${extra > 1 ? 'companies have' : 'company has'} been sent to fill your thinned ranks.`, true);
  const all = roster.concat(fresh);
  const [sx, sz] = def.start;
  const cols = 4;
  all.forEach((r, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const p = sim.findSpot(ax + sx + (col - (cols - 1) / 2) * 7, az + sz + row * 6, 1.5);
    const s = spawnRostered(sim, F.compact, r, p.x, p.z);
    s.hx = 0; s.hz = -1;
  });
  sim.battle.startCount = sim.squads.filter(s => s.f === F.compact).length;
  sim.battle.startMen = sim.squads.filter(s => s.f === F.compact).reduce((a, s) => a + s.m.length, 0);
  sim.recalcRegions();
  sim.say(`${def.year}: ${def.name}. ${def.goal}`, true);
}

// Easy battles field smaller Union squads.
function thinUnion(sim, s) { if (sim.opts.difficulty === 'easy' && s.m.length > 2) s.m.length = Math.ceil(s.m.length * 0.7); }

export function spawnRostered(sim, f, r, x, z) {
  const s = sim.spawnSquad(f, r.role, x, z);
  if (r.n !== undefined) s.m.length = Math.max(1, Math.min(s.m.length, r.n));
  if (r.vet) s.vet = r.vet;
  if (r.kills) s.kills = r.kills;
  if (r.fresh) s.fresh = 1;
  return s;
}

// Survivors of the player's army, ready to carry forward.
export function rosterOf(sim) {
  return sim.squads.filter(s => s.f === F.compact && !ROLES[s.role].worker && s.m.length).map(s => ({ role: s.role, n: s.m.length, vet: s.vet, kills: s.kills }));
}

export function battleClock(sim) { const d = sim.battle.def; return d.clock + sim.t * d.clockRate / 60; }

// Once a second: the Union commander, waves, rout, objectives, and the Black Noon at Ashby.
export function battleSlow(sim, dt) {
  const B = sim.battle; const def = B.def; if (B.phase === 'done') return;
  const [ax, az] = def.anchor;
  // waves
  while (B.waveI < def.waves.length && sim.t >= def.waves[B.waveI].t && B.phase === 'fight') {
    const w = def.waves[B.waveI++];
    let i = 0;
    for (const [role, n] of w.squads) for (let k = 0; k < n; k++) {
      const p = sim.findSpot(ax + w.from[0] + (i % 3 - 1) * 6, az + w.from[1] - Math.floor(i / 3) * 6, 2); i++;
      const s = sim.spawnSquad(F.union, role, p.x, p.z); thinUnion(sim, s);
      s.bai = { assault: true, size: s.m.length };
    }
    sim.say(def.type === 'survive' ? 'Union columns are coming down the road!' : 'Union reinforcements arrive.', true);
  }
  const union = sim.squads.filter(s => s.f === F.union);
  const mine = sim.squads.filter(s => s.f === F.compact && !ROLES[s.role].worker);
  const fortTarget = B.holdId ? sim.bById.get(B.holdId) : null;
  // Union commander
  let seen = null, sd = 1e12;
  for (const u of union) for (const m of mine) { const d = dist2(u.x, u.z, m.x, m.z); if (d < sd) { sd = d; seen = m; } }
  for (const u of union) {
    const A = u.bai || (u.bai = { size: u.m.length });
    if (u.gar && !A.fleeing) { const frac0 = u.m.length / A.size; if (frac0 > 0.2 && B.phase !== 'noon') continue; sim.leaveGarrison(u, true); } // a garrison holds until it is all but gone
    if (A.fleeing) {
      if (!u.path && dist2(u.x, u.z, A.fx, A.fz) < 64) { sim.removeSquad(u); B.routed++; }
      else if (!u.path) sim.repath(u, A.fx, A.fz);
      continue;
    }
    // rout: badly hurt and pinned squads break and run
    const frac = u.m.length / A.size;
    if ((frac <= 0.34 && u.supp > 40) || frac <= 0.2 || B.phase === 'noon') {
      A.fleeing = true; A.fx = Math.max(6, Math.min(378, u.x + (B.phase === 'noon' ? 0 : 0))); A.fz = 6;
      u.order = { type: 'retreat', x: A.fx, z: A.fz }; u.target = 0; sim.repath(u, A.fx, A.fz);
      if (B.phase !== 'noon' && sim.R() < 0.5) sim.say(`${sim.unitName(F.union, u.role)} break and run!`, false);
      continue;
    }
    if (A.assault) {
      if (u.order.type === 'idle') {
        const tgt = fortTarget || (seen ? { x: seen.x, z: seen.z } : null);
        if (tgt) sim.cmdMove([u.id], tgt.x, tgt.z, true);
      }
      continue;
    }
    if (A.reserve) {
      if (!A.committed && seen && sd < 45 * 45 && sim.t > 20) { A.committed = true; sim.cmdMove([u.id], seen.x, seen.z, true); }
      if (A.committed && u.order.type === 'idle' && seen) sim.cmdMove([u.id], seen.x, seen.z, true);
      continue;
    }
    // posted defenders hold their line, return to it if drawn too far
    if (dist2(u.x, u.z, A.post.x, A.post.z) > 18 * 18 && u.order.type !== 'move') sim.cmdMove([u.id], A.post.x, A.post.z, false);
  }
  // 2.7: posted defenders go into a threatened Union fort or watchtower
  if (sim.t % 2 < dt * 1.01) for (const b of sim.buildings) {
    if (b.f !== F.union || !b.built || !sim.garDef(b)) continue;
    let room = sim.garRoom(b); for (const s of union) if (s.order.type === 'garrison' && s.order.b === b.id) room -= s.m.length;
    if (room < 3 || !(b.lastHit > sim.t - 10 || (seen && dist2(seen.x, seen.z, b.x, b.z) < 34 * 34))) continue;
    let best = null, bd = 22 * 22;
    for (const u of union) if (!u.gar && u.bai && u.bai.post && !u.bai.fleeing && u.order.type !== 'garrison' && sim.canGarrison(u, b) && u.m.length <= room) { const d = dist2(u.x, u.z, b.x, b.z); if (d < bd) { bd = d; best = u; } }
    if (best) sim.cmdGarrison([best.id], b.id);
  }
  // the Black Noon at Ashby
  if (def.noonAt && B.phase === 'fight' && sim.t >= def.noonAt) {
    B.phase = 'noon'; sim.noonDone = true;
    const H0 = sim.factions[F.hollow]; H0.active = true; H0.alive = true;
    sim.say('THE BLACK NOON. At midday the sun goes black over Ashby Crossing, and the dead claw their way up out of the battlefield. Hold the fort until the dark lifts!', true);
    sim.ev.push({ k: 'noon' });
    for (let i = 0; i < 8; i++) {
      const a = sim.R() * 6.28, d = 14 + sim.R() * 40;
      const p = sim.findSpot(ax + Math.cos(a) * d, az - 38 + Math.sin(a) * d * 0.5, 1.5);
      const s = sim.spawnSquad(F.hollow, i % 5 === 4 ? 'hound' : i % 7 === 6 ? 'wailer' : 'ghoul', p.x, p.z);
      s.bai = { hollow: true };
      sim.ev.push({ k: 'rise', x: p.x, z: p.z });
    }
  }
  if (B.phase === 'noon' && !B.noonMen) B.noonMen = mine.reduce((a, s) => a + s.m.length, 0);
  if (B.phase === 'noon') {
    // the dead go for whoever is nearest
    const hol = sim.squads.filter(s => s.f === F.hollow);
    for (const h of hol) if (h.order.type === 'idle') {
      let best = null, bd = 1e12;
      for (const s of sim.squads) if (s.f !== F.hollow) { const d = dist2(s.x, s.z, h.x, h.z); if (d < bd) { bd = d; best = s; } }
      if (best) sim.cmdMove([h.id], best.x, best.z, true);
    }
    if (sim.t > def.noonAt + 12 && hol.length < 10 && sim.R() < 0.3) {
      const a = sim.R() * 6.28; const p = sim.findSpot(ax + Math.cos(a) * 45, az + Math.sin(a) * 45, 1.5);
      const s = sim.spawnSquad(F.hollow, sim.R() < 0.7 ? 'ghoul' : 'hound', p.x, p.z); sim.ev.push({ k: 'rise', x: p.x, z: p.z });
    }
  }
  // objectives
  const pendingWaves = B.waveI < def.waves.length;
  if (!mine.length && !(def.type === 'survive' && B.phase === 'noon')) return finish(sim, 'lose', 'Your army has been destroyed.');
  if (def.type === 'rout' && !union.length && !pendingWaves) return finish(sim, 'win', 'The Union column is routed from Tallow Creek.');
  if (def.type === 'destroy') {
    const fort = sim.buildings.find(b => b.f === F.union && b.type === 'fort');
    if (!fort) { for (const u of union) if (u.bai) u.bai.size = 99; return finish(sim, 'win', "The fort on Harlan's Ridge falls. The Union pulls back north."); }
  }
  if (def.type === 'survive') {
    if (!fortTarget) return finish(sim, 'lose', 'Fort Ashby has fallen.');
    if (sim.t >= def.duration) return finish(sim, 'win', 'Neither army can fight the dead. Both sides flee the field, and the war as anyone knew it is over.');
  }
}

function finish(sim, result, text) {
  const B = sim.battle; B.phase = 'done';
  B.endMen = sim.squads.filter(s => s.f === F.compact && !ROLES[s.role].worker).reduce((a, s) => a + s.m.length, 0);
  sim.say(text, true);
  sim.end(result, 'battle');
  sim.outcome.text = text;
}
