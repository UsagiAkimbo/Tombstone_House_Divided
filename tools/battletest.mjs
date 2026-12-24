import { Sim } from '../src/sim.js';
import { rosterOf } from '../src/campaign.js';
import { F, ROLES } from '../src/data.js';
let roster = null;
for (let b = 0; b < 3; b++) {
  const sim = new Sim({ seed: +(process.argv[2] || 3), battle: b, roster });
  sim.init();
  const t0 = Date.now(); let maxStep = 0;
  console.log(`Battle ${b}: player squads ${sim.squads.filter(s => s.f === F.compact).length}, men ${sim.battle.startMen}, union ${sim.squads.filter(s => s.f === F.union).length}`);
  while (!sim.outcome && sim.t < 900) {
    // crude player bot: attack-move toward nearest enemy each 5s; in survive mode hold near fort
    if (Math.floor(sim.t * 10) % 50 === 0) {
      const mine = sim.squads.filter(s => s.f === F.compact && !ROLES[s.role].worker);
      const en = sim.squads.filter(s => s.f !== F.compact);
      const fort = sim.buildings.find(x => x.f === F.union && x.type === 'fort');
      for (const s of mine) {
        if (sim.battle.def.type === 'survive') { if (s.order.type === 'idle' && Math.hypot(s.x - sim.battle.fortPos.x, s.z - sim.battle.fortPos.z) > 14) sim.cmdMove([s.id], sim.battle.fortPos.x, sim.battle.fortPos.z - 8, true); continue; }
        if (s.order.type !== 'idle') continue;
        if (s.role === 'healer') { const fr = mine.find(q => q !== s && q.role === 'line'); if (fr) sim.cmdMove([s.id], fr.x, fr.z + 4, false); continue; }
        let best = null, bd = 1e12; for (const e of en) { const d = (e.x - s.x) ** 2 + (e.z - s.z) ** 2; if (d < bd) { bd = d; best = e; } }
        if (fort && s.role === 'art') sim.cmdAttack([s.id], fort.id);
        else if (best) sim.cmdMove([s.id], best.x, best.z, true);
        else if (fort) sim.cmdAttack([s.id], fort.id);
      }
    }
    const a = performance.now(); sim.step(0.1); maxStep = Math.max(maxStep, performance.now() - a);
    sim.ev.length = 0;
  }
  console.log(`  result ${sim.outcome && sim.outcome.result} at ${sim.t.toFixed(0)}s, men left ${sim.battle.endMen}/${sim.battle.startMen}, routed ${sim.battle.routed}, noonMen ${sim.battle.noonMen}, union left ${sim.squads.filter(s => s.f === F.union).length}, maxStep ${maxStep.toFixed(1)}ms, ${Date.now() - t0}ms; clock ${sim.clock().toFixed(2)}`);
  console.log('  msgs:', sim.msgs.slice(-3).map(m => m.text || m).join(' | '));
  const json = sim.serialize(); const r = Sim.load(json); console.log('  reload ok', r.battle.phase, r.squads.length);
  if (sim.outcome && sim.outcome.result === 'win') roster = rosterOf(sim);
  console.log('  roster', JSON.stringify(roster && roster.map(r => r.role + ':' + r.n)));
}
const sb = new Sim({ seed: 3, campaign: true, noon: 20, carry: roster }); sb.init();
for (let i = 0; i < 3000; i++) sb.step(0.1);
console.log('sandbox t', sb.t.toFixed(0), 'noon', sb.noonDone, 'accord', sb.factions[F.compact].accord, 'player squads', sb.squads.filter(s => s.f === F.compact).length, 'hollow', sb.squads.filter(s => s.f === F.hollow).length, 'clock', sb.clock().toFixed(1));
