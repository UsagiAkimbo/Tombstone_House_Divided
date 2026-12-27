// 4.4: the interior lens. Roofs come off the buildings (X-COM's roof toggle, Going Medieval's hide-roofs), and when your
// selection stands inside a building with more than one level, that level stays bright and the others dim and thin out
// (a screen-door fade in the opaque pass: no sorting, no extra pass). Levels come from garrison.js (levelsOf).
// This module holds what does not need three.js: the room each level's floor boards fill, and which buildings are cut
// and which level is in focus this frame. The renderer applies it (render.js syncBuildings/syncUnits/syncSlabs).
import { levelsOf, lensCut, MODEL_Y } from './garrison.js';

export const LENS_DIM = 0.42;       // how dark the other levels go
export const KEEP_ABOVE = 0.16;     // share of the pixels of a level above the focus that are kept (see down into the focus)
export const KEEP_BELOW = 0.58;     // and of a level below it
export const KEEP_UNIT = 0.6;       // men on another level
export const SLAB_T = 0.1;          // floor boards' thickness

// Möller-Trumbore, both faces; returns the distance along the ray or -1
function rayTri(ox, oy, oz, dx, dy, dz, P, a, b, c) {
  const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
  const e1x = P[b * 3] - ax, e1y = P[b * 3 + 1] - ay, e1z = P[b * 3 + 2] - az;
  const e2x = P[c * 3] - ax, e2y = P[c * 3 + 1] - ay, e2z = P[c * 3 + 2] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) return -1;
  const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az;
  const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) return -1;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) return -1;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv; return t > 1e-4 ? t : -1;
}
// The room a level's floor fills: from the middle of the level, rays out to the four sides at a few heights and offsets;
// the walls are the near hits that most rays agree on (a window lets one ray through, a porch post or a cot stops one
// short, so take a low-middle hit, not the nearest or the farthest). Falls back to the posts' spread plus a margin.
export function roomRect(P, I, bbox, L) {
  const pr = L.rect, cx0 = (pr[0] + pr[2]) / 2, cz0 = (pr[1] + pr[3]) / 2;
  const inB = (x, z) => x > bbox[0] + 0.2 && x < bbox[3] - 0.2 && z > bbox[2] + 0.2 && z < bbox[5] - 0.2;
  // start from the model's middle when it is inside this level's spread of posts (most rooms), else from the posts' middle
  const cx = L.look ? cx0 : (pr[0] - 0.6 < 0 && pr[2] + 0.6 > 0 ? 0 : cx0), cz = L.look ? cz0 : (pr[1] - 0.6 < 0 && pr[3] + 0.6 > 0 ? 0 : cz0);
  if (!inB(cx, cz)) return padRect(pr, bbox);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], hs = [0.35, 0.6, 0.85], offs = [-0.5, -0.2, 0.2, 0.5], out = [];
  const tn = I.length / 3, maxD = Math.max(bbox[3] - bbox[0], bbox[5] - bbox[2]);
  for (const [dx, dz] of dirs) {
    const hits = [];
    for (const h of hs) for (const o of offs) {
      const ox = cx + (dz ? o : 0), oz = cz + (dx ? o : 0), oy = L.y + h;
      let best = Infinity;
      for (let t = 0; t < tn; t++) { const d = rayTri(ox, oy, oz, dx, 0, dz, P, I[t * 3], I[t * 3 + 1], I[t * 3 + 2]); if (d > 0 && d < best) best = d; }
      if (best < maxD) hits.push(best);
    }
    hits.sort((a, b) => a - b);
    out.push(hits.length >= 3 ? hits[Math.floor(hits.length * 0.35)] : null);
  }
  const fb = padRect(pr, bbox);
  const x1 = out[0] != null ? cx + out[0] : fb[2], x0 = out[1] != null ? cx - out[1] : fb[0];
  const z1 = out[2] != null ? cz + out[2] : fb[3], z0 = out[3] != null ? cz - out[3] : fb[1];
  // a level always covers its own posts (a man never stands off the edge of his floor)
  return [Math.min(x0, pr[0] - 0.25), Math.min(z0, pr[1] - 0.25), Math.max(x1, pr[2] + 0.25), Math.max(z1, pr[3] + 0.25)];
}
function padRect(pr, bbox) {
  return [Math.max(bbox[0], pr[0] - 0.6), Math.max(bbox[2], pr[1] - 0.6), Math.min(bbox[3], pr[2] + 0.6), Math.min(bbox[5], pr[3] + 0.6)];
}
// every level that needs floor boards drawn: storeys above the lowest, the floor over a basement, the basement itself and
// lookouts (once the roof is cut away they would otherwise stand on nothing)
// open works (an earthwork fort, a stockade, a battery, a bombproof mound) have fire steps and walkways, not floors
export const OPEN_WORKS = new Set(['fort', 'fort_union', 'stockade', 'emplacement', 'bombproof']);
export function slabLevels(lv, key) {
  if (OPEN_WORKS.has(key)) return [];
  return lv.levels.filter((L, i) => L.base || L.look || i > lv.ground || (i === lv.ground && lv.levels.some(M => M.base)));
}

// This frame's lens: Map building id -> { cut, focus, lv } for every building drawn with its roof off.
// focus: index of the level in focus, or -1 (roof off, nothing dimmed). pick: { bid, lvl } chosen with Page Up/Down.
export function lensFrame(sim, selected, on, pick, garDef) {
  const out = new Map();
  // the level of your selection: in each building, the level holding most of the selected men (ties go up)
  const per = new Map();
  for (const id of selected) {
    const s = sim.sqById.get(id);
    if (s && s.gar) {
      const b = sim.bById.get(s.gar), d = b && garDef(b); if (!d) continue;
      const lv = levelsOf(d); let c = per.get(b.id); if (!c) per.set(b.id, c = { b, d, lv, n: new Array(lv.levels.length).fill(0), sel: true });
      for (const m of s.m) { const p = d.posts[m.post]; if (p) c.n[lv.secLevel[p.sec]]++; }
      continue;
    }
    const b = sim.bById.get(id), d = b && garDef(b);
    if (d && !per.has(b.id)) { const lv = levelsOf(d); per.set(b.id, { b, d, lv, n: new Array(lv.levels.length).fill(0), sel: true }); }
  }
  for (const [bid, c] of per) {
    if (c.lv.levels.length < 2 && !on) continue;          // one storey and the lens is off: nothing to show
    let focus = -1, bn = 0;
    c.n.forEach((v, i) => { if (v >= bn && v > 0) { bn = v; focus = i; } });
    if (pick && pick.bid === bid && pick.lvl >= 0 && pick.lvl < c.lv.levels.length) focus = pick.lvl;
    if (c.lv.levels.length < 2) focus = -1;
    out.set(bid, { cut: lensCut(c.lv, focus), focus, lv: c.lv, d: c.d });
  }
  if (on) for (const b of sim.buildings) {
    if (out.has(b.id) || !b.built) continue;
    const d = garDef(b); if (!d) continue;
    const lv = levelsOf(d); out.set(b.id, { cut: lv.roofCut, focus: -1, lv, d });
  }
  return out;
}
// the level a post's man is on, given a lensed building's entry; and whether he is dimmed
export function manDim(e, p) {
  if (!e || !p) return false;
  if (e.focus < 0) return p.y + MODEL_Y > e.cut;             // roof off, nothing focused: only men above the cut (a lookout) fade
  return e.lv.secLevel[p.sec] !== e.focus;
}
