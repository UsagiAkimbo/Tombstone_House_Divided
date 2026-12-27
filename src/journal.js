// Field journal (2.6): a parchment notebook of terrain and fieldcraft entries, opened by Shift+Click on a terrain object
// (LT+A on a controller), from the Help panel, or with J. Replaces 2.4's on-screen cover marks and squad shields: the
// detail is here for players who want it and costs nothing to those who don't. Bookmark tabs group the entries.
// Every number in an entry comes from the rules in sim.js, so the journal can't drift from the game.
import { PROP_COVER, COVER_MUL, DIG_TIME, AUTO_DIG, SETTLE, SPOT_FRAC, PIT, CRATER, LOG, BERM_NAV, BERM_SHELL, BERM_SMALL } from './sim.js';
import { ROLES, BIOMES, BUILDINGS } from './data.js';
import { GARRISON, POST_KIND, REPOST_TIME, POST_EVERY, SHELL_NEAR, SPILL, SPILL_DMG, EJECT_DMG, MAG_HP, MAG_CHANCE, MAG_DMG, SENTRY_DMG } from './garrison.js';
import { CELL } from './map.js';
import { ic } from './icons.js';

const $ = (s) => document.querySelector(s);
const pct = (m) => `${Math.round((1 - m) * 100)}%`;              // hits saved by a cover multiplier
const HEAVY = pct(COVER_MUL[2]), LIGHT = pct(COVER_MUL[1]);
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
// sim x runs east, z runs south (the minimap draws z downward)
const compass = (x, z) => COMPASS[(Math.round(((Math.atan2(x, -z) * 180 / Math.PI) + 360) % 360 / 45)) % 8];
const SPOT = Math.round(SPOT_FRAC * 100);
const PROP_KEY = { 0: 'fence', 1: 'wall', 2: 'boulder', [PIT]: 'pit', [CRATER]: 'crater', [LOG]: 'log' };
const PROP_HP = { 0: 1, 1: 3, [PIT]: 3, [LOG]: 2 };

// Tabs (the bookmarks) and their entries. facts: short lines set out as a ledger; body: the journal's own words.
export const TABS = [
  { id: 'cover', name: 'Cover', color: '#8a2a22', entries: [
    { id: 'wall', icon: 'wall', title: 'Stone wall', body: 'Fieldstone laid dry, waist high. The best friend a rifleman has, but only on the side the enemy is on.',
      facts: [['Protects', `heavy: ${HEAVY} fewer hits`], ['Faces', 'both ways, against fire from across it'], ['From the side', 'light'], ['From behind', 'none'], ['Shells', `the first close hit knocks a gap in it (it still covers in full); it falls after ${PROP_HP[1]}`], ['Moving', 'men climb over it']] },
    { id: 'fence', icon: 'fence', title: 'Worm fence', body: 'Split rails stacked in a zigzag, staked at the corners. Rails stop little, but a man lying behind them is harder to pick out.',
      facts: [['Protects', `light: ${LIGHT} fewer hits`], ['Faces', 'both ways, against fire from across it'], ['From behind', 'none'], ['Shells', 'one close hit knocks it down'], ['Moving', 'men climb over it']] },
    { id: 'boulder', icon: 'boulder', title: 'Boulder', body: 'Old rock that the plough goes round. Men crouch on the far side of it from the enemy.',
      facts: [['Protects', `heavy: ${HEAVY} fewer hits`], ['Faces', 'away from the rock, for about 3 m round it'], ['From behind', 'none'], ['Shells', 'cannot be broken'], ['Moving', 'blocks the way']] },
    { id: 'woods', icon: 'tree', title: 'Woods', body: 'Trunks and brush on every side. Poor cover, but cover all round, and the best place to hide.',
      facts: [['Protects', `light: ${LIGHT} fewer hits, from every side`], ['Moving', 'slow going, about 60% speed'], ['Shells', 'can knock a tree flat into a log'], ['Hiding', 'good'], ['Timber', 'settlers can cut it']] },
    { id: 'building', icon: 'house', title: 'Building walls', body: 'A house, a barn or a mill is a wall as good as any. Men pressed against it are safe from fire on its other side.',
      facts: [['Protects', `heavy: ${HEAVY} fewer hits`], ['Faces', 'toward the building, for 2 m round it'], ['From behind', 'none'], ['Lasts', 'until the building falls']] },
    { id: 'ore', icon: 'silver', title: 'Ore outcrop', body: 'Silver and moonglass come out of the ground in heaps of rock. They shelter men like a boulder until they are mined out.',
      facts: [['Protects', `heavy: ${HEAVY} fewer hits`], ['Faces', 'away from the outcrop, for about 3 m round it'], ['Moving', 'blocks the way'], ['Lasts', 'until it is mined out']] },
    { id: 'pit', icon: 'dig', title: 'Rifle pit', body: 'A scrape in the red clay with the dirt thrown up in front. Any squad can use one, ours or theirs.',
      facts: [['Protects', `heavy from the front, light from behind`], ['Faces', 'the way it was dug: toward the enemy'], ['Digging', `${DIG_TIME} s, half speed under heavy fire`], ['By itself', `a squad on Hold in the open digs in after ${AUTO_DIG} s`], ['Who digs', 'line infantry, sharpshooters and gun teams'], ['Shells', `cave it in after ${PROP_HP[PIT]} close hits`]] },
    { id: 'crater', icon: 'crater', title: 'Shell crater', body: 'Where a shell lands it leaves a bowl of scorched dirt. A man in it is low on every side.',
      facts: [['Protects', `light: ${LIGHT} fewer hits, from every side`], ['Made by', 'artillery and walkers, not by fists or hexes'], ['Lasts', 'the whole battle']] },
    { id: 'log', icon: 'log', title: 'Fallen log', body: 'A tree knocked flat by a shell, lying away from the blast. It covers like a fence along its length.',
      facts: [['Protects', `light: ${LIGHT} fewer hits`], ['Faces', 'both ways, against fire from across it'], ['From behind', 'none'], ['Shells', `splinter it after ${PROP_HP[LOG]} close hits`]] },
  ] },
  { id: 'ground', name: 'Ground', color: '#3a5a2a', entries: [
    { id: 'open', icon: 'field', title: 'Open field', body: 'Cotton rows, pasture, bare clay. Nothing stops a ball here.',
      facts: [['Protects', 'nothing'], ['Moving men', 'are hit 12% less often, and get no cover'], ['Hiding', 'impossible']] },
    { id: 'high', icon: 'high', title: 'High ground', body: 'Shoot down a slope and every ball counts. The man below has his cover cut down to size.',
      facts: [['Firing down', 'more than 2.5 m below you: 10% more hits, and the target loses one step of cover (heavy to light, light to none)'], ['Firing up', '8% fewer hits'], ['Steep slopes', 'slow going, about 70% speed; cliffs block the way']] },
    { id: 'water', icon: 'water', title: 'Fords and shallow water', body: 'Creeks, fords and bayou mud. Men wade slowly and cannot dig in.',
      facts: [['Moving', 'about 55% speed'], ['Digging', 'not possible in water'], ['Deep water', 'impassable']] },
    { id: 'blight', icon: 'dread', title: 'Blighted land', body: 'Where the Rifts spread, the trees die to grey snags. Dead trees still give the same light cover. Claim the land and it heals.',
      facts: [['Cover', 'as woods'], ['Heals', 'when the region is claimed']] },
  ] },
  { id: 'craft', name: 'Fieldcraft', color: '#2a3e6a', entries: [
    { id: 'facing', icon: 'flank', title: 'Facing and flanks', body: 'Cover works only toward the side it faces. Fire from the side or behind goes straight through it.',
      facts: [['Facing', 'cover counts in full within about 70 degrees of the shooter'], ['Oblique', 'one step weaker'], ['Flanked', 'no cover, 12% more hits, and 25% more suppression'], ['Reaction', 'when a third of a squad is flanked, the men shift to face the fire'], ['No cover at all', 'point-blank fire (under 4 m), cavalry charges, flying Haints, hexes and Wailers']] },
    { id: 'suppression', icon: 'suppress', title: 'Suppression', body: 'Every ball that cracks past a man takes some of his nerve. Enough of it and he stops moving.',
      facts: [['Suppressed', 'over half: 40% slower and 40% worse aim'], ['Pinned', 'full: cannot move (except to fall back), hugs the dirt for 20% fewer hits in cover'], ['Cover', 'heavy cover facing the fire takes 45% of it off; light 20%'], ['Recovers', 'after 1.5 s without being hit']] },
    { id: 'aim', icon: 'sharp', title: 'Settling the aim', body: 'Men who have just halted fire wild. Give them a moment to settle.',
      facts: [['First volley', '72% of their aim'], ['Settled', `full aim after ${SETTLE} s standing still`]] },
    { id: 'hiding', icon: 'conceal', title: 'Hiding', body: 'Men who keep still and quiet in cover are seen only up close. A single shot gives them away.',
      facts: [['Hidden when', 'still, in cover, not pinned and silent for 3 s'], ['Spotted at', `${SPOT}% of the spotter's sight (sharpshooters 45%)`], ['Given away', 'by firing'], ['Cannot hide', 'cavalry, artillery, walkers, settlers'], ['The dead', 'ignore hiding altogether']] },
    { id: 'digging', icon: 'dig', title: 'Digging in', body: 'Where there is no cover, make some.',
      facts: [['Order', 'D, or Dig in on the command card'], ['Time', `${DIG_TIME} s, half speed under heavy fire`], ['By itself', `on Hold in the open for ${AUTO_DIG} s`], ['Result', 'a rifle pit for each man, facing the enemy']] },
    { id: 'shellfire', icon: 'art', title: 'Shellfire changes the field', body: 'After a bombardment look at the ground again: the cover is not where it was.',
      facts: [['Craters', 'light cover all round'], ['Trees', 'knocked flat into logs'], ['Fences, walls, logs, pits', 'break or cave in'], ['Limits', '160 pits, 110 craters, 70 logs on a map (the oldest goes)']] },
  ] },
  { id: 'works', name: 'Works', color: '#5a3a1a', entries: [
    { id: 'berm', icon: 'berm', title: 'Earthen berm', body: 'A bank of red clay thrown up by spade, sodded on top. Low and wide, it hides a kneeling man from either side and soaks up shot.',
      facts: [['Protects', `heavy: ${HEAVY} fewer hits, from either side against fire from across it`], ['From behind', 'none'], ['Building', `${BUILDINGS.berm.cost.wood} timber and ${BUILDINGS.berm.time} s a stretch; click where it starts and where it ends, and the settlers raise it a stretch at a time`], ['Where', 'anywhere on dry, fairly level ground, even outside your land'], ['Moving', `men scramble over it at about ${Math.round(1000 / BERM_NAV)}% speed`], ['Rifle fire', `does ${Math.round(BERM_SMALL * 100)}% of its usual harm; soldiers do not waste shot on it unless ordered`], ['Shells', `do ${Math.round(BERM_SHELL * 100)}% of their usual harm`]] },
    { id: 'tower', icon: 'tower', title: 'Watchtower', body: 'A log blockhouse loopholed on every side, with a fighting platform on a braced frame above it. Put infantry in it and it becomes a strongpoint.',
      facts: [['Holds', `${GARRISON.tower.posts.length} men: ${GARRISON.tower.posts.filter(p => p.kind === 'loop').length} at loopholes (two a side) and ${GARRISON.tower.posts.filter(p => p.kind === 'top').length} on the platform`], ['Loopholes', `cover about ${Math.round(Math.acos(POST_KIND.loop.arc) * 360 / Math.PI)} degrees each; a man there is hit ${Math.round((1 - POST_KIND.loop.hit) * 100)}% less often than in the open; the roof keeps off ${Math.round((1 - POST_KIND.loop.blast) * 100)}% of a shell's blast`], ['Platform', `all round, ${Math.round((POST_KIND.top.range - 1) * 100)}% more range and ${Math.round((POST_KIND.top.sight - 1) * 100)}% more sight, firing down on the ground below; open to the sky, so shells hit it in full`], ['Empty', `two sentries fire (${SENTRY_DMG} a shot)`], ['Weak side', 'only two loopholes face any one way: come at it from two sides']] },
    { id: 'fort', icon: 'fort', title: 'Earthwork fort', body: 'Sodded ramparts on four sides, a fire step behind them, round gun bastions at the corners, a bombproof in the middle and a single gate.',
      facts: [['Holds', `${GARRISON.fort.posts.length} men: ${GARRISON.fort.posts.filter(p => p.kind === 'parapet').length} on the fire step, ${GARRISON.fort.posts.filter(p => p.kind === 'bastion').length} in the bastions, ${GARRISON.fort.posts.filter(p => p.kind === 'shelter').length} in the bombproof`], ['Fire step', `faces out from its wall; it cannot fire down on men within ${POST_KIND.parapet.minR} m, at the foot of the rampart`], ['Bastions', 'sweep the foot of the walls and most of the field outside; the guns in them fire on their own'], ['Bombproof', 'no firing, but no shell can reach it; the wounded mend there'], ['Gate', 'the only way in or out'], ['Magazine', 'see Powder magazine']] },
    { id: 'garrison', icon: 'garrison', title: 'Holding a building', body: 'Right-click a watchtower, fort, stockade, house or any building with windows with infantry selected and they go in by the door. Inside, every man has his own post.',
      facts: [['Who', 'line infantry, sharpshooters, healers, gun teams, Conjurers and Elders; guns and gun teams man a battery\'s embrasures'], ['Posts', `the men take the posts facing the latest fire, or the nearest enemy; they shift at most every ${POST_EVERY} s and cannot fire for ${REPOST_TIME} s while they move`], ['Firing', 'only from posts that face the target'], ['Being hit', 'only men at posts facing the shooter can be hit by rifle fire; with nobody on that side, the balls strike the walls'], ['Nerve', 'walls halve suppression and steady the men'], ['Leaving', 'U, Leave on the command card, or any move order; Unload on the building empties it'], ['Melee', 'the dead and the bayonet cannot reach men inside; they attack the building']] },
    { id: 'shelling', icon: 'art', title: 'Shellfire on a building', body: 'Guns cannot shoot through walls, but they can bring them down on the men behind.',
      facts: [['Taking shelter', `under shellfire with no enemy infantry within ${SHELL_NEAR} m, the men leave the open posts for the bombproof and roofed posts; when infantry comes on, they man the walls again`], ['Splinters', `each time the building loses ${Math.round(SPILL * 100)}% of its strength, one man inside takes ${SPILL_DMG}`], ['Collapse', `when it falls the garrison is thrown out, each man losing ${Math.round(EJECT_DMG * 100)}% of his health, and pinned`]] },
    { id: 'magazine', icon: 'boulder', title: 'Powder magazine', body: 'A small sodded mound by the bastion ramp where the fort keeps its powder. Keep the fort repaired.',
      facts: [['Danger', `once the fort is below ${Math.round(MAG_HP * 100)}% of its strength, each shell that strikes it has a ${Math.round(MAG_CHANCE * 100)}% chance to set the powder off`], ['Blast', `${Math.round(MAG_DMG * 100)}% of the fort's strength, and every man out of the bombproof is badly hurt and shaken`], ['Restored', 'when the fort is repaired to full']] },
  ] },
  // 2.8: buildings with interiors, the new works, and the management buildings
  { id: 'interiors', name: 'Interiors', color: '#3a4a5a', entries: [
    { id: 'interiors', icon: 'house', title: 'Fighting from a building', body: 'Every building with windows can be held: houses, the town hall, barracks, chapels, the academy, the bank and the rest. Right-click it with infantry selected. Each window is one man\'s post, and he fires only out of it.',
      facts: [['Ground floor window', `about ${Math.round(Math.acos(POST_KIND.window.arc) * 360 / Math.PI)} degrees of view; hit ${Math.round((1 - POST_KIND.window.hit) * 100)}% less often than in the open; boards and brick keep off only ${Math.round((1 - POST_KIND.window.blast) * 100)}% of a shell's blast`],
        ['Upper floor', `${Math.round((POST_KIND.upper.range - 1) * 100)}% more range and ${Math.round((POST_KIND.upper.sight - 1) * 100)}% more sight, firing down on men in cover; cannot fire down at the foot of the wall (${POST_KIND.upper.minR} m)`],
        ['Belfry, cupola, belvedere', `all round, ${Math.round((POST_KIND.belfry.range - 1) * 100)}% more range and ${Math.round((POST_KIND.belfry.sight - 1) * 100)}% more sight; sharpshooters go there first; shells reach it almost in full`],
        ['Cellar or vault', 'no firing and no shell reaches it; the wounded mend there; men go down when the guns open and come up when infantry comes on'],
        ['Weak side', 'a house has a window or two a side: come at it from where its men do not look'],
        ['Wood burns down fast', 'a frame house falls to a few shells and throws its garrison out hurt; brick lasts longer'],
        ['Tents', 'have no interior (Comanche camps, Cherokee lodges): nobody can fight from them']] },
    { id: 'floors', icon: 'hold', title: 'Holding a floor', body: 'Select the building and click a floor in its plan to have the men fill that floor first. Click it again to let them choose their own posts.',
      facts: [['A firing floor', 'filled first while there are men to fill it; the rest still face the threat'], ['The cellar or bombproof', 'everyone goes down and waits, even with the enemy at the door'], ['Under shellfire', 'firing floors give way to the cellar until infantry comes on']] },
    { id: 'lens', icon: 'lens', title: 'Seeing inside', body: 'The interior lens (Tab, or the house button by the minimap) lifts the roofs off every building that can be held. The building your selected men are in always opens up, lens or not.',
      facts: [['Your men\'s floor', 'stays bright; the floors above, the floors below and the cellar go dark and see-through'], ['Page Up / Page Down', 'step to the floor above or below (also ] and [); a new selection goes back to the men\'s own floor'], ['Men on other floors', 'show darker and half see-through, so you can tell at a glance who is upstairs and who is in the cellar']] },
    { id: 'stockade', icon: 'stockade', title: 'Stockade', body: 'A square palisade of pointed logs with a firing walkway behind loopholes, and two corner blockhouses on the diagonal so each sweeps two walls.',
      facts: [['Holds', `${GARRISON.stockade.posts.length} men: ${GARRISON.stockade.posts.filter(p => p.kind === 'palisade').length} on the walkway, ${GARRISON.stockade.posts.filter(p => p.kind === 'loop').length} in the blockhouses`], ['Walkway loopholes', `hit ${Math.round((1 - POST_KIND.palisade.hit) * 100)}% less often than in the open; open above, so shells reach ${Math.round(POST_KIND.palisade.blast * 100)}% of their blast`], ['Blockhouses', 'loopholes looking along the walls: men at the foot of the palisade are under their fire'], ['Cost', `${BUILDINGS.stockade.cost.wood} timber, no silver: the frontier way to fortify early`]] },
    { id: 'emplacement', icon: 'emplacement', title: 'Lunette battery', body: 'A crescent of earth in front of three gun platforms, each firing through an embrasure, with fire steps on the flanks.',
      facts: [['Guns', 'right-click with artillery or gun teams: one gun or one gun-team man to each embrasure'], ['Embrasures', `cover about ${Math.round(Math.acos(POST_KIND.embrasure.arc) * 360 / Math.PI)} degrees to the front; the crew is hit ${Math.round((1 - POST_KIND.embrasure.hit) * 100)}% less often; guns cannot fire inside ${POST_KIND.embrasure.minR} m`], ['Flanks', `${GARRISON.emplacement.posts.filter(p => p.kind === 'parapet').length} infantry on the fire steps`], ['Placing it', 'click where it goes, then the way its guns face; it covers only the ground in front'], ['Weak side', 'the back is open: guns cannot turn round in it']] },
    { id: 'bombproof', icon: 'bombproof', title: 'Bombproof', body: 'A log room buried under a metre of earth and entered down a short trench.',
      facts: [['Holds', `${GARRISON.bombproof.posts.length} men: ${GARRISON.bombproof.posts.filter(p => p.kind === 'shelter').length} under cover, ${GARRISON.bombproof.posts.filter(p => p.kind === 'loop').length} at the loopholes`], ['Under cover', 'no shell reaches them, and they slowly mend'], ['Use', 'keep a reserve close to the line through a bombardment, then send it out']] },
  ] },
  { id: 'command', name: 'Command', color: '#5a2a3a', entries: [
    { id: 'hq', icon: 'hq', title: 'Brigade headquarters', body: 'Officers, runners and the colours in a farmhouse taken over by the army. Men fight better with their officers close.',
      facts: [['Command', `your squads within ${BUILDINGS.hq.command.r} m shake off suppression ${Math.round((BUILDINGS.hq.command.supp - 1) * 100)}% faster and shoot ${Math.round((BUILDINGS.hq.command.acc - 1) * 100)}% straighter`], ['Interior', `${GARRISON.hq.posts.length} posts: two floors of windows and a cellar`], ['Limit', `${BUILDINGS.hq.limit} per side`], ['Messages', 'the telegraph and the runners are taken for granted']] },
    { id: 'depot', icon: 'depot', title: "Quartermaster's depot", body: 'The army\'s storehouse. How the goods get there is the quartermaster\'s business.',
      facts: [['Drop off', 'food, timber, silver and moonglass'], ['Replacements', `a squad short of men that rests within ${BUILDINGS.depot.reinforce.r} m, unhurt for 10 s, gets one man every ${BUILDINGS.depot.reinforce.every} s for ${Math.round(BUILDINGS.depot.reinforce.share * 100)}% of a man's share of the squad's cost`], ['Not replaced', 'guns, walkers, Conjurers and Elders']] },
    { id: 'hospital', icon: 'hospital', title: 'Field hospital', body: 'Ward tents, a surgeon\'s table under a fly, and the yellow flag.',
      facts: [['Mending', `squads resting within ${BUILDINGS.hospital.mend.r} m, unhurt for 4 s, mend ${BUILDINGS.hospital.mend.hp} health a man each second`], ['Cots', `${GARRISON.hospital.posts.length}: men carried inside heal ${GARRISON.hospital.posts[0].heal} a second`], ['Nobody fires', 'from a hospital']] },
    { id: 'bank', icon: 'bank', title: 'Bank', body: 'Brick, granite and iron bars, with a stone vault at the back.',
      facts: [['Interest', `${(BUILDINGS.bank.interest.rate * 100).toFixed(2)}% of your silver each second, at most ${BUILDINGS.bank.interest.max} a second per bank`], ['Looted', 'whoever burns it carries off a tenth of its owner\'s silver'], ['Interior', 'barred windows, offices upstairs, and a vault no shell can reach'], ['Limit', `${BUILDINGS.bank.limit} per side`]] },
    { id: 'signal', icon: 'signal', title: 'Signal tower', body: 'A tall braced lookout with a telescope and signal flags.',
      facts: [['Sight', `${BUILDINGS.signal.sight} m`], ['Spotting', `hidden troops within ${Math.round(BUILDINGS.signal.sight * BUILDINGS.signal.spot)} m are found, for all your soldiers`], ['Observation', `your guns hit ${Math.round((BUILDINGS.signal.observe - 1) * 100)}% more often at anything it can see`], ['Platform', `${GARRISON.signal.posts.length} men, all round, ${Math.round((POST_KIND.signal.range - 1) * 100)}% more range and ${Math.round((POST_KIND.signal.sight - 1) * 100)}% more sight`], ['Fragile', `${BUILDINGS.signal.hp} strength; open to every shell`]] },
  ] },
  { id: 'bounty', name: 'Bounty', color: '#8a6a1a', entries: [
    { id: 'timber', icon: 'wood', title: 'Timber', body: 'Every tree is a load of timber for the settlers, 120 to a tree.', facts: [['Drop off', 'Town hall or Lumber Camp'], ['Also', 'light cover while it stands']] },
    { id: 'herd', icon: 'food', title: 'Herds', body: 'Cattle and bison, 350 food to a herd. The herd thins as it is worked.', facts: [['Drop off', 'Town hall or Mill']] },
    { id: 'silver', icon: 'silver', title: 'Silver', body: 'A silver outcrop holds 900. Mining camps beside it save the walk.', facts: [['Drop off', 'Town hall or Mining Camp'], ['Also', 'heavy cover round it']] },
    { id: 'moonglass', icon: 'glass', title: 'Moonglass', body: 'It fell from the black sky at the Black Noon. It feeds the strange sciences.', facts: [['Drop off', 'Town hall or Mining Camp'], ['Also', 'heavy cover round it']] },
  ] },
];
const BLD_ENTRY = { tower: 'tower', fort: 'fort', berm: 'berm', stockade: 'stockade', emplacement: 'emplacement', bombproof: 'bombproof', hq: 'hq', depot: 'depot', hospital: 'hospital', bank: 'bank', signal: 'signal' };
const ENTRY = {}; for (const t of TABS) for (const e of t.entries) ENTRY[e.id] = { e, tab: t.id };
export const ENTRY_COUNT = Object.keys(ENTRY).length;

export class Journal {
  constructor(game, store) {
    this.g = game; this.store = store;
    const st = store.get('journal', null) || {};
    this.seen = st.seen || {}; this.tab = 'cover'; this.cur = 'wall'; this.note = null;
    this.el = $('#journal');
  }
  get open() { return !!this.el && !this.el.classList.contains('hidden'); }
  save() { this.store.set('journal', { seen: this.seen }); }

  // What terrain feature is at a ground point (x, z)? Returns { entry, note } or null. Props first (within 2.2 m), then
  // trees and ore, then the ground itself.
  featureAt(x, z) {
    const sim = this.g.sim; if (!sim) return null;
    for (const b of sim.buildings) if ((BLD_ENTRY[b.type] || BUILDINGS[b.type].garrison) && Math.abs(b.x - x) < b.r + 0.6 && Math.abs(b.z - z) < b.r + 0.6 && (b.f === sim.player || sim.exploredAt(b.x, b.z))) return this.buildingFeature(b);
    let best = null, bd = 2.2 * 2.2;
    for (const p of sim.props) { if (p.hp <= 0) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
    if (best) return { entry: PROP_KEY[best.type] || 'wall', note: this.propNote(best) };
    let nb = null; bd = 2.6 * 2.6;
    for (const n of sim.nodes) { if (n.amt <= 0) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; nb = n; } }
    if (nb) return this.nodeFeature(nb);
    return this.groundFeature(x, z);
  }
  // 2.7: a watchtower, fort or berm: what this one is like right now
  buildingFeature(b) {
    const sim = this.g.sim, name = sim.buildingName(b.f, b.type), mine = b.f === sim.player || (b.f >= 0 && b.f < 6 && sim.factions[b.f].joined === sim.player);
    const hp = `${Math.round(b.hp / b.max * 100)}% of its strength`;
    if (b.type === 'berm') {
      const ax = Math.cos(b.lineRot || 0), az = Math.sin(b.lineRot || 0);
      return { entry: 'berm', note: `${b.built ? '' : `Still being raised (${Math.floor(b.prog * 100)}%), no cover yet. `}This stretch runs ${compass(ax, az)} to ${compass(-ax, -az)}: men on its ${compass(az, -ax)} side are covered against fire from the ${compass(-az, ax)}, and the other way round. ${hp}.` };
    }
    const d = sim.garDef(b), entry = BLD_ENTRY[b.type] || 'interiors';
    if (!d) return { entry, note: `${name}, ${b.built ? hp : `under construction (${Math.floor(b.prog * 100)}%)`}.` };
    if (!mine) return { entry, note: `The enemy's ${name.toLowerCase()}, ${hp}. Come at it from the side its men do not face.` };
    const per = d.secs.map(() => [0, 0]), faces = {};
    const men = []; for (const s of sim.squads) if (s.gar === b.id) for (const m of s.m) men.push(m);
    d.posts.forEach((p, i) => { per[p.sec][1]++; if (men.some(m => m.post === i)) { per[p.sec][0]++; if (POST_KIND[p.kind].fire && POST_KIND[p.kind].arc > -1) { const c = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0); const k = compass(c * p.dx + sn * p.dz, -sn * p.dx + c * p.dz); faces[k] = (faces[k] || 0) + 1; } } });
    const held = men.length ? `${d.secs.map((n, i) => `${n.toLowerCase()} ${per[i][0]} of ${per[i][1]}`).join(', ')}. ${Object.keys(faces).length ? `Firing posts manned facing ${Object.entries(faces).map(([k, n]) => `${k} (${n})`).join(', ')}.` : ''}` : 'Nobody is inside: right-click it with infantry selected to garrison it.';
    const mag = d.magazine ? (b.magGone ? ' The powder magazine has gone up; repair the fort to full to restore it.' : b.hp < b.max * MAG_HP ? ' Badly knocked about: the powder magazine could go up.' : '') : '';
    const D = BUILDINGS[b.type]; let job = ''; // 2.8: what the management buildings are doing right now
    if (D.command) { let n = 0; for (const s of sim.squads) if (s.f === b.f && s.cmd && (s.x - b.x) ** 2 + (s.z - b.z) ** 2 <= D.command.r ** 2) n++; job = ` ${n} squad${n === 1 ? '' : 's'} under its officers now.`; }
    if (D.interest) job = ` Paying ${Math.min(D.interest.max, sim.factions[b.f].res.silver * D.interest.rate).toFixed(2)} silver a second.`;
    if (D.reinforce) { const short = sim.squads.filter(s => s.f === b.f && s.rfT > 0).length; job = short ? ` ${short} squad${short === 1 ? '' : 's'} waiting for replacements.` : ''; }
    const pref = b.pref >= 0 && d.secs[b.pref] ? ` Ordered to hold the ${d.secs[b.pref].toLowerCase()} first.` : '';
    return { entry, note: `This ${name.toLowerCase()} stands at ${hp}. ${held}${pref}${mag}${job}` };
  }
  openBuilding(b) { const f = this.buildingFeature(b); if (f && ENTRY[f.entry]) this.show(f.entry, f.note); return !!f; }
  nodeFeature(n) {
    const left = `${Math.round(n.amt)} of ${n.max || n.amt} left`;
    if (n.type === 'tree') return { entry: 'woods', note: n.kind === 3 ? `A cactus. ${left} timber.` : `${['A longleaf or loblolly pine', 'A live oak or magnolia', 'A bald cypress', 'A cactus'][n.kind] || 'A tree'}. ${left} timber. Light cover from every side.` };
    if (n.type === 'herd') return { entry: 'herd', note: `${left} food.` };
    if (n.type === 'silver') return { entry: 'ore', note: `Silver: ${left}. Heavy cover on the side away from the enemy.` };
    if (n.type === 'glass') return { entry: 'ore', note: `Moonglass: ${left}. Heavy cover on the side away from the enemy.` };
    return null;
  }
  propNote(p) {
    const C = PROP_COVER[p.type] || {}, max = PROP_HP[p.type];
    const hits = max ? ` It can take ${p.hp} more close shell hit${p.hp === 1 ? '' : 's'}.` : '';
    if (C.kind === 'line') {
      const ax = Math.cos(p.rot), az = Math.sin(p.rot);
      return `This one runs ${compass(ax, az)} to ${compass(-ax, -az)}: it covers men on its ${compass(az, -ax)} side against fire from the ${compass(-az, ax)}, and the other way round.${hits}`;
    }
    if (C.kind === 'pit') return `This pit was dug facing ${compass(Math.cos(p.rot), Math.sin(p.rot))}.${hits}`;
    if (p.type === CRATER) return 'A fresh crater: light cover all round.';
    return 'Heavy cover on its far side from the enemy. It will not break.';
  }
  groundFeature(x, z) {
    const sim = this.g.sim, map = sim.map, k = sim.cellK(x, z); if (k < 0) return null;
    const rg = sim.regions[map.regionMap[k]], where = rg ? `${rg.name}${BIOMES[rg.biome] ? ', ' + BIOMES[rg.biome].name.toLowerCase() : ''}` : 'Here';
    if (map.water[k]) return { entry: 'water', note: `${where}. ${map.water[k] === 2 ? 'Deep water: no way across.' : 'Shallow water: slow going, no digging.'}` };
    // high ground: what this spot looks down on, 14 m out in eight directions
    const h = map.heightAt(x, z), below = [], above = [];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, dx = Math.sin(a), dz = -Math.cos(a), hh = map.heightAt(Math.max(1, Math.min(383, x + dx * 14)), Math.max(1, Math.min(255, z + dz * 14))); if (h - hh > 2.5) below.push(COMPASS[i]); else if (hh - h > 2.5) above.push(COMPASS[i]); }
    if (below.length) return { entry: 'high', note: `${where}. From here you fire down on the ground to the ${below.join(', ')}.${above.length ? ` Ground to the ${above.join(', ')} looks down on you.` : ''}` };
    if (rg && rg.blight) return { entry: 'blight', note: `${where}. The land is blighted.` };
    return { entry: 'open', note: `${where}. No cover.${above.length ? ` Ground to the ${above.join(', ')} looks down on this spot.` : ''}` };
  }

  // Shift+Click on the map (from ui.js). Returns true when it opened the journal.
  openAt(x, z) {
    const f = this.featureAt(x, z); if (!f || !ENTRY[f.entry]) return false;
    this.show(f.entry, f.note); return true;
  }
  show(id, note) {
    const E = ENTRY[id] || ENTRY.wall;
    this.cur = E.e.id; this.tab = E.tab; this.note = note || null;
    if (note && !this.seen[this.cur]) { this.seen[this.cur] = 1; this.save(); this.fresh = this.cur; } else this.fresh = null;
    if (!this.open) {
      this.el.classList.remove('hidden');
      // reading pauses the game, so time spent learning costs nothing
      const g = this.g; this.wasPaused = g.paused; if (g.sim && !g.paused) { g.paused = true; g.sim.paused = true; }
      if (g.audio) g.audio.ui('click');
    }
    this.render();
  }
  close() {
    if (!this.open) return;
    this.el.classList.add('hidden');
    const g = this.g; if (g.sim && !this.wasPaused && !$('#pause:not(.hidden)')) { g.paused = false; g.sim.paused = false; }
    if (g.audio) g.audio.ui('click');
  }
  setTab(id) { const t = TABS.find(t => t.id === id); if (!t) return; this.tab = id; this.cur = t.entries[0].id; this.note = null; this.fresh = null; this.render(); }
  stepTab(d) { const i = TABS.findIndex(t => t.id === this.tab); this.setTab(TABS[(i + d + TABS.length) % TABS.length].id); }
  render() {
    const T = TABS.find(t => t.id === this.tab), E = ENTRY[this.cur].e;
    const nSeen = Object.keys(this.seen).filter(k => ENTRY[k]).length;
    const marks = TABS.map(t => `<button class="jtab${t.id === this.tab ? ' on' : ''}" data-jtab="${t.id}" style="--bm:${t.color}" title="${t.name}">${t.name}</button>`).join('');
    const list = T.entries.map(e => `<button class="jent${e.id === this.cur ? ' on' : ''}" data-jent="${e.id}">${ic(e.icon)}<span>${e.title}</span>${this.seen[e.id] ? '<i class="jseal" title="Observed in the field"></i>' : ''}</button>`).join('');
    this.el.innerHTML = `<div class="jbook">
      <div class="jtabs">${marks}</div>
      <div class="jpage jleft"><div class="jhead">Field Journal</div><div class="jsub">${T.name}</div><div class="jlist">${list}</div>
        <div class="jfoot"><span class="kbm-only">Shift+Click a wall, tree, rock, berm, tower, fort or any ground to look it up. J opens the journal.</span><span class="pad-only">Hold LT and press A on a wall, tree, rock or any ground to look it up. LB / RB turn the bookmarks.</span><br>Observed in the field: ${nSeen} of ${ENTRY_COUNT}</div></div>
      <div class="jpage jright"><div class="jtitle">${ic(E.icon, 'jsketch')}<div><h3>${E.title}</h3><p class="jbody">${E.body}</p></div></div>
        ${this.note && this.cur === ENTRY[this.cur].e.id ? `<div class="jnote${this.fresh === this.cur ? ' fresh' : ''}"><b>Field note.</b> ${this.note}${this.fresh === this.cur ? ' <i>(new entry observed)</i>' : ''}</div>` : ''}
        <dl class="jfacts">${E.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
        <button id="jClose" class="jclose" data-gp="B">${ic('close')}Close <kbd class="hk kbm-only">Esc</kbd></button></div>
    </div>`;
    for (const b of this.el.querySelectorAll('[data-jtab]')) b.onclick = () => { this.g.audio && this.g.audio.ui('click'); this.setTab(b.dataset.jtab); };
    for (const b of this.el.querySelectorAll('[data-jent]')) b.onclick = () => { this.g.audio && this.g.audio.ui('hover'); this.cur = b.dataset.jent; this.note = null; this.fresh = null; this.render(); };
    this.el.querySelector('#jClose').onclick = () => this.close();
    if (this.g.pad) this.g.pad.stampGlyphs();
  }
}
