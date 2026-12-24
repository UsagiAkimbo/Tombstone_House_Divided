// 3.9 Free Play: a great monument for each of the eleven Southern states (Blender: art/buildings/scripts/works39.py).
// Only a power of that state (you, a rival plantation of your state, or Outsiders from it) can raise it, and only once in
// a game: the first to finish it keeps it, and anyone else's half-built one comes down (half the cost back). Each gives
// its owner one lasting gift, read by the sim where that part of the game is worked out (see `mon`).
export const MONUMENTS = {
  MS: { name: 'Natchez Landing', gift: 'Farms bring in 15% more food and the river trade brings 3 food a second.' },
  AL: { name: 'Tannehill Furnace', gift: 'Track, heavy re-laying and the through train cost 40% less.' },
  GA: { name: 'Augusta Powder Works', gift: 'Artillery and gun teams hit 15% harder and cost 15% less.' },
  FL: { name: 'Fort Jefferson', gift: 'Your forts, watchtowers and stockades are half as strong again, and men inside them take 25% less harm.' },
  SC: { name: 'Charleston Exchange', gift: '25% more influence, and markets trade 25% better.' },
  NC: { name: 'Cape Hatteras Light', gift: 'All your troops see 15% further.' },
  TN: { name: 'Tennessee State Capitol', gift: 'Conventions cost half the influence, and 1 influence a second.' },
  VA: { name: 'Rotunda of the Old Dominion', gift: '3 research a second, and great scientists come 25% sooner.' },
  LA: { name: 'St. Louis Cathedral', gift: 'Renown builds 50% faster in every pool, and half an influence a second.' },
  AR: { name: 'Hot Springs Bathhouses', gift: 'Your squads mend 0.6 health a man each second in your own land, out of fire.' },
  TX: { name: 'The Alamo', gift: 'Your squads shake off suppression 40% faster; line infantry are 10% tougher.' },
};
export const MON_HP = { fort: 1.5, tower: 1.5, stockade: 1.5 };
// the monument a power holds (its state's key), or null. Free Play only.
export const mon = (sim, f) => sim.fp && f >= 0 && sim.factions[f] ? sim.factions[f].mon || null : null;
export const monState = (sim, f) => { const d = sim.fp && sim.roster && sim.roster[f]; return d && MONUMENTS[d.state] && ['player', 'rival', 'outsider'].includes(d.role) ? d.state : null; };
export function monumentOk(sim, f) {
  const st = monState(sim, f); if (!st) return 'Only the Southern states raise monuments';
  const done = sim.buildings.find(b => b.type === 'monument' && b.built && b.mst === st);
  if (done) return `${MONUMENTS[st].name} already stands (${done.f === f ? 'yours' : sim.factions[done.f].name + '\'s'})`;
  if (sim.buildings.some(b => b.type === 'monument' && b.f === f)) return 'You are already raising it';
  return null;
}
export function monumentDone(sim, b) {
  const st = b.mst, M = MONUMENTS[st], fc = sim.factions[b.f]; fc.mon = st;
  sim.say(b.f === sim.player ? `${M.name} is finished: ${M.gift}` : `${fc.name} has raised ${M.name}.`, true);
  sim.ev.push({ k: 'monument', f: b.f, st });
  for (const o of sim.buildings.slice()) if (o !== b && o.type === 'monument' && o.mst === st && !o.built) {
    sim.refund(o.f, sim.bcost(o.f, 'monument'), 0.5);
    if (o.f === sim.player) sim.say(`${fc.name} finished ${M.name} first. Your works come down; half the cost comes back.`, true);
    sim.destroyBuilding(o, null);
  }
  for (const o of sim.buildings) if (o.f === b.f && MON_HP[o.type] && st === 'FL' && !o.flx) { o.flx = true; o.max *= MON_HP[o.type]; o.hp *= MON_HP[o.type]; }
}
