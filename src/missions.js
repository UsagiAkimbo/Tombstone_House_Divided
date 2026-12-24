// Campaign missions after the Black Noon (2.0). Mission 1 is Homecoming: your plantation in Mississippi (3.0; Georgia before) is your first
// settlement (AoE-style); the neighbouring plantations are the rival powers; the Hollow raid everyone in place of barbarians.
// Combat stays the game's Defilade-style squad fighting. A mission profile renames the six faction slots and switches
// off the war-between-the-states rules (Union resolve, nation traits) that only belong to the continent-wide game.
import { FACTIONS } from './data.js';

export const MISSIONS = {
  homecoming: {
    n: 1, name: 'Homecoming', place: 'Mississippi', year: 'Spring 1863', map: 'georgia', geo: 'MS',
    goal: 'Make Magnolia Hall a settlement again. Bring every rival plantation to heel and keep the dead out.',
    story: [
      { title: 'After the Black Noon', text: 'The sun went black over Ashby Crossing and the war ended in an afternoon. Neither army could fight the dead. The Compact\'s regiments broke apart on the roads home.' },
      { title: 'The road to Mississippi', text: 'You turn south-west for home, for Magnolia Hall on the Mississippi. Your soldiers follow. Some out of loyalty, more out of fear: out here, with the dead walking, a commander and a roof are all that stand between them and the dark.' },
      { title: 'Magnolia Hall', text: 'The Freedom Decree was forced through at the Black Noon. The people who worked these fields in bondage are free by law, and those who stay now work for wages and a share. The neighbouring plantations, Briar Hollow, Cypress Bend, Sunderland and Black Oak, are arming too. Each means to rule the county. And the dead are stirring in the swamps.' },
    ],
    neutral: 'Crossroads Towns',
    raidGrace: 300,      // seconds before the first Hollow raid: time to rebuild, as before AoE's first barbarian raid
    factions: [
      { name: 'Magnolia Hall', short: 'Magnolia Hall', leader: 'You, home from Ashby Crossing', banner: 'A white magnolia on crimson, edged in gold',
        trait: 'Your plantation and first settlement. The soldiers who followed you home are its garrison. The Freedom Decree is law here, so Conjurers of the Crossroads Order can join you.' },
      { name: 'Briar Hollow', short: 'Briar Hollow', leader: 'Colonel Josiah Pell', banner: 'A blue briar rose',
        trait: 'A rival plantation upriver. Pell kept two companies of his old regiment and drills them every morning.' },
      { name: 'Cypress Bend', short: 'Cypress Bend', leader: 'Madame Celeste Delacroix', banner: 'A green cypress on white',
        trait: 'A rival plantation at the edge of the swamp. Delacroix trades with everyone and trusts no one.', aggr: 0.8 },
      { name: 'Sunderland', short: 'Sunderland', leader: 'Judge Amos Sunderland', banner: 'Orange scales of justice',
        trait: 'A rival plantation on the red hills. The Judge holds the county court and means to hold the county.' },
      { name: 'Black Oak', short: 'Black Oak', leader: 'Captain Lucius Vane', banner: 'A black oak on grey',
        trait: 'A rival plantation taken over by Vane\'s deserters. They raid more than they farm.', aggr: 1.25 },
      { name: 'The Hollow', short: 'Hollow', leader: 'The Gaunt Choir', banner: 'None. Only a cold violet glow.',
        trait: 'The restless dead. They gather at their Rifts and raid every settlement in the county. Seal every Rift to banish them.' },
    ],
  },
};

// faction display info for a sim: the base faction, overlaid with the mission's names when a mission is running
export function factionDef(sim, f) {
  if (sim && sim.roster) { const d = sim.roster[f]; if (!d) return null; return Object.assign({ key: d.key, kind: d.role === 'hollow' ? 'hollow' : 'civ' }, d); }
  const base = FACTIONS[f]; if (!base) return null;
  const M = sim && sim.mission; const o = M && M.factions[f];
  return o ? Object.assign({}, base, o) : base;
}
