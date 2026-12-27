// HUD, panels, minimap, health bars and input.
import { FACTIONS, F, ROLES, BUILDINGS, TECHS, ERAS, BUILD_LIST, RES, ORDER, ABILITIES, BIOMES, TIPS, STORY } from './data.js';
import { W, H, CELL, GW, GH } from './map.js';
import { esc } from './util.js';
import { terrainBonus, tbText } from './terrainbonus.js';
import { NOTABLES, POOLS, POOL_NAME, renownNeed, fitScore } from './notables.js';
import { convCost, RAIL_MAX, railDirs, diploReqs, conventionVoters, swayOn, swayNeed, hardOf, pactOk, pactPowers, CONV_COST, PACT_COST, CULT_START, cultStart, votesYes, diploRivals, rivalDiplo, cfsaHolder, voteCount, VOTE_REL } from './fpvictory.js';
import { victoryGoals } from './freeplay.js';
import { ic, ROLE_ICON, BUILDING_ICON, TECH_ICON, ABILITY_ICON } from './icons.js';
import { DIG_TIME, BERM_STEP, BERM_MAX, SETTLE_TIME, SETTLE_MIN_D } from './sim.js';
import { GARRISON, POST_KIND } from './garrison.js';
import { trainReqs, trainOf, trainIndex, TRAIN_COST, TRAIN_TIME, relayCost, WRECK_T } from './trains.js';
import { MONUMENTS, monState, mon } from './monuments.js';
import { SCIENTISTS, sciNeed, sciEureka, sciSpot } from './techtree.js';
import { TECH_LEVELS, FP_TECHS, TECH_BY, UNIT_TIERS, LINES, LEVEL_NEED, techCost, techErr, levelOpen, levelCount, topLevel, tierOf, tierDef, refitErr, refitCost, REFIT_R } from './techtree.js';

const $ = (s, p = document) => p.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const RICON = Object.fromEntries(['food', 'wood', 'silver', 'glass', 'influence', 'dread'].map(k => [k, ic(k, 'r-' + k)]));
const roleIc = (role) => ic(ROLE_ICON[role] || 'line', ROLES[role] && ROLES[role].hollow ? 'hollow' : '');
const bldIc = (type) => ic(BUILDING_ICON[type] || 'house', type === 'rift' ? 'hollow' : type === 'town' ? 'neutral' : '');
const stars = (n) => n ? `<span class="vet">${ic('star').repeat(Math.min(5, n))}</span>` : '';
const tipHead = (icon, name, extra = '') => `<div class="tiph">${icon}<b>${name}</b>${extra ? ` <span>${extra}</span>` : ''}</div>`;
const RNAME = { food: 'Food', wood: 'Timber', silver: 'Silver', glass: 'Moonglass', influence: 'Influence' };
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const costStr = (c) => Object.entries(c).map(([k, v]) => `<span class="c">${RICON[k] || ''}${v}</span>`).join(' ');
// on-screen silhouette of a resource node for picking: [height, radius] in metres (matches the render scale)
const nodeShape = (n) => n.type === 'tree' ? (n.kind === 3 ? [2.0 * (n.s || 1), 0.9] : [4.8 * (n.s || 1), 1.5 * (n.s || 1)])
  : n.type === 'herd' ? [1.3, 4.2] : [1.5, 1.6];
// order cursors (inline SVG, no image requests): gather, build/repair, attack
const svgCur = (body, hx, hy, fb) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'>${body}</svg>`)}") ${hx} ${hy}, ${fb}`;
const CUR = {
  gather: svgCur(`<path d='M5 4 Q14 1 23 6 L21 8 Q14 5 7 7Z' fill='%23d8dde4' stroke='%23181410' stroke-width='1.4'/><path d='M14 5 L20 25' stroke='%23181410' stroke-width='4.5' stroke-linecap='round'/><path d='M14 5 L20 25' stroke='%23a8743c' stroke-width='2.4' stroke-linecap='round'/>`.replace(/%23/g, '#'), 4, 5, 'pointer'),
  build: svgCur(`<rect x='4' y='3' width='13' height='7' rx='1.5' fill='%23c8ccd4' stroke='%23181410' stroke-width='1.4' transform='rotate(-30 10 6)'/><path d='M12 8 L20 25' stroke='%23181410' stroke-width='4.5' stroke-linecap='round'/><path d='M12 8 L20 25' stroke='%23a8743c' stroke-width='2.4' stroke-linecap='round'/>`.replace(/%23/g, '#'), 5, 5, 'pointer'),
  attack: 'crosshair',
  garrison: svgCur(`<path d='M9 26V9l7-4 7 4v17z' fill='%23c8ccd4' stroke='%23181410' stroke-width='1.4'/><rect x='13' y='16' width='6' height='10' fill='%23181410'/><path d='M2 20h9M8 16l4 4-4 4' fill='none' stroke='%23181410' stroke-width='3.2' stroke-linecap='round'/><path d='M2 20h9M8 16l4 4-4 4' fill='none' stroke='%23d8b04a' stroke-width='1.6' stroke-linecap='round'/>`.replace(/%23/g, '#'), 2, 20, 'pointer'),
};
const POPCOL = { food: '#f2cf6a', wood: '#d79a5c', silver: '#e2e8f0', glass: '#8ff0ff' };
const KEYCAP = (k) => k === ' ' ? 'Space' : k.toUpperCase();

export class UI {
  constructor(game) {
    this.g = game; this.sim = game.sim; this.rnd = game.renderer; this.audio = game.audio;
    this.sel = this.rnd.selected; this.groups = {};
    this.mode = null; // 'build' | 'amove' | 'ability'
    this.buildType = null; this.mouse = { x: 0, y: 0, down: false, sx: 0, sy: 0, btn: -1, inside: false };
    this.keys = {}; this.pops = []; this.lastClick = 0; this.hudT = 0; this.cardKey = '';
    this.root = $('#hud'); this.root.classList.remove('hidden');
    this.bars = $('#bars'); this.bctx = this.bars.getContext('2d');
    this.mm = $('#minimap'); this.mctx = this.mm.getContext('2d');
    this.buildMinimapBase();
    this.bind();
    this.renderTop(true); this.cardDirty = true;
    $('#objective').classList.toggle('hidden', !this.sim.battle);
    if (this.sim.battle) $('#objective').innerHTML = `${ic('war')} <b>${this.sim.battle.def.name}</b> <span>${this.sim.battle.def.year}</span><div id="objText">${this.sim.battle.def.goal}</div>`;
    $('#btnDiplo').classList.toggle('hidden', !!this.sim.battle);
    $('#btnVictory').classList.toggle('hidden', !!this.sim.battle);
    { const bt = $('#btnTech'); if (bt) bt.classList.toggle('hidden', !this.sim.fp); } // 3.7: the tech tree is Free Play's
  }
  destroy() { this.unbind(); this.root.classList.add('hidden'); $('#panel').classList.add('hidden'); this.tip(null); }

  // ---------- input ----------
  bind() {
    const c = this.rnd.canvas;
    this.h = {
      down: (e) => this.onDown(e), up: (e) => this.onUp(e), move: (e) => this.onMove(e), wheel: (e) => this.onWheel(e),
      key: (e) => this.onKey(e, true), keyup: (e) => { this.keys[e.key.toLowerCase()] = false; }, ctx: (e) => e.preventDefault(),
      mm: (e) => this.onMinimap(e), resize: () => { this.rnd.resize(); this.sizeBars(); },
    };
    c.addEventListener('mousedown', this.h.down); window.addEventListener('mouseup', this.h.up); window.addEventListener('mousemove', this.h.move);
    c.addEventListener('wheel', this.h.wheel, { passive: false }); window.addEventListener('keydown', this.h.key); window.addEventListener('keyup', this.h.keyup);
    c.addEventListener('contextmenu', this.h.ctx); this.mm.addEventListener('mousedown', this.h.mm); this.mm.addEventListener('contextmenu', this.h.ctx);
    this.h.mmMove = (e) => { if (e.buttons === 1) this.onMinimap(e); }; this.mm.addEventListener('mousemove', this.h.mmMove);
    window.addEventListener('resize', this.h.resize); this.sizeBars();
    this.h.leave = (e) => { if (!e.relatedTarget) this.mouse.inside = false; }; document.addEventListener('mouseout', this.h.leave);
    for (const b of document.querySelectorAll('[data-act]')) b.onclick = () => this.topAction(b.dataset.act);
  }
  unbind() {
    const c = this.rnd.canvas;
    c.removeEventListener('mousedown', this.h.down); window.removeEventListener('mouseup', this.h.up); window.removeEventListener('mousemove', this.h.move);
    c.removeEventListener('wheel', this.h.wheel); window.removeEventListener('keydown', this.h.key); window.removeEventListener('keyup', this.h.keyup);
    this.mm.removeEventListener('mousedown', this.h.mm); window.removeEventListener('resize', this.h.resize); document.removeEventListener('mouseout', this.h.leave);
    c.removeEventListener('contextmenu', this.h.ctx); this.mm.removeEventListener('contextmenu', this.h.ctx); this.mm.removeEventListener('mousemove', this.h.mmMove);
  }
  sizeBars() { const r = this.rnd.canvas.getBoundingClientRect(); this.bars.width = r.width; this.bars.height = r.height; }
  selIds() { return [...this.sel]; }
  mySquads() { return this.selIds().map(id => this.sim.sqById.get(id)).filter(s => s && s.f === this.sim.player); }
  myBuilding() { for (const id of this.sel) { const b = this.sim.bById.get(id); if (b && b.f === this.sim.player) return b; } return null; }

  // What is under the cursor. Squads by their projected figures; buildings and resources by their projected
  // silhouettes (base to top), so clicking a tree's canopy or a tall building's roof hits it, not the ground behind.
  // opts.order: right-click orders, where your own and allied squads never hide the thing under them.
  entityAt(px, py, opts = {}) {
    const sim = this.sim, rnd = this.rnd;
    let best = null, bd = 26 * 26;
    for (const s of sim.squads) {
      if (!sim.seen(s)) continue;
      if (opts.order && !sim.isEnemy(sim.player, s.f)) continue;
      for (const m of s.m) {
        const p = rnd.project(m.x, (s.gar ? rnd.heightAt(s.x, s.z) + (m.gy || 0) : rnd.heightAt(m.x, m.z)) + 0.8, m.z); if (p.z > 1) continue; // 4.4: men inside stand on their own floor
        const d = (p.x - px) ** 2 + (p.y - py) ** 2; if (d < bd) { bd = d; best = s; }
      }
    }
    if (best) return best;
    const g = rnd.pick(px, py); if (!g) return null;
    // screen distance from the cursor to an upright object (x, z, height h, radius r), as a fraction of its on-screen radius
    const hit = (x, z, h, r) => {
      const y = rnd.heightAt(x, z), a = rnd.project(x, y, z), b = rnd.project(x, y + h, z);
      if (a.z > 1 || b.z > 1) return 9;
      const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / L2));
      const d = Math.hypot(px - a.x - vx * t, py - a.y - vy * t);
      const rad = Math.max(12, r * Math.sqrt(L2) / h);
      return d / rad;
    };
    let pick = null, ps = 1;
    for (const b of sim.buildings) {
      if (Math.abs(b.x - g.x) > b.r + 10 || Math.abs(b.z - g.z) > b.r + 10) continue;
      if (b.f !== sim.player && !sim.exploredAt(b.x, b.z)) continue;
      const inBox = Math.abs(b.x - g.x) < b.r + 0.8 && Math.abs(b.z - g.z) < b.r + 0.8;
      const sc = Math.min(inBox ? 0.5 : 9, hit(b.x, b.z, BUILDINGS[b.type].flat ? 0.4 : b.r * 1.6 + 1, b.r + 0.4));
      if (sc < ps) { ps = sc; pick = b; }
    }
    for (const n of sim.nodes) {
      if (n.amt <= 0 || Math.abs(n.x - g.x) > 12 || Math.abs(n.z - g.z) > 12) continue;
      const [h, r] = (n.type === 'tree' && rnd.treeShape && rnd.treeShape(n)) || nodeShape(n); // trees: the Blender model's own height and crown
      const sc = Math.min(hit(n.x, n.z, h, r), (n.x - g.x) ** 2 + (n.z - g.z) ** 2 < r * r ? 0.6 : 9);
      if (sc < ps) { ps = sc; pick = { node: n }; }
    }
    if (pick) return pick;
    return { ground: g };
  }
  onDown(e) {
    this.audio.start();
    this.mouse.down = true; this.mouse.btn = e.button; this.mouse.sx = e.clientX; this.mouse.sy = e.clientY;
    if (e.button === 1) { e.preventDefault(); this.mouse.rot = e.clientX; return; }
    if (e.button === 2) { this.onRight(e); return; }
    if (e.button !== 0) return;
    if (this.mode === 'build') { this.tryPlace(e.shiftKey); this.mouse.down = false; return; }
    if (this.mode === 'settle') { this.trySettle(); this.mouse.down = false; return; }
    if (this.mode === 'amove' || this.mode === 'ability') {
      const g = this.rnd.pick(e.clientX, e.clientY);
      if (g) {
        const ids = this.mySquads().map(s => s.id);
        if (this.mode === 'amove') { this.sim.cmdMove(ids, g.x, g.z, true); this.rnd.showMarker(g.x, g.z, 0xff7050); this.audio.ui('confirm'); this.tutDid('order'); }
        else { const casters = this.mySquads().filter(s => ROLES[s.role].ability && s.acd <= 0); if (casters.length) { this.sim.cmdAbility([casters[0].id], g.x, g.z); this.audio.ui('confirm'); this.tutDid('ability'); } }
      }
      this.setMode(null); this.mouse.down = false; return;
    }
  }
  onUp(e) {
    if (!this.mouse.down) return; this.mouse.down = false;
    if (this.mouse.btn !== 0) return;
    const box = $('#selbox'); box.classList.add('hidden');
    const dx = e.clientX - this.mouse.sx, dy = e.clientY - this.mouse.sy;
    const sim = this.sim, rnd = this.rnd;
    if (!e.shiftKey) this.sel.clear();
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      const x0 = Math.min(e.clientX, this.mouse.sx), x1 = Math.max(e.clientX, this.mouse.sx), y0 = Math.min(e.clientY, this.mouse.sy), y1 = Math.max(e.clientY, this.mouse.sy);
      const picked = [];
      for (const s of sim.squads) if (s.f === sim.player) { const p = rnd.project(s.x, rnd.heightAt(s.x, s.z) + 0.8, s.z); if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p.z < 1) picked.push(s); }
      const army = picked.filter(s => !ROLES[s.role].worker);
      for (const s of (army.length ? army : picked)) this.sel.add(s.id);
    } else {
      const ent = this.entityAt(e.clientX, e.clientY);
      const now = performance.now();
      // 2.6: Shift+Click (LT+A on a controller) on a terrain object or the ground opens its field journal entry
      if (e.shiftKey && this.g.journal && ent && ent.type && ent.r !== undefined && (ent.type === 'tower' || ent.type === 'fort' || ent.type === 'berm')) { // 2.7: field works too
        if (this.g.journal.openBuilding(ent)) { this.lastClick = now; this.cardDirty = true; return; }
      }
      if (e.shiftKey && this.g.journal && (!ent || ent.node || ent.ground)) {
        const g = ent && ent.node ? { x: ent.node.x, z: ent.node.z } : ent && ent.ground ? ent.ground : this.rnd.pick(e.clientX, e.clientY);
        if (g && this.g.journal.openAt(g.x, g.z)) { this.lastClick = now; this.cardDirty = true; return; }
      }
      if (ent && ent.m) {
        if (now - this.lastClick < 320 && this.lastEnt === ent.id && ent.f === sim.player) {
          for (const s of sim.squads) if (s.f === sim.player && s.role === ent.role) { const p = rnd.project(s.x, rnd.heightAt(s.x, s.z), s.z); if (p.x > 0 && p.y > 0 && p.x < innerWidth && p.y < innerHeight) this.sel.add(s.id); }
        } else if (e.shiftKey && this.sel.has(ent.id)) this.sel.delete(ent.id); else this.sel.add(ent.id);
        this.lastEnt = ent.id; this.audio.ui('click');
      } else if (ent && ent.r !== undefined && ent.type) { this.sel.add(ent.id); this.audio.ui('click'); }
      else if (ent && ent.ground) this.groundInfo = ent.ground;
      if (ent && !ent.ground) this.groundInfo = null;
      this.lastClick = now;
    }
    this.cardDirty = true;
  }
  onRight(e) {
    if (this.mode) { this.setMode(null); return; }
    const sim = this.sim; const sq = this.mySquads(); const ids = sq.map(s => s.id);
    const ent = this.entityAt(e.clientX, e.clientY, { order: true });
    const b = this.myBuilding();
    if (!sq.length && b) {
      // rally: on a resource (or your farm) new workers go straight to work there; anywhere else they walk to the spot
      const tgt = ent && ent.node ? ent.node : ent && ent.type && ent.f === sim.player && BUILDINGS[ent.type].farm ? ent : null;
      const g = tgt ? { x: tgt.x, z: tgt.z } : this.rnd.pick(e.clientX, e.clientY);
      if (g) { sim.cmdRally(b.id, g.x, g.z, tgt ? tgt.id : 0); this.rnd.showMarker(g.x, g.z, tgt ? 0xffe070 : 0x9cff7a); this.audio.ui('confirm'); }
      return;
    }
    if (!sq.length || !ent) return;
    const workers = sq.filter(s => ROLES[s.role].worker).map(s => s.id), army = sq.filter(s => !ROLES[s.role].worker).map(s => s.id);
    if (ent.m && sim.isEnemy(sim.player, ent.f)) { sim.cmdAttack(ids, ent.id); this.rnd.showMarker(ent.x, ent.z, 0xff5040); this.audio.ui('confirm'); this.tutDid('order'); return; }
    if (ent.type && ent.r !== undefined) {
      if (sim.isEnemy(sim.player, ent.f)) { sim.cmdAttack(army.length ? army : ids, ent.id); this.rnd.showMarker(ent.x, ent.z, 0xff5040); this.audio.ui('confirm'); this.tutDid('order'); return; }
      // 2.7: infantry into your own watchtower or fort; workers with them repair it if it is damaged
      const gar = ent.f === sim.player && sim.garDef(ent) ? sq.filter(s => sim.canGarrison(s, ent)).map(s => s.id) : [];
      if (gar.length) {
        const err = sim.cmdGarrison(gar, ent.id); if (err) { this.flash(err); if (/^No room inside$|^Only/.test(err)) { this.audio.ui('error'); return; } }
        if (workers.length && ent.hp < ent.max) sim.cmdRepair(workers, ent.id);
        const rest = army.filter(id => !gar.includes(id)); if (rest.length) sim.cmdMove(rest, ent.x, ent.z + ent.r + 3, false);
        this.rnd.showMarker(ent.x, ent.z, 0xd8b04a); this.audio.ui('confirm'); this.tutDid('garrison'); return;
      }
      if (ent.f === sim.player && workers.length && (ent.hp < ent.max || !ent.built || BUILDINGS[ent.type].farm)) {
        if (BUILDINGS[ent.type].farm && ent.built) { sim.cmdGather(workers, ent.id); this.tutDid('gather'); } else sim.cmdRepair(workers, ent.id);
        if (army.length) sim.cmdMove(army, ent.x, ent.z + ent.r + 3, false);
        this.rnd.showMarker(ent.x, ent.z, 0xffe070); this.audio.ui('confirm'); return;
      }
    }
    if (ent.node && workers.length) { sim.cmdGather(workers, ent.node.id); this.tutDid('gather'); this.rnd.showMarker(ent.node.x, ent.node.z, 0xffe070); if (army.length) sim.cmdMove(army, ent.node.x, ent.node.z, false); this.audio.ui('confirm'); return; }
    const g = ent.ground || (ent.node ? { x: ent.node.x, z: ent.node.z } : { x: ent.x, z: ent.z });
    sim.cmdMove(ids, g.x, g.z, e.ctrlKey); this.rnd.showMarker(g.x, g.z, 0x9cff7a); this.audio.ui('click');
    if (army.length) this.tutDid('order');
  }
  tutDid(what) { if (this.g.tut) this.g.tut.did(what); }
  onMove(e) {
    this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.inside = true;
    if (this.mouse.down && this.mouse.btn === 1) { this.rnd.cam.tyaw -= (e.clientX - this.mouse.rot) * 0.006; this.mouse.rot = e.clientX; return; }
    if (this.mouse.down && this.mouse.btn === 0 && !this.mode) {
      const box = $('#selbox'); const x0 = Math.min(e.clientX, this.mouse.sx), y0 = Math.min(e.clientY, this.mouse.sy);
      if (Math.abs(e.clientX - this.mouse.sx) > 6 || Math.abs(e.clientY - this.mouse.sy) > 6) { box.classList.remove('hidden'); Object.assign(box.style, { left: x0 + 'px', top: y0 + 'px', width: Math.abs(e.clientX - this.mouse.sx) + 'px', height: Math.abs(e.clientY - this.mouse.sy) + 'px' }); }
    }
  }
  onWheel(e) { e.preventDefault(); this.rnd.cam.tdist *= e.deltaY > 0 ? 1.12 : 0.89; }
  onMinimap(e) {
    e.preventDefault(); this.audio.start();
    const r = this.mm.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * W, z = (e.clientY - r.top) / r.height * H;
    if (e.button === 2) { const ids = this.mySquads().map(s => s.id); if (ids.length) { this.sim.cmdMove(ids, x, z, false); this.rnd.showMarker(x, z, 0x9cff7a); } return; }
    this.rnd.lookAt(x, z);
  }
  onKey(e, down) {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (this.g.confirmOpen || this.g.crashed) return; // 4.0: a confirm box or the crash screen has the keys (main.js)
    const k = e.key.toLowerCase(); this.keys[k] = true;
    const sim = this.sim;
    if (this.g.journal && this.g.journal.open) { if (k === 'escape' || k === 'j') this.g.journal.close(); else if (k === 'arrowleft' || k === 'arrowright') this.g.journal.stepTab(k === 'arrowleft' ? -1 : 1); return; }
    if (k === 'j' && this.g.journal && !e.ctrlKey) { this.g.journal.show(this.g.journal.cur); return; }
    if (k === 'escape') { if (this.mode) this.setMode(null); else if (!$('#panel').classList.contains('hidden')) this.closePanel(); else this.g.togglePause(); return; }
    if (k === 'f3') { e.preventDefault(); const on = $('#fps').classList.toggle('hidden') === false; this.g.settings.fps = on; this.g.saveSettings(); return; }
    if (k === 'f1') { e.preventDefault(); this.openPanel('help'); return; }
    if (k === 'f2') { e.preventDefault(); if (!sim.battle) this.openPanel('diplo'); return; }
    if (k === 'f4') { e.preventDefault(); if (sim.fp) { if (this.panel === 'tech') this.closePanel(); else this.openPanel('tech'); } return; }
    if (k === 'p' || k === 'pause') { this.g.togglePause(); return; }
    if (/^[0-9]$/.test(k)) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.groups[k] = this.selIds(); this.flash(`Group ${k} set`); }
      else if (this.groups[k]) {
        const now = performance.now();
        this.sel.clear(); for (const id of this.groups[k]) if (sim.entity(id)) this.sel.add(id);
        if (this.lastGroup === k && now - this.lastGroupT < 350) { const s = sim.entity(this.groups[k][0]); if (s) this.rnd.lookAt(s.x, s.z); }
        this.lastGroup = k; this.lastGroupT = now; this.cardDirty = true;
      }
      return;
    }
    if (k === '.' ) { const idle = sim.squads.filter(s => s.f === sim.player && ROLES[s.role].worker && s.order.type === 'idle'); if (idle.length) { this.idleI = ((this.idleI || 0) + 1) % idle.length; const s = idle[this.idleI]; this.sel.clear(); this.sel.add(s.id); this.rnd.lookAt(s.x, s.z); this.cardDirty = true; } return; }
    if (k === ' ' || k === 'home') { e.preventDefault(); const th = sim.bById.get(sim.factions[sim.player].capital) || sim.squads.find(s => s.f === sim.player); if (th) this.rnd.lookAt(th.x, th.z); return; }
    if (k === 'tab') { e.preventDefault(); this.toggleLens(); return; } // 4.4: interior lens
    if (k === 'pageup' || k === 'pagedown' || k === '[' || k === ']') { e.preventDefault(); this.stepLevel(k === 'pageup' || k === ']' ? 1 : -1); return; }
    if (k === 'q') { this.rnd.cam.tyaw += 0.35; return; } if (k === 'e' && !this.workersSel()) { this.rnd.cam.tyaw -= 0.35; return; }
    // command card hotkeys
    const btn = this.cardKeys && this.cardKeys[k];
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  }
  // 4.4: the interior lens (roofs off) and the level in focus
  toggleLens(on) {
    const r = this.rnd; r.lensOn = on === undefined ? !r.lensOn : !!on;
    const b = document.querySelector('#mmbtns [data-act="lens"]'); if (b) b.classList.toggle('on', r.lensOn);
    this.flash(r.lensOn ? 'Interior lens on: roofs off. Tab turns it off.' : 'Interior lens off.'); this.audio.ui('click');
  }
  stepLevel(dir) {
    const t = this.rnd.stepLens(dir);
    if (!t) { this.flash('Select men inside a building with more than one floor, or the building itself, to step through its floors.'); return; }
    this.flash(`${this.sim.buildingName(t.b.f, t.b.type)}: ${t.L.name}`); this.audio.ui('click');
  }
  workersSel() { return this.mySquads().some(s => ROLES[s.role].worker); }
  // controller shortcuts (also usable from code): soldiers on screen or all of them, step through squads, centre on selection
  onScreen(s) { const p = this.rnd.project(s.x, this.rnd.heightAt(s.x, s.z) + 0.8, s.z); return p.z < 1 && p.x >= 0 && p.y >= 40 && p.x <= innerWidth && p.y <= innerHeight - 184; }
  selectArmy(all) {
    const sim = this.sim, army = sim.squads.filter(s => s.f === sim.player && !ROLES[s.role].worker && (all || this.onScreen(s)));
    if (!army.length) return 0;
    this.sel.clear(); for (const s of army) this.sel.add(s.id);
    this.groundInfo = null; this.cardDirty = true; this.audio.ui('click'); return army.length;
  }
  cycleSquad(dir) {
    const sim = this.sim, army = sim.squads.filter(s => s.f === sim.player && !ROLES[s.role].worker);
    if (!army.length) { this.flash('You have no soldiers.'); return; }
    const cur = this.sel.size === 1 ? army.findIndex(s => this.sel.has(s.id)) : -1;
    const s = army[cur < 0 ? (dir > 0 ? 0 : army.length - 1) : (cur + dir + army.length) % army.length];
    this.sel.clear(); this.sel.add(s.id); this.groundInfo = null; this.rnd.lookAt(s.x, s.z); this.cardDirty = true; this.audio.ui('click');
  }
  centerSelection() {
    let x = 0, z = 0, n = 0; for (const id of this.sel) { const e = this.sim.entity(id); if (e) { x += e.x; z += e.z; n++; } }
    if (n) this.rnd.lookAt(x / n, z / n);
  }
  flash(t) { this.addMsg(t, false); }
  setMode(m, type) {
    this.mode = m; this.buildType = m === 'build' ? type : null; this.lineStart = null;
    this.rnd.setGhost(null); if (this.rnd.setGhostLine) this.rnd.setGhostLine(null); this.rnd.setAbilityRing(0, 0, null); this.cardDirty = true;
    document.body.style.cursor = m === 'amove' ? 'crosshair' : m === 'ability' ? 'cell' : '';
  }
  // where the segments of a line building (a berm) would go from the first click to the cursor, and whether each fits
  linePlan(a, g) {
    const sim = this.sim, L = Math.hypot(g.x - a.x, g.z - a.z), n = Math.min(this.buildType === 'rail' ? RAIL_MAX : BERM_MAX, Math.max(1, Math.round(L / BERM_STEP) + 1)), pts = [];
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1), x = a.x + (g.x - a.x) * t, z = a.z + (g.z - a.z) * t; pts.push({ x, z, ok: !sim.placementOk(sim.player, this.buildType, x, z) }); }
    return { pts, rot: L > 0.5 ? Math.atan2(g.z - a.z, g.x - a.x) : 0 };
  }
  // 3.1: homesteaders go to the spot and found a new seat there
  trySettle() {
    const g = this.rnd.pick(this.mouse.x, this.mouse.y); if (!g) return;
    const sim = this.sim, e = sim.settleOk(sim.player, g.x, g.z);
    if (e) { this.flash(e); this.audio.ui('error'); return; }
    const ids = this.mySquads().filter(s => ROLES[s.role].homestead).map(s => s.id);
    const err = sim.cmdSettle(ids, g.x, g.z); if (err) { this.flash(err); this.audio.ui('error'); return; }
    this.rnd.showMarker(g.x, g.z, 0xd8b04a); this.audio.ui('confirm'); this.setMode(null);
  }
  // 3.1: what the ground under the cursor adds to the building being placed (Free Play), shown beside the cursor
  tbHint(type, x, z, mx, my) {
    let el2 = this._tbEl; if (!el2) { el2 = this._tbEl = document.createElement('div'); el2.id = 'tbHint'; document.body.appendChild(el2); }
    if (!type || !this.sim.fp) { if (el2.style.display !== 'none') el2.style.display = 'none'; return; }
    this._tbT = (this._tbT || 0) + 1;
    if (this._tbT % 6 === 1 || this._tbType !== type) { this._tbType = type; const tb = terrainBonus(this.sim, this.sim.player, type, x, z); const t = tb ? tbText(tb) : ''; if (el2._t !== t) { el2._t = t; el2.textContent = t; el2.className = tb && tb.m > 1 ? 'good' : tb && tb.m < 1 ? 'bad' : ''; } }
    el2.style.display = el2._t ? 'block' : 'none'; el2.style.left = (mx + 18) + 'px'; el2.style.top = (my + 18) + 'px';
  }
  tryPlace(keep) {
    const g = this.rnd.pick(this.mouse.x, this.mouse.y); if (!g) return;
    const ids = this.mySquads().filter(s => ROLES[s.role].worker).map(s => s.id);
    if (BUILDINGS[this.buildType] && BUILDINGS[this.buildType].line) { // 2.7: berms go from one click to a second
      if (!this.lineStart) { this.lineStart = g; this.flash(`Click where the ${this.sim.buildingName(this.sim.player, this.buildType).toLowerCase()} ends.`); this.audio.ui('click'); return; }
      const r = this.sim.cmdBuildLine(this.sim.player, ids, this.buildType, this.lineStart.x, this.lineStart.z, g.x, g.z);
      if (typeof r === 'string') { this.flash(r); this.audio.ui('error'); return; }
      if (r.blocked || r.poor) this.flash(`${r.placed.length} stretch${r.placed.length > 1 ? 'es' : ''} laid out${r.blocked ? `, ${r.blocked} blocked` : ''}${r.poor ? `, ${r.poor} not paid for (timber)` : ''}.`);
      this.audio.ui('confirm'); this.tutDid('build'); this.lineStart = null;
      if (this.rnd.setGhostLine) this.rnd.setGhostLine(null);
      if (!keep) this.setMode(null);
      return;
    }
    let at = g, rot;
    if (BUILDINGS[this.buildType] && BUILDINGS[this.buildType].aim) { // 2.8: a battery goes down with one click and faces the second
      if (!this.lineStart) { const e = this.sim.placementOk(this.sim.player, this.buildType, g.x, g.z); if (e) { this.flash(e); this.audio.ui('error'); return; } this.lineStart = g; this.flash('Click the way its guns face.'); this.audio.ui('click'); return; }
      at = this.lineStart; rot = Math.hypot(g.x - at.x, g.z - at.z) > 1 ? Math.atan2(g.x - at.x, g.z - at.z) : 0; this.lineStart = null;
    }
    const r = this.sim.cmdBuild(this.sim.player, ids, this.buildType, at.x, at.z, rot);
    if (typeof r === 'string') { this.flash(r); this.audio.ui('error'); return; }
    this.audio.ui('confirm'); this.tutDid('build');
    if (!keep) this.setMode(null);
  }

  topAction(a) {
    if (a === 'menu') this.g.togglePause();
    else if (a === 'diplo') this.openPanel('diplo');
    else if (a === 'victory') this.openPanel('victory');
    else if (a === 'tech') this.openPanel('tech');
    else if (a === 'help') this.openPanel('help');
    else if (a === 'lens') this.toggleLens();
    else if (a === 'close') this.closePanel();
    else if (a === 'home') this.onKey({ key: ' ', target: null, preventDefault() {} });
    else if (a === 'idle') this.onKey({ key: '.', target: null, preventDefault() {} });
  }

  // ---------- per-frame ----------
  frame(dt) {
    const r = this.rnd, c = r.cam, sp = c.dist * 0.9 * dt;
    // edge and key panning
    const m = this.mouse, ew = m.inside && document.hasFocus() ? 6 : -1;
    let px = 0, pz = 0;
    if (this.keys['arrowleft'] || m.x <= ew) px -= 1; if (this.keys['arrowright'] || (ew > 0 && m.x >= innerWidth - ew)) px += 1;
    if (this.keys['arrowup'] || m.y <= ew) pz -= 1; if (this.keys['arrowdown'] || (ew > 0 && m.y >= innerHeight - ew)) pz += 1;
    if (px || pz) { const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); c.tx += (px * cy + pz * sy) * sp; c.tz += (-px * sy + pz * cy) * sp; }
    if (this.mode === 'build') { const g = r.pick(m.x, m.y); if (g) {
      if (this.lineStart && BUILDINGS[this.buildType].aim) { const a = this.lineStart; r.setGhost(this.buildType, a.x, a.z, true, Math.hypot(g.x - a.x, g.z - a.z) > 1 ? Math.atan2(g.x - a.x, g.z - a.z) : 0); }
      else if (this.lineStart && r.setGhostLine) { r.setGhost(null); const pl = this.linePlan(this.lineStart, g); r.setGhostLine(this.buildType, pl.pts, pl.rot); }
      else { r.setGhost(this.buildType, g.x, g.z, !this.sim.placementOk(this.sim.player, this.buildType, g.x, g.z)); this.tbHint(this.buildType, g.x, g.z, m.x, m.y); } } }
    else if (this.mode === 'settle') { const g = r.pick(m.x, m.y); if (g) { r.setGhost('townhall', g.x, g.z, !this.sim.settleOk(this.sim.player, g.x, g.z)); this.tbHint('townhall', g.x, g.z, m.x, m.y); } }
    if (this.mode !== 'build' && this.mode !== 'settle' && this._tbEl && this._tbEl.style.display !== 'none') this._tbEl.style.display = 'none';
    if (this.mode === 'ability') { const g = r.pick(m.x, m.y); const s = this.mySquads().find(s => ROLES[s.role].ability); if (g && s) r.setAbilityRing(g.x, g.z, ABILITIES[ROLES[s.role].ability].radius); }
    else if (!this.mode) { // 2.8: the reach of a selected headquarters, hospital, depot or signal tower
      const b = this.myBuilding(), D = b && b.built ? BUILDINGS[b.type] : null;
      const rr = D ? (D.command ? D.command.r : D.mend ? D.mend.r : D.reinforce ? D.reinforce.r : D.observe ? (D.sight + b.r) * D.spot : 0) : 0;
      if (rr) { r.setAbilityRing(b.x, b.z, rr); this._auraOn = true; } else if (this._auraOn) { r.setAbilityRing(0, 0, null); this._auraOn = false; }
    }
    // hover highlight (cheap: every few frames)
    this.hoverT = (this.hoverT || 0) + dt;
    if (this.hoverT > 0.12 && !m.down) {
      this.hoverT = 0; const ent = this.entityAt(m.x, m.y); r.hoverId = ent && ent.m ? ent.id : 0;
      // what a right-click would do here, shown as the cursor (AoE-style feedback)
      let cur = '', node = null, kind = '';
      if (!this.mode && m.inside) {
        const sq = this.mySquads(), workers = sq.some(s => ROLES[s.role].worker);
        const oe = sq.length ? this.entityAt(m.x, m.y, { order: true }) : ent;
        const sim = this.sim;
        if (oe && oe.node) { node = oe.node; if (workers) cur = CUR.gather; }
        else if (oe && oe.m && sq.length && sim.isEnemy(sim.player, oe.f)) cur = CUR.attack;
        else if (oe && oe.type && oe.r !== undefined && sq.length) {
          if (sim.isEnemy(sim.player, oe.f)) cur = CUR.attack;
          else if (oe.f === sim.player && sim.garDef(oe) && sq.some(s => sim.canGarrison(s, oe))) cur = CUR.garrison;
          else if (workers && oe.f === sim.player) cur = BUILDINGS[oe.type].farm && oe.built ? CUR.gather : (!oe.built || oe.hp < oe.max) ? CUR.build : '';
        }
        kind = cur === CUR.gather ? 'gather' : cur === CUR.build ? 'build' : cur === CUR.attack ? 'attack' : cur === CUR.garrison ? 'garrison' : '';
      }
      this.hoverNode = node; this.curKind = kind;
      if (cur !== this.curCursor) { this.curCursor = cur; r.canvas.style.cursor = cur; }
    }
    // drop dead selections
    // 4.3: a squad whose last man just died (or whose homesteaders just founded a town) keeps an empty member list until
    // the next logic step removes it; it counts as gone here too
    for (const id of this.sel) { const e = this.sim.entity(id); if (!e || (e.m && !e.m.length)) { this.sel.delete(id); this.cardDirty = true; } }
    this.lastDt = dt; this.drawBars();
    this.hudT += dt;
    if (this.hudT > 0.2) { this.hudT = 0; this.renderTop(); this.renderSel(); this.drawMinimap(); this.renderFps(); }
    if (this.cardDirty) { this.renderCard(); if (this.g.pad) this.g.pad.cardRendered(); }
  }
  renderFps() { const s = this.rnd.stats(); $('#fps').textContent = `${s.fps.toFixed(0)} FPS · ${s.ms.toFixed(1)} ms · res ${(s.res * 100).toFixed(0)}% · ${s.calls} draws · ${this.rnd.qname}`; }

  renderTop(force) {
    const sim = this.sim, fc = sim.factions[sim.player];
    const key = sim.battle ? 'battle' : 'era' + fc.era;
    if (force || key !== this.topKey) this.buildTop(key);
    const set = (k, t) => { const e = this.topVals[k]; if (e && e._t !== t) { e._t = t; e.textContent = t; } };
    if (sim.battle) {
      const B = sim.battle, def = B.def;
      const men = sim.squads.filter(s => s.f === sim.player && !ROLES[s.role].worker).reduce((a, s) => a + s.m.length, 0);
      set('men', `${men}/${B.startMen}`);
      if (def.type === 'survive') { const left = Math.max(0, (B.phase === 'noon' ? def.duration : def.noonAt) - sim.t); set('timerLbl', B.phase === 'noon' ? 'Dark lifts in' : 'Midday in'); set('timer', `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`); }
      set('union', String(sim.squads.filter(s => s.f === F.union).length)); set('clock', this.clockStr());
      return;
    }
    for (const k of ['food', 'wood', 'silver', 'glass']) set(k, String(Math.floor(fc.res[k])));
    set('influence', String(Math.floor(fc.influence)));
    const pop = sim.popOf(sim.player); set('pop', `${pop.used}/${pop.cap}`);
    const full = pop.used >= pop.cap; if (full !== this.popFull) { this.popFull = full; this.topVals.popBox.classList.toggle('warn', full); }
    set('clock', this.clockStr());
    const offer = !!fc.offerAccord && !fc.accord; if (offer !== this.offerPulse) { this.offerPulse = offer; $('#btnDiplo').classList.toggle('pulse', offer); }
    if (sim.fp) {
      this.renderDipWarn();
      const c = fc.rcur, T = c && TECH_BY[c.id];
      set('rs', T ? `${T.name} ${Math.floor(c.rp / techCost(T) * 100)}% · ${(fc.rpRate || 0).toFixed(1)}/s` : `Pick a technology · ${(fc.rpRate || 0).toFixed(1)}/s`);
      const idle = !T && FP_TECHS.some(t => !techErr(sim, sim.player, t.id)); if (idle !== this.rsIdle && this.topVals.rsBox) { this.rsIdle = idle; this.topVals.rsBox.classList.toggle('warn', idle); }
      const now = performance.now(); if (this.panel === 'tech' && now - (this.techT || 0) > 500) { this.techT = now; this.renderPanel(); }
    }
  }
  // 3.6: a rival near a diplomatic win shows in the top-left box (the battles' objective box), with the countdown of its
  // convention; a click opens the Victory panel
  renderDipWarn() {
    const sim = this.sim, p = sim.player, c = sim.conv, el = $('#objective');
    let t = '';
    const etr = (sim.trains || []).find(q => !q.gone && q.f !== p), my = (sim.trains || []).find(q => !q.gone && q.f === p);
    if (etr) { const pct = Math.round(trainIndex(sim, etr) / Math.max(1, etr.ids.length - 1) * 100);
      t = `${ic('rails')} <b>${esc(sim.factions[etr.f].name)}'s through train</b> <span>${etr.state === 'stop' ? 'stopped' : pct + '% of the way'}</span><div>${etr.state === 'stop' ? 'Keep its track broken.' : 'It wins when it crosses the map. Break its track ahead of it.'} Click for the Victory panel.</div>`; }
    else if (my && my.state === 'stop') t = `${ic('rails')} <b>Your train has stopped</b> <span>${Math.max(0, Math.ceil(WRECK_T - my.stopT))} s to mend the line</span><div>The track ahead is broken. Lay track over the gap with workers.</div>`;
    else if (c && c.f !== p && sim.factions[c.f]) {
      const o = sim.factions[c.f], v = voteCount(sim, c.f);
      t = `${ic('diplo')} <b>${esc(o.name)}'s convention</b> <span>${Math.max(0, Math.ceil(c.end - sim.t))} s left</span><div>${v.yes} of ${v.total} votes for it${v.yes * 2 > v.total ? ', enough to pass' : ''}. Break it up: take a Capitol it holds, or go to war with it or a voter.</div>`;
    } else if (sim.cultClose && sim.cultClose.length && sim.factions[sim.cultClose[0].f]) {
      const r = sim.cultClose[0], o = sim.factions[r.f];
      t = `${ic('culture', 'r-influence')} <b>${esc(o.name)}'s culture is winning you over</b> <span>${Math.round(r.fr * 100)}%</span><div>At 100% you lose. Out-build their culture (chapels, presses, opera houses, lyceums, notables, towns) and the sway fades. Click for the Victory panel.</div>`;
    } else if (sim.dipClose && sim.dipClose.length) {
      const r = sim.dipClose[0], o = sim.factions[r.f];
      t = `${ic('diplo')} <b>${esc(o.name)} nears a diplomatic win</b> <span>${r.done} of ${r.total} steps</span><div>${r.ready ? 'It can call its convention now.' : 'One agreement from winning.'} Click for the Victory panel.</div>`;
    }
    if (t !== this.dwT) { this.dwT = t; el.innerHTML = t; el.classList.toggle('hidden', !t); el.classList.toggle('dipwarn', !!t); if (t && !el.onclick) el.onclick = () => this.openPanel('victory'); }
  }
  buildTop(key) {
    const sim = this.sim, fc = sim.factions[sim.player], rb = $('#resbar'); this.topKey = key;
    const clock = `<span class="res" title="Time of day">${ic('clock', 'r-clock')}<b data-v="clock"></b></span>`;
    let h;
    if (sim.battle) {
      h = `<span class="res" title="Men in your army">${ic('men')}<b data-v="men"></b></span>`;
      if (sim.battle.def.type === 'survive') h += `<span class="res" title="Battle timer">${ic('timer')}<span data-v="timerLbl"></span> <b data-v="timer"></b></span>`;
      h += `<span class="res" title="Union squads on the field">${ic('banner', 'union')}<b data-v="union"></b></span>${clock}`;
    } else {
      const E = ERAS[fc.era - 1];
      h = ['food', 'wood', 'silver', 'glass'].map(k => `<span class="res" title="${RNAME[k]}">${RICON[k]}<b data-v="${k}"></b></span>`).join('') +
        `<span class="res" title="Influence">${RICON.influence}<b data-v="influence"></b></span><span class="res" data-v="popBox" title="Population">${ic('pop', 'r-pop')}<b data-v="pop"></b></span>` +
        `<span class="res era" title="${E.blurb}">${ic('era')}${E.name} · ${E.year}</span>` +
        (sim.fp ? `<span class="res rs" data-v="rsBox" title="Research (F4 opens the tech tree)">${ic('science', 'r-glass')}<b data-v="rs"></b></span>` : '') + clock;
    }
    rb.innerHTML = h; this.topVals = {}; this.popFull = null; this.offerPulse = null; this.rsIdle = null;
    const rsb = rb.querySelector('[data-v="rsBox"]'); if (rsb) rsb.onclick = () => this.openPanel('tech');
    for (const e of rb.querySelectorAll('[data-v]')) this.topVals[e.dataset.v] = e;
  }
  clockStr() { const h = this.sim.clock(); const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); const ap = hh >= 12 ? 'PM' : 'AM'; return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${ap}`; }

  renderSel() {
    // 4.3: one bad entry must never stop the frame: on an error the panel shows the tip line and the game goes on
    let v; try { v = this.selView(); } catch (err) { if (!this._selErr) { this._selErr = 1; console.warn('Selection panel:', (err && err.stack) || err); } v = { html: `<div class="sub tip">${TIPS[0]}</div>` }; }
    const box = $('#selinfo');
    if (v.html !== this.selHtml) {
      this.selHtml = v.html; box.innerHTML = v.html; this.selRefs = {};
      for (const e of box.querySelectorAll('[data-x]')) this.selRefs[e.dataset.x] = e;
      if (v.bind) v.bind(box);
    }
    if (v.text) for (const k in v.text) { const e = this.selRefs[k]; if (e && e._t !== v.text[k]) { e._t = v.text[k]; e.innerHTML = v.text[k]; } }
    if (v.w) for (const k in v.w) { const e = this.selRefs[k]; const w = v.w[k] + '%'; if (e && e._w !== w) { e._w = w; e.style.width = w; } }
  }
  selView() {
    const sim = this.sim; const ids = this.selIds();
    if (!ids.length) {
      if (this.groundInfo && !sim.battle) {
        const rid = sim.regionAt(this.groundInfo.x, this.groundInfo.z); const r = sim.regions[rid];
        if (r) { const own = r.owner >= 0 ? (sim.fdef(r.owner) ? sim.fdef(r.owner).name : sim.factions[r.owner] ? sim.factions[r.owner].name : 'Frontier') : 'Unclaimed'; const B = BIOMES[r.biome];
          return { html: `<div class="selhead"><div class="portrait">${ic('claim')}</div><div class="selmain"><div class="title">${esc(r.name)}</div><div class="sub">${B.name} · ${own}${r.blight ? ' · <span class="bad">Blighted</span>' : ''}</div><div class="sub yields">${RICON.food}${B.food} ${RICON.wood}${B.wood}${B.silver ? ` ${RICON.silver}` : ''} <span class="dim">per tick when claimed</span></div></div></div>` }; }
      }
      return { html: `<div class="sub tip">${TIPS[Math.floor(sim.t / 20) % TIPS.length]}</div>` };
    }
    if (ids.length === 1) {
      const e = sim.entity(ids[0]); if (!e || (e.m && !e.m.length)) return { html: this.selHtml || '' };
      const fd = sim.fdef(e.f), col = hex(fd ? fd.color : 0x999999);
      if (e.m) {
        const R = sim.rd(e); const hp = e.m.reduce((a, m) => a + Math.max(0, m.hp || 0), 0), mx = e.m.reduce((a, m) => a + (m.max || m.hp || 1), 0) || 1;
        const st = e.f === sim.player ? this.coverWord(e) : (e.supp > 90 ? `<span class="bad">${ic('pinned')}Pinned</span>` : e.supp > 50 ? `<span class="warn">${ic('suppress')}Suppressed</span>` : e.coverV >= 1.5 ? `<span class="good">${ic('hold')}Heavy cover</span>` : e.coverV >= 0.6 ? `<span class="good">${ic('hold')}Light cover</span>` : 'In the open');
        const A = R.ability ? ABILITIES[R.ability] : null;
        return {
          html: `<div class="selhead" data-id="${e.id}"><div class="portrait" style="border-color:${col}">${roleIc(e.role)}</div><div class="selmain"><div class="title">${sim.unitName(e.f, e.role, e.tier || 0)}${fd && fd.unique === e.role ? ' <span class="dim">· unique</span>' : ''}${e.tier ? ` <span class="tier t${e.tier}" title="${(tierDef(e.role, e.tier) || {}).desc || ''}">${'◆'.repeat(e.tier)}</span>` : ''} <span class="fac" style="color:${col}">${fd ? esc(fd.short) : ''}</span></div>
            <div class="sub" data-x="st"></div><div class="hpbar"><i data-x="hp"></i></div><div class="sub" data-x="stats"></div></div></div>`,
          text: {
            st: `${e.m.length}/${R.members} men ${stars(e.vet)} ${st}${e.freed ? ' · Freedman, paid citizen' : ''}${R.worker ? ' · ' + this.workerStatus(e) : ''}${e.nb && (e.f === sim.player || sim.seen(e)) ? ` · <span class="good">${ic('star')}${(sim.notable(e.f, e.nb) || {}).name || ''}, ${NOTABLES[e.nbk].name}</span>` : ''}`,
            stats: `Dmg ${sim.sstat(e, 'dmg').toFixed(0)} · Range ${sim.sstat(e, 'range').toFixed(0)} · Kills ${e.kills}${A ? ` · <span class="abil">${ic(ABILITY_ICON[R.ability])}${A.name} ${e.acd > 0 ? Math.ceil(e.acd) + 's' : 'ready <kbd class="hk">Z</kbd>'}</span>` : ''}`,
          },
          w: { hp: (hp / mx * 100).toFixed(0) },
        };
      }
      const def = BUILDINGS[e.type];
      const mine = e.f === sim.player;
      let q = '';
      if (mine && e.queue && e.queue.length) q = `<div class="queue">${e.queue.map((it, i) => `<button class="qi" data-q="${i}" title="Cancel ${sim.unitName(e.f, it.role)}">${roleIc(it.role)}${i === 0 ? '<i class="qp" data-x="qp"></i>' : ''}</button>`).join('')}</div>`;
      if (e.type === 'monument' && e.mst) q += `<div class="sub">${ic('star')}${e.built ? 'Its gift' : 'When finished'}: ${MONUMENTS[e.mst].gift}</div>`;
      if (e.sciName) q += `<div class="sub">${ic('star')}<b>${e.sciName}</b> works here: ${Math.round((e.sci || 0) * 100)}% more research</div>`;
      if (mine && e.trainBuild) q += `<div class="sub research">${ic('rails')}Building the through train: ${Math.floor(e.trainBuild.t / e.trainBuild.time * 100)}%</div>`;
      if (mine && e.research) { const T = e.research.id === 'era' ? null : TECHS.find(t => t.id === e.research.id); q += `<div class="sub research">${ic(T ? TECH_ICON[T.id] : 'advance')}Researching ${T ? T.name : 'the next era'}: <span data-x="rp"></span> <button class="qi qx" data-q="research" title="Cancel research">${ic('cancel')}</button></div>`; }
      const first = mine && e.queue && e.queue[0];
      const gd = sim.garDef(e);
      if (gd && (mine || (e.f >= 0 && e.f < 6 && sim.factions[e.f].joined === sim.player))) q += this.garPlan(e, gd);
      return {
        html: `<div class="selhead" data-id="${e.id}"><div class="portrait" style="border-color:${col}">${bldIc(e.type)}</div><div class="selmain"><div class="title">${e.townName || sim.buildingName(e.f, e.type)} ${fd ? `<span class="fac" style="color:${col}">${esc(fd.short)}</span>` : ''}</div>
          <div class="hpbar"><i data-x="hp"></i></div><div class="sub"><span data-x="hpt"></span> · ${def.desc}</div>${e.tb ? `<div class="sub tb ${e.tb.m > 1 ? 'good' : e.tb.m < 1 ? 'bad' : 'dim'}" data-x="tb"></div>` : ''}${q}</div></div>`,
        text: { tb: e.tb ? `${ic('claim')}Ground: ${tbText(e.tb)}` : '', hpt: e.built ? `${Math.ceil(e.hp)}/${Math.ceil(e.max)}` : `Under construction ${Math.floor(e.prog * 100)}%`, rp: e.research ? `${Math.floor(e.research.t / e.research.time * 100)}%` : '' },
        w: { hp: (e.hp / e.max * 100).toFixed(0), qp: first ? Math.min(100, Math.floor(first.t / ROLES[first.role].time * 100)) : 0 },
        bind: (box) => { for (const b of box.querySelectorAll('[data-q]')) b.onclick = () => { sim.cmdCancel(e.id, b.dataset.q === 'research' ? 'research' : +b.dataset.q); this.audio.ui('click'); };
          for (const b of box.querySelectorAll('[data-floor]')) b.onclick = () => { sim.cmdGarFloor(e.id, +b.dataset.floor); this.audio.ui('click'); this.selDirty = true; }; },
      };
    }
    const counts = {}; let n = 0; for (const id of ids) { const s = sim.sqById.get(id); if (s && s.m.length) { counts[s.role] = (counts[s.role] || 0) + 1; n++; } }
    return { html: `<div class="title">${n ? `${n} squad${n === 1 ? '' : 's'}` : `${ids.length} selected`}</div><div class="multi">${Object.entries(counts).map(([r, n]) => `<span class="mu" title="${sim.unitName(sim.player, r)}">${roleIc(r)}<b>${n}</b></span>`).join('')}</div>` };
  }

  // 3.3: the three new roads to victory in the Victory panel
  cultureHtml() {
    const sim = this.sim, p = sim.player, cr = sim.cultRate || {}, mine = cr[p] || 0;
    const rows = sim.civSlots().filter(i => i !== p && !sim.roster[i].absent && sim.factions[i].alive && sim.factions[i].joined < 0).map(i => {
      const o = sim.factions[i], need = swayNeed(sim, i), me = Math.floor(swayOn(sim, p, i)), them = Math.floor(swayOn(sim, i, p)), hard = hardOf(sim, i) > 1;
      return `<li><b>${esc(o.name)}</b>: culture ${(cr[i] || 0).toFixed(1)}${hard ? ' (counts 2.5 times)' : ''} · your sway ${me}/${need}${them > 0 ? ` · <span class="bad">their sway on you ${them}/${swayNeed(sim, p)}</span>` : ''}</li>`; }).join('');
    const subs = sim.factions.filter(f => f.subsumed === p).map(f => f.name);
    return `<p>Your culture: ${mine.toFixed(1)} a second (cultural buildings and their renown, towns and Capitols, notables, land).${sim.t < cultStart(sim) ? ` Sway starts after ${cultStart(sim) / 60} minutes on this map.` : ''}</p><ul>${rows || '<li>No culture left to win over.</li>'}</ul>${subs.length ? `<p class="good">Won over: ${subs.join(', ')}.</p>` : ''}`;
  }
  railHtml() {
    const sim = this.sim, fc = sim.factions[sim.player], rb = sim.railBest || { ns: 0, ew: 0, segs: 0 };
    const dirs = railDirs(sim.fp.size).map(d => `${d === 'ns' ? 'north to south' : 'east to west'} ${Math.round(Math.max(0, rb[d]) * 100)}%`).join(' · ');
    const reqs = trainReqs(sim, sim.player), tr = trainOf(sim, sim.player), hb = sim.heavyBest || { segs: 0 };
    let h = `<p>${fc.techs.rails ? `Track laid: ${rb.segs} stretches (${hb.segs} heavy) · longest joined line ${dirs}. Lay track with workers (build menu, D): click where it starts, then where it ends. Rivers take a trestle at three times the cost; enemy land is closed.` : 'Research Railroads (tech tree, level 2), then lay track with workers (build menu, D).'}</p>`;
    h += `<ul>${reqs.map(([t, d]) => `<li class="${d ? 'good' : ''}">${d ? '✓ ' : ''}${t}</li>`).join('')}<li class="${tr ? 'good' : ''}">${tr ? `✓ Your through train is ${tr.state === 'stop' ? '<span class="bad">stopped at broken track</span>' : 'running'}: ${Math.round(trainIndex(sim, tr) / Math.max(1, tr.ids.length - 1) * 100)}% of the way` : 'Build the through train at the Locomotive Works and see it across'}</li></ul>`;
    const rivals = (sim.trains || []).filter(t => !t.gone && t.f !== sim.player);
    for (const t of rivals) h += `<p class="bad"><b>${esc(sim.factions[t.f].name)}'s through train is ${t.state === 'stop' ? 'stopped' : 'running'}: ${Math.round(trainIndex(sim, t) / Math.max(1, t.ids.length - 1) * 100)}% of the way.</b> Break its track ahead of it.</p>`;
    return h;
  }
  diploHtml() {
    const sim = this.sim, p = sim.player, fc = sim.factions[p], size = sim.fp.size, c = sim.conv, rivalConv = c && c.f !== p;
    let h = '';
    const holder = cfsaHolder(sim);
    if (holder >= 0 && holder !== p && size !== 'state') {
      h += `<p class="bad">${esc(sim.factions[holder].name)} has declared the Confederated Free-States of America. This road is closed to you: stop its agreements with the Union and the Alliance, or win another way.</p>`;
    } else if (!fc.cfsa || size === 'state') {
      const req = diploReqs(sim), ok = req.every(r => r[1]);
      h += `<ul>${req.map(([t, d]) => `<li class="${d ? 'good' : ''}">${d ? '✓ ' : ''}${t}</li>`).join('')}</ul>`;
      const voters = conventionVoters(sim), yes = voters.filter(i => votesYes(sim, i, p)).length;
      h += `<p>Votes if called now: ${1 + yes} of ${1 + voters.length} (yours, and every power at relations ${VOTE_REL} or more or joined to you). A majority wins.</p>`;
      if (c && c.f === p) h += `<p class="good">The convention is sitting: ${Math.ceil(c.end - sim.t)} s left. Keep the peace and the Capitol${size === 'state' ? '' : 's'}.</p>`;
      else if (!rivalConv) h += `<button class="big" id="conv" ${ok ? '' : 'disabled'}>${ic('diplo')}${size === 'state' ? 'Call the Statehood Convention' : 'Declare the Confederated Free-States'} · ${RICON.influence}${convCost(sim, p)}</button>`;
      if (fc.lastVote) h += `<p class="dim">Your last vote: ${fc.lastVote.yes} of ${fc.lastVote.total}.</p>`;
    } else {
      h += `<p class="good">The Confederated Free-States of America are declared.</p><ul>${pactPowers(sim).map(i => `<li>${(fc.pacts || {})[i] ? '✓ ' : ''}Non-aggression with ${esc(sim.factions[i].name)}${(fc.pacts || {})[i] ? '' : `: ${pactOk(sim, sim.player, i) || 'ready to sign in Diplomacy'}`}</li>`).join('')}</ul>`;
    }
    // 3.6: the rivals on the same road
    if (rivalConv) {
      const o = sim.factions[c.f], v = voteCount(sim, c.f);
      h += `<p class="bad"><b>${esc(o.name)}'s convention is sitting: ${Math.ceil(c.end - sim.t)} s left, ${v.yes} of ${v.total} votes for it.</b> If it passes, ${size === 'nation' ? `${esc(o.name)} declares the Free-States and needs only its agreements to win` : `${esc(o.name)} wins`}. Break it up by taking a Capitol it holds or going to war with it or a voter.</p>`;
      h += `<button id="vote">${ic('diplo')}Your vote: ${c.pv ? 'Yes' : 'No'} · change to ${c.pv ? 'No' : 'Yes'}</button>`;
    }
    const rv = diploRivals(sim).map(i => rivalDiplo(sim, i));
    if (rv.length) {
      h += `<p><b>Rivals on this road</b></p><ul>${rv.map(r => { const o = sim.factions[r.f], next = r.steps.find(s => !s[1]);
        return `<li class="${r.close ? 'bad' : ''}"><b>${esc(o.name)}</b>: ${r.done} of ${r.total} steps${r.sitting ? `, convention sitting (${r.sitting} s)` : r.ready ? ', could call its convention now' : ''}${next && !r.sitting ? ` · next: ${next[0].replace(/ \(win the town with influence\)/, '').replace(/^Peace with every power of [^(]+/, 'Peace with every power of the state ').replace(/ \(at war with[^)]*\)/, '').trim()}` : ''}</li>`; }).join('')}</ul>`;
    }
    return h;
  }
  // 3.7: the tech tree: four levels of technologies, the research under way and the queue, and the unit lines
  techHtml() {
    const sim = this.sim, fc = sim.factions[sim.player], q = fc.rq || [], cur = fc.rcur, rate = fc.rpRate || 0, top = topLevel(fc);
    const curT = cur && TECH_BY[cur.id];
    let h = `<h2>${ic('science')} Tech tree: the Years of Rediscovery</h2><p class="lead">After the Black Noon the new energies froze every machine and every science for years. Your engineers and natural philosophers win them back one at a time.</p>`;
    h += `<div class="rsum"><b>${rate.toFixed(1)} research a second</b> from Academies, Observatories, Galvanic Laboratories and seats. ${curT ? `Under way: <b>${curT.name}</b>, ${Math.floor(cur.rp)}/${techCost(curT)}${rate > 0 ? ` (${Math.ceil((techCost(curT) - cur.rp) / rate)} s)` : ''}.` : '<span class="warn">Nothing under way: pick a technology.</span>'}${q.length ? ` Next: ${q.map(id => TECH_BY[id].name).join(', ')}.` : ''}</div><div class="tgrid">`;
    for (const L of TECH_LEVELS) {
      const open = levelOpen(fc, L.n), n = levelCount(fc, L.n);
      h += `<div class="tlvl${open ? '' : ' shut'}"><h3>Level ${L.n}: ${L.name}</h3><div class="dim">${L.years} · ${L.cost} research each${L.n < 4 ? ` · ${Math.min(n, LEVEL_NEED)}/${LEVEL_NEED} open level ${L.n + 1}` : ''}${open ? '' : ` · <span class="warn">opens with ${LEVEL_NEED} of level ${L.n - 1}</span>`}</div>`;
      for (const t of FP_TECHS.filter(t => t.lvl === L.n)) {
        const known = !!fc.techs[t.id], isCur = cur && cur.id === t.id, qi = q.indexOf(t.id), err = techErr(sim, sim.player, t.id);
        const cls = known ? 'known' : isCur ? 'cur' : qi >= 0 ? 'queued' : err ? 'locked' : 'open';
        const pct = isCur ? Math.floor(cur.rp / techCost(t) * 100) : 0;
        h += `<button class="tc ${cls}" data-t="${t.id}" ${known ? 'disabled' : ''} title="${known ? 'Known' : err || (isCur ? 'Under way' : qi >= 0 ? 'Queued: click to take it out' : 'Click to research or queue; Shift+click to start it now')}">${ic(t.icon || TECH_ICON[t.id] || 'science')}<b>${t.name}</b>${known ? ' <span class="good">✓</span>' : isCur ? ` <span class="good">${pct}%</span>` : qi >= 0 ? ` <span class="dim">#${qi + 1}</span>` : ''}<span class="td">${t.desc}</span>${isCur ? `<i class="tbar" style="width:${pct}%"></i>` : ''}</button>`;
      }
      h += '</div>';
    }
    h += `</div><h3>${ic('line')} Unit lines</h3><table class="tlines"><tr><th></th><th>Now</th><th>Stronger</th><th>Moonglass</th><th>Adept-led</th></tr>`;
    for (const role of LINES) {
      const t = tierOf(fc, role);
      h += `<tr><td>${roleIc(role)}</td>` + [0, 1, 2, 3].map(i => { const D = tierDef(role, i), nm = i ? D.name : sim.unitName(sim.player, role); return `<td class="${i === t ? 'cur' : i < t ? 'old' : 'next'}" title="${i ? `${D.desc} (${TECH_BY[D.tech].name})` : 'Your own'}">${nm}${i && i > t ? `<span class="dim"> · ${TECH_BY[D.tech].name}</span>` : ''}</td>`; }).join('') + '</tr>';
    }
    h += '</table>' + this.sciHtml();
    h += `<p class="dim">Click a technology to research it, or to queue it behind the one under way (up to 5); click a queued one to take it out; Shift+click starts it now. New squads come in the newest form; older ones can be refitted (V) near a building that trains them. Level ${top} is open${top >= 2 ? `; levels 2 and 4 also bring the next era` : ''}.</p>`;
    return h;
  }
  // 3.9: the state monuments on this map, who holds each and who is raising one
  monHtml() {
    const sim = this.sim, rows = [];
    const states = [...new Set(sim.civSlots().map(i => monState(sim, i)).filter(Boolean))];
    for (const st of states) {
      const M = MONUMENTS[st], done = sim.buildings.find(b => b.type === 'monument' && b.mst === st && b.built), up = sim.buildings.filter(b => b.type === 'monument' && b.mst === st && !b.built);
      rows.push(`<li><b>${M.name}</b> (${st}): ${done ? `raised by ${done.f === sim.player ? 'you' : esc(sim.factions[done.f].name)}` : up.length ? `going up: ${up.map(b => `${b.f === sim.player ? 'yours' : esc(sim.factions[b.f].name)} ${Math.floor(b.prog * 100)}%`).join(', ')}` : 'not begun'}. <span class="dim">${M.gift}</span></li>`);
    }
    return rows.length ? `<div class="vic"><h3>${ic('star')} State monuments</h3><p>Each Southern state's monument can be raised once, by a power of that state; the first to finish keeps it.</p><ul>${rows.join('')}</ul></div>` : '';
  }
  // 3.8: great scientists in the tech tree panel
  sciHtml() {
    const sim = this.sim, fc = sim.factions[sim.player], wait = fc.sci || [], need = sciNeed(fc.sciN || 0);
    const settled = sim.buildings.filter(b => b.f === sim.player && b.sciName).map(b => `${b.sciName} (${sim.buildingName(sim.player, b.type)}, +${Math.round(b.sci * 100)}%)`);
    let h = `<h3>${ic('star')} Great scientists</h3><p class="dim">Research also builds toward a great scientist of the age: ${Math.floor(fc.sciPts || 0)}/${need} toward the next. Settle one at a research building (+50% research there, +75% where it suits their field) or spend them on a breakthrough.</p>`;
    for (const g of wait) {
      const spot = sciSpot(sim, sim.player, g);
      h += `<div class="sci"><b>${esc(g.name)}</b>, ${g.field.toLowerCase()}, ${g.blurb}.<div class="acts"><button data-sci="${g.id}" data-how="settle" ${spot ? '' : 'disabled'} title="${spot ? '' : 'Build a free Academy, Observatory, Galvanic Laboratory or Locomotive Works first'}">${ic('academy')}Settle${spot ? ` at the ${sim.buildingName(sim.player, spot.type)}${spot.type === g.at ? ' (their field)' : ''}` : ''}</button><button data-sci="${g.id}" data-how="eureka" ${fc.rcur ? '' : 'disabled'}>${ic('science')}Breakthrough · ${sciEureka(sim, sim.player)} research</button></div></div>`;
    }
    if (settled.length) h += `<p>Working for you: ${settled.join(', ')}.</p>`;
    return h;
  }
  // 3.2: renown pools and notables (Victory panel, Free Play)
  renownHtml() {
    const sim = this.sim, fc = sim.factions[sim.player], rn = fc.renown || {}, got = fc.renownN || {};
    const src = { faith: 'Chapels', press: 'Gazette Presses', arts: 'Opera Houses', war: 'Military Lyceums' };
    const rows = Object.keys(POOLS).map(k => { const need = renownNeed(got[k] || 0), v = Math.floor(rn[k] || 0); const next = POOLS[k][(got[k] || 0) % POOLS[k].length];
      return `<li><b>${POOL_NAME[k]}</b> (${src[k]}): ${v}/${need} toward the next ${NOTABLES[next].name}</li>`; }).join('');
    const nb = (fc.notables || []).map(n => { const s = n.sq && sim.sqById.get(n.sq); return `<li>${ic(NOTABLES[n.kind].icon)}<b>${esc(n.name)}</b>, ${NOTABLES[n.kind].name}: ${s ? `with the ${sim.unitName(sim.player, s.role)}` : '<span class="warn">waiting for a squad</span>'}</li>`; }).join('');
    return `<div class="vic"><h3>${ic('star')} Renown and notables</h3><p>Cultural buildings make renown; each full pool brings an exceptional individual. Select a squad near your Plantation House or a cultural building and press N to appoint one.</p><ul>${rows}</ul>${nb ? `<ul>${nb}</ul>` : '<p class="dim">No notables yet.</p>'}</div>`;
  }
  // ---------- command card ----------
  renderCard() {
    this.cardDirty = false;
    const sim = this.sim, fc = sim.factions[sim.player], card = $('#card'); card.innerHTML = ''; this.cardKeys = {};
    this.tip(null); // 4.0: the button under a showing tooltip is about to go, and its mouseleave never fires
    queueMicrotask(() => { // then show the tip of whatever new button now sits under the mouse
      if (typeof document.elementFromPoint !== 'function' || !this.mouse) return;
      const h = document.elementFromPoint(this.mouse.x, this.mouse.y); const btn = h && h.closest ? h.closest('#card button') : null; if (btn && btn.onmouseenter) btn.onmouseenter();
    });
    // o: { icon, tint, cls, badge, on }
    const add = (label, key, tip, fn, disabled, o = {}) => {
      const cls = ['cmd', o.cls, o.on ? 'on' : '', o.locked ? 'locked' : '', o.poor ? 'poor' : ''].filter(Boolean).join(' ');
      const b = el('button', cls, `${ic(o.icon || 'next', o.tint || '')}${o.badge ? ic(o.badge, 'badge') : ''}<span class="lbl">${label}</span>${key ? `<kbd class="key">${KEYCAP(key)}</kbd>` : ''}${o.locked ? ic('lock', 'lockb') : ''}`);
      b.disabled = !!disabled; b.onclick = () => { this.audio.ui('click'); fn(); this.cardDirty = true; };
      b.onmouseenter = () => this.tip(tip, b); b.onmouseleave = () => this.tip(null);
      card.appendChild(b); if (key) this.cardKeys[key] = b; return b;
    };
    const sq = this.mySquads(); const b = this.myBuilding();
    if (sq.length !== 1) this.appointOpen = false;
    if (sq.length) {
      const workers = sq.filter(s => ROLES[s.role].worker);
      const ids = sq.map(s => s.id);
      if (workers.length && !this.buildOpen) {
        add('Build', 'b', tipHead(ic('build'), 'Build') + 'Open the building menu: town buildings, and military buildings on the second page.', () => { this.buildOpen = true; }, false, { icon: 'build' });
      }
      if (workers.length && this.buildOpen) {
        // 2.8: two pages, AoE-style: town and economy, then military and management (headquarters, depot, hospital, works)
        const pg = this.buildPage === 'mil' ? 'mil' : 'civ';
        for (const t of BUILD_LIST) {
          const def = BUILDINGS[t]; if ((def.era || 1) > fc.era + 1) continue;
          if ((def.page || 'civ') !== pg) continue;
          if (def.accord && !fc.accord && sim.player === F.compact && !fc.offerAccord) continue;
          if (def.accord && sim.player !== F.compact) continue;
          if (def.fpOnly && !sim.fp) continue;
          if (t === 'lodestar' && sim.fp) continue; // 3.7: the railroad is Free Play's science victory
          const reason = (def.era || 1) > fc.era ? `Needs era ${def.era}` : def.tech && !fc.techs[def.tech] ? (sim.fp ? `Research ${TECH_BY[def.tech] ? TECH_BY[def.tech].name : def.tech} first (tech tree)` : 'Research Railroads first (Academy, era 3)') : def.tlvl && sim.fp && topLevel(fc) < def.tlvl ? `Opens at level ${def.tlvl} of the tech tree` : t === 'lodestar' && sim.fp ? 'Not in Free Play' : def.accord && !fc.accord ? 'Pass the Freedom Decree first' : t === 'lodestar' && !fc.techs.lodestar ? 'Research Lodestar Theory first' : !sim.canAfford(sim.player, sim.bcost(sim.player, t)) ? 'Not enough resources' : '';
          const poor = reason === 'Not enough resources', locked = !!reason && !poor, name = sim.buildingName(sim.player, t);
          const extra = t === 'monument' && monState(sim, sim.player) ? `<br><b>${MONUMENTS[monState(sim, sim.player)].name}:</b> ${MONUMENTS[monState(sim, sim.player)].gift}` : '';
          add(name, def.key.toLowerCase(), `${tipHead(bldIc(t), name)}${costStr(sim.bcost(sim.player, t))}<br>${def.desc}${extra}${reason ? `<br><span class="bad">${reason}</span>` : ''}`, () => { this.setMode('build', t); }, locked,
            { icon: BUILDING_ICON[t], poor, locked, on: this.mode === 'build' && this.buildType === t });
        }
        add(pg === 'mil' ? 'Town page' : 'Military page', 'z', tipHead(ic(pg === 'mil' ? 'house' : 'barracks'), pg === 'mil' ? 'Town buildings' : 'Military buildings') + (pg === 'mil' ? 'Houses, farms, drop sites, chapels, the academy, market and bank.' : 'Barracks, headquarters, depot, hospital, towers, forts, batteries and other works.'),
          () => { this.buildPage = pg === 'mil' ? 'civ' : 'mil'; }, false, { icon: pg === 'mil' ? 'house' : 'barracks', cls: 'page' });
        add('Back', 'x', tipHead(ic('back'), 'Back') + 'Back to orders.', () => { this.buildOpen = false; }, false, { icon: 'back' });
        return;
      }
      // 3.2: appoint an exceptional individual to the selected squad
      const nbs = sim.fp ? (fc.notables || []) : [];
      if (this.appointOpen && sq.length === 1 && nbs.length) {
        const s0 = sq[0], err = sim.appointOk(s0), free = nbs.filter(n => !n.sq).sort((a, b) => fitScore(b.kind, s0) - fitScore(a.kind, s0));
        for (const n of free.slice(0, 8)) {
          const N = NOTABLES[n.kind], fits = N.fits.includes(s0.role);
          add(n.name, '', `${tipHead(ic(N.icon), `${esc(n.name)}, ${N.name}`)}${N.blurb}${fits ? '<br><span class="good">Suits this squad.</span>' : ''}${err ? `<br><span class="bad">${err}</span>` : ''}`,
            () => { const e = sim.cmdAppoint(sim.player, n.id, s0.id); if (e) { this.flash(e); this.audio.ui('error'); } else { this.appointOpen = false; this.audio.ui('confirm'); } }, false, { icon: N.icon, cls: 'gold', locked: !!err });
        }
        if (s0.nb) add('Relieve', 'r', tipHead(ic('back'), 'Relieve') + 'Send this squad\'s notable back to wait for another squad.', () => { const e = sim.cmdRelieve(sim.player, s0.id); if (e) this.flash(e); this.appointOpen = false; }, !!err, { icon: 'leave' });
        add('Back', 'x', tipHead(ic('back'), 'Back') + 'Back to orders.', () => { this.appointOpen = false; }, false, { icon: 'back' });
        return;
      }
      if (sq.length === 1 && nbs.length && !ROLES[sq[0].role].worker && !ROLES[sq[0].role].homestead) {
        const nFree = nbs.filter(n => !n.sq).length;
        if (nFree || sq[0].nb) add(sq[0].nb ? 'Notable' : `Appoint (${nFree})`, 'n', tipHead(ic('star'), 'Exceptional individuals') + `Give this squad one of your notables, or send its notable back. ${nFree} waiting. The squad must be within 40 m of a Plantation House or a cultural building.`, () => { this.appointOpen = true; }, false, { icon: 'star', cls: 'gold' });
      }
      add('Attack-move', 'a', tipHead(ic('amove'), 'Attack-move') + 'Move and engage anything on the way. Click the ground.', () => this.setMode('amove'), false, { icon: 'amove', on: this.mode === 'amove' });
      add('Stop', 's', tipHead(ic('stop'), 'Stop') + 'Stop all orders.', () => sim.cmdStop(ids), false, { icon: 'stop' });
      add('Hold', 'h', tipHead(ic('hold'), 'Hold position') + 'Only fire at enemies in range.', () => sim.cmdHold(ids), false, { icon: 'hold' });
      const homes = sq.filter(s => ROLES[s.role].homestead);
      if (homes.length) add(`Found ${sim.buildingName(sim.player, 'townhall')}`, 'f', tipHead(ic('claim'), `Found a ${sim.buildingName(sim.player, 'townhall')}`, `${SETTLE_TIME}s`) + `Click open land in a region with no seat, at least ${SETTLE_MIN_D} m from any other. The homesteaders walk there and raise a new seat: it claims the region, trains workers and takes drop-offs. The ground gives it a bonus (river or coast).`, () => this.setMode('settle'), false, { icon: 'claim', cls: 'gold', on: this.mode === 'settle' });
      const diggers = sq.filter(s => ROLES[s.role].dig);
      if (diggers.length) add('Dig in', 'd', tipHead(ic('dig'), 'Dig in', `${DIG_TIME}s`) + 'Dig rifle pits where the men stand, facing the enemy: heavy cover from the front, light from behind. Squads on Hold in the open dig in by themselves after a while. Anyone can use a pit, and shells cave them in.', () => sim.cmdDig(diggers.map(s => s.id)), false, { icon: 'dig', on: diggers.some(s => s.order.type === 'dig') });
      const inside = sq.filter(s => s.gar);
      if (inside.length) add('Leave', 'u', tipHead(ic('leave'), 'Leave the building') + 'Bring the men out of the door. Any move order does the same.', () => sim.cmdUngarrison(inside.map(s => s.id)), false, { icon: 'leave' });
      if (!sim.battle || sim.battle.holdId) add('Fall back', 'r', tipHead(ic('fallback'), 'Fall back') + 'Retreat to the nearest town hall or fort at speed.', () => sim.cmdRetreat(ids), false, { icon: 'fallback' });
      const caster = sq.find(s => sim.rd(s).ability);
      if (sim.fp && sq.some(s => refitCost(sim, s))) { // 3.7: older squads take the newest form of their line
        const old = sq.filter(s => refitCost(sim, s)), e0 = old.map(s => refitErr(sim, s)).find(e => e) || null, tot = {};
        for (const s of old) { const c = refitCost(sim, s); for (const k in c) tot[k] = (tot[k] || 0) + c[k]; }
        const ok = old.filter(s => !refitErr(sim, s)).length;
        add(`Refit (${old.length})`, 'v', `${tipHead(ic('advance'), 'Refit to the newest form')}${costStr(tot)}<br>${old.map(s => `${sim.unitName(sim.player, s.role, s.tier || 0)} → ${sim.unitName(sim.player, s.role, tierOf(fc, s.role))}`).filter((v, i, a) => a.indexOf(v) === i).join('<br>')}<br>The squad must stand within ${REFIT_R} m of a building that trains it.${!ok && e0 ? `<br><span class="bad">${e0}</span>` : ''}`,
          () => { const e = sim.refit(sim.player, old.map(s => s.id)); if (e) { this.flash(e); this.audio.ui('error'); } else this.audio.ui('confirm'); }, false, { icon: 'refit', cls: 'gold', locked: !ok, poor: ok && !sim.canAfford(sim.player, tot) });
      }
      if (caster) { const id = sim.rd(caster).ability, A = ABILITIES[id]; add(A.name, 'z', `${tipHead(ic(ABILITY_ICON[id]), A.name)}${A.desc}<br>Cooldown ${A.cd}s.`, () => this.setMode('ability'), caster.acd > 0, { icon: ABILITY_ICON[id], cls: 'magic', on: this.mode === 'ability' }); }
      if (workers.length) add('Idle worker', '.', tipHead(ic('idle'), 'Idle worker') + 'Jump to the next idle worker.', () => this.onKey({ key: '.', target: null, preventDefault() {} }), false, { icon: 'idle' });
      return;
    }
    this.buildOpen = false;
    if (b) {
      const def = BUILDINGS[b.type];
      if (!b.built) { add('Cancel', 'x', tipHead(ic('cancel'), 'Under construction') + 'Workers are still building this.', () => {}, true, { icon: 'cancel' }); return; }
      const trains = def.trains || [];
      for (const role of trains) {
        const R = ROLES[role]; if (R.era > fc.era + 1) continue; if (R.fpOnly && !sim.fp) continue;
        const tr = sim.fp ? tierOf(fc, role) : 0, cost = sim.costOf(sim.player, role), name = sim.unitName(sim.player, role, tr);
        const lock = R.era > fc.era ? `Needs era ${R.era}` : R.accord && !fc.accord ? 'Pass the Freedom Decree first' : '';
        const extra = R.fromWorker ? '<br><i>Only a Freedman worker can answer the call: one must stand near the Lodge, and becomes this unit.</i>' : '';
        const key = 'qwertyu'[trains.indexOf(role)];
        const TDf = tierDef(role, tr), nx = sim.fp && UNIT_TIERS[role] ? UNIT_TIERS[role][tr + 1] : null;
        const formTxt = TDf ? `<br><i>${TDf.desc}</i>` : '', nextTxt = nx ? `<br><span class="dim">Next form: ${nx.name} (${TECH_BY[nx.tech].name}).</span>` : '';
        add(name, key, `${tipHead(roleIc(role), name, `${R.time}s`)}${costStr(cost)}<br>${R.members} men, ${Math.round(sim.stat(sim.player, role, 'hp', tr))} hp each, dmg ${sim.stat(sim.player, role, 'dmg', tr).toFixed(0)}, range ${sim.stat(sim.player, role, 'range', tr).toFixed(0)}.${formTxt}${nextTxt}${extra}${lock ? `<br><span class="bad">${lock}</span>` : ''}`, () => {
          const err = sim.cmdTrain(b.id, role); if (err) { this.flash(err); this.audio.ui('error'); } else this.tutDid('train');
        }, !!lock, { icon: ROLE_ICON[role], locked: !!lock, poor: !lock && !sim.canAfford(sim.player, cost) });
      }
      if (b.type === 'loco') { // 3.8: the through train and the rail gangs
        const tr = trainOf(sim, sim.player), busy = !!tr || !!b.trainBuild, reqs = trainReqs(sim, sim.player), miss = reqs.filter(r => !r[1]).map(r => r[0]);
        add('Through train', 't', `${tipHead(ic('rails'), 'Build the through train', `${TRAIN_TIME}s`)}${costStr(TRAIN_COST)}<br>It leaves from one edge along your heavy rail and wins the game when it reaches the other. Everyone is warned when it leaves; a broken stretch ahead stops it, and it is lost if the line is not mended within ${WRECK_T} s.${miss.length ? `<br><span class="bad">Still needed: ${miss.join('; ')}.</span>` : ''}${busy ? '<br><span class="good">Your train is on its way.</span>' : ''}`,
          () => { const e = sim.buildTrain(sim.player, b.id); if (e) { this.flash(e); this.audio.ui('error'); } else this.audio.ui('bell'); }, busy, { icon: 'rails', cls: 'gold', locked: !!miss.length && !busy, poor: !miss.length && !sim.canAfford(sim.player, TRAIN_COST) });
        const on = b.relay !== false;
        add(on ? 'Re-lay: on' : 'Re-lay: off', 'r', `${tipHead(ic('rails'), 'Re-lay light track as heavy rail')}${costStr(relayCost(sim, sim.player))} a stretch, nearest first, one every ${1.2} s while you can pay.${fc.techs.steelrail ? '' : '<br><span class="bad">Needs Steel Rails.</span>'}`, () => { b.relay = !on; }, false, { icon: 'rails', on });
      }
      if (sim.fp && (def.rp || b.type === 'townhall')) add('Tech tree', 'g', tipHead(ic('science'), 'Tech tree', 'F4') + `Research buildings make research every second (you make ${(fc.rpRate || 0).toFixed(1)} a second); spend it on the tech tree.${def.rp ? ` This building: ${def.rp} a second${b.tb && b.tb.res === 'research' ? `, ${tbText(b.tb)}` : ''}.` : ''}`, () => this.openPanel('tech'), false, { icon: 'science', cls: 'gold' });
      if (def.research && !sim.fp) {
        TECHS.forEach((t, i) => {
          if (fc.techs[t.id] || t.era > fc.era + 1) return;
          const locked = t.era > fc.era;
          add(t.name, 'qwertyuiop'[i] || '', `${tipHead(ic(TECH_ICON[t.id]), t.name, `${t.time}s`)}${costStr(t.cost)}<br>${t.desc}${locked ? `<br><span class="bad">Needs era ${t.era}</span>` : ''}`, () => { const err = sim.cmdResearch(b.id, t.id); if (err) { this.flash(err); this.audio.ui('error'); } }, locked,
            { icon: TECH_ICON[t.id], locked, poor: !locked && !sim.canAfford(sim.player, t.cost) });
        });
      }
      if (b.type === 'townhall' && sim.fp) { /* 3.7: eras come with the tech tree's levels */ }
      else if (b.type === 'townhall' && fc.era >= 2 && fc.era < 4) {
        const E = ERAS[fc.era];
        add(`Advance: ${E.name}`, 'v', `${tipHead(ic('advance'), `${E.name} (${E.year})`, `${E.time}s`)}${costStr(E.cost)}<br>${E.blurb}`, () => { const err = sim.cmdResearch(b.id, 'era'); if (err) { this.flash(err); this.audio.ui('error'); } }, false, { icon: 'advance', cls: 'gold', poor: !sim.canAfford(sim.player, E.cost) });
      } else if (b.type === 'townhall' && fc.era < 2) add('Next era', 'v', tipHead(ic('advance'), 'Next era') + 'The world moves on only after the Black Noon.', () => {}, true, { icon: 'advance', locked: true });
      if (def.market) {
        for (const r of ['food', 'wood', 'glass']) {
          add(`Sell ${RNAME[r]}`, '', `${tipHead(RICON[r], `Sell 100 ${RNAME[r]}`)}Sell 100 ${RNAME[r]} for ${RICON.silver}silver.`, () => { const e = sim.cmdMarket(sim.player, r, null); if (e) this.flash(e); }, false, { icon: r, tint: 'r-' + r, badge: 'sell', poor: fc.res[r] < 100 });
          add(`Buy ${RNAME[r]}`, '', `${tipHead(RICON[r], `Buy 100 ${RNAME[r]}`)}Buy 100 ${RNAME[r]} with ${RICON.silver}silver.`, () => { const e = sim.cmdMarket(sim.player, null, r); if (e) this.flash(e); }, false, { icon: r, tint: 'r-' + r, badge: 'buy' });
        }
      }
      // garrison commands after the building's own work (2.8: town halls and barracks can be held too)
      if (sim.garDef(b)) {
        const n = sim.garMen(b);
        add('Unload', 'u', tipHead(ic('leave'), 'Unload') + 'Send every man out of the door.', () => sim.cmdUnload(b.id), !n, { icon: 'leave' });
        add('Field journal', 'j', tipHead(ic('manual'), 'Field journal') + 'How this building fights: its floors, posts and weak points (Shift+Click it too).', () => { if (this.g.journal) this.g.journal.openBuilding(b); }, !this.g.journal, { icon: 'manual' });
      }
      return;
    }
    // neutral town selected
    for (const id of this.sel) {
      const t = sim.bById.get(id);
      if (t && t.type === 'town' && t.f === 6) {
        const err = sim.canWinTown(sim.player, t);
        add(`Win over · ${sim.townCost(sim.player)}`, 'w', tipHead(ic('diplo'), 'Win over this town', `${RICON.influence}${sim.townCost(sim.player)}`) + 'Bring this frontier town into your fold peacefully. It must sit in or beside your territory.', () => { const e = sim.cmdWinTown(sim.player, t.id); if (e) this.flash(e); else this.audio.ui('bell'); }, !!err && !/influence/i.test(err),
          { icon: 'diplo', locked: !!err && !/influence/i.test(err), poor: !!err && /influence/i.test(err) });
      }
    }
    if (this.groundInfo && !sim.battle) {
      const rid = sim.regionAt(this.groundInfo.x, this.groundInfo.z);
      add(`Claim · ${sim.cultCost(sim.player)}`, 'c', tipHead(ic('claim'), 'Claim region', `${RICON.influence}${sim.cultCost(sim.player)}`) + 'Extend your borders over an unclaimed neighbouring region by influence alone.', () => { const e = sim.cmdCultClaim(sim.player, rid); if (e) { this.flash(e); this.audio.ui('error'); } else this.audio.ui('confirm'); }, false, { icon: 'claim', poor: fc.influence < sim.cultCost(sim.player) });
    }
  }
  tip(html, anchor) {
    const t = $('#tooltip'); if (!html) { t.classList.add('hidden'); return; }
    t.innerHTML = html; t.classList.remove('hidden');
    const r = anchor.getBoundingClientRect(); t.style.left = Math.min(innerWidth - 300, r.left) + 'px'; t.style.top = (r.top - t.offsetHeight - 8) + 'px';
  }

  // ---------- panels ----------
  openPanel(which) {
    const p = $('#panel'); p.classList.remove('hidden'); p.classList.toggle('wide', which === 'tech'); this.panel = which; this.renderPanel();
  }
  closePanel() { $('#panel').classList.add('hidden'); this.panel = null; }
  renderPanel() {
    const sim = this.sim, fc = sim.factions[sim.player], p = $('#panelBody');
    if (this.panel === 'diplo') {
      let h = `<h2>${ic('diplo')} Diplomacy</h2>`;
      if (sim.player === F.compact) {
        h += `<div class="order"><h3>${ic('root')} ${ORDER.name}</h3><p class="lead">${ORDER.leaders.join('<br>')}</p><p>${ORDER.lore}</p>`;
        if (fc.accord) h += `<p class="good"><b>The Freedom Decree is law.</b> ${ORDER.terms}</p>`;
        else if (fc.offerAccord || sim.t >= ORDER.omens) h += `<p><b>Terms:</b> ${ORDER.terms}</p><button class="big" id="decree">${ic('influence', 'r-influence')}Pass the Freedom Decree · ${ORDER.cost.influence}</button>`;
        else h += `<p class="dim">The conjure folk are watching the omens. Their terms will come.</p>`;
        h += '</div>';
      }
      for (const o of sim.factions) {
        if (o.i === sim.player || o.kind !== 'civ' || (sim.roster && sim.roster[o.i] && sim.roster[o.i].absent)) continue; // 3.3: Nation maps have powers in slots 7 and up
        const fd = sim.fdef(o.i); const rel = Math.round(sim.rel[sim.player][o.i]); const war = sim.war[sim.player][o.i];
        const status = !o.alive ? 'Defeated' : o.joined === sim.player ? 'Joined you' : o.joined >= 0 ? `Joined ${esc(sim.fdef(o.joined).short)}` : o.conceded ? 'Conceded' : war ? '<span class="bad">At war</span>' : 'At peace';
        h += `<div class="fac-row"><div class="sw" style="background:${hex(fd.color)}"></div><div class="fi"><b>${esc(fd.name)}</b> — ${esc(fd.leader)}<div class="dim">${esc(fd.trait || '')}</div><div>${status} · relations ${rel}${sim.hasUnion() && o.i === F.union ? ` · resolve ${Math.max(0, Math.round(o.resolve))}` : ''}</div>`;
        if (o.alive && o.joined < 0) {
          h += '<div class="acts">';
          h += `<button data-d="envoy" data-f="${o.i}" title="Send an envoy: 40 influence">${RICON.influence}Envoy · 40</button><button data-d="gift" data-f="${o.i}" title="Send a gift: 150 silver">${RICON.silver}Gift · 150</button>`;
          if (war) h += `<button data-d="peace" data-f="${o.i}">${ic('peace')}Offer peace</button>`; else h += `<button data-d="war" data-f="${o.i}" class="bad">${ic('war')}Declare war</button>`;
          if (sim.hasUnion() && o.i === F.union) h += `<button data-d="pressure" data-f="${o.i}" title="Fund peace societies: 120 influence, −10 Union resolve">${ic('gazette')}Peace societies · ${RICON.influence}120</button>`;
          else h += `<button data-d="join" data-f="${o.i}" title="Needs relations 60 or more">${ic('diplo')}Invite to join · ${RICON.influence}${sim.joinCost(sim.player)}</button>`;
          if (sim.fp && sim.fp.size === 'nation' && pactPowers(sim).includes(o.i)) { const pe = pactOk(sim, sim.player, o.i), done = (fc.pacts || {})[o.i]; h += done ? `<span class="good">${ic('peace')}Non-aggression agreed</span>` : `<button data-d="pact" data-f="${o.i}" title="${pe || 'Sign an agreement of non-aggression'}">${ic('peace')}Non-aggression · ${RICON.influence}${PACT_COST}</button>`; }
          h += '</div>';
        }
        h += '</div></div>';
      }
      p.innerHTML = h;
      const d = $('#decree', p); if (d) d.onclick = () => { const e = sim.cmdDecree(sim.player); if (e) this.flash(e); else this.audio.ui('bell'); this.renderPanel(); };
      for (const b of p.querySelectorAll('[data-d]')) b.onclick = () => {
        const act = () => { const e = sim.diplo(sim.player, +b.dataset.f, b.dataset.d); if (e) this.flash(e); this.audio.ui(e ? 'error' : 'confirm'); if (this.panel) this.renderPanel(); };
        // 4.0: war is asked once
        if (b.dataset.d === 'war') this.g.confirm(`Declare war on ${sim.fdef(+b.dataset.f).name}?`, 'They become your enemy at once: their troops and towers will fight yours, and any agreement with them is broken.', 'Declare war', act);
        else act();
      };
    } else if (this.panel === 'tech') {
      p.innerHTML = this.techHtml();
      for (const b of p.querySelectorAll('[data-sci]')) b.onclick = () => { const e = sim.scientist(sim.player, +b.dataset.sci, b.dataset.how); if (e) { this.flash(e); this.audio.ui('error'); } else this.audio.ui('bell'); this.renderPanel(); };
      for (const b of p.querySelectorAll('[data-t]')) b.onclick = (ev) => { const id = b.dataset.t; const e = ev.shiftKey ? sim.techNow(sim.player, id) : sim.tech(sim.player, id); if (e) { this.flash(e); this.audio.ui('error'); } else this.audio.ui('click'); this.renderPanel(); };
    } else if (this.panel === 'victory') {
      const v = sim.victoryProgress();
      if (v.mission) {
        const M = sim.mission;
        p.innerHTML = `<h2>${ic('victory')} Mission ${M.n}: ${M.name}</h2><p>${M.goal}</p>
        <div class="vic"><h3>${ic('military')} Conquest</h3><p>Defeat every rival plantation, or win it over through Diplomacy so it joins you. ${v.mission.done}/${v.mission.total} done.</p></div>
        <div class="vic"><h3>${ic('ghoul')} The dead</h3><p>The Hollow raid every plantation from their Rifts. Sealing every Rift banishes them, but it is not needed to win. ${v.mission.hollow ? 'The Rifts are open.' : 'The Rifts are sealed.'}</p></div>
        <div class="vic"><h3>${ic('science')} The Lodestar Engine</h3><p>Or build the Lodestar Engine at Magnolia Hall. Era ${v.science.era}/4 · theory ${v.science.lodestarTech ? 'known' : 'unknown'} · engine ${Math.floor(v.science.engine * 100)}%.</p></div>`;
        return;
      }
      if (sim.fp) {
        const G = victoryGoals(sim.fp.size, sim.fp.state), mil = v.fp;
        p.innerHTML = `<h2>${ic('victory')} Roads to victory</h2>
        <div class="vic"><h3>${ic('military')} Military</h3><p>${G.military} ${mil.done}/${mil.total} defeated or joined.</p></div>
        <div class="vic"><h3>${ic('culture', 'r-influence')} Cultural</h3><p>${G.culture}</p>${this.cultureHtml()}</div>
        <div class="vic"><h3>${ic('science')} Scientific</h3><p>${G.science}</p>${this.railHtml()}</div>
        <div class="vic"><h3>${ic('diplo')} Diplomatic</h3><p>${G.diplomacy} ${G.diplomacy2}</p>${this.diploHtml()}</div>
        ${this.renownHtml()}${this.monHtml()}`;
        const cv = $('#conv', p); if (cv) cv.onclick = () => { const e = sim.convention(sim.player); if (e) { this.flash(e); this.audio.ui('error'); } else this.audio.ui('bell'); this.renderPanel(); };
        const vb = $('#vote', p); if (vb) vb.onclick = () => { const c = sim.conv; if (c) sim.vote(!c.pv); this.audio.ui('click'); this.renderPanel(); };
        return;
      }
      p.innerHTML = `<h2>${ic('victory')} Roads to victory</h2>
        <div class="vic"><h3>${ic('military')} Military</h3><p>Defeat or bring into your fold every other power, the Hollow included. ${v.military.done}/${v.military.total} done. ${v.military.note}</p></div>
        <div class="vic"><h3>${ic('culture', 'r-influence')} Cultural</h3><p>Every other nation joins you (or is defeated) and the Union concedes. ${v.culture.done}/${v.culture.total} nations · Union resolve ${v.culture.resolve}${v.culture.unionConceded ? ' (conceded)' : ''}. Pressure the Union through Diplomacy and win battles against it.</p></div>
        <div class="vic"><h3>${ic('science')} Science</h3><p>Reach the Moonglass Age, research Lodestar Theory and complete the Lodestar Engine. Era ${v.science.era}/4 · theory ${v.science.lodestarTech ? 'known' : 'unknown'} · engine ${Math.floor(v.science.engine * 100)}%.</p></div>`;
    } else if (this.panel === 'help') {
      p.innerHTML = `<h2>${ic('help')} How to play</h2><div class="help">
        <p class="kbm-only">${ic('sharp')}<b>Select</b> left-click or drag a box. Double-click selects all of that type on screen. Shift adds. Ctrl+number sets a group, number recalls it (twice to jump).</p>
        <p class="kbm-only">${ic('amove')}<b>Orders</b> right-click ground to move, enemies to attack, resources to gather, your buildings to repair. A = attack-move, S = stop, H = hold, R = fall back, Z = special ability. Ctrl+right-click = attack-move.</p>
        <p class="kbm-only">${ic('build')}<b>Building</b> select workers, press B, then the building key. Shift-click to place several. Right-click with a building selected sets its rally point.</p>
        <p class="kbm-only">${ic('eye')}<b>Camera</b> arrow keys or screen edges to pan, wheel to zoom, Q/E or middle-drag to rotate, Space to jump home, click the minimap.</p>
        <p>${ic('hold')}<b>Cover</b> walls, fences, logs, rocks, buildings and rifle pits protect only from the side they face; woods and craters from all sides, lightly. Men take the best spots facing the enemy when they stop. The field journal has the details of every kind of cover.</p>
        <p>${ic('flank')}<b>Flanks</b> fire from the side or behind ignores one-sided cover and pins men faster. High ground takes a step off the enemy's cover. Point-blank fire and cavalry charges ignore it.</p>
        <p>${ic('suppress')}<b>Suppression</b> slows men, then pins them in place. Pinned men hug the dirt and shift to face the fire. Pull them back with Fall back or flank the shooters.</p>
        <p>${ic('dig')}<b>Dig in</b> (D, or the command card) digs rifle pits in ${DIG_TIME} s. Squads on Hold in the open dig in by themselves. Shells leave craters and knock trees down into logs: new cover.</p>
        <p>${ic('garrison')}<b>Garrison</b>: right-click a house, hall, barracks, chapel, tower, fort, stockade or any building with windows with infantry selected (guns and gun teams man a Lunette Battery). Each man takes a window or loophole; only posts facing the enemy fire, and only men facing the shooter can be hit. Upper floors and belfries see and shoot further; cellars and bombproofs keep off shells. Select the building and click a floor in its plan to hold it first. ${ic('leave')}<b>Leave</b> (U) or any move order brings them out. Shift+Click a building for its floors and weak points.</p>
        <p>${ic('lens')}<b>Interior lens</b>: <span class="kbm-only">Tab, or </span>the house button by the minimap, lifts the roofs off every building you can hold, so you see the floor boards and the men at their posts. Select men inside a building with more than one floor (or the building itself) and their floor stays bright while the floors above, the floors below and the cellar go dark and see-through.<span class="kbm-only"> Page Up and Page Down (or ] and [) step through its floors; a new selection goes back to the men's own floor.</span> This works with the lens off too: the building your selected men are in always opens up.</p>
        <p>${ic('hq')}<b>Military page</b>: in the build menu, ${KEYCAP('z')} turns to the military buildings: Headquarters (steadier, straighter-shooting squads nearby), Quartermaster's Depot (replacements for squads resting by it), Field Hospital (squads nearby mend), Signal Tower (finds hidden troops, guns shoot truer), Stockade, Lunette Battery and Bombproof. The Bank (interest on silver) is on the town page.</p>
        <p>${ic('berm')}<b>Earthen berm</b> (build menu, U): click where it starts, then where it ends. Heavy cover from either side, built anywhere.</p>
        <p>${ic('conceal')}<b>Hidden</b> men who stay still and quiet in cover are seen only up close. Firing gives them away. A squad that has just stopped fires wild until it settles.</p>
        <p>${ic('claim')}<b>Territory</b> each region gives yields. Claim with Town Halls, Outposts and Forts, by influence (click an unclaimed region), or win over Frontier Towns.</p>
        <p class="kbm-only">F1 help · F2 diplomacy · F3 frame-rate readout · F4 tech tree · P/Esc pause · hold + for double speed.</p></div>
        ${sim.fp ? `<h3>${ic('victory')} Free Play</h3><div class="help">
        <p>${ic('victory')}<b>Four roads to victory</b>: arms (defeat or bring in every rival), culture (win every other culture over), the railroad (a through train from edge to edge) and diplomacy (a convention that votes your way). Rivals race for the same roads and you can lose each way. The Victory panel shows them all.</p>
        <p>${ic('science')}<b>Research</b> (F4): pick a technology; Academies, Observatories and Galvanic Laboratories make research. Three technologies of a level open the next level. Levels 2 and 4 bring new eras. Units come in stronger forms as you research; older squads can be <b>refitted</b> (V) near a building that trains them.</p>
        <p>${ic('science')}<b>Great scientists</b> come with research. In the tech tree, Settle one at a free research building or spend them on a Breakthrough.</p>
        <p>${ic('townhall')}<b>Homesteaders</b> (W at a Plantation House): select them, press F and click open land in a region nobody holds to raise a new Plantation House. Each seat makes the next family dearer.</p>
        <p>${ic('claim')}<b>Ground bonuses</b>: the note beside the cursor while placing shows what the ground adds (farms by rivers, observatories on high ground, opera houses by water).</p>
        <p>${ic('influence', 'r-influence')}<b>Influence</b> wins neutral towns and Capitols (click a town), claims empty regions, pays envoys and the Freedom Decree.</p>
        <p>${ic('star')}<b>Notables</b>: cultural buildings fill renown, and renown brings exceptional people. Select one squad near a Plantation House or cultural building and press N to appoint one.</p>
        <p>${ic('culture', 'r-influence')}<b>Culture and sway</b>: from ${Math.round(cultStart(sim) / 60)} minutes on this map, a stronger culture builds sway on a weaker one; at 100% the weaker is won over. You are warned when a rival passes half way on you.</p>
        <p>${ic('rails')}<b>The railroad</b>: after Railroads, workers lay track (D in the build menu, click start then end). Steel Rails, Lodestar Locomotives and the Locomotive Works (Y) let you build the through train. Break a rival's track ahead of its train to stop it.</p>
        <p>${ic('monument')}<b>Your state's monument</b> (T, from level 2): one per state; the first power of the state to finish it keeps it and its gift.</p>
        <p>${ic('diplo')}<b>Conventions</b>: hold the Capitols asked for, keep the peace with every voter and call the convention from the Victory panel; it passes with enough friends (relations 20 or more). Take a Capitol or go to war to break up a rival's convention.</p></div>` : ''}
        <p>${ic('manual')}<b>Field journal</b> <span class="kbm-only">Shift+Click any wall, tree, rock or patch of ground (or press J)</span><span class="pad-only">hold LT and press A on any wall, tree, rock or patch of ground</span> to read how it covers your men. <button id="openJournal">${ic('manual')}Open the journal</button></p>
        ${this.g.tut ? this.g.tut.manualHTML() : ''}
        <h3>${ic('gauge')} Controller</h3><p class="dim">Plug in or switch on a controller and press any button; the button prompts switch to it. Moving the mouse or pressing a key switches them back.</p>${this.g.pad ? this.g.pad.helpHTML() : ''}`;
      if (this.g.tut) this.g.tut.bindManual(p, () => this.renderPanel());
      const oj = p.querySelector('#openJournal'); if (oj && this.g.journal) oj.onclick = () => { this.closePanel(); this.g.journal.show(this.g.journal.cur); };
    }
  }

  // ---------- messages ----------
  addMsg(text, important) {
    const box = $('#msgs'); const m = el('div', 'msg' + (important ? ' imp' : ''), important ? ic('bell') : ''); m.appendChild(document.createTextNode(text)); box.appendChild(m);
    while (box.children.length > 7) box.removeChild(box.firstChild);
    setTimeout(() => m.classList.add('fade'), important ? 14000 : 7000); setTimeout(() => m.remove(), important ? 15000 : 8000);
  }
  handleEvents(evs) {
    for (const e of evs) {
      if (e.k === 'msg') { this.addMsg(e.text, e.important); if (e.important) { this.audio.ui('alert'); if (this.g.pad) this.g.pad.rumble(0.3, 0.55, 160); } }
      else if (e.k === 'decree' || e.k === 'omen' || e.k === 'era' && e.f === this.sim.player) { this.cardDirty = true; if (this.panel) this.renderPanel(); }
      else if (e.k === 'convention' || e.k === 'convBroken' || e.k === 'convFailed' || e.k === 'cfsa' || e.k === 'pact' || e.k === 'dipWarn') {
        if (this.panel === 'victory' || this.panel === 'diplo') this.renderPanel();
        if (e.k === 'convention' && e.f !== this.sim.player) this.g.banner('A RIVAL CONVENTION', `${this.sim.factions[e.f].name} goes for a diplomatic win`);
      }
      else if ((e.k === 'notable' || e.k === 'appoint' || e.k === 'notableLost') && e.f === this.sim.player) { this.cardDirty = true; this.selHtml = null; if (this.panel === 'victory') this.renderPanel(); }
      else if (e.k === 'cultWarn') { if (this.panel === 'victory') this.renderPanel(); if (e.fr >= 0.8) this.g.banner('YOUR CULTURE IS FALLING', `${this.sim.factions[e.f].name} is close to winning you over`); }
      else if (e.k === 'noon') { this.audio.ui('bell'); if (this.g.pad) this.g.pad.rumble(0.9, 0.7, 700); this.g.banner('THE BLACK NOON', 'The sun goes black at midday'); }
      else if (e.k === 'trained' || e.k === 'built' || e.k === 'tech' || e.k === 'refit') { this.cardDirty = true; if (e.k !== 'trained' && e.k !== 'built') this.selHtml = null; if (this.panel === 'tech' && e.f === this.sim.player) this.renderPanel(); }
      else if (e.k === 'monument') { this.selHtml = null; if (this.panel === 'victory') this.renderPanel(); if (e.f === this.sim.player) this.g.banner(MONUMENTS[e.st].name.toUpperCase(), 'Your state\'s monument is raised'); }
      else if (e.k === 'scientist' || e.k === 'sciUsed') { if (e.f === this.sim.player) { this.selHtml = null; if (this.panel === 'tech') this.renderPanel(); } }
      else if (e.k === 'train' || e.k === 'trainBuild') { this.cardDirty = true; this.selHtml = null; if (this.panel === 'victory') this.renderPanel();
        if (e.k === 'train' && e.state === 'run' && e.f !== this.sim.player && !this.trainBanner) { this.trainBanner = true; this.g.banner('A RIVAL TRAIN', `${this.sim.factions[e.f].name} races for a scientific win`); } }
      else if (e.k === 'techLevel' && e.f === this.sim.player) { this.cardDirty = true; this.topKey = null; const L = TECH_LEVELS[e.lvl - 1]; this.g.banner(`LEVEL ${e.lvl}: ${L.name.toUpperCase()}`, L.years); if (this.panel === 'tech') this.renderPanel(); }
      else if (e.k === 'drop' && e.f === this.sim.player && this.pops.length < 24) this.pops.push({ x: e.x, z: e.z, t: 0, txt: '+' + Math.round(e.a), col: POPCOL[e.t] || '#fff', ox: (this.pops.length % 5 - 2) * 6 });
    }
  }

  // one line for a worker's selection panel: what it is doing and what it carries
  workerStatus(e) {
    const sim = this.sim, o = e.order, c = e.carry && e.carry.a > 0.5 ? `${RICON[e.carry.t] || ''}${Math.floor(e.carry.a)}/10` : '';
    if (o.type === 'gather') {
      const n = sim.nodeById.get(o.node) || sim.bById.get(o.node);
      const what = n && n.type === 'farm' ? 'Farming' : n && n.type === 'tree' ? 'Chopping timber' : n && n.type === 'herd' ? 'Hunting' : n && n.type === 'silver' ? 'Mining silver' : n && n.type === 'glass' ? 'Mining moonglass' : 'Gathering';
      const verb = o.st === 'drop' ? 'Carrying to drop-off' : o.st === 'to' ? `${what} (walking)` : what;
      return `<span class="good">${verb}</span>${c ? ' · ' + c : ''}`;
    }
    if (o.type === 'build') { const b = sim.bById.get(o.b); return b ? `<span class="good">${b.built ? 'Repairing' : 'Building'} ${sim.buildingName(b.f, b.type)} ${b.built ? '' : Math.floor(b.prog * 100) + '%'}</span>` : 'Building'; }
    if (o.type === 'idle') return `<span class="warn">Idle</span>${c ? ' · ' + c : ''}`;
    return c ? 'carrying ' + c : '';
  }

  // ---------- overlays ----------
  drawBars() {
    const ctx = this.bctx, sim = this.sim, rnd = this.rnd; ctx.clearRect(0, 0, this.bars.width, this.bars.height);
    const r0 = this.rnd.canvas.getBoundingClientRect();
    const near = (x, z) => Math.abs(x - rnd.cam.x) < rnd.cam.dist * 1.6 && Math.abs(z - rnd.cam.z) < rnd.cam.dist * 1.3;
    const bar = (x, y, w, f, col) => { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), 3); };
    for (const s of sim.squads) {
      if (!near(s.x, s.z)) continue;
      const sel = this.sel.has(s.id);
      const hp = s.m.reduce((a, m) => a + m.hp, 0), mx = ROLES[s.role].members * (s.m[0] ? s.m[0].max : 1);
      const hurt = hp < mx * 0.999;
      const dig = s.order.type === 'dig' && s.f === sim.player;
      if (!sel && !hurt && s.supp < 50 && !dig) continue;
      if (!sim.seen(s)) continue;
      const p = rnd.project(s.x, rnd.heightAt(s.x, s.z) + (ROLES[s.role].hollow && s.role === 'colossus' ? 6 : s.role === 'titan' ? 6 : 2.6), s.z); if (p.z > 1) continue;
      const own = s.f === sim.player;
      bar(p.x - r0.left, p.y - r0.top, 30, hp / mx, own ? '#7ee06a' : sim.isEnemy(sim.player, s.f) ? '#e8584a' : '#e8d24a');
      if (s.supp > 50) { ctx.fillStyle = s.supp > 90 ? '#ff5040' : '#ffb040'; ctx.fillRect(p.x - r0.left - 15, p.y - r0.top + 5, 30 * (s.supp / 100), 2); }
      if (s.vet && sel) { ctx.fillStyle = '#ffd860'; ctx.font = '10px sans-serif'; ctx.fillText('★'.repeat(Math.min(5, s.vet)), p.x - r0.left - 15, p.y - r0.top - 3); }
      if (dig) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(p.x - r0.left - 16, p.y - r0.top + 8, 32, 4); ctx.fillStyle = '#c89a5a'; ctx.fillRect(p.x - r0.left - 15, p.y - r0.top + 9, 30 * Math.min(1, s.order.p), 2); }
    }
    for (const b of sim.buildings) {
      if (!near(b.x, b.z) || (b.hp >= b.max && b.built && !this.sel.has(b.id))) continue;
      if (b.f !== sim.player && !sim.exploredAt(b.x, b.z)) continue;
      const p = rnd.project(b.x, rnd.heightAt(b.x, b.z) + b.r * 1.6 + 2, b.z); if (p.z > 1) continue;
      bar(p.x - r0.left, p.y - r0.top, 50, b.built ? b.hp / b.max : b.prog, b.built ? (b.f === sim.player ? '#7ee06a' : '#e8584a') : '#e0c060');
    }
    // rally point of the selected building: a line and a flag
    const rb = this.myBuilding();
    if (rb && rb.rally && this.sel.size === 1) {
      const a = rnd.project(rb.x, rnd.heightAt(rb.x, rb.z) + 1, rb.z), q = rnd.project(rb.rally.x, rnd.heightAt(rb.rally.x, rb.rally.z), rb.rally.z);
      if (a.z < 1 && q.z < 1) {
        const qx = q.x - r0.left, qy = q.y - r0.top;
        ctx.strokeStyle = 'rgba(255,224,112,0.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(a.x - r0.left, a.y - r0.top); ctx.lineTo(qx, qy); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#2a2016'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx, qy - 18); ctx.stroke();
        ctx.fillStyle = rb.rally.node ? '#ffe070' : '#9cff7a'; ctx.beginPath(); ctx.moveTo(qx, qy - 18); ctx.lineTo(qx + 11, qy - 14); ctx.lineTo(qx, qy - 10); ctx.fill();
      }
    }
    // resource under the cursor: how much is left
    const hn = this.hoverNode;
    if (hn && hn.amt > 0 && hn.max) {
      const p = rnd.project(hn.x, rnd.heightAt(hn.x, hn.z) + (hn.type === 'tree' ? 5.2 : 2.2), hn.z);
      if (p.z < 1) bar(p.x - r0.left, p.y - r0.top, 34, hn.amt / hn.max, POPCOL[hn.type === 'tree' ? 'wood' : hn.type === 'herd' ? 'food' : hn.type] || '#fff');
    }
    // floating "+10" where workers drop off their loads
    if (this.pops.length) {
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      for (let i = this.pops.length - 1; i >= 0; i--) {
        const f = this.pops[i]; f.t += this.lastDt || 0.016; if (f.t > 1.4) { this.pops.splice(i, 1); continue; }
        if (!near(f.x, f.z)) continue;
        const p = rnd.project(f.x, rnd.heightAt(f.x, f.z) + 4 + f.t * 2.2, f.z); if (p.z > 1) continue;
        ctx.globalAlpha = Math.min(1, (1.4 - f.t) * 2); ctx.fillStyle = '#000'; ctx.fillText(f.txt, p.x - r0.left + f.ox + 1, p.y - r0.top + 1);
        ctx.fillStyle = f.col; ctx.fillText(f.txt, p.x - r0.left + f.ox, p.y - r0.top);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'start';
    }
  }
  // 2.7: a building's garrison seen from above (north up, like the minimap): every post, filled where a man stands,
  // with a tick for the way it faces, and the count per floor
  garPlan(b, d) {
    const sim = this.sim, occ = new Map();
    for (const s of sim.squads) if (s.gar === b.id) for (const m of s.m) occ.set(m.post, m.rp > sim.t ? 2 : 1);
    const sc = 11 / (b.r + 0.6), dots = [], cnt = d.secs.map(() => [0, 0]);
    d.posts.forEach((p, i) => {
      const w = { x: b.x + Math.cos(b.rot || 0) * p.x + Math.sin(b.rot || 0) * p.z - b.x, z: -Math.sin(b.rot || 0) * p.x + Math.cos(b.rot || 0) * p.z };
      const dx = Math.cos(b.rot || 0) * p.dx + Math.sin(b.rot || 0) * p.dz, dz = -Math.sin(b.rot || 0) * p.dx + Math.cos(b.rot || 0) * p.dz;
      const x = (w.x * sc).toFixed(1), y = (w.z * sc).toFixed(1), o = occ.get(i) || 0; cnt[p.sec][1]++; if (o) cnt[p.sec][0]++;
      const cls = o === 1 ? 'on' : o === 2 ? 'mv' : '';
      if (p.kind === 'shelter') dots.push(`<rect class="gp ${cls}" x="${(w.x * sc - 1).toFixed(1)}" y="${(w.z * sc - 1).toFixed(1)}" width="2" height="2"/>`);
      else dots.push(`<path class="gt" d="M${x} ${y}l${(dx * 2.6).toFixed(1)} ${(dz * 2.6).toFixed(1)}"/><circle class="gp ${cls}${POST_KIND[p.kind].high ? ' top' : ''}${p.only ? ' gun' : ''}${b.pref === p.sec ? ' pf' : ''}" cx="${x}" cy="${y}" r="${p.only ? 1.6 : 1.25}"/>`);
    });
    const r = (b.r * sc).toFixed(1), door = sim.doorOf(b), dx = ((door.x - b.x) * sc * 0.82).toFixed(1), dy = ((door.z - b.z) * sc * 0.82).toFixed(1);
    const svg = `<svg class="garplan" viewBox="-14 -14 28 28"><rect class="gw" x="-${r}" y="-${r}" width="${r * 2}" height="${r * 2}"/><circle class="gd" cx="${dx}" cy="${dy}" r="1.6"/>${dots.join('')}</svg>`;
    // 2.8: click a floor to have the men hold it first (Defilade-style); click it again to let them choose
    const lines = d.secs.map((n, i) => `<button class="gfl${b.pref === i ? ' on' : ''}" data-floor="${i}" title="${b.pref === i ? 'Let the men choose their posts' : 'Hold this floor first'}">${n} <b>${cnt[i][0]}/${cnt[i][1]}</b></button>`).join('');
    const who = d.posts.some(p => p.only) ? 'guns, gun teams or infantry' : d.posts.every(p => p.kind === 'shelter') ? 'wounded infantry' : 'infantry';
    return `<div class="garbox">${svg}<div class="garinfo">${lines}<span class="dim">Right-click with ${who} to go inside. Click a floor to hold it first.</span></div></div>`;
  }
  // the selection panel's cover line (2.4)
  coverWord(e) {
    const R = ROLES[e.role];
    if (R.worker || R.hollow) return e.supp > 90 ? `<span class="bad">${ic('pinned')}Pinned</span>` : e.supp > 50 ? `<span class="warn">${ic('suppress')}Suppressed</span>` : '';
    const parts = [];
    if (e.supp > 90) parts.push(`<span class="bad">${ic('pinned')}Pinned</span>`); else if (e.supp > 50) parts.push(`<span class="warn">${ic('suppress')}Suppressed</span>`);
    if (e.gar) { // 2.7: where his men stand inside
      const b = this.sim.bById.get(e.gar), d = b && this.sim.garDef(b), n = {};
      if (d) for (const m of e.m) { const p = d.posts[m.post]; if (p) { const k = m.rp > this.sim.t ? 'moving' : p.kind; n[k] = (n[k] || 0) + 1; } }
      const W = { top: 'on the platform', signal: 'on the platform', belfry: 'in the belfry', upper: 'upstairs', window: 'at windows', loop: 'at loopholes', palisade: 'on the walkway', embrasure: 'at the guns', parapet: 'on the fire step', bastion: 'in the bastions', shelter: b && BUILDINGS[b.type].mend ? 'in the cots' : 'under cover', moving: 'changing posts' };
      parts.push(`<span class="good">${ic('garrison')}In the ${b ? this.sim.buildingName(b.f, b.type) : 'building'}: ${Object.keys(W).filter(k => n[k]).map(k => `${n[k]} ${W[k]}`).join(', ')}</span>`);
      return parts.join(' ');
    }
    if (e.order.type === 'garrison') { parts.push(`${ic('garrison')}Going inside`); return parts.join(' '); }
    if (e.order.type === 'dig') parts.push(`<span class="warn">${ic('dig')}Digging in ${Math.floor(e.order.p * 100)}%</span>`);
    if (e.moving) parts.push(e.supp > 50 ? 'Running' : 'Moving (no cover)');
    else if (e.flk > 0.34) parts.push(`<span class="bad">${ic('flank')}Flanked</span>`);
    else if (e.cvf >= 1.5) parts.push(`<span class="good">${ic('hold')}${e.dug ? 'Dug in' : 'Heavy cover'}</span>`);
    else if (e.cvf >= 0.6) parts.push(`<span class="good">${ic('hold')}Light cover</span>`);
    else parts.push(e.coverV >= 0.6 ? `<span class="warn">${ic('hold')}Cover faces away</span>` : 'In the open');
    if (e.conc) parts.push(`<span class="good">${ic('conceal')}Hidden</span>`);
    return parts.join(' ');
  }
  buildMinimapBase() {
    // 3.0: maps come in different shapes, so the minimap keeps the map's own proportions inside its 252 x 168 box
    const sim = this.sim, map = sim.map, sc = Math.min(240 / W, 170 / H), w = Math.round(W * sc), h = Math.round(H * sc); this.mm.width = w; this.mm.height = h;
    const a = W / H; if (Math.abs(a - 1.5) > 0.02) { this.mm.style.width = (a > 1.5 ? 252 : Math.round(168 * a)) + 'px'; this.mm.style.height = (a > 1.5 ? Math.round(252 / a) : 168) + 'px'; } else { this.mm.style.width = ''; this.mm.style.height = ''; }
    const img = this.mctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = x / w * W, wz = y / h * H; const k = sim.cellK(wx, wz);
      const rid = map.regionMap[k]; const g = rid !== 255 && map.regions[rid] ? BIOMES[map.regions[rid].biome].ground : [0.1, 0.2, 0.3];
      const hgt = map.heightAt(wx, wz); const sh = 0.75 + Math.min(0.5, hgt * 0.03);
      let c = map.water[k] === 2 ? [0.1, 0.2, 0.28] : map.water[k] === 1 ? [0.2, 0.3, 0.3] : [g[0] * sh, g[1] * sh, g[2] * sh];
      const o = (y * w + x) * 4; img.data[o] = c[0] * 255; img.data[o + 1] = c[1] * 255; img.data[o + 2] = c[2] * 255; img.data[o + 3] = 255;
    }
    this.mmBase = img; this.mmTmp = this.mctx.createImageData(w, h);
  }
  drawMinimap() {
    const sim = this.sim, ctx = this.mctx, w = this.mm.width, h = this.mm.height, base = this.mmBase.data, out = this.mmTmp.data, map = sim.map;
    const cols = this._mmCols || (this._mmCols = sim.factions.map((fc, i) => { const d = sim.fdef(i), c = d && d.color !== undefined ? d.color : 0x9a8a6a; return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; }));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = sim.cellK(x / w * W, y / h * H); const o = (y * w + x) * 4;
      let r = base[o], g = base[o + 1], b = base[o + 2];
      const rid = map.regionMap[k]; const own = rid !== 255 ? sim.regions[rid].owner : -1;
      if (own >= 0 && own !== 6 && cols[own]) { const c = cols[own]; r = r * 0.6 + c[0] * 0.4; g = g * 0.6 + c[1] * 0.4; b = b * 0.6 + c[2] * 0.4; }
      const ex = sim.explored[k], vis = sim.vis[k];
      const m = !ex ? 0.08 : vis ? 1 : 0.55;
      out[o] = r * m; out[o + 1] = g * m; out[o + 2] = b * m; out[o + 3] = 255;
    }
    ctx.putImageData(this.mmTmp, 0, 0);
    const sx = w / W, sz = h / H;
    for (const b of sim.buildings) {
      if (b.f !== sim.player && !sim.exploredAt(b.x, b.z)) continue;
      const c = b.f >= 0 && b.f !== 6 && cols[b.f] ? `rgb(${cols[b.f].join(',')})` : '#c8b890';
      ctx.fillStyle = c; const s = b.type === 'townhall' || b.type === 'fort' || b.type === 'rift' || b.type === 'town' ? 5 : 3;
      ctx.fillRect(b.x * sx - s / 2, b.z * sz - s / 2, s, s);
      if (b.type === 'town') { ctx.strokeStyle = '#000'; ctx.strokeRect(b.x * sx - s / 2, b.z * sz - s / 2, s, s); }
    }
    for (const s of sim.squads) {
      if (!sim.seen(s)) continue;
      ctx.fillStyle = this.sel.has(s.id) ? '#fff' : cols[s.f] ? `rgb(${cols[s.f].join(',')})` : '#ccc';
      ctx.fillRect(s.x * sx - 1, s.z * sz - 1, 2.5, 2.5);
    }
    // camera footprint
    const rnd = this.rnd; const r = rnd.canvas.getBoundingClientRect();
    const pts = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]].map(([x, y]) => rnd.pick(x, y));
    if (pts.every(Boolean)) { ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x * sx, p.z * sz) : ctx.moveTo(p.x * sx, p.z * sz)); ctx.closePath(); ctx.stroke(); }
  }
}
