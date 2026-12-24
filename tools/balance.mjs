// Balance probe for an opening battle: several player strategies x carried-over army sizes x seeds.
import { Sim } from '../src/sim.js';
import { F, ROLES } from '../src/data.js';
const battle = +(process.argv[2] || 1), seeds = +(process.argv[3] || 8);
const R = (role, n) => ({ role, n });
const ROSTERS = {
  full: [R('line', 6), R('line', 6), R('line', 6), R('line', 6), R('sharp', 3), R('cav', 4), R('art', 1), R('healer', 2)],
  typical: [R('line', 6), R('line', 6), R('line', 4), R('sharp', 3), R('art', 1), R('healer', 2)],
  weak: [R('line', 6), R('line', 2), R('sharp', 2), R('art', 1)],
};
function bot(sim, strat) {
  const mine = sim.squads.filter(s => s.f === F.compact && !ROLES[s.role].worker);
  const en = sim.squads.filter(s => s.f !== F.compact);
  const fort = sim.buildings.find(x => x.f === F.union && x.type === 'fort');
  const near = (s) => { let b = null, bd = 1e12; for (const e of en) { const d = (e.x - s.x) ** 2 + (e.z - s.z) ** 2; if (d < bd) { bd = d; b = e; } } return b; };
  const arts = mine.filter(s => s.role === 'art');
  for (const s of mine) {
    if (s.order.type !== 'idle') continue;
    if (s.role === 'healer') { const fr = mine.find(q => q !== s && q.role === 'line'); if (fr) sim.cmdMove([s.id], fr.x, fr.z + 4, false); continue; }
    const b = near(s);
    if (strat === 'rush') { if (b) sim.cmdMove([s.id], b.x, b.z, true); else if (fort) sim.cmdAttack([s.id], fort.id); continue; }
    if (strat === 'bot') { if (fort && s.role === 'art') sim.cmdAttack([s.id], fort.id); else if (b) sim.cmdMove([s.id], b.x, b.z, true); else if (fort) sim.cmdAttack([s.id], fort.id); continue; }
    // smart: guns shell the fort, everyone else screens the guns and fights what comes to them
    if (s.role === 'art') { if (fort) sim.cmdAttack([s.id], fort.id); continue; }
    const g = arts[0] || s;
    const d = b ? Math.hypot(b.x - g.x, b.z - g.z) : 1e9;
    if (b && d < 26) sim.cmdMove([s.id], b.x, b.z, true);
    else if (!arts.length && fort) sim.cmdAttack([s.id], fort.id);
    else if (Math.hypot(s.x - g.x, s.z - (g.z - 6)) > 10) sim.cmdMove([s.id], g.x + ((s.id % 5) - 2) * 5, g.z - 6, false);
  }
}
const out = {};
for (const rk of Object.keys(ROSTERS)) for (const strat of ['rush', 'bot', 'smart']) {
  let wins = 0, men = 0, tw = 0;
  for (let sd = 1; sd <= seeds; sd++) {
    const sim = new Sim({ seed: sd * 7 + 1, battle, roster: ROSTERS[rk].map(x => ({ ...x })) }); sim.init();
    while (!sim.outcome && sim.t < 900) { if (Math.round(sim.t * 10) % 30 === 0) bot(sim, strat); sim.step(0.1); sim.ev.length = 0; }
    const w = sim.outcome && sim.outcome.result === 'win'; if (w) { wins++; men += sim.battle.endMen / sim.battle.startMen; tw += sim.t; }
  }
  out[rk + '/' + strat] = `${wins}/${seeds} wins` + (wins ? `, keep ${(100 * men / wins).toFixed(0)}% of men, ${(tw / wins).toFixed(0)}s` : '');
  console.log(rk.padEnd(8), strat.padEnd(6), out[rk + '/' + strat]);
}
