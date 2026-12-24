export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a0, b0) => a0 + (b0 - a0) * f();
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.state = () => a;
  f.setState = (s) => { a = s >>> 0; };
  return f;
}

function hash2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function makeNoise(seed) {
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
  const fbm = (x, y, oct = 4) => {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { s += amp * n2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  };
  return { n2, fbm };
}

export class Heap {
  constructor(cap) { this.ids = new Int32Array(cap); this.pri = new Float32Array(cap); this.n = 0; }
  clear() { this.n = 0; }
  push(id, p) {
    let i = this.n++; const ids = this.ids, pri = this.pri;
    while (i > 0) { const par = (i - 1) >> 1; if (pri[par] <= p) break; ids[i] = ids[par]; pri[i] = pri[par]; i = par; }
    ids[i] = id; pri[i] = p;
  }
  pop() {
    const ids = this.ids, pri = this.pri; const top = ids[0]; const n = --this.n;
    if (n > 0) {
      const id = ids[n], p = pri[n]; let i = 0;
      for (;;) {
        let l = 2 * i + 1; if (l >= n) break; const r = l + 1;
        if (r < n && pri[r] < pri[l]) l = r;
        if (pri[l] >= p) break;
        ids[i] = ids[l]; pri[i] = pri[l]; i = l;
      }
      ids[i] = id; pri[i] = p;
    }
    return top;
  }
}

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };

// 4.0: escape text that goes into innerHTML (names read back from a save could otherwise carry markup)
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
