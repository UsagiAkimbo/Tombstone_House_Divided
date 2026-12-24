// Tombstone: House Divided — game shell: menus, campaign flow, loop, save/load.
import { Sim } from './sim.js';
import { esc } from './util.js';
import { runAIs } from './ai.js';
import { BATTLES, rosterOf } from './campaign.js';
import { MISSIONS } from './missions.js';
// campaign stages: 0..2 the prologue battles (where New Campaign starts), then Mission 1 (Homecoming, Mississippi), then Mission 2 (the Ash Frontier)
const STAGE_M1 = BATTLES.length, STAGE_FRONTIER = BATTLES.length + 1;
import { Renderer, QUALITY } from './render.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { Pad } from './gamepad.js';
import { Tutorial } from './tutorial.js';
import { Journal } from './journal.js';
import { installIcons, ic, ROLE_ICON } from './icons.js';
import { GAME_TITLE, GAME_SUB, GAME_VERSION, STORY, FACTIONS, F, ROLES, ORDER, DIFFICULTY } from './data.js';
import { STATES, CSA, SIZES } from './geo.js';
import { rosterSummary, TRAITS } from './freeplay.js';

const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem('blacknoon.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('blacknoon.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

// 4.0: two save slots, so a new game of one kind never wipes the other. Free Play keeps the old key ('save'); the
// campaign's missions (Mission 1, the Ash Frontier) use 'saveCamp'. Each slot has a little meta record (when, which build).
const SLOT_FP = 'save', SLOT_CAMP = 'saveCamp';
const slotOf = (opts) => opts && (opts.mission || opts.campaign) ? SLOT_CAMP : SLOT_FP; // campaign missions in their own slot, everything else in the old one
function writeSave(sim) { const k = slotOf(sim.opts); const ok = store.set(k, sim.serialize()); if (ok) store.set(k + 'Meta', { at: Date.now(), ver: GAME_VERSION }); return ok; }
function clearSave(k) { store.set(k, null); store.set(k + 'Meta', null); }
// 3.9 and older kept every game in 'save': a campaign mission found there moves to its own slot
function migrateSaves() {
  const old = store.get(SLOT_FP, null); if (!old || store.get(SLOT_CAMP, null)) return;
  try { const o = JSON.parse(old).opts; if (o && (o.mission || o.campaign)) { store.set(SLOT_CAMP, old); store.set(SLOT_FP, null); } } catch (e) {}
}
const isTouchOnly = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch (e) { return false; } };

class Game {
  constructor() {
    this.canvas = $('#view');
    this.audio = new Audio();
    this.settings = Object.assign({ quality: autoQuality(), vol: 0.8, music: 0.5, dynRes: true, shake: true, rumble: true, difficulty: 'normal', uiScale: 1, fps: false }, store.get('settings', {}));
    this.applyUiScale();
    migrateSaves();
    this.installErrorScreen();
    this.audio.setVolume(this.settings.vol, this.settings.music);
    this.sim = null; this.renderer = null; this.ui = null; this.mode = null; this.paused = false;
    this.camp = store.get('campaign', null); // {stage, roster, seed, difficulty, losses}
    installIcons();
    this.pad = new Pad(this);
    this.tut = new Tutorial(this, store); // progressive tips (2.4)
    this.journal = new Journal(this, store); // field journal (2.6)
    document.addEventListener('keydown', (e) => {
      if (this.confirmOpen) { if (e.key === 'Escape' && !$('#cfNo').classList.contains('hidden')) $('#cfNo').click(); else if (e.key === 'Enter') { e.preventDefault(); $('#cfYes').click(); } return; }
      if (e.key === 'Escape' && !$('#menu').classList.contains('hidden')) { if (!$('#mOpts').classList.contains('hidden')) this.menuOptions(false); if (!$('#mFree').classList.contains('hidden')) this.menuFree(false); } });
    this.menu();
    let last = performance.now();
    // 4.0: the next frame is asked for first and each frame is guarded, so an error shows the crash screen instead of
    // freezing the page on the last picture
    const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (this.glLost) return; if (this.crashed) { try { this.pad.update(dt); } catch (e) {} return; } try { this.pad.update(dt); this.frame(dt); } catch (e) { this.crash(e, 'frame'); } };
    requestAnimationFrame(loop);
    window.claude?.hot?.snapshot?.(() => ({ save: this.sim && !this.sim.battle ? this.sim.serialize() : null, camp: this.camp }));
  }

  // ---------- screens ----------
  show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden'); if (id) $('#' + id).classList.remove('hidden'); }
  menu() {
    this.teardown(); this.show('menu');
    document.title = `${GAME_TITLE}: ${GAME_SUB}`; $('#mLogo').alt = document.title; // the title is the logo image (3.5)
    $('#mVer').textContent = `Version ${GAME_VERSION}`;
    $('#touchNote').classList.toggle('hidden', !isTouchOnly());
    const fpSave = store.get(SLOT_FP, null), campSave = store.get(SLOT_CAMP, null);
    const camp = this.camp;
    // the campaign's next step: its mission save, a prologue battle, Mission 1, or the Ash Frontier (none once it is finished)
    const st = camp && !camp.done ? camp.stage : -1;
    const campNext = !camp || camp.done ? null : campSave ? 'campsave' : st < STAGE_M1 ? 'battle' : st === STAGE_M1 ? 'mission1' : st === STAGE_FRONTIER ? 'frontier' : null;
    const nextBattle = BATTLES[Math.max(0, Math.min(st, BATTLES.length - 1))];
    let saveFp = null; try { saveFp = fpSave ? JSON.parse(fpSave).opts.fp : null; } catch (e) {}
    const fpLine = saveFp && STATES[saveFp.state] && SIZES[saveFp.size] ? `Free Play: ${STATES[saveFp.state].name}, ${SIZES[saveFp.size].name} map` : 'Free Play game';
    let campMission = null; try { campMission = campSave ? JSON.parse(campSave).opts.mission : null; } catch (e) {}
    const campLine = campNext === 'campsave' ? (campMission ? `Mission 1: ${MISSIONS.homecoming.name}` : 'Mission 2: The Ash Frontier') : campNext === 'mission1' ? `Mission 1: ${MISSIONS.homecoming.name}`
      : campNext === 'frontier' ? 'Mission 2: The Ash Frontier' : campNext === 'battle' ? `Prologue: ${nextBattle.name}` : '';
    // the most recently played comes first; the other gets a second Continue button
    const fpAt = (store.get(SLOT_FP + 'Meta', null) || {}).at || 1, campAt = (store.get(SLOT_CAMP + 'Meta', null) || {}).at || (camp && camp.at) || 0;
    const opts = [];
    if (fpSave) opts.push({ kind: 'fp', at: fpAt, line: fpLine });
    if (campNext) opts.push({ kind: 'camp', at: campAt, line: campLine });
    opts.sort((a, b) => b.at - a.at);
    const run = (o) => {
      this.audio.start();
      if (o.kind === 'fp') this.loadSave(SLOT_FP);
      else if (campNext === 'campsave') this.loadSave(SLOT_CAMP);
      else if (campNext === 'mission1') this.startMission();
      else if (campNext === 'frontier') this.startSandbox({ seed: camp.seed, campaign: true, carry: camp.roster });
      else this.briefing();
    };
    [['#mContinue', '#mContSub'], ['#mContinue2', '#mContSub2']].forEach(([b, sub], i) => {
      const o = opts[i]; $(b).classList.toggle('hidden', !o); if (!o) return;
      $(sub).textContent = o.line; $(b).onclick = () => run(o);
    });
    // New Campaign starts at the Prologue (the three battles of the war); their survivors follow you home into Mission 1
    $('#mCampaign').onclick = () => {
      this.audio.start(); this.audio.ui('click');
      if (campNext) this.confirm('Start a new campaign?', `Your campaign (${campLine}) will be replaced. Your Free Play game is kept.`, 'New campaign', () => this.newCampaign());
      else this.newCampaign();
    };
    // 3.0: Free Play (the old sandbox) opens its setup: pick a state and a map size
    $('#mSkirmish').onclick = () => { this.audio.start(); this.audio.ui('click'); this.menuFree(true); };
    this.menuFree(false);
    $('#fpBack').onclick = () => { this.audio.ui('click'); this.menuFree(false); };
    $('#fpGo').onclick = () => {
      this.audio.ui('confirm');
      const go = () => this.startFreePlay({ seed: +$('#mSeed').value || (Math.random() * 1e6 | 0), size: this.settings.fpSize || 'state', state: this.settings.fpState || 'MS' });
      if (store.get(SLOT_FP, null)) this.confirm('Start a new Free Play game?', `Your saved game (${fpLine}) will be replaced. Your campaign is kept.`, 'Begin', go); else go();
    };
    // Options (difficulty, graphics, sound, text size, sandbox map seed) sit behind a small button so the start screen keeps three choices
    this.menuOptions(false);
    $('#mOptions').onclick = () => { this.audio.ui('click'); this.menuOptions(true); };
    $('#mOptsBack').onclick = () => { this.audio.ui('click'); this.menuOptions(false); };
    const q = $('#mQuality'); q.value = this.settings.quality; q.onchange = () => { this.settings.quality = q.value; this.saveSettings(); };
    const d = $('#mDiff'); d.value = this.settings.difficulty; d.onchange = () => { this.settings.difficulty = d.value; this.saveSettings(); };
    const tt = $('#mTut'); tt.checked = !this.tut.off; tt.onchange = () => this.tut.setOff(!tt.checked);
    const mv = $('#mVol'); mv.value = this.settings.vol; mv.oninput = () => { this.settings.vol = +mv.value; this.audio.setVolume(this.settings.vol, this.settings.music); this.saveSettings(); };
    const mm = $('#mMusic'); mm.value = this.settings.music; mm.oninput = () => { this.settings.music = +mm.value; this.audio.setVolume(this.settings.vol, this.settings.music); this.saveSettings(); };
    const us = $('#mUiScale'); us.value = String(this.settings.uiScale || 1); us.onchange = () => { this.settings.uiScale = +us.value; this.applyUiScale(); this.saveSettings(); };
    $('#mSeed').value = Math.random() * 1e6 | 0;
  }
  // 4.0: a saved game that will not load is set aside (kept under '...Bad'), never thrown away, and the player is told
  loadSave(k) {
    const save = store.get(k, null); if (!save) { this.menu(); return; }
    let sim = null;
    try { sim = Sim.load(save); } catch (e) { console.error(e); }
    if (!sim) {
      store.set(k + 'Bad', save); clearSave(k);
      this.confirm('That save could not be loaded', 'It may be damaged or from a much older version of the game. It has been set aside, so nothing else is lost.', 'OK', () => this.menu(), true);
      return;
    }
    this.startSim(sim);
  }
  // 4.0: a small confirm box (title, text, the yes button's label); one=true shows only that button
  confirm(title, text, yes, onYes, one) {
    const c = $('#confirm'); $('#cfTitle').textContent = title; $('#cfText').textContent = text; $('#cfYes .t').textContent = yes;
    $('#cfNo').classList.toggle('hidden', !!one);
    const close = () => { c.classList.add('hidden'); this.confirmOpen = false; };
    $('#cfNo').onclick = () => { this.audio.ui('click'); close(); };
    $('#cfYes').onclick = () => { this.audio.ui('confirm'); close(); onYes(); };
    c.classList.remove('hidden'); this.confirmOpen = true;
    if (this.pad && this.pad.setFocus) this.pad.setFocus(one ? $('#cfYes') : $('#cfNo'));
  }
  applyUiScale() { document.documentElement.style.setProperty('--uiz', String(this.settings.uiScale || 1)); }

  // ---------- 4.0: errors and lost graphics ----------
  installErrorScreen() {
    window.addEventListener('error', (e) => { const m = String(e.message || ''); if (/ResizeObserver loop/.test(m)) return; this.crash(e.error || m, 'page'); });
    window.addEventListener('unhandledrejection', (e) => { console.error('Unhandled promise rejection', e.reason); });
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); this.glLost = true; if (this.sim) this.sim.paused = true; $('#glLost').classList.remove('hidden');
      clearTimeout(this.glT); this.glT = setTimeout(() => { if (this.glLost) { $('#glLost').classList.add('hidden'); this.glLost = false; this.crash(new Error('The graphics context was lost and did not come back.'), 'webgl'); } }, 8000);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(this.glT); $('#glLost').classList.add('hidden'); this.glLost = false;
      // rebuild the renderer on the restored context, as a change of graphics quality does, and pick up where we were
      const sim = this.sim; if (!sim || !this.renderer) return;
      try { const cam = { ...this.renderer.cam }; const wasPaused = this.paused; this.startSim(sim); Object.assign(this.renderer.cam, cam); if (wasPaused) this.togglePause(true); }
      catch (e) { this.crash(e, 'webgl restore'); }
    });
    $('#crMenu').onclick = () => { $('#crash').classList.add('hidden'); this.crashed = false; try { this.menu(); } catch (e) { location.reload(); } };
    $('#crReload').onclick = () => location.reload();
    $('#crCopy').onclick = () => {
      const t = this.lastError || ''; const done = () => { $('#crCopy .t').textContent = 'Copied'; };
      try { navigator.clipboard.writeText(t).then(done, () => { const r = document.createRange(); r.selectNodeContents($('#crDetail')); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); }); }
      catch (e) { const r = document.createRange(); r.selectNodeContents($('#crDetail')); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); }
    };
  }
  crash(err, where) {
    if (this.crashed) return; this.crashed = true;
    try { console.error(err); } catch (e) {}
    const msg = err && (err.stack || err.message) ? (err.stack || err.message) : String(err);
    const sim = this.sim, mode = !sim ? 'menu' : sim.battle ? `Prologue battle ${sim.opts.battle + 1}` : sim.mission ? 'Mission 1' : sim.fp ? `Free Play ${sim.fp.state} ${sim.fp.size}` : 'Mission 2';
    this.lastError = `${GAME_TITLE}: ${GAME_SUB} ${GAME_VERSION}\n${new Date().toISOString()}\n${navigator.userAgent}\nwhere: ${where}; ${mode}${sim ? `; game time ${Math.round(sim.t)} s; seed ${sim.opts.seed}` : ''}\n\n${msg}`;
    try { if (sim) sim.paused = true; } catch (e) {}
    $('#crDetail').textContent = this.lastError;
    $('#crText').textContent = sim && !sim.battle ? 'The game hit an error and stopped. Your last autosave (made at most a minute ago) is kept, so Continue on the main menu picks up from there.' : 'The game hit an error and stopped. Copy the details if you want to report it, then go back to the main menu.';
    $('#crash').classList.remove('hidden');
    if (this.pad && this.pad.setFocus) try { this.pad.setFocus($('#crMenu')); } catch (e) {}
  }
  menuOptions(open) {
    $('#mOpts').classList.toggle('hidden', !open); $('#mMain').classList.toggle('hidden', open); $('#mOptions').classList.toggle('hidden', open);
    if (open) $('#mFree').classList.add('hidden');
  }
  // Free Play setup: the eleven Southern states and the three map sizes (choices are remembered in the settings)
  menuFree(open) {
    $('#mFree').classList.toggle('hidden', !open); $('#mMain').classList.toggle('hidden', open); $('#mOptions').classList.toggle('hidden', open);
    if (!open) return;
    $('#mOpts').classList.add('hidden');
    const st = CSA.includes(this.settings.fpState) ? this.settings.fpState : 'MS', size = SIZES[this.settings.fpSize] ? this.settings.fpSize : 'state';
    const hexc = (c) => '#' + c.toString(16).padStart(6, '0');
    $('#fpStates').innerHTML = CSA.slice().sort((a, b) => STATES[a].name.localeCompare(STATES[b].name)).map(k => `<button data-st="${k}" class="${k === st ? 'on' : ''}"><span class="sw" style="background:${hexc(STATES[k].color)}"></span>${STATES[k].name}</button>`).join('');
    $('#fpSizes').innerHTML = Object.keys(SIZES).map(k => `<button data-sz="${k}" class="${k === size ? 'on' : ''}"><b>${SIZES[k].name}</b><small>${SIZES[k].desc}</small></button>`).join('');
    $('#fpTrait').textContent = `${STATES[st].name}: ${TRAITS[st].text} Capital: ${STATES[st].capital[0]}.`;
    $('#fpRoster').textContent = `Against you: ${rosterSummary(size, st)} The dead wake at the Black Noon.`;
    for (const b of document.querySelectorAll('#fpStates button')) b.onclick = () => { this.audio.ui('click'); this.settings.fpState = b.dataset.st; this.saveSettings(); this.menuFree(true); this.pad && this.pad.setFocus && this.pad.setFocus(document.querySelector(`#fpStates button[data-st="${b.dataset.st}"]`)); };
    for (const b of document.querySelectorAll('#fpSizes button')) b.onclick = () => { this.audio.ui('click'); this.settings.fpSize = b.dataset.sz; this.saveSettings(); this.menuFree(true); this.pad && this.pad.setFocus && this.pad.setFocus(document.querySelector(`#fpSizes button[data-sz="${b.dataset.sz}"]`)); };
  }
  startFreePlay(o) {
    clearSave(SLOT_FP);
    const sim = new Sim({ seed: o.seed, difficulty: this.settings.difficulty, fp: { size: o.size, state: o.state }, noon: 480 }); sim.init();
    this.startSim(sim);
  }
  saveSettings() { store.set('settings', this.settings); }

  // a new campaign starts at the Prologue: the three battles of the war, ending at Ashby Crossing and the Black Noon.
  // The survivors follow you home to Mission 1 (Homecoming, Mississippi), and winning that opens Mission 2 (the Ash Frontier).
  newCampaign() {
    this.camp = { stage: 0, roster: null, seed: Math.random() * 1e6 | 0, difficulty: this.settings.difficulty, start: 0, lost: 0, prologue: true, at: Date.now() };
    store.set('campaign', this.camp); clearSave(SLOT_CAMP);
    this.story(STORY.opening, () => this.briefing());
  }
  newPrologue() { this.newCampaign(); } // kept for old callers; the prologue is now the start of every campaign
  startMission() {
    const c = this.camp, M = MISSIONS.homecoming;
    const sim = new Sim({ seed: (c.seed + 303) % 1e6 | 0, difficulty: c.difficulty || this.settings.difficulty, mission: 'homecoming', carry: c.roster || null }); sim.init();
    c.stage = STAGE_M1; store.set('campaign', c);
    this.startSim(sim);
  }
  story(panels, done, i = 0) {
    this.show('story');
    const p = panels[i];
    $('#stTitle').textContent = p.title; $('#stText').textContent = p.text;
    $('#stNext .t').textContent = i < panels.length - 1 ? 'Continue' : 'Begin';
    $('#stNext').onclick = () => { this.audio.ui('click'); if (i < panels.length - 1) this.story(panels, done, i + 1); else done(); };
    $('#stSkip').onclick = () => done();
  }
  briefing() {
    const c = this.camp, def = BATTLES[c.stage];
    this.show('brief');
    $('#bfTitle').textContent = def.name; $('#bfYear').textContent = `${def.year} · Battle ${c.stage + 1} of ${BATTLES.length}`;
    $('#bfText').textContent = def.brief; $('#bfGoal').textContent = def.goal;
    const ros = c.roster;
    if (ros && ros.length) {
      $('#bfArmy').innerHTML = '<b>Your army carries its losses:</b> ' + ros.map(r => `<span class="ru">${ic(ROLE_ICON[r.role] || 'line')}${+r.n || 0}× ${esc(unitName(r.role))}${vetStars(r.vet)}</span>`).join(', ') + (def.reinforce ? `<br><b>Fresh reinforcements:</b> ${def.reinforce.map(([r, n]) => `<span class="ru">${ic(ROLE_ICON[r] || 'line')}${n}× ${unitName(r)}</span>`).join(', ')}` : '');
    } else $('#bfArmy').innerHTML = '<b>Your army:</b> ' + def.army.map(([r, n]) => `<span class="ru">${ic(ROLE_ICON[r] || 'line')}${n}× ${unitName(r)}</span>`).join(', ');
    $('#bfGo').onclick = () => { this.audio.ui('confirm'); this.startBattle(); };
    $('#bfMenu').onclick = () => this.menu();
  }
  startBattle() {
    const c = this.camp;
    const sim = new Sim({ seed: c.seed + c.stage * 101, difficulty: c.difficulty, battle: c.stage, roster: c.roster }); sim.init();
    this.startSim(sim);
  }
  afterBattle(out) {
    const c = this.camp, sim = this.sim, B = sim.battle;
    const won = out.result === 'win';
    const roster = rosterOf(sim);
    const men = roster.reduce((a, r) => a + r.n, 0);
    this.teardown(); this.show('after');
    $('#afTitle').textContent = won ? `Victory at ${B.def.name}` : `Defeat at ${B.def.name}`;
    $('#afText').textContent = out.text || '';
    $('#afStats').innerHTML = `Men at the start: <b>${B.startMen}</b> · Men left standing: <b>${men}</b>${B.routed ? ` · Union squads routed: <b>${B.routed}</b>` : ''}`;
    $('#afRoster').innerHTML = roster.length ? roster.map(r => `<li>${ic(ROLE_ICON[r.role] || 'line')}${esc(unitName(r.role))}: ${+r.n || 0} men${vetStars(r.vet)}</li>`).join('') : '<li>No one.</li>';
    const next = $('#afNext'), nextT = $('#afNext .t'), retry = $('#afRetry');
    retry.classList.toggle('hidden', won); retry.onclick = () => this.briefing();
    if (won) {
      c.roster = roster; c.stage++; store.set('campaign', this.camp);
      if (c.stage >= BATTLES.length) {
        nextT.textContent = 'Witness the Black Noon';
        next.onclick = () => this.story([
          { title: 'Midday, Ashby Crossing', text: 'The sun went black at noon and stayed black for an hour. The dead walked out of the river mud. The war between North and South ended that afternoon, because there was suddenly something worse to fight.' },
          ...MISSIONS.homecoming.story.slice(1),
        ], () => this.startMission());
      } else { nextT.textContent = `March on: ${BATTLES[c.stage].name}`; next.onclick = () => this.briefing(); }
    } else { nextT.textContent = 'Main menu'; next.onclick = () => this.menu(); }
  }
  startSandbox(o) {
    const sim = new Sim({ seed: o.seed, difficulty: this.settings.difficulty, campaign: o.campaign, noon: o.campaign ? 20 : 480, carry: o.carry || null }); sim.init();
    if (o.campaign && this.camp) { this.camp.stage = STAGE_FRONTIER; store.set('campaign', this.camp); }
    this.startSim(sim);
  }
  startSim(sim) {
    this.teardown(); this.show(null);
    this.sim = sim; if (!sim.battle) sim.aiHook = runAIs;
    try { this.renderer = new Renderer(this.canvas, sim, this.settings.quality); }
    catch (e) { console.error(e); this.fatal('Your browser could not start WebGL graphics. Try another browser, or turn on hardware acceleration.'); return; }
    this.renderer.dynRes = this.settings.dynRes; this.renderer.shakeOn = this.settings.shake;
    this.renderer.resize();
    this.ui = new UI(this);
    this.tut.attach(this.ui);
    this.mode = sim.battle ? 'battle' : 'sandbox';
    const home = sim.squads.find(s => s.f === sim.player) || sim.buildings.find(b => b.f === sim.player);
    if (home) this.renderer.lookAt(home.x, home.z, true);
    if (sim.battle) this.banner(sim.battle.def.name, sim.battle.def.goal);
    else if (sim.mission) this.banner(`Mission ${sim.mission.n}: ${sim.mission.name}`, sim.mission.goal);
    else if (sim.opts.campaign) this.banner('Mission 2: The Ash Frontier', 'Rebuild. Claim land. Survive the dark.');
    else if (sim.fp) this.banner(`Free Play: ${STATES[sim.fp.state].name}`, `${SIZES[sim.fp.size].name} map. Build your plantation into a power, and win by arms, culture, railroad or diplomacy.`);
    this.paused = false; this.autosaveT = sim.battle ? 0 : 50; // 4.0: the first autosave comes 10 s in, so a crash early on still leaves a save
    $('#fps').classList.toggle('hidden', !this.settings.fps);
  }
  teardown() {
    if (this.pad) this.pad.reset();
    if (this.tut) this.tut.detach();
    if (this.journal) this.journal.close();
    if (this.ui) { this.ui.destroy(); this.ui = null; }
    if (this.renderer) { try { this.renderer.dispose(); } catch (e) {} this.renderer = null; }
    this.sim = null; this.mode = null; this.paused = false; $('#pause').classList.add('hidden'); $('#endscreen').classList.add('hidden');
    $('#msgs').replaceChildren(); clearTimeout(this.bannerT); $('#banner').classList.add('hidden');
    $('#confirm').classList.add('hidden'); this.confirmOpen = false; // 4.0: a confirm box never outlives its screen
  }
  fatal(msg) { this.crash(new Error(msg), 'startup'); $('#crText').textContent = msg; }
  banner(title, sub) {
    const b = $('#banner'); $('#bnTitle').textContent = title; $('#bnSub').textContent = sub || '';
    b.classList.remove('hidden', 'go'); void b.offsetWidth; b.classList.add('go');
    clearTimeout(this.bannerT); this.bannerT = setTimeout(() => b.classList.add('hidden'), 4200);
  }

  // ---------- pause / settings ----------
  togglePause(force) {
    if (!this.sim) return;
    this.paused = force !== undefined ? force : !this.paused; this.sim.paused = this.paused;
    const p = $('#pause'); p.classList.toggle('hidden', !this.paused);
    if (!this.paused) return;
    $('#pSave').classList.toggle('hidden', !!this.sim.battle);
    $('#pSave').onclick = () => { const ok = writeSave(this.sim); this.ui.flash(ok ? 'Game saved.' : 'Could not save: browser storage is full or blocked.'); this.togglePause(false); };
    $('#pResume').onclick = () => this.togglePause(false);
    // Restart works in every mission: battles restart from their briefing state, the frontier from its first minute.
    const btns = $('#pause .menu-btns'), conf = $('#pConfirm'), what = this.sim.battle ? 'battle' : 'mission';
    btns.classList.remove('hidden'); conf.classList.add('hidden');
    $('#pRestart .t').textContent = `Restart ${what}`;
    $('#pRestart').onclick = () => { this.audio.ui('click'); $('#pConfirmText').textContent = `Restart this ${what} from the beginning? Everything since it started is lost.`; btns.classList.add('hidden'); conf.classList.remove('hidden'); };
    $('#pConfirmNo').onclick = () => { btns.classList.remove('hidden'); conf.classList.add('hidden'); };
    $('#pConfirmYes').onclick = () => { this.audio.ui('confirm'); this.restartMission(); };
    $('#pMenu').onclick = () => { if (this.sim && !this.sim.battle) writeSave(this.sim); this.menu(); };
    const q = $('#pQuality'); q.value = this.settings.quality;
    q.onchange = () => { this.settings.quality = q.value; this.saveSettings(); const save = this.sim.battle ? null : this.sim.serialize(); const sim = this.sim; this.paused = false; sim.paused = false; const cam = { ...this.renderer.cam }; this.startSim(sim); Object.assign(this.renderer.cam, cam); };
    const v = $('#pVol'); v.value = this.settings.vol; v.oninput = () => { this.settings.vol = +v.value; this.audio.setVolume(this.settings.vol, this.settings.music); this.saveSettings(); };
    const m = $('#pMusic'); m.value = this.settings.music; m.oninput = () => { this.settings.music = +m.value; this.audio.setVolume(this.settings.vol, this.settings.music); this.saveSettings(); };
    const dr = $('#pDyn'); dr.checked = this.settings.dynRes; dr.onchange = () => { this.settings.dynRes = dr.checked; this.renderer.dynRes = dr.checked; if (!dr.checked) { this.renderer.resScale = 1; this.renderer.applyPR(); } this.saveSettings(); };
    const sh = $('#pShake'); sh.checked = this.settings.shake; sh.onchange = () => { this.settings.shake = sh.checked; this.renderer.shakeOn = sh.checked; this.saveSettings(); };
    const tu = $('#pTut'); tu.checked = !this.tut.off; tu.onchange = () => this.tut.setOff(!tu.checked);
    const pu = $('#pUiScale'); pu.value = String(this.settings.uiScale || 1); pu.onchange = () => { this.settings.uiScale = +pu.value; this.applyUiScale(); this.saveSettings(); };
    const pf = $('#pFps'); pf.checked = !!this.settings.fps; pf.onchange = () => { this.settings.fps = pf.checked; $('#fps').classList.toggle('hidden', !pf.checked); this.saveSettings(); };
    const ru = $('#pRumble'); ru.checked = this.settings.rumble !== false; ru.onchange = () => { this.settings.rumble = ru.checked; this.saveSettings(); if (ru.checked) this.pad.rumble(0.4, 0.4, 120); };
  }

  restartMission() {
    const old = this.sim; if (!old) return;
    this.togglePause(false);
    if (old.battle) { this.startBattle(); return; }
    // The sim keeps the options it started with (seed, difficulty, campaign flag, carried-over army) and is deterministic,
    // so a fresh Sim from a copy of them is the mission exactly as it began. A copy, so nothing the old game touched leaks in.
    const sim = new Sim(JSON.parse(JSON.stringify(old.opts))); sim.init();
    this.startSim(sim);
    writeSave(sim); // Continue now picks up the restarted mission, not the abandoned one
  }

  // ---------- loop ----------
  frame(dt) {
    const sim = this.sim; if (!sim || !this.renderer) return;
    if (!this.paused) {
      const speed = this.ui && this.ui.keys['+'] ? 2 : 1;
      sim.step(dt * speed);
    }
    if (sim.ev.length) { this.ui.handleEvents(sim.ev); this.renderer.handleEvents(sim.ev, this.audio); this.tut.onEvents(sim.ev); sim.ev.length = 0; }
    this.ui.frame(dt);
    this.tut.frame(dt);
    this.renderer.frame(dt, this.ui);
    // audio: listener at camera, intensity from nearby fighting
    const c = this.renderer.cam;
    let fighting = 0; for (const s of sim.squads) if (s.f === sim.player && s.lastHit > sim.t - 4) fighting++;
    this.audio.update(dt, { x: c.x, z: c.z, yaw: c.yaw, h: c.dist }, Math.min(1, fighting / 6), sim.noonDone ? 1 : 0);
    if (sim.outcome && !this.ended) this.endGame(sim.outcome);
    if (!sim.outcome) this.ended = false;
    if (!sim.battle && !this.paused) { this.autosaveT += dt; if (this.autosaveT > 60) { this.autosaveT = 0; writeSave(sim); } }
  }
  endGame(out) {
    this.ended = true;
    if (out.kind === 'battle') { setTimeout(() => { if (this.sim && this.sim.outcome === out) this.afterBattle(out); }, 2500); return; }
    if (this.sim) clearSave(slotOf(this.sim.opts));
    const e = $('#endscreen'); e.classList.remove('hidden');
    const win = out.result === 'win';
    const sim = this.sim, M = sim && sim.mission;
    const esNext = $('#esNext'); esNext.classList.add('hidden');
    if (M) {
      // Mission 1 done: the survivors march on with you into the Ash Frontier (Mission 2)
      $('#esTitle').textContent = win ? 'Mission 1 complete: Homecoming' : 'Defeat';
      $('#esText').textContent = win ? ({ science: 'The Lodestar Engine turns at Magnolia Hall and the county is yours.', culture: 'The rival plantations have joined Magnolia Hall. The county stands together against the dark.' }[out.kind] || 'Every rival plantation has fallen. Magnolia Hall rules the county.') + ' West of here the Ash Frontier is waiting.'
        : 'Magnolia Hall has fallen. Continue on the main menu to try Mission 1 again.';
      if (win && this.camp) {
        this.camp.roster = rosterOf(sim); this.camp.stage = STAGE_FRONTIER; store.set('campaign', this.camp);
        esNext.classList.remove('hidden'); $('#esNext .t').textContent = 'March west: The Ash Frontier';
        esNext.onclick = () => this.startSandbox({ seed: this.camp.seed, campaign: true, carry: this.camp.roster });
      }
      $('#esMenu').onclick = () => this.menu();
      $('#esWatch').onclick = () => e.classList.add('hidden');
      return;
    }
    if (sim && sim.fp) {
      const S = STATES[sim.fp.state];
      $('#esTitle').textContent = win ? ({ military: 'Military victory', culture: 'Cultural victory', science: 'Scientific victory', diplomacy: 'Diplomatic victory' }[out.kind] || 'Victory') : 'Defeat';
      $('#esText').textContent = win ? ({
        military: `Every rival power has fallen or joined you. ${S.name} answers to you alone.`,
        culture: `Every other culture has been won over by ${S.name}'s. Even the hardest hearts sing your songs now.`,
        science: `The railroad runs unbroken from edge to edge. Whoever holds the iron road holds the South.`,
        diplomacy: sim.fp.size === 'state' ? `The convention has spoken: ${S.name} reaffirms its statehood.` : sim.fp.size === 'region' ? 'The Confederated Free-States of America are declared: a confederacy without slavery.' : 'The Confederated Free-States of America stand, at peace with the Union and the Apache-Cherokee Alliance.',
      }[out.kind] || '') : out.kind === 'culture' && out.by !== undefined && sim.fdef(out.by) ? `${S.name}'s culture has been won over by ${sim.fdef(out.by).name}.` : out.kind === 'diplomacy' && out.by !== undefined && sim.fdef(out.by) ? (sim.fp.size === 'state' ? `The convention has spoken for ${sim.fdef(out.by).name}: it, not you, will speak for ${S.name}.` : sim.fp.size === 'region' ? `${sim.fdef(out.by).name} has declared the Confederated Free-States of America without you.` : `${sim.fdef(out.by).name}'s Free-States stand at peace with the Union and the Apache-Cherokee Alliance, and the South follows them.`) : (out.by !== undefined && sim.fdef(out.by) ? `${sim.fdef(out.by).name} has won.` : `Your last seat in ${S.name} has fallen.`);
      $('#esMenu').onclick = () => this.menu();
      $('#esWatch').onclick = () => e.classList.add('hidden');
      return;
    }
    // 4.0: Mission 2 (the Ash Frontier) is the last mission for now, so winning it ends the campaign with an epilogue
    if (sim && sim.opts.campaign && this.camp) {
      if (win) { this.camp.done = true; this.camp.at = Date.now(); store.set('campaign', this.camp); }
      $('#esTitle').textContent = win ? 'The campaign is won' : 'Defeat';
      $('#esText').textContent = win ? ({ military: 'Every rival power on the frontier has fallen or joined you.', culture: 'The nations of the frontier have joined you and the Union has conceded.', science: 'The Lodestar Engine turns and its light pushes the dark back.' }[out.kind] || 'The frontier is yours.')
        + ' From Tallow Creek to the Black Noon, from Magnolia Hall to the Ash Frontier, the men who followed you home have built something that will outlast the dark. This is the end of the campaign for now. Free Play is waiting on the main menu.'
        : 'Your last town hall on the frontier has fallen. Continue on the main menu to try the Ash Frontier again.';
      $('#esMenu').onclick = () => this.menu();
      $('#esWatch').onclick = () => e.classList.add('hidden');
      return;
    }
    const names = { military: 'Military victory', culture: 'Cultural victory', science: 'Science victory', elim: 'Defeat' };
    $('#esTitle').textContent = win ? names[out.kind] || 'Victory' : 'Defeat';
    $('#esText').textContent = win ? ({
      military: 'Every rival power has fallen or joined you. The frontier is yours by force of arms.',
      culture: 'The nations of the frontier have joined you and the Union has conceded. The Compact leads a new league of free peoples.',
      science: 'The Lodestar Engine turns. Its light pushes the dark back for good, and a new age begins under your banner.',
    }[out.kind] || '') : (out.by !== undefined && sim && sim.fdef(out.by) ? `${sim.fdef(out.by).name} has won.` : 'Your last town hall has fallen.');
    $('#esMenu').onclick = () => this.menu();
    $('#esWatch').onclick = () => e.classList.add('hidden');
  }
}

function vetStars(v) { return v ? ` <span class="vet">${ic('star').repeat(Math.min(5, v))}</span>` : ''; }
function unitName(role) {
  const n = { worker: 'Settlers', line: 'Compact Infantry', sharp: 'Pine Sharpshooters', cav: 'Magnolia Raiders', art: 'Napoleon Battery', healer: 'Sisters of the Lamp', root: 'Conjurer', elder: 'Crossroads Elder', elite: 'Crank-Gun Team', titan: 'Iron Magnolia Walker' };
  return n[role] || role;
}
function autoQuality() {
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (/Mobi|Android/i.test(navigator.userAgent)) return 'low';
  return mem >= 8 && cores >= 8 ? 'high' : 'medium';
}

window.addEventListener('DOMContentLoaded', () => { window.game = new Game(); });
