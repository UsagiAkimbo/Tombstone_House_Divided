// Controller (gamepad) support.
// A virtual cursor on the left stick drives the game's own mouse handlers, so every mouse action (select, box select,
// orders, build placement, minimap, HUD buttons) works the same way it does with a mouse. On top of that: camera on the
// right stick, console-style shortcuts (army select, idle worker, groups), focus navigation for menus, panels and the
// command card, rumble, and on-screen button prompts that follow whichever device was used last.
// Cost: one navigator.getGamepads() call per frame while a pad is connected (one call a second while none is), a few
// numbers, and DOM writes only when something visibly changes.
import { ROLES, ABILITIES } from './data.js';

const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const NB = 16;
// labels per controller family (standard mapping: buttons are named by position, so a Nintendo pad's bottom button reads B)
const LABEL = {
  xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', VIEW: 'View', START: 'Menu', LS: 'L', RS: 'R', L3: 'L3', R3: 'R3' },
  ps: { A: '\u2715', B: '\u25CB', X: '\u25A1', Y: '\u25B3', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', VIEW: 'Create', START: 'Options', LS: 'L', RS: 'R', L3: 'L3', R3: 'R3' },
  nin: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', VIEW: '\u2212', START: '+', LS: 'L', RS: 'R', L3: 'L3', R3: 'R3' },
};
const DPAD = { UP: '\u25B2', DOWN: '\u25BC', LEFT: '\u25C0', RIGHT: '\u25B6', DPAD: '\u271A', LR: '\u25C0\u25B6', UD: '\u25B2\u25BC' };
export const familyOf = (id = '') => /xbox|045e|xinput/i.test(id) ? 'xbox' : /054c|playstation|dualshock|dualsense|wireless controller/i.test(id) ? 'ps' : /057e|nintendo|pro controller|joy-con/i.test(id) ? 'nin' : 'xbox';

const DEAD = 0.2;
const stick = (x, y) => { // radial dead zone, rescaled, with a soft curve for fine aim
  const m = Math.hypot(x, y); if (m < DEAD) return [0, 0, 0];
  const n = Math.min(1, (m - DEAD) / (1 - DEAD)), c = n * n * 0.55 + n * 0.45;
  return [x / m * c, y / m * c, n];
};
const $ = (s) => document.querySelector(s);
const shown = (e) => !!e && !e.closest('.hidden') && !(e.disabled && e.tagName !== 'BUTTON');

export class Pad {
  constructor(game) {
    this.g = game; this.on = false; this.connected = false; this.family = 'xbox'; this.scanT = 0; this.dead = false;
    this.cur = new Array(NB).fill(false); this.prev = new Array(NB).fill(false); this.held = new Array(NB).fill(0);
    this.cx = innerWidth / 2; this.cy = innerHeight / 2; this.accel = 0; this.moved = false;
    this.focusEl = null; this.layerKey = ''; this.cardFocus = -1; this.navT = 0; this.navDir = '';
    this.hintT = 0; this.hintKey = ''; this.lbT = -9; this.viewFired = false; this.comboUsed = false; this.downEl = null; this.hoverEl = null;
    this.cursorEl = document.createElement('div'); this.cursorEl.id = 'padcursor'; this.cursorEl.className = 'hidden';
    this.cursorEl.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M3 2 L3 21 L8 16 L12 24 L15.5 22.4 L11.6 14.6 L18.5 14.6 Z" fill="#f4e4b8" stroke="#1a120a" stroke-width="1.6" stroke-linejoin="round"/><circle cx="3" cy="2" r="2" fill="#ffd860"/></svg>';
    this.hintsEl = document.createElement('div'); this.hintsEl.id = 'padhints'; this.hintsEl.className = 'hidden';
    document.body.appendChild(this.cursorEl); document.body.appendChild(this.hintsEl);
    // any real mouse or key input hands the prompts back to mouse and keyboard (and lets sound start, see Audio.start)
    this.onReal = (e) => {
      if (!e.isTrusted) return;
      if (e.type === 'mousemove' && Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) < 4) return;
      if (e.type !== 'mousemove') this.g.audio.start();
      if (this.on) this.setMode(false);
    };
    for (const t of ['mousemove', 'mousedown', 'keydown', 'wheel']) window.addEventListener(t, this.onReal, { capture: true, passive: true });
    window.addEventListener('gamepadconnected', (e) => { this.scanT = 0; this.family = familyOf(e.gamepad && e.gamepad.id); });
    window.addEventListener('gamepaddisconnected', () => { this.scanT = 0; });
  }

  // ---------- device ----------
  read() {
    if (this.dead || !navigator.getGamepads) return null;
    let list; try { list = navigator.getGamepads(); } catch (e) { this.dead = true; return null; } // blocked by the page's permissions policy
    if (!list) return null;
    for (const p of list) if (p && p.connected !== false && p.buttons && p.buttons.length >= 12) return p;
    return null;
  }
  update(dt) {
    if (!this.connected) { this.scanT -= dt; if (this.scanT > 0) return; this.scanT = 1; }
    const p = this.read();
    if (!p) { if (this.connected) { this.connected = false; this.cur.fill(false); if (this.on) this.setMode(false); } return; }
    if (!this.connected || p.id !== this.padId) { this.connected = true; this.padId = p.id; this.family = familyOf(p.id); this.stampGlyphs(); }
    this.pad = p;
    const bt = p.buttons;
    for (let i = 0; i < NB; i++) { const b = bt[i]; this.cur[i] = !!b && (b.pressed || b.value > (i === B.LT || i === B.RT ? 0.35 : 0.5)); this.held[i] = this.cur[i] ? this.held[i] + dt : 0; }
    const ax = p.axes || [];
    this.ls = stick(ax[0] || 0, ax[1] || 0); this.rs = stick(ax[2] || 0, ax[3] || 0);
    const any = this.cur.some((v, i) => v && !this.prev[i]) || this.ls[2] > 0.25 || this.rs[2] > 0.25;
    if (!this.on && any) this.setMode(true);
    if (this.on) {
      const layer = this.layer();
      if (layer) this.menuInput(layer, dt);
      else if (this.g.sim && this.g.ui) this.gameInput(dt);
      this.hintT -= dt; if (this.hintT <= 0) { this.hintT = 0.15; this.renderHints(layer); }
    }
    for (let i = 0; i < NB; i++) this.prev[i] = this.cur[i];
  }
  hit(b) { return this.cur[b] && !this.prev[b]; }
  rel(b) { return !this.cur[b] && this.prev[b]; }

  setMode(on) {
    this.on = on; document.body.classList.toggle('pad', on);
    if (on) { this.stampGlyphs(); $('#tooltip') && $('#tooltip').classList.add('hidden'); this.layerKey = ''; }
    else {
      this.setFocus(null); this.cardFocus = -1; this.setHover(null);
      if (this.cur[B.A] || this.cur[B.X]) { this.cur[B.A] = this.cur[B.X] = false; }
      this.cursorEl.classList.add('hidden'); this.hintsEl.classList.add('hidden'); this.hintKey = '';
    }
  }
  // a new mission: drop anything tied to the old HUD
  reset() { this.setFocus(null); this.cardFocus = -1; this.setHover(null); this.downEl = null; this.layerKey = ''; this.hintKey = ''; }

  rumble(strong, weak, ms) {
    if (!this.on || this.g.settings.rumble === false) return;
    const a = this.pad && this.pad.vibrationActuator; if (!a || !a.playEffect) return;
    try { const r = a.playEffect(a.type || 'dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }

  // ---------- glyphs ----------
  glyph(name) {
    const L = LABEL[this.family];
    if (DPAD[name]) return `<span class="gp gp-dp">${name === 'DPAD' ? DPAD.DPAD : `${DPAD.DPAD}<i>${DPAD[name]}</i>`}</span>`;
    if (name === 'LS' || name === 'RS') return `<span class="gp gp-st">${L[name]}</span>`;
    const face = name === 'A' || name === 'B' || name === 'X' || name === 'Y';
    return `<span class="gp ${face ? `gp-face gp-${this.family}-${name}` : 'gp-sh'}">${L[name]}</span>`;
  }
  // static buttons carry data-gp="START" etc.; give them the right glyph for the connected pad
  stampGlyphs() {
    for (const e of document.querySelectorAll('[data-gp]')) {
      let g = e.querySelector(':scope > .gpk'); if (!g) { g = document.createElement('span'); g.className = 'gpk pad-only'; e.appendChild(g); }
      const h = e.dataset.gp.split('+').map(n => this.glyph(n)).join(''); if (g._h !== h) { g._h = h; g.innerHTML = h; }
    }
  }
  combo(names, text) { return `<span class="ph">${names.split('+').map(n => this.glyph(n)).join('<b>+</b>')}${text}</span>`; }

  // ---------- menus, overlays and panels ----------
  layer() {
    // 3.0: the panels are fixed parts of the page, so look each up once (this runs every frame)
    const C = this._els || (this._els = new Map());
    const vis = (s) => { let e = C.get(s); if (!e || !e.isConnected) { e = $(s); if (e) C.set(s, e); } return e && !e.classList.contains('hidden') ? e : null; };
    if (vis('#crash')) return { key: 'crash', root: $('#crash .box'), back: null, first: '#crMenu' }; // 4.0
    if (vis('#confirm')) return { key: 'confirmbox', root: $('#confirm .box'), back: vis('#cfNo') ? '#cfNo' : null, first: vis('#cfNo') ? '#cfNo' : '#cfYes' };
    if (vis('#journal')) return { key: 'journal', root: $('#journal'), back: '#jClose', first: '.jent.on', journal: true };
    if (vis('#pause')) { const conf = vis('#pConfirm'); return conf ? { key: 'confirm', root: conf, back: '#pConfirmNo', first: '#pConfirmNo' } : { key: 'pause', root: $('#pause .box'), back: '#pResume', first: '#pResume', start: '#pResume' }; }
    if (vis('#endscreen')) return { key: 'end', root: $('#endscreen .box'), back: '#esWatch', first: vis('#esNext') ? '#esNext' : '#esMenu' };
    if (vis('#panel')) return { key: 'panel' + (this.g.ui && this.g.ui.panel), root: $('#panel'), back: '#panelClose', first: '#panelBody button', panel: true };
    if (vis('#menu') && vis('#mOpts')) return { key: 'menuopts', root: $('#mOpts'), back: '#mOptsBack', first: '#mDiff' };
    if (vis('#menu') && vis('#mFree')) return { key: 'menufree', root: $('#mFree'), back: '#fpBack', first: '#fpGo' };
    for (const [id, back, first] of [['menu', null, '#mContinue'], ['story', null, '#stNext'], ['brief', '#bfMenu', '#bfGo'], ['after', null, '#afNext']]) {
      const e = vis('#' + id); if (e) return { key: id, root: e, back, first: id === 'menu' && !vis('#mContinue') ? '#mCampaign' : first };
    }
    return null;
  }
  items(root) { return [...root.querySelectorAll('button,select,input')].filter(e => !e.closest('.hidden') && !(e.disabled && e.tagName !== 'BUTTON') && e.id !== 'panelClose'); }
  setFocus(el) {
    if (this.focusEl === el) return;
    const old = this.focusEl;
    if (old) { old.classList.remove('padfocus'); if (old.classList.contains('cmd') && old.onmouseleave) old.onmouseleave(); }
    this.focusEl = el;
    if (el) {
      el.classList.add('padfocus');
      try { el.focus({ preventScroll: true }); } catch (e) {}
      if (el.closest('#panel') && el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
      if (el.classList.contains('cmd') && el.onmouseenter) el.onmouseenter();
    } else if (old && document.activeElement === old) { try { old.blur(); } catch (e) {} }
  }
  // spatial move between focusable items (falls back to document order when there is no layout)
  step(list, dir) {
    const cur = this.focusEl, i = list.indexOf(cur);
    if (i < 0) return list[0] || null;
    const r0 = cur.getBoundingClientRect();
    if (!r0.width && !r0.height) return list[(i + (dir === 'UP' || dir === 'LEFT' ? -1 : 1) + list.length) % list.length];
    const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bs = Infinity;
    for (const e of list) {
      if (e === cur) continue;
      const r = e.getBoundingClientRect(); if (!r.width && !r.height) continue;
      const dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
      const along = dir === 'LEFT' ? -dx : dir === 'RIGHT' ? dx : dir === 'UP' ? -dy : dy;
      const across = dir === 'LEFT' || dir === 'RIGHT' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 2) continue;
      const s = along + across * 2.2; if (s < bs) { bs = s; best = e; }
    }
    return best || cur;
  }
  // d-pad or left stick as a repeating direction
  navDirection(dt) {
    const L = this.ls; let d = '';
    if (this.cur[B.UP]) d = 'UP'; else if (this.cur[B.DOWN]) d = 'DOWN'; else if (this.cur[B.LEFT]) d = 'LEFT'; else if (this.cur[B.RIGHT]) d = 'RIGHT';
    else if (L[2] > 0.5) d = Math.abs(L[0]) > Math.abs(L[1]) ? (L[0] < 0 ? 'LEFT' : 'RIGHT') : (L[1] < 0 ? 'UP' : 'DOWN');
    if (!d) { this.navDir = ''; return ''; }
    if (d !== this.navDir) { this.navDir = d; this.navT = 0.38; return d; }
    this.navT -= dt; if (this.navT <= 0) { this.navT = 0.11; return d; }
    return '';
  }
  menuInput(L, dt) {
    this.cursorEl.classList.add('hidden'); this.setHover(null);
    const list = this.items(L.root);
    if (L.key !== this.layerKey || !this.focusEl || !this.focusEl.isConnected || !list.includes(this.focusEl)) {
      const keep = L.key === this.layerKey && this.lastIndex !== undefined ? list[Math.min(this.lastIndex, list.length - 1)] : null;
      this.layerKey = L.key; this.cardFocus = -1;
      this.setFocus(keep || (L.first && L.root.querySelector(L.first)) || list[0] || null);
    }
    if (L.journal && (this.hit(B.LB) || this.hit(B.RB)) && this.g.journal) { this.g.journal.stepTab(this.hit(B.LB) ? -1 : 1); this.layerKey = ''; this.g.audio.ui('click'); return; }
    const f = this.focusEl; this.lastIndex = list.indexOf(f);
    const d = this.navDirection(dt);
    const adjust = f && (f.tagName === 'SELECT' || (f.tagName === 'INPUT' && (f.type === 'range' || f.type === 'number')));
    if (d && adjust && (d === 'LEFT' || d === 'RIGHT')) {
      const s = d === 'LEFT' ? -1 : 1;
      if (f.tagName === 'SELECT') { const n = Math.max(0, Math.min(f.options.length - 1, f.selectedIndex + s)); if (n !== f.selectedIndex) { f.selectedIndex = n; f.dispatchEvent(new Event('change', { bubbles: true })); this.g.audio.ui('click'); } }
      else if (f.type === 'range') { const st = +f.step || 0.05; f.value = Math.max(+f.min || 0, Math.min(+f.max || 1, +f.value + s * st)); f.dispatchEvent(new Event('input', { bubbles: true })); }
      else { f.value = Math.max(0, (+f.value || 0) + s); f.dispatchEvent(new Event('change', { bubbles: true })); }
    } else if (d && !list.length && L.panel) { L.root.scrollTop += d === 'UP' ? -80 : d === 'DOWN' ? 80 : 0; }
    else if (d) { const n = this.step(list, d); if (n && n !== f) { this.setFocus(n); this.g.audio.ui('hover'); } }
    if (this.hit(B.A) && f) { if (!(f.tagName === 'SELECT' || (f.tagName === 'INPUT' && f.type !== 'checkbox'))) { f.click(); this.rumble(0, 0.12, 30); } }
    else if (this.hit(B.B) && L.back) { const b = $(L.back); if (shown(b)) b.click(); }
    else if (this.hit(B.START) && L.start) { const b = $(L.start); if (shown(b)) b.click(); }
    else if (L.panel) this.viewButton(dt);
  }
  // View / Create / − : tap cycles Diplomacy, Victory and Help (Help only in battles); hold for the frame-rate readout
  viewButton() {
    const ui = this.g.ui; if (!ui) return;
    if (this.cur[B.VIEW] && this.held[B.VIEW] > 0.7 && !this.viewFired) { this.viewFired = true; const f = $('#fps'); if (f) f.classList.toggle('hidden'); }
    if (this.rel(B.VIEW)) {
      if (!this.viewFired) {
        const order = this.g.sim && this.g.sim.battle ? ['help'] : ['diplo', 'victory', 'help'];
        const i = ui.panel ? order.indexOf(ui.panel) : -1;
        if (i + 1 < order.length) ui.openPanel(order[i + 1]); else ui.closePanel();
        this.g.audio.ui('click');
      }
      this.viewFired = false;
    }
  }

  // ---------- in game ----------
  targetAt() {
    let el = document.elementFromPoint ? document.elementFromPoint(this.cx, this.cy) : null;
    if (!el || el === this.cursorEl || this.cursorEl.contains(el)) el = this.g.renderer && this.g.renderer.canvas;
    return el;
  }
  mouse(type, button, el) {
    const t = el || this.targetAt(); if (!t) return t;
    const lt = this.cur[B.LT];
    t.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: this.cx, clientY: this.cy, button, buttons: (this.cur[B.A] ? 1 : 0) | (this.cur[B.X] ? 2 : 0), shiftKey: lt, ctrlKey: lt }));
    return t;
  }
  setHover(el) {
    if (el === this.hoverEl) return;
    if (this.hoverEl) { this.hoverEl.classList.remove('padhover'); this.hoverEl.dispatchEvent(new MouseEvent('mouseleave')); }
    this.hoverEl = el;
    if (el) { el.classList.add('padhover'); el.dispatchEvent(new MouseEvent('mouseenter')); }
  }
  warp(x, y) { // move the cursor (also used by the tests)
    this.cx = Math.max(8, Math.min(innerWidth - 8, x)); this.cy = Math.max(8, Math.min(innerHeight - 8, y));
    const t = this.mouse('mousemove', 0);
    const btn = t && t.closest ? t.closest('button') : null; this.setHover(btn && !btn.closest('#view') ? btn : null);
    this.cursorEl.style.transform = `translate(${this.cx}px,${this.cy}px)`;
  }
  gameInput(dt) {
    const g = this.g, ui = g.ui, rnd = g.renderer, c = rnd.cam, sim = g.sim;
    if (this.layerKey) { this.layerKey = ''; this.setFocus(null); }
    // ---- command card focus (Y) ----
    if (this.cardFocus >= 0) {
      const btns = [...document.querySelectorAll('#card .cmd')];
      if (!btns.length || ui.mode) { this.endCard(); }
      else {
        this.cursorEl.classList.add('hidden');
        if (!btns.includes(this.focusEl)) this.setFocus(btns[Math.min(this.cardFocus, btns.length - 1)]);
        const d = this.navDirection(dt);
        if (d) { const n = this.step(btns, d); if (n && n !== this.focusEl) { this.setFocus(n); g.audio.ui('hover'); } }
        this.cardFocus = Math.max(0, btns.indexOf(this.focusEl));
        if (this.hit(B.A) && this.focusEl && !this.focusEl.disabled) { this.focusEl.click(); this.rumble(0, 0.12, 30); }
        else if (this.hit(B.B)) { if (ui.buildOpen) { ui.buildOpen = false; ui.cardDirty = true; this.cardFocus = 0; g.audio.ui('click'); } else this.endCard(); }
        else if (this.hit(B.Y)) this.endCard();
        else if (this.hit(B.START)) { this.endCard(); g.togglePause(); }
        this.camera(dt, false);
        return;
      }
    }
    this.cursorEl.classList.remove('hidden');
    // ---- cursor (left stick); hold RT to pan the camera with it instead ----
    const [lx, ly, lm] = this.ls;
    const panMode = this.cur[B.RT];
    if (lm > 0 && !panMode) {
      this.accel = lm > 0.92 ? Math.min(1, this.accel + dt / 0.45) : Math.max(0, this.accel - dt * 3);
      const sticky = lm < 0.9 && (rnd.hoverId || ui.hoverNode) ? 0.55 : 1;
      const v = 950 * Math.max(0.75, Math.min(1.5, innerHeight / 1000)) * (1 + this.accel * 0.6) * sticky * dt;
      const nx = this.cx + lx * v, ny = this.cy + ly * v;
      // the cursor pinned at a screen edge pans the camera, like edge scrolling with a mouse
      const ex = nx < 8 ? -1 : nx > innerWidth - 8 ? 1 : 0, ez = ny < 8 ? -1 : ny > innerHeight - 8 ? 1 : 0;
      if (ex || ez) this.pan((ex ? lx : 0) * 1.3, (ez ? ly : 0) * 1.3, dt);
      this.warp(nx, ny);
    } else { this.accel = 0; if (lm > 0) this.pan(lx * 1.6, ly * 1.6, dt); }
    if (!lm && (this.cx !== ui.mouse.x || this.cy !== ui.mouse.y)) this.warp(this.cx, this.cy); // a new HUD (or a mouse nudge) starts out of step
    this.camera(dt, true);
    // ---- A: select / press (hold and move for a selection box; double-tap for all of that type on screen) ----
    if (this.hit(B.A)) { g.audio.start(); this.downEl = this.mouse('mousedown', 0); }
    if (this.rel(B.A)) {
      const t = this.mouse('mouseup', 0);
      const btn = t && t.closest ? t.closest('button') : null;
      if (btn && this.downEl && this.downEl.closest && this.downEl.closest('button') === btn && !btn.disabled) btn.click();
      this.downEl = null;
    }
    // ---- X: the right-click order (LT + X: attack-move) ----
    if (this.hit(B.X)) { this.mouse('mousedown', 2); if (ui.sel.size) this.rumble(0, 0.15, 35); }
    if (this.rel(B.X)) this.mouse('mouseup', 2);
    // ---- RB + B: close the tutorial tip (2.4) ----
    if (this.hit(B.B) && this.cur[B.RB] && g.tut && g.tut.cur) { g.tut.close(true); g.audio.ui('click'); this.comboUsed = true; }
    // ---- B: back out one step ----
    else if (this.hit(B.B)) {
      if (ui.mode) ui.setMode(null);
      else if (ui.buildOpen) { ui.buildOpen = false; ui.cardDirty = true; }
      else if (ui.sel.size || ui.groundInfo) { ui.sel.clear(); ui.groundInfo = null; ui.cardDirty = true; }
      g.audio.ui('click');
    }
    // ---- Y: command card ----
    if (this.hit(B.Y) && document.querySelector('#card .cmd')) { this.cardFocus = 0; this.setHover(null); this.setFocus(document.querySelector('#card .cmd')); g.audio.ui('click'); }
    // ---- LB: soldiers on screen; twice quickly: every soldier ----
    if (this.hit(B.LB)) { const now = performance.now(); const all = now - this.lbT < 380; this.lbT = all ? -9 : now; const n = ui.selectArmy(all); if (!n) ui.flash(all ? 'You have no soldiers.' : 'No soldiers on screen. Press twice for all of them.'); }
    // ---- d-pad: home, idle worker, cycle soldiers; with RB: control groups 1-4 (LT + RB sets) ----
    const dirs = [['UP', B.UP], ['RIGHT', B.RIGHT], ['DOWN', B.DOWN], ['LEFT', B.LEFT]];
    for (let i = 0; i < 4; i++) {
      const [name, b] = dirs[i]; if (!this.hit(b)) continue;
      const fake = (key, ctrl) => ui.onKey({ key, ctrlKey: !!ctrl, metaKey: false, target: null, preventDefault() {} }, true);
      if (this.cur[B.RB]) fake(String(i + 1), this.cur[B.LT]);
      else if (name === 'UP') fake(' ');
      else if (name === 'DOWN') fake('.');
      else ui.cycleSquad(name === 'RIGHT' ? 1 : -1);
    }
    if (this.hit(B.RS)) ui.onKey({ key: ' ', target: null, preventDefault() {} }, true);
    if (this.hit(B.LS)) ui.centerSelection();
    if (this.hit(B.START)) g.togglePause();
    this.viewButton();
  }
  endCard() { this.cardFocus = -1; this.setFocus(null); $('#tooltip') && $('#tooltip').classList.add('hidden'); }
  cardRendered() { if (this.cardFocus >= 0) { const btns = document.querySelectorAll('#card .cmd'); this.focusEl = null; if (btns.length) this.setFocus(btns[Math.min(this.cardFocus, btns.length - 1)]); else this.endCard(); } }
  pan(x, z, dt) { const c = this.g.renderer.cam, sp = c.dist * 0.9 * dt, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); c.tx += (x * cy + z * sy) * sp; c.tz += (-x * sy + z * cy) * sp; }
  camera(dt) { const [rx, ry] = this.rs; if (!rx && !ry) return; const c = this.g.renderer.cam; c.tyaw -= rx * 2.4 * dt; c.tdist = Math.max(22, Math.min(170, c.tdist * (1 + ry * 1.8 * dt))); }

  // ---------- prompts ----------
  renderHints(L) {
    const g = this.g, ui = g.ui, h = [];
    const add = (names, text) => h.push(this.combo(names, text));
    if (L) {
      add('DPAD', 'Move'); add('A', 'Select');
      const f = this.focusEl; if (f && (f.tagName === 'SELECT' || f.type === 'range' || f.type === 'number')) add('LR', 'Change');
      if (L.back) add('B', L.key === 'pause' ? 'Resume' : L.key === 'brief' ? 'Main menu' : L.key === 'end' ? 'Keep watching' : 'Back');
      if (L.panel) add('VIEW', 'Next panel');
      if (L.journal) { add('LB', 'Previous bookmark'); add('RB', 'Next bookmark'); }
    } else if (ui && g.sim) {
      if (this.cardFocus >= 0) { add('DPAD', 'Choose'); add('A', 'Press'); add('B', ui.buildOpen ? 'Back' : 'Close'); add('Y', 'Close'); }
      else if (ui.mode === 'build') { add('A', 'Place'); add('LT+A', 'Place several'); add('B', 'Cancel'); add('RS', 'Turn/zoom'); }
      else if (ui.mode === 'amove') { add('A', 'Attack-move here'); add('B', 'Cancel'); }
      else if (ui.mode === 'settle') { add('A', 'Settle here'); add('B', 'Cancel'); }
      else if (ui.mode === 'ability') { const s = ui.mySquads().find(s => ROLES[s.role].ability); add('A', s ? `${ABILITIES[ROLES[s.role].ability].name} here` : 'Target'); add('B', 'Cancel'); }
      else {
        const sq = ui.mySquads(), b = ui.myBuilding();
        add('A', 'Select');
        if (sq.length) { const k = ui.curKind; add('X', k === 'gather' ? 'Gather' : k === 'build' ? (ui.workersSel() ? 'Build/repair' : 'Move') : k === 'attack' ? 'Attack' : k === 'garrison' ? 'Garrison' : 'Move'); add('LT+X', 'Attack-move'); }
        else if (b) add('X', 'Rally point');
        if (document.querySelector('#card .cmd')) add('Y', 'Commands');
        add('LB', 'Soldiers');
        if (ui.sel.size) add('B', 'Deselect');
        if (g.tut && g.tut.cur) add('RB+B', 'Close tip');
        if (this.cur[B.LT] && !ui.mode) add('LT+A', 'Field journal (on terrain)');
        add('START', 'Menu');
      }
    }
    let html = h.join('');
    if (g.audio.suspended && (g.sim || L)) html += `<span class="ph dim">Sound starts after one click or key press (browser rule)</span>`;
    const key = this.family + html;
    if (key !== this.hintKey) { this.hintKey = key; this.hintsEl.innerHTML = html; }
    this.hintsEl.classList.toggle('hidden', !html);
    this.hintsEl.classList.toggle('ingame', !L && !!g.sim);
  }
  // the controller section of the Help panel, in the connected pad's labels
  helpHTML() {
    const k = (n) => n.split('+').map(x => this.glyph(x)).join('<b>+</b>');
    const row = (n, t) => `<tr><td>${k(n)}</td><td>${t}</td></tr>`;
    return `<table class="padhelp">${[
      ['LS', 'Move the cursor. Push it against the screen edge to pan.'], ['RT+LS', 'Pan the camera fast.'], ['RS', 'Turn (left/right) and zoom (up/down).'],
      ['A', 'Select or press. Hold and move for a selection box. Double-tap: all of that type on screen. LT+A adds to the selection, or places several buildings.'],
      ['X', 'Order: move, attack, gather, build or repair (what the right mouse button does). With a building selected: rally point.'], ['LT+X', 'Attack-move.'],
      ['Y', 'Command card: build menu, training, research, unit orders. D-pad to choose, A to press.'], ['B', 'Cancel, back, or deselect.'],
      ['LB', 'Select the soldiers on screen. Twice quickly: every soldier.'], ['UP', 'Jump home (R3 too).'], ['DOWN', 'Next idle worker.'], ['LR', 'Previous / next soldier squad.'],
      ['RB+DPAD', 'Recall group 1-4 (twice to jump to it). LT+RB+D-pad sets the group.'], ['L3', 'Centre on the selection.'],
      ['VIEW', 'Diplomacy, Victory and Help in turn. Hold: frame-rate readout.'], ['START', 'Pause menu.'], ['RB+B', 'Close the tutorial tip. Replay tips from the Field manual in Help.'], ['LT+A', 'On a wall, tree, rock or patch of ground: open the field journal there. LB / RB turn its bookmarks.'],
    ].map(([n, t]) => row(n, t)).join('')}</table>`;
  }
}
