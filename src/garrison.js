// Garrisons (2.7): where men stand inside a building, which way each post faces and what it is worth in a fight.
// Posts are in building-local coords (x right, z front = the door or gate), matching the Blender models in
// art/buildings/scripts/works.py. Each post holds one man.
// Defilade-style: a man fires only from a post that faces his target, and only men at posts facing the shooter can be
// hit by rifle fire. Shells bursting outside a roofed room or a bombproof do little; the open fire step and platform
// take the blast.
import { INTERIORS, MODEL_KEYS } from './interiors.js';
import { BUILDINGS } from './data.js';
export const POST_KIND = {
  // arc: cos of the half-angle a post covers (fires into, and can be hit from). hit: chance to be hit compared with a
  // man in the open. blast: share of shell splash that reaches him. minR: closest he can fire (a fire step cannot
  // depress onto men at the foot of its own rampart: the bastions sweep that ground). brace: aim at a fixed rest.
  loop:    { arc: 0.5,  hit: 0.22, blast: 0.25, fire: true,  brace: 1.12, minR: 0, range: 1,   name: 'loophole' },
  parapet: { arc: 0.42, hit: 0.36, blast: 0.8,  fire: true,  brace: 1.1,  minR: 5, range: 1,   name: 'fire step' },
  bastion: { arc: -0.7, hit: 0.36, blast: 0.8,  fire: true,  brace: 1.1,  minR: 0, range: 1,   name: 'bastion' },
  top:     { arc: -1,   hit: 0.4,  blast: 1.0,  fire: true,  brace: 1.0,  minR: 0, range: 1.3, sight: 1.5, name: 'platform' },
  shelter: { arc: 2,    hit: 0,    blast: 0,    fire: false, brace: 1,    minR: 0, range: 0,   name: 'bombproof' },
  // 2.8 interiors. Windows are wider than loopholes and the walls are boards or brick, not logs: easier to hit and
  // shells come through. Upper floors see and reach further and fire down; a belfry or signal platform sees all round.
  window:   { arc: 0.45, hit: 0.3,  blast: 0.5,  fire: true, brace: 1.08, minR: 0, range: 1,    name: 'window' },
  upper:    { arc: 0.45, hit: 0.3,  blast: 0.6,  fire: true, brace: 1.08, minR: 3, range: 1.1,  sight: 1.25, name: 'upper window' },
  belfry:   { arc: -1,   hit: 0.32, blast: 0.9,  fire: true, brace: 1.05, minR: 4, range: 1.3,  sight: 1.6, name: 'belfry' },
  palisade: { arc: 0.45, hit: 0.26, blast: 0.55, fire: true, brace: 1.1,  minR: 3, range: 1,    name: 'walkway loophole' },
  embrasure:{ arc: 0.6,  hit: 0.18, blast: 0.3,  fire: true, brace: 1.15, minR: 6, range: 1.05, name: 'embrasure' },
  signal:   { arc: -1,   hit: 0.45, blast: 1.0,  fire: true, brace: 1.0,  minR: 6, range: 1.35, sight: 1.8, name: 'signal platform' },
};
for (const k in POST_KIND) POST_KIND[k].high = (POST_KIND[k].sight || 1) > 1;
export const GAR_ROLES = new Set(['line', 'sharp', 'healer', 'root', 'elder', 'elite']);
export const GUN_ROLES = new Set(['art', 'elite']);           // 2.8: who can man an embrasure
// can a man of this role stand at post p? (an embrasure lists its roles; every other post takes infantry)
export const allows = (p, role) => p.only ? p.only.includes(role) : GAR_ROLES.has(role);
export const REPOST_TIME = 1.3;   // seconds a man spends moving to another post (he cannot fire meanwhile)
export const POST_EVERY = 2;      // the garrison re-posts toward the threat at most this often
export const SHELL_NEAR = 26;     // under shellfire with no enemy infantry this close, men go to roofed posts and the bombproof
export const SPILL = 0.07;        // each time a building loses this share of its health, one man inside is hurt
export const SPILL_DMG = 28;
export const EJECT_DMG = 0.25;    // share of health a man loses when his building falls on him
export const MAG_HP = 0.35, MAG_CHANCE = 0.12, MAG_DMG = 0.2, MAG_MEN = 40; // fort powder magazine
export const SENTRY_DMG = 7;      // an empty watchtower's two sentries

const S2 = Math.SQRT1_2;
function faceBasis(k) { const a = k * Math.PI / 2; return { nx: Math.sin(a), nz: Math.cos(a), tx: Math.cos(a), tz: -Math.sin(a) }; }

function towerPosts() {
  const P = [];
  const loops = { 0: [-1.15, 1.15], 1: [-0.75, 0.75], 2: [-0.75, 0.75], 3: [-0.75, 0.75] };
  for (let k = 0; k < 4; k++) {
    const f = faceBasis(k);
    for (const u of loops[k]) P.push({ x: f.nx * 1.55 + f.tx * u, z: f.nz * 1.55 + f.tz * u, y: 0.3, dx: f.nx, dz: f.nz, kind: 'loop', sec: 0, face: k });
  }
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) P.push({ x: sx * 0.85, z: sz * 0.85, y: 5.72, dx: sx * S2, dz: sz * S2, kind: 'top', sec: 1 });
  return P;
}
function fortPosts(d, y, bastionY, bastionBlast) {
  const P = [];
  for (let k = 0; k < 4; k++) {
    const f = faceBasis(k);
    const us = k === 0 ? [-2.6, -1.6, 1.6, 2.6] : [-2.4, -1.2, 0, 1.2, 2.4];
    for (const u of us) P.push({ x: f.nx * d + f.tx * u, z: f.nz * d + f.tz * u, y, dx: f.nx, dz: f.nz, kind: 'parapet', sec: 0, face: k });
  }
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    P.push({ x: sx * 4.65, z: sz * 3.8, y: bastionY, dx: sx * S2, dz: sz * S2, kind: 'bastion', sec: 1, blast: bastionBlast });
    P.push({ x: sx * 3.8, z: sz * 4.65, y: bastionY, dx: sx * S2, dz: sz * S2, kind: 'bastion', sec: 1, blast: bastionBlast });
  }
  for (const z of [-1.8, -1.2, -0.6]) for (const x of [-1.05, -0.35, 0.35, 1.05]) P.push({ x, z, y: 0.1, dx: 0, dz: 1, kind: 'shelter', sec: 2 });
  return P;
}
// keyed by building model (BUILDING type, or type_factionlook when the kit has a faction version)
export const GARRISON = {
  ...INTERIORS,
  tower: { posts: towerPosts(), door: { x: 0, z: 2.9 }, secs: ['Ground floor', 'Platform'] },
  fort: { posts: fortPosts(3.3, 0.64, 1.95), door: { x: 0, z: 5.9 }, secs: ['Fire step', 'Bastions', 'Bombproof'], magazine: true },
  fort_union: { posts: fortPosts(3.6, 0.96, 1.25, 0.3), door: { x: 0, z: 5.6 }, secs: ['Walkway', 'Blockhouses', 'Headquarters'], magazine: true },
};
// 2.8: the model a building is drawn with (faction version when the kit has one; Mission 1 seats are plantation houses).
// Its interior goes with the model: a Comanche Great Camp of tents has none, a brick Town Hall has two floors and a cellar.
const MODELS = new Set(MODEL_KEYS);
// a Free Play power that borrows two kits (same list as render.js): its posts must match the model that is drawn
export const LOOK_ALIAS = { alliance: ['cherokee', 'comanche'] };
export function modelKey(type, look, plantation, mst) {
  if (type === 'monument') return MODELS.has('monument_' + mst) ? 'monument_' + mst : type; // 3.9: each state's own
  if (plantation && type === 'townhall' && MODELS.has('townhall_plantation')) return 'townhall_plantation';
  for (const k of LOOK_ALIAS[look] || [look]) if (MODELS.has(type + '_' + k)) return type + '_' + k;
  return type;
}
export function garKey(type, look, plantation, mst) { const k = modelKey(type, look, plantation, mst); return GARRISON[k] ? k : null; }
// every building type that some model of it can garrison
for (const t in BUILDINGS) BUILDINGS[t].garrison = Object.keys(GARRISON).some(k => k === t || k.startsWith(t + '_'));
export const GUN_POSTS = (d) => d.posts.some(p => p.only);
// building-local -> world (same turn as the renderer: local +x goes to (cos rot, -sin rot))
export function toWorld(b, lx, lz) { const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0); return { x: b.x + c * lx + s * lz, z: b.z - s * lx + c * lz }; }
export function postWorld(b, p) {
  const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
  return { x: b.x + c * p.x + s * p.z, z: b.z - s * p.x + c * p.z, dx: c * p.dx + s * p.dz, dz: -s * p.dx + c * p.dz, y: p.y };
}
export const kindOf = (p) => POST_KIND[p.kind];
export const blastOf = (p) => p.blast ?? POST_KIND[p.kind].blast;
