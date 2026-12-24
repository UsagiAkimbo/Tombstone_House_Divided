import { Sim } from '../src/sim.js';
import { runAIs } from '../src/ai.js';
const s = new Sim({ seed: 3, noon: 480 }); s.init(); s.autoPlayer = true; s.aiHook = runAIs;
const orig = s.destroyBuilding.bind(s);
s.destroyBuilding = (b, src) => { if (['townhall','rift','fort'].includes(b.type)) console.log((s.t/60).toFixed(1), 'destroyed', b.type, 'of', s.factions[b.f].key, 'by', src ? s.factions[src.f].key + ':' + src.role : '-'); return orig(b, src); };
const om = s.cmdMove.bind(s);
while (s.t < 16*60) { s.step(0.05); s.ev.length = 0; }
for (const f of s.factions.slice(0,5)) console.log(f.key, 'kills', f.stats.kills, 'lost', f.stats.lost, 'attacking', JSON.stringify(f.ai.attacking||null));
