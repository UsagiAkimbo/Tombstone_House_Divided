// Tombstone: House Divided — game data (all names original to this game)
export const GAME_TITLE = 'Tombstone';
export const GAME_SUB = 'House Divided';
export const GAME_VERSION = '4.4';

export const RES = ['food', 'wood', 'silver', 'glass'];
export const RES_NAME = { food: 'Food', wood: 'Timber', silver: 'Silver', glass: 'Moonglass' };

export const ERAS = [
  { n: 1, name: 'War Between the States', year: '1861', blurb: 'Two republics go to war over the future of a continent.' },
  { n: 2, name: 'The Black Noon', year: '1863', blurb: 'The sun turns black at midday. Moonglass rains from the sky and the Hollow wake.' },
  { n: 3, name: 'The Ash Frontier', year: '1866', blurb: 'Railroads push west across a haunted land.', cost: { food: 600, wood: 400, silver: 400 }, time: 60 },
  { n: 4, name: 'The Moonglass Age', year: '1871', blurb: 'Lodestar engines and galvanic marvels remake the world.', cost: { food: 900, silver: 700, glass: 400 }, time: 80 },
];

// Factions. "kind": civ = normal builder, hollow = monster spawner
export const FACTIONS = [
  { key: 'compact', name: 'The Magnolia Compact', short: 'Compact', color: 0xc9a227, color2: 0x7a1622, kind: 'civ',
    leader: 'Governor-General Abigail Thorne', banner: 'A white magnolia on crimson, edged in gold',
    trait: 'Chapel healers serve its armies. The Freedom Decree frees every enslaved person in the Compact and brings the Crossroads Order and its Conjurers into the war.' },
  { key: 'union', name: 'The Union', short: 'Union', color: 0x3c64c8, color2: 0xdddddd, kind: 'civ',
    leader: 'Field Marshal Josiah Crane', banner: 'Federal blue with a ring of white stars',
    trait: 'Strong industry: artillery and foundries are cheaper. Will concede if its resolve breaks.' },
  { key: 'cherokee', name: 'The Cherokee Nation', short: 'Cherokee', color: 0x2e9a6a, color2: 0xe8d8a0, kind: 'civ',
    leader: 'The Principal Chief and the National Council', banner: 'A seven-pointed star on green',
    trait: 'A constitutional republic of farmers and statesmen. Farms and diplomacy are stronger.' },
  { key: 'comanche', name: 'The Comanche Nation', short: 'Comanche', color: 0xd2662a, color2: 0x2a2a2a, kind: 'civ',
    leader: 'The Council of Band Leaders', banner: 'A sun disc over open plains, burnt orange',
    trait: 'The finest horsemen on the continent. Cavalry is faster and tougher; herds give more food.' },
  { key: 'outlaws', name: 'The Black Hat Syndicate', short: 'Syndicate', color: 0x8a8a8a, color2: 0x111111, kind: 'civ',
    leader: '"Deacon" Silas Marrow', banner: 'A black hat pierced by a silver dollar',
    trait: 'Bandits, road agents and claim-jumpers. Raids steal resources; silver mines yield more.' },
  { key: 'hollow', name: 'The Hollow', short: 'Hollow', color: 0x8a40c8, color2: 0x1a0a20, kind: 'hollow',
    leader: 'The Gaunt Choir', banner: 'None. Only a cold violet glow.',
    trait: 'Wake at the Black Noon. Spread blight from Rifts and spawn horrors from dread. Destroy every Rift to banish them.' },
];
export const F = { compact: 0, union: 1, cherokee: 2, comanche: 3, outlaws: 4, hollow: 5 };

// Unit roles. Stats are per member; squads have `members` figures.
// mesh: man | rider | cannon | gatling | walker | ghoul | wailer | hound | colossus | haint
export const ROLES = {
  worker:  { members: 1, hp: 40, dmg: 3, range: 1.6, rof: 1.4, acc: 0.8, speed: 4.3, sight: 14, cost: { food: 50 }, time: 11, pop: 1, era: 1, mesh: 'man', worker: true, melee: true, from: 'townhall' },
  line:    { members: 6, hp: 45, dmg: 7, range: 16, rof: 2.4, acc: 0.5, speed: 3.6, sight: 22, cost: { food: 120, silver: 40 }, time: 20, pop: 4, era: 1, mesh: 'man', dig: true, from: 'barracks' },
  sharp:   { members: 3, hp: 34, dmg: 17, range: 25, rof: 3.6, acc: 0.72, speed: 3.8, sight: 30, cost: { food: 80, wood: 40, silver: 70 }, time: 24, pop: 3, era: 1, mesh: 'man', stealth: 0.15, dig: true, from: 'barracks' },
  cav:     { members: 4, hp: 70, dmg: 6.5, range: 6, rof: 1.8, acc: 0.55, speed: 7.2, sight: 24, cost: { food: 160, silver: 80 }, time: 26, pop: 4, era: 1, mesh: 'rider', charge: true, from: 'stables' },
  art:     { members: 1, hp: 170, dmg: 55, range: 34, minRange: 6, rof: 6, acc: 0.55, speed: 2.4, sight: 26, splash: 3.6, vsB: 3, supp: 45, cost: { wood: 150, silver: 150 }, time: 34, pop: 3, era: 1, mesh: 'cannon', from: 'foundry' },
  healer:  { members: 2, hp: 34, dmg: 0, range: 0, rof: 99, acc: 0, speed: 3.8, sight: 20, heal: 3.2, healR: 10, cost: { food: 70, silver: 50 }, time: 18, pop: 2, era: 1, mesh: 'man', from: 'chapel' },
  root:    { members: 1, hp: 130, dmg: 22, range: 19, rof: 2.2, acc: 0.85, speed: 4.0, sight: 26, ignoreCover: true, vsHollow: 3, curse: 0.35, splash: 2.5, armor: 0.1, cost: { food: 60, silver: 80 }, time: 18, pop: 1, era: 1, mesh: 'conjurer', ability: 'hex', from: 'lodge', accord: true, fromWorker: true },
  elder:   { members: 1, hp: 340, dmg: 34, range: 22, rof: 2.6, acc: 0.95, speed: 4.0, sight: 30, ignoreCover: true, vsHollow: 4, curse: 0.5, splash: 4, heal: 2.0, healR: 9, armor: 0.25, cost: { food: 150, silver: 220, glass: 120 }, time: 35, pop: 2, era: 2, mesh: 'elder', ability: 'rite', from: 'lodge', accord: true, fromWorker: true, limit: 3 },
  elite:   { members: 2, hp: 90, dmg: 5, range: 21, rof: 0.28, acc: 0.38, speed: 3.0, sight: 24, supp: 6, cost: { wood: 120, silver: 160 }, time: 30, pop: 4, era: 3, mesh: 'gatling', dig: true, from: 'foundry' },
  // 3.1 Free Play: Homesteaders found new seats (Plantation Houses), as settlers found cities in Civ. Unarmed.
  homesteader: { members: 1, hp: 60, dmg: 0, range: 0, rof: 99, acc: 0, speed: 3.6, sight: 18, cost: { food: 150, wood: 80, silver: 40 }, time: 30, pop: 2, era: 1, mesh: 'worker', from: 'townhall', fpOnly: true, homestead: true },
  titan:   { members: 1, hp: 950, dmg: 42, range: 22, rof: 1.6, acc: 0.7, speed: 2.7, sight: 28, splash: 2.4, vsB: 2, supp: 20, armor: 0.35, cost: { silver: 400, glass: 260 }, time: 50, pop: 8, era: 4, mesh: 'walker', from: 'foundry' },
  // Hollow roster (cost in dread, stored as "glass" field of the Hollow faction)
  ghoul:   { members: 8, hp: 30, dmg: 6, range: 1.8, rof: 1.2, acc: 0.7, speed: 3.6, sight: 18, melee: true, cost: { dread: 70 }, time: 10, pop: 0, era: 2, mesh: 'ghoul', hollow: true },
  wailer:  { members: 3, hp: 42, dmg: 8, range: 14, rof: 2.0, acc: 0.6, speed: 3.2, sight: 20, ignoreCover: true, supp: 14, cost: { dread: 90 }, time: 14, pop: 0, era: 2, mesh: 'wailer', hollow: true },
  hound:   { members: 5, hp: 36, dmg: 7, range: 1.8, rof: 0.9, acc: 0.7, speed: 7.8, sight: 24, melee: true, cost: { dread: 80 }, time: 10, pop: 0, era: 2, mesh: 'hound', hollow: true },
  colossus:{ members: 1, hp: 1100, dmg: 70, range: 3.2, rof: 2.4, acc: 0.8, speed: 2.2, sight: 20, melee: true, splash: 3, vsB: 3, armor: 0.25, cost: { dread: 420 }, time: 40, pop: 0, era: 3, mesh: 'colossus', hollow: true },
  haint:   { members: 2, hp: 85, dmg: 15, range: 10, rof: 1.8, acc: 0.65, speed: 5.2, sight: 26, ignoreCover: true, supp: 10, fly: true, cost: { dread: 160 }, time: 18, pop: 0, era: 3, mesh: 'haint', hollow: true },
};

// Per-faction unit names (and small multipliers) — Civ-style flavour
export const UNIT_NAMES = {
  compact: { homesteader: 'Homesteaders', worker: 'Settler', line: 'Compact Infantry', sharp: 'Pine Sharpshooters', cav: 'Magnolia Raiders', art: 'Napoleon Battery', healer: 'Sisters of the Lamp', root: 'Conjurer', elder: 'Crossroads Elder', elite: 'Crank-Gun Team', titan: 'Iron Magnolia Walker' },
  union: { homesteader: 'Settler Families', worker: 'Pioneer', line: 'Federal Infantry', sharp: 'Union Marksmen', cav: 'Federal Cavalry', art: 'Rifled Battery', healer: 'Sanitary Corps', root: 'Rootworker', elite: 'Galvanic Gun Team', titan: 'Galvanic Colossus' },
  cherokee: { worker: 'Farmer', line: 'Nation Riflemen', sharp: 'Ridge Scouts', cav: 'Lighthorse Riders', art: 'Field Gun', healer: 'Healers', root: 'Rootworker', elite: 'Lighthorse Gun Team', titan: 'Thunderbird Engine' },
  comanche: { worker: 'Camp Worker', line: 'Riflemen', sharp: 'Long-Rifle Scouts', cav: 'Plains Riders', art: 'Captured Gun', healer: 'Healers', root: 'Rootworker', elite: 'Repeater Riders', titan: 'Iron Stallion' },
  outlaws: { worker: 'Prospector', line: 'Gunslingers', sharp: 'Bushwhackers', cav: 'Road Agents', art: 'Dynamite Wagon', healer: 'Sawbones', root: 'Rootworker', elite: 'Gatling Posse', titan: 'Steam Hellion' },
  // 3.1 Free Play powers
  barons: { homesteader: 'Company Surveyors', worker: 'Company Hands', line: 'Company Guards', sharp: 'Agency Detectives', cav: 'Railroad Police', art: 'Company Battery', healer: 'Company Doctors', root: 'Rootworker', elite: 'Gatling Section', titan: 'Steam Juggernaut' },
  alliance: { homesteader: 'Families', worker: 'Farmers', line: 'Nation Riflemen', sharp: 'Apache Scouts', cav: 'Lighthorse Riders', art: 'Field Gun', healer: 'Healers', root: 'Rootworker', elite: 'Repeater Riders', titan: 'Thunderbird Engine' },
  // 3.4: the planters and the Outsiders get their own names (Outsiders' names take their state: see sim.unitName)
  rival: { homesteader: 'Younger Sons', worker: 'Tenant Hands', line: 'Estate Militia', sharp: 'Swamp Hunters', cav: 'Estate Horse', art: 'Parlour Battery', healer: 'Ladies of the Estate', root: 'Rootworker', elite: 'Crank-Gun Team', titan: 'Iron Magnolia Walker' },
  outsider: { homesteader: 'Settler Families', worker: 'Settlers', line: '{adj} Volunteers', sharp: '{adj} Sharpshooters', cav: '{adj} Rangers', art: '{adj} Battery', healer: 'Sisters of Mercy', root: 'Rootworker', elite: 'Crank-Gun Team', titan: 'State Walker' },
  hollow: { ghoul: 'Grave Walkers', wailer: 'Wailers', hound: 'Ash Hounds', colossus: 'Bone Colossus', haint: 'Night Haints' },
};
export const UNIT_MULT = {
  union: { art: { cost: 0.8 }, elite: { dmg: 1.1 } },
  cherokee: { sharp: { range: 1.1 }, line: { acc: 1.08 } },
  comanche: { cav: { speed: 1.18, hp: 1.15, cost: 0.9 } },
  outlaws: { cav: { dmg: 1.15 }, line: { cost: 0.85 } },
  compact: { root: { dmg: 1.1 }, healer: { heal: 1.15 } },
  // 3.4 Free Play unique units (keyed by the power's rule key): each power has one squad that is its own
  barons: { line: { rof: 0.75, range: 0.85, cost: 1.1 } },          // Company Guards: lever-action repeaters, fast but short
  rival: { cav: { dmg: 1.12, hp: 1.12, cost: 1.1 } },               // Estate Horse: planters' sons on blooded horses
  outsider: { line: { cost: 0.85, hp: 0.95 } },                     // State Volunteers: cheap to raise, a little green
  alliance: { sharp: { speed: 1.15, sight: 1.1 } },                 // Apache Scouts: quick and far-seeing
};
// 3.4: one line per power for the Free Play setup screen and the Diplomacy panel
export const UNIQUE_UNITS = {
  barons: { role: 'line', text: 'Company Guards fire lever-action repeaters: a third faster, but shorter range.' },
  union: { role: 'line', text: 'Federal Infantry and Union gun teams hit 10% harder; artillery costs 20% less.' },
  alliance: { role: 'sharp', text: 'Apache Scouts move 15% faster and see 10% further.' },
  rival: { role: 'cav', text: 'Estate Horse: planters\' sons on blooded horses, 12% tougher and harder hitting.' },
  outsider: { role: 'line', text: 'State Volunteers cost 15% less to raise but are a little green.' },
};

// Buildings. r = footprint radius (world units). claim = claims its region.
export const BUILDINGS = {
  townhall: { name: 'Town Hall', hp: 3600, r: 5, cost: { wood: 350, silver: 150 }, time: 70, pop: 15, drop: ['food', 'wood', 'silver', 'glass'], trains: ['worker', 'homesteader'], claim: true, attack: { dmg: 14, range: 20, rof: 1.2 }, sight: 26, era: 1, key: 'H',
    desc: 'Seat of a region. Trains workers, accepts all resources, claims its region and advances eras.' },
  outpost: { name: 'Outpost', hp: 500, r: 2, cost: { wood: 100 }, time: 20, claim: true, sight: 22, era: 1, key: 'O', anywhere: true,
    desc: 'Claims a neighbouring unclaimed region. Cheap way to grow your borders.' },
  house: { name: 'House', hp: 450, r: 2.6, cost: { wood: 60 }, time: 18, pop: 6, era: 1, key: 'E', desc: '+6 population.' },
  farm: { name: 'Farm', hp: 300, r: 4, cost: { wood: 60 }, time: 14, era: 1, farm: true, key: 'F', flat: true, desc: 'An endless food field. One worker tends it.' },
  mill: { name: 'Mill', hp: 700, r: 3, cost: { wood: 100 }, time: 24, drop: ['food'], era: 1, key: 'M', desc: 'Food drop-off. Place near farms and herds.' },
  lumber: { name: 'Lumber Camp', hp: 700, r: 3, cost: { wood: 100 }, time: 24, drop: ['wood'], era: 1, key: 'L', desc: 'Timber drop-off. Place near woods.' },
  mine: { name: 'Mining Camp', hp: 700, r: 3, cost: { wood: 100 }, time: 24, drop: ['silver', 'glass'], era: 1, key: 'N', desc: 'Silver and Moonglass drop-off.' },
  barracks: { name: 'Barracks', hp: 1300, r: 4.2, cost: { wood: 180 }, time: 40, trains: ['line', 'sharp'], era: 1, key: 'B', page: 'mil', desc: 'Trains infantry squads.' },
  stables: { name: 'Stables', hp: 1200, r: 4.2, cost: { wood: 180, food: 60 }, time: 40, trains: ['cav'], page: 'mil', era: 1, key: 'S', desc: 'Trains cavalry squads.' },
  foundry: { name: 'Foundry', hp: 1400, r: 4.5, cost: { wood: 220, silver: 120 }, time: 50, trains: ['art', 'elite', 'titan'], page: 'mil', era: 1, key: 'Y', desc: 'Casts cannon. Later builds gun teams and walkers.' },
  chapel: { name: 'Chapel', hp: 900, r: 3.4, cost: { wood: 150, silver: 60 }, time: 36, trains: ['healer'], influence: 0.6, renown: { faith: 0.3 }, era: 1, key: 'C', desc: 'Trains healers. Generates influence. In Free Play its renown brings Chaplains.' },
  academy: { name: 'Academy', hp: 1000, r: 4, cost: { wood: 200, silver: 100 }, time: 45, research: true, science: 1, rp: 1.0, era: 1, key: 'A', desc: 'Researches technologies. More academies research faster. In Free Play it makes 1 research a second for the tech tree.' },
  // 3.7 Free Play research buildings (Blender: art/buildings/scripts/works37.py). rp: research points a second.
  observatory: { name: 'Observatory', hp: 900, r: 3.4, cost: { wood: 160, silver: 140 }, time: 40, rp: 1.6, era: 1, key: 'R', fpOnly: true, sight: 30,
    desc: 'A domed telescope that watches the changed sky: 1.6 research a second. Best on high ground, away from the smoke of a seat. Its gallery makes a lookout.' },
  // 3.8: the railroad victory's works (src/trains.js): re-lays your light track as heavy rail and builds the through train
  loco: { name: 'Locomotive Works', hp: 2400, r: 5.2, cost: { wood: 300, silver: 260 }, time: 60, rp: 0.6, era: 1, key: 'Y', fpOnly: true, tech: 'steelrail', limit: 1, sight: 22,
    desc: 'A roundhouse with a turntable and a water tower. Its rail gangs re-lay your light track as heavy rail, nearest first (8 timber and 6 silver a stretch). With Lodestar Locomotives it builds the through train: the scientific victory. 0.6 research a second.' },
  // 3.9: each Southern state's great monument (src/monuments.js); its name, model and gift follow the builder's state
  monument: { name: 'State Monument', hp: 6000, r: 5.4, cost: { food: 300, wood: 600, silver: 600, glass: 200 }, time: 180, era: 1, key: 'T', fpOnly: true, tlvl: 2, limit: 1, sight: 26,
    desc: 'Your state\'s great monument, raised once a game: the first power of your state to finish it keeps it and its gift. Opens at level 2 of the tech tree.' },
  galvlab: { name: 'Galvanic Laboratory', hp: 1100, r: 3.6, cost: { wood: 200, silver: 180, glass: 60 }, time: 50, rp: 2.4, era: 1, key: 'V', fpOnly: true, tlvl: 2,
    desc: 'Coils, jars and lightning rods: the new energies on the bench. 2.4 research a second. Opens at level 2 of the tech tree. Best by a river (water power) and near ore.' },
  gazette: { name: 'Gazette Press', hp: 800, r: 3, cost: { wood: 150, silver: 120 }, time: 36, influence: 1.0, renown: { press: 0.35 }, era: 1, key: 'G', desc: 'Newspapers spread your ideas. Generates influence. In Free Play its renown brings War Correspondents.' },
  // 3.2 Free Play cultural buildings (Blender: art/buildings/scripts/works32.py)
  opera: { name: 'Opera House', hp: 1300, r: 4.4, cost: { wood: 220, silver: 160 }, time: 50, influence: 0.8, renown: { arts: 0.55 }, era: 1, key: 'I', limit: 2, fpOnly: true, sight: 18,
    desc: 'Plays and concerts: influence, and renown that brings Balladeers. Stalls, boxes and a fly loft can be held.' },
  lyceum: { name: 'Military Lyceum', hp: 1500, r: 4.4, cost: { wood: 240, silver: 140, food: 60 }, time: 50, renown: { war: 0.55 }, era: 1, key: 'J', limit: 2, fpOnly: true, sight: 20,
    desc: 'A school of war: renown that brings Tacticians, Engineers and Deadeyes in turn. A bell tower for a lookout.' },
  tower: { name: 'Watchtower', hp: 1100, r: 2.2, cost: { wood: 100, silver: 40 }, time: 30, attack: { dmg: 7, range: 22, rof: 1.4 }, sight: 30, era: 1, page: 'mil', key: 'T', garrison: true,
    desc: 'Loopholed blockhouse with a fighting platform. Holds 12 infantry: 8 at the loopholes, 4 on the platform (they see and shoot further). Empty, its two sentries fire.' },
  fort: { name: 'Earthwork Fort', hp: 3400, r: 5, cost: { wood: 250, silver: 200 }, time: 60, attack: { dmg: 16, range: 26, rof: 1.0 }, sight: 30, era: 2, page: 'mil', key: 'K', claim: true, garrison: true,
    desc: 'Ramparts with a fire step, four gun bastions and a bombproof. Holds 39 infantry; its guns fire on their own. Claims its region.' },
  // 3.3 Free Play railroad (science victory): laid in stretches like a berm, after Railroads; a trestle over water
  rail: { name: 'Railroad', hp: 260, r: 1.2, cost: { wood: 10, silver: 4 }, time: 5, era: 1, key: 'D', line: true, rail: true, flat: true, noTarget: true, fpOnly: true, tech: 'rails', sight: 4,
    desc: 'Track for the railroad victory: click where it starts, then where it ends. Over a river it goes on a trestle (three times the cost). Needs Railroads. After Steel Rails new track goes down as heavy rail (half as dear again), which the through train needs.' },
  berm: { name: 'Earthen Berm', hp: 650, r: 1.4, cost: { wood: 10 }, time: 12, era: 1, page: 'mil', key: 'U', berm: true, line: true, noTarget: true,
    desc: 'A bank of earth, heavy cover from either side. Click where it starts, then where it ends; workers raise it a stretch at a time. Built anywhere, even outside your land.' },
  // 2.8: military and management buildings (Defilade-style), each with an interior; page 'mil' = the Military build page
  hq: { name: 'Brigade Headquarters', hp: 1800, r: 3.6, cost: { wood: 200, silver: 120 }, time: 45, sight: 26, era: 1, key: 'H', page: 'mil', limit: 2,
    command: { r: 30, supp: 1.6, acc: 1.08 },
    desc: 'Officers and runners steady the troops: your squads within 30 m shake off suppression 60% faster and shoot 8% straighter. Two storeys of windows and a cellar. At most two.' },
  depot: { name: "Quartermaster's Depot", hp: 1300, r: 4.4, cost: { wood: 180, food: 50 }, time: 40, drop: ['food', 'wood', 'silver', 'glass'], era: 1, key: 'V', page: 'mil',
    reinforce: { r: 16, every: 15, share: 0.5 },
    desc: 'Takes every kind of goods. Squads short of men that rest within 16 m get a replacement every 15 s, for half a man\'s share of the squad\'s cost.' },
  hospital: { name: 'Field Hospital', hp: 700, r: 3.9, cost: { wood: 120, food: 80 }, time: 30, era: 1, key: 'N', page: 'mil',
    mend: { r: 16, hp: 1.2 },
    desc: 'Squads resting within 16 m mend 1.2 health a man each second. Men carried into its 12 cots heal four times faster still. Nobody fires from a hospital.' },
  bank: { name: 'Bank', hp: 1400, r: 3.2, cost: { wood: 150, silver: 200 }, time: 45, era: 1, key: 'K', limit: 2,
    interest: { rate: 0.0003, max: 1.5 },
    desc: 'Your silver earns interest: 0.03% of it each second, up to 1.5 a second per bank. Whoever burns a bank carries off a tenth of its owner\'s silver. Barred windows and a stone vault. At most two.' },
  stockade: { name: 'Stockade', hp: 2600, r: 5.6, cost: { wood: 300 }, time: 50, era: 1, key: 'A', page: 'mil', sight: 24,
    desc: 'A log palisade with a loopholed walkway and two corner blockhouses that sweep the walls. Holds 22 infantry. Timber only.' },
  emplacement: { name: 'Lunette Battery', hp: 1600, r: 4.0, cost: { wood: 160, silver: 40 }, time: 35, era: 1, key: 'E', page: 'mil', aim: true,
    desc: 'A crescent of earth with three gun embrasures and flank fire steps. Right-click it with artillery or gun teams to man the guns, with infantry for the flanks. Click where it goes, then the way it faces.' },
  signal: { name: 'Signal Tower', hp: 500, r: 1.9, cost: { wood: 120, silver: 30 }, time: 30, sight: 46, spot: 0.85, observe: 1.2, era: 1, key: 'I', page: 'mil',
    desc: 'A tall lookout. Sees 46 m, finds hidden troops out to 40 m, and your guns hit 20% more often at anything it can see. Three men on the platform see and shoot furthest of all. Shells bring it down quickly.' },
  bombproof: { name: 'Bombproof', hp: 1500, r: 2.7, cost: { wood: 90 }, time: 25, era: 1, key: 'D', page: 'mil',
    desc: 'A log room under a metre of earth. Fourteen men wait out any shelling inside and slowly heal; two loopholes watch the front.' },
  lodge: { name: 'Crossroads Lodge', hp: 1100, r: 3.4, cost: { wood: 150, silver: 80 }, time: 36, trains: ['root', 'elder'], influence: 0.5, era: 1, page: 'mil', key: 'R', accord: true, desc: 'Hall of the Crossroads Order. A Freedman worker standing near the Lodge can train as a Conjurer or, later, an Elder.' },
  market: { name: 'Market', hp: 1000, r: 4, cost: { wood: 180 }, time: 36, market: true, era: 1, key: 'P', desc: 'Trade resources for silver and back.' },
  lodestar: { name: 'Lodestar Engine', hp: 5000, r: 7, cost: { wood: 800, silver: 1200, glass: 1000 }, time: 240, era: 4, wonder: true, key: 'W', desc: 'Science victory: finish building it and hold it.' },
  // Hollow
  rift: { name: 'Hollow Rift', hp: 6000, r: 4, cost: {}, time: 1, hollow: true, claim: true, sight: 22, attack: { dmg: 10, range: 14, rof: 1.5 }, desc: 'A wound in the world. Destroy every Rift to banish the Hollow.' },
  // Neutral
  town: { name: 'Frontier Town', hp: 2400, attack: { dmg: 10, range: 18, rof: 1.5 }, r: 4.5, cost: {}, time: 1, neutral: true, sight: 18, desc: 'An independent settlement. Win it over with influence.' },
};
export const BUILD_LIST = ['house', 'farm', 'mill', 'lumber', 'mine', 'townhall', 'outpost', 'chapel', 'academy', 'observatory', 'galvlab', 'loco', 'monument', 'gazette', 'opera', 'lyceum', 'market', 'bank', 'rail', 'lodestar',
  'barracks', 'stables', 'foundry', 'lodge', 'hq', 'depot', 'hospital', 'tower', 'signal', 'stockade', 'fort', 'emplacement', 'bombproof', 'berm'];

export const BUILD_NAMES = {
  union: { townhall: 'Federal Headquarters', barracks: 'Federal Barracks', chapel: 'Meeting House', lodge: 'Crossroads Lodge', fort: 'Federal Redoubt', lodestar: 'Galvanic Lodestar' },
  cherokee: { townhall: 'Council House', chapel: 'Healing House', gazette: 'Phoenix Press' },
  comanche: { townhall: 'Great Camp', house: 'Lodge Tents', stables: 'Horse Herds', chapel: 'Healing Lodge' },
  barons: { townhall: 'Company Headquarters', house: 'Company Row House', barracks: 'Agency Barracks', market: 'Company Store', chapel: 'Company Church', gazette: 'Company Newspaper', academy: 'Engineering Office', hq: 'Agency Headquarters', bank: 'Consolidated Bank', depot: 'Company Warehouse' },
  alliance: { townhall: 'Council House', barracks: 'Lighthorse Hall', chapel: 'Healing House', gazette: 'Phoenix Press', house: 'Family Lodges', stables: 'Horse Herds', lodge: 'Crossroads Lodge' },
  rival: { barracks: 'Estate Militia Hall' },
  outsider: { barracks: 'State Armory', house: 'Dogtrot Cabin' },
  outlaws: { townhall: 'Hideout', house: 'Shacks', chapel: 'Saloon', gazette: 'Wanted Board', academy: 'Assay Office', hq: 'Gang Headquarters' },
};

// Technologies (Academy). eff is applied in sim.applyTech
export const TECHS = [
  { id: 'minie', name: 'Minié Rounds', era: 1, cost: { silver: 150, food: 100 }, time: 30, desc: 'Infantry +15% damage.' },
  { id: 'croprot', name: 'Crop Rotation', era: 1, cost: { wood: 150, food: 50 }, time: 30, desc: 'Farms gather 25% faster.' },
  { id: 'sawmill', name: 'Steam Sawmills', era: 1, cost: { food: 150, silver: 50 }, time: 30, desc: 'Timber gathered 20% faster.' },
  { id: 'telegraph', name: 'Telegraph Lines', era: 1, cost: { wood: 150, silver: 150 }, time: 40, desc: '+30% influence, +20% sight.' },
  { id: 'rifled', name: 'Rifled Cannon', era: 1, cost: { wood: 200, silver: 200 }, time: 45, desc: 'Artillery +20% range and damage.' },
  { id: 'lenses', name: 'Moonglass Lenses', era: 2, cost: { silver: 200, glass: 100 }, time: 40, desc: 'Sharpshooters and towers +20% range.' },
  { id: 'hospitals', name: 'Field Hospitals', era: 2, cost: { food: 250, silver: 150 }, time: 40, desc: 'Healers heal 50% more; squads regenerate slowly.' },
  { id: 'wards', name: 'Grave Wards', era: 2, cost: { silver: 150, glass: 150 }, time: 45, desc: 'All units take 25% less damage from the Hollow.' },
  { id: 'rails', name: 'Railroads', era: 3, cost: { wood: 400, silver: 300 }, time: 50, desc: 'All units +12% speed; regions yield +25%.' },
  { id: 'galvanic', name: 'Galvanic Rifles', era: 3, cost: { silver: 400, glass: 200 }, time: 55, desc: 'All ranged damage +15%.' },
  { id: 'lodestar', name: 'Lodestar Theory', era: 4, cost: { silver: 500, glass: 400 }, time: 70, desc: 'Unlocks the Lodestar Engine (science victory).' },
];

export const BIOMES = {
  lowland: { name: 'Lowland Fields', ground: [0.36, 0.42, 0.2], food: 0.6, wood: 0.2, trees: 0.25, herds: 2 },
  pine: { name: 'Pine Woods', ground: [0.22, 0.3, 0.14], food: 0.2, wood: 0.8, trees: 1.2, herds: 1 },
  bayou: { name: 'Bayou', ground: [0.2, 0.26, 0.14], food: 0.4, wood: 0.4, trees: 0.8, herds: 1, wet: true },
  hills: { name: 'Red Hills', ground: [0.44, 0.32, 0.2], food: 0.2, wood: 0.2, trees: 0.3, silver: 2, herds: 0 },
  plains: { name: 'Grass Plains', ground: [0.55, 0.5, 0.26], food: 0.7, wood: 0.15, trees: 0.12, herds: 4 },
  desert: { name: 'Painted Desert', ground: [0.72, 0.52, 0.32], food: 0.05, wood: 0.02, trees: 0.02, silver: 2, herds: 0, cactus: true },
  badlands: { name: 'Badlands', ground: [0.5, 0.33, 0.25], food: 0.05, wood: 0.05, trees: 0.03, silver: 3, herds: 0 },
};

export const DIFFICULTY = {
  easy: { gather: 0.75, aggression: 0.6, hollow: 0.7, label: 'Easy' },
  normal: { gather: 1.0, aggression: 1.0, hollow: 1.0, label: 'Normal' },
  hard: { gather: 1.3, aggression: 1.35, hollow: 1.3, label: 'Hard' },
};

export const TIPS = [
  'Right-click resources with workers selected to gather. Build Mills, Lumber Camps and Mining Camps close to resources.',
  'Walls, fences, berms, logs and rocks cover only the side they face. Shift+Click anything on the field to read about it in the journal.',
  'Right-click a Watchtower or Fort with infantry selected to garrison it. Men fire only from the posts that face the enemy, so hit a held building from two sides.',
  'Press Tab (or the house button by the minimap) to lift the roofs off and see inside. Select men in a building and their floor stays bright while the other floors and cellars fade; Page Up and Page Down step through the floors.',
  'Fire from the side or behind ignores one-sided cover. Hit a dug-in line from two directions.',
  'Suppressed squads shoot badly and move slowly. Pinned squads cannot move at all. Artillery and Wailers suppress hard.',
  'Press D (or Dig in on the command card) to dig rifle pits. Squads on Hold in the open dig in by themselves.',
  'Men who keep still and quiet in cover are only seen up close. A squad that has just stopped fires wild until it settles.',
  'Build Outposts in neighbouring regions to claim them. Regions you own feed you every second.',
  'Influence (from Chapels, Gazettes and Lodges) wins over Frontier Towns and lets other nations join you.',
  'Pass the Freedom Decree in Diplomacy. Then a Freedman worker standing near a Crossroads Lodge can train as a Conjurer, the strongest fighters in the land.',
  'Select Conjurers or an Elder and press their ability (or Z) to cast a Hex or the Banishing Rite.',
];

// The Crossroads Order and the Freedom Decree (Compact story arc)
export const ORDER = {
  name: 'The Crossroads Order',
  leaders: ['Mother Celestine Vance, Keeper of the Crossroads', 'Elder Josiah Freeman, Warden of the Lantern Road'],
  lore: 'Through generations of bondage the conjure craft was kept alive in secret, passed hand to hand in the quarters and the free towns. When the omens of the Black Noon came, only the conjure folk could turn the restless dead. The Order owes nothing to the Compact. It will fight beside it only as free people.',
  terms: 'Every enslaved person in the Compact is free, by law and forever. Freedmen and women work as paid citizens, and the Crossroads Order fights as an independent ally with its own leaders.',
  cost: { influence: 60 },
  omens: 150,
};
export const STORY = {
  opening: [
    { title: '1861', text: 'Eleven Southern states break from the Union and form the Magnolia Compact. Its fields, its wealth and its war are built on the forced labour of millions of enslaved people.' },
    { title: 'The war', text: 'The Union marches south. To the west the Cherokee and Comanche nations, the Black Hat Syndicate and the frontier towns each choose their own road.' },
    { title: 'Omens', text: 'Birds fall silent at noon. Graves are found open. In the quarters, the old conjure folk say a darkness is coming, and that the dead will walk.' },
  ],
  omen: 'Omens across the South: the dead stir, and only the conjure folk can quiet them. The Crossroads Order will stand with the Compact on one condition: freedom for all. (Open Diplomacy to pass the Freedom Decree.)',
  decree: 'The Freedom Decree is signed. The Compact did not choose this out of kindness: it could not survive the coming dark without the people it held in bondage. Every enslaved person is free, by law and forever. Freedmen join the workforce as paid citizens, and the Crossroads Order fights at our side.',
  forced: 'The Black Noon leaves the Council no choice. With the dead at the gates, the Freedom Decree is forced through. Every enslaved person in the Compact is free, by law and forever.',
};
export const ABILITIES = {
  hex: { name: 'Crossroads Hex', cd: 25, radius: 6, dmg: 60, supp: 60, curse: 12, range: 24, desc: 'Blasts an area: heavy damage and suppression, and the survivors shoot poorly for 12s.' },
  // 3.7: the adepts of the Lodestar Years (later forms of the unit lines, src/techtree.js)
  seer: { name: 'Seer\'s Mark', cd: 30, radius: 8, dmg: 0, supp: 40, mark: 12, range: 30, desc: 'Marks a patch of ground: everyone there is shaken and takes 30% more harm for 12s.' },
  bolt: { name: 'Galvanic Bolt', cd: 22, radius: 3.5, dmg: 55, supp: 55, vsHollow: 2, range: 20, desc: 'Calls down a bolt: heavy damage and suppression in a small circle.' },
  mend: { name: 'Lamp Working', cd: 40, radius: 11, dmg: 0, heal: 70, range: 18, desc: 'Mends every one of your squads in a wide circle and steadies them.' },
  rite: { name: 'Banishing Rite', cd: 45, radius: 10, dmg: 220, vsHollow: 3, heal: 60, range: 26, desc: 'A great working: devastates the Hollow in a wide circle and heals your squads inside it.' },
};
