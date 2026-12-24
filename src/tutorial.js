// Progressive tutorial (2.4): a small card that teaches each system the first time the player meets it.
// Lessons never pause or block play. Each one shows once (remembered across sessions in localStorage), closes by itself
// when the player does what it teaches (or after a while), and can be replayed from the Field Manual in the Help panel.
// Text comes in two versions, mouse and keyboard or controller, and follows the prompt switching of gamepad.js.
import { ROLES, BUILDINGS, F } from './data.js';
import { ic } from './icons.js';
import { DIG_TIME } from './sim.js';
import { topLevel, tierOf } from './techtree.js';
import { cultStart } from './fpvictory.js';
import { aiDiploStart } from './ai.js';

const $ = (s) => document.querySelector(s);
const KEY = (k) => `<kbd class="hk">${k}</kbd>`;
// economy lessons only in missions and the sandbox; battle lessons anywhere
const ECO = (c) => !c.sim.battle;
const army = (c) => c.sim.squads.filter(s => s.f === c.sim.player && !ROLES[s.role].worker);
const workers = (c) => c.sim.squads.filter(s => s.f === c.sim.player && ROLES[s.role].worker);
const enemyNear = (c, r) => {
  const sim = c.sim; for (const s of army(c)) for (const e of sim.squads) if (sim.isEnemy(sim.player, e.f) && sim.seen(e) && (e.x - s.x) ** 2 + (e.z - s.z) ** 2 < r * r) return true; return false;
};
const did = (c, what, since) => (c.tut.acts[what] || -1) >= since;

// Each lesson: id, icon, title, kbm and pad text ({A}, {LT+X} etc. become the connected pad's glyphs), when (start
// condition, checked twice a second), done (closes it with a tick), urgent (may cut in front of a lesson on screen),
// padOnly (only shown with a controller), learn (a sim 'learn' event that starts it).
export const LESSONS = [
  { id: 'camera', icon: 'eye', title: 'Look around',
    kbm: `Pan with the arrow keys or by pushing the mouse against a screen edge. The wheel zooms; ${KEY('Q')} ${KEY('E')} or a middle-drag turn the view. ${KEY('Space')} jumps home.`,
    pad: 'Push the cursor ({LS}) against a screen edge to pan, or hold {RT} and push {LS} to pan fast. {RS} turns and zooms. {UP} jumps home.',
    when: (c) => c.sim.t > 2, done: (c) => c.camMoved() },
  { id: 'select', icon: 'sharp', title: 'Select your men', after: 'camera',
    kbm: 'Left-click a squad, or drag a box round several. Double-click picks every squad of that type on screen. Shift adds to the selection.',
    pad: 'Put the cursor on a squad and press {A}. Hold {A} and move for a box. {LB} picks the soldiers on screen, twice quickly picks all of them.',
    when: (c) => c.ui.sel.size === 0 && c.sim.squads.some(s => s.f === c.sim.player), done: (c) => c.ui.sel.size > 0 },
  { id: 'orders', icon: 'amove', title: 'Give orders', after: 'select',
    kbm: `Right-click the ground to move there, or an enemy to attack it. ${KEY('Ctrl')}+right-click (or ${KEY('A')}, then click) attack-moves: the men fight anything on the way. ${KEY('S')} stops, ${KEY('H')} holds position.`,
    pad: '{X} moves to the cursor or attacks what is under it. {LT+X} attack-moves. {Y} opens the command card for Stop, Hold and the rest.',
    when: (c) => c.ui.mySquads().some(s => !ROLES[s.role].worker), done: (c, t0) => did(c, 'order', t0) },
  { id: 'gather', icon: 'wood', title: 'Put the settlers to work', eco: true, after: 'camera',
    kbm: `Select settlers and right-click a tree, a herd or a silver deposit. They carry loads to the Plantation House or the nearest camp. ${KEY('.')} jumps to an idle worker.`,
    pad: 'Select settlers, put the cursor on a tree, a herd or silver and press {X}. {DOWN} jumps to an idle worker.',
    when: (c) => workers(c).length > 0 && c.sim.t > 6, done: (c, t0) => did(c, 'gather', t0) },
  { id: 'build', icon: 'build', title: 'Build', eco: true, after: 'gather',
    kbm: `Select settlers, press ${KEY('B')} for the build menu, then a building's key, and click to place it (Shift places several). Houses raise the population cap; Mills, Lumber Camps and Mining Camps near resources shorten the walk.`,
    pad: 'Select settlers, press {Y} for the command card, open Build, pick a building with the D-pad and {A}, then place it with {A} ({LT+A} places several).',
    when: (c) => { const r = c.sim.factions[c.sim.player].res; return workers(c).length > 0 && r.wood >= 80; }, done: (c, t0) => did(c, 'build', t0) },
  { id: 'train', icon: 'barracks', title: 'Train men', eco: true, after: 'build',
    kbm: `Select a building and press its training keys (${KEY('Q')}, ${KEY('W')}, ${KEY('E')}...) or click its buttons. With the building selected, right-click the ground or a resource to set a rally point.`,
    pad: 'Select the building, press {Y} for its command card and {A} to train. With the building selected, {X} sets a rally point.',
    when: (c) => c.sim.buildings.some(b => b.f === c.sim.player && b.built && (BUILDINGS[b.type].trains || []).length && b.type !== 'townhall') || c.sim.t > 150,
    done: (c, t0) => did(c, 'train', t0) },
  { id: 'cover', icon: 'hold', title: 'Cover', urgent: true,
    kbm: 'Walls, fences, rocks and buildings stop fire only from the side they face; woods cover lightly from every side. Stop next to cover and the men take the spots facing the enemy. Shift+Click any wall, tree or rock to read about it in your field journal.',
    pad: 'Walls, fences, rocks and buildings stop fire only from the side they face; woods cover lightly from every side. Stop next to cover with {X} and the men take the spots facing the enemy. Hold {LT} and press {A} on any wall, tree or rock to read about it in your field journal.',
    when: (c) => army(c).length > 0 && (c.sim.battle ? c.sim.t > 5 : enemyNear(c, 45)), done: (c, t0) => c.sim.t - t0 > 6 && army(c).some(s => !s.moving && s.thT !== undefined && s.cvf >= 1) },
  { id: 'suppressed', icon: 'suppress', title: 'Suppressed', urgent: true, learn: 'suppressed',
    kbm: `Heavy fire makes men shoot badly and slow down; at full suppression they are pinned and cannot move. Pinned men hug the dirt and shift to face the fire. Answer with fire of your own, flank the shooters, or pull out with Fall back (${KEY('R')}).`,
    pad: 'Heavy fire makes men shoot badly and slow down; at full suppression they are pinned and cannot move. Pinned men hug the dirt and shift to face the fire. Answer with fire of your own, flank the shooters, or pull out with Fall back on the {Y} card.' },
  { id: 'flanked', icon: 'flank', title: 'Flanked', urgent: true, learn: 'flanked',
    kbm: 'Fire is coming from the side or behind your men, and it goes straight through one-sided cover. They shift to face it, but it is faster to move them or kill the flankers.',
    pad: 'Fire is coming from the side or behind your men, and it goes straight through one-sided cover. They shift to face it, but it is faster to move them or kill the flankers.' },
  { id: 'dig', icon: 'dig', title: 'Dig in', after: 'cover',
    kbm: `No cover here? Press ${KEY('D')} (Dig in on the command card) and the squad digs rifle pits in ${DIG_TIME} seconds, facing the enemy: heavy cover from the front, light from behind. A squad on Hold in the open digs in by itself.`,
    pad: `No cover here? Press {Y} and pick Dig in: the squad digs rifle pits in ${DIG_TIME} seconds, facing the enemy: heavy cover from the front, light from behind. A squad on Hold in the open digs in by itself.`,
    when: (c) => army(c).some(s => ROLES[s.role].dig && !s.moving && s.thT !== undefined && c.sim.t - s.thT < 8 && s.cvf < 0.6) || army(c).some(s => s.order.type === 'hold'),
    done: (c, t0) => did(c, 'dug', t0) || did(c, 'dig', t0) },
  { id: 'conceal', icon: 'conceal', title: 'Hidden in cover', after: 'cover',
    kbm: 'Men who keep still and quiet in cover are only spotted up close, until they fire. The enemy hides the same way, so scout before you march.',
    pad: 'Men who keep still and quiet in cover are only spotted up close, until they fire. The enemy hides the same way, so scout before you march.',
    when: (c) => army(c).some(s => s.conc) && enemyNear(c, 55) },
  { id: 'garrison', icon: 'garrison', title: 'Hold a building', after: 'cover',
    kbm: 'Right-click a house, hall, tower or fort with infantry selected and they go inside. They fire only from the windows and loopholes that face the enemy, so come at an enemy one from two sides. Select the building and click a floor in its plan to choose where they stand; Shift+Click it for its weak points.',
    pad: 'Put the cursor on a house, hall, tower or fort with infantry selected and press {X}: they go inside. They fire only from the windows and loopholes that face the enemy, so come at an enemy one from two sides. Select the building and click a floor in its plan to choose where they stand; {LT+A} on it shows its weak points.',
    when: (c) => army(c).length > 0 && c.sim.buildings.some(b => b.f === c.sim.player && b.built && c.sim.garDef(b)), done: (c, t0) => did(c, 'garrison', t0) },
  { id: 'command', icon: 'hq', title: 'Officers, stores and surgeons', eco: true,
    kbm: 'Headquarters, depots, hospitals and signal towers work for the troops near them: select one to see its reach on the ground. Squads resting by a depot get replacements, by a hospital they mend, and near headquarters they keep their nerve.',
    pad: 'Headquarters, depots, hospitals and signal towers work for the troops near them: select one to see its reach on the ground. Squads resting by a depot get replacements, by a hospital they mend, and near headquarters they keep their nerve.',
    when: (c) => c.sim.buildings.some(b => b.f === c.sim.player && b.built && ['hq', 'depot', 'hospital', 'signal'].includes(b.type)) },
  { id: 'raid', icon: 'ghoul', title: 'The dead are coming', urgent: true, eco: true,
    kbm: 'The dead raid the nearest plantation from their Rifts, in packs that grow over time. Keep soldiers at home behind walls or in rifle pits facing the Rifts. The dead ignore concealment; Conjurers\' hexes ignore cover and hurt them most.',
    pad: 'The dead raid the nearest plantation from their Rifts, in packs that grow over time. Keep soldiers at home behind walls or in rifle pits facing the Rifts. The dead ignore concealment; Conjurers\' hexes ignore cover and hurt them most.',
    when: (c) => !!(c.sim.factions[F.hollow].ai && c.sim.factions[F.hollow].ai.warned) || c.sim.squads.some(s => ROLES[s.role].hollow && c.sim.seen(s) && c.sim.buildings.some(b => b.f === c.sim.player && (b.x - s.x) ** 2 + (b.z - s.z) ** 2 < 70 * 70)) },
  { id: 'diplo', icon: 'diplo', title: 'Diplomacy', eco: true, after: 'build',
    kbm: `Open Diplomacy (${KEY('F2')} or the top bar) to send envoys and gifts, make peace, or invite a rival to join you. A rival that joins you counts toward victory, the same as one you defeat.`,
    pad: 'Press {VIEW} to open Diplomacy: send envoys and gifts, make peace, or invite a rival to join you. A rival that joins you counts toward victory, the same as one you defeat.',
    when: (c) => c.sim.t > 150, done: (c) => c.ui.panel === 'diplo' },
  { id: 'noon', icon: 'dread', title: 'The Black Noon', urgent: true, learn: 'noon',
    kbm: 'The sun is black and the dead are rising. They ignore concealment, Wailers and Haints ignore cover, and Haints fly over walls. Hold together near your buildings until you can strike back.',
    pad: 'The sun is black and the dead are rising. They ignore concealment, Wailers and Haints ignore cover, and Haints fly over walls. Hold together near your buildings until you can strike back.' },
  // ---- 4.0: Free Play's own systems, each the first time it matters (fp: Free Play only) ----
  { id: 'fpwin', icon: 'victory', title: 'Four roads to victory', fp: true, urgent: true,
    kbm: 'Win by arms (defeat or bring in every rival), by culture (win every other culture over), by the railroad (run a through train edge to edge) or by diplomacy (a convention that votes your way). Your rivals race for the same things, and you can lose each way too. The Victory button on the top bar shows each road and who is ahead.',
    pad: 'Win by arms, by culture, by the railroad or by diplomacy. Your rivals race for the same things, and you can lose each way too. Press {VIEW} until the Victory panel opens to see each road and who is ahead.',
    when: (c) => c.sim.t > 25, done: (c) => c.ui.panel === 'victory' },
  { id: 'tech', icon: 'science', title: 'Research', fp: true, after: 'fpwin',
    kbm: `Pick a technology in the tech tree (${KEY('F4')}, the Tech button, or click the research line on the top bar). Academies, Observatories and Galvanic Laboratories make research; three technologies of a level open the next level, and new levels bring new buildings and stronger forms of your units.`,
    pad: 'Pick a technology in the tech tree (press {VIEW} until it opens). Academies, Observatories and Galvanic Laboratories make research; three technologies of a level open the next, and new levels bring new buildings and stronger units.',
    when: (c) => c.sim.t > 70, done: (c) => c.ui.panel === 'tech' },
  { id: 'ground', icon: 'claim', title: 'Ground matters', fp: true, eco: true,
    kbm: 'While you place a building, the note beside the cursor says what the ground adds or takes away: farms by rivers, observatories on high ground, opera houses by water. The same building can be worth half as much again in the right spot.',
    pad: 'While you place a building, the note beside the cursor says what the ground adds or takes away: farms by rivers, observatories on high ground, opera houses by water.',
    when: (c) => c.ui.mode === 'build' || c.ui.mode === 'settle' },
  { id: 'homestead', icon: 'townhall', title: 'New Plantation Houses', fp: true, eco: true, after: 'build',
    kbm: `To grow, train Homesteaders at a Plantation House (${KEY('W')} on its card), then select them, press ${KEY('F')} and click open land in a region nobody holds. They raise a new Plantation House that claims the region. Each seat you hold makes the next family dearer.`,
    pad: 'To grow, train Homesteaders at a Plantation House, then select them, open the {Y} card, pick Found Plantation House and place it on open land in a region nobody holds.',
    when: (c) => c.sim.t > 300, done: (c, t0) => c.sim.squads.some(s => s.f === c.sim.player && ROLES[s.role].homestead) },
  { id: 'towns', icon: 'influence', title: 'Towns, Capitols and influence', fp: true, eco: true, after: 'diplo',
    kbm: 'Influence comes from chapels, presses and other cultural buildings. Spend it to win neutral towns (click one), to claim empty regions, on envoys, and on the Freedom Decree in Diplomacy. Each state\'s Capitol counts for culture and for the diplomatic victory.',
    pad: 'Influence comes from chapels, presses and other cultural buildings. Spend it to win neutral towns, to claim empty regions, on envoys, and on the Freedom Decree in Diplomacy. Each state\'s Capitol counts for culture and for the diplomatic victory.',
    when: (c) => c.sim.t > 420 },
  { id: 'notable', icon: 'star', title: 'A notable joins you', fp: true, urgent: true,
    kbm: `Cultural buildings build renown, and renown brings exceptional people. Select one squad near a Plantation House or a cultural building and press ${KEY('N')} to appoint them: a Chaplain steadies the men, a Tactician sharpens their fire, and so on. If the squad is wiped out, the notable is lost.`,
    pad: 'Cultural buildings build renown, and renown brings exceptional people. Select one squad near a Plantation House or a cultural building, open the {Y} card and pick Appoint. If the squad is wiped out, the notable is lost.',
    when: (c) => (c.sim.factions[c.sim.player].notables || []).some(n => !n.sq), done: (c) => (c.sim.factions[c.sim.player].notables || []).some(n => n.sq) },
  { id: 'scientist', icon: 'science', title: 'A great scientist', fp: true, urgent: true,
    kbm: `A scientist has joined you. Open the tech tree (${KEY('F4')}) and Settle them at a free research building for more research there, or spend them on a Breakthrough in the technology under way.`,
    pad: 'A scientist has joined you. Open the tech tree and Settle them at a free research building for more research there, or spend them on a Breakthrough.',
    when: (c) => (c.sim.factions[c.sim.player].sci || []).length > 0, done: (c) => !(c.sim.factions[c.sim.player].sci || []).length },
  { id: 'refit', icon: 'advance', title: 'Refit older squads', fp: true,
    kbm: `New squads come in the newest form your research allows. Older ones can be brought up to date: select one near a building that trains it and press ${KEY('V')} (Refit) for part of its cost.`,
    pad: 'New squads come in the newest form your research allows. Older ones can be brought up to date: select one near a building that trains it, open the {Y} card and pick Refit.',
    when: (c) => { const fc = c.sim.factions[c.sim.player]; return c.sim.squads.some(s => s.f === c.sim.player && !ROLES[s.role].worker && (s.tier || 0) < tierOf(fc, s.role)); } },
  { id: 'culture', icon: 'culture', title: 'Culture and sway', fp: true, eco: true,
    kbm: 'Soon every culture starts pressing on the weaker ones. A power whose culture is stronger than yours builds sway on you, and if it reaches 100% you are won over and lose. Out-build them (chapels, presses, opera houses, lyceums, notables, towns) and the sway fades. The Victory panel shows the sway both ways.',
    pad: 'Soon every culture starts pressing on the weaker ones. A power whose culture is stronger than yours builds sway on you, and if it reaches 100% you lose. Out-build them and the sway fades. The Victory panel shows the sway both ways.',
    when: (c) => c.sim.t > cultStart(c.sim) - 120 },
  { id: 'rail', icon: 'rails', title: 'The railroad', fp: true,
    kbm: `You know Railroads. Select workers and press ${KEY('D')} in the build menu to lay track: click where it starts, then where it ends. Later, Steel Rails and Lodestar Locomotives let you run a through train from edge to edge, and that wins. A rival's train can be stopped by breaking its track ahead of it.`,
    pad: 'You know Railroads. Lay track from the workers\' build menu: place where it starts, then where it ends. Later, Steel Rails and Lodestar Locomotives let you run a through train from edge to edge, and that wins.',
    when: (c) => !!c.sim.factions[c.sim.player].techs.rails },
  { id: 'monument', icon: 'monument', title: 'Your state\'s monument', fp: true, eco: true,
    kbm: `Level 2 opens your state's great monument (${KEY('T')} on the town page of the build menu). Only one can stand: the first power of your state to finish it keeps it and its gift.`,
    pad: 'Level 2 opens your state\'s great monument on the town page of the build menu. Only one can stand: the first power of your state to finish it keeps it and its gift.',
    when: (c) => topLevel(c.sim.factions[c.sim.player]) >= 2 },
  { id: 'convention', icon: 'diplo', title: 'Conventions', fp: true, eco: true, after: 'towns',
    kbm: 'The diplomatic victory is a vote. Hold the Capitols it asks for, keep the peace with every voter, then call the convention from the Victory panel; it passes if enough powers like you (relations 20 or more). Rivals call their own conventions too: take a Capitol they hold, or go to war with them or a voter, to break one up.',
    pad: 'The diplomatic victory is a vote. Hold the Capitols it asks for, keep the peace with every voter, then call the convention from the Victory panel. Rivals call their own conventions too: take a Capitol they hold, or go to war with them or a voter, to break one up.',
    when: (c) => c.sim.t > aiDiploStart(c.sim) - 180 },
  { id: 'pad', icon: 'gauge', title: 'Playing with a controller', padOnly: true, urgent: true,
    kbm: '',
    padText: 'The bar at the bottom always shows what each button does right now. {Y} opens the command card, {VIEW} opens Diplomacy, Victory and Help, {START} pauses. {RB+B} closes these tips.',
    when: (c) => c.padOn() },
];
const BY_ID = Object.fromEntries(LESSONS.map(l => [l.id, l]));

export class Tutorial {
  constructor(game, store) {
    this.g = game; this.store = store;
    const st = store.get('tutorial', null) || {};
    this.seen = st.seen || {}; this.off = !!st.off;
    this.cur = null; this.queue = []; this.acts = {}; this.learned = {};
    this.el = $('#tutor');
    this.checkT = 0; this.gap = 0; this.idleFor = 0;
  }
  save() { this.store.set('tutorial', { seen: this.seen, off: this.off }); }
  // a new mission or battle
  attach(ui) { this.ui = ui; this.sim = ui.sim; this.acts = {}; this.learned = {}; this.queue = []; this.hide(); this.gap = 3.5; this.cam0 = null; this.idleFor = 0; }
  detach() { this.hide(); this.ui = null; this.sim = null; }
  setOff(off) { this.off = off; this.save(); if (off) this.hide(); }
  reset() { this.seen = {}; this.save(); }
  padOn() { return !!(this.g.pad && this.g.pad.on); }
  camMoved() {
    const c = this.g.renderer && this.g.renderer.cam; if (!c) return false;
    if (!this.cam0) { this.cam0 = { x: c.tx, z: c.tz, d: c.tdist, y: c.tyaw }; return false; }
    return Math.hypot(c.tx - this.cam0.x, c.tz - this.cam0.z) > 12 || Math.abs(c.tdist / this.cam0.d - 1) > 0.15 || Math.abs(c.tyaw - this.cam0.y) > 0.3;
  }
  // the UI reports what the player did (orders, gathering, building, training, digging)
  did(what) { if (this.sim) this.acts[what] = this.sim.t; }
  onEvents(evs) {
    if (!this.sim) return;
    for (const e of evs) {
      if (e.k === 'learn') {
        if (e.what === 'dug' || e.what === 'dig' || e.what === 'garrison') { if (e.f === this.sim.player) this.did(e.what); continue; }
        if ((e.what === 'suppressed' || e.what === 'flanked') && e.f !== this.sim.player) continue;
        this.learned[e.what] = this.sim.t;
      } else if (e.k === 'noon') this.learned.noon = this.sim.t;
    }
  }
  ctx() { return { sim: this.sim, ui: this.ui, tut: this, camMoved: () => this.camMoved(), padOn: () => this.padOn(), idleFor: this.idleFor }; }
  eligible(l, c) {
    if (this.seen[l.id]) return false;
    if (l.eco && c.sim.battle) return false;
    if (l.fp && !c.sim.fp) return false; // 4.0
    if (l.padOnly && !c.padOn()) return false;
    if (l.after && !this.seen[l.after]) return false;
    if (l.learn) return this.learned[l.learn] !== undefined && c.sim.t - this.learned[l.learn] < 20;
    try { return l.when(c); } catch (e) { return false; }
  }
  frame(dt) {
    if (!this.sim || !this.ui) return;
    const sim = this.sim;
    if (this.cur && this.cur.replay) { this.tickCard(dt); return; }
    if (this.off) { if (this.cur) this.hide(); return; }
    if (this.g.paused) return;
    this.checkT -= dt; this.gap = Math.max(0, this.gap - dt);
    const idle = sim.squads.some(s => s.f === sim.player && ROLES[s.role].worker && s.order.type === 'idle');
    this.idleFor = idle ? this.idleFor + dt : 0;
    if (this.cur) this.tickCard(dt);
    if (this.checkT > 0) return;
    this.checkT = 0.5;
    const c = this.ctx();
    if (this.cur && !this.cur.done && !this.cur.replay) {
      const L = this.cur.l;
      if (L.done && L.done(c, this.cur.t0)) { this.cur.done = true; this.cur.doneT = 1.6; this.render(); }
      // an urgent lesson cuts in once the one on screen has been up a few seconds (the cut one comes back later)
      if (!L.urgent && this.cur.age > 5) { const u = LESSONS.find(l => l.urgent && l !== L && this.eligible(l, c)); if (u) this.show(u, false); }
      return;
    }
    if (this.cur) return;
    const next = LESSONS.find(l => l.urgent && this.eligible(l, c)) || (this.gap > 0 ? null : LESSONS.find(l => this.eligible(l, c)));
    if (next) this.show(next, false);
  }
  tickCard(dt) {
    const cur = this.cur; cur.age += dt;
    if (cur.done) { cur.doneT -= dt; if (cur.doneT <= 0) this.close(true); return; }
    // nothing to complete (or it is taking long): it stays a while, then goes; it counts as seen
    const life = cur.replay ? 40 : cur.l.done ? 45 : 22;
    if (cur.age > life) this.close(true);
    const fam = this.g.pad ? this.g.pad.family + (this.g.pad.on ? 1 : 0) : '';
    if (fam !== cur.fam) this.render();
  }
  show(l, replay) {
    if (this.cur && !this.cur.replay && !replay && this.cur.l !== l) { /* cut in: the old one is not marked seen */ }
    this.cur = { l, t0: this.sim ? this.sim.t : 0, age: 0, done: false, replay: !!replay };
    this.render();
    if (this.g.audio) this.g.audio.ui('hover');
  }
  replay(id) { const l = BY_ID[id]; if (l && this.sim) { this.show(l, true); if (this.ui) this.ui.closePanel(); } }
  close(markSeen) {
    if (!this.cur) return;
    if (markSeen && !this.cur.replay) { this.seen[this.cur.l.id] = 1; this.save(); }
    this.cur = null; this.gap = 25; this.hide(); // 2.6: fewer tips, further apart (urgent ones still come at once)
  }
  hide() { this.cur = null; if (this.el) { this.el.classList.add('hidden'); this.el.innerHTML = ''; } }
  glyphs(text) {
    const pad = this.g.pad;
    return text.replace(/\{([A-Z+0-9]+)\}/g, (_, n) => pad ? `<span class="tglyph">${n.split('+').map(x => pad.glyph(x)).join('<b>+</b>')}</span>` : n);
  }
  render() {
    const cur = this.cur; if (!cur || !this.el) return;
    const l = cur.l, padText = l.padText || l.pad;
    cur.fam = this.g.pad ? this.g.pad.family + (this.g.pad.on ? 1 : 0) : '';
    const n = LESSONS.filter(x => this.seen[x.id]).length;
    this.el.innerHTML = `<div class="th">${ic(l.icon)}<b>${l.title}</b><span class="tn">${cur.replay ? 'Field manual' : `Tip ${Math.min(LESSONS.length, n + 1)} of ${LESSONS.length}`}</span></div>
      <div class="tb">${l.kbm ? `<span class="kbm-only">${l.kbm}</span>` : ''}<span class="pad-only">${this.glyphs(typeof padText === 'string' ? padText : l.kbm)}</span></div>
      <div class="tf">${cur.done ? `<span class="tdone">${ic('star')}Done</span>` : ''}<button class="tskip" title="Turn the tips off (Help or Options turns them back on)">Hide tips</button><button class="tok">${ic('next')}Got it</button><span class="pad-only tpadk">${this.glyphs('{RB+B}')} close</span></div>`;
    this.el.classList.remove('hidden');
    this.el.classList.toggle('done', !!cur.done);
    this.el.querySelector('.tok').onclick = () => { this.g.audio && this.g.audio.ui('click'); this.close(true); };
    this.el.querySelector('.tskip').onclick = () => { this.g.audio && this.g.audio.ui('click'); if (this.cur && !this.cur.replay) { this.seen[this.cur.l.id] = 1; } this.setOff(true); if (this.ui) this.ui.flash('Tips are off. Turn them back on in Help or the pause menu.'); };
  }
  // the Field Manual section of the Help panel: every lesson, seen ones can be replayed
  manualHTML() {
    const rows = LESSONS.filter(l => !(l.padOnly && !this.padOn() && !this.seen[l.id]) && !(l.fp && !(this.sim && this.sim.fp) && !this.seen[l.id])).map(l => { // 4.0: Free Play's tips listed in Free Play (or once seen)
      const s = !!this.seen[l.id];
      return `<button class="fm${s ? '' : ' unseen'}" data-tut="${l.id}" ${s ? '' : 'disabled'} title="${s ? 'Show this tip again' : 'Not met yet'}">${ic(l.icon)}${l.title}</button>`;
    }).join('');
    return `<h3>${ic('manual')} Field manual</h3><p class="dim">Tips show the first time you meet something new. Replay any tip you have seen.</p><div class="fmgrid">${rows}</div>
      <div class="fmopts"><label><input type="checkbox" id="tutOn" ${this.off ? '' : 'checked'}> Show tips</label><button id="tutReset" data-tut-reset="1">Show every tip again</button></div>`;
  }
  bindManual(root, rerender) {
    for (const b of root.querySelectorAll('[data-tut]')) b.onclick = () => this.replay(b.dataset.tut);
    const on = root.querySelector('#tutOn'); if (on) on.onchange = () => { this.setOff(!on.checked); };
    const rs = root.querySelector('#tutReset'); if (rs) rs.onclick = () => { this.reset(); this.setOff(false); if (rerender) rerender(); };
  }
}
