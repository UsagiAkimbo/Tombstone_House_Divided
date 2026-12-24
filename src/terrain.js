// Painted ground materials for the terrain (version 1.5).
//
// Eight hand-painted-style ground materials (grass, dry grass, dirt, mud, rock, sand, wagon road, ash) drawn by the one
// terrain mesh in one draw call. Each material is a greyscale "paint" channel (shape and height of the brush strokes)
// plus a three-colour ramp in the shader, so all eight fit in two small RGBA textures that tile with plain mipmaps:
//   detail A = grass, dry grass, dirt, mud      detail B = rock, sand, road, ash
// Where each material goes comes from two splat textures at 1 m per texel, built once per map on the CPU:
//   splat A = dry grass, dirt, mud, sand        splat B = rock, road, meadow flowers, (spare)
// Grass fills whatever weight is left; ash is added in the shader after the Black Noon. Materials meet with a height
// blend (the taller brush strokes win), so edges look painted instead of smeared.
import { W, H, CELL, GW, GH, START_POINTS, riverX } from './map.js';
import { Heap } from './util.js';

// The painter. Self-contained on purpose (it uses nothing from outside its own body), so the same code can run in a
// Web Worker built from its source text, off the main thread, or directly as a fallback.
function paintAll(N) {
  // ---------------------------------------------------------------- tileable noise (CPU)
  function hashI(x, y, s) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const wrap = (i, p) => ((i % p) + p) % p;
  // value noise that tiles with integer period p over [0, p); lattice values are cached per (period, seed)
  const LAT = new Map();
  function lattice(p, s) {
    const key = p * 1e6 + s; let t = LAT.get(key);
    if (!t) { t = new Float32Array(p * p); for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) t[y * p + x] = hashI(x, y, s); LAT.set(key, t); }
    return t;
  }
  function vnoiseT(x, y, p, s) {
    const t = lattice(p, s);
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = wrap(xi, p), x1 = x0 + 1 === p ? 0 : x0 + 1, y0 = wrap(yi, p) * p, y1 = (y0 + p) % (p * p);
    const a = t[y0 + x0], b = t[y0 + x1], c = t[y1 + x0], d = t[y1 + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // fbm over a texture of size N, base period p cells across the tile
  function fbmT(px, py, N, p, oct, s) {
    let sum = 0, amp = 0.5, norm = 0, per = p;
    for (let o = 0; o < oct; o++) { sum += amp * vnoiseT(px / N * per, py / N * per, per, s + o * 31); norm += amp; amp *= 0.5; per *= 2; }
    return sum / norm;
  }
  // tiling Worley noise: returns [F1, F2, cell hash]; feature points cached per (period, seed)
  const FP = new Map();
  function features(p, s) {
    const key = p * 1e6 + s; let t = FP.get(key);
    if (!t) { t = new Float32Array(p * p * 3); for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) { const k = (y * p + x) * 3; t[k] = hashI(x, y, s); t[k + 1] = hashI(x, y, s + 7); t[k + 2] = hashI(x, y, s + 13); } FP.set(key, t); }
    return t;
  }
  function worleyT(px, py, N, p, s, out) {
    const F = features(p, s);
    const x = px / N * p, y = py / N * p, xi = Math.floor(x), yi = Math.floor(y);
    let f1 = 81, f2 = 81, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, k = (wrap(cy, p) * p + wrap(cx, p)) * 3;
      const dx = cx + F[k] - x, dy = cy + F[k + 1] - y, d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; id = F[k + 2]; } else if (d < f2) f2 = d;
    }
    out[0] = Math.sqrt(f1); out[1] = Math.sqrt(f2); out[2] = id; return out;
  }

  // ---------------------------------------------------------------- brush stamping helpers
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // elongated brush stroke (a grass blade or clump), alpha-blended over buf with wrap-around
  function stroke(buf, N, cx, cy, ang, len, wid, val, hard) {
    const ca = Math.cos(ang), sa = Math.sin(ang), r = Math.ceil(Math.max(len, wid)) + 1;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const a = (x * ca + y * sa) / len, b = (-x * sa + y * ca) / wid;
      // tapered: thinner toward the tip (a > 0)
      const taper = 1 - Math.max(0, a) * 0.6;
      const d = a * a + (b * b) / (taper * taper);
      if (d >= 1) continue;
      const k = wrap(Math.round(cy + y), N) * N + wrap(Math.round(cx + x), N);
      const al = Math.min(1, (1 - d) * hard);
      // value brightens toward the tip like a lit blade
      const v = val + Math.max(0, a) * 0.12;
      buf[k] += (v - buf[k]) * al;
    }
  }
  // round pebble: lit from the upper left with a soft shadow to the lower right
  function pebble(buf, N, cx, cy, rad, base) {
    const r = Math.ceil(rad * 1.6) + 1;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const k = wrap(Math.round(cy + y), N) * N + wrap(Math.round(cx + x), N);
      const d = Math.hypot(x, y) / rad;
      if (d < 1) {
        const nz = Math.sqrt(1 - d * d), lit = (-x * 0.55 - y * 0.55) / rad * 0.5 + nz * 0.6;
        const v = base + lit * 0.32;
        buf[k] += (v - buf[k]) * Math.min(1, (1 - d) * 4);
      } else {
        const ds = Math.hypot(x - rad * 0.35, y - rad * 0.35) / rad; // shadow offset
        if (ds < 1.25) buf[k] *= 0.7 + 0.3 * Math.min(1, Math.max(0, (ds - 0.8) / 0.45));
      }
    }
  }
  // stretch a channel to use the full 0..1 range (2nd to 98th percentile)
  function normalize(buf) {
    let mn = Infinity, mx = -Infinity; for (let i = 0; i < buf.length; i++) { const v = buf[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    const B = 1024, hist = new Uint32Array(B), sc = (B - 1) / Math.max(1e-6, mx - mn);
    for (let i = 0; i < buf.length; i++) hist[((buf[i] - mn) * sc) | 0]++;
    const pick = (f) => { let acc = 0; const target = buf.length * f; for (let b = 0; b < B; b++) { acc += hist[b]; if (acc >= target) return mn + b / sc; } return mx; };
    const lo = pick(0.02), hi = pick(0.98), k = 1 / Math.max(1e-4, hi - lo);
    for (let i = 0; i < buf.length; i++) buf[i] = Math.min(1, Math.max(0, (buf[i] - lo) * k));
  }

  // ---------------------------------------------------------------- the eight paint channels
  function paintGrass(N, seed, dry) {
    const buf = new Float32Array(N * N), R = rng(seed);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) buf[y * N + x] = 0.12 + 0.22 * fbmT(x, y, N, 4, 4, seed);
    const sc = N / 512, area = (N * N) / (512 * 512);
    // three layers like a painter: dark under-strokes, mid clumps, bright tips; clumps follow a slow direction field
    const layers = dry
      ? [[2600, 0.22, 0.42, 16, 2.2], [3400, 0.45, 0.68, 14, 1.8], [1800, 0.74, 0.96, 10, 1.4]]
      : [[3000, 0.2, 0.4, 11, 2.8], [4200, 0.42, 0.66, 9, 2.3], [2200, 0.7, 0.95, 6, 1.8]];
    for (const [n, v0, v1, len, wid] of layers) {
      const cnt = Math.round(n * area);
      for (let i = 0; i < cnt; i++) {
        const x = R() * N, y = R() * N;
        // clumps: blades only where the clump noise is high (keeps gaps of under-colour between tufts)
        if (fbmT(x, y, N, 8, 2, seed + 5) < (dry ? 0.32 : 0.36) + R() * 0.15) continue;
        const dirf = fbmT(x, y, N, 3, 2, seed + 9) * Math.PI * 4;
        const ang = dry ? dirf + (R() - 0.5) * 0.7 : dirf + (R() - 0.5) * 2.4;
        stroke(buf, N, x, y, ang, (len * (0.6 + R() * 0.8)) * sc, wid * (0.7 + R() * 0.6) * sc, v0 + (v1 - v0) * R(), 3);
      }
    }
    normalize(buf); return buf;
  }
  function paintDirt(N, seed, road) {
    const buf = new Float32Array(N * N), R = rng(seed), W3 = [0, 0, 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0.3 + 0.32 * fbmT(x, y, N, road ? 3 : 4, 5, seed);
      worleyT(x, y, N, road ? 7 : 5, seed + 3, W3);
      v -= Math.max(0, 0.06 - (W3[1] - W3[0])) * (road ? 1.5 : 3); // dry cracks
      buf[y * N + x] = v;
    }
    const sc = N / 512, area = (N * N) / (512 * 512);
    const small = Math.round((road ? 2600 : 900) * area), big = Math.round((road ? 90 : 160) * area);
    for (let i = 0; i < small; i++) pebble(buf, N, R() * N, R() * N, (1.2 + R() * 2.2) * sc, 0.45 + R() * 0.25);
    for (let i = 0; i < big; i++) pebble(buf, N, R() * N, R() * N, (3.5 + R() * 4.5) * sc, 0.4 + R() * 0.25);
    normalize(buf); return buf;
  }
  function paintMud(N, seed) {
    const buf = new Float32Array(N * N), R = rng(seed);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = fbmT(x, y, N, 5, 2, seed + 3) * N * 0.25;
      const lo = fbmT(x + wx, y - wx * 0.6, N, 4, 3, seed), v = 0.35 + 0.35 * fbmT(x, y, N, 6, 4, seed + 1);
      // standing water in the hollows: flat and dark (the shader also makes it glossy)
      const pud = Math.min(1, Math.max(0, (0.4 - lo) / 0.05));
      buf[y * N + x] = v * (1 - pud) + 0.04 * pud;
    }
    const sc = N / 512, area = (N * N) / (512 * 512);
    // trampled ridges and a few reed tufts
    for (let i = 0; i < Math.round(900 * area); i++) stroke(buf, N, R() * N, R() * N, R() * 6.28, (6 + R() * 10) * sc, (1.5 + R()) * sc, 0.55 + R() * 0.3, 2);
    normalize(buf); return buf;
  }
  function paintRock(N, seed) {
    const buf = new Float32Array(N * N), W3 = [0, 0, 0], W4 = [0, 0, 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      worleyT(x, y, N, 3, seed, W3); worleyT(x, y, N, 9, seed + 4, W4);
      const edge = W3[1] - W3[0], edge2 = W4[1] - W4[0];
      let v = 0.35 + W3[2] * 0.22 + 0.34 * fbmT(x, y, N, 6, 4, seed + 2);
      v += Math.min(0.12, edge * 0.3);                        // plates bulge toward the middle
      v -= Math.max(0, 0.08 - edge) * 5;                      // deep cracks between plates
      v -= Math.max(0, 0.05 - edge2) * 2.5;                   // fine cracks
      v += Math.sin((y / N) * Math.PI * 2 * 6 + W4[2] * 3) * 0.04; // strata
      buf[y * N + x] = v;
    }
    normalize(buf); return buf;
  }
  function paintSand(N, seed) {
    const buf = new Float32Array(N * N), R = rng(seed);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const warp = fbmT(x, y, N, 3, 3, seed) * 3 + fbmT(x, y, N, 7, 2, seed + 1) * 0.6;
      const ph = (y / N * 9 + x / N * 2 + warp) % 1; // integer frequencies keep it tileable
      const rip = ph < 0.7 ? ph / 0.7 : 1 - (ph - 0.7) / 0.3; // gentle windward slope, steep lee
      buf[y * N + x] = 0.25 + rip * 0.28 + (hashI(x, y, seed) - 0.5) * 0.12 + 0.3 * fbmT(x, y, N, 5, 3, seed + 2);
    }
    const sc = N / 512, area = (N * N) / (512 * 512);
    for (let i = 0; i < Math.round(160 * area); i++) pebble(buf, N, R() * N, R() * N, (1 + R() * 1.6) * sc, 0.5 + R() * 0.2);
    normalize(buf); return buf;
  }
  function paintAsh(N, seed) {
    const buf = new Float32Array(N * N), R = rng(seed);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = fbmT(x, y, N, 3, 2, seed + 5) * N * 0.3;
      const d = fbmT(x + wx, y + wx * 0.7, N, 5, 5, seed);
      buf[y * N + x] = 0.15 + 0.6 * d * d + (hashI(x, y, seed + 2) - 0.5) * 0.06;
    }
    normalize(buf);
    // cinders: the brightest specks (the shader makes the top of the range glow faintly)
    const sc = N / 512, area = (N * N) / (512 * 512);
    for (let i = 0; i < Math.round(320 * area); i++) {
      const x = Math.floor(R() * N), y = Math.floor(R() * N), rr = Math.max(1, Math.round((0.6 + R() * 1.2) * sc));
      for (let j = -rr; j <= rr; j++) for (let k = -rr; k <= rr; k++) if (j * j + k * k <= rr * rr) buf[wrap(y + j, N) * N + wrap(x + k, N)] = 0.94 + R() * 0.06;
    }
    return buf;
  }


  const ch = [paintGrass(N, 11, false), paintGrass(N, 23, true), paintDirt(N, 37, false), paintMud(N, 41),
    paintRock(N, 53), paintSand(N, 67), paintDirt(N, 71, true), paintAsh(N, 83)];
  const pack = (a, b, c, d) => { const o = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { o[i * 4] = a[i] * 255; o[i * 4 + 1] = b[i] * 255; o[i * 4 + 2] = c[i] * 255; o[i * 4 + 3] = d[i] * 255; } return o; };
  return { N, A: pack(ch[0], ch[1], ch[2], ch[3]), B: pack(ch[4], ch[5], ch[6], ch[7]) };
}

const detailCache = {}, detailWait = {};
// Synchronous: returns { N, A, B } RGBA Uint8Arrays of size N x N (cached: the paint is the same for every map)
export function makeDetail(N = 512) { return detailCache[N] || (detailCache[N] = paintAll(N)); }
export function detailReady(N) { return detailCache[N] || null; }
// Asynchronous: paints in a Web Worker so the main thread never stalls; calls back with the result. If workers are not
// available (old browser, sandboxed page, headless tests) it paints on the main thread instead, once per page.
export function requestDetail(N, cb) {
  if (detailCache[N]) { if (cb) cb(detailCache[N]); return; }
  if (detailWait[N]) { if (cb) detailWait[N].push(cb); return; }
  detailWait[N] = cb ? [cb] : [];
  const done = (d) => { detailCache[N] = d; const l = detailWait[N]; detailWait[N] = null; for (const f of l) f(d); };
  let w = null;
  try {
    if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      const src = `const paintAll = ${paintAll.toString()};\nonmessage = (e) => { const d = paintAll(e.data); postMessage(d, [d.A.buffer, d.B.buffer]); };`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      w = new Worker(url); URL.revokeObjectURL(url);
    }
  } catch (e) { w = null; }
  if (!w) { done(paintAll(N)); return; }
  let settled = false;
  const fallback = () => { if (settled) return; settled = true; try { w.terminate(); } catch (e) {} done(paintAll(N)); };
  w.onmessage = (e) => { if (settled) return; settled = true; w.terminate(); done(e.data); };
  w.onerror = fallback;
  setTimeout(fallback, 15000); // a worker that never answers (blocked by the page's security policy) falls back too
  w.postMessage(N);
}

// ---------------------------------------------------------------- where each material goes
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// per biome: [dry grass, dirt, mud, sand, rock] (grass takes what is left), meadow flowers, soil tint (multiplies the paint)
const MIX = {
  lowland: { w: [0.16, 0.08, 0, 0, 0], fl: 0.8, tint: [1, 1, 1] },
  pine: { w: [0.02, 0.24, 0.02, 0, 0], fl: 0.25, tint: [0.9, 0.97, 0.88] },
  bayou: { w: [0, 0.08, 0.46, 0, 0], fl: 0.15, tint: [0.88, 0.95, 0.84] },
  hills: { w: [0.12, 0.38, 0, 0, 0.03], fl: 0.4, tint: [1.13, 0.92, 0.82] },
  plains: { w: [0.56, 0.06, 0, 0, 0], fl: 1, tint: [1.04, 1, 0.9] },
  desert: { w: [0.14, 0.26, 0, 0.55, 0], fl: 0, tint: [1.08, 0.98, 0.86] },
  badlands: { w: [0.06, 0.6, 0, 0.12, 0.07], fl: 0, tint: [1.15, 0.87, 0.76] },
};
function vn(x, z, s) { // plain (non-tiling) value noise for map-scale patches
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const h = (a, b) => { let q = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1442695041)) | 0; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm2 = (x, z, s) => vn(x, z, s) * 0.62 + vn(x * 2.1, z * 2.1, s + 1) * 0.38;

// Wagon roads: A* over the cell grid between the six homelands (a minimum spanning tree plus two extra links so the
// network has loops). Deep water blocks, fords are allowed but dear, slopes and woods are avoided. Visual only: the
// simulation never sees them, and they depend only on the map and its trees, so a loaded game draws the same roads.
function buildRoads(map, sim) {
  // homelands: the old sandbox's six start points, or (3.0 geography maps) every power's seat and every capital
  const pts = map.style === 'geo' ? [...sim.buildings.filter(b => b.type === 'townhall' || (b.type === 'town' && b.capitol)).map(b => [b.x, b.z])] : Object.values(START_POINTS);
  if (pts.length < 2) return [];
  const cost = new Float32Array(GW * GH);
  const trees = new Uint8Array(GW * GH);
  for (const n of sim.nodes) if (n.type === 'tree') { const k = Math.floor(n.z / CELL) * GW + Math.floor(n.x / CELL); if (k >= 0 && k < GW * GH) trees[k] = 1; }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i;
    if (map.water[k] === 2 || i < 3 || j < 3 || i >= GW - 3 || j >= GH - 3) { cost[k] = -1; continue; }
    cost[k] = 1 + map.slope[k] * 5 + (map.water[k] === 1 ? 5 : 0) + trees[k] * 6 + fbm2(i * 0.07, j * 0.07, 991) * 3.5 + fbm2(i * 0.2, j * 0.2, 992) * 1.2;
  }
  // edges: Prim's MST on straight-line distance, then the two shortest unused links
  const n = pts.length, inT = [true], edges = [], d2 = (a, b) => (pts[a][0] - pts[b][0]) ** 2 + (pts[a][1] - pts[b][1]) ** 2;
  for (let s = 1; s < n; s++) inT[s] = false;
  for (let e = 1; e < n; e++) { let best = null; for (let a = 0; a < n; a++) if (inT[a]) for (let b = 0; b < n; b++) if (!inT[b] && (!best || d2(a, b) < best[2])) best = [a, b, d2(a, b)]; inT[best[1]] = true; edges.push(best); }
  const extra = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) extra.push([a, b, d2(a, b)]);
  extra.sort((p, q) => p[2] - q[2]); edges.push(...extra.slice(0, 2));
  const g = new Float32Array(GW * GH), from = new Int32Array(GW * GH), closed = new Uint8Array(GW * GH), heap = new Heap(GW * GH * 8);
  const paths = [];
  for (const [a, b] of edges) {
    const s = Math.floor(pts[a][1] / CELL) * GW + Math.floor(pts[a][0] / CELL), t = Math.floor(pts[b][1] / CELL) * GW + Math.floor(pts[b][0] / CELL);
    g.fill(1e9); from.fill(-1); closed.fill(0); heap.clear();
    const ti = t % GW, tj = (t / GW) | 0, hz = (k) => { const dx = Math.abs(k % GW - ti), dz = Math.abs(((k / GW) | 0) - tj); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 1.0; };
    g[s] = 0; heap.push(s, hz(s));
    while (heap.n) {
      const k = heap.pop(); if (closed[k]) continue; closed[k] = 1; if (k === t) break;
      const i = k % GW, j = (k / GW) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
        const q = jj * GW + ii; if (closed[q] || cost[q] < 0) continue;
        const ng = g[k] + cost[q] * (di && dj ? 1.414 : 1);
        if (ng < g[q]) { g[q] = ng; from[q] = k; heap.push(q, ng + hz(q)); }
      }
    }
    if (from[t] < 0) continue;
    let pth = []; for (let k = t; k >= 0; k = from[k]) pth.push([(k % GW) * CELL + 1, ((k / GW) | 0) * CELL + 1]);
    for (let it = 0; it < 3; it++) { // Chaikin smoothing so roads curve instead of zig-zagging along the grid
      const o = [pth[0]]; for (let i = 0; i < pth.length - 1; i++) { const p = pth[i], q = pth[i + 1]; o.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); }
      o.push(pth[pth.length - 1]); pth = o;
    }
    paths.push(pth);
  }
  return paths;
}

// Splat maps (1 m per texel) plus per-vertex soil tint and a per-cell grass amount for the grass blades.
export function buildSplat(map, sim) {
  const SW = W, SH = H, A = new Uint8Array(SW * SH * 4), B = new Uint8Array(SW * SH * 4);
  // 1. biome mixes on the cell grid, blurred so biomes fade into each other over ~10 m
  const NC = 9, grid = new Float32Array(GW * GH * NC); // dry, dirt, mud, sand, rock, flowers, tint rgb
  for (let k = 0; k < GW * GH; k++) {
    const rid = map.regionMap[k]; const m = MIX[rid !== 255 && map.regions[rid] ? map.regions[rid].biome : 'bayou'] || MIX.lowland;
    const o = k * NC; for (let c = 0; c < 5; c++) grid[o + c] = m.w[c]; grid[o + 5] = m.fl; grid[o + 6] = m.tint[0]; grid[o + 7] = m.tint[1]; grid[o + 8] = m.tint[2];
  }
  const tmp = new Float32Array(grid.length), R = 3;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) for (let c = 0; c < NC; c++) { let s = 0; for (let d = -R; d <= R; d++) s += grid[(j * GW + Math.min(GW - 1, Math.max(0, i + d))) * NC + c]; tmp[(j * GW + i) * NC + c] = s / (2 * R + 1); }
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) for (let c = 0; c < NC; c++) { let s = 0; for (let d = -R; d <= R; d++) s += tmp[(Math.min(GH - 1, Math.max(0, j + d)) * GW + i) * NC + c]; grid[(j * GW + i) * NC + c] = s / (2 * R + 1); }
  }
  const cellAt = (x, z, c) => { // bilinear sample of the blurred cell grid at world x,z
    const fx = Math.min(GW - 1.001, Math.max(0, x / CELL - 0.5)), fz = Math.min(GH - 1.001, Math.max(0, z / CELL - 0.5));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = (j * GW + i) * NC + c;
    return (grid[k] * (1 - u) + grid[k + NC] * u) * (1 - v) + (grid[k + GW * NC] * (1 - u) + grid[k + GW * NC + NC] * u) * v;
  };
  const sb = new Float32Array(GW * GH); // 3x3-averaged slope
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let t = 0, c = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue; t += map.slope[jj * GW + ii]; c++; } sb[j * GW + i] = t / c; }
  const slopeAt = (x, z) => {
    const fx = Math.min(GW - 1.001, Math.max(0, x / CELL - 0.5)), fz = Math.min(GH - 1.001, Math.max(0, z / CELL - 0.5));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GW + i, s = sb;
    return (s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k + GW] * (1 - u) + s[k + GW + 1] * u) * v;
  };
  // 2. roads -> distance field at texel resolution
  const roads = buildRoads(map, sim), rd = new Float32Array(SW * SH).fill(99), RR = 4;
  for (const pth of roads) for (let p = 0; p < pth.length - 1; p++) {
    const [ax, az] = pth[p], [bx, bz] = pth[p + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - RR)), x1 = Math.min(SW - 1, Math.ceil(Math.max(ax, bx) + RR));
    const z0 = Math.max(0, Math.floor(Math.min(az, bz) - RR)), z1 = Math.min(SH - 1, Math.ceil(Math.max(az, bz) + RR));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, pz = z + 0.5; const t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / L2));
      const d = Math.hypot(px - ax - dx * t, pz - az - dz * t); const k = z * SW + x; if (d < rd[k]) rd[k] = d;
    }
  }
  // 3. trampled dirt under trees (needles and leaf litter)
  const litter = new Float32Array(SW * SH);
  for (const n of sim.nodes) if (n.type === 'tree') {
    const r = 1.9 * (n.s || 1); for (let z = Math.floor(n.z - r); z <= n.z + r; z++) for (let x = Math.floor(n.x - r); x <= n.x + r; x++) {
      if (x < 0 || z < 0 || x >= SW || z >= SH) continue; const d = Math.hypot(x + 0.5 - n.x, z + 0.5 - n.z) / r; if (d < 1) { const k = z * SW + x; litter[k] = Math.min(1, litter[k] + (1 - d) * 0.75); }
    }
  }
  // 4. per texel
  const cellGrass = new Float32Array(GW * GH), cellDry = new Float32Array(GW * GH);
  const w = new Float32Array(5), fordZ = map.fords;
  for (let z = 0; z < SH; z++) for (let x = 0; x < SW; x++) {
    const px = x + 0.5, pz = z + 0.5, k = z * SW + x;
    for (let c = 0; c < 5; c++) w[c] = cellAt(px, pz, c);
    // break biome mixes into patches, like painted terrain tiles
    w[0] *= Math.min(2, Math.max(0, 0.15 + 1.7 * fbm2(px * 0.05, pz * 0.05, 11)));
    w[1] *= Math.min(2, Math.max(0, 0.1 + 1.8 * fbm2(px * 0.06, pz * 0.06, 12)));
    w[2] *= Math.min(2, Math.max(0, 0.2 + 1.6 * fbm2(px * 0.045, pz * 0.045, 13)));
    w[3] *= Math.min(2, Math.max(0, 0.3 + 1.4 * fbm2(px * 0.04, pz * 0.04, 14)));
    w[1] = Math.min(1, w[1] + litter[k] * (0.55 + 0.45 * vn(px * 0.4, pz * 0.4, 15)));
    // steep ground is bare rock
    const rock = Math.max(w[4], sstep(0.6, 1.25, slopeAt(px, pz) + (vn(px * 0.2, pz * 0.2, 16) - 0.5) * 0.35));
    // shores: sand on the gulf and at fords, mud in the bayou, a muddy-sand mix along the river
    const h = map.heightAt(px, pz), shore = sstep(1.25, 0.55, h + (vn(px * 0.25, pz * 0.25, 17) - 0.5) * 0.4);
    let sandS = 0, mudS = 0;
    if (shore > 0) {
      const nearRiver = map.nearRiver ? map.nearRiver(px, pz) : Math.abs(px - riverX(pz, map.seed)) < 24;
      const atFord = nearRiver && (map.fordPts ? map.fordPts.some(([fx, fz]) => (fx - px) ** 2 + (fz - pz) ** 2 < 100) : fordZ.some(fz => Math.abs(pz - fz) < 8));
      const bayou = w[2] > 0.25;
      if (atFord) sandS = shore;
      else if (!nearRiver && (map.coast ? map.coast(px, pz) : px > 190 && pz > 195) && !bayou) sandS = shore;
      else if (bayou) mudS = shore;
      else { const m = sstep(0.35, 0.65, vn(px * 0.08, pz * 0.08, 18)); mudS = shore * m; sandS = shore * (1 - m); }
    }
    // roads
    const road = map.water[Math.min(GH - 1, z >> 1) * GW + Math.min(GW - 1, x >> 1)] === 2 ? 0 : 1 - sstep(1.0, 2.3, rd[k] + (vn(px * 0.3, pz * 0.3, 19) - 0.5) * 0.9);
    // combine: overrides scale the biome mix down
    let sum = w[0] + w[1] + w[2] + w[3]; if (sum > 1) { const s = 1 / sum; w[0] *= s; w[1] *= s; w[2] *= s; w[3] *= s; }
    const keep = (1 - rock) * (1 - Math.min(1, sandS + mudS));
    let dry = w[0] * keep, dirt = w[1] * keep, mud = w[2] * keep + mudS * (1 - rock), sand = w[3] * keep + sandS * (1 - rock), rk = rock;
    const kr = 1 - road; dry *= kr; dirt *= kr; mud *= kr; sand *= kr; rk *= kr;
    const grass = Math.max(0, 1 - dry - dirt - mud - sand - rk - road);
    const fl = cellAt(px, pz, 5) * sstep(0.6, 0.78, fbm2(px * 0.07, pz * 0.07, 20)) * grass;
    A[k * 4] = dry * 255; A[k * 4 + 1] = dirt * 255; A[k * 4 + 2] = mud * 255; A[k * 4 + 3] = sand * 255;
    B[k * 4] = rk * 255; B[k * 4 + 1] = road * 255; B[k * 4 + 2] = fl * 255; B[k * 4 + 3] = 255;
    const ck = (z >> 1) * GW + (x >> 1); cellGrass[ck] += (grass + dry) * 0.25; cellDry[ck] += (grass + dry > 0.01 ? dry / (grass + dry) : 0) * 0.25;
  }
  const tintAt = (x, z) => [cellAt(x, z, 6), cellAt(x, z, 7), cellAt(x, z, 8)];
  return { SW, SH, A, B, cellGrass, cellDry, tintAt, roads };
}

// ---------------------------------------------------------------- shader
// Colour ramps per material, authored in sRGB as [shadow, base, highlight]; the paint channel picks along the ramp.
const PAL = {
  grass: [[44, 68, 26], [80, 110, 40], [124, 146, 58]], grassB: [[62, 68, 28], [108, 114, 46], [150, 148, 72]],
  dry: [[94, 78, 40], [160, 136, 74], [214, 192, 126]],
  dirt: [[72, 52, 34], [126, 96, 64], [180, 150, 108]], dirtB: [[82, 50, 34], [142, 92, 62], [192, 142, 102]],
  mud: [[30, 25, 18], [70, 57, 40], [110, 93, 66]],
  rock: [[58, 54, 52], [114, 108, 100], [172, 166, 154]],
  sand: [[156, 116, 78], [200, 160, 112], [226, 198, 150]],
  road: [[98, 78, 54], [156, 128, 92], [204, 180, 140]],
  ash: [[52, 50, 49], [96, 92, 89], [146, 141, 135]],
};
const lin = (c) => Math.pow(c / 255, 2.2).toFixed(4);
const v3 = (c) => `vec3(${lin(c[0])},${lin(c[1])},${lin(c[2])})`;
const rampDecl = Object.entries(PAL).map(([k, r]) => `const vec3 P_${k}0 = ${v3(r[0])}, P_${k}1 = ${v3(r[1])}, P_${k}2 = ${v3(r[2])};`).join('\n');

// Patch a MeshStandardMaterial's shader (called from its onBeforeCompile, after the terrain's own uniforms are merged).
// hq: painted bump lighting and side-projected rock on cliffs; antiTile: a second rotated copy of the paint to hide tiling.
export function patchTerrainShader(sh, hq, antiTile) {
  sh.defines = sh.defines || {}; if (hq) sh.defines.TERRAIN_HQ = ''; if (antiTile) sh.defines.TERRAIN_AT = '';
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNw;')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vNw = objectNormal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D uSplatA, uSplatB, uDetA, uDetB; uniform float uDetScale, uGain, uBumpScale, uNight;
    varying vec3 vNw;
    float tH = 0.5, tBump = 0.0, tRough = 0.95; vec3 tEmit = vec3(0.0);
    ${rampDecl}
    vec3 ramp3(vec3 a, vec3 b, vec3 c, float t) { return mix(mix(a, b, clamp(t * 2.0, 0.0, 1.0)), c, clamp(t * 2.0 - 1.0, 0.0, 1.0)); }
    float max4(vec4 v) { return max(max(v.x, v.y), max(v.z, v.w)); }
    vec3 perturbNormalT(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
      vec3 sx = normalize(dFdx(surf_pos)), sy = normalize(dFdy(surf_pos));
      vec3 R1 = cross(sy, surf_norm), R2 = cross(surf_norm, sx);
      float det = dot(sx, R1) * faceDir;
      return normalize(abs(det) * surf_norm - sign(det) * (dHdxy.x * R1 + dHdxy.y * R2));
    }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = tRough;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    #ifdef TERRAIN_HQ
    { float fade = 1.0 - smoothstep(70.0, 170.0, length(vViewPosition));
      vec2 dH = vec2(dFdx(tH), dFdy(tH)) * tBump * uBumpScale * fade;
      normal = perturbNormalT(-vViewPosition, normal, dH, faceDirection); }
    #endif`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += tEmit;');
}
// GLSL for the start of the terrain's colour block: needs vW (world position), tn() (value noise), uWorld, uAsh and
// float wear (0..1 bare earth around buildings) from render.js.
// Leaves the painted ground colour in diffuseColor.rgb (already multiplied by the vertex soil tint).
export const TERRAIN_COLOR = `
  vec2 wp = vW.xz;
  vec4 sa = texture2D(uSplatA, wp / uWorld), sb = texture2D(uSplatB, wp / uWorld);
  vec2 u1 = wp * uDetScale;
  vec4 da = texture2D(uDetA, u1), db = texture2D(uDetB, u1);
  float mac = smoothstep(0.25, 0.75, tn(wp * 0.021)), mac2 = smoothstep(0.3, 0.8, tn(wp * 0.033 + 17.0));
  #ifdef TERRAIN_AT
  { // a second, rotated and larger copy of the paint blended in by a slow noise hides the tiling
    vec2 u2 = vec2(u1.x * 0.8 - u1.y * 0.6, u1.x * 0.6 + u1.y * 0.8) * 0.43 + 0.37;
    float mt = 0.22 + 0.36 * mac2;
    da = mix(da, texture2D(uDetA, u2), mt); db = mix(db, texture2D(uDetB, u2), mt);
    float ct = 1.0 + mt * 0.9; da = clamp((da - 0.5) * ct + 0.5, 0.0, 1.0); db = clamp((db - 0.5) * ct + 0.5, 0.0, 1.0);
  }
  #endif
  #ifdef TERRAIN_HQ
  {
    // cliffs: project the rock paint from the side so it doesn't smear down steep faces
    float steep = 1.0 - abs(normalize(vNw).y);
    if (sb.r > 0.02 && steep > 0.22) {
      vec3 an = abs(vNw);
      float side = (an.x * texture2D(uDetB, vW.zy * uDetScale).r + an.z * texture2D(uDetB, vW.xy * uDetScale).r) / (an.x + an.z + 1e-4);
      db.r = mix(db.r, side, smoothstep(0.22, 0.55, steep));
    }
  }
  #endif
  // material weights: grass takes what the splat leaves; ash drifts in after the Black Noon
  float ashW = 0.0;
  if (uAsh > 0.0) ashW = uAsh * smoothstep(0.5, 0.9, tn(wp * 0.03) * 0.8 + tn(wp * 0.11 + 5.0) * 0.35 + db.a * 0.15) * 0.8;
  vec4 WA = vec4(max(0.0, 1.0 - sa.r - sa.g - sa.b - sa.a - sb.r - sb.g), sa.rgb);   // grass, dry, dirt, mud
  vec4 WB = vec4(sb.r, sa.a, sb.g, 0.0);                                            // rock, sand, road, ash
  // trampled bare earth around buildings and farms (fog texture alpha), with a ragged edge
  if (wear > 0.004) { float wr = clamp(wear * 1.4 - 0.2 + (tn(wp * 0.7) - 0.5) * 0.45, 0.0, 1.0);
    WA *= 1.0 - wr; WB.xyz *= 1.0 - wr; WA.z += wr; }
  WA *= 1.0 - ashW; WB *= 1.0 - ashW; WB.w = ashW;
  // height blend: where two materials meet, the taller brush strokes win, so borders look painted, not smeared
  vec4 mA = step(0.003, WA), mB = step(0.003, WB);
  vec4 VA = mix(vec4(-1.0), WA + da * 0.55, mA), VB = mix(vec4(-1.0), WB + db * 0.55, mB);
  float hm = max(max4(VA), max4(VB)) - 0.12;
  vec4 BA = max(VA - hm, 0.0), BB = max(VB - hm, 0.0);
  float bsum = dot(BA, vec4(1.0)) + dot(BB, vec4(1.0)); BA /= bsum; BB /= bsum;
  // colours: slow noise shifts grass between lush and sun-yellowed and dirt between brown and red clay
  vec3 cGrass = ramp3(mix(P_grass0, P_grassB0, mac), mix(P_grass1, P_grassB1, mac), mix(P_grass2, P_grassB2, mac), da.x);
  vec3 cDirt = ramp3(mix(P_dirt0, P_dirtB0, mac2), mix(P_dirt1, P_dirtB1, mac2), mix(P_dirt2, P_dirtB2, mac2), da.z);
  // meadow flowers: sparse bright specks on top of the grass strokes
  { vec2 fc = floor(u1 * 110.0); float fh = fract(sin(dot(fc, vec2(12.9898, 78.233))) * 43758.5453);
    float f = step(0.93, fh) * step(0.55, da.x) * sb.b;
    vec3 fcol = fh > 0.98 ? vec3(0.62, 0.35, 0.75) : fh > 0.955 ? vec3(0.95, 0.85, 0.25) : vec3(0.92, 0.9, 0.85);
    cGrass = mix(cGrass, fcol, f); }
  float puddle = smoothstep(0.16, 0.05, da.w);
  vec3 cMud = ramp3(P_mud0, P_mud1, P_mud2, da.w) * (1.0 - puddle * 0.35);
  vec3 col = cGrass * BA.x + ramp3(P_dry0, P_dry1, P_dry2, da.y) * BA.y + cDirt * BA.z + cMud * BA.w
           + ramp3(P_rock0, P_rock1, P_rock2, db.x) * BB.x + ramp3(P_sand0, P_sand1, P_sand2, db.y) * BB.y
           + ramp3(P_road0, P_road1, P_road2, db.z) * BB.z + ramp3(P_ash0, P_ash1, P_ash2, db.w) * BB.w;
  diffuseColor.rgb *= col * uGain;
  tH = dot(BA, da) + dot(BB, db);
  tBump = dot(BA, vec4(0.3, 0.35, 0.9, 0.35)) + dot(BB, vec4(1.3, 0.55, 0.85, 0.4));
  tRough = dot(BA, vec4(0.96, 0.97, 0.93, 0.7)) + dot(BB, vec4(0.86, 0.97, 0.94, 0.98)) - BA.w * puddle * 0.55;
  tEmit = vec3(1.0, 0.32, 0.06) * smoothstep(0.95, 0.995, db.w) * BB.w * uNight * 1.2; // cinders glow only after dark
`;
