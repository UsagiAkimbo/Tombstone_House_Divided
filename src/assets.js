// Procedural low-poly models. Every vertex carries: color, aPart (0 fixed, 1 team colour, 2 skin, 3 emissive glow, 4 window light), aLimb (leg/arm swing sign)
import * as THREE from 'three';
import { SOLDIER, SOLDIER_TEX } from './soldier.js';
import { SOLDIER_SKIN, SOLDIER_SKIN_DATA } from './soldierSkin.js';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { BUILDING_META, BUILDING_DATA } from './buildings.js';
import { TREE_META, TREE_DATA } from './trees.js';
import { UNION_META, UNION_DATA, UNION_TEX } from './union.js';
import { makeUnionProps } from './unionAnim.js';
import { WORKER_META, WORKER_DATA, WORKER_TEX } from './workers.js';
import { makeWorkerProps } from './workerAnim.js';

class Builder {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.part = []; this.limb = []; }
  add(geo, m, color, part = 0, limb = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
    g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const c = new THREE.Color(color);
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]); this.nrm.push(n[i], n[i + 1], n[i + 2]);
      this.col.push(c.r, c.g, c.b); this.part.push(part); this.limb.push(limb);
    }
    return this;
  }
  box(w, h, d, x, y, z, color, part, limb, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), mat(x, y, z, rx, ry, rz), color, part, limb);
  }
  cyl(rt, rb, h, seg, x, y, z, color, part, limb, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat(x, y, z, rx, ry, rz), color, part, limb);
  }
  cone(r, h, seg, x, y, z, color, part, limb, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.ConeGeometry(r, h, seg), mat(x, y, z, rx, ry, rz), color, part, limb);
  }
  sph(r, ws, hs, x, y, z, color, part, limb, sx = 1, sy = 1, sz = 1) {
    const m = mat(x, y, z); m.scale(new THREE.Vector3(sx, sy, sz));
    return this.add(new THREE.SphereGeometry(r, ws, hs), m, color, part, limb);
  }
  ico(r, det, x, y, z, color, part, sx = 1, sy = 1, sz = 1, jitter = 0, seed = 1) {
    const g = new THREE.IcosahedronGeometry(r, det);
    if (jitter) { const p = g.attributes.position; let s = seed; for (let i = 0; i < p.count; i++) { s = (s * 9301 + 49297) % 233280; const f = 1 + (s / 233280 - 0.5) * jitter; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } }
    const m = mat(x, y, z); m.scale(new THREE.Vector3(sx, sy, sz));
    return this.add(g, m, color, part);
  }
  prism(w, h, d, x, y, z, color, part, ry = 0) { // gable roof along x
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.lineTo(-d / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    return this.add(g, mat(x, y, z, 0, ry, 0), color, part);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aLimb', new THREE.Float32BufferAttribute(this.limb, 1));
    g.computeBoundingSphere();
    return g;
  }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function mat(x, y, z, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1));
}

const WOOD = 0x6b4a2e, DARKWOOD = 0x3e2a1a, STONE = 0x8a857b, ROOF = 0x4a3a32, TIN = 0x7d8288, WHITE = 0xd8d0bc, BRICK = 0x8a4632, IRON = 0x3a3a3e, BRASS = 0xb08a3a, LEATHER = 0x4a3020, CLOTH = 0x6e6656;

// ---------- people ----------
function person(b, opt = {}) {
  const y0 = opt.y || 0, x0 = opt.x || 0, z0 = opt.z || 0, sc = opt.s || 1;
  const coat = opt.coat !== undefined ? opt.coat : 0xffffff, coatPart = opt.coatPart !== undefined ? opt.coatPart : 1;
  const P = (fn, ...a) => fn.apply(b, a);
  // legs (limb +-1), boots
  b.box(0.16 * sc, 0.46 * sc, 0.18 * sc, x0 - 0.1 * sc, y0 + 0.23 * sc, z0, opt.pants || 0x3a3a40, 0, 1);
  b.box(0.16 * sc, 0.46 * sc, 0.18 * sc, x0 + 0.1 * sc, y0 + 0.23 * sc, z0, opt.pants || 0x3a3a40, 0, -1);
  // torso (coat)
  b.box(0.42 * sc, 0.5 * sc, 0.24 * sc, x0, y0 + 0.72 * sc, z0, coat, coatPart, 0);
  if (opt.long) b.box(0.46 * sc, 0.4 * sc, 0.28 * sc, x0, y0 + 0.4 * sc, z0, coat, coatPart, 0); // long coat / robe
  // arms (limb +-2)
  b.box(0.12 * sc, 0.46 * sc, 0.14 * sc, x0 - 0.27 * sc, y0 + 0.7 * sc, z0 + 0.04 * sc, coat, coatPart, 2, -0.5, 0, 0);
  b.box(0.12 * sc, 0.46 * sc, 0.14 * sc, x0 + 0.27 * sc, y0 + 0.7 * sc, z0 + 0.04 * sc, coat, coatPart, -2, -0.5, 0, 0);
  // head (skin)
  b.box(0.22 * sc, 0.24 * sc, 0.22 * sc, x0, y0 + 1.1 * sc, z0, 0xffffff, 2, 0);
  // hat
  if (opt.hat === 'kepi') { b.cyl(0.13 * sc, 0.14 * sc, 0.14 * sc, 8, x0, y0 + 1.28 * sc, z0, opt.hatCol || 0x30303a, opt.hatPart || 0); b.box(0.2 * sc, 0.02 * sc, 0.1 * sc, x0, y0 + 1.22 * sc, z0 + 0.14 * sc, 0x111111, 0); }
  else if (opt.hat === 'wide') { b.cyl(0.3 * sc, 0.3 * sc, 0.03 * sc, 10, x0, y0 + 1.23 * sc, z0, opt.hatCol || 0x2a2018, 0); b.cyl(0.12 * sc, 0.14 * sc, 0.16 * sc, 8, x0, y0 + 1.31 * sc, z0, opt.hatCol || 0x2a2018, 0); }
  else if (opt.hat === 'bonnet') { b.box(0.28 * sc, 0.26 * sc, 0.26 * sc, x0, y0 + 1.14 * sc, z0 - 0.03 * sc, opt.hatCol || 0xe8e0cc, 0); }
  else if (opt.hat === 'head') { b.box(0.25 * sc, 0.08 * sc, 0.25 * sc, x0, y0 + 1.23 * sc, z0, opt.hatCol || 0x8a3020, opt.hatPart || 0); }
  else if (opt.hat === 'top') { b.cyl(0.2 * sc, 0.2 * sc, 0.03 * sc, 10, x0, y0 + 1.23 * sc, z0, 0x1a1a1a, 0); b.cyl(0.12 * sc, 0.12 * sc, 0.3 * sc, 8, x0, y0 + 1.38 * sc, z0, 0x1a1a1a, 0); }
  // 3.4 faction hats: Company bowler, Alliance headband and feather, planter's straw, Outsider's slouch hat
  else if (opt.hat === 'derby') { b.cyl(0.19 * sc, 0.19 * sc, 0.025 * sc, 10, x0, y0 + 1.23 * sc, z0, opt.hatCol || 0x18161a, 0); b.cyl(0.12 * sc, 0.13 * sc, 0.1 * sc, 8, x0, y0 + 1.29 * sc, z0, opt.hatCol || 0x18161a, 0); b.sph(0.12 * sc, 8, 4, x0, y0 + 1.34 * sc, z0, opt.hatCol || 0x18161a, 0, 0, 1, 0.6, 1); }
  else if (opt.hat === 'feather') { b.box(0.25 * sc, 0.06 * sc, 0.25 * sc, x0, y0 + 1.17 * sc, z0, 0xffffff, 1); b.box(0.025 * sc, 0.26 * sc, 0.05 * sc, x0 + 0.05 * sc, y0 + 1.33 * sc, z0 - 0.12 * sc, 0xe8e0cc, 0, 0, -0.35, 0, 0.25); b.box(0.24 * sc, 0.06 * sc, 0.06 * sc, x0, y0 + 1.04 * sc, z0 - 0.12 * sc, 0x1a1410, 0); }
  else if (opt.hat === 'planter') { b.cyl(0.33 * sc, 0.33 * sc, 0.02 * sc, 12, x0, y0 + 1.23 * sc, z0, opt.hatCol || 0xc8b078, 0); b.cyl(0.11 * sc, 0.13 * sc, 0.1 * sc, 8, x0, y0 + 1.29 * sc, z0, opt.hatCol || 0xc8b078, 0); b.box(0.27 * sc, 0.03 * sc, 0.27 * sc, x0, y0 + 1.25 * sc, z0, 0x1a1a1a, 0); }
  else if (opt.hat === 'slouch') { b.cyl(0.28 * sc, 0.28 * sc, 0.025 * sc, 10, x0, y0 + 1.22 * sc, z0 + 0.02 * sc, opt.hatCol || 0x4a3e30, 0, 0, 0.18); b.cyl(0.12 * sc, 0.15 * sc, 0.15 * sc, 8, x0, y0 + 1.3 * sc, z0, opt.hatCol || 0x4a3e30, 0); }
  // gear
  if (opt.blanket) b.cyl(0.065 * sc, 0.065 * sc, 0.66 * sc, 6, x0, y0 + 0.8 * sc, z0 + 0.12 * sc, opt.blanket, 0, 0, 0, 0, 0.85);
  if (opt.bandolier) b.box(0.06 * sc, 0.62 * sc, 0.03 * sc, x0, y0 + 0.78 * sc, z0 + 0.13 * sc, LEATHER, 0, 0, 0, 0, -0.7);
  if (opt.rifle) b.box(0.05 * sc, 0.05 * sc, 1.0 * sc, x0 + 0.27 * sc, y0 + 0.62 * sc, z0 + 0.35 * sc, 0x3a2414, 0, -2, -0.25);
  if (opt.tool) b.box(0.04 * sc, 0.75 * sc, 0.04 * sc, x0 + 0.3 * sc, y0 + 0.75 * sc, z0 + 0.2 * sc, 0x5a4026, 0, -2, 0.4);
  if (opt.staff) { b.box(0.05 * sc, 1.5 * sc, 0.05 * sc, x0 + 0.34 * sc, y0 + 0.8 * sc, z0 + 0.15 * sc, 0x4a3018, 0, 0); b.sph(0.1 * sc, 8, 6, x0 + 0.34 * sc, y0 + 1.6 * sc, z0 + 0.15 * sc, opt.glow || 0x8fe8ff, 3, 0); }
  if (opt.lantern) { b.box(0.12 * sc, 0.16 * sc, 0.12 * sc, x0 - 0.3 * sc, y0 + 0.42 * sc, z0 + 0.1 * sc, opt.glow || 0xffc060, 3, 2); }
  if (opt.satchel) b.box(0.2 * sc, 0.2 * sc, 0.1 * sc, x0 - 0.18 * sc, y0 + 0.55 * sc, z0 - 0.15 * sc, LEATHER, 0, 0);
  if (opt.cross) { b.box(0.04 * sc, 0.16 * sc, 0.02 * sc, x0, y0 + 0.8 * sc, z0 + 0.13 * sc, 0xd8c070, 0); b.box(0.1 * sc, 0.04 * sc, 0.02 * sc, x0, y0 + 0.83 * sc, z0 + 0.13 * sc, 0xd8c070, 0); }
  if (opt.beads) b.box(0.3 * sc, 0.05 * sc, 0.03 * sc, x0, y0 + 0.9 * sc, z0 + 0.13 * sc, 0xc89a40, 3, 0);
  return b;
}

export function makeUnitGeos() {
  const G = {};
  // worker: the load on its back (limb code 7) only shows while it carries something; the shader colours it by resource
  G.worker = (() => { const b = person(new Builder(), { coat: 0xffffff, coatPart: 1, hat: 'wide', hatCol: 0x6a5a3a, tool: true, pants: 0x4a4436 });
    b.box(0.34, 0.36, 0.22, 0, 0.8, -0.25, 0xffffff, 0, 7); b.box(0.26, 0.1, 0.18, 0, 1.02, -0.25, 0xd0d0d0, 0, 7);
    return b.geo(); })();
  G.man = person(new Builder(), { coat: 0xffffff, coatPart: 1, hat: 'kepi', hatPart: 1, rifle: true, satchel: true }).geo();
  G.healer = person(new Builder(), { coat: 0x2a2a34, coatPart: 0, long: true, hat: 'bonnet', cross: true, lantern: true, glow: 0xffd890, pants: 0x2a2a34 }).geo();
  G.conjurer = person(new Builder(), { coat: 0x3a2a4a, coatPart: 0, long: true, hat: 'wide', hatCol: 0x201818, staff: true, beads: true, glow: 0x90f0ff, pants: 0x2a2030 }).geo();
  G.elder = (() => { const b = person(new Builder(), { coat: 0xe8dcc0, coatPart: 0, long: true, hat: 'head', hatCol: 0x6a2a7a, staff: true, beads: true, glow: 0xb890ff, pants: 0xd8ccb0, s: 1.15 });
    b.box(0.6, 0.05, 0.4, 0, 1.0, -0.1, 0x6a2a7a, 0, 0); return b.geo(); })();
  // 3.4 Free Play powers: each one's infantry and riders wear their own kit (team colour stays on the coat or band)
  const KIT = {
    barons: { coat: 0xffffff, coatPart: 1, long: true, hat: 'derby', rifle: true, pants: 0x2a2826 },
    alliance: { coat: 0xffffff, coatPart: 1, hat: 'feather', rifle: true, bandolier: true, pants: 0x8a6a48 },
    rival: { coat: 0xffffff, coatPart: 1, long: true, hat: 'planter', rifle: true, pants: 0xb8ae98 },
    outsider: { coat: 0xffffff, coatPart: 1, hat: 'slouch', rifle: true, blanket: 0x6a5a48, pants: 0x8a7a50 },
  };
  for (const k in KIT) G['man_' + k] = person(new Builder(), Object.assign({ satchel: k !== 'alliance' }, KIT[k])).geo();
  const rider = (kit, horse = 0x5a3a22, paint = 0) => {
    const b = new Builder();
    b.box(0.5, 0.5, 1.4, 0, 1.05, 0, horse, 0, 0);
    b.box(0.3, 0.55, 0.35, 0, 1.45, 0.72, horse, 0, 0, -0.6);
    b.box(0.24, 0.24, 0.45, 0, 1.68, 0.98, horse, 0, 0);
    b.box(0.08, 0.3, 0.3, 0, 1.55, 0.55, 0x1a1410, 0, 0, -0.6);
    for (const [x, z, l] of [[-0.18, 0.5, 1], [0.18, 0.5, -1], [-0.18, -0.5, -1], [0.18, -0.5, 1]]) b.box(0.13, 0.8, 0.13, x, 0.4, z, 0x3a2616, 0, l * 3);
    b.box(0.08, 0.5, 0.08, 0, 1.1, -0.75, 0x1a1410, 0, 0, 0.6);
    if (paint) { b.box(0.52, 0.3, 0.4, 0, 1.12, -0.4, paint, 0, 0); b.box(0.52, 0.22, 0.3, 0, 1.0, 0.45, paint, 0, 0); b.box(0.55, 0.05, 0.6, 0, 1.31, -0.05, 0xffffff, 1, 0); }
    else b.box(0.55, 0.06, 0.6, 0, 1.32, -0.05, 0xffffff, 1, 0);
    person(b, Object.assign({ y: 1.15, rifle: true, pants: 0x3a3a40 }, kit, { long: false, satchel: false }));
    return b.geo();
  };
  G.rider_barons = rider(KIT.barons, 0x2a1e16);
  G.rider_alliance = rider(KIT.alliance, 0x8a6a48, 0xe8e0cc);
  G.rider_rival = rider(KIT.rival, 0x6a3a1e);
  G.rider_outsider = rider(KIT.outsider, 0x5a4a3a);
  G.rider = (() => {
    const b = new Builder();
    // horse
    b.box(0.5, 0.5, 1.4, 0, 1.05, 0, 0x5a3a22, 0, 0);
    b.box(0.3, 0.55, 0.35, 0, 1.45, 0.72, 0x5a3a22, 0, 0, -0.6);
    b.box(0.24, 0.24, 0.45, 0, 1.68, 0.98, 0x4a2e1a, 0, 0);
    b.box(0.08, 0.3, 0.3, 0, 1.55, 0.55, 0x1a1410, 0, 0, -0.6);
    for (const [x, z, l] of [[-0.18, 0.5, 1], [0.18, 0.5, -1], [-0.18, -0.5, -1], [0.18, -0.5, 1]]) b.box(0.13, 0.8, 0.13, x, 0.4, z, 0x3a2616, 0, l * 3);
    b.box(0.08, 0.5, 0.08, 0, 1.1, -0.75, 0x1a1410, 0, 0, 0.6);
    b.box(0.55, 0.06, 0.6, 0, 1.32, -0.05, 0xffffff, 1, 0); // saddle blanket team colour
    person(b, { y: 1.15, coat: 0xffffff, coatPart: 1, hat: 'wide', rifle: true, pants: 0x3a3a40 });
    return b.geo();
  })();
  G.cannon = (() => {
    const b = new Builder();
    b.cyl(0.18, 0.24, 2.0, 10, 0, 0.75, 0.3, 0x2e3a2a, 0, 0, Math.PI / 2 - 0.12);
    b.box(0.5, 0.25, 1.6, 0, 0.5, -0.4, DARKWOOD, 0, 0, 0.2);
    b.cyl(0.5, 0.5, 0.08, 12, -0.4, 0.5, 0, WOOD, 0, 0, 0, 0, Math.PI / 2);
    b.cyl(0.5, 0.5, 0.08, 12, 0.4, 0.5, 0, WOOD, 0, 0, 0, 0, Math.PI / 2);
    b.box(0.3, 0.3, 0.05, 0, 0.9, -0.9, 0xffffff, 1, 0);
    person(b, { x: -0.9, z: -0.6, coat: 0xffffff, coatPart: 1, hat: 'kepi', hatPart: 1 });
    person(b, { x: 0.9, z: -0.9, coat: 0xffffff, coatPart: 1, hat: 'kepi', hatPart: 1, tool: true });
    return b.geo();
  })();
  G.gatling = (() => {
    const b = new Builder();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.cyl(0.04, 0.04, 1.3, 5, Math.cos(a) * 0.1, 0.95 + Math.sin(a) * 0.1, 0.35, IRON, 0, 0, Math.PI / 2); }
    b.box(0.35, 0.35, 0.5, 0, 0.95, -0.2, BRASS, 0, 0);
    b.box(0.5, 0.2, 1.2, 0, 0.55, -0.3, DARKWOOD, 0, 0);
    b.cyl(0.4, 0.4, 0.06, 10, -0.35, 0.4, -0.3, WOOD, 0, 0, 0, 0, Math.PI / 2);
    b.cyl(0.4, 0.4, 0.06, 10, 0.35, 0.4, -0.3, WOOD, 0, 0, 0, 0, Math.PI / 2);
    person(b, { x: 0, z: -1.0, coat: 0xffffff, coatPart: 1, hat: 'kepi', hatPart: 1 });
    return b.geo();
  })();
  G.walker = (() => {
    const b = new Builder();
    b.box(1.8, 1.4, 1.6, 0, 3.6, 0, IRON, 0, 0);
    b.box(1.9, 0.3, 1.7, 0, 4.4, 0, 0xffffff, 1, 0);
    b.cyl(0.25, 0.3, 1.4, 8, -0.5, 5.0, -0.5, 0x2a2a2a, 0, 0);
    b.cyl(0.25, 0.3, 1.4, 8, 0.5, 5.0, -0.5, 0x2a2a2a, 0, 0);
    b.box(0.5, 0.3, 0.1, 0, 3.8, 0.82, 0xffd070, 3, 0); // furnace glow
    b.cyl(0.15, 0.15, 1.6, 8, 1.15, 3.5, 0.6, IRON, 0, 0, Math.PI / 2);
    b.cyl(0.15, 0.15, 1.6, 8, -1.15, 3.5, 0.6, IRON, 0, 0, Math.PI / 2);
    for (const [x, l] of [[-0.6, 4], [0.6, -4]]) { b.box(0.4, 1.6, 0.4, x, 2.2, 0, BRASS, 0, l); b.box(0.35, 1.6, 0.35, x, 0.8, 0.15, IRON, 0, l); b.box(0.6, 0.15, 0.9, x, 0.08, 0.25, IRON, 0, l); }
    return b.geo();
  })();
  // ----- Hollow -----
  G.ghoul = (() => { const b = new Builder();
    b.box(0.14, 0.5, 0.16, -0.12, 0.25, 0, 0x4a4a40, 0, 1); b.box(0.14, 0.5, 0.16, 0.12, 0.25, 0, 0x4a4a40, 0, -1);
    b.box(0.4, 0.5, 0.25, 0, 0.72, 0.08, 0x5a5448, 0, 0, 0.45);
    b.box(0.1, 0.55, 0.1, -0.26, 0.62, 0.25, 0x8a8a78, 0, 2, -1.1); b.box(0.1, 0.55, 0.1, 0.26, 0.62, 0.25, 0x8a8a78, 0, -2, -1.1);
    b.box(0.22, 0.22, 0.22, 0, 1.0, 0.25, 0xb0b098, 0, 0); b.box(0.16, 0.04, 0.02, 0, 1.03, 0.37, 0xb060ff, 3, 0);
    return b.geo(); })();
  G.wailer = (() => { const b = new Builder();
    b.cone(0.45, 1.6, 8, 0, 1.2, 0, 0x2a2430, 0, 0, Math.PI); b.sph(0.2, 8, 6, 0, 2.05, 0, 0xc8c0d0, 0); b.box(0.2, 0.06, 0.02, 0, 2.05, 0.19, 0xd070ff, 3, 0);
    b.box(0.08, 0.6, 0.08, -0.35, 1.6, 0.1, 0x2a2430, 0, 2, -0.8); b.box(0.08, 0.6, 0.08, 0.35, 1.6, 0.1, 0x2a2430, 0, -2, -0.8);
    return b.geo(); })();
  G.hound = (() => { const b = new Builder();
    b.box(0.35, 0.35, 1.1, 0, 0.6, 0, 0x2a2622, 0, 0); b.box(0.28, 0.28, 0.45, 0, 0.75, 0.7, 0x3a3430, 0, 0);
    b.box(0.2, 0.05, 0.05, 0, 0.8, 0.93, 0xff7030, 3, 0);
    for (const [x, z, l] of [[-0.13, 0.35, 1], [0.13, 0.35, -1], [-0.13, -0.35, -1], [0.13, -0.35, 1]]) b.box(0.09, 0.45, 0.09, x, 0.22, z, 0x1a1816, 0, l * 3);
    b.box(0.3, 0.12, 0.6, 0, 0.82, -0.1, 0x7a7068, 0, 0); // ribs
    return b.geo(); })();
  G.colossus = (() => { const b = new Builder();
    b.box(0.7, 2.4, 0.8, -0.7, 1.2, 0, 0xc8c0a8, 0, 1); b.box(0.7, 2.4, 0.8, 0.7, 1.2, 0, 0xc8c0a8, 0, -1);
    b.box(2.4, 2.2, 1.5, 0, 3.4, 0, 0xb8b098, 0, 0); b.box(2.0, 0.3, 1.4, 0, 2.6, 0.1, 0x8a8070, 0, 0); b.box(2.0, 0.3, 1.4, 0, 3.2, 0.1, 0x8a8070, 0, 0);
    b.box(0.6, 2.6, 0.6, -1.6, 3.0, 0.3, 0xc8c0a8, 0, 2); b.box(0.6, 2.6, 0.6, 1.6, 3.0, 0.3, 0xc8c0a8, 0, -2);
    b.box(0.9, 0.9, 0.9, 0, 4.9, 0.3, 0xd8d0b8, 0, 0); b.box(0.6, 0.12, 0.05, 0, 5.0, 0.76, 0xb060ff, 3, 0);
    return b.geo(); })();
  G.haint = (() => { const b = new Builder();
    b.cone(0.5, 1.8, 8, 0, 0.9, 0, 0x6a5a8a, 3, 0, Math.PI); b.sph(0.22, 8, 6, 0, 1.9, 0, 0xd8d0f0, 3);
    b.box(1.6, 0.05, 0.4, 0, 1.6, -0.1, 0x4a3a6a, 0, 0);
    return b.geo(); })();
  return G;
}

// ---------- Compact Infantry soldier (Blender LODs, textured) ----------
// aLimb codes 5 (legs) and 6 (arms) carry a skin weight in the fraction: |aLimb| = code + (1 - weight) * 0.45.
export const SOLDIER_META = SOLDIER.meta;
export const SOLDIER_TEX_URI = SOLDIER_TEX;
const b64 = (s, T) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
function soldierRifle() {
  // musket held in the right hand at the trail, muzzle forward and a little up; swings with the right arm (code 6)
  const M = SOLDIER.meta, h = M.rhand, t = M.rhandTip;
  const gx = (h[0] + t[0]) / 2, gy = (h[1] + t[1]) / 2, gz = (h[2] + t[2]) / 2;
  const a = 0.32, dy = Math.sin(a), dz = Math.cos(a), L = 1.1;
  const at = (off, up = 0) => [gx, gy + dy * off + dz * up, gz + dz * off - dy * up];
  const b = new Builder();
  b.box(0.03, 0.03, L * 0.68, ...at(0.2, 0.03), 0x2c2c30, 0, 6, -a);      // barrel
  b.box(0.05, 0.055, L * 0.45, ...at(0.0), 0x5a3820, 0, 6, -a);          // forestock
  b.box(0.055, 0.1, L * 0.3, ...at(-0.36, -0.02), 0x4a2e18, 0, 6, -a);   // butt stock
  b.box(0.012, 0.012, 0.28, ...at(0.68, 0.03), 0xb8bcc4, 0, 6, -a);      // bayonet
  return b;
}
export function makeSoldierGeos() {
  const rifle = soldierRifle();
  return SOLDIER.lods.map((L) => {
    const P16 = b64(L.p, Int16Array), N8 = b64(L.n, Int8Array), T16 = b64(L.t, Uint16Array), A16 = b64(L.l, Int16Array), I16 = b64(L.i, Uint16Array);
    const nv = P16.length / 3, rv = rifle.pos.length / 3, tv = nv + rv;
    const pos = new Float32Array(tv * 3), nrm = new Float32Array(tv * 3), uv = new Float32Array(tv * 2), col = new Float32Array(tv * 3), part = new Float32Array(tv), limb = new Float32Array(tv);
    for (let i = 0; i < nv * 3; i++) { pos[i] = P16[i] / 10000; nrm[i] = N8[i] / 127; }
    for (let i = 0; i < nv * 2; i++) uv[i] = T16[i] / 65535;
    for (let i = 0; i < nv; i++) { limb[i] = A16[i] / 100; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1; }
    for (let j = 0; j < rv; j++) { // rifle: plain vertex colour sampled from the atlas's white strip
      const i = nv + j;
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = rifle.pos[j * 3 + c]; nrm[i * 3 + c] = rifle.nrm[j * 3 + c]; col[i * 3 + c] = rifle.col[j * 3 + c]; }
      uv[i * 2] = 0.965; uv[i * 2 + 1] = 0.5; limb[i] = rifle.limb[j];
    }
    const idx = new Uint16Array(I16.length + rv); idx.set(I16); for (let j = 0; j < rv; j++) idx[I16.length + j] = nv + j;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); g.setAttribute('aLimb', new THREE.BufferAttribute(limb, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    g.userData.tris = idx.length / 3;
    return g;
  });
}

// 4.2: the same soldier on the Union infantryman's 24-joint rig (src/soldierSkin.js), GPU-skinned with the Union's clips.
// His own three LODs and albedo atlas as before; the rifle (with bayonet) and spade are joints 24 and 25 (aPart 5).
let _sCache = null;
export function makeSoldierSkinGeos() {
  if (_sCache) return _sCache;
  const bin = atob(SOLDIER_SKIN_DATA); const z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  const raw = unzlibSync(z); const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const props = makeUnionProps({ bayonet: true }), pv = props.bone.length;
  _sCache = SOLDIER.lods.map((L, li) => {
    const S = SOLDIER_SKIN.lods[li];
    const P16 = b64(L.p, Int16Array), N8 = b64(L.n, Int8Array), T16 = b64(L.t, Uint16Array), I16 = b64(L.i, Uint16Array);
    const Jn = new Uint8Array(buf, S.j, S.n * 4), Wn = new Uint8Array(buf, S.w, S.n * 4), nv = P16.length / 3, n = nv + pv;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1), part = new Float32Array(n), limb = new Float32Array(n);
    const aj = new Float32Array(n * 4), aw = new Float32Array(n * 4);
    for (let i = 0; i < nv * 3; i++) { pos[i] = P16[i] / 10000; nrm[i] = N8[i] / 127; }
    for (let i = 0; i < nv * 2; i++) uv[i] = T16[i] / 65535;
    for (let i = 0; i < nv * 4; i++) { aj[i] = Jn[i]; aw[i] = Wn[i] / 255; }
    for (let k = 0; k < pv; k++) { const i = nv + k;
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = props.pos[k * 3 + c]; nrm[i * 3 + c] = props.nrm[k * 3 + c]; col[i * 3 + c] = props.col[k * 3 + c]; }
      part[i] = 5; aj[i * 4] = props.bone[k]; aw[i * 4] = 1; }
    const idx = new Uint16Array(I16.length + pv); idx.set(I16); for (let k = 0; k < pv; k++) idx[I16.length + k] = nv + k;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); g.setAttribute('aLimb', new THREE.BufferAttribute(limb, 1));
    g.setAttribute('aJ', new THREE.BufferAttribute(aj, 4)); g.setAttribute('aW', new THREE.BufferAttribute(aw, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.6);
    g.userData.tris = idx.length / 3; g.userData.skinned = true;
    return g;
  });
  return _sCache;
}
export const SOLDIER_RIG_META = SOLDIER_SKIN;

// ---------- buildings ----------
export function makeBuildingGeos() {
  const G = {};
  const flag = (b, x, y, z, h = 3) => { b.box(0.08, h, 0.08, x, y + h / 2, z, 0x3a3020, 0); b.box(0.05, 0.6, 0.9, x, y + h - 0.35, z + 0.47, 0xffffff, 1); };
  const windows = (b, w, h, d, y, n = 3) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); b.box(0.35, 0.4, 0.05, x, y, d / 2 + 0.01, 0x1a1a22, 4); b.box(0.35, 0.4, 0.05, x, y, -d / 2 - 0.01, 0x1a1a22, 4); } };
  G.townhall = (() => { const b = new Builder();
    b.box(8, 0.4, 7, 0, 0.2, 0, STONE); b.box(7, 3.4, 5.5, 0, 2.1, 0, WHITE); windows(b, 7, 3.4, 5.5, 2.2, 4);
    b.prism(7.4, 1.8, 6, 0, 3.8, 0, ROOF); b.box(2, 1.6, 2, 0, 5.2, 0, WHITE); b.cone(1.5, 1.8, 4, 0, 6.9, 0, ROOF, 0, 0, 0, Math.PI / 4);
    for (let i = 0; i < 4; i++) b.cyl(0.22, 0.22, 3.4, 8, -2.4 + i * 1.6, 2.1, 3.2, WHITE); b.box(7, 0.3, 1.4, 0, 3.9, 3.2, WHITE);
    b.box(2.2, 0.5, 0.1, 0, 3.6, 3.95, 0xffffff, 1); flag(b, 0, 6, 0, 3.5); return b.geo(); })();
  G.outpost = (() => { const b = new Builder();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.cyl(0.18, 0.2, 2, 6, Math.cos(a) * 1.8, 1, Math.sin(a) * 1.8, DARKWOOD); }
    b.box(1.6, 1.2, 1.4, 0, 0.6, 0, WOOD); b.prism(1.8, 0.7, 1.6, 0, 1.2, 0, ROOF); flag(b, 1, 0, -1, 4); return b.geo(); })();
  G.house = (() => { const b = new Builder();
    b.box(3.6, 2.2, 3, 0, 1.1, 0, WOOD); windows(b, 3.6, 2.2, 3, 1.3, 2); b.prism(4, 1.4, 3.4, 0, 2.2, 0, ROOF);
    b.box(0.5, 1.8, 0.5, 1.2, 2.6, 0.6, BRICK); b.box(0.8, 0.2, 3.2, -2.1, 1.6, 0, 0xffffff, 1); return b.geo(); })();
  G.farm = (() => { const b = new Builder();
    b.box(7.6, 0.12, 7.6, 0, 0.06, 0, 0x5a4026);
    for (let i = 0; i < 9; i++) b.box(7.0, 0.35, 0.35, 0, 0.25, -3.4 + i * 0.85, 0x7a8a30);
    for (const s of [-1, 1]) { b.box(8, 0.5, 0.08, 0, 0.5, s * 3.9, WOOD); b.box(0.08, 0.5, 8, s * 3.9, 0.5, 0, WOOD); }
    b.box(0.4, 0.4, 0.4, 3.9, 0.9, 3.9, 0xffffff, 1); return b.geo(); })();
  const shed = (b, col) => { b.box(5, 2.6, 4, 0, 1.3, 0, col); b.prism(5.4, 1.5, 4.4, 0, 2.6, 0, TIN); b.box(1.6, 2, 0.1, 0, 1, 2.01, 0x2a1a10); };
  G.mill = (() => { const b = new Builder(); shed(b, WOOD); b.cyl(1.4, 1.6, 4, 8, 2.6, 2, -1.2, STONE); b.cone(1.8, 1.4, 8, 2.6, 4.7, -1.2, ROOF);
    for (let i = 0; i < 4; i++) b.box(0.25, 3.4, 0.05, 2.6, 3.6, 0.5, 0xd8d0b8, 0, 0, 0, 0, i * Math.PI / 4); flag(b, -2.4, 2.6, 1.8, 1.5); return b.geo(); })();
  G.lumber = (() => { const b = new Builder(); shed(b, DARKWOOD); for (let i = 0; i < 5; i++) b.cyl(0.25, 0.25, 3, 6, -1 + i * 0.5 - 1.5, 0.3 + (i % 2) * 0.4, 2.8, 0x8a6a40, 0, 0, 0, 0, Math.PI / 2); flag(b, 2.4, 2.6, -1.8, 1.5); return b.geo(); })();
  G.mine = (() => { const b = new Builder(); shed(b, 0x5a4a3a); b.box(2.2, 1.2, 1.2, 2.5, 0.6, 2.4, 0x4a4a4e); b.box(2, 0.6, 1, 2.5, 1.5, 2.4, 0x8a8a90); flag(b, -2.4, 2.6, -1.8, 1.5); return b.geo(); })();
  G.barracks = (() => { const b = new Builder(); b.box(8, 2.8, 5, 0, 1.4, 0, BRICK); windows(b, 8, 2.8, 5, 1.6, 4); b.prism(8.4, 1.6, 5.4, 0, 2.8, 0, ROOF);
    b.box(8.2, 0.35, 0.1, 0, 2.4, 2.56, 0xffffff, 1); flag(b, 4.4, 0, 3, 5); for (let i = 0; i < 3; i++) b.box(0.1, 1.2, 0.1, -3 + i * 0.3, 0.6, 3.2, 0x3a2414, 0, 0, 0.2); return b.geo(); })();
  G.stables = (() => { const b = new Builder(); b.box(8, 2.4, 4.5, 0, 1.2, -0.6, 0x7a4a2a); b.prism(8.4, 1.8, 5, 0, 2.4, -0.6, 0x5a3a2a);
    for (const s of [-1, 1]) b.box(8.5, 0.12, 0.08, 0, 0.8, 3.2, WOOD); for (let i = 0; i < 6; i++) b.box(0.12, 1.0, 0.12, -4 + i * 1.6, 0.5, 3.2, WOOD); b.box(8, 0.3, 0.1, 0, 2.0, 1.66, 0xffffff, 1); flag(b, 4.2, 0, -3, 4); return b.geo(); })();
  G.foundry = (() => { const b = new Builder(); b.box(8, 3.6, 6, 0, 1.8, 0, 0x5a5048); b.prism(8.4, 1.4, 6.4, 0, 3.6, 0, TIN);
    b.cyl(0.6, 0.8, 6, 8, 2.8, 3, -1.8, BRICK); b.cyl(0.6, 0.8, 5, 8, 1.2, 2.5, -1.8, BRICK); b.box(2, 1.6, 0.1, 0, 1, 3.01, 0xff7a20, 3); b.box(8.2, 0.35, 0.1, 0, 3.0, 3.05, 0xffffff, 1); return b.geo(); })();
  G.chapel = (() => { const b = new Builder(); b.box(4, 3.2, 6.4, 0, 1.6, 0, WHITE); for (let i = 0; i < 3; i++) { b.box(0.05, 1.2, 0.5, 2.01, 1.9, -2 + i * 2, 0x3050a0, 4); b.box(0.05, 1.2, 0.5, -2.01, 1.9, -2 + i * 2, 0x3050a0, 4); }
    b.prism(6.8, 1.8, 4.4, 0, 3.2, 0, ROOF, 0, Math.PI / 2); b.box(1.6, 2.4, 1.6, 0, 4.2, 2.6, WHITE); b.cone(1.1, 2.4, 4, 0, 6.6, 2.6, ROOF, 0, 0, 0, Math.PI / 4);
    b.box(0.12, 1.0, 0.12, 0, 8.2, 2.6, 0xd8c070); b.box(0.6, 0.12, 0.12, 0, 8.4, 2.6, 0xd8c070); b.box(1.2, 1.8, 0.1, 0, 0.9, 3.21, 0x3a2414); b.box(0.6, 0.3, 0.05, 0, 2.6, 3.22, 0xffffff, 1); return b.geo(); })();
  G.academy = (() => { const b = new Builder(); b.box(7, 3.4, 6, 0, 1.7, 0, BRICK); windows(b, 7, 3.4, 6, 2.0, 4); b.prism(7.4, 1.4, 6.4, 0, 3.4, 0, ROOF);
    b.cyl(1.3, 1.3, 1, 12, 0, 5.2, 0, WHITE); b.sph(1.3, 12, 6, 0, 5.7, 0, 0x6a9aa0, 0, 0, 1, 0.6, 1); b.box(0.3, 1.5, 0.3, 1.6, 5.2, 1.4, BRASS, 0, 0, 0.5);
    b.box(3, 0.4, 0.1, 0, 3.0, 3.05, 0xffffff, 1); return b.geo(); })();
  G.gazette = (() => { const b = new Builder(); b.box(5.4, 4.4, 4.2, 0, 2.2, 0, 0x8a7a6a); windows(b, 5.4, 4.4, 4.2, 1.6, 3); windows(b, 5.4, 4.4, 4.2, 3.2, 3);
    b.box(5.6, 1.0, 0.15, 0, 4.7, 2.15, 0xffffff, 1); b.box(5.6, 0.2, 4.4, 0, 4.5, 0, ROOF); b.cyl(0.25, 0.3, 2, 6, 1.8, 5.4, -1, BRICK); return b.geo(); })();
  G.tower = (() => { const b = new Builder(); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.3, 6, 0.3, x, 3, z, DARKWOOD, 0, 0, z * 0.06, 0, -x * 0.06);
    b.box(2.6, 0.2, 2.6, 0, 6, 0); b.box(2.6, 0.2, 2.6, 0, 6.0, 0, WOOD); for (const s of [-1, 1]) { b.box(2.6, 0.9, 0.1, 0, 6.5, s * 1.3, WOOD); b.box(0.1, 0.9, 2.6, s * 1.3, 6.5, 0, WOOD); }
    b.cone(2.2, 1.4, 4, 0, 8.0, 0, ROOF, 0, 0, 0, Math.PI / 4); b.box(1.2, 0.5, 0.05, 0, 6.6, 1.36, 0xffffff, 1); return b.geo(); })();
  G.fort = (() => { const b = new Builder(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box(10, 2, 1.6, Math.cos(a) * 4.4, 1, Math.sin(a) * 4.4, 0x6a5a40, 0, 0, 0, a + Math.PI / 2); }
    for (const [x, z] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) { b.cyl(1.4, 1.6, 2.6, 8, x, 1.3, z, 0x7a6a50); b.cyl(0.2, 0.25, 1.6, 8, x + 0.8, 2.6, z + 0.8, 0x2e3a2a, 0, 0, Math.PI / 2 - 0.2, Math.atan2(x, z)); }
    b.box(3, 1.6, 3, 0, 0.8, 0, WOOD); flag(b, 0, 1.6, 0, 5); return b.geo(); })();
  G.lodge = (() => { const b = new Builder(); b.box(5.5, 2.6, 5.5, 0, 1.3, 0, 0x4a3a2a); b.cone(4.6, 2.6, 8, 0, 3.9, 0, 0x2a2420, 0, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.box(0.25, 0.35, 0.25, Math.cos(a) * 4, 0.35, Math.sin(a) * 4, 0x8fe8ff, 3); }
    b.box(1.4, 2, 0.1, 0, 1, 2.76, 0x1a1010); b.box(0.15, 3.2, 0.15, 0, 1.6, 4.4, 0x3a2418); b.box(1.6, 0.15, 0.15, 0, 2.6, 4.4, 0x3a2418);
    for (const x of [-0.7, 0.7]) b.box(0.12, 0.4, 0.12, x, 2.3, 4.4, 0x6ab0c8, 3); b.box(0.8, 0.5, 0.05, 0, 2.2, 2.82, 0xffffff, 1); return b.geo(); })();
  G.market = (() => { const b = new Builder(); for (let i = 0; i < 3; i++) { const x = -2.6 + i * 2.6; b.box(2.2, 1, 1.6, x, 0.5, 0, WOOD); for (const s of [-1, 1]) b.box(0.1, 2.2, 0.1, x + s * 1, 1.1, 0.8, DARKWOOD);
    b.box(2.4, 0.08, 1.9, x, 2.25, 0.3, i % 2 ? 0xffffff : 0xd8cfa8, i % 2, 0, 0.3); b.box(0.5, 0.4, 0.5, x - 0.4, 1.2, 0, [0xa04020, 0xd0a030, 0x608030][i]); } return b.geo(); })();
  G.lodestar = (() => { const b = new Builder(); b.cyl(6, 7, 1.2, 16, 0, 0.6, 0, STONE); b.cyl(2.2, 3, 7, 12, 0, 4.2, 0, BRASS);
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(4 - i * 0.8, 0.25, 6, 24), mat(0, 6 + i * 2.2, 0, Math.PI / 2 + i * 0.4, 0, i * 0.7), i === 1 ? 0xffffff : BRASS, i === 1 ? 1 : 0);
    b.ico(1.4, 1, 0, 11, 0, 0x9ff0ff, 3, 1, 1.6, 1); return b.geo(); })();
  G.rift = (() => { const b = new Builder();
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.cone(0.5, 3 + (i % 3), 5, Math.cos(a) * 3.6, 1.5, Math.sin(a) * 3.6, 0x2a2030, 0, 0, (Math.sin(a)) * 0.4, 0, -(Math.cos(a)) * 0.4); }
    b.cyl(3.2, 3.6, 0.3, 16, 0, 0.1, 0, 0xb060ff, 3); b.ico(1.0, 0, 0, 2.5, 0, 0xd090ff, 3, 1, 2, 1); return b.geo(); })();
  G.town = (() => { const b = new Builder();
    const bld = [[-2.5, -2, 3, 2.4, 3], [2.4, -2.2, 3.4, 3, 3.2], [-2.2, 2.4, 3.2, 2.2, 2.8], [2.6, 2.4, 2.8, 2.6, 2.6]];
    for (const [x, z, w, h, d] of bld) { b.box(w, h, d, x, h / 2, z, [WOOD, 0x8a7458, 0x9a8a70, WOOD][Math.abs(Math.round(x + z)) % 4]); b.box(w + 0.2, 0.4, 0.15, x, h + 0.2, z + d / 2, 0x6a5038); b.box(0.5, 0.6, 0.05, x, h * 0.5, z + d / 2 + 0.01, 0x1a1a22, 4); }
    b.box(0.6, 3.2, 0.6, 0, 1.6, 0, 0x5a4a38); b.box(0.05, 0.6, 0.9, 0.3, 3, 0.4, 0xffffff, 1); return b.geo(); })();
  return G;
}

// ---------- nature & props ----------
export function makeNatureGeos() {
  const G = {};
  G.pine = (() => { const b = new Builder(); b.cyl(0.18, 0.28, 2.2, 6, 0, 1.1, 0, 0x4a3020, 0, 0);
    b.cone(1.6, 2.6, 7, 0, 2.6, 0, 0x2a4a28, 0, 0); b.cone(1.25, 2.2, 7, 0, 3.8, 0, 0x2e522c, 0, 0); b.cone(0.85, 1.8, 7, 0, 4.9, 0, 0x345a30, 0, 0); return b.geo(); })();
  G.oak = (() => { const b = new Builder(); b.cyl(0.25, 0.4, 2.4, 6, 0, 1.2, 0, 0x4a3424, 0, 0);
    b.ico(1.5, 1, 0, 3.2, 0, 0x4a6a2a, 0, 1, 0.8, 1, 0.3, 3); b.ico(1.1, 1, 0.9, 3.6, 0.4, 0x56742e, 0, 1, 0.8, 1, 0.3, 7); b.ico(1.0, 1, -0.8, 3.7, -0.3, 0x4e6e2c, 0, 1, 0.8, 1, 0.3, 11); return b.geo(); })();
  G.cypress = (() => { const b = new Builder(); b.cyl(0.25, 0.6, 3.4, 6, 0, 1.7, 0, 0x5a4a3a, 0, 0);
    b.ico(1.3, 1, 0, 4.2, 0, 0x3a4a28, 0, 1.2, 0.5, 1.2, 0.4, 5); b.ico(0.9, 1, 0.3, 5.0, 0.2, 0x44542c, 0, 1.1, 0.5, 1.1, 0.4, 9);
    b.box(0.06, 1.2, 0.3, 0.8, 3.4, 0.2, 0x8a9070, 0, 0); b.box(0.06, 1.0, 0.3, -0.7, 3.6, -0.3, 0x8a9070, 0, 0); return b.geo(); })();
  G.cactus = (() => { const b = new Builder(); b.cyl(0.28, 0.32, 2.6, 7, 0, 1.3, 0, 0x4a7a3a); b.cyl(0.18, 0.2, 0.9, 6, 0.5, 1.5, 0, 0x4a7a3a, 0, 0, 0, 0, Math.PI / 2); b.cyl(0.18, 0.18, 1.0, 6, 0.85, 2.0, 0, 0x4a7a3a);
    b.cyl(0.16, 0.18, 0.7, 6, -0.45, 1.1, 0, 0x4a7a3a, 0, 0, 0, 0, Math.PI / 2); b.cyl(0.16, 0.16, 0.8, 6, -0.75, 1.5, 0, 0x4a7a3a); return b.geo(); })();
  G.fence = (() => { const b = new Builder(); for (const x of [-1.2, 0, 1.2]) b.box(0.12, 1.0, 0.12, x, 0.5, 0, 0x5a4430);
    b.box(2.5, 0.1, 0.06, 0, 0.75, 0, 0x6a5038); b.box(2.5, 0.1, 0.06, 0, 0.4, 0, 0x6a5038); return b.geo(); })();
  G.wall = (() => { const b = new Builder(); b.ico(0.5, 0, -0.8, 0.35, 0, 0x8a8478, 0, 1.2, 0.8, 0.9, 0.3, 2); b.ico(0.5, 0, 0.2, 0.35, 0, 0x7a766c, 0, 1.3, 0.8, 0.9, 0.3, 5); b.ico(0.45, 0, 1.0, 0.35, 0, 0x8a8478, 0, 1.0, 0.8, 0.9, 0.3, 8);
    b.ico(0.4, 0, -0.3, 0.85, 0, 0x8a8478, 0, 1.2, 0.7, 0.8, 0.3, 4); b.ico(0.4, 0, 0.6, 0.85, 0, 0x7a766c, 0, 1.1, 0.7, 0.8, 0.3, 9); return b.geo(); })();
  G.boulder = (() => { const b = new Builder(); b.ico(1.2, 1, 0, 0.6, 0, 0x8a7a68, 0, 1.3, 0.8, 1.1, 0.35, 13); b.ico(0.7, 1, 1.0, 0.4, 0.4, 0x7a6a5a, 0, 1, 0.8, 1, 0.35, 17); return b.geo(); })();
  G.silver = (() => { const b = new Builder(); b.ico(1.4, 1, 0, 0.6, 0, 0x6a6460, 0, 1.4, 0.7, 1.2, 0.4, 3); b.ico(0.9, 1, 1.1, 0.5, 0.6, 0x5a5652, 0, 1, 0.9, 1, 0.4, 6);
    for (let i = 0; i < 7; i++) b.ico(0.22, 0, Math.cos(i * 1.3) * 1.1, 0.9 + (i % 3) * 0.2, Math.sin(i * 1.3) * 0.9, 0xd8dce8, 5); return b.geo(); })();
  G.glass = (() => { const b = new Builder(); b.ico(0.9, 0, 0, 0.3, 0, 0x4a4050, 0, 1.4, 0.5, 1.2, 0.4, 3);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; b.cone(0.25 + (i % 2) * 0.12, 1.4 + (i % 3) * 0.6, 5, Math.cos(a) * 0.6, 1.0, Math.sin(a) * 0.6, 0x9ff0ff, 3, 0, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
    b.cone(0.4, 2.4, 5, 0, 1.4, 0, 0xc8a0ff, 3); return b.geo(); })();
  G.cow = (() => { const b = new Builder(); b.box(0.55, 0.55, 1.2, 0, 0.75, 0, 0x6a4a32); b.box(0.35, 0.35, 0.45, 0, 0.85, 0.75, 0x5a3a26);
    for (const [x, z] of [[-0.18, 0.4], [0.18, 0.4], [-0.18, -0.4], [0.18, -0.4]]) b.box(0.12, 0.5, 0.12, x, 0.25, z, 0x3a2a1e);
    b.box(0.5, 0.06, 0.06, 0, 1.05, 0.85, 0xd8ccb0); return b.geo(); })();
  G.bison = (() => { const b = new Builder(); b.box(0.7, 0.75, 1.3, 0, 0.85, 0, 0x4a3020); b.box(0.8, 0.85, 0.6, 0, 1.0, 0.45, 0x3a2418); b.box(0.4, 0.4, 0.4, 0, 0.75, 0.95, 0x2a1a10);
    for (const [x, z] of [[-0.22, 0.4], [0.22, 0.4], [-0.22, -0.45], [0.22, -0.45]]) b.box(0.14, 0.5, 0.14, x, 0.25, z, 0x2a1a10); return b.geo(); })();
  G.grass = (() => { const g = new THREE.BufferGeometry(); const P = [], N = [], C = [], A = [], L = [];
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; const cx = Math.cos(a) * 0.35, cz = Math.sin(a) * 0.35;
      const v = [[-cx, 0, -cz], [cx, 0, cz], [cx * 0.6, 0.7, cz * 0.6], [-cx, 0, -cz], [cx * 0.6, 0.7, cz * 0.6], [-cx * 0.6, 0.7, -cz * 0.6]];
      for (const p of v) { P.push(...p); N.push(0, 1, 0); const t = p[1] / 0.7; C.push(0.6 + t * 0.4, 0.6 + t * 0.4, 0.6 + t * 0.4); A.push(0); L.push(0); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 1)); g.setAttribute('aLimb', new THREE.Float32BufferAttribute(L, 1)); return g; })();
  G.crater = (() => { const g = new THREE.CircleGeometry(1, 12); g.rotateX(-Math.PI / 2); return g; })();
  // 2.4 battlefield cover. Rifle pit: a shallow scrape with a crescent of thrown-up red earth and a log rail on the side
  // facing the enemy (+x), sandbag-like clods along it. Shell crater: a scorched bowl with a broken rim of thrown dirt.
  // Fallen log: a trunk lying along x with a splintered stump end and a broken branch.
  G.pit = (() => { const b = new Builder();
    b.cyl(1.05, 0.85, 0.08, 9, -0.15, 0.01, 0, 0x3a2a1c);                          // trampled floor of the scrape
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; const x = Math.cos(a) * 0.95, z = Math.sin(a) * 1.0;
      b.ico(0.42, 0, x, 0.2, z, i % 2 ? 0x8a4a2c : 0x7a4026, 0, 0.9, 0.55, 1.15, 0.35, 3 + i); }   // thrown-up earth, red clay
    b.cyl(0.11, 0.12, 2.1, 6, 1.05, 0.46, 0, 0x5a4030, 0, 0, Math.PI / 2, 0, 0);      // head log along the parapet
    for (let i = 0; i < 4; i++) b.box(0.32, 0.18, 0.42, 0.78 + (i % 2) * 0.05, 0.42, -0.75 + i * 0.5, 0x8a7a5a, 0, 0, 0, (i % 2) * 0.3, 0); // sacks
    return b.geo(); })();
  G.craterRim = (() => { const b = new Builder();
    b.cyl(1.25, 1.0, 0.06, 10, 0, 0.0, 0, 0x1e1812);                               // scorched bowl
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + (i % 2) * 0.2; b.ico(0.42 + (i % 3) * 0.08, 0, Math.cos(a) * 1.35, 0.1, Math.sin(a) * 1.35, i % 2 ? 0x5a4632 : 0x6a523a, 0, 1.15, 0.45, 0.9, 0.35, 11 + i); }
    return b.geo(); })();
  G.log = (() => { const b = new Builder();
    b.cyl(0.26, 0.32, 4.0, 7, 0, 0.3, 0, 0x4e3a28, 0, 0, 0, 0, Math.PI / 2);           // trunk along x
    b.cyl(0.33, 0.33, 0.05, 7, 2.02, 0.3, 0, 0xb08a5a, 0, 0, 0, 0, Math.PI / 2);       // fresh-cut light end
    b.cone(0.3, 0.7, 6, -2.25, 0.32, 0, 0xa07a4a, 0, 0, 0, 0, Math.PI / 2);          // splintered stump end
    b.cyl(0.07, 0.1, 1.1, 5, 0.6, 0.55, 0.35, 0x4e3a28, 0, 0, 0.8, 0, 0.5);           // broken branch
    b.ico(0.45, 0, -1.2, 0.55, 0.15, 0x3e4a26, 0, 1.2, 0.6, 1, 0.35, 21);             // a clump of torn foliage
    return b.geo(); })();
  return G;
}

// ---------- Blender buildings (art/buildings: base set, faction versions, scaffold, rubble; 3 LODs each) ----------
// Decoded once per page load; each Renderer clones what it needs (clones get their own per-instance attributes).
let _bCache = null, _tCache = null;
function decodePack(META, DATA) {
  const bin = atob(DATA); const z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  const raw = unzlibSync(z); const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const out = {};
  for (const name in META) {
    const M = META[name];
    out[name] = M.lods.map((L) => {
      const P = new Int16Array(buf, L.p, L.n * 3), C = new Uint8Array(buf, L.c, L.n * 3), A = new Uint8Array(buf, L.a, L.n), I = new Uint16Array(buf, L.i, L.ni);
      const pos = new Float32Array(L.n * 3), col = new Float32Array(L.n * 3);
      for (let i = 0; i < L.n * 3; i++) { pos[i] = P[i] * M.s; const c = C[i] / 255; col[i] = c * c; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(A), 1));
      g.setAttribute('aLimb', new THREE.BufferAttribute(new Float32Array(L.n), 1));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1));
      g.computeVertexNormals(); // flat-shaded material ignores these; the shadow pass's normal bias uses them
      g.computeBoundingSphere();
      g.userData = { tris: L.t, bbox: M.bbox };
      return g;
    });
  }
  return out;
}
export function makeBlenderBuildingGeos() { return _bCache || (_bCache = decodePack(BUILDING_META, BUILDING_DATA)); }
// ---------- Blender trees (art/trees, 2.3): Southern species and blighted snags, 3 LODs each ----------
export function makeBlenderTreeGeos() { return _tCache || (_tCache = decodePack(TREE_META, TREE_DATA)); }

// ---------- Union infantryman (2.5): Mr. Pena's model on his 24-joint rig, GPU-skinned from a bone texture ----------
// Per LOD: bind-pose positions, normals, uv, 4 joints and weights (aJ, aW), plus the rifle and spade (joints 24 and 25,
// vertex coloured; aPart 5 marks prop vertices so the shader skips the texture there). Decoded once per page load.
let _uCache = null;
export function makeUnionGeos() {
  if (_uCache) return _uCache;
  const bin = atob(UNION_DATA); const z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  const raw = unzlibSync(z); const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const props = makeUnionProps(), pv = props.bone.length;
  _uCache = UNION_META.lods.map((L) => {
    const P = new Int16Array(buf, L.p, L.n * 3), N = new Int8Array(buf, L.nr, L.n * 3), U = new Uint16Array(buf, L.u, L.n * 2), Jn = new Uint8Array(buf, L.j, L.n * 4), Wn = new Uint8Array(buf, L.w, L.n * 4), I = new Uint16Array(buf, L.i, L.ni);
    const n = L.n + pv;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1), part = new Float32Array(n), limb = new Float32Array(n);
    const aj = new Float32Array(n * 4), aw = new Float32Array(n * 4);
    for (let i = 0; i < L.n * 3; i++) { pos[i] = P[i] / 10000; nrm[i] = N[i] / 127; }
    for (let i = 0; i < L.n * 2; i++) uv[i] = U[i] / 65535;
    for (let i = 0; i < L.n * 4; i++) { aj[i] = Jn[i]; aw[i] = Wn[i] / 255; }
    if (L.c) { const Cl = new Uint8Array(buf, L.c, L.n * 3); for (let i = 0; i < L.n * 3; i++) { const c = Cl[i] / 255; col[i] = c * c; } part.fill(5, 0, L.n); } // far LOD: baked colours, no texture
    for (let k = 0; k < pv; k++) { const i = L.n + k;
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = props.pos[k * 3 + c]; nrm[i * 3 + c] = props.nrm[k * 3 + c]; col[i * 3 + c] = props.col[k * 3 + c]; }
      part[i] = 5; aj[i * 4] = props.bone[k]; aw[i * 4] = 1; }
    const idx = new Uint16Array(I.length + pv); idx.set(I); for (let k = 0; k < pv; k++) idx[I.length + k] = L.n + k;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); g.setAttribute('aLimb', new THREE.BufferAttribute(limb, 1));
    g.setAttribute('aJ', new THREE.BufferAttribute(aj, 4)); g.setAttribute('aW', new THREE.BufferAttribute(aw, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.6); // covers every pose, lying down included
    g.userData.tris = idx.length / 3; g.userData.skinned = true;
    return g;
  });
  return _uCache;
}
export const UNION_TEX_URI = UNION_TEX;

// ---------- Worker figures (4.1): Mr. Pena's workers on the same 24-joint rig, GPU-skinned like the Union infantryman ----------
// One set of three LODs per figure (woman in a headwrap, Irishman in a brown cap, and any figure added later in
// tools/pack_workers.mjs). Tools and the load are joints 24-29 (aPart 5: vertex coloured, no texture). His headgear is
// marked team colour: aPart 1 on the textured LODs (instance colour times the texture), aPart 6 on the far LOD (no texture);
// the upper clothing takes a lighter tint: aPart 7 (textured) and 8 (far LOD).
let _wCache = null;
export function makeWorkerGeos() {
  if (_wCache) return _wCache;
  const bin = atob(WORKER_DATA); const z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  const raw = unzlibSync(z); const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const props = makeWorkerProps(), pv = props.bone.length;
  _wCache = {};
  for (const F of WORKER_META.figs) {
    _wCache[F.key] = F.lods.map((L) => {
      const P = new Int16Array(buf, L.p, L.n * 3), N = new Int8Array(buf, L.nr, L.n * 3), U = new Uint16Array(buf, L.u, L.n * 2), Jn = new Uint8Array(buf, L.j, L.n * 4), Wn = new Uint8Array(buf, L.w, L.n * 4), I = new Uint16Array(buf, L.i, L.ni), TM = new Uint8Array(buf, L.m, L.n);
      const n = L.n + pv;
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1), part = new Float32Array(n), limb = new Float32Array(n);
      const aj = new Float32Array(n * 4), aw = new Float32Array(n * 4);
      for (let i = 0; i < L.n * 3; i++) { pos[i] = P[i] / 10000; nrm[i] = N[i] / 127; }
      for (let i = 0; i < L.n * 2; i++) uv[i] = U[i] / 65535;
      for (let i = 0; i < L.n * 4; i++) { aj[i] = Jn[i]; aw[i] = Wn[i] / 255; }
      if (L.c) { const Cl = new Uint8Array(buf, L.c, L.n * 3); for (let i = 0; i < L.n * 3; i++) { const c = Cl[i] / 255; col[i] = c * c; } part.fill(5, 0, L.n); }
      const ts = F.tint || 0.42; // clothing tint strength (stronger for a bareheaded figure, whose clothing is all the team colour he shows)
      for (let i = 0; i < L.n; i++) if (TM[i] === 2) { if (L.c) part[i] = 8 + ts; else { part[i] = 7; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ts; } } // upper clothing: a lighter team tint
      else if (TM[i]) { // headgear: team colour, keeping the texture's (or the baked colour's) shading
        if (L.c) { const lum = col[i * 3] * 0.3 + col[i * 3 + 1] * 0.55 + col[i * 3 + 2] * 0.15; part[i] = 6; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.min(1, lum * 2.2); }
        else { part[i] = 1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1.9; } }
      for (let k = 0; k < pv; k++) { const i = L.n + k;
        for (let c = 0; c < 3; c++) { pos[i * 3 + c] = props.pos[k * 3 + c]; nrm[i * 3 + c] = props.nrm[k * 3 + c]; col[i * 3 + c] = props.col[k * 3 + c]; }
        part[i] = 5; limb[i] = props.limb[k]; aj[i * 4] = props.bone[k]; aw[i * 4] = 1; }
      const idx = new Uint16Array(I.length + pv); idx.set(I); for (let k = 0; k < pv; k++) idx[I.length + k] = L.n + k;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); g.setAttribute('aLimb', new THREE.BufferAttribute(limb, 1));
      g.setAttribute('aJ', new THREE.BufferAttribute(aj, 4)); g.setAttribute('aW', new THREE.BufferAttribute(aw, 4));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.6);
      g.userData.tris = idx.length / 3; g.userData.skinned = true;
      return g;
    });
  }
  return _wCache;
}
export const WORKER_FIGS = WORKER_META.figs.map(f => f.key);
export const WORKER_TEX_URI = WORKER_TEX;
