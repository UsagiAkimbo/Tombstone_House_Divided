// Union infantryman clips (2.5): keyframed procedural animation on Mr. Pena's 24-joint rig, built from code when the
// page loads (a few milliseconds) and baked into a bone texture for instanced GPU skinning. Nothing here is stored as data:
// change a pose below, rebuild, done. tools/export_union_glb.mjs writes the same clips into a GLB for Blender or Unity.
//
// Space: game units, the model is 1.4 tall (the instance scale makes it 1.9), +Y up, +Z forward, +X is his left.
// Body rotations are Euler degrees in each joint's parent frame (rest axes): +X pitches the top forward (a leg pointing
// down swings back), +Y turns to his left, +Z leans to his right. The arms are solved by two-bone IK to hand targets.
// The rifle (Springfield-pattern rifle musket) and the spade are two extra joints, posed in the hips, chest or root frame,
// or with the butt in the shoulder ('sh').
import * as THREE from 'three';

export const FPS = 30;
const J = { Hips: 0, Spine02: 1, Spine01: 2, Spine: 3, neck: 4, Head: 5, LShoulder: 8, LArm: 9, LFore: 10, LHand: 11, RShoulder: 12, RArm: 13, RFore: 14, RHand: 15, LUp: 16, LLeg: 17, LFoot: 18, LToe: 19, RUp: 20, RLeg: 21, RFoot: 22, RToe: 23 };
export const RIFLE = 24, SPADE = 25, NBONES = 26;
// Rifle local frame: origin at the wrist of the stock (where the firing hand grips), +Z to the muzzle, +Y the sights.
export const RIFLE_PTS = { wrist: 0, fore: 0.27, band: 0.47, upper: 0.6, muzzle: 0.86, butt: -0.25 };
const D2R = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const qE = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D2R, y * D2R, z * D2R, 'YXZ'));
const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;
const S = Math.sin, C = Math.cos, TAU = Math.PI * 2;

// ---------------- the clips ----------------
// Each clip is a function of time (s) that returns a pose key, or {k0, k1, u} to blend two keys.
// A key: { b: body numbers, rifle: {f, p, r}, rh, lh: hand targets, spade?: {f, p, r} }
//   hand target: {f:'rifle'|'spade', z, o:[x,y,z] wrist offset in the prop frame} or {f:'hip'|'chest', p:[x,y,z]}
const BODY0 = { hx: 0, hy: 0, hz: 0, hp: 0, hyaw: 0, hr: 0, sp: 0, sy: 0, sr: 0, np: 0, ny: 0, nr: 0,
  lh: 0, lk: 0, la: 0, lab: 0, rh: 0, rk: 0, ra: 0, rab: 0, lpole: 0, rpole: 0, lclav: 0, rclav: 0 };
const B = (o) => Object.assign({}, BODY0, o);
const RW = [-0.028, -0.03, -0.05];  // right wrist offset from a grip on the rifle (rifle frame: on his right, below, behind)
const LW = [0.03, -0.035, -0.02];   // left wrist offset under the forestock
const rG = (z = 0, o = RW) => ({ f: 'rifle', z, o });
const lG = (z = RIFLE_PTS.fore, o = LW) => ({ f: 'rifle', z, o });
const hip = (x, y, z) => ({ f: 'hip', p: [x, y, z] });
const chest = (x, y, z) => ({ f: 'chest', p: [x, y, z] });

// walk legs: phase 0..1 is one full stride (left then right step)
function legs(b, ph, amp, kneeAmp, lean = 0) {
  for (const [side, off] of [['l', 0], ['r', 0.5]]) {
    const a = TAU * (ph + off), hipA = amp * S(a), swing = Math.max(0, C(a));
    const knee = 6 + kneeAmp * swing * swing + 10 * Math.max(0, -S(a)) * Math.max(0, -C(a));
    b[side + 'h'] = hipA + lean; b[side + 'k'] = knee; b[side + 'a'] = (hipA + lean - knee) * 0.75 + 6 * swing;
  }
}

const CLIPS = {
  // order arms: rifle upright by the right foot, weight shifting, looking about
  idle: { len: 4.8, loop: true, f: (t) => {
    const a = TAU * t / 4.8, sway = S(a), look = S(a * 2 + 1) * S(a);
    return { b: B({ hx: 0.012 * sway, hy: -0.004 + 0.003 * S(a * 2), hr: -2 * sway, sp: 1.5 + 1.2 * S(a * 2), sr: 1.5 * sway,
      ny: 14 * look, np: 3 + 2 * S(a * 3), lh: 2 + 2 * sway, rh: 1 - 2 * sway, lk: 3 + 3 * Math.max(0, -sway), rk: 3 + 3 * Math.max(0, sway), lab: 3, rab: 3 }),
      rifle: { f: 'hip', p: [-0.2, -0.5 - 0.004 * S(a * 2), 0.08], r: [88, 0, 8] },
      rh: rG(0.5, [-0.03, -0.012, -0.04]), lh: hip(0.205, -0.03, 0.02 + 0.01 * sway) };
  } },
  // quick time, right shoulder shift: rifle on the shoulder, hand under the butt, left arm swinging.
  // Driven by distance in the game: one cycle per 1.78 units walked (the old figures' stride).
  march: { len: 1.0, loop: true, f: (t) => {
    const b = B({ sp: 4, np: -3 }); const a = TAU * t; legs(b, t, 24, 52);
    b.hy = -0.016 + 0.014 * C(2 * a); b.hx = 0.012 * S(a); b.hyaw = 5 * S(a); b.sy = -7 * S(a); b.hr = 2.5 * S(a); b.ny = 3 * S(a);
    return { b, rifle: { f: 'chest', p: [-0.17, 0.07, 0.01], r: [131, 0, 0] }, rh: rG(RIFLE_PTS.butt + 0.03, [-0.02, -0.06, -0.03]),
      lh: hip(0.2, 0.01 + 0.03 * Math.abs(S(a)), 0.16 * S(a + Math.PI)) };
  } },
  // double quick when falling back: leaning in, rifle at the trail, arms pumping. One cycle per 2.6 units.
  run: { len: 1.0, loop: true, f: (t) => {
    const b = B({ sp: 14, np: -10 }); const a = TAU * t; legs(b, t, 34, 80, 6);
    b.hy = -0.05 + 0.03 * C(2 * a); b.hp = 4; b.hyaw = 7 * S(a); b.sy = -10 * S(a); b.hr = 3 * S(a);
    return { b, rifle: { f: 'hip', p: [-0.19, 0.02 + 0.02 * S(a), 0.1 + 0.12 * S(a)], r: [12 - 10 * S(a), 0, 82] }, rh: rG(0.03, [-0.012, 0.04, -0.03]),
      lh: chest(0.2, -0.16 + 0.07 * Math.max(0, S(a + Math.PI)), 0.08 + 0.2 * S(a + Math.PI)) };
  } },
  // standing aim: left foot forward, body bladed to the right, cheek on the stock, a little breathing sway
  aim: { len: 2.0, loop: true, f: (t) => {
    const a = TAU * t / 2;
    return { b: AIM_B({ sp: 6 + 0.8 * S(a) }), rifle: { f: 'sh', p: [0.03, 0.005 + 0.003 * S(a), 0.04], r: [1.5 + 0.6 * S(a), 0.6 * S(a * 2), 0] }, rh: rG(), lh: lG() };
  } },
  fire: { len: 0.4, loop: false, f: keyed([
    [0, AIM_K()], [0.05, AIM_K({ sp: 1, np: 10, hz: -0.025 }, { p: [0.03, 0.02, 0.0], r: [10, 1, 0] })],
    [0.16, AIM_K({ sp: 3, np: 12 }, { p: [0.03, 0.012, 0.02], r: [5, 0.5, 0] })], [0.4, AIM_K()]]) },
  // the loading drill at game speed: rifle down and upright, cartridge, bite, pour, ramrod twice, back up to aim
  reload: { len: 1.5, loop: false, f: keyed(reloadKeys(false)) },
  // kneeling behind cover: right knee down, rifle at the ready across the body
  kneel: { len: 4.0, loop: true, f: (t) => {
    const a = TAU * t / 4;
    return { b: KNEEL_B({ sp: 8 + 1.5 * S(a * 2), ny: 10 * S(a) * S(a * 2 + 1), np: 2 }), rifle: { f: 'chest', p: [-0.06, -0.12, 0.2], r: [42, 16, 30] }, rh: rG(), lh: lG(0.3) };
  } },
  kneelAim: { len: 2.0, loop: true, f: (t) => {
    const a = TAU * t / 2;
    return { b: KAIM_B({ sp: 4 + 0.7 * S(a) }), rifle: { f: 'sh', p: [0.03, 0.005 + 0.003 * S(a), 0.04], r: [1 + 0.5 * S(a), 0.5 * S(a * 2), 0] }, rh: rG(), lh: lG() };
  } },
  kneelFire: { len: 0.4, loop: false, f: keyed([
    [0, KAIM_K()], [0.05, KAIM_K({ sp: -1, np: 9 }, { p: [0.03, 0.02, 0.0], r: [9, 1, 0] })],
    [0.16, KAIM_K({ sp: 1, np: 10 }, { p: [0.03, 0.012, 0.02], r: [4, 0.5, 0] })], [0.4, KAIM_K()]]) },
  kneelReload: { len: 1.5, loop: false, f: keyed(reloadKeys(true)) },
  // pinned: flat on his belly, head down, rifle in front; shivers
  pinned: { len: 1.6, loop: true, f: (t) => {
    const a = TAU * t / 1.6, sh = 0.6 * S(a * 6) * S(a);
    return { b: PRONE_B({ np: -35 + 6 * S(a) + sh, ny: 6 * S(a * 0.5) }), rifle: { f: 'root', p: [-0.13, 0.05, 0.1], r: [0, 8, 90] },
      rh: rG(0.0, [-0.03, 0.03, -0.05]), lh: lG(0.14, [0.03, 0.03, -0.02]) };
  } },
  // digging the rifle pit: rifle slung on the back, spade: drive, lever, throw forward
  dig: { len: 1.2, loop: true, f: keyed(digKeys(), true) },
  // falling back, shot through
  death1: { len: 1.4, loop: false, f: keyed(deathKeys(1)) },
  // knees give out, crumples forward on his face
  death2: { len: 1.4, loop: false, f: keyed(deathKeys(2)) },
};
export const CLIP_NAMES = Object.keys(CLIPS);

function AIM_B(o) { return B(Object.assign({ hyaw: -28, sy: -14, sp: 6, np: 14, ny: 40, nr: 10, lh: 16, lk: 12, la: 2, lab: 4, rh: -10, rk: 6, ra: 4, rab: 8, rpole: 0.6, lpole: -0.2, hy: -0.02 }, o)); }
function AIM_K(bo = {}, ro = {}) { return { b: AIM_B(bo), rifle: Object.assign({ f: 'sh', p: [0.03, 0.005, 0.04], r: [1.5, 0, 0] }, ro), rh: rG(), lh: lG() }; }
function KNEEL_B(o) { return B(Object.assign({ hy: -0.355, hz: -0.03, lh: 84, lk: 90, la: 4, lab: 4, rh: -4, rk: 98, ra: -38, rab: 6, hyaw: -10, sy: -6 }, o)); }
function KAIM_B(o) { return KNEEL_B(Object.assign({ hyaw: -32, sy: -10, sp: 4, np: 14, ny: 40, nr: 10, rpole: 0.6, lpole: -0.4 }, o)); }
function KAIM_K(bo = {}, ro = {}) { return { b: KAIM_B(bo), rifle: Object.assign({ f: 'sh', p: [0.03, 0.005, 0.04], r: [1, 0, 0] }, ro), rh: rG(), lh: lG() }; }
function PRONE_B(o) { return B(Object.assign({ hy: -0.63, hz: -0.5, hp: 84, sp: 4, lh: -6, lk: 10, la: -50, lab: 9, rh: -4, rk: 14, ra: -50, rab: 7, lpole: 0.8, rpole: 0.8 }, o)); }

function reloadKeys(kneel) {
  const AK = kneel ? KAIM_K : AIM_K, BB = kneel ? KNEEL_B : B;
  const bo = kneel ? { sp: 10, np: 18, ny: -8 } : { sp: 8, np: 20, ny: -6, lh: 8, lk: 6, rh: -4, rk: 4, rab: 6, lab: 4, hyaw: -12 };
  // rifle upright in front: butt on the ground (standing) or by the left knee (kneeling), sights to the front
  const up = kneel ? { f: 'hip', p: [0.03, -0.15, 0.36], r: [80, 0, 180] } : { f: 'hip', p: [0.02, -0.5, 0.24], r: [84, 0, 180] };
  const lhold = lG(RIFLE_PTS.band, [0.03, -0.03, 0.0]);
  const muzzleY = kneel ? 0.7 : 0.35, draw = kneel ? 0.25 : 0.34; // muzzle height over the hips (approx.) for the ramrod hand
  const K = (rh, extra = {}) => ({ b: BB(Object.assign({}, bo, extra)), rifle: up, rh, lh: lhold });
  return [
    [0, AK()],
    [0.16, K(hip(-0.16, -0.02, -0.12))],                 // rifle down, hand to the cartridge box
    [0.3, K(chest(-0.05, 0.12, 0.13), { np: 6 })],       // tear the cartridge with his teeth
    [0.42, K(hip(0.0, muzzleY + 0.02, 0.27))],           // pour powder at the muzzle
    [0.55, K(hip(-0.02, muzzleY + draw, 0.26), { np: 2 })], // draw the ramrod
    [0.64, K(hip(0.0, muzzleY + 0.04, 0.26))],           // ram
    [0.72, K(hip(0.0, muzzleY + draw * 0.6, 0.26))],
    [0.8, K(hip(0.0, muzzleY + 0.04, 0.26))],            // ram again
    [0.9, K(hip(-0.04, muzzleY + draw - 0.04, 0.22))],          // return the rod
    [1.18, { b: BB(Object.assign({}, bo, { sp: 6 })), rifle: kneel ? { f: 'chest', p: [-0.06, -0.12, 0.2], r: [42, 16, 30] } : { f: 'chest', p: [-0.08, -0.12, 0.2], r: [40, 14, 30] }, rh: rG(), lh: lG(0.3) }], // up to the ready, cap
    [1.5, AK()],
  ];
}

function digKeys() {
  const rifle = { f: 'chest', p: [0.02, -0.02, -0.12], r: [62, 180, 25] }; // slung across the back, muzzle up over the left shoulder
  const rh = { f: 'spade', z: 0.0, o: [-0.0, 0.0, -0.05] }, lh = { f: 'spade', z: 0.42, o: [0.03, 0.0, -0.02] };
  const K = (b, sp) => ({ b: B(Object.assign({ lh: 10, lk: 14, rh: -6, rk: 10, ra: 2, lab: 6, rab: 8, lpole: 0.4, rpole: 0.6 }, b)), rifle, rh, lh, spade: { f: 'hip', p: sp.p, r: sp.r } });
  return [
    [0, K({ sp: 16, hy: -0.03, np: 4 }, { p: [-0.1, 0.22, 0.14], r: [-62, 4, 0] })],            // spade up, blade down
    [0.3, K({ sp: 34, hy: -0.1, lk: 34, rk: 30, lh: 24, np: 0 }, { p: [-0.04, -0.02, 0.32], r: [-70, 4, 0] })], // drive it in
    [0.55, K({ sp: 30, hy: -0.09, lk: 30, rk: 28, lh: 22 }, { p: [-0.12, 0.02, 0.18], r: [-38, 6, 0] })],     // lever
    [0.82, K({ sp: 14, hy: -0.04, sy: 18, np: 2 }, { p: [-0.12, 0.2, 0.12], r: [-12, 22, 0] })],             // throw forward
    [1.2, K({ sp: 16, hy: -0.03, np: 4 }, { p: [-0.1, 0.22, 0.14], r: [-62, 4, 0] })],
  ];
}

function deathKeys(v) {
  const stand = { f: 'hip', p: [-0.19, 0.02, 0.1], r: [12, 0, 82] }, rh = rG(0.03, [-0.012, 0.04, -0.03]);
  if (v === 1) return [
    [0, { b: B({ sp: 4 }), rifle: stand, rh, lh: chest(0.2, -0.2, 0.05) }],
    [0.12, { b: B({ sp: -16, np: -18, hz: -0.05, lh: 10, lk: 10, rh: -6 }), rifle: { f: 'hip', p: [-0.22, 0.12, 0.12], r: [40, 0, 70] }, rh, lh: chest(0.3, 0.1, 0.12) }],
    [0.42, { b: B({ hy: -0.3, hz: -0.14, hp: -24, sp: -12, np: -10, lh: 50, lk: 80, rh: 36, rk: 76, la: 10, ra: 10 }), rifle: { f: 'root', p: [-0.42, 0.25, 0.2], r: [30, 20, 100] }, rh: chest(-0.35, 0.18, 0.05), lh: chest(0.34, 0.12, 0.05) }],
    [0.8, { b: B({ hy: -0.62, hz: -0.42, hp: -82, sp: -4, np: 10, nr: 18, lh: 20, lk: 24, rh: 6, rk: 30, la: 30, ra: 30, lab: 12, rab: 10 }), rifle: { f: 'root', p: [-0.5, 0.025, 0.25], r: [0, 25, 90] }, rh: chest(-0.42, 0.06, 0.02), lh: chest(0.42, 0.12, -0.02) }],
    [1.0, { b: B({ hy: -0.655, hz: -0.44, hp: -88, sp: -2, np: 12, ny: 20, nr: 22, lh: 14, lk: 12, rh: 4, rk: 22, la: 34, ra: 36, lab: 12, rab: 10 }), rifle: { f: 'root', p: [-0.5, 0.025, 0.25], r: [0, 25, 90] }, rh: chest(-0.44, 0.03, 0.0), lh: chest(0.44, 0.06, -0.03) }],
    [1.4, { b: B({ hy: -0.655, hz: -0.44, hp: -88, sp: -2, np: 12, ny: 24, nr: 22, lh: 14, lk: 12, rh: 4, rk: 22, la: 34, ra: 36, lab: 12, rab: 10 }), rifle: { f: 'root', p: [-0.5, 0.025, 0.25], r: [0, 25, 90] }, rh: chest(-0.44, 0.03, 0.0), lh: chest(0.44, 0.06, -0.03) }],
  ];
  return [
    [0, { b: B({ sp: 4 }), rifle: stand, rh, lh: chest(0.2, -0.2, 0.05) }],
    [0.15, { b: B({ sp: 26, np: 20, hy: -0.06, lk: 20, rk: 24, lh: 10, rh: 12 }), rifle: { f: 'hip', p: [-0.2, 0.0, 0.2], r: [-10, 0, 80] }, rh, lh: chest(0.08, -0.15, 0.2) }],
    [0.5, { b: B({ hy: -0.36, hz: 0.02, sp: 30, np: 24, lh: 80, lk: 100, la: -30, rh: 70, rk: 105, ra: -30 }), rifle: { f: 'root', p: [-0.3, 0.06, 0.45], r: [0, 10, 90] }, rh: chest(-0.2, -0.2, 0.25), lh: chest(0.2, -0.22, 0.25) }],
    [0.85, { b: B({ hy: -0.62, hz: 0.5, hp: 82, sp: 6, np: -10, ny: -30, lh: -4, lk: 20, la: -50, rh: 0, rk: 30, ra: -50, lab: 10, rab: 8, lpole: 0.8, rpole: 0.8 }), rifle: { f: 'root', p: [-0.4, 0.025, 0.9], r: [0, -15, 90] }, rh: chest(-0.42, 0.12, 0.12), lh: chest(0.36, 0.2, 0.1) }],
    [1.4, { b: B({ hy: -0.64, hz: 0.52, hp: 86, sp: 4, np: -8, ny: -40, lh: -6, lk: 22, la: -52, rh: -2, rk: 32, ra: -52, lab: 10, rab: 8, lpole: 0.8, rpole: 0.8 }), rifle: { f: 'root', p: [-0.4, 0.025, 0.9], r: [0, -15, 90] }, rh: chest(-0.44, 0.1, 0.1), lh: chest(0.38, 0.18, 0.08) }],
  ];
}

// keyframes: [time, key] with eased interpolation (loop: the last key equals the first)
function keyed(list) {
  return (t) => {
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (t <= list[i][0]) { const [t0, k0] = list[i - 1], [t1, k1] = list[i]; return { k0, k1, u: smooth((t - t0) / (t1 - t0)) }; }
    return list[list.length - 1][1];
  };
}

// ---------------- solver ----------------
export function makeUnionRig(meta) {
  const rest = meta.rig.rest.map(p => V(...p)), parent = meta.rig.parent;
  const len = (a, b) => rest[a].distanceTo(rest[b]);
  return { rest, parent, upL: len(J.LArm, J.LFore), foL: len(J.LFore, J.LHand), upR: len(J.RArm, J.RFore), foR: len(J.RFore, J.RHand) };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = V(), _v2 = V();
const frameBasis = (d, side) => { const e1 = d.clone().normalize(); const e2 = side.clone().addScaledVector(e1, -side.dot(e1)); if (e2.lengthSq() < 1e-8) e2.set(0, 0, -1).addScaledVector(e1, -e1.z); e2.normalize(); const e3 = V().crossVectors(e1, e2); return new THREE.Matrix4().makeBasis(e1, e2, e3); };
const rotBetweenFrames = (rest, posed) => new THREE.Quaternion().setFromRotationMatrix(posed.clone().multiply(rest.clone().transpose()));

// Evaluate one pose. Returns { p: joint heads, c: joint rotations (character space), prop: {rifle, spade} transforms, err }.
export function solvePose(rig, pose) {
  const single = !pose.k0, k0 = single ? pose : pose.k0, k1 = single ? pose : pose.k1, u = single ? 0 : pose.u;
  const b = {}; for (const k in BODY0) b[k] = lerp(k0.b[k] ?? 0, k1.b[k] ?? 0, u);
  const n = rig.rest.length, P = new Array(n), Q = new Array(n), R = rig.rest;
  const local = new Array(n).fill(null);
  local[J.Hips] = qE(b.hp, b.hyaw, b.hr);
  local[J.Spine02] = qE(b.sp * 0.3, b.sy * 0.3, b.sr * 0.3); local[J.Spine01] = qE(b.sp * 0.35, b.sy * 0.35, b.sr * 0.35); local[J.Spine] = qE(b.sp * 0.35, b.sy * 0.35, b.sr * 0.35);
  local[J.neck] = qE(b.np * 0.4, b.ny * 0.4, b.nr * 0.4); local[J.Head] = qE(b.np * 0.6, b.ny * 0.6, b.nr * 0.6);
  local[J.LShoulder] = qE(0, 0, b.lclav); local[J.RShoulder] = qE(0, 0, -b.rclav);
  local[J.LUp] = qE(-b.lh, 0, b.lab); local[J.LLeg] = qE(b.lk, 0, 0); local[J.LFoot] = qE(b.la, 0, 0);
  local[J.RUp] = qE(-b.rh, 0, -b.rab); local[J.RLeg] = qE(b.rk, 0, 0); local[J.RFoot] = qE(b.ra, 0, 0);
  const fk = (j) => { const pa = rig.parent[j];
    if (pa < 0) { P[j] = R[j].clone().add(V(b.hx, b.hy, b.hz)); Q[j] = local[j].clone(); return; }
    P[j] = P[pa].clone().add(R[j].clone().sub(R[pa]).applyQuaternion(Q[pa])); Q[j] = Q[pa].clone().multiply(local[j] || _q.identity()); };
  // body first (everything but the arms below the clavicles)
  for (let j = 0; j < n; j++) if (!(j >= J.LArm && j <= J.LHand) && !(j >= J.RArm && j <= J.RHand)) fk(j);
  const frame = (f) => f === 'chest' ? { p: P[J.Spine].clone().sub(R[J.Spine]), q: Q[J.Spine], o: R[J.Spine] } : f === 'root' ? { p: V(), q: new THREE.Quaternion(), o: V() } : { p: P[J.Hips].clone(), q: Q[J.Hips], o: V() };
  // a point given in a frame: hips frame = offset from the posed hips; chest frame = rest-space offset from the posed Spine
  const inFrame = (f, p) => { const F = frame(f); if (f === 'chest') return P[J.Spine].clone().add(V(...p).applyQuaternion(F.q)); if (f === 'root') return V(...p); return F.p.clone().add(V(...p).applyQuaternion(F.q)); };
  const propT = (spec) => { // -> {p, q}
    if (!spec) return null;
    const q = qE(-spec.r[0], spec.r[1], spec.r[2]);
    if (spec.f === 'sh') { // butt in the right shoulder pocket: the butt point sits at the shoulder joint plus an offset (character space)
      const sh = P[J.RShoulder].clone().add(R[J.RArm].clone().sub(R[J.RShoulder]).applyQuaternion(Q[J.RShoulder]));
      const butt = sh.add(V(...spec.p)); return { p: butt.sub(V(0, 0, RIFLE_PTS.butt).applyQuaternion(q)), q };
    }
    if (spec.f === 'chest') { const qq = Q[J.Spine].clone().multiply(q); return { p: inFrame('chest', spec.p), q: qq }; }
    if (spec.f === 'root') return { p: V(...spec.p), q };
    return { p: inFrame('hip', spec.p), q: Q[J.Hips].clone().multiply(q) };
  };
  const blendT = (a, c) => { if (!a) return c; if (!c) return a; return { p: a.p.clone().lerp(c.p, u), q: a.q.clone().slerp(c.q, u) }; };
  const rifle = blendT(propT(k0.rifle), propT(k1.rifle));
  const s0 = propT(k0.spade), s1 = propT(k1.spade); const spade = s0 || s1 ? blendT(s0 || s1, s1 || s0) : null;
  const handPt = (h) => { if (h.f === 'rifle' || h.f === 'spade') { const T = h.f === 'rifle' ? rifle : spade; return T.p.clone().add(V(h.o[0], h.o[1], h.z + h.o[2]).applyQuaternion(T.q)); } return inFrame(h.f, h.p); };
  const err = [];
  // arms: two-bone IK from the posed clavicle to the hand target; elbow pole: out to the side and back, tunable
  const arm = (side) => {
    const L = side === 'l', a = L ? J.LArm : J.RArm, e = L ? J.LFore : J.RFore, h = L ? J.LHand : J.RHand, cl = L ? J.LShoulder : J.RShoulder;
    const ua = L ? rig.upL : rig.upR, fa = L ? rig.foL : rig.foR;
    const tgt = handPt(L ? k0.lh : k0.rh).lerp(handPt(L ? k1.lh : k1.rh), u);
    const Sp = P[cl].clone().add(R[a].clone().sub(R[cl]).applyQuaternion(Q[cl]));
    const d = tgt.clone().sub(Sp); let dist = d.length(); const reach = (ua + fa) * 0.999; const dir = d.clone().normalize();
    if (dist > reach) { err.push(dist - reach); dist = reach; }
    const along = (ua * ua - fa * fa + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, ua * ua - along * along));
    const pk = (L ? b.lpole : b.rpole) || 0;
    const pole = V(L ? 0.55 : -0.55, -0.35 + pk * 0.6, -0.8 + pk * 0.3).applyQuaternion(Q[J.Spine]);
    const side2 = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = Sp.clone().addScaledVector(dir, along).addScaledVector(side2, hh), W = Sp.clone().addScaledVector(dir, dist);
    const rU = R[e].clone().sub(R[a]), rF = R[h].clone().sub(R[e]), back = V(0, 0, -1);
    const hingeR = V().crossVectors(rU.clone().normalize(), back).normalize(), hinge = V().crossVectors(E.clone().sub(Sp).normalize(), side2).normalize();
    const restU = new THREE.Matrix4().makeBasis(rU.clone().normalize(), V().crossVectors(hingeR, rU.clone().normalize()), hingeR);
    const restF = new THREE.Matrix4().makeBasis(rF.clone().normalize(), V().crossVectors(hingeR, rF.clone().normalize()), hingeR);
    const dU = E.clone().sub(Sp).normalize(), dF = W.clone().sub(E).normalize();
    const posU = new THREE.Matrix4().makeBasis(dU, V().crossVectors(hinge, dU), hinge), posF = new THREE.Matrix4().makeBasis(dF, V().crossVectors(hinge, dF), hinge);
    P[a] = Sp; Q[a] = rotBetweenFrames(restU, posU); P[e] = E; Q[e] = rotBetweenFrames(restF, posF); P[h] = W;
    Q[h] = Q[e].clone().multiply(qE(L ? 0 : 0, 0, L ? -12 : 12)); // hand follows the forearm, wrist a little flexed
  };
  arm('l'); arm('r');
  return { p: P, c: Q, rifle, spade, err };
}

// Bake every clip into bone-texture rows (3 RGBA texels per bone: the rows of its 3x4 skin matrix).
// Loops get one extra row (a copy of their first frame) so the shader can always blend a row with the next one.
export function bakeUnionClips(meta, opts = {}) {
  const rig = makeUnionRig(meta), clips = {}; let rows = 0;
  for (const name of CLIP_NAMES) { const c = CLIPS[name], frames = Math.max(2, Math.round(c.len * FPS)) ; clips[name] = { start: rows, len: c.loop ? frames : frames + 1, loop: c.loop, dur: c.len }; rows += frames + 1; }
  const width = NBONES * 3, data = new Float32Array(width * rows * 4), poses = opts.keepPoses ? [] : null;
  const M = new THREE.Matrix4(), T1 = new THREE.Matrix4(), T2 = new THREE.Matrix4();
  let maxErr = 0;
  for (const name of CLIP_NAMES) {
    const c = CLIPS[name], info = clips[name], frames = info.loop ? info.len : info.len - 1;
    for (let fr = 0; fr <= frames; fr++) {
      const t = info.loop ? (fr % frames) / FPS : Math.min(c.len, fr / FPS);
      const sp = solvePose(rig, c.f(t)); for (const e of sp.err) maxErr = Math.max(maxErr, e);
      if (poses) poses.push({ clip: name, fr, ...sp });
      const row = info.start + fr;
      for (let j = 0; j < NBONES; j++) {
        if (j < rig.rest.length) { T1.makeTranslation(-rig.rest[j].x, -rig.rest[j].y, -rig.rest[j].z); M.compose(sp.p[j], sp.c[j], V(1, 1, 1)).multiply(T1); }
        else { const T = j === RIFLE ? sp.rifle : sp.spade; if (T) M.compose(T.p, T.q, V(1, 1, 1)); else M.makeScale(0, 0, 0); }
        const e = M.elements, o = (row * width + j * 3) * 4;
        // three's elements are column-major: row r = e[r], e[r+4], e[r+8], e[r+12]
        for (let r = 0; r < 3; r++) { data[o + r * 4] = e[r]; data[o + r * 4 + 1] = e[r + 4]; data[o + r * 4 + 2] = e[r + 8]; data[o + r * 4 + 3] = e[r + 12]; }
      }
    }
  }
  return { data, width, rows, clips, maxErr, poses };
}

// ---------------- props (rifle, spade): small low-poly meshes in their own frames ----------------
// Returns {pos, nrm, col, bone} arrays; colours are linear. ~150 triangles for the rifle, ~60 for the spade.
// opts.bayonet (4.2, the Compact soldier): a socket bayonet fixed under the muzzle, as his 2.x figure carried.
export function makeUnionProps(opts = {}) {
  const pos = [], nrm = [], col = [], bone = [];
  const box = (bi, cx, cy, cz, sx, sy, sz, c, taper = 1) => {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const v = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx * taper, -hy * taper, hz], [hx * taper, -hy * taper, hz], [hx * taper, hy * taper, hz], [-hx * taper, hy * taper, hz]];
    const faces = [[0, 3, 2, 1, 0, 0, -1], [4, 5, 6, 7, 0, 0, 1], [0, 1, 5, 4, 0, -1, 0], [3, 7, 6, 2, 0, 1, 0], [0, 4, 7, 3, -1, 0, 0], [1, 2, 6, 5, 1, 0, 0]];
    for (const f of faces) for (const k of [0, 1, 2, 0, 2, 3]) { const p = v[f[k]]; pos.push(cx + p[0], cy + p[1], cz + p[2]); nrm.push(f[4], f[5], f[6]); col.push(...c); bone.push(bi); }
  };
  const cyl = (bi, cx, cy, z0, z1, r, c, seg = 6) => { // along Z
    for (let i = 0; i < seg; i++) { const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const p = (a, z) => [cx + C(a) * r, cy + S(a) * r, z], q = [p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1)];
      for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(...q[k]); const a = k === 0 || k === 3 ? a0 : a1; nrm.push(C(a), S(a), 0); col.push(...c); bone.push(bi); } }
  };
  const WOOD = [0.2, 0.085, 0.03], WOOD2 = [0.15, 0.06, 0.02], STEEL = [0.16, 0.17, 0.19], BRIGHT = [0.42, 0.43, 0.46], BRASS = [0.5, 0.33, 0.1];
  // rifle musket (local: wrist at 0, muzzle +Z, sights +Y)
  box(RIFLE, 0, -0.03, -0.14, 0.035, 0.075, 0.22, WOOD2, 1.0);  // butt stock
  box(RIFLE, 0, -0.008, -0.01, 0.026, 0.035, 0.08, WOOD);        // wrist
  box(RIFLE, 0, -0.012, 0.25, 0.03, 0.03, 0.46, WOOD);           // forestock
  cyl(RIFLE, 0, 0.008, 0.02, 0.86, 0.0075, STEEL);               // barrel
  box(RIFLE, 0, -0.03, -0.25, 0.037, 0.08, 0.008, BRIGHT);       // butt plate
  for (const z of [0.2, 0.36, 0.48]) box(RIFLE, 0, -0.005, z, 0.034, 0.04, 0.012, BRIGHT); // bands
  box(RIFLE, -0.018, 0.0, 0.03, 0.01, 0.025, 0.05, BRIGHT);      // lock plate and hammer
  box(RIFLE, 0, -0.03, 0.02, 0.006, 0.02, 0.04, BRASS);          // trigger guard
  cyl(RIFLE, 0, -0.016, 0.47, 0.86, 0.003, BRIGHT, 4);           // ramrod
  if (opts.bayonet) { cyl(RIFLE, 0, 0.008, 0.80, 0.87, 0.011, STEEL, 6);      // socket over the muzzle
    box(RIFLE, 0.0, -0.016, 0.865, 0.008, 0.03, 0.012, STEEL);             // neck
    box(RIFLE, 0.0, -0.028, 1.03, 0.006, 0.016, 0.33, BRIGHT, 0.35); }     // triangular blade, tapering to the point
  // spade (local: D-grip at 0, shaft +Z, blade face toward +Y)
  box(SPADE, 0, 0, 0, 0.09, 0.02, 0.025, WOOD2);
  box(SPADE, 0, 0, 0.42, 0.024, 0.024, 0.8, WOOD);
  box(SPADE, 0, 0, 0.9, 0.16, 0.012, 0.2, STEEL, 0.82);
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), bone: new Uint8Array(bone) };
}
