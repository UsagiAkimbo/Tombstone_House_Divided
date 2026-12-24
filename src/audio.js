// Procedural WebAudio: positional gunfire and effects (HRTF), ambience, and adaptive music. No sample files.
export class Audio {
  constructor() {
    this.ok = false; this.vol = 0.8; this.musicVol = 0.5; this.voices = 0; this.last = {};
    this.listener = { x: 0, z: 0, yaw: 0 };
    this.intensity = 0; this.dark = 0;
  }
  start() {
    // a context made before the page had a click or key press starts suspended (browser autoplay rule); resume it on the next real input
    if (this.ok) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = this.ctx = new C();
      this.master = ctx.createGain(); this.master.gain.value = this.vol;
      this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -16; this.comp.ratio.value = 4;
      this.master.connect(this.comp); this.comp.connect(ctx.destination);
      // convolution reverb from a generated impulse (outdoor valley tail)
      this.verb = ctx.createConvolver(); const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 900 ? 0.2 : 1); }
      this.verb.buffer = ir; this.verbGain = ctx.createGain(); this.verbGain.gain.value = 0.22; this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
      this.sfx = ctx.createGain(); this.sfx.connect(this.master); this.sfx.connect(this.verb);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.35; this.music.connect(this.master); this.music.connect(this.verb);
      this.ambience(); this.musicT = 0; this.step = 0;
      this.ok = true;
    } catch (e) { this.ok = false; }
  }
  get suspended() { return !this.ok || this.ctx.state === 'suspended'; }
  setVolume(v, m) { this.vol = v; this.musicVol = m; if (this.ok) { this.master.gain.value = v; this.music.gain.value = m * 0.35; } }
  ambience() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.windGain = g;
  }
  pan(x, z) {
    const ctx = this.ctx; const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 18; p.rolloffFactor = 1.1; p.maxDistance = 400;
    const L = this.listener; const dx = x - L.x, dz = z - L.z; const c = Math.cos(L.yaw), s = Math.sin(L.yaw);
    const rx = dx * c - dz * s, rz = dx * s + dz * c;
    if (p.positionX) { p.positionX.value = rx; p.positionY.value = -L.h * 0.3; p.positionZ.value = rz; } else p.setPosition(rx, 0, rz);
    return p;
  }
  play(kind, x, z) {
    if (!this.ok || this.voices > 28) return;
    const now = this.ctx.currentTime;
    const minGap = { musket: 0.03, rifle: 0.06, melee: 0.08, chop: 0.15, hammer: 0.15, pick: 0.15, wail: 0.2, hex: 0.1 }[kind] || 0.02;
    if (this.last[kind] && now - this.last[kind] < minGap) return; this.last[kind] = now;
    const L = this.listener; if (Math.abs(x - L.x) > 200 || Math.abs(z - L.z) > 160) return;
    const ctx = this.ctx; const out = this.pan(x, z); out.connect(this.sfx);
    this.voices++; setTimeout(() => this.voices--, 1500);
    const noise = (dur, type, freq, q, gain, attack = 0.002, rate = 1) => {
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(gain, now + attack); g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      s.connect(f); f.connect(g); g.connect(out); s.start(now, Math.random()); s.stop(now + dur + 0.05);
    };
    const tone = (dur, f0, f1, gain, type = 'sine') => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      o.connect(g); g.connect(out); o.start(now); o.stop(now + dur + 0.05);
    };
    const v = 0.8 + Math.random() * 0.4;
    switch (kind) {
      case 'musket': noise(0.35, 'lowpass', 2200 * v, 0.7, 0.55); noise(0.08, 'highpass', 3000, 0.5, 0.25); tone(0.12, 180 * v, 60, 0.25); break;
      case 'rifle': noise(0.45, 'bandpass', 1500 * v, 0.8, 0.7); noise(0.05, 'highpass', 5000, 1, 0.35); tone(0.15, 220, 70, 0.3); break;
      case 'gatling': for (let i = 0; i < 4; i++) { const t = i * 0.06; const s = ctx.createBufferSource(); s.buffer = this.noise; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; const g = ctx.createGain(); g.gain.setValueAtTime(0.4, now + t); g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.08); s.connect(f); f.connect(g); g.connect(out); s.start(now + t, Math.random()); s.stop(now + t + 0.1); } break;
      case 'cannon': noise(1.4, 'lowpass', 500 * v, 0.6, 1.0, 0.004, 0.6); tone(0.7, 90 * v, 28, 0.8); break;
      case 'boom': noise(1.6, 'lowpass', 700 * v, 0.5, 0.9, 0.003, 0.7); tone(0.9, 70, 22, 0.9); noise(0.3, 'highpass', 2500, 0.5, 0.2); break;
      case 'collapse': noise(2.2, 'lowpass', 400, 0.4, 0.9, 0.05, 0.5); tone(1.2, 60, 25, 0.6, 'triangle'); break;
      case 'melee': noise(0.12, 'bandpass', 900 * v, 2, 0.4); break;
      case 'wail': tone(1.1, 520 * v, 260, 0.12, 'sawtooth'); tone(1.1, 530 * v, 250, 0.1, 'sine'); break;
      case 'hex': tone(0.5, 880 * v, 440, 0.12, 'triangle'); noise(0.4, 'bandpass', 3000, 6, 0.1); break;
      case 'cast': tone(1.5, 220, 880, 0.3, 'triangle'); tone(1.6, 330, 110, 0.25, 'sine'); noise(1.2, 'bandpass', 1200, 3, 0.3, 0.2); break;
      case 'chop': noise(0.09, 'bandpass', 700 * v, 4, 0.25); tone(0.06, 300, 150, 0.15, 'triangle'); break;
      case 'hammer': tone(0.08, 1200 * v, 900, 0.12, 'square'); noise(0.05, 'highpass', 4000, 1, 0.1); break;
      case 'pick': tone(0.1, 2400 * v, 1800, 0.08, 'triangle'); noise(0.06, 'bandpass', 2600, 3, 0.15); break;
    }
  }
  ui(kind) {
    if (!this.ok) return; const ctx = this.ctx, now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
    const f = { click: 660, confirm: 880, error: 180, alert: 520, bell: 392, hover: 1180 }[kind] || 660;
    o.frequency.setValueAtTime(f, now); if (kind === 'confirm') o.frequency.setValueAtTime(f * 1.5, now + 0.06);
    g.gain.setValueAtTime(kind === 'bell' ? 0.25 : kind === 'hover' ? 0.025 : 0.08, now); g.gain.exponentialRampToValueAtTime(0.0008, now + (kind === 'bell' ? 2 : kind === 'hover' ? 0.05 : 0.15));
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 2.1);
  }
  // adaptive music: a slow minor-key frontier figure that thickens with combat and darkens after the Black Noon
  update(dt, L, intensity, dark) {
    if (!this.ok) return;
    this.listener = L;
    this.intensity += (intensity - this.intensity) * Math.min(1, dt * 0.5);
    this.dark = dark;
    this.windGain.gain.value = 0.03 + dark * 0.05;
    this.musicT -= dt;
    if (this.musicT > 0) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const beat = 0.42 - this.intensity * 0.12;
    this.musicT = beat;
    const scale = dark > 0.5 ? [0, 1, 3, 5, 6, 8, 10] : [0, 2, 3, 5, 7, 8, 10];
    const root = 110 * (dark > 0.5 ? 0.94 : 1);
    const prog = [0, 0, 5, 3, 0, 0, 4, 4];
    const bar = Math.floor(this.step / 8) % prog.length; const chordRoot = scale[prog[bar] % 7];
    const note = (semi, dur, gain, type, oct = 1) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = root * oct * Math.pow(2, semi / 12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(gain, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1600 + this.intensity * 1200;
      o.connect(f); f.connect(g); g.connect(this.music); o.start(now); o.stop(now + dur + 0.05);
    };
    // plucked arpeggio (banjo-ish) and a drone
    const pat = [0, 2, 4, 2, 7, 4, 2, 4];
    const deg = pat[this.step % 8];
    const semi = chordRoot + scale[deg % 7] - scale[0] + (deg >= 7 ? 12 : 0);
    if (Math.random() < 0.85) note(semi, 0.5, 0.18, 'triangle', 2);
    if (this.step % 8 === 0) { note(chordRoot, beat * 8, 0.1, 'sawtooth', 0.5); note(chordRoot + 7, beat * 8, 0.06, 'sine', 1); }
    if (this.intensity > 0.3 && this.step % 2 === 0) { // marching snare
      const s = ctx.createBufferSource(); s.buffer = this.noise; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; const g = ctx.createGain();
      g.gain.setValueAtTime(0.12 * this.intensity * (this.step % 4 === 0 ? 1.4 : 0.8), now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12); s.connect(f); f.connect(g); g.connect(this.music); s.start(now, Math.random()); s.stop(now + 0.15);
    }
    if (this.intensity > 0.55 && this.step % 4 === 0) note(chordRoot, 0.35, 0.25, 'sine', 0.25); // low drum
    this.step++;
  }
}
