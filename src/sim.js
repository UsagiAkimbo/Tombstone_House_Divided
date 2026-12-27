// Core simulation: pure logic, no DOM. Runs in the browser and in node tests.
import { rng, Heap, clamp, dist2 } from './util.js';
import { genMap, scatter, nearestRegion, START_POINTS, W, H, CELL, GW, GH, setMapSize } from './map.js';
import { genGeoMap } from './geomap.js';
import { windowFor, STATES } from './geo.js';
import { buildRoster, chooseStarts, traitOf } from './freeplay.js';
import { terrainBonus, TB_LIVE } from './terrainbonus.js';
import { NOTABLES, POOLS, APPOINT_R, renownNeed, nfx, notableName } from './notables.js';
import { researchTick, topLevel, tierOf, tierDef, roleT, cmdTech, cmdTechNow, cmdRefit, TECH_BY } from './techtree.js';
import { trainTick, cmdBuildTrain, heavyBest, HEAVY_EXTRA } from './trains.js';
import { cmdScientist } from './techtree.js';
import { MONUMENTS, mon, monState, monumentOk, monumentDone } from './monuments.js';
import { fpVictoryTick, fpVictoryCheck, RAIL_MAX, BRIDGE_COST, cmdConvention, cmdPact, cmdVote } from './fpvictory.js';
import { setupBattle, battleSlow, battleClock, spawnRostered } from './campaign.js';
const FRONTIER_MIN_MEN = 18; // the Ash Frontier's floor under the carried army (three line companies)
import { MISSIONS, factionDef } from './missions.js';
import { GARRISON, garKey, modelKey, allows, GUN_ROLES, postWorld, toWorld, POST_KIND, blastOf, GAR_ROLES, REPOST_TIME, POST_EVERY, SHELL_NEAR, SPILL, SPILL_DMG, EJECT_DMG, MAG_HP, MAG_CHANCE, MAG_DMG, MAG_MEN, SENTRY_DMG } from './garrison.js';
import { FACTIONS, F, ROLES, BUILDINGS, TECHS, ERAS, UNIT_NAMES, UNIT_MULT, BUILD_NAMES, DIFFICULTY, RES, ORDER, ABILITIES, BIOMES, STORY } from './data.js';

const NEUTRAL = 6;
export const SETTLE_TIME = 12;  // 3.1: seconds a homesteader family spends raising its plantation house on the spot
export const SETTLE_MIN_D = 40; // and the least distance from any other seat
const NF = FACTIONS.length; // 6 playable/AI factions
const TICK = 0.1, SUB_TICK = TICK / 3, STAGGER_N = 120; // 4.0: staggered logic tick above STAGGER_N squads (step)
// ---- 2.4 cover ----
// Cover from props, by prop type: 0 fence, 1 stone wall, 2 boulder, 3 rifle pit (dug in), 4 shell crater, 5 fallen log.
// v = cover value (1 light, 2 heavy), back = what is left when shot from behind, kind = how it spreads over the cells.
export const PROP_COVER = {
  0: { v: 1, back: 0, kind: 'line', half: 1.3, reach: 1.7 },
  1: { v: 2, back: 0, kind: 'line', half: 1.3, reach: 1.7 },
  2: { v: 2, back: 0, kind: 'point', r: 3, block: true },
  3: { v: 2, back: 1, kind: 'pit' },
  4: { v: 1, back: 1, kind: 'round', r: 1.8 },
  5: { v: 1, back: 0, kind: 'line', half: 2.0, reach: 1.6 },
};
export const PIT = 3, CRATER = 4, LOG = 5;
// 2.7 earthen berm (a building laid along a line): heavy cover on both faces, crossed at a third of the pace
export const BERM_COVER = { v: 2, back: 0, kind: 'line', half: 1.5, reach: 1.9 };
export const BERM_NAV = 30, BERM_STEP = 2.8, BERM_MAX = 24, BERM_SHELL = 0.6, BERM_SMALL = 0.2;
const DYN_CAP = { 3: 160, 4: 110, 5: 70 };  // the oldest rifle pit, crater or log goes when a new one would pass the cap
export const DIG_TIME = 8;    // seconds for a squad to dig rifle pits
export const AUTO_DIG = 10;   // seconds on Hold in the open before a squad digs in by itself
export const SETTLE = 2.5;    // seconds standing still to settle the aim (Defilade's first-shot vs settled accuracy)
export const COVER_MUL = [1, 0.66, 0.42]; // chance to be hit by cover value
export const MARK_MUL = 1.3;
const MON_HP_T = new Set(['fort', 'tower', 'stockade']);   // 3.7: a seer's mark: the men there take 30% more harm
export const SPOT_FRAC = 0.6; // a concealed squad is spotted at this fraction of the spotter's sight (sharpshooters 0.45)
// direction codes 1..255 for a unit vector, 0 = all round
const DIR_C = new Float32Array(256), DIR_S = new Float32Array(256);
for (let d = 1; d < 256; d++) { const a = (d - 1) / 254 * Math.PI * 2 - Math.PI; DIR_C[d] = Math.cos(a); DIR_S[d] = Math.sin(a); }
function dirCode(x, z) { const a = Math.atan2(z, x); return 1 + Math.round((a + Math.PI) / (Math.PI * 2) * 254) % 255; }
export { DIR_C, DIR_S, dirCode };
const BLD_DIR = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) BLD_DIR.push(a || b ? dirCode(a, b) : 0); // a building wall's 8 faces

export class Sim {
  constructor(opts = {}) {
    this.opts = Object.assign({ seed: 1, difficulty: 'normal', noon: 480, player: F.compact }, opts);
    this.player = this.opts.player;
    this.mission = this.opts.mission ? MISSIONS[this.opts.mission] || null : null;
    // 3.0 Free Play ({size: state|region|nation, state: 'MS'...}); the map's size is set before any grid is made
    this.fp = this.opts.fp || null;
    const G = this.fp ? windowFor(this.fp.size, this.fp.state) : this.mission && this.mission.geo ? windowFor('state', this.mission.geo) : null;
    setMapSize(G ? G.W : 384, G ? G.H : 256);
    this.diff = DIFFICULTY[this.opts.difficulty] || DIFFICULTY.normal;
    this.ev = [];
    this.msgs = [];
    this.t = 0; this.acc = 0; this.ph = 0; this.nb = 1; this.slowAcc = 0; this.visAcc = 0;
    this.nextId = 1;
    this.outcome = null;
    this.paused = false;
    this.heap = new Heap(GW * GH * 4);
    this.gScore = new Float32Array(GW * GH);
    this.parent = new Int32Array(GW * GH);
    this.stamp = new Uint32Array(GW * GH);
    this.closed = new Uint32Array(GW * GH);
    this.curStamp = 1;
    this.pathBudget = 0;
  }

  // ---------- faction identity (2.0 missions) ----------
  fdef(f) { return factionDef(this, f); }                        // display: name, short, leader, trait, colour
  // key for unit/building names and building models: in a mission every plantation is a Compact household
  lookKey(f) { if (this.fp) { const d = this.roster[f]; return d ? d.look : 'neutral'; } return this.mission && f < 5 ? 'compact' : (FACTIONS[f] ? FACTIONS[f].key : 'neutral'); }
  // key for faction rules (nation traits, AI build orders): rival plantations play as plain 'plantation' powers
  ruleKey(f) { if (this.fp) { const d = this.roster[f]; return d ? d.key : 'neutral'; } return this.mission && f < 5 && f !== F.compact ? 'plantation' : (FACTIONS[f] ? FACTIONS[f].key : 'neutral'); }
  hasUnion() { return !this.mission && !this.fp; }                // the old Union resolve rules belong to the old continent-wide sandbox
  // 3.0: does this power's seat look like a plantation house (Mission 1 plantations, Free Play Southern states)?
  isPlantation(f) { if (this.fp) { const d = this.roster[f]; return !!d && (d.role === 'player' || d.role === 'rival' || d.role === 'outsider'); } return !!this.mission && f >= 0 && f < 5; }
  // the civilised power slots of this game (0-4, plus 7 and up in Free Play)
  civSlots() { const o = []; for (let i = 0; i < this.factions.length; i++) if (this.factions[i].kind === 'civ') o.push(i); return o; }
  storyText(t) { return this.fp ? t.replace(/the Compact's|the Compact/g, (m) => STATES[this.fp.state].name + (m.endsWith("'s") ? "'s" : '')).replace(/The Compact/g, STATES[this.fp.state].name) : t; }
  canDecree(f) { return this.fp ? ['player', 'rival', 'outsider'].includes((this.roster[f] || {}).role) : f === F.compact; }

  // ---------- setup ----------
  init() {
    const seed = this.opts.seed;
    this.map = this.fp ? genGeoMap(seed, this.fp.size, this.fp.state) : this.mission && this.mission.geo ? genGeoMap(seed, 'state', this.mission.geo) : genMap(seed, this.mission ? this.mission.map : 'frontier');
    this.R = rng(seed * 31 + 5);
    const sc = scatter(this.map);
    this.props = sc.props;
    this.regions = this.map.regions;
    this.nodes = [];
    this.nodeById = new Map();
    for (const t of sc.trees) this.addNode('tree', t.x, t.z, 120, { kind: t.kind, s: t.s, rot: t.rot });
    for (const h of sc.herds) this.addNode('herd', h.x, h.z, 350, { kind: h.kind });
    for (const s of sc.silver) this.addNode('silver', s.x, s.z, 900);
    this.squads = []; this.buildings = [];
    this.sqById = new Map(); this.bById = new Map();
    this.roster = this.fp ? buildRoster(this.fp.size, this.fp.state, seed, new Set(this.map.regions.filter(r => r.n > 200).map(r => r.state))) : null;
    const defs = this.roster ? this.roster.map(d => ({ key: d.key, name: d.name, kind: d.role === 'hollow' ? 'hollow' : d.role === 'neutral' ? 'neutral' : 'civ', absent: d.absent }))
      : FACTIONS.map(fd => ({ key: fd.key, name: fd.name, kind: fd.kind }));
    const mk = (fd, i) => ({
      i, key: fd.key, name: this.mission ? this.mission.factions[i].name : fd.name, kind: fd.kind,
      res: { food: 300, wood: 300, silver: 150, glass: 0, dread: 0 },
      influence: 20, science: 0, era: 1, techs: {}, alive: !fd.absent, active: fd.kind !== 'hollow' && !fd.absent,
      joined: -1, conceded: false, resolve: 100, accord: false, offerAccord: false,
      stats: { kills: 0, lost: 0, gathered: 0 }, lastAttacked: -99, regionsLost: 0,
      ai: {},
    });
    this.factions = defs.slice(0, 6).map(mk);
    this.factions.push({ i: NEUTRAL, key: 'neutral', name: this.mission ? this.mission.neutral : this.fp ? 'Towns and capitols' : 'Frontier Towns', kind: 'neutral', res: { food: 0, wood: 0, silver: 0, glass: 0 }, influence: 0, era: 1, techs: {}, alive: true, active: true, joined: -1, ai: {}, stats: {} });
    for (let i = 7; i < defs.length; i++) this.factions.push(mk(defs[i], i));
    const NS = this.NS = this.factions.length;
    // diplomacy
    this.rel = []; this.war = [];
    for (let a = 0; a < NS; a++) { this.rel.push(new Array(NS).fill(0)); this.war.push(new Array(NS).fill(false)); }
    const setWar = (a, b, w, r) => { this.war[a][b] = this.war[b][a] = w; this.rel[a][b] = this.rel[b][a] = r; };
    if (this.fp) {
      // Free Play: every power for itself (an AoE free-for-all); peace and alliances are made through Diplomacy
      const civ = this.civSlots();
      for (const a of civ) for (const b of civ) if (a < b) setWar(a, b, true, -35);
      for (const i of civ) setWar(i, F.hollow, true, -100);
    } else if (this.mission) {
      // every plantation for itself (an AoE free-for-all); peace and alliances can be made through Diplomacy
      for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) setWar(a, b, true, -35);
      for (let i = 0; i < 6; i++) if (i !== F.hollow) setWar(i, F.hollow, true, -100);
    } else {
    setWar(F.compact, F.union, true, -60);
    for (let i = 0; i < 6; i++) if (i !== F.outlaws) setWar(i, F.outlaws, true, -40);
    for (let i = 0; i < 6; i++) if (i !== F.hollow) setWar(i, F.hollow, true, -100);
    setWar(F.union, F.comanche, true, -40);
    this.rel[F.cherokee][F.union] = this.rel[F.union][F.cherokee] = -10;
    this.rel[F.cherokee][F.compact] = this.rel[F.compact][F.cherokee] = 5;
    this.rel[F.comanche][F.compact] = this.rel[F.compact][F.comanche] = -10;
    this.rel[F.comanche][F.cherokee] = this.rel[F.cherokee][F.comanche] = 10;
    }
    // grids
    this.nav = new Uint8Array(GW * GH); // 0 blocked, else move cost (10 = normal)
    this.cover = new Uint8Array(GW * GH);
    this.bmap = new Int32Array(GW * GH); // building id occupying cell
    this.treeCell = new Int32Array(GW * GH).fill(-1);
    this.rebuildGrids();
    // vision for player
    this.vis = new Uint8Array(GW * GH);
    this.explored = new Uint8Array(GW * GH);
    if (this.opts.battle !== undefined && this.opts.battle !== null) { setupBattle(this); this.updateVision(true); return; }
    // starts
    const used = new Set();
    let homes = [];
    if (this.map.style === 'geo') {
      // Free Play and Mission 1: homes inside each power's own state (geomap + freeplay.chooseStarts)
      const ros = this.roster || [0, 1, 2, 3, 4].map(i => ({ role: i === this.player ? 'player' : 'rival', state: this.mission.geo }));
      homes = chooseStarts(this, ros);
      for (const [, rid] of homes) { used.add(rid); for (const n of this.regions[rid].nb) used.add(n); }
      // the Hollow wake in the remotest wet ground, as far from every home as the map allows
      let best = null, bs = -1e9;
      for (const r of this.regions) {
        if (r.n < 140 || r.closed || used.has(r.id)) continue;
        const near = Math.min(...homes.map(([, h]) => Math.sqrt(dist2(this.regions[h].cx, this.regions[h].cz, r.cx, r.cz))));
        const sc = Math.min(near, 160) + (r.biome === 'bayou' ? 40 : 0) + this.R() * 10;
        if (sc > bs) { bs = sc; best = r; }
      }
      homes.push([F.hollow, (best || this.regions.find(r => r.n > 60)).id]);
    } else {
      for (let f = 0; f < 6; f++) {
        const [sx, sz] = START_POINTS[f];
        const rid = nearestRegion(this.map, sx, sz, used); used.add(rid);
        for (const n of this.regions[rid].nb) used.add(n);
        homes.push([f, rid]);
      }
    }
    for (const [f, rid] of homes) {
      const rg = this.regions[rid];
      const p = this.findSpot(rg.cx, rg.cz, 5, rid);
      if (f === F.hollow) {
        this.factions[f].home = rid; this.factions[f].homeX = p.x; this.factions[f].homeZ = p.z;
        continue;
      }
      const th = this.placeBuilding(f, 'townhall', p.x, p.z, true);
      this.clearTreesNear(p.x, p.z, 9);
      // starting silver + trees + herd near each start
      this.ensureNear('silver', p.x, p.z, 1, 24, 900);
      this.ensureNear('herd', p.x, p.z, 2, 22, 350);
      this.factions[f].home = rid; this.factions[f].capital = th.id;
      for (let w = 0; w < 5; w++) this.spawnSquad(f, 'worker', p.x + Math.cos(w * 1.3) * 8, p.z + Math.sin(w * 1.3) * 8);
      if (f === this.player && (this.opts.campaign || this.mission)) {
        // the Ash Frontier: the army that survived Ashby Crossing marches in with its veterans and losses. The dead
        // rise within minutes here, so (as between battles) stragglers fill a thin army up to a floor of fresh companies.
        const army = (this.opts.carry || []).filter(r => r && ROLES[r.role] && !ROLES[r.role].worker && !ROLES[r.role].hollow);
        const menOf = (r) => r.n !== undefined ? r.n : ROLES[r.role].members;
        let men = army.reduce((a, r) => a + menOf(r), 0), extra = 0;
        while (men < FRONTIER_MIN_MEN && extra < 3) { army.push({ role: 'line', fresh: 1 }); men += ROLES.line.members; extra++; }
        // posted in a ring round the town hall, inside rifle range of it, facing out
        army.forEach((r, i) => {
          const a = 0.6 + i * (Math.PI * 2 / Math.max(4, army.length)), rr = 10 + (i >= 8 ? 4 : 0);
          const q = this.findSpot(p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr, 1.5); const sq = spawnRostered(this, f, r, q.x, q.z);
          sq.hx = Math.cos(a); sq.hz = Math.sin(a);
        });
        // the town's houses still stand: enough of them that the army doesn't use up the population cap, so you can
        // train workers from the first minute (room for four more)
        let houses = 0;
        for (let k = 0; k < 4 && this.popOf(f).used + 4 > this.popOf(f).cap; k++) {
          const a = 3.6 + k * 0.9, hp = this.findSpot(p.x + Math.cos(a) * 17, p.z + Math.sin(a) * 17, 3.4, rid);
          if (!hp) break; this.clearTreesNear(hp.x, hp.z, 3.5); this.placeBuilding(f, 'house', hp.x, hp.z, true); houses++;
        }
        this.carryInfo = { carried: army.length - extra, extra, men, houses };
      } else this.spawnSquad(f, 'line', p.x + 9, p.z + 6);
      if (f === F.comanche && !this.mission && !this.fp) this.spawnSquad(f, 'cav', p.x - 9, p.z + 6);
      if (f === F.outlaws && !this.mission && !this.fp) this.spawnSquad(f, 'cav', p.x - 9, p.z + 6);
      if ((this.mission || this.fp) && f !== this.player) this.spawnSquad(f, 'line', p.x - 9, p.z - 6); // rivals keep a second company too
      if (this.fp) fpStartExtras(this, f, p, th);
    }
    // frontier towns in remaining regions far from starts
    // 3.0: each state capital on the map is a neutral Capitol: a town that counts for the diplomatic victory
    if (this.map.capitals) for (const c of this.map.capitals) {
      if (used.has(c.region) && homes.some(([, h]) => h === c.region)) continue;
      const p = this.findSpot(c.x, c.z, 4.5, c.region) || this.findSpot(this.regions[c.region].cx, this.regions[c.region].cz, 4.5, c.region); if (!p) continue;
      const b = this.placeBuilding(NEUTRAL, 'town', p.x, p.z, true);
      b.townName = c.name; b.capitol = c.state; b.max = b.hp = Math.round(b.max * 1.6);
      this.clearTreesNear(p.x, p.z, 8); used.add(c.region);
    }
    if (this.fp) fpSecondSeats(this, used);
    const candidates = this.regions.filter(r => r.n > 120 && !used.has(r.id) && r.owner < 0 && !r.closed);
    candidates.sort((a, b) => this.R() - 0.5);
    let towns = 0; const townMax = Math.round(7 * Math.max(1, this.regions.length / 54));
    for (const rg of candidates) {
      if (towns >= townMax) break;
      const far = this.buildings.every(b => dist2(b.x, b.z, rg.cx, rg.cz) > 70 * 70);
      if (!far) continue;
      const p = this.findSpot(rg.cx, rg.cz, 4.5, rg.id); if (!p) continue;
      const b = this.placeBuilding(NEUTRAL, 'town', p.x, p.z, true);
      b.townName = rg.name;
      this.clearTreesNear(p.x, p.z, 8);
      towns++;
    }
    this.recalcRegions();
    if (this.map.style === 'geo') this.landComp(); // labelled while the game loads, not on the first order
    if (this.mission) this.missionStart();
    this.updateVision(true);
    if (this.mission) {
      this.say(`${this.mission.year}, ${this.mission.place}. Mission ${this.mission.n}: ${this.mission.name}. ${this.mission.goal}`, true);
      const ci = this.carryInfo;
      if (ci && ci.carried) this.say(`The soldiers who followed you home: ${ci.carried} ${ci.carried > 1 ? 'companies' : 'company'}.`, true);
      if (ci && ci.extra) this.say(`${ci.extra} ${ci.extra > 1 ? 'companies' : 'company'} of stragglers ${ci.extra > 1 ? 'have' : 'has'} fallen in behind you on the road.`, true);
    } else if (this.opts.campaign) {
      this.say('Spring 1863. The sun is black, the war is over, and the frontier belongs to whoever can hold it.', true);
      const ci = this.carryInfo;
      if (ci && ci.carried) this.say(`Your army from Ashby Crossing marches in: ${ci.carried} ${ci.carried > 1 ? 'companies' : 'company'}.`, true);
      if (ci && ci.extra) this.say(`${ci.extra} ${ci.extra > 1 ? 'companies' : 'company'} of stragglers ${ci.extra > 1 ? 'rejoin' : 'rejoins'} the colours.`, true);
    }
    else if (this.fp) {
      const S = STATES[this.fp.state], others = this.civSlots().filter(i => i !== this.player && this.factions[i].alive).map(i => this.fdef(i).name);
      this.say(`1861. Free Play, ${({ state: 'State', region: 'Region', nation: 'Nation' })[this.fp.size]} map. You lead ${S.name} from your plantation. Rivals: ${others.join(', ')}.`, true);
      this.say('Train Homesteaders at your Plantation House to found new ones on open land. Rivers, coasts and hills give buildings bonuses.', false);
    }
    else if (!this.mission) this.say(`${this.year()}: War between the States. Lead ${FACTIONS[this.player].name}.`, true);
  }
  // A mission starts after the Black Noon: moonglass has fallen, the Hollow have woken at their Rifts and the Freedom
  // Decree is law (the people on your land work as free, paid citizens). The dead gather first and raid later.
  missionStart() {
    this.opts.noon = 0;
    this.blackNoon(true);
    const C = this.factions[F.compact];
    C.accord = true; C.offerAccord = false; C.decreeT = 0; this.omenDone = true;
    for (const s of this.squads) if (s.f === F.compact && s.role === 'worker') this.markFreed(s);
    this.factions[F.hollow].res.dread = 0;
    // plantation houses face south, toward the default camera, so you see the portico
    for (const b of this.buildings) if (b.type === 'townhall' && this.isPlantation(b.f)) b.rot = 0;
  }
  clock() { // hour of day 0..24
    if (this.battle) return battleClock(this);
    const noon = this.opts.noon;
    if (this.t < noon) { const start = this.opts.campaign ? 11 : 7; return start + (12 - start) * this.t / noon; } // morning runs up to the Black Noon
    return ((12 + (this.t - noon) / 1080 * 24) % 24 + 24) % 24;
  }

  addNode(type, x, z, amt, extra) {
    const n = Object.assign({ id: this.nextId++, type, x, z, amt, max: amt }, extra || {});
    this.nodes.push(n); this.nodeById.set(n.id, n);
    return n;
  }
  ensureNear(type, x, z, count, rad, amt) {
    let have = 0;
    for (const n of this.nodes) if (n.type === type && n.amt > 0 && dist2(n.x, n.z, x, z) < rad * rad) have++;
    for (let i = have; i < count; i++) {
      for (let t = 0; t < 40; t++) {
        const a = this.R() * 6.28, d = this.R.range(12, rad);
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.isFree(px, pz, 2)) { const n = this.addNode(type, px, pz, amt, { kind: 0 }); this.clearTreesNear(px, pz, 3); break; }
      }
    }
  }
  clearTreesNear(x, z, r, defer) { // 3.8: a line of track rebuilds the grids once, at the end (defer)
    let n0 = 0; for (const n of this.nodes) if (n.type === 'tree' && n.amt > 0 && dist2(n.x, n.z, x, z) < r * r) { n.amt = 0; this.ev.push({ k: 'node', id: n.id }); n0++; }
    if (!defer) this.rebuildGrids();
    return n0;
  }

  // ---------- grids ----------
  // 2.4: cover has a direction. Every 2 m cell keeps a cover value (0 open, 1 light, 2 heavy), the direction from the cell
  // to the thing giving cover (0 = all round: woods, craters) and what is left when the fire comes from behind (coverBack:
  // a tree or the hole of a rifle pit still hides a man, a wall does not).
  rebuildGrids() {
    const { water, slope } = this.map;
    const nav = this.nav, cover = this.cover;
    if (!this.coverDir || this.coverDir.length !== GW * GH) { this.coverDir = new Uint8Array(GW * GH); this.coverBack = new Uint8Array(GW * GH); }
    this.coverDir.fill(0); this.coverBack.fill(0); this.coverStamp = (this.coverStamp || 0) + 1;
    for (let k = 0; k < GW * GH; k++) {
      nav[k] = water[k] === 2 ? 0 : slope[k] > 2.2 ? 0 : water[k] === 1 ? 18 : slope[k] > 1.2 ? 14 : 10;
      cover[k] = 0; this.bmap[k] = 0; this.treeCell[k] = -1;
    }
    for (const n of this.nodes) {
      if (n.amt <= 0) continue;
      const k = this.cellK(n.x, n.z); if (k < 0) continue;
      if (n.type === 'tree') { this.treeCell[k] = n.id; nav[k] = Math.max(nav[k], 16); this.putCover(k, 1, 0, 1); }
      else if (n.type === 'silver' || n.type === 'glass') { nav[k] = 0; this.stampCached(n, () => this.markCover(n.x, n.z, 3, 2)); }
    }
    for (const p of this.props) if (p.hp > 0) this.stampProp(p);
    for (const b of this.buildings) this.stampBuilding(b, true);
    this.bridgeN = new Uint8Array(GW * GH); for (const b of this.buildings) if (b.type === 'rail' && b.bridge && b.built) this.bridgeOn(b, true); if (this.bridgeN.some(v => v)) this._comp = null; // 3.8
  }
  // Props and ore never move, so the cells each one covers are worked out once and kept on it (_st: k, value, dir, back)
  stampCached(o, fn) {
    if (!o._st) { const col = this._col = []; fn(); this._col = null; Object.defineProperty(o, '_st', { value: Int32Array.from(col), enumerable: false, writable: true }); }
    const st = o._st; for (let i = 0; i < st.length; i += 4) this.putCover(st[i], st[i + 1], st[i + 2], st[i + 3]);
  }
  stampProp(p) {
    const k = this.cellK(p.x, p.z); if (k < 0) return;
    this.coverStamp = (this.coverStamp || 0) + 1;
    const C = PROP_COVER[p.type] || PROP_COVER[0];
    if (C.block) this.nav[k] = 0;
    this.stampCached(p, () => this.stampPropCells(p, k, C));
  }
  stampPropCells(p, k, C) {
    if (C.kind === 'point') this.markCover(p.x, p.z, C.r * (p.s || 1), C.v);
    else if (C.kind === 'line') this.markLine(p, C);
    else if (C.kind === 'pit') this.putCover(k, C.v, dirCode(Math.cos(p.rot), Math.sin(p.rot)), C.back);
    else { // all round (craters): the cell and its close neighbours
      const ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL);
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        if ((i * CELL + 1 - p.x) ** 2 + (j * CELL + 1 - p.z) ** 2 <= C.r * C.r) this.putCover(j * GW + i, C.v, 0, C.back);
      }
    }
  }
  // keep the better cover in a cell: a higher value wins; on a tie, all-round cover beats one-sided
  putCover(k, v, dir, back) {
    if (this._col) { this._col.push(k, v, dir, back); return; }
    const c = this.cover[k];
    // order-independent on ties (so a saved game rebuilds the same grid): all-round first, then the lower direction code
    const cd = this.coverDir[k];
    if (v > c || (v === c && cd !== 0 && (dir === 0 || dir < cd))) { this.cover[k] = v; this.coverDir[k] = dir; }
    if (back > this.coverBack[k]) this.coverBack[k] = back;
  }
  markCover(x, z, rad, v) { // heavy cover round a solid thing (boulder, ore, building): pointing at it from every side
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), rc = Math.ceil(rad / CELL);
    for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
      if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const dx = x - (i * CELL + 1), dz = z - (j * CELL + 1);
      this.putCover(j * GW + i, v, (Math.abs(dx) + Math.abs(dz) < 0.6) ? 0 : dirCode(dx, dz), 0);
    }
  }
  markLine(p, C) { // fences, stone walls and fallen logs protect the cells on both sides, facing the line
    const ax = Math.cos(p.rot), az = Math.sin(p.rot), half = C.half, reach = C.reach;
    const rc = Math.ceil((half + reach) / CELL), ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL);
    const dPos = dirCode(az, -ax), dNeg = dirCode(-az, ax); // the two faces of the line
    for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
      if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const dx = i * CELL + 1 - p.x, dz = j * CELL + 1 - p.z;
      const along = dx * ax + dz * az, perp = -dx * az + dz * ax;
      if (Math.abs(along) > half + 0.6 || Math.abs(perp) > reach) continue;
      // normal from the cell to the line; a cell sitting right on the line is covered from both sides only lightly
      const dir = Math.abs(perp) < 0.35 ? 0 : perp > 0 ? dPos : dNeg;
      this.putCover(j * GW + i, dir === 0 ? Math.min(1, C.v) : C.v, dir, C.back);
    }
  }
  // Effective cover of a figure at (x, z) against fire from (fx, fz): 0, 1 or 2. Sets this.lastFlank when the figure's
  // cover faces the wrong way (shot from the side or rear).
  coverAt(x, z, fx, fz) {
    this.lastFlank = false;
    const k = this.cellK(x, z); if (k < 0) return 0;
    const v = this.cover[k]; if (!v) return 0;
    const d = this.coverDir[k]; if (!d) return v;
    const tx = fx - x, tz = fz - z, L = Math.hypot(tx, tz) || 1;
    const c = (tx * DIR_C[d] + tz * DIR_S[d]) / L;
    if (c > 0.34) return v;                                   // facing the shooter (within about 70 degrees)
    const back = this.coverBack[k];
    if (c > -0.2) return Math.max(v - 1, back);               // oblique: the edge of the cover still helps a little
    this.lastFlank = true; return back;                       // shot from the side or behind
  }
  stampBuilding(b, on) {
    const def = BUILDINGS[b.type];
    if (def.berm) { if (on && b.built) this.stampBerm(b); return; }
    const r = def.r; const ci = Math.floor(b.x / CELL), cj = Math.floor(b.z / CELL), rc = Math.ceil(r / CELL);
    for (let j = cj - rc - 1; j <= cj + rc + 1; j++) for (let i = ci - rc - 1; i <= ci + rc + 1; i++) {
      if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const k = j * GW + i;
      const cx = i * CELL + 1 - b.x, cz = j * CELL + 1 - b.z;
      const inside = Math.abs(cx) < r && Math.abs(cz) < r;
      if (on) {
        if (inside && !def.flat) { this.nav[k] = 0; this.bmap[k] = b.id; }
        else if (inside && def.flat) { this.bmap[k] = b.id; }
        else if (!def.flat) {
          // a wall of the building: facing its nearest side (corners face out diagonally)
          const nx = Math.abs(cx) >= r ? -Math.sign(cx) : 0, nz = Math.abs(cz) >= r ? -Math.sign(cz) : 0;
          this.putCover(k, 2, BLD_DIR[(nx + 1) * 3 + nz + 1], 0);
        }
      }
    }
  }
  // a finished berm: cover on both faces of its line, and the bank slows anyone crossing it
  stampBerm(b) {
    const ln = { x: b.x, z: b.z, rot: b.lineRot || 0 };
    this.markLine(ln, BERM_COVER);
    const ax = Math.cos(ln.rot), az = Math.sin(ln.rot), ci = Math.floor(b.x / CELL), cj = Math.floor(b.z / CELL);
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) {
      if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const dx = i * CELL + 1 - b.x, dz = j * CELL + 1 - b.z, along = dx * ax + dz * az, perp = -dx * az + dz * ax, k = j * GW + i;
      if (Math.abs(along) <= 1.6 && Math.abs(perp) <= 1.0 && this.nav[k]) this.nav[k] = Math.max(this.nav[k], BERM_NAV);
    }
  }
  cellK(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    if (i < 0 || j < 0 || i >= GW || j >= GH) return -1;
    return j * GW + i;
  }
  regionAt(x, z) { const k = this.cellK(x, z); return k < 0 ? 255 : this.map.regionMap[k]; }
  isFree(x, z, r) {
    const rc = Math.ceil(r / CELL);
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
      if (i < 1 || j < 1 || i >= GW - 1 || j >= GH - 1) return false;
      const k = j * GW + i;
      if (this.nav[k] === 0 || this.map.water[k] || this.bmap[k] || this.map.slope[k] > 1.3) return false;
    }
    return true;
  }
  findSpot(x, z, r, rid) {
    for (let ring = 0; ring < 30; ring++) {
      const n = ring === 0 ? 1 : ring * 8;
      for (let s = 0; s < n; s++) {
        const a = s / n * Math.PI * 2 + ring * 0.37;
        const px = x + Math.cos(a) * ring * 2, pz = z + Math.sin(a) * ring * 2;
        if (rid !== undefined && this.regionAt(px, pz) !== rid) continue;
        if (this.isFreeIgnoreTrees(px, pz, r + 1)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }
  isFreeIgnoreTrees(x, z, r) {
    const rc = Math.ceil(r / CELL);
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
      if (i < 2 || j < 2 || i >= GW - 2 || j >= GH - 2) return false;
      const k = j * GW + i;
      if (this.map.water[k] || this.bmap[k] || this.map.slope[k] > 1.3) return false;
      if (this.nav[k] === 0 && this.treeCell[k] < 0) return false;
    }
    return true;
  }

  // ---------- pathfinding (A* on cell grid, octile) ----------
  nearestPassable(k) {
    if (this.nav[k]) return k;
    const ci = k % GW, cj = (k / GW) | 0;
    for (let r = 1; r < 25; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.abs(i - ci) !== r && Math.abs(j - cj) !== r) continue;
        if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        const kk = j * GW + i; if (this.nav[kk]) return kk;
      }
    }
    return k;
  }
  findPath(sx, sz, tx, tz, maxExp = 14000) {
    this.pfMiss = false;
    let s = this.cellK(sx, sz), g = this.cellK(clamp(tx, 1, W - 1), clamp(tz, 1, H - 1));
    if (s < 0 || g < 0) return [{ x: tx, z: tz }];
    s = this.nearestPassable(s); g = this.nearestPassable(g);
    // 3.0: on the big maps a goal across deep water or a cliff is not reachable at all; aim for the nearest ground on
    // this side instead of searching the whole map for it
    const comp = this.landComp();
    if (comp[s] && comp[g] && comp[s] !== comp[g]) { const g2 = this.nearestInComp(g, comp[s]); if (g2 < 0) return [{ x: tx, z: tz }]; g = g2; tx = (g % GW) * CELL + 1; tz = ((g / GW) | 0) * CELL + 1; }
    if (s === g) return [{ x: tx, z: tz }];
    // 3.1: a goal that could not be reached a moment ago (a herd in a fenced pasture, a man boxed in by buildings) gets
    // a short search for a few seconds instead of the full one on every retry
    const ff = this._pfFail || (this._pfFail = new Map()), fe = ff.get(g);
    if (fe !== undefined && this.t - fe < 8) maxExp = Math.min(maxExp, 1200);
    const st = ++this.curStamp;
    const heap = this.heap; heap.clear();
    const gS = this.gScore, par = this.parent, stamp = this.stamp, closed = this.closed, nav = this.nav;
    const gi = g % GW, gj = (g / GW) | 0;
    const hw = this.map.style === 'geo' ? 16 : 10; // a weighted heuristic on the geography maps: far fewer cells searched, paths a touch less straight
    const hfun = (k) => { const dx = Math.abs(k % GW - gi), dz = Math.abs(((k / GW) | 0) - gj); return (dx + dz + (1.414 - 2) * Math.min(dx, dz)) * hw; };
    stamp[s] = st; gS[s] = 0; par[s] = -1; heap.push(s, hfun(s));
    let best = s, bestH = hfun(s), exp = 0, found = false;
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
    while (heap.n > 0) {
      const k = heap.pop();
      if (closed[k] === st) continue;
      closed[k] = st;
      if (k === g) { found = true; break; }
      if (++exp > maxExp) break;
      const ci = k % GW, cj = (k / GW) | 0;
      for (let d = 0; d < 8; d++) {
        const ni = ci + DI[d], nj = cj + DJ[d];
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const nk = nj * GW + ni; const c = nav[nk]; if (!c) continue;
        if (d >= 4 && (!nav[cj * GW + ni] || !nav[nj * GW + ci])) continue;
        const ng = gS[k] + c * (d >= 4 ? 1.414 : 1);
        if (stamp[nk] !== st || ng < gS[nk]) {
          stamp[nk] = st; gS[nk] = ng; par[nk] = k;
          if (closed[nk] === st) closed[nk] = 0;
          const h = hfun(nk); heap.push(nk, ng + h);
          if (h < bestH) { bestH = h; best = nk; }
        }
      }
    }
    if (!found) { if (ff.size > 4000) ff.clear(); ff.set(g, fe !== undefined && this.t - fe < 8 ? fe : this.t); }
    else if (fe !== undefined) ff.delete(g);
    this.pfMiss = !found;
    let end = found ? g : best;
    const cells = [];
    for (let k = end, guard = 0; k !== -1 && guard < 20000; k = par[k], guard++) { cells.push(k); if (k === s) break; }
    cells.reverse();
    // string pulling
    const pts = [];
    let anchor = 0;
    for (let i = 2; i < cells.length; i++) {
      if (!this.lineClear(cells[anchor], cells[i])) { anchor = i - 1; pts.push(cells[anchor]); }
    }
    const out = pts.map(k => ({ x: (k % GW) * CELL + 1, z: ((k / GW) | 0) * CELL + 1 }));
    if (found) out.push({ x: tx, z: tz }); else out.push({ x: (end % GW) * CELL + 1, z: ((end / GW) | 0) * CELL + 1 });
    return out;
  }
  // 3.8: a finished trestle carries men over deep water: its cells can be walked, and the land on both banks joins
  bridgeCells(b) { const o = [], ci = Math.floor(b.x / CELL), cj = Math.floor(b.z / CELL); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (i < 0 || j < 0 || i >= GW || j >= GH) continue; const k = j * GW + i; if (this.map.water[k] === 2 && (i * CELL + 1 - b.x) ** 2 + (j * CELL + 1 - b.z) ** 2 < 2.6) o.push(k); } return o; }
  bridgeOn(b, quiet) { if (!this.bridgeN) this.bridgeN = new Uint8Array(GW * GH); const ks = this.bridgeCells(b); for (const k of ks) { this.bridgeN[k]++; this.nav[k] = 12; } if (ks.length && !quiet) { this._comp = null; this._pfFail = null; } }
  bridgeOff(b) { if (!this.bridgeN) return; const ks = this.bridgeCells(b); for (const k of ks) { if (this.bridgeN[k]) this.bridgeN[k]--; if (!this.bridgeN[k]) this.nav[k] = 0; } if (ks.length) { this._comp = null; this._pfFail = null; } }
  // connected pieces of dry, walkable ground (static: water and cliffs only), labelled once per game
  landComp() {
    if (this._comp) return this._comp;
    const { water, slope } = this.map, N = GW * GH, comp = new Int32Array(N), q = new Int32Array(N), br = this.bridgeN;
    const deep = (k) => water[k] === 2 && !(br && br[k]); // 3.8: a trestle joins the banks
    let id = 0;
    for (let k0 = 0; k0 < N; k0++) {
      if (comp[k0] || deep(k0) || slope[k0] > 2.2) continue;
      id++; let h = 0, t = 0; q[t++] = k0; comp[k0] = id;
      while (h < t) {
        const k = q[h++], i = k % GW;
        const nbs = [i + 1 < GW ? k + 1 : -1, i > 0 ? k - 1 : -1, k + GW < N ? k + GW : -1, k - GW];
        for (let n = 0; n < 4; n++) {
          const nk = nbs[n]; if (nk < 0 || comp[nk] || deep(nk) || slope[nk] > 2.2) continue;
          comp[nk] = id; q[t++] = nk;
        }
      }
    }
    return (this._comp = comp);
  }
  sameLand(x0, z0, x1, z1) { const c = this.landComp(), a = c[this.cellK(x0, z0)], b = c[this.cellK(x1, z1)]; return !a || !b || a === b; }
  nearestInComp(g, c) {
    const comp = this._comp, gi = g % GW, gj = (g / GW) | 0;
    for (let r = 1; r < 60; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = gi + di, j = gj + dj; if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const k = j * GW + i; if (comp[k] === c && this.nav[k]) return k;
    }
    return -1;
  }
  lineClear(a, b) {
    let x0 = a % GW, y0 = (a / GW) | 0; const x1 = b % GW, y1 = (b / GW) | 0;
    const base = this.nav[a];
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (let guard = 0; guard < 400; guard++) {
      const c = this.nav[y0 * GW + x0];
      if (!c || c > 15 && c !== base) return false;
      if (x0 === x1 && y0 === y1) return true;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return true;
  }

  // ---------- entity creation ----------
  stat(f, role, key, tier = 0) {
    const r = ROLES[role]; let v = r[key];
    if (v === undefined) return v;
    if (tier) { const TD = tierDef(role, tier); if (TD && TD.m[key]) v *= TD.m[key]; } // 3.7: the form a line has reached
    const fac = this.factions[f]; const fk = this.ruleKey(f);
    const m = UNIT_MULT[fk] && UNIT_MULT[fk][role];
    if (m && m[key]) v *= m[key];
    const tr = this.trait(f), tm = tr && tr.ustat && tr.ustat[role]; if (tm && tm[key]) v *= tm[key];
    const T = fac.techs;
    if (key === 'dmg') {
      if (T.minie && (role === 'line' || role === 'sharp')) v *= 1.15;
      if (T.rifled && role === 'art') v *= 1.2;
      if (T.galvanic && !ROLES[role].melee && !ROLES[role].hollow) v *= 1.15;
    }
    if (key === 'range') {
      if (T.rifled && role === 'art') v *= 1.2;
      if (T.lenses && role === 'sharp') v *= 1.2;
    }
    if (key === 'speed' && T.rails) v *= 1.12;
    const mn = this.fp && fac.mon; // 3.9 monuments
    if (mn) { if (mn === 'GA' && key === 'dmg' && (role === 'art' || role === 'elite')) v *= 1.15; if (mn === 'NC' && key === 'sight') v *= 1.15; if (mn === 'TX' && key === 'hp' && role === 'line') v *= 1.1; }
    if (key === 'heal' && T.hospitals) v *= 1.5;
    if (key === 'sight' && T.telegraph) v *= 1.2;
    return v;
  }
  sstat(s, key) { return this.stat(s.f, s.role, key, s.tier || 0); }
  rd(s) { return s.tier ? roleT(s.role, s.tier) : ROLES[s.role]; } // 3.7: the role with its form's properties
  costOf(f, role) {
    const c = Object.assign({}, ROLES[role].cost);
    const fk = this.ruleKey(f);
    const m = UNIT_MULT[fk] && UNIT_MULT[fk][role];
    if (m && m.cost) for (const k in c) c[k] = Math.round(c[k] * m.cost);
    const tr = this.trait(f), tc = tr && tr.ucost && tr.ucost[role]; if (tc) for (const k in c) c[k] = Math.round(c[k] * tc);
    if (mon(this, f) === 'GA' && (role === 'art' || role === 'elite')) for (const k in c) c[k] = Math.round(c[k] * 0.85); // 3.9 Augusta Powder Works
    // 3.1: each seat a power already holds makes the next homesteaders dearer (Civ's settler rule of thumb)
    if (ROLES[role].homestead) { const n = this.seatsOf(f) + this.squads.filter(q => q.f === f && q.role === role).length; for (const k in c) c[k] = Math.round(c[k] * (1 + 0.3 * Math.max(0, n - 1))); }
    return c;
  }
  // 3.1 terrain bonuses: on what's dropped at a camp, mill or seat, and on a tower's sight
  dropMul(b, res) {
    const tb = b && b.tb; if (!tb) return 1;
    if (tb.res === res || (tb.res === 'silver' && res === 'glass') || (b.type === 'townhall' && (res === 'food' || res === 'silver'))) return tb.m;
    return 1;
  }
  bSightMul(b) { return b.tb && b.tb.res === 'sight' ? b.tb.m : 1; }
  // ---------- 3.2 Free Play: renown and exceptional individuals (src/notables.js) ----------
  renownTick(dt) {
    for (const f of this.civSlots()) {
      const fc = this.factions[f]; if (!fc || fc.dead) continue;
      const rn = fc.renown || (fc.renown = { faith: 0, press: 0, arts: 0, war: 0 }), got = fc.renownN || (fc.renownN = { faith: 0, press: 0, arts: 0, war: 0 });
      for (const b of this.buildings) {
        if (b.f !== f || !b.built) continue; const D = BUILDINGS[b.type]; if (!D.renown) continue;
        const tm = b.tb && (b.tb.res === 'renown' || b.tb.res === 'influence') ? b.tb.m : 1;
        for (const k in D.renown) rn[k] += D.renown[k] * tm * dt * (f === this.player ? 1 : this.diff.gather) * (fc.mon === "LA" ? 1.5 : 1); // 3.9 St. Louis Cathedral
      }
      for (const k in rn) {
        const need = renownNeed(got[k]);
        if (rn[k] < need) continue;
        rn[k] -= need; got[k]++;
        const kinds = POOLS[k], kind = kinds[(got[k] - 1) % kinds.length];
        const n = { id: this.nextId++, kind, name: notableName(kind, this.R), sq: 0, t: this.t };
        (fc.notables || (fc.notables = [])).push(n);
        this.ev.push({ k: 'notable', f, id: n.id });
        if (f === this.player) this.say(`${n.name}, ${NOTABLES[kind].name}, joins your cause. Select a squad near your Plantation House or a cultural building and press N to appoint.`, true);
      }
      // the notables at work: a balladeer's influence and songs, a chaplain's care
      for (const n of fc.notables || []) {
        if (!n.sq) continue; const s = this.sqById.get(n.sq); if (!s) continue; const fx = NOTABLES[n.kind].fx;
        if (fx.inf) fc.influence += fx.inf * dt;
        if (fx.mend && this.t - s.lastHit > 5) for (const m of s.m) m.hp = Math.min(m.max, m.hp + fx.mend * dt);
      }
    }
    // a balladeer's songs reach the squads near the singer (refreshed each second)
    for (const s of this.squads) s.aura = 1;
    for (const s of this.squads) {
      if (s.nbk !== 'balladeer') continue; const A = NOTABLES.balladeer.fx;
      this.query(s.x, s.z, A.aura, (o) => { if (o.f === s.f && o.m && o.m.length) o.aura = A.auraDecay; });
    }
  }
  // 3.9: the monuments' gifts that work by the second
  monTick(dt) {
    for (const f of this.civSlots()) {
      const fc = this.factions[f], m = fc.mon; if (!m || !fc.alive) continue;
      if (m === 'MS') fc.res.food += 3 * dt;
      else if (m === 'TN') fc.influence += 1 * dt;
      else if (m === 'LA') fc.influence += 0.5 * dt;
      else if (m === 'AR') for (const s of this.squads) { if (s.f !== f || this.t - s.lastHit < 6 || ROLES[s.role].hollow) continue; const rg = this.regions[this.regionAt(s.x, s.z)]; if (rg && rg.owner === f) for (const q of s.m) q.hp = Math.min(q.max, q.hp + 0.6 * dt); }
    }
  }
  tech(f, id) { return cmdTech(this, f, id); }       // 3.7: pick or queue a technology (tech tree)
  techNow(f, id) { return cmdTechNow(this, f, id); }
  refit(f, ids) { return cmdRefit(this, f, ids); }
  buildTrain(f, bid) { return cmdBuildTrain(this, f, bid); } // 3.8: the through train
  scientist(f, id, how, bid) { return cmdScientist(this, f, id, how, bid); } // 3.8: settle or breakthrough   // 3.7: older squads take the newest form of their line
  convention(f) { return cmdConvention(this, f); } // 3.3: Statehood or the Free-States
  vote(yes) { return cmdVote(this, yes); } // 3.6: the player's vote at a rival's convention
  notable(f, id) { const fc = this.factions[f]; return fc && fc.notables ? fc.notables.find(n => n.id === id) : null; }
  // where a notable can be handed to a squad: near one of its own seats or cultural buildings
  appointOk(s) {
    if (!s || !s.m.length || s.gar) return 'Select one squad in the field';
    const R = ROLES[s.role]; if (R.worker || R.homestead || R.hollow) return 'Workers and homesteaders cannot take a notable';
    const near = this.buildings.some(b => b.f === s.f && b.built && (b.type === 'townhall' || BUILDINGS[b.type].renown) && dist2(b.x, b.z, s.x, s.z) < (APPOINT_R + b.r) ** 2);
    return near ? null : `Bring the squad within ${APPOINT_R} m of a Plantation House or a cultural building`;
  }
  cmdAppoint(f, nid, sid) {
    if (!this.fp) return 'Only in Free Play';
    const n = this.notable(f, nid), s = this.sqById.get(sid);
    if (!n) return 'No such notable'; if (!s || s.f !== f) return 'Not your squad';
    const e = this.appointOk(s); if (e) return e;
    if (n.sq === s.id) return null;
    if (n.sq) { const o = this.sqById.get(n.sq); if (o) { o.nb = 0; o.nbk = null; } }
    if (s.nb) { const old = this.notable(f, s.nb); if (old) old.sq = 0; } // the one there before goes back to the pool
    n.sq = s.id; s.nb = n.id; s.nbk = n.kind;
    this.ev.push({ k: 'appoint', f, id: n.id, sq: s.id });
    if (f === this.player) this.say(`${n.name} now rides with the ${this.unitName(f, s.role)}.`, false);
    return null;
  }
  cmdRelieve(f, sid) {
    const s = this.sqById.get(sid); if (!s || s.f !== f || !s.nb) return 'No notable with this squad';
    const e = this.appointOk(s); if (e) return e;
    const n = this.notable(f, s.nb); if (n) n.sq = 0; s.nb = 0; s.nbk = null; return null;
  }
  notableLost(s) {
    const fc = this.factions[s.f], n = this.notable(s.f, s.nb); if (!n) return;
    fc.notables = fc.notables.filter(x => x !== n);
    this.ev.push({ k: 'notableLost', f: s.f, id: n.id });
    if (s.f === this.player) this.say(`${n.name}, ${NOTABLES[n.kind].name}, fell with the ${this.unitName(s.f, s.role)}.`, true);
  }
  // 3.1: seats (town halls / plantation houses) a power holds, and whether homesteaders may settle at a spot
  seatsOf(f) { let n = 0; for (const b of this.buildings) if (b.f === f && b.type === 'townhall') n++; return n; }
  settleOk(f, x, z) {
    if (x < 10 || z < 10 || x > W - 10 || z > H - 10) return 'Too close to the edge';
    const rid = this.regionAt(x, z), r = this.regions[rid], k = this.cellK(x, z);
    if (!r || k < 0 || this.map.water[k]) return 'Cannot settle on water';
    if (r.closed) return 'Foreign land';
    if (r.owner >= 0 && r.owner !== f && r.owner !== F.hollow) return 'Someone else holds this land';
    if (this.buildings.some(b => b.region === rid && (b.type === 'townhall' || b.type === 'town' || b.type === 'rift'))) return 'There is already a seat in this region';
    if (this.buildings.some(b => (b.type === 'townhall' || b.type === 'town') && dist2(b.x, b.z, x, z) < SETTLE_MIN_D * SETTLE_MIN_D)) return `Too close to another seat (${SETTLE_MIN_D} m)`;
    if (!this.isFree(x, z, BUILDINGS.townhall.r)) return 'Blocked';
    for (const n of this.nodes) if (n.amt > 0 && n.type !== 'tree' && dist2(n.x, n.z, x, z) < (BUILDINGS.townhall.r + 2) ** 2) return 'Too close to a resource';
    return null;
  }
  cmdSettle(ids, x, z) {
    let n = 0;
    for (const id of ids) { const s = this.sqById.get(id); if (!s || !ROLES[s.role].homestead) continue; s.order = { type: 'settle', x, z, t: 0 }; s.gar = 0; this.repath(s, x, z); n++; }
    return n ? null : 'Select homesteaders';
  }
  doSettle(s, dt) {
    const o = s.order;
    if (dist2(s.x, s.z, o.x, o.z) > 9) { if (!s.path && this.pathBudget-- > 0) this.repath(s, o.x, o.z); o.t = 0; return; }
    s.path = null; s.working = 1; o.t += dt;
    if (o.t < SETTLE_TIME) return;
    const err = this.settleOk(s.f, o.x, o.z);
    if (err) { if (s.f === this.player) this.say(`The homesteaders cannot settle here: ${err.toLowerCase()}.`, true); s.order = { type: 'idle' }; return; }
    this.clearTreesNear(o.x, o.z, 10);
    const th = this.placeBuilding(s.f, 'townhall', o.x, o.z, true);
    if (this.isPlantation(s.f)) th.rot = 0;
    for (let w = 0; w < 2; w++) { const q = this.spawnSquad(s.f, 'worker', o.x + Math.cos(w * 2.5) * 7, o.z + Math.sin(w * 2.5) * 7); if (this.factions[s.f].accord) this.markFreed(q); }
    s.settled = true; s.m.length = 0; // gone into the new house: removed at the top of the next tick
    this.recalcRegions(); this.rebuildGrids();
    this.ev.push({ k: 'settle', f: s.f, x: o.x, z: o.z, id: th.id });
    const rn = this.regions[th.region] ? this.regions[th.region].name : 'new land';
    if (s.f === this.player) this.say(`Homesteaders found a new ${this.buildingName(s.f, 'townhall').toLowerCase()} at ${rn}.`, true);
  }
  // 3.0: a power's Free Play trait (null elsewhere) and building costs after it
  trait(f) { if (!this.roster) return null; const fc = this.factions[f]; if (!fc) return null; if (fc._tr === undefined) fc._tr = traitOf(this.roster[f]); return fc._tr; }
  bcost(f, type) {
    const base = BUILDINGS[type].cost, tr = this.trait(f), m = tr && tr.bcost && tr.bcost[type];
    if (!m) return base; const c = {}; for (const k in base) c[k] = Math.round(base[k] * m); return c;
  }
  unitName(f, role, tier = 0) {
    const TD = tier && tierDef(role, tier); if (TD) return TD.name; // 3.7: a later form has its own name
    const fk = this.lookKey(f), n = (UNIT_NAMES[fk] && UNIT_NAMES[fk][role]) || UNIT_NAMES.compact[role] || role;
    if (n.includes('{adj}')) { const d = this.fp && this.roster[f], S = d && STATES[d.state]; return n.replace('{adj}', S ? S.adj : 'State'); }
    return n;
  }
  buildingName(f, type) {
    if (this.isPlantation(f) && type === 'townhall') return 'Plantation House';
    if (type === 'monument' && this.fp) { const st = monState(this, f); if (st) return MONUMENTS[st].name; } // 3.9
    const fk = this.lookKey(f); return (BUILD_NAMES[fk] && BUILD_NAMES[fk][type]) || BUILDINGS[type].name;
  }

  spawnSquad(f, role, x, z) {
    const R = ROLES[role]; const n = R.members;
    const tier = this.fp ? tierOf(this.factions[f], role) : 0; // 3.7: the newest form this power knows
    const hp = this.stat(f, role, 'hp', tier);
    const sq = { id: this.nextId++, f, role, x, z, hx: 0, hz: 1, m: [], order: { type: 'idle' }, path: null, pi: 0, target: 0, cd: this.R() * 1.5,
      supp: 0, curse: 0, curseT: 0, vet: 0, kills: 0, carry: null, acd: 0, lastHit: -99, moving: false, coverV: 0, stuck: 0, home: null };
    if (tier) sq.tier = tier;
    for (let i = 0; i < n; i++) {
      const o = this.formationOffset(i, n, role);
      sq.m.push({ x: x + o.lx, z: z + o.lz, hp, max: hp, lx: o.lx, lz: o.lz, tx: 0, tz: 0, cx: null, cz: null, skin: Math.floor(this.R() * 5), walk: this.R() * 6 });
    }
    if (role === 'worker' && f === F.compact && this.factions[f].accord) { if (this.R() < 0.9) this.markFreed(sq); else for (const m of sq.m) m.skin = 3 + (this.R() < 0.5 ? 1 : 0); }
    if (role === 'root' || role === 'elder') this.markFreed(sq);
    this.squads.push(sq); this.sqById.set(sq.id, sq);
    this.ev.push({ k: 'spawn', id: sq.id });
    return sq;
  }
  formationOffset(i, n, role) {
    if (n === 1) return { lx: 0, lz: 0 };
    const sp = (role === 'cav' || role === 'hound') ? 2.4 : role === 'elite' || role === 'gatling' ? 2.2 : role === 'ghoul' ? 1.3 : 1.6;
    const perRow = n <= 4 ? n : Math.ceil(n / 2);
    const row = Math.floor(i / perRow), col = i % perRow;
    const cnt = Math.min(perRow, n - row * perRow);
    return { lx: (col - (cnt - 1) / 2) * sp + (row % 2 ? sp * 0.4 : 0), lz: row * sp * 0.9 };
  }
  placeBuilding(f, type, x, z, complete) {
    const def = BUILDINGS[type];
    const b = { id: this.nextId++, f, type, x, z, r: def.r, hp: complete ? def.hp : def.hp * 0.1, max: def.hp, prog: complete ? 1 : 0, built: !!complete,
      queue: [], qt: 0, rally: null, research: null, rt: 0, atkCd: 0, farmer: 0, region: this.regionAt(x, z), lastHit: -99, rot: (this.R() * 4 | 0) * Math.PI / 2 };
    if (this.fp) { const tb = terrainBonus(this, f, type, x, z); if (tb) b.tb = tb; } // 3.1: what the ground here adds
    this.buildings.push(b); this.bById.set(b.id, b);
    this.stampBuilding(b, true);
    // remove trees under footprint
    for (const n of this.nodes) if (n.type === 'tree' && n.amt > 0 && Math.abs(n.x - x) < def.r + 1 && Math.abs(n.z - z) < def.r + 1) { n.amt = 0; this.ev.push({ k: 'node', id: n.id }); }
    if (def.claim && complete) this.recalcRegions();
    if (type === 'monument' && this.fp) { b.mst = monState(this, f); b.rot = 0; if (complete && b.mst) monumentDone(this, b); } // 3.9: faces the camera, as a landmark should
    this.ev.push({ k: 'bspawn', id: b.id });
    return b;
  }

  // ---------- helpers ----------
  isEnemy(a, b) {
    if (a === b || a < 0 || b < 0) return false;
    if (a === NEUTRAL || b === NEUTRAL) return false;
    return this.war[a][b];
  }
  ownerOf(id) { const s = this.sqById.get(id); if (s) return s.f; const b = this.bById.get(id); return b ? b.f : -1; }
  entity(id) { return this.sqById.get(id) || this.bById.get(id); }
  popOf(f) {
    let used = 0, cap = 0;
    for (const s of this.squads) if (s.f === f) used += ROLES[s.role].pop;
    for (const b of this.buildings) if (b.f === f) {
      if (b.built && BUILDINGS[b.type].pop) cap += BUILDINGS[b.type].pop;
      for (const q of b.queue) used += ROLES[q.role].pop;
      if (b.type === 'town' && b.built) cap += 5;
    }
    return { used, cap: Math.min(cap, 200) };
  }
  canAfford(f, cost) { const r = this.factions[f].res; for (const k in cost) { if (k === 'influence') { if (this.factions[f].influence < cost[k]) return false; } else if ((r[k] || 0) < cost[k]) return false; } return true; }
  pay(f, cost) { const fc = this.factions[f]; for (const k in cost) { if (k === 'influence') fc.influence -= cost[k]; else fc.res[k] -= cost[k]; } }
  refund(f, cost, frac = 1) { const r = this.factions[f].res; for (const k in cost) if (k !== 'influence') r[k] += cost[k] * frac; }
  say(text, important, f) { this.msgs.push({ t: this.t, text, important: !!important }); if (this.msgs.length > 60) this.msgs.shift(); this.ev.push({ k: 'msg', text, important: !!important }); }
  year() { const fc = this.factions[this.player]; return ERAS[Math.min(3, fc.era - 1)].year; }
  noonHappened() { return this.t >= this.opts.noon; }
  regionOwned(f) { return this.regions.filter(r => r.owner === f); }

  // ---------- regions ----------
  recalcRegions() {
    const prev = this.regions.map(r => r.owner);
    const claim = new Map();
    for (const b of this.buildings) {
      const def = BUILDINGS[b.type];
      if (!(def.claim || b.type === 'town') || !b.built) continue;
      if (b.type === 'town' && b.f === NEUTRAL) continue;
      const rid = b.region; if (rid === 255) continue;
      const cur = claim.get(rid);
      const prio = b.type === 'townhall' || b.type === 'town' || b.type === 'rift' ? 3 : b.type === 'fort' ? 2 : 1;
      if (!cur || prio > cur.prio || (prio === cur.prio && b.f === prev[rid])) claim.set(rid, { f: b.f, prio });
    }
    for (const r of this.regions) {
      const c = claim.get(r.id);
      if (c) { r.owner = c.f; r.cult = 0; }
      else if (r.cult && r.owner >= 0 && this.factions[r.owner].alive) { /* cultural claim persists */ }
      else if (r.blight && this.factions[F.hollow].active) r.owner = F.hollow;
      else r.owner = -1;
      if (prev[r.id] !== r.owner) {
        this.ev.push({ k: 'region', id: r.id });
        if (prev[r.id] >= 0 && this.factions[prev[r.id]] && this.factions[prev[r.id]].kind !== 'neutral') {
          this.factions[prev[r.id]].regionsLost++;
          if (this.hasUnion() && prev[r.id] === F.union && r.owner === this.player) this.factions[F.union].resolve -= 8;
        }
        if (r.owner === this.player && prev[r.id] !== this.player) this.say(`${r.name} joins our territory.`);
        if (prev[r.id] === this.player && r.owner !== this.player) this.say(`We lost ${r.name}.`, true);
      }
    }
  }
  canClaimRegion(f, rid) {
    const r = this.regions[rid]; if (!r || !r.n || r.closed) return false;
    if (r.owner === f) return false;
    const adj = r.nb.some(n => this.regions[n].owner === f);
    if (!adj) return false;
    if (r.owner < 0) return true;
    if (r.owner === F.hollow) return true; // reclaim blighted land
    // conquest: enemy region with no claim building left
    if (this.isEnemy(f, r.owner)) return !this.buildings.some(b => b.region === rid && b.f === r.owner && BUILDINGS[b.type].claim && b.built);
    return false;
  }
  placementOk(f, type, x, z) {
    const def = BUILDINGS[type];
    if (!def) return 'Unknown building';
    const fc = this.factions[f];
    if ((def.era || 1) > fc.era) return `Needs era ${def.era}`;
    if (def.accord && !fc.accord) return 'Needs the Crossroads Accord';
    if (def.fpOnly && !this.fp) return 'Only in Free Play';
    if (def.tech && !fc.techs[def.tech]) return `Research ${TECH_BY[def.tech] ? TECH_BY[def.tech].name : def.tech} first`;
    if (def.tlvl && this.fp && topLevel(fc) < def.tlvl) return `Opens at level ${def.tlvl} of the tech tree`; // 3.7
    if (def.berm) return this.bermOk(f, x, z);
    if (def.rail) return this.railOk(f, x, z);
    if (type === 'townhall' && this.fp && this.seatsOf(f) > 0) return 'In Free Play, Homesteaders found new seats: train them at your seat';
    if (type === 'monument' && this.fp) { const e = monumentOk(this, f); if (e) return e; } // 3.9
    if (type === 'lodestar' && this.fp) return 'Not in Free Play: there the railroad is the road to a scientific victory'; // 3.7
    if (type === 'lodestar' && !fc.techs.lodestar) return 'Research Lodestar Theory first';
    if (type === 'lodestar' && this.buildings.some(b => b.f === f && b.type === 'lodestar')) return 'Only one Lodestar Engine';
    if (def.limit && this.buildings.filter(b => b.f === f && b.type === type).length >= def.limit) return `At most ${def.limit} of these`;
    if (x < 8 || z < 8 || x > W - 8 || z > H - 8) return 'Too close to the edge';
    const rid = this.regionAt(x, z);
    if (rid === 255) return 'Cannot build on water';
    const own = this.regions[rid].owner === f;
    if (!own) {
      if (!(type === 'outpost' || type === 'townhall' || type === 'fort')) return 'Must be inside your territory';
      if (!this.canClaimRegion(f, rid)) return 'Region must border your territory and be unclaimed';
      if (this.buildings.some(b => b.region === rid && b.f === f && BUILDINGS[b.type].claim)) return 'Already claiming this region';
    }
    if (!this.isFree(x, z, def.r)) return 'Blocked';
    if (this.buildings.some(o => BUILDINGS[o.type].berm && Math.abs(o.x - x) < def.r + 1.8 && Math.abs(o.z - z) < def.r + 1.8)) return 'Blocked by a berm';
    for (const n of this.nodes) if (n.amt > 0 && n.type !== 'tree' && dist2(n.x, n.z, x, z) < (def.r + 2) ** 2) return 'Too close to a resource';
    return null;
  }

  // a berm is a field work: anywhere on dry, fairly level ground, clear of buildings, ore and other berms
  // 3.3: track goes over dry land and rivers (a trestle), not the sea, not through buildings, not across enemy land
  railWater(x, z) { const k = this.cellK(x, z); return k >= 0 && this.map.water[k] > 0; }
  railOk(f, x, z, fast) { // fast: skip the look for track already there (3.8: route planning)
    if (x < 3 || z < 3 || x > W - 3 || z > H - 3) return 'Too close to the edge';
    const k = this.cellK(x, z); if (k < 0) return 'Off the map';
    if (this.map.water[k] && !(this.map.riverD && this.map.riverD[k] < 14)) return 'Cannot lay track at sea';
    if (!this.map.water[k] && this.map.slope[k] > 2.2) return 'Too steep';
    if (!this.map.water[k] && this.nav[k] === 0 && !this.bmap[k]) return 'Blocked'; // a boulder, a wall, ore
    if (this.bmap[k]) { const o = this.bById.get(this.bmap[k]); if (!o || o.type !== 'rail') return 'Blocked'; }
    if (!fast && this.buildings.some(o => o.type === 'rail' && o.f === f && dist2(o.x, o.z, x, z) < 1.6 * 1.6)) return 'Track is already there'; // 3.8: another power's line may be crossed
    const rid = this.regionAt(x, z), r = this.regions[rid];
    if (r && r.closed) return 'Foreign land';
    if (r && r.owner >= 0 && r.owner !== f && r.owner !== F.hollow && this.war[f][r.owner] && this.factions[r.owner].joined !== f) return 'Enemy land';
    return null;
  }
  bermOk(f, x, z) {
    if (x < 6 || z < 6 || x > W - 6 || z > H - 6) return 'Too close to the edge';
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 1 || j < 1 || i >= GW - 1 || j >= GH - 1) return 'Too close to the edge';
      const k = j * GW + i;
      if (this.map.water[k]) return 'Cannot build on water';
      if (this.bmap[k]) return 'Blocked';
      if (this.map.slope[k] > 1.6) return 'Too steep';
      if (this.nav[k] === 0 && this.treeCell[k] < 0) return 'Blocked';
    }
    for (const n of this.nodes) if (n.amt > 0 && n.type !== 'tree' && dist2(n.x, n.z, x, z) < 3.2 * 3.2) return 'Too close to a resource';
    if (this.buildings.some(o => BUILDINGS[o.type].berm && dist2(o.x, o.z, x, z) < 2.0 * 2.0)) return 'Another berm is there';
    return null;
  }
  // 2.7: lay a berm from (x0, z0) to (x1, z1): one segment every BERM_STEP; blocked spots are skipped, each segment is
  // paid for as it is laid out. Workers raise them one after another (afterBuild sends them on to the next).
  cmdBuildLine(f, ids, type, x0, z0, x1, z1) {
    const def = BUILDINGS[type]; if (!def || !def.line) return 'Not a line';
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.min(def.rail ? RAIL_MAX : BERM_MAX, Math.max(1, Math.round(L / BERM_STEP) + 1));
    const th = L > 0.5 ? Math.atan2(z1 - z0, x1 - x0) : 0;
    const placed = []; let blocked = 0, poor = 0, why = null, felled = 0;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const err = this.placementOk(f, type, x, z); if (err) { blocked++; why = why || err; continue; }
      let dc = this.bcost(f, type); const bridge = def.rail && this.railWater(x, z);
      if (def.rail && this.factions[f].techs.shovels) { const c3 = {}; for (const k in dc) c3[k] = Math.round(dc[k] * 0.75); dc = c3; } // 3.7 steam shovels
      if (def.rail && mon(this, f) === 'AL') { const c5 = {}; for (const k in dc) c5[k] = Math.round(dc[k] * 0.6); dc = c5; } // 3.9 Tannehill Furnace
      const heavy = def.rail && this.factions[f].techs.steelrail; // 3.8: after Steel Rails, track goes down as heavy rail
      if (heavy) { const c4 = {}; for (const k in dc) c4[k] = Math.round(dc[k] * HEAVY_EXTRA); dc = c4; }
      if (bridge) { const c2 = {}; for (const k in dc) c2[k] = dc[k] * BRIDGE_COST; dc = c2; }
      if (!this.canAfford(f, dc)) { poor++; continue; }
      this.pay(f, dc);
      if (def.rail) felled += this.clearTreesNear(x, z, 1.8, true);
      const b = this.placeBuilding(f, type, x, z, false); b.lineRot = th; b.rot = -th; if (bridge) b.bridge = true; if (heavy) { b.heavy = true; b.max = Math.round(b.max * 1.6); } placed.push(b);
    }
    if (felled) this.rebuildGrids();
    if (!placed.length) return poor ? 'Not enough resources' : why || 'Blocked';
    if (ids && ids.length) this.cmdRepair(ids, placed[0].id);
    return { placed, blocked, poor };
  }

  // ---------- garrisons (2.7) ----------
  // 2.8: a building's interior goes with the model it is drawn with (see garrison.js modelKey)
  modelKey(b) { return modelKey(b.type, this.lookKey(b.f), this.isPlantation(b.f), b.mst); }
  garDef(b) { if (!b || !b.built || !BUILDINGS[b.type].garrison) return null; const k = garKey(b.type, this.lookKey(b.f), this.isPlantation(b.f), b.mst); return k ? GARRISON[k] : null; }
  garSquads(b) { return this.squads.filter(s => s.gar === b.id); }
  garMenFast(b) { return this._garN ? this._garN.get(b.id) || 0 : this.garMen(b); }
  garMen(b) { let n = 0; for (const s of this.squads) if (s.gar === b.id) n += s.m.length; return n; }
  garRoom(b) { const d = this.garDef(b); return d ? d.posts.length - this.garMen(b) : 0; }
  // 2.8: room for men of one role. Embrasures take only guns and gun teams, everything else only infantry, so fill the
  // posts with the men already inside (and on their way, pend = roles), the pickiest first, and count what is left.
  garRoomFor(b, role, pend) {
    const d = this.garDef(b); if (!d) return 0;
    const occ = []; for (const s of this.squads) if (s.gar === b.id) for (let i = 0; i < s.m.length; i++) occ.push(s.role);
    if (pend) occ.push(...pend);
    const fits = (r) => d.posts.reduce((n, p) => n + (allows(p, r) ? 1 : 0), 0);
    occ.sort((a, c) => fits(a) - fits(c));
    const took = new Uint8Array(d.posts.length);
    for (const r of occ) { let j = -1; for (let i = 0; i < d.posts.length; i++) if (!took[i] && allows(d.posts[i], r) && (j < 0 || (d.posts[i].only && !d.posts[j].only))) j = i; if (j >= 0) took[j] = 1; }
    let n = 0; for (let i = 0; i < d.posts.length; i++) if (!took[i] && allows(d.posts[i], role)) n++;
    return n;
  }
  pendingRoles(b, except) { const r = []; for (const s of this.squads) if (s !== except && s.order.type === 'garrison' && s.order.b === b.id && !s.gar) for (let i = 0; i < s.m.length; i++) r.push(s.role); return r; }
  canGarrison(s, b) {
    if (!b) return GAR_ROLES.has(s.role) || GUN_ROLES.has(s.role);
    const d = this.garDef(b); return !!d && d.posts.some(p => allows(p, s.role));
  }
  doorOf(b) { const d = this.garDef(b) || GARRISON[garKey(b.type, this.lookKey(b.f), this.isPlantation(b.f), b.mst)]; return d ? toWorld(b, d.door.x, d.door.z) : toWorld(b, 0, b.r + 1); }
  // 2.8 Defilade-style floor order: the player tells the garrison which floor to hold first (-1 = let them choose)
  cmdGarFloor(bid, sec) { const b = this.bById.get(bid); const d = this.garDef(b); if (!d) return; b.pref = sec >= 0 && sec < d.secs.length && b.pref !== sec ? sec : -1; this.assignPosts(b, true); }
  cmdGarrison(ids, bid) {
    const b = this.bById.get(bid); const d = this.garDef(b);
    if (!d) return 'Cannot garrison that';
    const pend = this.pendingRoles(b); let sent = 0, full = 0, wrong = 0; // men already on their way count as inside
    for (const id of ids) {
      const s = this.sqById.get(id); if (!s || s.f !== b.f) continue;
      if (!this.canGarrison(s, b)) { wrong++; continue; }
      if (s.gar === b.id) continue;
      if (s.m.length > this.garRoomFor(b, s.role, pend)) { full++; continue; }
      for (let i = 0; i < s.m.length; i++) pend.push(s.role);
      if (s.gar) this.leaveGarrison(s, true);
      const dp = this.doorOf(b); s.order = { type: 'garrison', b: b.id }; s.target = 0; this.repath(s, dp.x, dp.z); sent++;
    }
    if (sent) return full ? `No room inside for ${full} more squad${full > 1 ? 's' : ''}` : null;
    return full ? 'No room inside' : wrong ? (d.posts.some(p => p.only) ? 'Guns, gun teams and infantry only' : d.posts.every(p => p.kind === 'shelter') ? 'Only infantry can go inside' : 'Only infantry can garrison') : null;
  }
  enterGarrison(s, b) {
    if (this.garRoomFor(b, s.role, this.pendingRoles(b, s)) < s.m.length) { s.order = { type: 'idle' }; s.path = null; if (s.f === this.player) this.say(`No room in the ${this.buildingName(b.f, b.type)}.`); return false; }
    s.gar = b.id; s.order = { type: 'hold' }; s.path = null; s.target = 0; s.x = b.x; s.z = b.z; s.dug = false;
    for (const m of s.m) { m.cx = null; m.post = -1; m.gy = m.gy || 0; m.rp = this.t + REPOST_TIME; }
    this.assignPosts(b, true);
    this.ev.push({ k: 'garrison', id: s.id, b: b.id });
    if (s.f === this.player) this.ev.push({ k: 'learn', what: 'garrison', f: s.f, id: s.id });
    return true;
  }
  // out through the door; pinned and hurt when the building came down on them
  leaveGarrison(s, quiet, hurt) {
    const b = this.bById.get(s.gar), dp = b ? this.doorOf(b) : { x: s.x, z: s.z };
    const ox = b ? dp.x - b.x : 0, oz = b ? dp.z - b.z : 1, ol = Math.hypot(ox, oz) || 1;
    s.x = dp.x + ox / ol * 1.5; s.z = dp.z + oz / ol * 1.5; s.hx = ox / ol; s.hz = oz / ol;
    const k = this.cellK(s.x, s.z); if (k >= 0 && !this.nav[k]) { const kk = this.nearestPassable(k); s.x = (kk % GW) * CELL + 1; s.z = ((kk / GW) | 0) * CELL + 1; }
    s.m.forEach((m, i) => { const a = i * 2.4; m.x = s.x + Math.cos(a) * (0.4 + i * 0.25); m.z = s.z + Math.sin(a) * (0.4 + i * 0.25); m.gy = 0; m.post = undefined; m.rp = 0; m.cx = null; m.fy = undefined; });
    s.gar = 0; s.gsm = 1; s.order = { type: 'idle' }; s.path = null; s.still = 0; s.target = 0;
    if (hurt) { for (const m of s.m.slice()) this.damageMember(s, m, m.max * EJECT_DMG, null); s.supp = 100; s.lastHit = this.t; }
    else if (!quiet) this.takeCover(s);
    this.ev.push({ k: 'ungarrison', id: s.id });
  }
  cmdUngarrison(ids) { for (const id of ids) { const s = this.sqById.get(id); if (s && s.gar) this.leaveGarrison(s, false); } }
  cmdUnload(bid) { const b = this.bById.get(bid); if (b) for (const s of this.garSquads(b)) this.leaveGarrison(s, false); }
  // where the garrison should face: the latest fire on the building (5 s), else the nearest enemy close by.
  // Under shellfire with no enemy infantry near, the men take to the bombproof and the roofed posts.
  garThreat(b) {
    let x = null, z = null, inf = false, bd = 1e12;
    if (!this.sgrid) this.buildSpatial();
    this.query(b.x, b.z, 36, (t) => {
      if (!this.isEnemy(b.f, t.f) || !t.m.length || (t.conc && !t.spot && !ROLES[t.role].hollow && dist2(t.x, t.z, b.x, b.z) > 15 * 15)) return;
      const d = dist2(t.x, t.z, b.x, b.z);
      if (d < bd) { bd = d; x = t.x; z = t.z; }
      if (d < SHELL_NEAR * SHELL_NEAR && t.role !== 'art' && t.role !== 'titan') inf = true;
    });
    if (b.thT !== undefined && this.t - b.thT < 5) { x = b.thX; z = b.thZ; }
    const shell = b.shellT !== undefined && this.t - b.shellT < 5 && !inf;
    return x === null && !shell ? null : { x, z, shell };
  }
  assignPosts(b, force) {
    const d = this.garDef(b); if (!d) return;
    if (!force && this.t - (b.asT ?? -99) < POST_EVERY) return;
    b.asT = this.t;
    const men = []; for (const s of this.squads) if (s.gar === b.id) for (const m of s.m) men.push({ s, m });
    if (!men.length) return;
    const th = this.garThreat(b);
    const W = d.posts.map(p => postWorld(b, p));
    const cand = [];
    for (let a = 0; a < men.length; a++) {
      const s = men[a].s, R = ROLES[s.role];
      for (let i = 0; i < d.posts.length; i++) {
        const p = d.posts[i], K = POST_KIND[p.kind], w = W[i]; let v;
        if (!allows(p, s.role)) continue;                                        // 2.8: guns at embrasures, infantry elsewhere
        if (th && th.shell) v = K.fire ? 4 - blastOf(p) * 4 : 6;                 // shelling: the bombproof, then roofed posts
        else if (th) {
          const dx = th.x - w.x, dz = th.z - w.z, L = Math.hypot(dx, dz) || 1, c = (w.dx * dx + w.dz * dz) / L;
          v = K.fire ? (c >= K.arc ? 8 + c * 2 : 2 + c) : 1;
          if (K.high) v += 1.5;
        } else v = K.fire ? 4 + (K.high ? 1 : 0) : 1;
        if (K.high && s.role === 'sharp') v += 3;                              // marksmen to the platform, belfry, upper floor
        if (b.pref >= 0 && p.sec === b.pref) v += K.fire ? (th && th.shell ? 0 : 3) : 12; // the floor the player ordered held
        if (R.dmg === 0) v = K.fire ? -5 : 9;                                    // healers keep out of the firing line
        if (men[a].m.post === i) v += 0.6;                                       // keep his post on a near tie
        cand.push(v, a, i);
      }
    }
    const order = []; for (let i = 0; i < cand.length; i += 3) order.push(i);
    order.sort((p, q) => cand[q] - cand[p]);
    const took = new Uint8Array(d.posts.length), done = new Uint8Array(men.length);
    for (const o of order) {
      const a = cand[o + 1], i = cand[o + 2];
      if (done[a] || took[i]) continue;
      done[a] = 1; took[i] = 1;
      const m = men[a].m; if (m.post !== i) { if (m.post >= 0) m.rp = this.t + REPOST_TIME; m.post = i; }
    }
  }
  // per tick for a garrisoned squad (replaces movement, cover and the usual combat)
  garTick(s, R, dt) {
    const b = this.bById.get(s.gar), d = this.garDef(b);
    if (!b || !d || b.f !== s.f) { this.leaveGarrison(s, true); return; }
    s.x = b.x; s.z = b.z; s.coverV = 2; s.cvf = 2; s.flk = 0; s.conc = false; s.spot = false; s.moving = false;
    s.supp = Math.max(0, s.supp - 10 * dt * (s.cmd ? BUILDINGS.hq.command.supp : 1) * (nfx(s).decay || 1) * (s.aura || 1)); // walls steady the men
    this.assignPosts(b);
    let gsm = 1;
    for (const m of s.m) { const p = d.posts[m.post]; if (!p) continue; if (p.kind === 'shelter') m.hp = Math.min(m.max, m.hp + (p.heal || 1.0) * dt); else if (m.rp <= this.t) gsm = Math.max(gsm, POST_KIND[p.kind].sight || 1); }
    s.gsm = gsm; // 2.8: men at an upper window, belfry or platform see further
    const o = s.order;
    if (o.type === 'cast') {
      const A = ABILITIES[this.rd(s).ability];
      if (dist2(s.x, s.z, o.x, o.z) <= A.range * A.range && s.acd <= 0) this.castAbility(s, o.x, o.z);
      s.order = { type: 'hold' };
    }
    if (R.heal) this.doHeal(s, dt);
    if (!R.worker && R.dmg > 0) this.garCombat(s, R, dt, b, d);
  }
  postReach(s, p) { const K = POST_KIND[p.kind]; return K.fire ? this.sstat(s, 'range') * (nfx(s).range || 1) * K.range : 0; }
  // can the man at post p (world w) fire at (tx, tz), dd away?
  postCanFire(p, w, tx, tz, reach, m) {
    const K = POST_KIND[p.kind]; if (!K.fire || (m && m.rp > this.t)) return false;
    const dx = tx - w.x, dz = tz - w.z, L = Math.hypot(dx, dz) || 1;
    if (L > reach || L < K.minR) return false;
    return (w.dx * dx + w.dz * dz) / L >= K.arc;
  }
  garCombat(s, R, dt, b, d) {
    let reach = 0; for (const m of s.m) { const p = d.posts[m.post]; if (p) reach = Math.max(reach, this.postReach(s, p)); }
    if (!reach) { s.target = 0; return; }
    let t = null;
    if (s.order.type === 'attack') { t = this.entity(s.order.id); if (!t || !this.isEnemy(s.f, t.f) || (t.m && !t.m.length)) { s.order = { type: 'hold' }; t = null; } }
    if (!t) {
      t = s.target ? this.entity(s.target) : null;
      if (t && (!this.isEnemy(s.f, t.f) || (t.m && !t.m.length) || (!t.m && t.hp <= 0))) t = null;
      if (!t || this.t % 1 < dt) { const e = this.findEnemy(s, reach + 2, true); if (e) t = e; }
    }
    if (t && t.m && !this.canSpot(s, t)) t = null;
    if (!t) { s.target = 0; return; }
    s.target = t.id;
    const dd = Math.sqrt(dist2(s.x, s.z, t.x, t.z)) - (t.m ? 0 : t.r);
    if (dd > reach + 2) { if (s.order.type !== 'attack') s.target = 0; return; }
    if (s.cd <= 0) { this.fire(s, t, Math.max(0, dd)); s.cd = this.sstat(s, 'rof') * (0.85 + this.R() * 0.3); }
  }
  // the building is losing its fight: splinters and falling timbers hurt one man inside each time a share of its health goes
  garSpill(b, dmg) {
    b.spill = (b.spill || 0) + dmg;
    if (b.spill < b.max * SPILL) return;
    b.spill = 0;
    const exposed = []; const d = this.garDef(b); if (!d) return;
    for (const s of this.squads) if (s.gar === b.id) for (const m of s.m) { const p = d.posts[m.post]; if (!p || p.kind !== 'shelter') exposed.push([s, m]); }
    if (!exposed.length) return;
    const [s, m] = exposed[(this.R() * exposed.length) | 0];
    this.damageMember(s, m, SPILL_DMG, null);
  }
  // fort powder magazine: hit by a shell while the fort is badly knocked about, it can go up
  magazineBlast(b, src) {
    b.magGone = true;
    this.ev.push({ k: 'magazine', x: b.x, z: b.z, id: b.id, f: b.f });
    const d = this.garDef(b);
    for (const s of this.squads.filter(q => q.gar === b.id)) {
      for (const m of s.m.slice()) { const p = d && d.posts[m.post]; if (!p || p.kind !== 'shelter') this.damageMember(s, m, MAG_MEN * (0.7 + this.R() * 0.6), src); }
      s.supp = Math.min(100, s.supp + 60); s.lastHit = this.t;
    }
    if (b.f === this.player) this.say(`The powder magazine at our ${this.buildingName(b.f, b.type)} has exploded!`, true);
    else if (src && src.f === this.player) this.say(`A shell touched off the enemy's powder magazine!`, true);
    this.damageBuilding(b, b.max * MAG_DMG, src);
  }

  // ---------- commands (player and AI) ----------
  cmdMove(ids, x, z, amove) {
    const sqs = ids.map(id => this.sqById.get(id)).filter(Boolean);
    const n = sqs.length; if (!n) return;
    // spread destinations in a block formation
    const cols = Math.ceil(Math.sqrt(n));
    let cx = 0, cz = 0; for (const s of sqs) { cx += s.x; cz += s.z; } cx /= n; cz /= n;
    const dx = x - cx, dz = z - cz, dl = Math.hypot(dx, dz) || 1; const fx = dx / dl, fz = dz / dl;
    sqs.forEach((s, i) => {
      if (s.gar) this.leaveGarrison(s, true);
      const r = Math.floor(i / cols), c = i % cols;
      const ox = (c - (cols - 1) / 2) * 9, oz = -r * 8;
      const tx = x + (-fz) * ox + fx * oz, tz = z + fx * ox + fz * oz;
      s.order = { type: amove ? 'amove' : 'move', x: n > 1 ? tx : x, z: n > 1 ? tz : z };
      s.target = 0; this.repath(s, s.order.x, s.order.z);
      if (s.carry && s.role === 'worker' && !amove) { /* keep carry */ }
    });
  }
  cmdAttack(ids, tid) {
    for (const id of ids) { const s = this.sqById.get(id); if (!s) continue; s.order = { type: 'attack', id: tid }; s.target = tid; s.path = null; }
  }
  cmdStop(ids) { for (const id of ids) { const s = this.sqById.get(id); if (s) { s.order = { type: s.gar ? 'hold' : 'idle' }; s.path = null; s.target = 0; } } }
  cmdHold(ids) { for (const id of ids) { const s = this.sqById.get(id); if (s) { s.order = { type: 'hold' }; s.path = null; } } }
  cmdRetreat(ids) {
    for (const id of ids) {
      const s = this.sqById.get(id); if (!s) continue;
      if (s.gar) this.leaveGarrison(s, true);
      const th = this.nearestBuilding(s.f, s.x, s.z, b => b.type === 'townhall' || b.type === 'fort' || b.type === 'town');
      if (!th) continue;
      s.order = { type: 'retreat', x: th.x + 7, z: th.z + 7 }; s.target = 0; this.repath(s, th.x + 7, th.z + 7);
    }
  }
  cmdGather(ids, nid) {
    const n = this.nodeById.get(nid) || this.bById.get(nid);
    if (!n) return;
    for (const id of ids) {
      const s = this.sqById.get(id); if (!s || s.role !== 'worker') continue;
      s.order = { type: 'gather', node: nid, st: 'to', kind: n.type }; s.path = null; s.target = 0;
      if (n.type === 'farm' && n.f === s.f) n.farmer = s.id;
    }
  }
  cmdBuild(f, ids, type, x, z, rot) {
    const err = this.placementOk(f, type, x, z);
    if (err) return err;
    const cost = this.bcost(f, type);
    if (!this.canAfford(f, cost)) return 'Not enough resources';
    this.pay(f, cost);
    const b = this.placeBuilding(f, type, x, z, false);
    if (rot !== undefined && rot !== null && isFinite(rot)) b.rot = rot;          // 2.8: a battery faces where it was aimed
    this.cmdRepair(ids, b.id);
    return b;
  }
  cmdRepair(ids, bid) {
    for (const id of ids) {
      const s = this.sqById.get(id); if (!s || s.role !== 'worker') continue;
      // remember what the worker was gathering, so it goes back to it once the building is up (AoE-style)
      const prev = s.order.type === 'gather' ? { type: 'gather', node: s.order.node, st: 'to', kind: s.order.kind } : s.order.type === 'build' ? s.order.prev : null;
      s.order = { type: 'build', b: bid, prev: prev || null }; s.path = null;
    }
  }
  // after finishing a building: drop sites put their builder on the nearest matching resource, farms get their builder
  // as farmer, anything else sends the builder back to what it was gathering before
  afterBuild(s, b) {
    const def = BUILDINGS[b.type], prev = s.order.prev;
    if (def.line) { // on along the bank (or the line) to the next stretch still to raise
      const nb = this.nearestBuilding(s.f, b.x, b.z, o => o.type === b.type && !o.built && dist2(o.x, o.z, b.x, b.z) < 18 * 18);
      if (nb) { s.order = { type: 'build', b: nb.id, prev }; s.path = null; return; }
    }
    if (def.farm && !b.farmer) { b.farmer = s.id; s.order = { type: 'gather', node: b.id, st: 'to', kind: 'farm' }; s.path = null; return; }
    if (def.drop) {
      const kinds = def.drop.flatMap(r => r === 'food' ? ['herd'] : r === 'wood' ? ['tree'] : [r]);
      if (prev && prev.kind && kinds.includes(prev.kind)) { s.order = prev; s.path = null; return; }
      if (def.drop.includes('food')) {
        const farm = this.nearestBuilding(s.f, b.x, b.z, f => BUILDINGS[f.type].farm && f.built && !f.farmer && dist2(f.x, f.z, b.x, b.z) < 20 * 20);
        if (farm && b.type !== 'townhall') { farm.farmer = s.id; s.order = { type: 'gather', node: farm.id, st: 'to', kind: 'farm' }; s.path = null; return; }
      }
      if (b.type !== 'townhall') {
        let nn = null, nd = 22 * 22;
        for (const k of kinds) { const n = this.nearestNode(k, b.x, b.z, 22); if (n) { const d = dist2(n.x, n.z, b.x, b.z); if (d < nd) { nd = d; nn = n; } } }
        if (nn) { this.cmdGather([s.id], nn.id); return; }
      }
    }
    if (prev) { s.order = prev; s.path = null; return; }
    s.order = { type: 'idle' }; s.path = null;
  }
  cmdTrain(bid, role) {
    const b = this.bById.get(bid); if (!b || !b.built) return 'Not ready';
    const def = BUILDINGS[b.type]; const f = b.f; const fc = this.factions[f];
    const trains = b.type === 'town' ? ['worker', 'line'] : def.trains || [];
    if (!trains.includes(role)) return 'Cannot train here';
    const R = ROLES[role];
    if (R.fpOnly && !this.fp) return 'Only in Free Play';
    if (R.era > fc.era) return `Needs era ${R.era}`;
    if (R.accord && !fc.accord) return 'Needs the Crossroads Accord';
    if (R.limit && this.squads.filter(s => s.f === f && s.role === role).length + this.buildings.reduce((a, bb) => a + bb.queue.filter(q => q.role === role && bb.f === f).length, 0) >= R.limit) return `Limit ${R.limit}`;
    if (b.queue.length >= 5) return 'Queue full';
    let worker = null;
    if (R.fromWorker) {
      let bd = 16 * 16;
      for (const s of this.squads) if (s.f === f && s.role === 'worker' && s.freed) { const d = dist2(s.x, s.z, b.x, b.z); if (d < bd) { bd = d; worker = s; } }
      if (!worker) return 'Needs a Freedman worker standing near the Lodge';
    }
    const pop = this.popOf(f);
    if (pop.used + R.pop - (worker ? 1 : 0) > pop.cap) return 'Need more houses';
    const cost = this.costOf(f, role);
    if (!this.canAfford(f, cost)) return 'Not enough resources';
    this.pay(f, cost);
    if (worker) { this.removeSquad(worker); this.ev.push({ k: 'promote', x: worker.x, z: worker.z }); }
    b.queue.push({ role, t: 0, cost });
    return null;
  }
  cmdCancel(bid, idx) {
    const b = this.bById.get(bid); if (!b) return;
    if (idx === 'research' && b.research) { this.refund(b.f, b.research.cost); b.research = null; return; }
    const q = b.queue.splice(idx, 1)[0]; if (q) this.refund(b.f, q.cost);
  }
  cmdResearch(bid, tech) {
    const b = this.bById.get(bid); if (!b || !b.built || b.research) return 'Busy';
    const fc = this.factions[b.f];
    if (this.fp) return tech === 'era' ? 'In Free Play, eras come with the levels of the tech tree' : 'In Free Play, research comes from the tech tree'; // 3.7
    if (tech === 'era') {
      if (b.type !== 'townhall') return 'Use a Town Hall';
      if (fc.era < 2) return 'The world is not ready';
      if (fc.era >= 4) return 'Final era reached';
      if (this.buildings.some(bb => bb.f === b.f && bb.research && bb.research.id === 'era')) return 'Already advancing';
      const E = ERAS[fc.era]; if (!this.canAfford(b.f, E.cost)) return 'Not enough resources';
      this.pay(b.f, E.cost); b.research = { id: 'era', t: 0, time: E.time, cost: E.cost };
      return null;
    }
    const T = TECHS.find(t => t.id === tech); if (!T) return 'Unknown';
    if (b.type !== 'academy') return 'Use an Academy';
    if (fc.techs[tech]) return 'Already known';
    if (T.era > fc.era) return `Needs era ${T.era}`;
    if (this.buildings.some(bb => bb.f === b.f && bb.research && bb.research.id === tech)) return 'Already researching';
    if (!this.canAfford(b.f, T.cost)) return 'Not enough resources';
    const tr = this.trait(b.f);
    this.pay(b.f, T.cost); b.research = { id: tech, t: 0, time: T.time * (tr && tr.research || 1), cost: T.cost };
    return null;
  }
  cmdRally(bid, x, z, node = 0) { const b = this.bById.get(bid); if (b) b.rally = node ? { x, z, node } : { x, z }; }
  cmdAbility(ids, x, z) {
    let used = false;
    for (const id of ids) {
      const s = this.sqById.get(id); if (!s) continue;
      const ab = this.rd(s).ability; if (!ab || s.acd > 0) continue;
      const A = ABILITIES[ab];
      if (dist2(s.x, s.z, x, z) > A.range * A.range) { if (s.gar) continue; s.order = { type: 'cast', x, z }; this.repath(s, x, z); used = true; continue; }
      this.castAbility(s, x, z); used = true;
    }
    return used;
  }
  castAbility(s, x, z) {
    const ab = this.rd(s).ability; const A = ABILITIES[ab];
    s.acd = A.cd; s.order = { type: s.gar ? 'hold' : 'idle' }; s.path = null;
    this.ev.push({ k: 'cast', ab, x, z, sx: s.x, sz: s.z, f: s.f });
    for (const t of this.squads) {
      if (dist2(t.x, t.z, x, z) > (A.radius + 3) ** 2) continue;
      if (this.isEnemy(s.f, t.f)) {
        const mult = ROLES[t.role].hollow && A.vsHollow ? A.vsHollow : 1;
        if (A.dmg) for (const mm of t.m.slice()) if (dist2(mm.x, mm.z, x, z) < A.radius * A.radius) this.damageMember(t, mm, A.dmg * mult * (0.8 + this.R() * 0.4), s);
        if (A.supp) t.supp = Math.min(100, t.supp + A.supp);
        if (A.curse) { t.curse = 0.4; t.curseT = A.curse; }
        if (A.mark) { t.markT = A.mark; t.lastHit = this.t; }
      } else if (t.f === s.f && A.heal) {
        for (const mm of t.m) mm.hp = Math.min(mm.max, mm.hp + A.heal);
        t.supp = 0;
      }
    }
    if (A.dmg) for (const b of this.buildings) if (this.isEnemy(s.f, b.f) && dist2(b.x, b.z, x, z) < (A.radius + b.r) ** 2) this.damageBuilding(b, A.dmg * (b.type === 'rift' ? 2 : 0.5), s);
  }
  cmdMarket(f, sell, buy) {
    // sell 100 of `sell` for silver or buy 100 of `buy` with silver
    const fc = this.factions[f];
    const m = fc.market || (fc.market = { food: 100, wood: 100, glass: 160 });
    const mk = this.buildings.filter(b => b.f === f && b.type === 'market' && b.built);
    if (!mk.length) return 'Need a Market';
    const tm = Math.max(...mk.map(b => b.tb ? b.tb.m : 1)) * (mon(this, f) === 'SC' ? 1.25 : 1); // 3.1: a market on a river or the coast trades better; 3.9 the Exchange
    if (sell) {
      if (fc.res[sell] < 100) return 'Not enough';
      fc.res[sell] -= 100; fc.res.silver += Math.round(m[sell] * 0.75 * tm); m[sell] = Math.max(25, m[sell] - 6);
    } else if (buy) {
      const price = Math.round(m[buy] * 1.25 / tm); if (fc.res.silver < price) return 'Not enough silver';
      fc.res.silver -= price; fc.res[buy] += 100; m[buy] = Math.min(400, m[buy] + 6);
    }
    return null;
  }

  // diplomacy actions by the player (or AI) toward faction `t`
  diplo(f, t, action) {
    const fa = this.factions[f], ft = this.factions[t];
    if (!ft || !ft.alive || t === F.hollow || ft.joined >= 0) return 'Not possible';
    const say = (s) => { if (f === this.player || t === this.player) this.say(s, true); };
    if (action === 'pact') return cmdPact(this, f, t); // 3.3 Nation map: non-aggression, once the Free-States are declared
    if (action === 'envoy') {
      if (fa.influence < 40) return 'Need 40 influence';
      fa.influence -= 40; this.rel[f][t] = this.rel[t][f] = Math.min(100, this.rel[f][t] + 15);
      say(t === this.player ? `${fa.name} sends envoys to you. Relations improve.` : `Envoys sent to ${ft.name}. Relations improve.`); return null;
    }
    if (action === 'gift') {
      if (fa.res.silver < 150) return 'Need 150 silver';
      fa.res.silver -= 150; ft.res.silver += 150; this.rel[f][t] = this.rel[t][f] = Math.min(100, this.rel[f][t] + 10);
      say(t === this.player ? `${fa.name} sends you a gift of 150 silver.` : `A gift of silver reaches ${ft.name}.`); return null;
    }
    if (action === 'war') {
      if (this.war[f][t]) return 'Already at war';
      this.war[f][t] = this.war[t][f] = true; this.rel[f][t] = this.rel[t][f] = Math.min(this.rel[f][t], -50);
      say(`${fa.name} declares war on ${ft.name}!`); return null;
    }
    if (action === 'peace') {
      if (!this.war[f][t]) return 'Not at war';
      const synd = this.ruleKey(t) === 'outlaws';
      if (synd && fa.influence < 120) return 'The Syndicate wants 120 influence of protection';
      const accept = this.rel[t][f] > -25 || this.strength(t) < this.strength(f) * 0.6 || (synd && fa.influence >= 120);
      if (this.hasUnion() && t === F.union && f === this.player) return 'The Union will not make peace. Break its resolve.';
      if (!accept) { this.rel[f][t] = this.rel[t][f] = this.rel[f][t] + 3; return `${ft.name} refuses peace`; }
      if (synd) fa.influence -= 120;
      this.war[f][t] = this.war[t][f] = false; this.rel[f][t] = this.rel[t][f] = Math.max(this.rel[f][t], -10);
      say(`Peace between ${fa.name} and ${ft.name}.`); return null;
    }
    if (action === 'pressure') {
      if (!this.hasUnion() || t !== F.union) return 'Only the Union';
      if (fa.influence < 120) return 'Need 120 influence';
      fa.influence -= 120; ft.resolve -= 10;
      say(`Pamphlets and peace societies sap Union resolve (${Math.max(0, Math.round(ft.resolve))}).`); return null;
    }
    if (action === 'join') {
      if (this.hasUnion() && t === F.union) return 'The Union never joins. Break its resolve instead.';
      const cost = this.joinCost(f);
      if (this.war[f][t]) return 'Make peace first';
      if (this.rel[t][f] < 60) return 'Relations must be 60 or more';
      if (fa.influence < cost) return `Need ${cost} influence`;
      if (this.score(f) < this.score(t) * 0.7) return `${ft.name} sees no reason to join a weaker power`;
      fa.influence -= cost; this.joinFaction(t, f); return null;
    }
    return 'Unknown';
  }
  cmdDecree(f, forced) {
    const fa = this.factions[f];
    if (!this.canDecree(f)) return 'Only a Southern state can pass the Decree';
    if (fa.accord) return 'Already passed';
    if (!forced) {
      if (this.t < ORDER.omens && !fa.offerAccord) return 'Not yet';
      if (fa.influence < ORDER.cost.influence) return `Need ${ORDER.cost.influence} influence`;
      fa.influence -= ORDER.cost.influence;
    }
    fa.accord = true; fa.offerAccord = false; fa.decreeT = this.t;
    if (f === this.player) this.say(this.storyText(forced ? STORY.forced : STORY.decree), true);
    this.ev.push({ k: 'decree', forced: !!forced });
    // freedmen join the workforce as paid citizens
    const th = this.bById.get(fa.capital) || this.nearestBuilding(f, 0, 0, b => b.type === 'townhall');
    if (th) for (let i = 0; i < 4; i++) { const s = this.spawnSquad(f, 'worker', th.x + Math.cos(i * 1.6) * (th.r + 3), th.z + Math.sin(i * 1.6) * (th.r + 3)); this.markFreed(s); }
    return null;
  }
  markFreed(s) { s.freed = true; for (const m of s.m) m.skin = this.R() < 0.5 ? 0 : 1; }
  townCost(f) { return 150 + 50 * this.buildings.filter(b => b.type === 'town' && b.f === f).length; }
  canWinTown(f, b) {
    if (!b || b.type !== 'town' || b.f !== NEUTRAL) return 'Not a free town';
    const r = this.regions[b.region];
    const near = r.owner === f || r.nb.some(n => this.regions[n].owner === f);
    if (!near) return 'Your territory must border the town';
    return null;
  }
  cmdWinTown(f, bid) {
    const b = this.bById.get(bid); const err = this.canWinTown(f, b); if (err) return err;
    const cost = this.townCost(f); const fc = this.factions[f];
    if (fc.influence < cost) return `Need ${cost} influence`;
    fc.influence -= cost; this.captureTown(b, f); return null;
  }
  cultCost(f) { return 60 + 12 * this.regions.filter(r => r.owner === f).length; }
  cmdCultClaim(f, rid) {
    const r = this.regions[rid]; if (!r) return 'No region';
    if (!(r.owner < 0 || r.owner === F.hollow) || !this.canClaimRegion(f, rid)) return 'Must be unclaimed and border your land';
    if (this.buildings.some(b => b.region === rid && (b.type === 'rift' || b.type === 'town'))) return 'Something else holds this land';
    const cost = this.cultCost(f); const fc = this.factions[f];
    if (fc.influence < cost) return `Need ${cost} influence`;
    fc.influence -= cost; r.owner = f; r.cult = 1; r.blight = 0;
    this.ev.push({ k: 'region', id: r.id });
    if (f === this.player) this.say(`Settlers and newspapers win over ${r.name}.`);
    return null;
  }
  joinCost(f) { return 250 + 100 * this.factions.filter(x => x.joined === f).length; }
  joinFaction(t, f) {
    const ft = this.factions[t];
    ft.joined = f;
    for (let o = 0; o < this.NS; o++) { this.war[t][o] = this.war[o][t] = this.war[f][o]; this.rel[t][o] = this.rel[o][t] = this.rel[f][o]; }
    this.war[t][f] = this.war[f][t] = false; this.rel[t][f] = this.rel[f][t] = 100;
    this.say(`${ft.name} joins ${this.factions[f].name} as a free ally!`, true);
    this.ev.push({ k: 'join', f: t, to: f });
  }
  strength(f) {
    let s = 0;
    for (const q of this.squads) if (q.f === f && q.role !== 'worker') s += q.m.reduce((a, m) => a + m.hp, 0) * (this.sstat(q, 'dmg') + 2) / (this.sstat(q, 'rof') || 1);
    return s / 100;
  }
  score(f) {
    const fc = this.factions[f]; if (!fc.alive) return 0;
    const regions = this.regions.filter(r => r.owner === f).length;
    const pop = this.popOf(f).used;
    return Math.round(regions * 12 + pop + fc.era * 40 + Object.keys(fc.techs).length * 15 + this.strength(f) * 0.6);
  }

  // ---------- main step ----------
  step(dt) {
    if (this.outcome || this.paused) { this.ev.length = 0; return; }
    dt = Math.min(dt, 0.1);
    this.t += dt;
    this.moveSquads(dt);
    // 4.0: the logic tick (every 0.1 s) is cut in three parts a third of a tick apart. Small games (the battles, the first
    // minutes) still run the whole tick at once, as before; once there are more than STAGGER_N squads, each part updates
    // a third of the squads (by id) and one of buildings / computer powers / vision, so no single frame carries a whole
    // tick. Every squad still gets dt = TICK once every TICK.
    this.acc += dt;
    while (this.acc >= SUB_TICK - 1e-9) {
      this.acc -= SUB_TICK;
      if (!this.ph) this.nb = this.squads.length > STAGGER_N ? 3 : 1;
      if (this.nb === 3) this.tickPart(TICK, this.ph);
      else if (this.ph === 2) this.tick(TICK);
      this.ph = ((this.ph || 0) + 1) % 3;
    }
  }
  tickPart(dt, ph) {
    this.pathBudget = 14;
    this.buildSpatial();
    this.updateSquads(dt, ph, 3);
    // the computer powers' turns: the same number a tick as before, spread over the three parts (at most one in a part
    // while the queue is short)
    if (this._aiQ && this._aiQ.length) { const n = Math.ceil(this.factions.length / 8), k = Math.ceil(n / 3); for (let i = 0; i < k && this._aiQ.length; i++) this.aiHook.one(this, this._aiQ.shift(), 1); }
    if (ph === 0) this.updateBuildings(dt);
    else if (ph === 1) {
      this.slowAcc += dt;
      if (this.slowAcc >= 1) { this.slowAcc -= 1; this.slow(1); }
    } else {
      this.visAcc += dt;
      if (this.visAcc >= 0.25) { this.visAcc = 0; this.updateVision(false); }
    }
  }
  tick(dt) {
    this.pathBudget = 40;
    this.buildSpatial();
    this.updateSquads(dt);
    this.updateBuildings(dt);
    this.slowAcc += dt;
    if (this.slowAcc >= 1) { this.slowAcc -= 1; this.slow(1); }
    if (this._aiQ && this._aiQ.length) { const n = Math.ceil(this.factions.length / 8); for (let i = 0; i < n && this._aiQ.length; i++) this.aiHook.one(this, this._aiQ.shift(), 1); }
    this.visAcc += dt;
    if (this.visAcc >= 0.25) { this.visAcc = 0; this.updateVision(false); }
  }

  buildSpatial() {
    this._garN = this._garN || new Map(); this._garN.clear();
    for (const s of this.squads) if (s.gar) this._garN.set(s.gar, (this._garN.get(s.gar) || 0) + s.m.length);
    this.cellSize = 16; this.sgw = Math.ceil(W / 16); this.sgh = Math.ceil(H / 16);
    if (!this.sgrid) this.sgrid = Array.from({ length: this.sgw * this.sgh }, () => []);
    for (const c of this.sgrid) c.length = 0;
    for (const s of this.squads) {
      const i = clamp(Math.floor(s.x / 16), 0, this.sgw - 1), j = clamp(Math.floor(s.z / 16), 0, this.sgh - 1);
      this.sgrid[j * this.sgw + i].push(s);
    }
    if (!this.bgrid) this.bgrid = Array.from({ length: this.sgw * this.sgh }, () => []);
    for (const c of this.bgrid) c.length = 0;
    for (const b of this.buildings) {
      const i = clamp(Math.floor(b.x / 16), 0, this.sgw - 1), j = clamp(Math.floor(b.z / 16), 0, this.sgh - 1);
      this.bgrid[j * this.sgw + i].push(b);
    }
  }
  query(x, z, r, fn, buildings) {
    const g = buildings ? this.bgrid : this.sgrid;
    const i0 = clamp(Math.floor((x - r) / 16), 0, this.sgw - 1), i1 = clamp(Math.floor((x + r) / 16), 0, this.sgw - 1);
    const j0 = clamp(Math.floor((z - r) / 16), 0, this.sgh - 1), j1 = clamp(Math.floor((z + r) / 16), 0, this.sgh - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const e of g[j * this.sgw + i]) fn(e);
  }
  findEnemy(s, range, noB) {
    let best = null, bd = range * range;
    const R = ROLES[s.role];
    this.query(s.x, s.z, range, (t) => {
      if (!this.isEnemy(s.f, t.f) || !t.m.length) return;
      if (t.gar && R.melee) return;                       // melee goes for the building instead
      if (t.conc && !this.canSpot(s, t)) return; // concealed in cover beyond spotting range (2.4)
      const d = dist2(s.x, s.z, t.x, t.z);
      let w = d;
      if (R.vsHollow && ROLES[t.role].hollow) w *= 0.5;
      if (t.role === 'worker') w *= 1.4;
      if (t.gar) w *= 1.6;                                // men behind walls are a poor target
      if (w < bd) { bd = w; best = t; }
    });
    if (!best && !R.worker && !noB) {
      let bb = null, bbd = range * range;
      this.query(s.x, s.z, range + 8, (b) => {
        if (!this.isEnemy(s.f, b.f) || BUILDINGS[b.type].noTarget) return;
        const d = dist2(s.x, s.z, b.x, b.z) - b.r * b.r;
        if (d < bbd) { bbd = d; bb = b; }
      }, true);
      return bb;
    }
    return best;
  }
  // Can squad s see squad t? A concealed squad (still, in cover, quiet) is seen only within SPOT_FRAC of the spotter's
  // sight (sharpshooters hide better). The Hollow find the living by other senses and ignore concealment.
  spotRange(s, t) { const fx = nfx(s); return Math.max(8, this.sstat(s, 'sight') * (s.gsm || 1) * (fx.sight || 1) * (ROLES[t.role].stealth ? 0.45 * (fx.spot ? 1.25 : 1) : (fx.spot || SPOT_FRAC))); }
  canSpot(s, t) {
    if (!t.conc || ROLES[s.role].hollow) return true;
    const r = this.spotRange(s, t); if (dist2(s.x, s.z, t.x, t.z) <= r * r) return true;
    return this.towerSees(s.f, t.x, t.z, true); // 2.8: a signal tower of ours finds hidden men for everyone
  }
  // 2.8: signal towers (list rebuilt every second in slow()). spot: finds hidden troops; else: can see the spot (observation)
  towerSees(f, x, z, spot) {
    const L = this._sig && this._sig[f]; if (!L) return false;
    for (const b of L) { const D = BUILDINGS[b.type], r = (D.sight * this.bSightMul(b) + b.r) * (spot ? D.spot : 1); if (dist2(b.x, b.z, x, z) <= r * r) return true; }
    return false;
  }
  // what the player sees of squad s (fog of war and concealment)
  seen(s) {
    if (s.f === this.player || (s.f >= 0 && s.f !== NEUTRAL && this.factions[s.f] && this.factions[s.f].joined === this.player)) return true;
    return this.visibleAt(s.x, s.z) && (!s.conc || !!s.spot);
  }
  nearestBuilding(f, x, z, pred) {
    let best = null, bd = 1e12;
    for (const b of this.buildings) if (b.f === f && (!pred || pred(b))) { const d = dist2(b.x, b.z, x, z); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  nearestNode(type, x, z, maxR = 1e9, pred) {
    let best = null, bd = maxR * maxR;
    for (const n of this.nodes) {
      if (n.type !== type || n.amt <= 0) continue;
      if (pred && !pred(n)) continue;
      const d = dist2(n.x, n.z, x, z); if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  repath(s, x, z) {
    s.path = this.findPath(s.x, s.z, x, z); s.pi = 0; s.stuck = 0;
    s.pfMiss = this.pfMiss ? (s.pfMiss || 0) + 1 : 0; // 3.1: times in a row this squad's goal could not be reached
  }

  // per-frame smooth movement
  moveSquads(dt) {
    for (const s of this.squads) {
      const R = ROLES[s.role];
      if (s.gar) { this.moveGarrison(s, dt); continue; }
      let sp = this.sstat(s, 'speed');
      if (s.supp > 50) sp *= 0.6;
      if (s.supp > 90 && s.order.type !== 'retreat') sp = 0;
      if (s.order.type === 'retreat') sp *= 1.25;
      s.moving = false;
      if (s.path && s.pi < s.path.length && sp > 0) {
        const p = s.path[s.pi];
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
        const k = this.cellK(s.x, s.z); const terr = k >= 0 && this.nav[k] ? 10 / Math.max(10, this.nav[k]) : 1;
        const step = sp * dt * (R.fly ? 1 : terr);
        if (d <= step) { s.x = p.x; s.z = p.z; s.pi++; if (s.pi >= s.path.length) s.path = null; }
        else { s.x += dx / d * step; s.z += dz / d * step; }
        if (d > 0.01) { const nx = dx / d, nz = dz / d; s.hx += (nx - s.hx) * Math.min(1, dt * 6); s.hz += (nz - s.hz) * Math.min(1, dt * 6); const l = Math.hypot(s.hx, s.hz) || 1; s.hx /= l; s.hz /= l; }
        s.moving = true;
      }
      s.still = s.moving ? 0 : (s.still || 0) + dt; // settled aim (2.4)
      if (s.moving) s.dug = false;
      // members follow formation / cover spots
      const rx = -s.hz, rz = s.hx; // right vector
      for (const m of s.m) {
        let tx, tz;
        if (!s.moving && m.cx !== null) { tx = m.cx; tz = m.cz; }
        else { tx = s.x + rx * m.lx - s.hx * m.lz; tz = s.z + rz * m.lx - s.hz * m.lz; }
        const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
        const msp = Math.max(sp * 1.35, 2.5) * dt;
        if (d > 0.05) {
          const st = Math.min(d, msp);
          const nx = m.x + dx / d * st, nz = m.z + dz / d * st;
          const k = this.cellK(nx, nz);
          if (R.fly || (k >= 0 && (this.nav[k] || (this.map.water[k] === 1)))) { m.x = nx; m.z = nz; }
          else if (d > 6) { m.x = s.x; m.z = s.z; }
          m.walk += st * 1.6;
        }
        m.mv = d > 0.15;
      }
    }
  }

  // garrisoned men walk to their posts inside (up the ladder to the platform), facing out of them
  moveGarrison(s, dt) {
    const b = this.bById.get(s.gar), d = this.garDef(b); s.moving = false; s.still = (s.still || 0) + dt;
    if (!d) return;
    const t = s.target ? this.entity(s.target) : null;
    for (const m of s.m) {
      const p = d.posts[m.post]; if (!p) continue;
      const w = postWorld(b, p), dx = w.x - m.x, dz = w.z - m.z, dd = Math.hypot(dx, dz), st = Math.min(dd, 3.2 * dt);
      if (dd > 0.02) { m.x += dx / dd * st; m.z += dz / dd * st; m.walk += st * 1.6; }
      m.gy = (m.gy || 0) + (p.y - (m.gy || 0)) * Math.min(1, dt * (dd > 0.5 ? 2 : 5));
      m.mv = dd > 0.15;
      // face the target if he can fire on it from here, else straight out of his loophole
      let fx = w.dx, fz = w.dz;
      if (t && p.kind !== 'shelter') { const ex = t.x - w.x, ez = t.z - w.z, el = Math.hypot(ex, ez) || 1; if ((w.dx * ex + w.dz * ez) / el >= POST_KIND[p.kind].arc) { fx = ex / el; fz = ez / el; } }
      if (m.mv) { fx = dx / (dd || 1); fz = dz / (dd || 1); }
      m.fy = Math.atan2(fx, fz);
    }
  }
  updateSquads(dt, part = 0, parts = 1) {
    const dead = [];
    for (const s of this.squads) {
      if (!s.m.length) { dead.push(s); continue; }
      if (parts > 1 && s.id % parts !== part) continue; // 4.0: staggered tick (step)
      const R = ROLES[s.role];
      s.cd -= dt; s.acd = Math.max(0, s.acd - dt);
      if (this.t - s.lastHit > 1.5) s.supp = Math.max(0, s.supp - 14 * dt * (s.cmd ? BUILDINGS.hq.command.supp : 1) * (nfx(s).decay || 1) * (s.aura || 1) * (s.f >= 0 && this.fp && this.factions[s.f].mon === 'TX' ? 1.4 : 1)); // 2.8: officers near (HQ); 3.2: a chaplain, a balladeer's songs
      if (s.curseT > 0) { s.curseT -= dt; if (s.curseT <= 0) s.curse = 0; }
      if (s.markT > 0) s.markT -= dt;
      if (this.factions[s.f].techs.hospitals && this.t - s.lastHit > 6 && !R.hollow) for (const m of s.m) m.hp = Math.min(m.max, m.hp + 0.4 * dt);
      if (s.gar) { this.garTick(s, R, dt); continue; }
      // cover value: raw (what the ground offers) and, against the latest shooter, effective and flanked (2.4)
      let cv = 0; for (const m of s.m) { const k = this.cellK(m.x, m.z); if (k >= 0) cv += this.cover[k]; }
      s.coverV = s.moving ? 0 : cv / s.m.length;
      this.coverState(s, R);
      // order logic
      const o = s.order; s.working = 0;
      if (o.type === 'gather') this.doGather(s, dt);
      else if (o.type === 'build') this.doBuild(s, dt);
      else if (o.type === 'cast') {
        const A = ABILITIES[this.rd(s).ability];
        if (dist2(s.x, s.z, o.x, o.z) <= A.range * A.range) { if (s.acd <= 0) this.castAbility(s, o.x, o.z); else s.order = { type: 'idle' }; s.path = null; }
        else if (!s.path) this.repath(s, o.x, o.z);
      }
      else if (o.type === 'dig') this.doDig(s, dt);
      else if (o.type === 'settle') { this.doSettle(s, dt); if (s.settled) continue; }
      else if (o.type === 'garrison') {
        const b = this.bById.get(o.b);
        if (!b || b.f !== s.f || !this.garDef(b)) { s.order = { type: 'idle' }; s.path = null; }
        else { const dp = this.doorOf(b); const d = Math.hypot(dp.x - s.x, dp.z - s.z);
          if (d < 3 || (!s.path && Math.hypot(b.x - s.x, b.z - s.z) < b.r + 3.5)) this.enterGarrison(s, b);
          else if (!s.path && this.pathBudget-- > 0) this.repath(s, dp.x, dp.z); }
      }
      if (o.type === 'hold' && R.dig && !s.dug && s.still > AUTO_DIG && s.cvf < 1 && !s.moving) this.startDig(s, true); // dug in by itself on Hold in the open
      this.coverReflex(s, R, dt);
      if (R.heal) this.doHeal(s, dt);
      if (!R.worker && R.dmg > 0) this.doCombat(s, dt);
      else if (R.worker && (o.type === 'idle' || o.type === 'gather' || o.type === 'build')) {
        // workers fight back only in melee self-defence
        if (s.lastHit > this.t - 2) { const e = this.findEnemy(s, 3); if (e && e.m) this.fire(s, e, Math.sqrt(dist2(s.x, s.z, e.x, e.z))); }
      }
      // retreat / move done
      if ((o.type === 'move' || o.type === 'retreat' || o.type === 'amove') && !s.path) {
        if (o.type === 'amove' && s.target) { /* fighting */ } else { s.order = { type: 'idle' }; this.takeCover(s); }
      }
      if (s.path && s.pi === 0 && !s.moving) { s.stuck += dt; if (s.stuck > 3) { s.path = null; s.stuck = 0; } }
      // AI-auto worker idle: nothing
    }
    for (const s of dead) { if (s.nb) this.notableLost(s); this.removeSquad(s); }
  }
  // Men pick cover spots near where they stopped. With a known threat (the last shooter, or the enemy they face) each
  // spot is scored by the cover it gives against that direction, so they settle on the near side of a wall, not behind it.
  takeCover(s, rad = 3) {
    const R = ROLES[s.role];
    if (R.worker || R.hollow || s.role === 'art' || s.role === 'titan' || s.role === 'cav') { for (const m of s.m) m.cx = null; return; }
    const th = this.threatOf(s);
    const taken = new Set();
    for (const m of s.m) {
      m.cx = null;
      let best = -1, bs = 0;
      const ci = Math.floor(m.x / CELL), cj = Math.floor(m.z / CELL);
      for (let j = cj - rad; j <= cj + rad; j++) for (let i = ci - rad; i <= ci + rad; i++) {
        if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        const k = j * GW + i; if (!this.cover[k] || !this.nav[k] || taken.has(k)) continue;
        const v = th ? this.coverAt(i * CELL + 1, j * CELL + 1, th.x, th.z) : this.cover[k] - (this.coverDir[k] ? 0.25 : 0);
        if (v <= 0) continue;
        const sc = v * 10 - Math.hypot(i - ci, j - cj);
        if (sc > bs) { bs = sc; best = k; }
      }
      if (best >= 0) { taken.add(best); m.cx = (best % GW) * CELL + 0.6 + this.R() * 0.8; m.cz = ((best / GW) | 0) * CELL + 0.6 + this.R() * 0.8; }
    }
    s.coverT = this.t;
  }
  // where fire is coming from: the last shooter (for 6 s), else the enemy this squad is fighting
  threatOf(s) {
    if (s.thT !== undefined && this.t - s.thT < 6) return { x: s.thX, z: s.thZ };
    const t = s.target ? this.entity(s.target) : null;
    return t ? { x: t.x, z: t.z } : null;
  }
  coverState(s, R) {
    // effective cover (cvf) and the share of men flanked (flk) against the current threat
    const th = !s.moving && !R.hollow && !R.worker ? this.threatOf(s) : null;
    if (!th || s.coverV === 0) { s.cvf = s.coverV; s.flk = 0; }
    else {
      let e = 0, fl = 0;
      for (const m of s.m) { e += this.coverAt(m.x, m.z, th.x, th.z); if (this.lastFlank) fl++; }
      s.cvf = e / s.m.length; s.flk = fl / s.m.length;
    }
    // concealment: still, in cover and quiet for 3 s (Defilade: men in cover are only seen up close)
    s.conc = !s.moving && !R.hollow && !R.worker && !R.fly && s.role !== 'art' && s.role !== 'titan' && s.role !== 'cav' && s.coverV >= 0.6 && this.t - (s.lf ?? -99) > 3 && s.supp < 90;
    if (!s.conc) s.spot = false;
  }
  // Under fire, men re-take cover: when a third of the squad is flanked, or pinned out in the open, they shift to spots
  // facing the shooter (every 2 s at most).
  coverReflex(s, R, dt) {
    if (R.worker || R.hollow || R.melee || s.moving || s.role === 'art' || s.role === 'titan' || s.role === 'cav') return;
    const o = s.order.type; if (o !== 'idle' && o !== 'hold' && o !== 'amove' && o !== 'attack' && o !== 'dig') return;
    if (s.thT === undefined || this.t - s.thT > 3 || this.t - (s.coverT ?? -99) < 2) return;
    const flanked = s.flk > 0.34, exposed = s.cvf < 0.5 && s.supp > 40;
    if (!flanked && !exposed) return;
    this.takeCover(s, s.supp > 60 ? 4 : 3);
    if (flanked && s.f === this.player && this.t - (this.flankSaid ?? -99) > 25) { this.flankSaid = this.t; this.say(`Our ${this.unitName(s.f, s.role)} are flanked. They are shifting to face the fire.`, false); }
    if (flanked) this.ev.push({ k: 'learn', what: 'flanked', f: s.f, id: s.id });
  }
  // ---- dig in (2.4): rifle pits ----
  cmdDig(ids) {
    for (const id of ids) { const s = this.sqById.get(id); if (s && ROLES[s.role].dig && !s.gar) this.startDig(s, false); }
  }
  startDig(s, auto) {
    const th = this.threatOf(s);
    let fx = s.hx, fz = s.hz; if (th) { const dx = th.x - s.x, dz = th.z - s.z, l = Math.hypot(dx, dz); if (l > 1) { fx = dx / l; fz = dz / l; } }
    s.order = { type: 'dig', p: 0, fx, fz, auto: !!auto }; s.path = null; s.target = 0;
    for (const m of s.m) m.cx = null; // dig where they stand
    if (s.f === this.player) this.ev.push({ k: 'learn', what: 'dig', f: s.f, id: s.id });
  }
  doDig(s, dt) {
    const o = s.order;
    o.p += dt * (s.supp > 50 ? 0.5 : 1) * (nfx(s).dig || 1) / DIG_TIME;
    s.working = 2; // render: digging swing
    if (o.p < 1) return;
    for (const m of s.m) {
      const k = this.cellK(m.x, m.z); if (k < 0 || !this.nav[k] || this.map.water[k] || this.bmap[k]) continue;
      if (this.props.some(p => p.type === PIT && p.hp > 0 && dist2(p.x, p.z, m.x, m.z) < 1.4)) continue;
      this.addDynProp(PIT, m.x, m.z, Math.atan2(o.fz, o.fx), 3);
    }
    s.dug = true; s.order = { type: 'hold' }; s.still = SETTLE;
    for (const m of s.m) m.cx = null;
    this.ev.push({ k: 'learn', what: 'dug', f: s.f, id: s.id });
    if (s.f === this.player) this.say(`${this.unitName(s.f, s.role)} have dug rifle pits.`, false);
  }
  // rifle pits, shell craters and fallen logs are added during play; the oldest of a kind goes past its cap
  addDynProp(type, x, z, rot, hp) {
    let n = 0, oldest = -1;
    for (let i = 0; i < this.props.length; i++) { const p = this.props[i]; if (p.dyn && p.type === type) { n++; if (oldest < 0) oldest = i; } }
    if (n >= DYN_CAP[type] && oldest >= 0) { this.props.splice(oldest, 1); this.propDirty = true; } // taking cover away needs a full rebuild
    const p = { x, z, rot, type, hp, dyn: 1, t: this.t };
    this.props.push(p); this.stampProp(p); // adding cover is stamped straight into the grids
    this.ev.push({ k: 'prop', p, add: 1 });
    return p;
  }

  doCombat(s, dt) {
    const R = ROLES[s.role]; const o = s.order;
    const range = this.sstat(s, 'range') * (nfx(s).range || 1);
    const sight = Math.max(range, this.sstat(s, 'sight'));
    let t = s.target ? this.entity(s.target) : null;
    if (t && (!this.isEnemy(s.f, t.f) || (t.m && !t.m.length) || (t.hp !== undefined && !t.m && t.hp <= 0))) { t = null; s.target = 0; }
    if (o.type === 'retreat') return;
    if (o.type === 'attack') {
      t = this.entity(o.id);
      if (!t || !this.isEnemy(s.f, t.f)) { s.order = { type: 'idle' }; s.target = 0; return; }
    } else if (o.type === 'move' || o.type === 'garrison') { t = null; }
    else if (!t || this.t % 1 < dt) {
      // re-acquire periodically
      const scan = o.type === 'hold' || o.type === 'dig' ? range : sight;
      const e = this.findEnemy(s, scan);
      if (e) t = e;
    }
    if (t && t.m && o.type !== 'attack' && !this.canSpot(s, t)) t = null; // it went to ground in cover: contact lost
    if (t && t.m && t.gar && R.melee) t = this.bById.get(t.gar) || null;   // the dead claw at the walls, not the men behind them
    if (!t) { if (o.type === 'amove' && !s.path) { s.order = { type: 'idle' }; } s.target = 0; return; }
    s.target = t.id;
    const isB = !t.m;
    const d = Math.sqrt(dist2(s.x, s.z, t.x, t.z)) - (isB ? t.r : 0);
    const minR = R.minRange || 0;
    if (d > range) {
      if (o.type === 'hold' || o.type === 'dig') { s.target = 0; return; }
      // chase
      if (!s.path || s.chaseT === undefined || this.t - s.chaseT > 1.5) {
        if (this.pathBudget-- > 0) { const ang = Math.atan2(s.z - t.z, s.x - t.x); const rr = (isB ? t.r : 0) + range * 0.75; this.repath(s, t.x + Math.cos(ang) * rr, t.z + Math.sin(ang) * rr); s.chaseT = this.t; }
      }
      return;
    }
    if (d < minR) { return; }
    // in range: stop moving when amove/attack/idle
    if (s.path && (o.type !== 'move')) { s.path = null; if (!R.melee) this.takeCover(s); }
    if (R.melee && s.path === null) { /* close in on members */ for (const m of s.m) { m.cx = t.x + (m.lx * 0.3); m.cz = t.z + (m.lz * 0.3); } }
    // face target
    const fx = t.x - s.x, fz = t.z - s.z, fl = Math.hypot(fx, fz) || 1; s.hx = fx / fl; s.hz = fz / fl;
    if (s.cd <= 0) { this.fire(s, t, d); s.cd = this.sstat(s, 'rof') * (0.85 + this.R() * 0.3); }
  }

  fire(s, t, d) {
    const R = this.rd(s); const f = s.f;
    const range = Math.max(1, this.sstat(s, 'range') * (nfx(s).range || 1));
    const dmgBase = this.sstat(s, 'dmg');
    let acc = this.sstat(s, 'acc');
    if (s.supp > 50) acc *= 0.6;
    acc *= 1 - s.curse;
    acc *= 1 - 0.35 * clamp(d / range, 0, 1);
    acc *= 1 + Math.min(0.25, s.vet * 0.05);
    if (s.cmd) acc *= BUILDINGS.hq.command.acc;                                     // 2.8: brigade headquarters near
    if (R.splash && R.vsB && this.towerSees(f, t.x, t.z, false)) acc *= BUILDINGS.signal.observe; // 2.8: a signal tower calls the fall of shot
    const isB = !t.m;
    // 2.7 garrison: only the men whose post faces the target fire, braced on their loophole or parapet
    const gb = s.gar ? this.bById.get(s.gar) : null, gd = gb && this.garDef(gb);
    let shooters = s.m, SP = null;
    if (gd) {
      shooters = []; SP = [];
      for (const m of s.m) {
        const p = gd.posts[m.post]; if (!p) continue;
        const w = postWorld(gb, p);
        if (this.postCanFire(p, w, t.x, t.z, this.postReach(s, p) + (isB ? t.r : 0), m)) { shooters.push(m); SP.push({ p, w }); }
      }
      if (!shooters.length) { gb.thX = t.x; gb.thZ = t.z; gb.thT = this.t; return; } // nobody faces it: the garrison shifts posts
    }
    const gH = gb ? this.map.heightAt(gb.x, gb.z) : 0;
    if (isB) {
      let dmg = 0;
      shooters.forEach((m, i) => {
        if (this.R() < Math.min(0.95, acc + 0.3)) dmg += dmgBase * (R.vsB || (R.melee ? 0.6 : 0.25));
        this.ev.push({ k: 'shot', f, role: s.role, x: m.x, z: m.z, y: SP ? SP[i].p.y + 1.3 : undefined, tx: t.x + (this.R() - 0.5) * t.r, tz: t.z + (this.R() - 0.5) * t.r, hit: true, b: 1 });
      });
      if (BUILDINGS[t.type].berm && !R.splash) dmg *= BERM_SMALL;   // rifle balls bury themselves in the earth
      this.damageBuilding(t, dmg, s);
      return;
    }
    const TR = ROLES[t.role];
    // 2.4 cover: checked per figure against the shooter's direction. Point-blank fire, cavalry charges, flying horrors
    // and hexes ignore it; plunging fire from high ground takes one step off it.
    const pointBlank = d < 4 || (R.charge && d < 9);
    const useCover = !R.ignoreCover && !pointBlank && !TR.fly && !t.moving;
    const tg = t.gar ? this.bById.get(t.gar) : null, td = tg && this.garDef(tg);
    const tH = tg ? this.map.heightAt(tg.x, tg.z) : this.map.heightAt(t.x, t.z);
    const sH = gb ? gH : this.map.heightAt(s.x, s.z);
    const dh = sH - tH, high = dh > 2.5 ? 1 : dh < -2.5 ? -1 : 0;
    if (!gd) { if (high > 0) acc *= 1.1; else if (high < 0) acc *= 0.92; }
    const sfx = nfx(s); if (sfx.acc) acc *= sfx.acc; // 3.2: a tactician or a deadeye
    if (!R.melee && !gd) acc *= 0.72 + 0.28 * Math.min(1, (s.still || 0) * (sfx.settle || 1) / SETTLE); // a squad that just stopped fires wild
    let baseMul = t.moving ? 0.88 : 1;
    if (TR.stealth && !t.moving && t.coverV > 0.5 && !tg) baseMul *= 1 - TR.stealth;
    let supp = 0, effSum = 0, flSum = 0, shots = 0;
    s.lf = this.t; // firing gives a concealed squad away
    if (high > 0 && s.f === this.player) this.ev.push({ k: 'learn', what: 'high', f: s.f, id: s.id });
    // 2.7: a garrison can be hit only through the posts that face the shooter (any post for hexes and flying horrors);
    // when every man on that side is behind solid wall the fire strikes the building
    let exposed = null;
    if (td && !R.splash) {
      exposed = [];
      for (const m of t.m) {
        const p = td.posts[m.post]; if (!p || p.kind === 'shelter' || m.rp > this.t) continue;
        const w = postWorld(tg, p), ex = s.x - w.x, ez = s.z - w.z, el = Math.hypot(ex, ez) || 1;
        if (R.ignoreCover || TR.fly || (w.dx * ex + w.dz * ez) / el >= POST_KIND[p.kind].arc) exposed.push(m);
      }
      tg.thX = s.x; tg.thZ = s.z; tg.thT = this.t;
      if (!exposed.length) {
        let dmg = 0;
        for (const m of shooters) { dmg += dmgBase * 0.05; this.ev.push({ k: 'shot', f, role: s.role, x: m.x, z: m.z, tx: tg.x + (this.R() - 0.5) * tg.r, tz: tg.z + (this.R() - 0.5) * tg.r, hit: true, b: 1 }); }
        this.damageBuilding(tg, dmg, s);
        t.supp = Math.min(100, t.supp + shooters.length * 0.4); t.lastHit = this.t;
        return;
      }
    }
    shooters.forEach((m, mi) => {
      if (!t.m.length) return;
      const victim = exposed ? exposed[(this.R() * exposed.length) | 0] : t.m[(this.R() * t.m.length) | 0];
      if (exposed && !t.m.includes(victim)) return;
      let coverMul = baseMul, mAcc = acc;
      const sp = SP && SP[mi];
      if (sp) { // braced at a post; height from the post itself
        const K = POST_KIND[sp.p.kind]; mAcc *= K.brace;
        const vp = td && td.posts[victim.post], hh = gH + sp.p.y - (tH + (vp ? vp.y : 0));
        if (hh > 2.5) mAcc *= 1.1; else if (hh < -2.5) mAcc *= 0.92;
      }
      if (td && !R.splash) {
        const p = td.posts[victim.post], K = p ? POST_KIND[p.kind] : POST_KIND.loop;
        const above = (sp ? gH + sp.p.y : sH) - (tH + (p ? p.y : 0));
        coverMul *= R.ignoreCover || TR.fly ? 0.85 : K.hit * (above > 2.5 ? 1.4 : 1);
        if (!sp && above < -2.5) mAcc *= 0.92;
        effSum += 2; shots++;
      } else if (useCover && !td) {
        let v = this.coverAt(victim.x, victim.z, sp ? sp.w.x : s.x, sp ? sp.w.z : s.z); const fl = this.lastFlank;
        if ((sp ? gH + sp.p.y - tH > 2.5 : high > 0) && v > 0) v--;
        const cv = R.pierce ? COVER_MUL[v] + (1 - COVER_MUL[v]) * R.pierce : COVER_MUL[v]; // 3.7: moonglass rounds go through cover
        coverMul *= cv * (fl ? (sfx.flank || 1.12) : 1) * (t.supp > 90 && v > 0 ? 0.8 : 1); // flanked men face the wrong way; pinned men hug the dirt
        effSum += v; if (fl) flSum++; shots++;
      } else shots++;
      const hit = this.R() < mAcc * coverMul;
      let tx = victim.x, tz = victim.z;
      const ty = td ? (td.posts[victim.post] || { y: 0 }).y + 0.9 : undefined, sy = sp ? sp.p.y + 1.3 : undefined;
      if (R.splash) {
        const scatter = (1 - acc) * 4 + (hit ? 0 : 2);
        tx += (this.R() - 0.5) * scatter; tz += (this.R() - 0.5) * scatter;
        this.splash(s, tx, tz, R.splash, dmgBase);
        this.ev.push({ k: 'shot', f, role: s.role, x: m.x, z: m.z, y: sy, tx, tz, hit: true, boom: R.splash });
      } else {
        const vsCav = (s.role === 'line' || s.role === 'elite') && TR.charge ? 1.35 : 1;
        if (hit) this.damageMember(t, victim, dmgBase * vsCav * (0.8 + this.R() * 0.4), s);
        this.ev.push({ k: 'shot', f, role: s.role, x: m.x, z: m.z, y: sy, ty, tx: hit ? tx : tx + (this.R() - 0.5) * 3, tz: hit ? tz : tz + (this.R() - 0.5) * 3, hit, id: s.id });
      }
      supp += R.supp || (R.melee ? 1 : 3);
      if (R.curse && hit) { t.curse = Math.max(t.curse, R.curse); t.curseT = 6; }
    });
    if (t.m.length) {
      // suppression: good cover facing the shooter soaks it up; a flanked squad takes more; walls steady a garrison
      const eff = (useCover || td) && shots ? effSum / shots : 0, flr = useCover && shots ? flSum / shots : 0;
      const sm = tg ? 0.45 : flr > 0.5 ? 1.25 : eff >= 1.5 ? 0.55 : eff >= 0.6 ? 0.8 : 1;
      const was = t.supp;
      t.supp = Math.min(100, t.supp + supp * sm * (TR.hollow ? 0.5 : 1) * (TR.charge ? 0.6 : 1) * (nfx(t).supp || 1));
      t.thX = s.x; t.thZ = s.z; t.thT = this.t; // remember where the fire came from (cover facing, flank checks)
      if (was <= 50 && t.supp > 50) this.ev.push({ k: 'learn', what: 'suppressed', f: t.f, id: t.id });
      if (flr > 0.5 && s.f === this.player) this.ev.push({ k: 'learn', what: 'flanking', f: s.f, id: s.id });
      t.lastHit = this.t;
      // retaliate if idle
      if (!t.target && t.order.type !== 'move' && t.order.type !== 'retreat') t.target = s.id;
    }
    // AI morale hint
    const fd = this.factions[t.f]; if (fd) fd.lastAttacked = this.t, fd.lastAttackPos = { x: t.x, z: t.z, by: s.f };
  }
  splash(s, x, z, r, dmg) {
    this.query(x, z, r + 3, (t) => {
      if (!this.isEnemy(s.f, t.f)) return;
      const tg = t.gar ? this.bById.get(t.gar) : null, td = tg && this.garDef(tg);
      for (const m of t.m.slice()) {
        const d2 = dist2(m.x, m.z, x, z);
        if (d2 >= r * r) continue;
        const fall = 1 - Math.sqrt(d2) / r;
        // 2.7: inside a building the blast reaches a man by his post (the bombproof not at all, a roofed loophole a little)
        const p = td && td.posts[m.post], mul = td ? (p ? blastOf(p) : 0.5) * (m.rp > this.t ? 0.6 : 1) : (t.coverV > 1 ? 0.7 : 1);
        if (mul > 0) this.damageMember(t, m, dmg * (0.4 + 0.6 * fall) * mul * (nfx(t).shell || 1), s);
      }
      t.supp = Math.min(100, t.supp + (ROLES[s.role].supp || 20) * (tg ? 0.5 : 1)); t.lastHit = this.t; t.thX = s.x; t.thZ = s.z; t.thT = this.t;
    });
    this.query(x, z, r + 8, (b) => {
      if (!this.isEnemy(s.f, b.f)) return;
      if (dist2(b.x, b.z, x, z) >= (b.r + r) ** 2) return;
      const def = BUILDINGS[b.type];
      if (def.garrison) { b.shellT = this.t; if (b.thT === undefined || this.t - b.thT > 3) { b.thX = s.x; b.thZ = s.z; } }
      if (def.garrison && b.built && !b.magGone && this.garDef(b) && this.garDef(b).magazine && b.hp < b.max * MAG_HP && ROLES[s.role].vsB && this.R() < MAG_CHANCE) this.magazineBlast(b, s);
      if (b.hp > 0) this.damageBuilding(b, dmg * (ROLES[s.role].vsB || 1) * 0.5 * (def.berm ? BERM_SHELL : 1), s);
    }, true);
    // shell craters wreck light cover (rifle pits cave in, logs splinter; boulders and craters stay)
    for (const p of this.props) if (p.type !== 2 && p.type !== CRATER && p.hp > 0 && dist2(p.x, p.z, x, z) < r * r) { p.hp -= 1; if (p.hp <= 0) { this.ev.push({ k: 'prop', p }); this.propDirty = true; } }
    // 2.4: shells reshape the field. Guns and walkers leave craters (light all-round cover) and knock trees flat into logs.
    const R = ROLES[s.role];
    if (R.vsB && !R.melee) {
      const k = this.cellK(x, z);
      const rr = r * 0.6;
      for (const n of this.nodes) {
        if (n.type !== 'tree' || n.amt <= 0 || n.kind === 3 || dist2(n.x, n.z, x, z) > rr * rr || this.R() > 0.5) continue;
        n.amt = 0; this.ev.push({ k: 'node', id: n.id });
        const tk = this.cellK(n.x, n.z); if (tk >= 0) { this.treeCell[tk] = -1; this.cover[tk] = 0; this.coverDir[tk] = 0; this.coverBack[tk] = 0; this.nav[tk] = this.map.water[tk] ? 18 : 10; }
        this.propDirty = true; // a full rebuild within the second restores any other cover that shared the tree's cell
        this.addDynProp(LOG, n.x, n.z, Math.atan2(n.z - z, n.x - x) + Math.PI / 2 + (this.R() - 0.5) * 0.6, 2); // falls away from the blast
      }
      if (k >= 0 && !this.map.water[k] && !this.bmap[k] && !this.props.some(p => p.type === CRATER && dist2(p.x, p.z, x, z) < 2.6)) {
        this.addDynProp(CRATER, x, z, this.R() * 6.28, 99);
        if (this.isEnemy(s.f, this.player) || s.f === this.player) this.ev.push({ k: 'learn', what: 'crater', f: s.f, x, z });
      }
    }
  }
  damageMember(t, m, dmg, src) {
    const TR = this.rd(t);
    if (TR.armor) dmg *= 1 - TR.armor;
    if (t.markT > 0) dmg *= MARK_MUL; // 3.7: marked by a seer
    if (t.gar && this.fp && this.factions[t.f].mon === 'FL') dmg *= 0.75; // 3.9 Fort Jefferson
    if (src && ROLES[src.role].hollow && this.factions[t.f].techs.wards) dmg *= 0.75;
    const SR = src && (src.tier ? roleT(src.role, src.tier) : ROLES[src.role]);
    if (SR && SR.vsHollow && TR.hollow) dmg *= SR.vsHollow;
    m.hp -= dmg;
    t.lastHit = this.t;
    if (m.hp <= 0) {
      const i = t.m.indexOf(m); if (i >= 0) t.m.splice(i, 1);
      this.ev.push({ k: 'die', id: t.id, f: t.f, role: t.role, x: m.x, z: m.z, hx: t.hx, hz: t.hz });
      if (src) { src.vet += 0.25; this.factions[src.f].stats.kills++; if (src.nbk === 'correspondent') this.factions[src.f].influence += NOTABLES.correspondent.fx.killInf; } // 3.2: the papers print every man
      if (!t.m.length) {
        this.factions[t.f].stats.lost = (this.factions[t.f].stats.lost || 0) + 1;
        if (this.hasUnion() && t.f === F.union && src && (src.f === this.player || this.factions[src.f].joined === this.player) && t.role !== 'worker') this.factions[F.union].resolve -= 2.2;
        if (src) { src.kills++; src.vet += 1; }
      }
    }
  }
  damageBuilding(b, dmg, src) {
    if (b.hp <= 0) return;
    b.hp -= dmg; b.lastHit = this.t;
    if (src && src.x !== undefined && BUILDINGS[b.type].garrison) { b.thX = src.x; b.thZ = src.z; b.thT = this.t; }
    if (b.hp > 0 && BUILDINGS[b.type].garrison && dmg > 0) this.garSpill(b, dmg);
    const fd = this.factions[b.f]; if (fd) { fd.lastAttacked = this.t; fd.lastAttackPos = { x: b.x, z: b.z, by: src ? src.f : -1 }; }
    if (b.hp <= 0) {
      if (b.type === 'town' || (b.type === 'townhall' && b.f === NEUTRAL)) {
        // towns are captured, not destroyed
        if (src && src.f !== F.hollow) { this.captureTown(b, src.f); return; }
        b.hp = b.max * 0.2; b.f = NEUTRAL; this.recalcRegions(); return;
      }
      this.destroyBuilding(b, src);
    }
  }
  captureTown(b, f) {
    const old = b.f; b.f = f; b.hp = b.max * 0.35; b.queue = [];
    this.recalcRegions();
    this.ev.push({ k: 'bflip', id: b.id });
    this.say(`${b.townName || 'A town'} now flies the banner of ${this.factions[f].name}.`, f === this.player || old === this.player);
  }
  destroyBuilding(b, src) {
    const i = this.buildings.indexOf(b); if (i < 0) return;
    for (const s of this.squads.filter(q => q.gar === b.id)) this.leaveGarrison(s, true, true); // the garrison is thrown out, hurt and pinned
    this.buildings.splice(i, 1); this.bById.delete(b.id);
    if (b.type === 'rail' && b.bridge && b.built) this.bridgeOff(b);
    if (b.type === 'monument' && b.built && this.factions[b.f] && this.factions[b.f].mon === b.mst) this.factions[b.f].mon = null; // 3.9: the gift goes with it
    for (const q of b.queue) this.refund(b.f, q.cost, 0.5);
    this.ev.push({ k: 'collapse', id: b.id, x: b.x, z: b.z, r: b.r, type: b.type, f: b.f });
    if (this.hasUnion() && b.f === F.union && b.type === 'townhall' && src && (src.f === this.player || this.factions[src.f].joined === this.player)) this.factions[F.union].resolve -= 15;
    if (b.f === this.player) this.say(`Our ${this.buildingName(b.f, b.type)} has fallen!`, true);
    if (b.type === 'rift') this.say(`A Hollow Rift collapses into ash.`, true);
    if (BUILDINGS[b.type].interest && b.built && src && src.f >= 0 && src.f !== NEUTRAL && src.f !== b.f && this.factions[b.f] && this.factions[b.f].res) { // 2.8: the vault is looted
      const fr = this.factions[b.f].res, take = Math.floor(fr.silver * 0.1); fr.silver -= take;
      if (this.factions[src.f].kind === 'civ') this.factions[src.f].res.silver += take;
      if (take && (src.f === this.player || b.f === this.player)) this.say(src.f === this.player ? `The bank is ours to loot: ${take} silver.` : `They looted our bank: ${take} silver gone.`, true);
    }
    this.rebuildGrids();
    if (BUILDINGS[b.type].claim) this.recalcRegions();
  }
  removeSquad(s) {
    const i = this.squads.indexOf(s); if (i >= 0) this.squads.splice(i, 1);
    this.sqById.delete(s.id);
    for (const b of this.buildings) if (b.farmer === s.id) b.farmer = 0;
    this.ev.push({ k: 'sqdead', id: s.id });
  }

  doHeal(s, dt) {
    const R = this.rd(s); const amt = this.sstat(s, 'heal') * dt * s.m.length; const rr = R.healR;
    let best = null, bmiss = 0;
    this.query(s.x, s.z, rr, (t) => {
      if (t.f !== s.f || ROLES[t.role].hollow || ['art', 'elite', 'titan'].includes(t.role)) return;
      if (dist2(s.x, s.z, t.x, t.z) > rr * rr) return;
      for (const m of t.m) { const miss = m.max - m.hp; if (miss > bmiss) { bmiss = miss; best = m; } }
      if (R.cure && t.curseT > 0) { t.curse = 0; t.curseT = 0; } // 3.7: lamp nurses lift curses
    });
    if (best) {
      best.hp = Math.min(best.max, best.hp + amt * 2.5);
      if (this.R() < 0.15) this.ev.push({ k: 'heal', x: best.x, z: best.z });
    }
    if (s.order.type === 'idle' && !best && s.role === 'healer') {
      // follow nearest friendly army squad
      if (this.R() < 0.05) {
        let tgt = null, bd = 40 * 40;
        this.query(s.x, s.z, 40, (t) => { if (t.f === s.f && t !== s && !ROLES[t.role].worker && !ROLES[t.role].heal && t.lastHit > this.t - 10) { const d = dist2(s.x, s.z, t.x, t.z); if (d < bd) { bd = d; tgt = t; } } });
        if (tgt && dist2(s.x, s.z, tgt.x, tgt.z) > 36) this.repath(s, tgt.x, tgt.z);
      }
    }
  }

  dropFor(f, res) {
    return (b) => b.built && b.f === f && ((BUILDINGS[b.type].drop && BUILDINGS[b.type].drop.includes(res)) || b.type === 'town');
  }
  doGather(s, dt) {
    const o = s.order; const fc = this.factions[s.f];
    let n = this.nodeById.get(o.node) || this.bById.get(o.node);
    const isFarm = n && n.type === 'farm';
    if (!n || (!isFarm && n.amt <= 0) || (isFarm && (n.f !== s.f || !n.built))) {
      // find another of same kind nearby
      const type = o.kind || (n && n.type);
      const nn = type ? this.nearestNode(type, s.x, s.z, 40) : null;
      if (nn) { o.node = nn.id; o.st = 'to'; s.path = null; return; }
      if (s.carry && s.carry.a > 0) { o.st = 'drop'; } else { s.order = { type: 'idle' }; return; }
      n = null;
    }
    const resType = n ? (isFarm || n.type === 'herd' ? 'food' : n.type === 'tree' ? 'wood' : n.type) : s.carry.t;
    o.kind = n ? n.type : o.kind;
    if (s.carry && s.carry.t !== resType && s.carry.a > 0 && o.st !== 'drop') o.st = 'drop';
    if (o.st === 'to') {
      const reach = isFarm ? n.r : 1.8;
      const d = Math.sqrt(dist2(s.x, s.z, n.x, n.z));
      if (d <= reach + 0.6) { o.st = 'work'; s.path = null; o.wt = 0; }
      else if (!s.path) { if ((s.pfMiss || 0) >= 3) { s.pfMiss = 0; s.order = { type: 'idle' }; return; } // 3.1: cannot get to it: give up and stand idle
        if (this.pathBudget-- > 0) { const a = Math.atan2(s.z - n.z, s.x - n.x); this.repath(s, n.x + Math.cos(a) * reach * 0.8, n.z + Math.sin(a) * reach * 0.8); } }
      else if (s.stuck > 2) { s.path = null; }
    } else if (o.st === 'work') {
      let rate = 0.85 * (s.f === this.player ? 1 : this.diff.gather);
      if (resType === 'wood' && fc.techs.sawmill) rate *= 1.2;
      const rk = this.ruleKey(s.f);
      if (isFarm) { rate *= fc.techs.croprot ? 0.95 : 0.75; if (rk === 'cherokee') rate *= 1.2; if (n.tb) rate *= n.tb.m; if (fc.mon === 'MS' && this.fp) rate *= 1.15; }
      if (n.type === 'herd' && rk === 'comanche') rate *= 1.3;
      if (resType === 'silver' && rk === 'outlaws') rate *= 1.25;
      const tr = this.trait(s.f); if (tr) { if (tr.gather && tr.gather[resType]) rate *= tr.gather[resType]; if (tr.herd && n.type === 'herd') rate *= tr.herd; }
      if (!s.carry || s.carry.t !== resType) s.carry = { t: resType, a: 0 };
      const take = Math.min(rate * dt, isFarm ? 99 : n.amt);
      s.carry.a += take; if (!isFarm) { n.amt -= take; if (n.amt <= 0) { this.ev.push({ k: 'node', id: n.id }); if (n.type === 'tree') { const k = this.cellK(n.x, n.z); if (k >= 0) { this.treeCell[k] = -1; this.cover[k] = 0; this.coverDir[k] = 0; this.coverBack[k] = 0; this.nav[k] = this.map.water[k] ? 18 : 10; } } else this.rebuildGrids(); } }
      o.wt = (o.wt || 0) + dt;
      if (o.wt > 0.6) { o.wt = 0; this.ev.push({ k: 'work', x: s.x, z: s.z, t: resType, tx: n.x, tz: n.z }); }
      const fx = n.x - s.x, fz = n.z - s.z, fl = Math.hypot(fx, fz) || 1; s.hx = fx / fl; s.hz = fz / fl;
      s.working = isFarm ? 3 : resType === 'wood' ? 1 : n.type === 'herd' ? 4 : 2; // render: 1 chop, 2 dig, 3 hoe, 4 butcher
      if (s.carry.a >= 10) o.st = 'drop';
    } else if (o.st === 'drop') {
      const drop = this.nearestBuilding(s.f, s.x, s.z, this.dropFor(s.f, s.carry ? s.carry.t : 'food'));
      if (!drop) { s.order = { type: 'idle' }; return; }
      const d = Math.sqrt(dist2(s.x, s.z, drop.x, drop.z)) - drop.r;
      if (d < 2.2) {
        if (s.carry && s.carry.a > 0) { s.carry.a *= this.dropMul(drop, s.carry.t); fc.res[s.carry.t] += s.carry.a; fc.stats.gathered += s.carry.a; this.ev.push({ k: 'drop', f: s.f, x: drop.x, z: drop.z, t: s.carry.t, a: s.carry.a }); s.carry.a = 0; }
        s.path = null; o.st = n ? 'to' : 'idle';
        if (!n) s.order = { type: 'idle' };
      } else if (!s.path && this.pathBudget-- > 0) {
        const a = Math.atan2(s.z - drop.z, s.x - drop.x); this.repath(s, drop.x + Math.cos(a) * (drop.r + 1), drop.z + Math.sin(a) * (drop.r + 1));
      }
    }
  }
  doBuild(s, dt) {
    const b = this.bById.get(s.order.b);
    if (!b || b.f !== s.f || (b.built && b.hp >= b.max)) {
      if (b && b.f === s.f) { this.afterBuild(s, b); return; }
      s.order = s.order.prev || { type: 'idle' }; s.path = null; return;
    }
    const d = Math.sqrt(dist2(s.x, s.z, b.x, b.z)) - b.r;
    if (d > 2 && !s.path && (s.pfMiss || 0) >= 4) { s.pfMiss = 0; s.order = s.order.prev || { type: 'idle' }; return; } // 3.1: no way to the site
    if (d > 2) { if (!s.path && this.pathBudget-- > 0) { const a = Math.atan2(s.z - b.z, s.x - b.x) + (s.id % 7) * 0.4; this.repath(s, clamp(b.x + Math.cos(a) * (b.r + 1.2), 1.5, W - 1.5), clamp(b.z + Math.sin(a) * (b.r + 1.2), 1.5, H - 1.5)); } return; } // 3.8: track at the map's edge is still reached
    s.path = null;
    const def = BUILDINGS[b.type];
    const fx = b.x - s.x, fz = b.z - s.z, fl = Math.hypot(fx, fz) || 1; s.hx = fx / fl; s.hz = fz / fl;
    s.working = 5; // render: hammer
    if (!b.built) {
      const builders = 1; // each builder adds directly; diminishing handled by AI count
      const inc = dt / def.time * builders * (s.f === this.player ? 1.6 : 1.6 * this.diff.gather) * (this.factions[s.f].techs.shovels && this.fp ? 1.25 : 1); // 3.7 steam shovels
      b.prog = Math.min(1, b.prog + inc); b.hp = Math.min(b.max, b.hp + b.max * inc * 0.9);
      if (this.R() < 0.2) this.ev.push({ k: 'work', x: s.x, z: s.z, t: 'build', tx: b.x, tz: b.z });
      if (b.prog >= 1) this.completeBuilding(b);
    } else {
      // repair
      const cost = 0.05 * dt * 30; if (this.factions[s.f].res.wood > cost) { this.factions[s.f].res.wood -= cost; b.hp = Math.min(b.max, b.hp + b.max * dt / def.time * 0.8); }
      if (b.hp >= b.max) b.magGone = false; // a fully repaired fort has a new magazine
    }
  }
  completeBuilding(b) {
    b.built = true; b.prog = 1;
    if (b.hp > b.max * 0.97) b.hp = b.max; // rounding left it a hair short; builders would otherwise stay on as "repairers"

    const def = BUILDINGS[b.type];
    if (def.claim) this.recalcRegions();
    if (def.berm) { this.stampBerm(b); this.coverStamp = (this.coverStamp || 0) + 1; }
    if (b.type === 'rail' && b.bridge) this.bridgeOn(b);
    if (b.type === 'monument' && this.fp && b.mst) monumentDone(this, b); // 3.9
    if (MON_HP_T.has(b.type) && mon(this, b.f) === 'FL' && !b.flx) { b.flx = true; b.max *= 1.5; b.hp *= 1.5; }
    this.ev.push({ k: 'built', id: b.id });
    if (b.f === this.player && !def.line) this.say(`${this.buildingName(b.f, b.type)} completed.`);
    if (b.f === this.player && def.berm && !this.buildings.some(o => o !== b && o.f === b.f && BUILDINGS[o.type].berm && !o.built && dist2(o.x, o.z, b.x, b.z) < 40 * 40)) this.say('The berm is finished.');
    if (b.type === 'lodestar') {
      this.say(`${this.factions[b.f].name} completes the Lodestar Engine!`, true);
      this.end(b.f === this.player || this.factions[b.f].joined === this.player ? 'win' : 'lose', 'science', b.f);
    }
  }

  updateBuildings(dt) {
    for (const b of this.buildings) {
      if (!b.built) continue;
      const def = BUILDINGS[b.type];
      const fc = this.factions[b.f];
      // training
      if (b.queue.length) {
        const q = b.queue[0]; const R = ROLES[q.role];
        q.t += dt * (b.f === this.player ? 1 : this.diff.gather);
        if (q.t >= R.time) {
          b.queue.shift();
          const a = this.R() * 6.28; const ex = b.x + Math.cos(a) * (b.r + 2.5), ez = b.z + Math.sin(a) * (b.r + 2.5);
          const sq = this.spawnSquad(b.f, q.role, ex, ez);
          if (b.rally) {
            const rn = b.rally.node && (this.nodeById.get(b.rally.node) || this.bById.get(b.rally.node));
            if (rn && q.role === 'worker') this.cmdGather([sq.id], rn.id);
            else this.cmdMove([sq.id], b.rally.x, b.rally.z, true);
          }
          if (b.f === this.player) this.ev.push({ k: 'trained', role: q.role });
        }
      }
      // research
      if (b.research) {
        const ac = this.buildings.filter(x => x.f === b.f && x.type === 'academy' && x.built).length;
        const sp = b.research.id === 'era' ? 1 : 1 + 0.2 * Math.max(0, ac - 1);
        b.research.t += dt * sp * (b.f === this.player ? 1 : this.diff.gather) * (b.tb && b.tb.res === 'research' ? b.tb.m : 1);
        if (b.research.t >= b.research.time) {
          const id = b.research.id; b.research = null;
          if (id === 'era') this.advanceEra(b.f);
          else { fc.techs[id] = true; if (b.f === this.player) this.say(`Research complete: ${TECHS.find(t => t.id === id).name}.`); this.ev.push({ k: 'tech', f: b.f, id }); }
        }
      }
      // defensive fire
      if (def.attack && !(b.type === 'tower' && this.garMenFast(b) > 0)) { // a garrisoned watchtower fights with its men
        b.atkCd -= dt;
        if (b.atkCd <= 0) {
          let range = def.attack.range * (fc.techs && fc.techs.lenses ? 1.2 : 1);
          let best = null, bd = range * range;
          this.query(b.x, b.z, range, (t) => { if (!this.isEnemy(b.f, t.f) || !t.m.length) return; const d = dist2(b.x, b.z, t.x, t.z); if (d < bd) { bd = d; best = t; } });
          if (best) {
            b.atkCd = def.attack.rof;
            const v = best.m[(this.R() * best.m.length) | 0];
            if (this.R() < 0.6) this.damageMember(best, v, b.type === 'tower' ? SENTRY_DMG : def.attack.dmg, { f: b.f, role: 'line', vet: 0, kills: 0 });
            best.supp = Math.min(100, best.supp + 5); best.lastHit = this.t;
            this.ev.push({ k: 'shot', f: b.f, role: b.type === 'rift' ? 'wailer' : b.type === 'fort' ? 'art' : 'line', x: b.x, z: b.z, y: b.type === 'tower' ? 7 : 4, tx: v.x, tz: v.z, hit: true });
          } else b.atkCd = 0.5;
        }
      }
    }
  }

  advanceEra(f) {
    const fc = this.factions[f];
    fc.era = Math.min(4, fc.era + 1);
    const E = ERAS[fc.era - 1];
    this.say(`${fc.name} enters ${E.name} (${E.year}).`, f === this.player);
    this.ev.push({ k: 'era', f, era: fc.era });
  }

  // ---------- 1 Hz systems ----------
  slow(dt) {
    if (this.battle) { battleSlow(this, dt); return; }
    if (this.opts.campaign && this.noonDone && !this.factions[F.compact].accord && this.t > this.opts.noon + 210) this.cmdDecree(F.compact, true);
    // Omens, then the Black Noon
    if (!this.omenDone && this.t >= ORDER.omens) { this.omenDone = true; const fc = this.factions[F.compact]; if (!fc.accord) { fc.offerAccord = true; if (this.player === F.compact) this.say(this.storyText(STORY.omen), true); this.ev.push({ k: 'omen' }); } }
    if (!this.noonDone && this.t >= this.opts.noon) this.blackNoon();
    // region yields + influence
    for (const fc of this.factions) {
      if (!fc.alive || fc.kind !== 'civ') continue;
      fc.res.food += 0; // placeholder for clarity
    }
    for (const r of this.regions) {
      if (r.owner < 0 || r.owner === NEUTRAL) continue;
      const fc = this.factions[r.owner]; if (fc.kind !== 'civ') continue;
      const B = BIOMES[r.biome];
      const mul = 0.35 * (fc.techs.rails ? 1.25 : 1) * (r.owner === this.player ? 1 : this.diff.gather);
      const tr = this.trait(r.owner), bm = tr && tr.bayou && r.biome === 'bayou' ? tr.bayou : 1;
      fc.res.food += B.food * mul * bm; fc.res.wood += B.wood * mul * bm; fc.res.silver += (B.silver ? 0.25 : 0.08) * mul * bm;
      fc.influence += 0.08 * (fc.techs.telegraph ? 1.3 : 1) * (tr && tr.influence || 1);
    }
    for (const b of this.buildings) {
      if (!b.built) continue;
      const def = BUILDINGS[b.type]; const fc = this.factions[b.f];
      if (!fc || fc.kind !== 'civ') continue;
      let inf = def.influence || 0; if (b.type === 'town') inf = 0.6;
      if (b.f === F.compact && (b.type === 'chapel' || b.type === 'lodge')) inf *= 1.3;
      if (this.ruleKey(b.f) === 'cherokee') inf *= 1.25;
      const tr = this.trait(b.f); if (b.tb && b.tb.res === 'influence') inf *= b.tb.m;
      fc.influence += inf * (fc.techs.telegraph ? 1.3 : 1) * (b.f === this.player ? 1 : this.diff.gather) * (tr && tr.influence || 1) * (fc.mon === 'SC' && this.fp ? 1.25 : 1);
      if (def.science) fc.science += def.science;
      if (b.type === 'town') { fc.res.food += 0.6; fc.res.silver += 0.4; }
    }
    this.buildingAuras(dt);
    if (this.fp) { this.renownTick(dt); researchTick(this, dt); trainTick(this, dt); this.monTick(dt); fpVictoryTick(this, dt); }
    if (this.fp && this.buildings.length) { // one building looked at again per slow tick, round the list
      const i = this.tbI = ((this.tbI || 0) + 1) % this.buildings.length, b = this.buildings[i];
      if (b && TB_LIVE.has(b.type)) { const tb = terrainBonus(this, b.f, b.type, b.x, b.z); if (tb) b.tb = tb; } }
    // union resolve regeneration and concession
    const U = this.factions[F.union];
    if (this.hasUnion() && U.alive && !U.conceded && U.joined < 0) {
      U.resolve = Math.min(100, U.resolve + 0.03);
      if (U.resolve <= 0) {
        U.conceded = true; U.joined = this.player;
        this.war[F.union][this.player] = this.war[this.player][F.union] = false;
        this.rel[F.union][this.player] = this.rel[this.player][F.union] = 20;
        this.say('The Union sues for peace! Washington concedes the war.', true);
        this.ev.push({ k: 'concede' });
      }
    }
    // drift relations slightly toward 0, common-enemy bonus
    const civ = this.civSlots().filter(i => i !== F.hollow);
    for (const a of civ) for (const b of civ) if (a < b) {
      if (this.factions[a].joined >= 0 || this.factions[b].joined >= 0) continue;
      let r = this.rel[a][b];
      if (!this.war[a][b] && this.noonDone) r += 0.02;
      this.rel[a][b] = this.rel[b][a] = clamp(r, -100, 100);
    }
    // allies follow their patron's wars
    for (const fc of this.factions) if (fc.joined >= 0 && fc.alive) for (let o = 0; o < this.NS; o++) if (o !== NEUTRAL && o !== fc.i && o !== fc.joined) { this.war[fc.i][o] = this.war[o][fc.i] = this.war[fc.joined][o]; }
    // hollow
    if (this.factions[F.hollow].active) this.hollowSlow(dt);
    if (this.aiHook) { if (this.map.style === 'geo' && this.aiHook.one) this._aiQ = this.factions.map((_, i) => i); else this.aiHook(this, dt); }
    // frontier towns grow defenders slowly
    for (const b of this.buildings) {
      if (b.type === 'town' && b.f === NEUTRAL && b.hp < b.max) b.hp = Math.min(b.max, b.hp + 4);
      if (b.type === 'rift' && b.hp < b.max && this.t - b.lastHit > 5) b.hp = Math.min(b.max, b.hp + 12);
    }
    // props removed by explosions
    if (this.propDirty) { this.propDirty = false; this.rebuildGrids(); }
    // eliminations and victory
    this.checkEliminations();
    this.checkVictory();
  }

  // 2.8 once a second: headquarters steady the squads round them, hospitals mend, depots send replacements, banks pay
  // interest, signal towers are listed for spotting. The logistics behind it all are left to the quartermasters.
  buildingAuras(dt) {
    const sig = this._sig = {};
    for (const s of this.squads) s.cmd = false;
    for (const b of this.buildings) {
      if (!b.built) continue;
      const D = BUILDINGS[b.type], fc = this.factions[b.f]; if (!fc || fc.kind !== 'civ') continue;
      if (D.observe) (sig[b.f] = sig[b.f] || []).push(b);
      if (D.interest) { const r = fc.res, tr = this.trait(b.f), im = (tr && tr.interest || 1) * (b.tb && b.tb.res === 'interest' ? b.tb.m : 1); r.silver += Math.min(D.interest.max * im, r.silver * D.interest.rate * im) * dt; }
      if (D.command) this.query(b.x, b.z, D.command.r, (t) => { if (t.f === b.f && !ROLES[t.role].worker && dist2(t.x, t.z, b.x, b.z) <= D.command.r ** 2) t.cmd = true; });
      if (D.mend) this.query(b.x, b.z, D.mend.r, (t) => {
        if (t.f !== b.f || this.t - t.lastHit < 4 || t.moving || ['art', 'elite', 'titan'].includes(t.role) || dist2(t.x, t.z, b.x, b.z) > D.mend.r ** 2) return;
        let any = false; for (const m of t.m) if (m.hp < m.max) { m.hp = Math.min(m.max, m.hp + D.mend.hp * dt); any = true; }
        if (any && this.R() < 0.2) this.ev.push({ k: 'heal', x: t.x, z: t.z });
      });
      if (D.reinforce) this.query(b.x, b.z, D.reinforce.r, (t) => {
        const R = ROLES[t.role];
        if (t.f !== b.f || R.worker || R.hollow || R.fromWorker || t.m.length >= R.members || !t.m.length || t.moving || this.t - t.lastHit < 10 || dist2(t.x, t.z, b.x, b.z) > D.reinforce.r ** 2) { t.rfT = 0; return; }
        t.rfT = (t.rfT || 0) + dt;
        if (t.rfT < D.reinforce.every) return;
        const base = this.costOf(t.f, t.role), cost = {};
        for (const k in base) cost[k] = Math.ceil(base[k] * D.reinforce.share / R.members);
        if (!this.canAfford(t.f, cost)) return;
        this.pay(t.f, cost); t.rfT = 0;
        const hp = this.sstat(t, 'hp'), a = this.R() * 6.28, x = t.gar ? b.x : t.x + Math.cos(a) * 1.2, z = t.gar ? b.z : t.z + Math.sin(a) * 1.2;
        const o = this.formationOffset(t.m.length, R.members, t.role);
        const nm = { x, z, hp, max: hp, lx: o.lx, lz: o.lz, tx: 0, tz: 0, cx: null, cz: null, skin: Math.floor(this.R() * 5), walk: this.R() * 6 };
        if (t.gar) { nm.post = -1; nm.rp = this.t + REPOST_TIME; nm.gy = 0; }
        t.m.push(nm); if (t.gar) { const gb = this.bById.get(t.gar); if (gb) this.assignPosts(gb, true); }
        this.ev.push({ k: 'reinforce', id: t.id, f: t.f, x, z });
        if (t.f === this.player && !this._rfSaid) { this._rfSaid = true; this.say(`Replacements from the depot join the ${this.unitName(t.f, t.role)}.`); }
      });
    }
  }
  blackNoon(past) {
    this.noonDone = true;
    if (!past) { this.say('THE BLACK NOON. At midday the sun goes black. Moonglass falls from the sky, and the Hollow wake.', true); this.ev.push({ k: 'noon' }); }
    for (const fc of this.factions) if (fc.kind === 'civ' && fc.era < 2) { fc.era = 2; this.ev.push({ k: 'era', f: fc.i, era: 2 }); }
    // moonglass crystals
    for (const r of this.regions) {
      if (!r.n || r.n < 80) continue;
      const cnt = this.R() < 0.55 ? 1 : 0;
      for (let c = 0; c < cnt; c++) {
        for (let t = 0; t < 25; t++) {
          const x = r.cx + this.R.range(-20, 20), z = r.cz + this.R.range(-20, 20);
          if (this.regionAt(x, z) === r.id && this.isFree(x, z, 2)) { this.addNode('glass', x, z, 500); break; }
        }
      }
    }
    for (const f of this.civSlots()) { const th = this.factions[f].capital && this.bById.get(this.factions[f].capital); if (th) this.ensureNear('glass', th.x, th.z, 1, 28, 600); }
    this.rebuildGrids();
    // hollow wake
    const H0 = this.factions[F.hollow]; H0.active = true; H0.res.dread = (this.opts.campaign ? 180 : 500) * this.diff.hollow;
    const home = this.regions[H0.home];
    this.openRift(home.id, H0.homeX, H0.homeZ);
    // two more rifts in remote unclaimed regions
    const far = this.regions.filter(r => r.n > 100 && r.owner < 0 && !r.closed && r.id !== home.id && this.buildings.every(b => dist2(b.x, b.z, r.cx, r.cz) > 60 * 60));
    far.sort(() => this.R() - 0.5);
    for (const r of far.slice(0, 2)) { const p = this.findSpot(r.cx, r.cz, 4, r.id); this.openRift(r.id, p.x, p.z); }
    // necessity forces the Freedom Decree
    const C = this.factions[F.compact];
    if (past) { /* the mission sets the Decree itself */ }
    else if (!C.accord && this.opts.campaign) { C.offerAccord = true; this.omenDone = true; if (this.player === F.compact) this.say(this.storyText(STORY.omen), true); this.ev.push({ k: 'omen' }); }
    else if (this.fp) { for (const f of this.civSlots()) if (this.canDecree(f) && !this.factions[f].accord && this.factions[f].alive) this.cmdDecree(f, true); }
    else if (!C.accord) this.cmdDecree(F.compact, true);
    this.recalcRegions();
  }
  openRift(rid, x, z) {
    const b = this.placeBuilding(F.hollow, 'rift', x, z, true);
    this.clearTreesNear(x, z, 7);
    if (this.regions[rid]) this.regions[rid].blight = 1;
    this.recalcRegions();
    return b;
  }
  hollowSlow(dt) {
    const H0 = this.factions[F.hollow];
    const rifts = this.buildings.filter(b => b.type === 'rift');
    const blighted = this.regions.filter(r => r.owner === F.hollow).length;
    H0.res.dread += (1.2 + 0.4 * blighted + rifts.length * 0.5) * this.diff.hollow * (1 + this.t / 1800);
    H0.era = this.t > this.opts.noon + 420 ? 3 : 2;
    H0.ai.spreadT = (H0.ai.spreadT || 0) + dt;
    if (H0.ai.spreadT > 50 / this.diff.hollow) {
      H0.ai.spreadT = 0;
      for (const rift of rifts) {
        const r = this.regions[rift.region]; if (!r) continue; // 3.6 fix: a Rift outside every region (State map edge) crashed the game
        const opts = r.nb.map(n => this.regions[n]).filter(n => n.n && n.owner < 0 && !n.blight && !n.closed);
        if (opts.length) { const t = opts[(this.R() * opts.length) | 0]; t.blight = 1; this.say(`Blight creeps into ${t.name}.`, false); }
      }
      this.recalcRegions();
    }
    H0.ai.riftT = (H0.ai.riftT || 0) + dt;
    if (H0.ai.riftT > 150 / this.diff.hollow && rifts.length < 6 && rifts.length > 0) {
      H0.ai.riftT = 0;
      const cands = this.regions.filter(r => r.owner === F.hollow && !this.buildings.some(b => b.region === r.id && b.type === 'rift'));
      if (cands.length) { const r = cands[(this.R() * cands.length) | 0]; const p = this.findSpot(r.cx, r.cz, 4, r.id); if (!p) return; this.openRift(r.id, p.x, p.z); this.say(`A new Hollow Rift tears open at ${r.name}.`, true); }
    }
    // reclaimed regions lose blight when a civ claims them
    for (const r of this.regions) if (r.blight && r.owner >= 0 && r.owner !== F.hollow) r.blight = 0;
  }

  checkEliminations() {
    for (const fc of this.factions) {
      if (!fc.alive || fc.i === NEUTRAL) continue;
      if (fc.kind === 'hollow') {
        if (!fc.active) continue;
        if (!this.buildings.some(b => b.f === fc.i && b.type === 'rift')) {
          fc.alive = false; fc.active = false;
          for (const s of this.squads.filter(s => s.f === fc.i)) for (const m of s.m.slice()) this.damageMember(s, m, 9999, null);
          for (const r of this.regions) { r.blight = 0; }
          this.recalcRegions();
          this.say('Every Rift is sealed. The Hollow are banished from this world.', true);
          this.ev.push({ k: 'elim', f: fc.i });
        }
        continue;
      }
      const hasSeat = this.buildings.some(b => b.f === fc.i && (b.type === 'townhall' || b.type === 'fort' || b.type === 'town'));
      const hasWorkers = this.squads.some(s => s.f === fc.i && s.role === 'worker');
      if (!hasSeat && !hasWorkers) {
        fc.alive = false;
        for (const b of this.buildings.filter(b => b.f === fc.i)) this.destroyBuilding(b, null);
        for (const s of this.squads.filter(s => s.f === fc.i)) this.removeSquad(s);
        this.say(`${fc.name} has been defeated.`, true);
        this.ev.push({ k: 'elim', f: fc.i });
        if (fc.i === this.player) this.end('lose', 'military');
      }
    }
  }
  victoryProgress() {
    const p = this.player;
    const others = this.factions.filter(f => f.i !== p && f.i !== NEUTRAL);
    const mil = others.filter(f => !f.alive || f.joined === p).length;
    const civOthers = others.filter(f => f.kind === 'civ');
    const cult = civOthers.filter(f => !f.alive || f.joined === p).length;
    const fc = this.factions[p];
    const lode = this.buildings.find(b => b.f === p && b.type === 'lodestar');
    return {
      military: { done: mil, total: others.length, note: this.noonDone ? '' : 'The Hollow have not yet woken' },
      culture: { done: cult, total: civOthers.length, unionConceded: this.factions[F.union].conceded, resolve: Math.max(0, Math.round(this.factions[F.union].resolve)), union: this.hasUnion() },
      fp: this.fp ? { done: this.civSlots().filter(i => i !== p && (!this.factions[i].alive || this.factions[i].joined === p)).length, total: this.civSlots().filter(i => i !== p && !this.roster[i].absent).length } : null,
      mission: this.mission ? { done: civOthers.filter(f => !f.alive || f.joined === p).length, total: civOthers.length, hollow: this.factions[F.hollow].alive } : null,
      science: { era: fc.era, lodestarTech: !!fc.techs.lodestar, engine: lode ? lode.prog : 0 },
    };
  }
  checkVictory() {
    if (this.outcome) return;
    const p = this.player;
    const others = this.factions.filter(f => f.i !== p && f.i !== NEUTRAL);
    if (this.fp) {
      // 3.0 Free Play, military: every enemy power eliminated (or joined you); the Hollow are the barbarians and don't count
      const rivals = this.civSlots().filter(i => i !== p && !this.roster[i].absent).map(i => this.factions[i]);
      const k = fpVictoryCheck(this); if (k) return this.end('win', k); // 3.3: culture, the railroad, diplomacy
      if (rivals.every(f => !f.alive || f.joined === p)) return this.end('win', 'military');
      return;
    }
    if (this.mission) {
      // conquest, as in AoE: every rival plantation is defeated or has joined you (sealing the Rifts is not required)
      const rivals = others.filter(f => f.kind === 'civ');
      if (rivals.every(f => !f.alive || f.joined === p)) return this.end('win', rivals.some(f => f.alive) ? 'culture' : 'military');
      return;
    }
    if (this.noonDone && others.every(f => !f.alive || f.joined === p) && others.filter(f => f.kind === 'civ').some(f => !f.alive)) return this.end('win', 'military');
    if (this.noonDone && !this.factions[F.hollow].alive && others.every(f => !f.alive || f.joined === p)) return this.end('win', 'military');
    const civOthers = others.filter(f => f.kind === 'civ');
    if (civOthers.every(f => !f.alive || f.joined === p) && this.factions[F.union].joined === p && civOthers.some(f => f.alive && f.joined === p)) return this.end('win', 'culture');
  }
  end(result, kind, by) {
    if (this.outcome) return;
    this.outcome = { result, kind, by, t: this.t };
    this.ev.push({ k: 'end', result, kind });
  }

  // ---------- vision (player) ----------
  updateVision(full) {
    const vis = this.vis, ex = this.explored; const p = this.player;
    vis.fill(0);
    const allied = (f) => f === p || (f >= 0 && f !== NEUTRAL && this.factions[f] && this.factions[f].joined === p);
    const mark = (x, z, r) => {
      const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), rc = Math.ceil(r / CELL), r2 = (r / CELL) ** 2;
      for (let j = Math.max(0, cj - rc); j <= Math.min(GH - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(GW - 1, ci + rc); i++) {
        if ((i - ci) ** 2 + (j - cj) ** 2 <= r2) { vis[j * GW + i] = 1; ex[j * GW + i] = 1; }
      }
    };
    // 4.0: buildings stand still, so their sight is marked into a cached layer and only redrawn when your buildings, their
    // state or your sight bonuses change (late games have hundreds of buildings, and this ran four times a second)
    let sig = 0, nb = 0; for (const b of this.buildings) if (allied(b.f)) { nb++; sig = (sig * 31 + b.id * (b.built ? 3 : 1) + (b.hp > 0 ? 7 : 0)) % 1000000007; }
    const fcp = this.factions[p]; sig = (sig * 31 + nb * 17 + Object.keys(fcp.techs || {}).length * 101 + (fcp.mon ? fcp.mon.charCodeAt(0) * 7 : 0) + (fcp.joinedBy || 0)) % 1000000007;
    if (!this._visB || this._visB.length !== vis.length || this._visSig !== sig || full) {
      this._visSig = sig;
      for (const b of this.buildings) if (allied(b.f)) mark(b.x, b.z, (BUILDINGS[b.type].sight || 14) * this.bSightMul(b) + b.r);
      this._visB = (this._visB && this._visB.length === vis.length) ? this._visB : new Uint8Array(vis.length); this._visB.set(vis);
    } else vis.set(this._visB);
    for (const s of this.squads) if (allied(s.f)) mark(s.x, s.z, this.sstat(s, 'sight') * (s.gsm || 1) * (s.nbk ? nfx(s).sight || 1 : 1));
    if (this.revealAll) { vis.fill(1); ex.fill(1); }
    // concealed enemies: spotted only by your men or buildings close enough (2.4)
    if (!this.sgrid) return;
    for (const t of this.squads) {
      if (!t.conc || allied(t.f) || !this.visibleAt(t.x, t.z)) { t.spot = false; continue; }
      let sp = !!this.revealAll;
      if (!sp) this.query(t.x, t.z, 20, (q) => { if (!sp && allied(q.f) && q.m.length && this.canSpot(q, t)) sp = true; });
      if (!sp && this.bgrid) this.query(t.x, t.z, 64, (b) => { if (sp || !allied(b.f) || !b.built) return; const r = ((BUILDINGS[b.type].sight || 14) + b.r) * (BUILDINGS[b.type].spot || SPOT_FRAC); if (dist2(b.x, b.z, t.x, t.z) < r * r) sp = true; }, true); // 4.0: nearby buildings only
      if (t.spot && !sp && t.lastHit > this.t - 2) sp = true; // a squad you are shooting at does not vanish mid-volley
      t.spot = sp;
    }
  }
  visibleAt(x, z) { const k = this.cellK(x, z); return k >= 0 && this.vis[k] === 1; }
  exploredAt(x, z) { const k = this.cellK(x, z); return k >= 0 && this.explored[k] === 1; }

  // ---------- save / load ----------
  serialize() {
    const nodes = this.nodes.filter(n => n.amt < n.max || n.type === 'glass' || n.added).map(n => [n.id, n.type, +n.x.toFixed(2), +n.z.toFixed(2), Math.round(n.amt), n.max]);
    return JSON.stringify({
      v: 1, opts: this.opts, t: this.t, nextId: this.nextId, noonDone: !!this.noonDone, omenDone: !!this.omenDone, R: this.R.state(),
      factions: this.factions, rel: this.rel, war: this.war,
      fpv: this.fp ? { conv: this.conv || null, sway: this.sway || null, lastVote: this.lastVote || null, dipWarn: this.dipWarn || null, trains: this.trains || null, sciUsed: this.sciUsed || null, cultWarn: this.cultWarn || null } : null, // 3.6: the sitting convention and sway were not saved before
      regions: this.regions.map(r => [r.owner, r.blight, r.cult]),
      props: this.props.filter(p => !p.dyn).map(p => p.hp),
      dprops: this.props.filter(p => p.dyn).map(p => [p.type, +p.x.toFixed(2), +p.z.toFixed(2), +p.rot.toFixed(3), p.hp, +p.t.toFixed(1)]),
      nodes, nodeCount: this.nodes.length,
      battle: this.battle ? { phase: this.battle.phase, routed: this.battle.routed, waveI: this.battle.waveI, holdId: this.battle.holdId } : null,
      buildings: this.buildings, squads: this.squads, explored: Array.from(this.explored).join(''), msgs: this.msgs.slice(-20),
    });
  }
  static load(json) {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    const s = new Sim(d.opts);
    // regenerate deterministic map and baseline nodes, then overlay state
    s.init(); s.ev.length = 0; s.msgs.length = 0;
    s.t = d.t; s.noonDone = d.noonDone; s.omenDone = d.omenDone; s.R.setState(d.R);
    s.factions = d.factions; s.rel = d.rel; s.war = d.war;
    if (d.fpv) { s.conv = d.fpv.conv; s.sway = d.fpv.sway || undefined; s.lastVote = d.fpv.lastVote; s.dipWarn = d.fpv.dipWarn || undefined; s.trains = d.fpv.trains || undefined; s.sciUsed = d.fpv.sciUsed || undefined; s.cultWarn = d.fpv.cultWarn || undefined; }
    d.regions.forEach((r, i) => { s.regions[i].owner = r[0]; s.regions[i].blight = r[1]; s.regions[i].cult = r[2]; });
    d.props.forEach((hp, i) => { if (s.props[i]) s.props[i].hp = hp; });
    for (const [type, x, z, rot, hp, t] of (d.dprops || [])) s.props.push({ type, x, z, rot, hp, t, dyn: 1 }); // rifle pits, craters, logs (2.4)
    // nodes: baseline nodes keep ids from init; overlay changed ones and add new ones
    const base = new Map(s.nodes.map(n => [n.id, n]));
    for (const n of s.nodes) if (n.type === 'glass') n.amt = 0;
    for (const [id, type, x, z, amt, max] of d.nodes) {
      const n = base.get(id);
      if (n && n.type === type) n.amt = amt;
      else { const nn = { id, type, x, z, amt, max }; s.nodes.push(nn); s.nodeById.set(id, nn); }
    }
    s.buildings = d.buildings; s.squads = d.squads;
    s.bById = new Map(s.buildings.map(b => [b.id, b])); s.sqById = new Map(s.squads.map(q => [q.id, q]));
    s.nextId = d.nextId;
    for (let i = 0; i < d.explored.length; i++) s.explored[i] = d.explored.charCodeAt(i) === 49 ? 1 : 0;
    s.msgs = d.msgs || [];
    if (d.battle && s.battle) Object.assign(s.battle, d.battle);
    s.rebuildGrids(); s.updateVision(true);
    s.ev.push({ k: 'reload' });
    return s;
  }
}
export { NEUTRAL };

// ---- 3.0 Free Play start-up extras ----
// what each kind of power brings to the table besides the usual town, five workers and a company or two
function fpStartExtras(sim, f, p, th) {
  const d = sim.roster[f]; if (!d) return;
  const fc = sim.factions[f];
  if (d.role === 'barons') { fc.res.silver += 250; }
  if (d.role === 'union') { sim.spawnSquad(f, 'line', p.x + 9, p.z - 6); sim.spawnSquad(f, 'art', p.x - 4, p.z + 10); fc.res.wood += 150; }
  if (d.role === 'alliance') { sim.spawnSquad(f, 'cav', p.x + 9, p.z - 6); sim.spawnSquad(f, 'sharp', p.x - 4, p.z + 10); fc.res.food += 150; }
}
// powers that hold more than one seat from the start: the Robber Barons' company towns (Region and Nation maps), the
// Union's second city and the Alliance's second council fire (Apacheria). Each goes in an empty region of its own land.
function fpSecondSeats(sim, used) {
  const blocs = { union: new Set(['KY', 'MO', 'WV', 'MD', 'DE', 'PA', 'NJ', 'OH', 'IN', 'IL', 'KS', 'CO']), alliance: new Set(['NM']) };
  for (let f = 0; f < sim.factions.length; f++) {
    const d = sim.roster[f]; if (!d || d.absent) continue;
    let want = 0, ok = () => true;
    if (d.role === 'barons') want = sim.fp.size === 'state' ? 0 : sim.fp.size === 'region' ? 1 : 2;
    if (d.role === 'union') { want = 1; ok = (r) => blocs.union.has(r.state); }
    if (d.role === 'alliance') { want = 1; ok = (r) => blocs.alliance.has(r.state); }
    for (let n = 0; n < want; n++) {
      let best = null, bs = -1e9;
      for (const r of sim.regions) {
        if (r.n < 160 || r.closed || used.has(r.id) || !ok(r) || r.owner >= 0) continue;
        const near = Math.min(...sim.buildings.filter(b => b.type === 'townhall').map(b => Math.sqrt(dist2(b.x, b.z, r.cx, r.cz))));
        const sc = Math.min(near, 220) + sim.R() * 15;
        if (sc > bs) { bs = sc; best = r; }
      }
      if (!best) break;
      const p = sim.findSpot(best.cx, best.cz, 5, best.id); if (!p) continue;
      const th = sim.placeBuilding(f, 'townhall', p.x, p.z, true);
      sim.clearTreesNear(p.x, p.z, 9); sim.ensureNear('silver', p.x, p.z, 1, 24, 900);
      for (let w = 0; w < 3; w++) sim.spawnSquad(f, 'worker', p.x + Math.cos(w * 2) * 8, p.z + Math.sin(w * 2) * 8);
      sim.spawnSquad(f, d.role === 'alliance' ? 'cav' : 'line', p.x + 9, p.z + 6);
      used.add(best.id); for (const nb of best.nb) used.add(nb);
    }
  }
}
