import { Sim } from '../src/sim.js';
import { runAIs } from '../src/ai.js';
const seed = +process.argv[2] || 3, mins = +process.argv[3] || 30;
const s = new Sim({ seed, noon: 480 }); s.init(); s.autoPlayer = true; s.aiHook = runAIs;
let t0 = Date.now(), maxStep = 0, lastMin = -1;
while (s.t < mins * 60 && !s.outcome) {
  const a = performance.now(); s.step(0.05); const d = performance.now() - a; if (d > maxStep) maxStep = d;
  s.ev.length = 0;
  const m = Math.floor(s.t / 60);
  if (m !== lastMin && m % 3 === 0) { lastMin = m;
    const row = s.factions.slice(0,6).map(f => `${f.key.slice(0,4)}:${f.alive?'':'X'}e${f.era} sq${s.squads.filter(q=>q.f===f.i).length} b${s.buildings.filter(b=>b.f===f.i).length} r${s.regions.filter(r=>r.owner===f.i).length} f${f.res.food|0}/${f.res.wood|0}/${f.res.silver|0}/${f.res.glass|0} i${f.influence|0}${f.joined>=0?' J'+f.joined:''}`);
    console.log(`t=${m}m`, row.join(' | '), 'U-res', s.factions[1].resolve.toFixed(0));
  }
  for (const q of s.squads) for (const mm of q.m) if (!isFinite(mm.x) || !isFinite(mm.hp)) { console.log('NaN!', q.role); process.exit(1); }
}
console.log('outcome', s.outcome, 'wall', Date.now() - t0, 'ms; max step', maxStep.toFixed(1), 'ms');
console.log(s.msgs.filter(m=>m.important).slice(-12).map(m=>`${(m.t/60).toFixed(1)} ${m.text}`).join('\n'));
const sv = s.serialize(); console.log('save bytes', sv.length);
const l = Sim.load(sv); for (let i=0;i<100;i++) l.step(0.05); console.log('reload ok', l.squads.length, l.t.toFixed(1));
