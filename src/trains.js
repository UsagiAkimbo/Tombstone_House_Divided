// 3.8 Free Play: the scientific victory as a race to run a train (Civ's spaceship, this world's way). Research Railroads
// and lay track; research Steel Rails and re-lay it as heavy rail (Locomotive Works re-lay your light track stretch by
// stretch, and new track goes down heavy); research Lodestar Locomotives; build Locomotive Works and there build the
// through train. It leaves from one edge of the map along your heavy line and wins when it reaches the other edge, the
// way the map size asks (State: north-south or east-west; Region: north-south; Nation: east-west). Everyone is warned when
// a train leaves. A broken stretch ahead stops it; if the line is not mended within WRECK_T seconds the train is lost.
// The computer powers play the same game (src/ai.js aiRail).
import { BUILDINGS } from './data.js';
import { W, H } from './map.js';
import { RAIL_LINK, RAIL_EDGE, railDirs } from './fpvictory.js';

export const TRAIN_COST = { wood: 400, silver: 600, glass: 250 }, TRAIN_TIME = 60, TRAIN_SPEED = 4.2, WRECK_T = 45;
export const HEAVY_EXTRA = 1.5, RELAY_EVERY = 1.2, RELAY_COST = { wood: 8, silver: 6 }, RELAY_R = 260;
export const TRAIN_TECHS = ['rails', 'steelrail', 'lodestar'];

// one joined path of finished track from one edge to the other, as a list of stretch ids in order. heavyOnly: heavy rail.
export function railPath(sim, f, dir, heavyOnly) {
  const segs = sim.buildings.filter(b => b.f === f && b.type === 'rail' && b.built && (!heavyOnly || b.heavy));
  const n = segs.length; if (!n) return null;
  const CS = RAIL_LINK, cols = Math.ceil(W / CS) + 1, grid = new Map(), L2 = RAIL_LINK * RAIL_LINK;
  segs.forEach((b, i) => { const k = Math.floor(b.z / CS) * cols + Math.floor(b.x / CS); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const at0 = (b) => dir === 'ns' ? b.z <= RAIL_EDGE : b.x <= RAIL_EDGE, at1 = (b) => dir === 'ns' ? b.z >= H - RAIL_EDGE : b.x >= W - RAIL_EDGE;
  const prev = new Int32Array(n).fill(-2), q = [];
  for (let i = 0; i < n; i++) if (at0(segs[i])) { prev[i] = -1; q.push(i); }
  let end = -1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], b = segs[i]; if (at1(b)) { end = i; break; }
    const ci = Math.floor(b.x / CS), cj = Math.floor(b.z / CS);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const j of grid.get((cj + dj) * cols + ci + di) || []) {
      if (prev[j] !== -2) continue; const o = segs[j];
      if ((o.x - b.x) ** 2 + (o.z - b.z) ** 2 <= L2) { prev[j] = i; q.push(j); }
    }
  }
  if (end < 0) return null;
  const out = []; for (let i = end; i >= 0; i = prev[i]) out.push(segs[i].id);
  return out.reverse();
}
export function trainPath(sim, f) { for (const d of railDirs(sim.fp.size)) { const p = railPath(sim, f, d, true); if (p) return { dir: d, ids: p }; } return null; }

// what still stands in the way of f's through train: [[text, done], ...]
export function trainReqs(sim, f) {
  const fc = sim.factions[f], T = fc.techs, rb = f === sim.player ? sim.railBest : null;
  const works = sim.buildings.some(b => b.f === f && b.type === 'loco' && b.built);
  const hp = sim.heavyBest && f === sim.player ? sim.heavyBest : null;
  return [
    ['Research Railroads', !!T.rails],
    ['Research Steel Rails', !!T.steelrail],
    ['Research Lodestar Locomotives', !!T.lodestar],
    ['Build Locomotive Works', works],
    [`Heavy rail from edge to edge${hp ? ` (${hp.done ? 'joined' : `longest ${Math.round(hp.best * 100)}%`})` : ''}`, f === sim.player ? !!(hp && hp.done) : !!trainPath(sim, f)],
  ];
}
export function trainCost(sim, f) { const m = sim.factions[f].mon === 'AL' ? 0.6 : 1, o = {}; for (const k in TRAIN_COST) o[k] = Math.round(TRAIN_COST[k] * m); return o; } // 3.9 Tannehill Furnace
export function trainOf(sim, f) { return (sim.trains || []).find(t => t.f === f && !t.gone) || null; }
export function cmdBuildTrain(sim, f, bid) {
  if (!sim.fp) return 'Only in Free Play';
  const b = sim.bById.get(bid); if (!b || b.f !== f || b.type !== 'loco' || !b.built) return 'Use your Locomotive Works';
  const fc = sim.factions[f];
  if (!fc.techs.lodestar) return 'Research Lodestar Locomotives first';
  if (trainOf(sim, f) || sim.buildings.some(o => o.f === f && o.trainBuild)) return 'Your through train is already on its way';
  const p = trainPath(sim, f); if (!p) return 'Lay heavy rail from edge to edge first';
  const tc = trainCost(sim, f); if (!sim.canAfford(f, tc)) return 'Not enough resources';
  sim.pay(f, tc); b.trainBuild = { t: 0, time: TRAIN_TIME, cost: tc };
  if (f === sim.player) sim.say('The locomotive is being built. It leaves when it is ready, if the heavy line still runs edge to edge.', true);
  else sim.say(`Warning: ${fc.name} is building a through train at its Locomotive Works.`, true);
  sim.ev.push({ k: 'trainBuild', f });
  return null;
}
function depart(sim, b) {
  const f = b.f, fc = sim.factions[f], p = trainPath(sim, f);
  if (!p) { sim.refund(f, (b.trainBuild0 && b.trainBuild0.cost) || TRAIN_COST); if (f === sim.player) sim.say('The through train could not leave: your heavy line no longer runs edge to edge. It waits at the Works (paid back).', true); return; }
  const t = { id: sim.nextId++, f, ids: p.ids, dir: p.dir, i: 0, t0: sim.t, i0: 0, state: 'run', stopT: 0 };
  (sim.trains || (sim.trains = [])).push(t);
  const from = p.dir === 'ns' ? 'the north edge' : 'the east edge', to = p.dir === 'ns' ? 'the south edge' : 'the west edge';
  const eta = Math.round((p.ids.length - 1) * 2.8 / TRAIN_SPEED);
  if (f === sim.player) sim.say(`Your through train leaves ${from} for ${to}: about ${eta} s if the line holds. Guard the track.`, true);
  else sim.say(`Warning: ${fc.name}'s through train has left ${from} for ${to} (about ${eta} s). Break its track to stop it: shell it, or attack a stretch with troops.`, true);
  sim.ev.push({ k: 'train', f, state: 'run' });
}
// where a train is now (for drawing): position along its path, interpolated between stretches
export function trainPos(sim, t, back = 0) {
  const i = Math.max(0, trainIndex(sim, t) - back / 2.8);
  const i0 = Math.floor(i), a = sim.bById.get(t.ids[Math.min(i0, t.ids.length - 1)]), c = sim.bById.get(t.ids[Math.min(i0 + 1, t.ids.length - 1)]) || a;
  if (!a) return null; const fr = i - i0;
  return { x: a.x + (c.x - a.x) * fr, z: a.z + (c.z - a.z) * fr, yaw: Math.atan2(-(c.z - a.z), c.x - a.x) || -a.lineRot || 0 };
}
export function trainIndex(sim, t) { return t.state === 'run' ? Math.min(t.ids.length - 1, t.i0 + (sim.t - t.t0) * TRAIN_SPEED / 2.8) : t.i; }
const segOk = (sim, f, id) => { const s = sim.bById.get(id); return !!s && s.built && s.f === f && s.hp > 0; };
// once a second
export function trainTick(sim, dt) {
  // the Works: build trains, re-lay light track as heavy rail
  for (const b of sim.buildings) {
    if (b.type !== 'loco' || !b.built) continue;
    if (b.trainBuild) { b.trainBuild.t += dt * (b.f === sim.player ? 1 : sim.diff.gather); if (b.trainBuild.t >= b.trainBuild.time) { b.trainBuild0 = b.trainBuild; b.trainBuild = null; depart(sim, b); } }
    const fc = sim.factions[b.f]; if (!fc.techs.steelrail || b.relay === false) continue;
    b.relayT = (b.relayT || 0) + dt;
    while (b.relayT >= RELAY_EVERY) {
      b.relayT -= RELAY_EVERY;
      const c = relayCost(sim, b.f); if (!sim.canAfford(b.f, c)) { b.relayT = 0; break; }
      let best = null, bd = Infinity;
      for (const s of sim.buildings) if (s.f === b.f && s.type === 'rail' && s.built && !s.heavy) { const d = (s.x - b.x) ** 2 + (s.z - b.z) ** 2; if (d < bd) { bd = d; best = s; } }
      if (!best) { b.relayT = 0; break; }
      sim.pay(b.f, c); best.heavy = true; best.max = Math.round(BUILDINGS.rail.hp * 1.6); best.hp = best.max;
      sim.ev.push({ k: 'relay', id: best.id });
    }
  }
  for (const t of sim.trains || []) {
    if (t.gone) continue;
    const i = trainIndex(sim, t);
    if (t.state === 'run') {
      // look ahead: the stretch it is on and the next three
      let bad = -1; for (let k = Math.floor(i); k <= Math.min(t.ids.length - 1, Math.floor(i) + 3); k++) if (!segOk(sim, t.f, t.ids[k])) { bad = k; break; }
      if (bad >= 0) { t.i = Math.max(0, Math.min(i, bad - 1)); t.state = 'stop'; t.stopT = 0; t.badAt = bad;
        sim.say(t.f === sim.player ? `Your through train has stopped: the track ahead is broken. Mend it within ${WRECK_T} s or the train is lost.` : `${sim.factions[t.f].name}'s through train has stopped at broken track.`, true);
        sim.ev.push({ k: 'train', f: t.f, state: 'stop' }); continue; }
      if (i >= t.ids.length - 1) {
        t.gone = true; t.arrived = true; t.i = t.ids.length - 1;
        const fc = sim.factions[t.f];
        sim.say(`${fc.name}'s through train has crossed the map!`, true);
        sim.ev.push({ k: 'train', f: t.f, state: 'arrived' });
        sim.end(t.f === sim.player || fc.joined === sim.player ? 'win' : 'lose', 'science', t.f);
      }
    } else if (t.state === 'stop') {
      t.stopT += dt;
      // mended: the same path, or a new heavy path that still has the train's stretch on it
      let ok = true; for (let k = Math.floor(t.i); k < Math.min(t.ids.length, Math.floor(t.i) + 4); k++) if (!segOk(sim, t.f, t.ids[k])) { ok = false; break; }
      if (!ok) { // a new heavy line may route round the break
        const p = trainPath(sim, t.f), here = t.ids[Math.floor(t.i)], j = p ? p.ids.indexOf(here) : -1;
        if (p && j >= 0 && p.dir === t.dir) { t.ids = p.ids; t.i = j; ok = true; }
      }
      if (ok) { t.state = 'run'; t.i0 = t.i; t.t0 = sim.t; sim.say(t.f === sim.player ? 'The line is mended: your train moves on.' : `${sim.factions[t.f].name}'s train moves on.`, t.f === sim.player); sim.ev.push({ k: 'train', f: t.f, state: 'run' }); }
      else if (t.stopT >= WRECK_T) { t.gone = true; sim.say(t.f === sim.player ? 'Your through train is lost: the line stayed broken. Build another at the Locomotive Works.' : `${sim.factions[t.f].name}'s through train is lost.`, true); sim.ev.push({ k: 'train', f: t.f, state: 'lost' }); }
    }
  }
  if (sim.trains && sim.trains.length > 8) sim.trains = sim.trains.filter(t => !t.gone);
}
export function relayCost(sim, f) { const m = (sim.factions[f].techs.shovels ? 0.75 : 1) * (sim.factions[f].mon === 'AL' ? 0.6 : 1); return { wood: Math.round(RELAY_COST.wood * m), silver: Math.round(RELAY_COST.silver * m) }; }
// the player's heavy line, for the Victory panel (railNet's measure, heavy stretches only)
export function heavyBest(sim, f) {
  const segs = sim.buildings.filter(b => b.f === f && b.type === 'rail' && b.built && b.heavy);
  const p = trainPath(sim, f); if (p) return { done: p.dir, best: 1, segs: segs.length };
  // longest span of any heavy stretch set along the wanted directions (rough, for the panel)
  let best = 0; for (const d of railDirs(sim.fp.size)) { const vals = segs.map(b => d === 'ns' ? b.z : b.x); if (vals.length) best = Math.max(best, Math.min(1, (Math.max(...vals) - Math.min(...vals)) / ((d === 'ns' ? H : W) - 2 * RAIL_EDGE))); }
  return { done: null, best, segs: segs.length };
}
