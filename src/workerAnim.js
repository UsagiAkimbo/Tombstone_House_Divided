// Worker clips (4.1): keyframed procedural animation on Mr. Pena's worker figures (the same 24-joint rig as his Union
// infantryman), built from code when the page loads and baked into a bone texture for instanced GPU skinning, one block of
// rows per figure (each figure has its own proportions). Nothing is stored as data: change a pose below, rebuild, done.
//
// Space: game units, +Y up, +Z forward, +X is the figure's left. Body numbers as in unionAnim.js (Euler degrees in each
// joint's parent frame: +X pitches the top forward, +Y turns left, +Z leans right). Arms are two-bone IK to hand targets.
// Tools (axe, pick, hoe, hammer, knife) and the load (a sack or bundle on the shoulder) are extra joints 24-29, posed by
// an origin point and two directions: dir = along the handle (from the grip end to the head), up = the way the edge faces.
import * as THREE from 'three';

export const FPS = 30;
const J = { Hips: 0, Spine02: 1, Spine01: 2, Spine: 3, neck: 4, Head: 5, LShoulder: 8, LArm: 9, LFore: 10, LHand: 11, RShoulder: 12, RArm: 13, RFore: 14, RHand: 15, LUp: 16, LLeg: 17, LFoot: 18, LToe: 19, RUp: 20, RLeg: 21, RFoot: 22, RToe: 23 };
export const PROPS = ['axe', 'pick', 'hoe', 'hammer', 'knife', 'load'];
export const PROP_BONE = Object.fromEntries(PROPS.map((p, i) => [p, 24 + i]));
export const NBONES = 24 + PROPS.length;
const D2R = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const qE = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D2R, y * D2R, z * D2R, 'YXZ'));
const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;
const S = Math.sin, C = Math.cos, TAU = Math.PI * 2;

const BODY0 = { hx: 0, hy: 0, hz: 0, hp: 0, hyaw: 0, hr: 0, sp: 0, sy: 0, sr: 0, np: 0, ny: 0, nr: 0,
  lh: 0, lk: 0, la: 0, lab: 0, rh: 0, rk: 0, ra: 0, rab: 0, lpole: 0, rpole: 0, lclav: 0, rclav: 0 };
const B = (o) => Object.assign({}, BODY0, o);
const hip = (x, y, z) => ({ f: 'hip', p: [x, y, z] });
const chest = (x, y, z) => ({ f: 'chest', p: [x, y, z] });
const on = (tool, z, o = [0, 0, 0]) => ({ f: tool, z, o });
const T = (f, p, dir, up) => ({ f, p, dir, up }); // a prop's pose
const HANG_L = hip(0.19, -0.01, 0.03), HANG_R = hip(-0.19, -0.01, 0.03);

function legs(b, ph, amp, kneeAmp, lean = 0) {
  for (const [side, off] of [['l', 0], ['r', 0.5]]) {
    const a = TAU * (ph + off), hipA = amp * S(a), swing = Math.max(0, C(a));
    const knee = 6 + kneeAmp * swing * swing + 10 * Math.max(0, -S(a)) * Math.max(0, -C(a));
    b[side + 'h'] = hipA + lean; b[side + 'k'] = knee; b[side + 'a'] = (hipA + lean - knee) * 0.75 + 6 * swing;
  }
}
function keyed(list) {
  return (t) => {
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (t <= list[i][0]) { const [t0, k0] = list[i - 1], [t1, k1] = list[i]; return { k0, k1, u: smooth((t - t0) / (t1 - t0)) }; }
    return list[list.length - 1][1];
  };
}
const LOAD = T('chest', [-0.15, 0.15, -0.02], [1, 0, 0.12], [0, 1, 0]); // across the right shoulder

const CLIPS = {
  // standing about: weight shifting, looking around, arms loose; now and then a hand to the small of the back
  idle: { len: 4.0, loop: true, f: (t) => {
    const a = TAU * t / 4, sway = S(a), look = S(a * 2 + 1) * S(a), stretch = Math.max(0, S(a * 0.5 - 0.6)) ** 3;
    return { b: B({ hx: 0.012 * sway, hy: -0.004 + 0.003 * S(a * 2), hr: -2 * sway, sp: 2 + 1.2 * S(a * 2) - 6 * stretch, sr: 1.5 * sway,
      ny: 16 * look, np: 2 + 2 * S(a * 3) - 6 * stretch, lh: 2 + 2 * sway, rh: 1 - 2 * sway, lk: 3 + 3 * Math.max(0, -sway), rk: 3 + 3 * Math.max(0, sway), lab: 3, rab: 3 }),
      props: {}, lh: hip(0.19, -0.01 + 0.01 * sway, 0.03), rh: hip(lerp(-0.19, -0.12, stretch), lerp(-0.01, 0.06, stretch), lerp(0.03, -0.16, stretch)) };
  } },
  // walking, arms swinging; driven by distance in the game (one cycle per 1.78 units walked)
  walk: { len: 1.0, loop: true, f: (t) => {
    const b = B({ sp: 3, np: -2 }); const a = TAU * t; legs(b, t, 22, 50);
    b.hy = -0.014 + 0.012 * C(2 * a); b.hx = 0.012 * S(a); b.hyaw = 5 * S(a); b.sy = -7 * S(a); b.hr = 2.5 * S(a); b.ny = 3 * S(a);
    return { b, props: {}, lh: hip(0.19, 0.0 + 0.03 * Math.abs(S(a)), 0.15 * S(a + Math.PI)), rh: hip(-0.19, 0.0 + 0.03 * Math.abs(S(a)), 0.15 * S(a)) };
  } },
  // walking with a load on the right shoulder, right hand steadying it
  carry: { len: 1.0, loop: true, f: (t) => {
    const b = B({ sp: 7, np: -5, sr: -4 }); const a = TAU * t; legs(b, t, 20, 46);
    b.hy = -0.02 + 0.012 * C(2 * a); b.hx = 0.01 * S(a); b.hyaw = 4 * S(a); b.sy = -4 * S(a); b.hr = 2 * S(a);
    return { b, props: { load: LOAD }, lh: hip(0.2, 0.0 + 0.03 * Math.abs(S(a)), 0.15 * S(a + Math.PI)), rh: chest(-0.2, 0.13, 0.1) };
  } },
  // felling timber: two-handed axe, swung level from over the right shoulder into the trunk in front
  chop: { len: 1.2, loop: true, f: keyed(chopKeys()) },
  // mining: pick raised overhead, driven down into the rock in front
  mine: { len: 1.2, loop: true, f: keyed(mineKeys()) },
  // tending a field: hoe chopped into the soil and drawn back
  hoe: { len: 1.4, loop: true, f: keyed(hoeKeys()) },
  // dressing game or livestock: kneeling, knife strokes near the ground
  butcher: { len: 1.6, loop: true, f: (t) => {
    const a = TAU * t / 1.6, cut = S(a * 2);
    return { b: KNEEL_B({ sp: 30 + 3 * cut, np: 18, ny: 6 * S(a), sy: 4 * cut }),
      props: { knife: T('hip', [-0.1 + 0.02 * cut, -0.12, 0.38 + 0.07 * cut], [0.2, -0.6, 0.77], [0, -0.8, -0.6]) },
      rh: on('knife', -0.03), lh: hip(0.12, -0.24, 0.46 + 0.02 * S(a)) };
  } },
  // building: hammer from the right shoulder down onto the work at waist height
  build: { len: 0.8, loop: true, f: keyed(buildKeys()) },
  // shot down: knees give, crumples forward onto the ground
  death: { len: 1.4, loop: false, f: keyed(deathKeys()) },
};
export const CLIP_NAMES = Object.keys(CLIPS);
function KNEEL_B(o) { return B(Object.assign({ hy: -0.355, hz: -0.03, lh: 84, lk: 90, la: 4, lab: 4, rh: -4, rk: 98, ra: -38, rab: 6, lpole: 0.4, rpole: 0.6 }, o)); }

function chopKeys() {
  const K = (b, p, dir, up) => ({ b: B(Object.assign({ lh: 14, lk: 10, rh: -8, rk: 8, la: 2, lab: 7, rab: 9, lpole: 0.3, rpole: 0.5 }, b)), props: { axe: T('chest', p, dir, up) }, lh: on('axe', 0.04), rh: on('axe', 0.2) });
  const back = K({ sy: -30, hyaw: -12, sp: 4, np: 4, ny: 22 }, [-0.24, 0.12, -0.02], [-0.25, 0.7, -0.67], [0.1, 0.5, 0.86]);
  return [
    [0, back],
    [0.36, K({ sy: 10, hyaw: 4, sp: 12, np: 8, ny: 6, hy: -0.02 }, [-0.07, -0.08, 0.26], [0.62, 0.05, 0.78], [0.78, 0, -0.62])], // strike
    [0.5, K({ sy: 14, hyaw: 6, sp: 14, np: 8, ny: 4, hy: -0.025 }, [-0.04, -0.09, 0.27], [0.7, 0.02, 0.71], [0.71, 0, -0.7])],  // bite
    [0.72, K({ sy: -6, hyaw: -2, sp: 10, np: 6, ny: 10, hy: -0.015 }, [-0.12, -0.03, 0.2], [0.3, 0.25, 0.92], [0.9, 0.2, -0.3])],  // wrench it out
    [1.2, back],
  ];
}
function mineKeys() {
  const K = (b, p, dir, up) => ({ b: B(Object.assign({ lh: 12, lk: 12, rh: -10, rk: 10, la: 2, lab: 7, rab: 8, lpole: 0.2, rpole: 0.4 }, b)), props: { pick: T('chest', p, dir, up) }, lh: on('pick', 0.05), rh: on('pick', 0.22) });
  const up = K({ sp: -6, np: -8, hy: 0.0 }, [-0.06, 0.32, 0.12], [0.05, 0.55, -0.83], [0, 0.83, 0.55]);
  return [
    [0, up],
    [0.38, K({ sp: 34, np: 12, hy: -0.08, lk: 28, rk: 24, lh: 26, rh: 4 }, [-0.02, -0.22, 0.36], [0.02, -0.55, 0.83], [0, -0.83, -0.55])], // strike
    [0.52, K({ sp: 36, np: 12, hy: -0.085, lk: 30, rk: 26, lh: 27, rh: 5 }, [-0.02, -0.25, 0.35], [0.02, -0.6, 0.8], [0, -0.8, -0.6])],
    [0.8, K({ sp: 16, np: 2, hy: -0.04, lk: 16, rk: 14, lh: 18 }, [-0.05, 0.05, 0.3], [0.04, 0.15, 0.99], [0, 0.99, -0.15])], // lever up
    [1.2, up],
  ];
}
function hoeKeys() {
  const K = (b, p, dir, up) => ({ b: B(Object.assign({ lh: 16, lk: 10, rh: -10, rk: 6, la: 2, lab: 6, rab: 8, lpole: 0.2, rpole: 0.5 }, b)), props: { hoe: T('hip', p, dir, up) }, rh: on('hoe', 0.06), lh: on('hoe', 0.42) });
  const lift = K({ sp: 6, np: 6 }, [-0.12, 0.34, 0.04], [0.05, 0.35, 0.94], [0, -0.94, 0.35]);
  return [
    [0, lift],
    [0.42, K({ sp: 24, np: 14, hy: -0.03, lk: 18, rk: 12 }, [-0.08, 0.16, 0.2], [0.03, -0.72, 0.69], [0, -0.69, -0.72])], // chop into the soil
    [0.95, K({ sp: 18, np: 12, hy: -0.02, lk: 14, rk: 10 }, [-0.09, 0.2, 0.02], [0.03, -0.86, 0.5], [0, -0.5, -0.86])],  // draw it back
    [1.4, lift],
  ];
}
function buildKeys() {
  const K = (b, p, dir, up) => ({ b: B(Object.assign({ lh: 18, lk: 22, rh: -6, rk: 18, la: 4, lab: 6, rab: 8, hy: -0.05, sp: 22, np: 16, lpole: 0.3, rpole: 0.7 }, b)), props: { hammer: T('chest', p, dir, up) }, rh: on('hammer', 0.03), lh: hip(0.06, 0.02, 0.4) });
  const raised = K({ sy: -6 }, [-0.22, 0.12, 0.16], [0.0, 0.85, -0.52], [0, 0.52, 0.85]);
  return [
    [0, raised],
    [0.3, K({ sy: 2, sp: 26 }, [-0.1, -0.12, 0.38], [0.45, -0.25, 0.86], [0.1, -0.96, -0.25])], // strike
    [0.42, K({ sy: 2, sp: 26 }, [-0.1, -0.1, 0.37], [0.45, -0.18, 0.87], [0.1, -0.98, -0.18])],
    [0.8, raised],
  ];
}
function deathKeys() {
  return [
    [0, { b: B({ sp: 4 }), props: {}, lh: HANG_L, rh: HANG_R }],
    [0.15, { b: B({ sp: 26, np: 20, hy: -0.06, lk: 20, rk: 24, lh: 10, rh: 12 }), props: {}, rh: chest(-0.08, -0.15, 0.2), lh: chest(0.08, -0.15, 0.2) }],
    [0.5, { b: B({ hy: -0.36, hz: 0.02, sp: 30, np: 24, lh: 80, lk: 100, la: -30, rh: 70, rk: 105, ra: -30 }), props: {}, rh: chest(-0.2, -0.2, 0.25), lh: chest(0.2, -0.22, 0.25) }],
    [0.85, { b: B({ hy: -0.62, hz: 0.5, hp: 82, sp: 6, np: -10, ny: -30, lh: -4, lk: 20, la: -50, rh: 0, rk: 30, ra: -50, lab: 10, rab: 8, lpole: 0.8, rpole: 0.8 }), props: {}, rh: chest(-0.42, 0.12, 0.12), lh: chest(0.36, 0.2, 0.1) }],
    [1.4, { b: B({ hy: -0.64, hz: 0.52, hp: 86, sp: 4, np: -8, ny: -40, lh: -6, lk: 22, la: -52, rh: -2, rk: 32, ra: -52, lab: 10, rab: 8, lpole: 0.8, rpole: 0.8 }), props: {}, rh: chest(-0.44, 0.1, 0.1), lh: chest(0.38, 0.18, 0.08) }],
  ];
}

// ---------------- solver (as unionAnim.js, with any number of props) ----------------
export function makeWorkerRig(fig) {
  const rest = fig.rig.rest.map(p => V(...p)), parent = fig.rig.parent;
  const len = (a, b) => rest[a].distanceTo(rest[b]);
  return { rest, parent, upL: len(J.LArm, J.LFore), foL: len(J.LFore, J.LHand), upR: len(J.RArm, J.RFore), foR: len(J.RFore, J.RHand), H: fig.H };
}
const basisQ = (dir, up) => { const z = V(...dir).normalize(), y = V(...up); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 1e-8) y.set(0, 1, 0).addScaledVector(z, -z.y); y.normalize(); const x = V().crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const rotBetweenFrames = (rest, posed) => new THREE.Quaternion().setFromRotationMatrix(posed.clone().multiply(rest.clone().transpose()));

export function solveWorkerPose(rig, pose) {
  const single = !pose.k0, k0 = single ? pose : pose.k0, k1 = single ? pose : pose.k1, u = single ? 0 : pose.u;
  const b = {}; for (const k in BODY0) b[k] = lerp(k0.b[k] ?? 0, k1.b[k] ?? 0, u);
  const n = rig.rest.length, P = new Array(n), Q = new Array(n), R = rig.rest, sc = rig.H / 1.4; // poses are authored on a 1.4-tall figure
  const local = new Array(n).fill(null);
  local[J.Hips] = qE(b.hp, b.hyaw, b.hr);
  local[J.Spine02] = qE(b.sp * 0.3, b.sy * 0.3, b.sr * 0.3); local[J.Spine01] = qE(b.sp * 0.35, b.sy * 0.35, b.sr * 0.35); local[J.Spine] = qE(b.sp * 0.35, b.sy * 0.35, b.sr * 0.35);
  local[J.neck] = qE(b.np * 0.4, b.ny * 0.4, b.nr * 0.4); local[J.Head] = qE(b.np * 0.6, b.ny * 0.6, b.nr * 0.6);
  local[J.LShoulder] = qE(0, 0, b.lclav); local[J.RShoulder] = qE(0, 0, -b.rclav);
  local[J.LUp] = qE(-b.lh, 0, b.lab); local[J.LLeg] = qE(b.lk, 0, 0); local[J.LFoot] = qE(b.la, 0, 0);
  local[J.RUp] = qE(-b.rh, 0, -b.rab); local[J.RLeg] = qE(b.rk, 0, 0); local[J.RFoot] = qE(b.ra, 0, 0);
  const id = new THREE.Quaternion();
  const fk = (j) => { const pa = rig.parent[j];
    if (pa < 0) { P[j] = R[j].clone().add(V(b.hx, b.hy, b.hz).multiplyScalar(sc)); Q[j] = local[j].clone(); return; }
    P[j] = P[pa].clone().add(R[j].clone().sub(R[pa]).applyQuaternion(Q[pa])); Q[j] = Q[pa].clone().multiply(local[j] || id); };
  for (let j = 0; j < n; j++) if (!(j >= J.LArm && j <= J.LHand) && !(j >= J.RArm && j <= J.RHand)) fk(j);
  const inFrame = (f, p) => { const pp = V(...p).multiplyScalar(sc);
    if (f === 'chest') return P[J.Spine].clone().add(pp.applyQuaternion(Q[J.Spine]));
    if (f === 'root') return pp; return P[J.Hips].clone().add(pp.applyQuaternion(Q[J.Hips])); };
  const propT = (spec) => { if (!spec) return null; const fq = spec.f === 'chest' ? Q[J.Spine] : spec.f === 'root' ? id : Q[J.Hips];
    return { p: inFrame(spec.f, spec.p), q: fq.clone().multiply(basisQ(spec.dir, spec.up)) }; };
  const blendT = (a, c) => { if (!a) return c; if (!c) return a; return { p: a.p.clone().lerp(c.p, u), q: a.q.clone().slerp(c.q, u) }; };
  const props = {}; for (const name of PROPS) props[name] = blendT(propT(k0.props[name]), propT(k1.props[name]));
  const handPt = (h) => { if (props[h.f] !== undefined) { const Tt = props[h.f]; return Tt.p.clone().add(V(h.o[0], h.o[1], h.z + h.o[2]).multiplyScalar(sc).applyQuaternion(Tt.q)); } return inFrame(h.f, h.p); };
  const err = [];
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
    Q[h] = Q[e].clone().multiply(qE(0, 0, L ? -12 : 12));
  };
  arm('l'); arm('r');
  return { p: P, c: Q, props, err };
}

// Bake every figure's clips into one bone texture (3 RGBA texels per bone = its 3x4 skin matrix). clips[fig][name] = rows.
export function bakeWorkerClips(meta, opts = {}) {
  const clips = {}; let rows = 0;
  for (const fig of meta.figs) { clips[fig.key] = {};
    for (const name of CLIP_NAMES) { const c = CLIPS[name], frames = Math.max(2, Math.round(c.len * FPS)); clips[fig.key][name] = { start: rows, len: c.loop ? frames : frames + 1, loop: c.loop, dur: c.len }; rows += frames + 1; } }
  const width = NBONES * 3, data = new Float32Array(width * rows * 4), poses = opts.keepPoses ? [] : null;
  const M = new THREE.Matrix4(), T1 = new THREE.Matrix4(), one = V(1, 1, 1);
  let maxErr = 0;
  for (const fig of meta.figs) {
    const rig = makeWorkerRig(fig);
    for (const name of CLIP_NAMES) {
      const c = CLIPS[name], info = clips[fig.key][name], frames = info.loop ? info.len : info.len - 1;
      for (let fr = 0; fr <= frames; fr++) {
        const t = info.loop ? (fr % frames) / FPS : Math.min(c.len, fr / FPS);
        const sp = solveWorkerPose(rig, c.f(t)); for (const e of sp.err) maxErr = Math.max(maxErr, e);
        if (poses) poses.push({ fig: fig.key, clip: name, fr, ...sp });
        const row = info.start + fr;
        for (let j = 0; j < NBONES; j++) {
          if (j < 24) { T1.makeTranslation(-rig.rest[j].x, -rig.rest[j].y, -rig.rest[j].z); M.compose(sp.p[j], sp.c[j], one).multiply(T1); }
          else { const Tt = sp.props[PROPS[j - 24]]; if (Tt) M.compose(Tt.p, Tt.q, V(rig.H / 1.4, rig.H / 1.4, rig.H / 1.4)); else M.makeScale(0, 0, 0); }
          const e = M.elements, o = (row * width + j * 3) * 4;
          for (let r = 0; r < 3; r++) { data[o + r * 4] = e[r]; data[o + r * 4 + 1] = e[r + 4]; data[o + r * 4 + 2] = e[r + 8]; data[o + r * 4 + 3] = e[r + 12]; }
        }
      }
    }
  }
  return { data, width, rows, clips, maxErr, poses };
}

// ---------------- props: small low-poly meshes in their own frames (grip end at 0, handle +Z, edge +Y) ----------------
// Colours are linear. The load is near white: the shader tints it by what is carried (food, timber, silver, moonglass)
// and hides it when nothing is (aLimb 7, as the old figures' bundle).
export function makeWorkerProps() {
  const pos = [], nrm = [], col = [], bone = [], limb = [];
  const box = (bi, cx, cy, cz, sx, sy, sz, c, taper = 1, lb = 0) => {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const v = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx * taper, -hy * taper, hz], [hx * taper, -hy * taper, hz], [hx * taper, hy * taper, hz], [-hx * taper, hy * taper, hz]];
    const faces = [[0, 3, 2, 1, 0, 0, -1], [4, 5, 6, 7, 0, 0, 1], [0, 1, 5, 4, 0, -1, 0], [3, 7, 6, 2, 0, 1, 0], [0, 4, 7, 3, -1, 0, 0], [1, 2, 6, 5, 1, 0, 0]];
    for (const f of faces) for (const k of [0, 1, 2, 0, 2, 3]) { const p = v[f[k]]; pos.push(cx + p[0], cy + p[1], cz + p[2]); nrm.push(f[4], f[5], f[6]); col.push(...c); bone.push(bi); limb.push(lb); }
  };
  const WOOD = [0.24, 0.12, 0.05], WOOD2 = [0.16, 0.08, 0.03], IRON = [0.13, 0.13, 0.14], EDGE = [0.4, 0.41, 0.43], SACK = [0.9, 0.88, 0.84];
  const b = PROP_BONE;
  box(b.axe, 0, 0, 0.33, 0.028, 0.034, 0.66, WOOD);                 // axe: haft
  box(b.axe, 0, 0.03, 0.62, 0.022, 0.11, 0.07, IRON, 1.0);          //      head, edge toward +Y
  box(b.axe, 0, 0.09, 0.62, 0.012, 0.03, 0.12, EDGE);
  box(b.pick, 0, 0, 0.32, 0.028, 0.034, 0.64, WOOD);                // pick: haft
  box(b.pick, 0, 0.0, 0.64, 0.03, 0.42, 0.04, IRON, 1.0);           //       head across the haft, points +Y and -Y
  box(b.hoe, 0, 0, 0.55, 0.026, 0.026, 1.1, WOOD2);                 // hoe: long handle
  box(b.hoe, 0, 0.06, 1.1, 0.16, 0.13, 0.012, IRON);                //      blade, at right angles, toward +Y
  box(b.hammer, 0, 0, 0.16, 0.024, 0.03, 0.32, WOOD);               // hammer: handle
  box(b.hammer, 0, 0.0, 0.32, 0.04, 0.12, 0.045, IRON);             //         head
  box(b.knife, 0, 0, 0.04, 0.02, 0.026, 0.09, WOOD2);               // knife: grip
  box(b.knife, 0, 0.004, 0.15, 0.006, 0.03, 0.14, EDGE, 0.5);       //        blade
  box(b.load, 0, 0, 0, 0.44, 0.19, 0.21, SACK, 0.85, 7);              // load: a sack or bundle across the shoulder
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), bone: new Uint8Array(bone), limb: new Float32Array(limb) };
}
