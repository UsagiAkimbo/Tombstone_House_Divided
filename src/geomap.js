// 3.0 Free Play maps (and Mission 1 in Mississippi): terrain, rivers, coast, states and regions cut from the
// geography in geo.js. Returns the same shape as genMap in map.js, plus the states, cell-to-state grid, river and
// coast distances and the real capitals, so the rest of the game can use either kind of map.
import { rng, makeNoise, clamp } from './util.js';
import { W, H, CELL, GW, GH } from './map.js';
import { STATES, RIVERS, TOWNS, isSea, stateAt, elevAt, biomeAt, windowFor, toWorld, toGeo } from './geo.js';

export const REGION_STEP = 42.7; // metres between region seeds, as on the old 384 x 256 sandbox (9 x 6 regions)

export function genGeoMap(seed, size, stKey) {
  const G = windowFor(size, stKey);
  const R = rng(seed * 7919 + 17);
  const nz = makeNoise(seed), nz2 = makeNoise(seed + 101), nz3 = makeNoise(seed + 202);
  const VW = GW + 1, VH = GH + 1;
  const hv = new Float32Array(VW * VH);
  const geoAt = (x, z) => toGeo(G, x, z);
  // rivers in world space, with fords on the deep ones about every 70 m and at the river towns
  const rivers = RIVERS.map(([deep, name, pts]) => ({ deep, name, pts: pts.map(([lo, la]) => toWorld(G, lo, la)) }))
    .filter(r => r.pts.some(([x, z]) => x > -60 && z > -60 && x < W + 60 && z < H + 60));
  const fords = [];
  for (const r of rivers) {
    if (!r.deep) continue;
    let acc = 30 + R.range(0, 30);
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 2) {
        acc -= 2; if (acc > 0) continue;
        const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L;
        if (x > 12 && z > 12 && x < W - 12 && z < H - 12) fords.push([x, z]);
        acc = 62 + R.range(0, 26);
      }
    }
  }
  // river centrelines rasterised on the vertex grid; chamfer distance from each vertex to the nearest deep and shallow river
  const deepM = new Uint8Array(VW * VH), shalM = new Uint8Array(VW * VH);
  for (const r of rivers) for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= L; s += 0.5) {
      const vi = Math.round((ax + (bx - ax) * s / L) / CELL), vj = Math.round((az + (bz - az) * s / L) / CELL);
      if (vi >= 0 && vj >= 0 && vi < VW && vj < VH) (r.deep ? deepM : shalM)[vj * VW + vi] = 1;
    }
  }
  const dDeep = chamfer(deepM, VW, VH), dShal = chamfer(shalM, VW, VH);
  // near a river the distance is measured exactly to its line (smooth banks); further out the chamfer value will do
  const segs = []; for (const r of rivers) for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1]; segs.push({ ax, az, bx, bz, deep: r.deep, x0: Math.min(ax, bx) - 24, x1: Math.max(ax, bx) + 24, z0: Math.min(az, bz) - 24, z1: Math.max(az, bz) + 24 }); }
  const exact = (x, z, deep) => {
    let best = 1e9;
    for (const g of segs) {
      if (g.deep !== deep || x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue;
      const dx = g.bx - g.ax, dz = g.bz - g.az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / L));
      const d = (g.ax + dx * t - x) ** 2 + (g.az + dz * t - z) ** 2; if (d < best) best = d;
    }
    return Math.sqrt(best);
  };
  const vD = new Float32Array(VW * VH), vDeep = new Uint8Array(VW * VH);
  for (let vi = 0; vi < VW * VH; vi++) {
    let a = dDeep[vi] * CELL, b = dShal[vi] * CELL; const x = (vi % VW) * CELL, z = Math.floor(vi / VW) * CELL;
    if (a < 22) a = exact(x, z, true); if (b < 16) b = exact(x, z, false);
    if (a <= b + 4) { vD[vi] = a; vDeep[vi] = 1; } else vD[vi] = b;
  }
  const riverAtV = (i, j) => { const vi = clamp(j, 0, VH - 1) * VW + clamp(i, 0, VW - 1); return { d: vD[vi], deep: !!vDeep[vi] }; };
  // sea mask on the vertex grid, then distance to the coast (in vertices) both ways
  const sea = new Uint8Array(VW * VH);
  for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) { const [lo, la] = geoAt(i * CELL, j * CELL); sea[j * VW + i] = isSea(lo, la) ? 1 : 0; }
  const cd = distField(sea, VW, VH);
  const k = G.k / 46; // the geography's own scale against the State map's
  for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
    const x = i * CELL, z = j * CELL, vi = j * VW + i;
    const [lo, la] = geoAt(x, z);
    const n = nz.fbm(x * 0.012, z * 0.012, 5);
    let h = elevAt(lo, la, nz2.fbm(lo * 0.9, la * 0.9, 3)) + n * 6 - 3;
    // a little more relief in the uplands so they read as hills from the camera
    if (h > 6) h += (nz3.fbm(x * 0.03, z * 0.03, 3) - 0.45) * Math.min(6, (h - 6) * 0.8);
    // rivers
    const ri = riverAtV(i, j);
    const rw = ri.deep ? 6.5 : 3.0, bank = ri.deep ? 9 : 5;
    let ford = false; if (ri.deep && ri.d < rw + 2) for (const [fx, fz] of fords) if ((fx - x) ** 2 + (fz - z) ** 2 < 36) { ford = true; break; }
    // shallow rivers: a wadeable bed a little under the water line, so the water reads clearly
    if (ri.d < rw) h = ri.deep ? (ford ? 0.35 : -2.4) : 0.05 + 0.2 * (ri.d / rw) ** 2;
    else if (ri.d < rw + bank) { const t = (ri.d - rw) / bank, sm = t * t * (3 - 2 * t); h = 0.6 + (Math.max(h, 1.0) - 0.6) * sm; }
    // the coast: sea floor falls away, the shore is low and flat
    const c = cd[vi] * CELL;
    if (sea[vi]) h = Math.min(h, Math.max(-3, 0.3 - c * 0.2));
    else if (c < 10) h = Math.min(h, 0.6 + c * 0.22 + Math.max(0, h - 3) * (c / 10));
    // map edges rise a little
    const e = Math.min(x, W - x, z, H - z);
    if (e < 6) h += (6 - e) * 0.4;
    hv[vi] = h;
  }
  const heightAt = (x, z) => {
    const fx = clamp(x / CELL, 0, GW - 0.001), fz = clamp(z / CELL, 0, GH - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = hv[j * VW + i], b = hv[j * VW + i + 1], c = hv[(j + 1) * VW + i], d = hv[(j + 1) * VW + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  const water = new Uint8Array(GW * GH), slope = new Float32Array(GW * GH);
  const riverD = new Float32Array(GW * GH), coastD = new Float32Array(GW * GH);
  const stateKeys = Object.keys(STATES), cellState = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CELL + 1, z = j * CELL + 1, kk = j * GW + i;
    const h = heightAt(x, z);
    slope[kk] = Math.max(Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)), Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1))) / 2;
    water[kk] = h < -0.2 ? 2 : h < 0.45 ? 1 : 0;
    riverD[kk] = Math.min(riverAtV(i, j).d, riverAtV(i + 1, j + 1).d);
    coastD[kk] = (cd[j * VW + i] + cd[Math.min(VH - 1, j + 1) * VW + Math.min(VW - 1, i + 1)]) * 0.5 * CELL;
    const [lo, la] = geoAt(x, z);
    cellState[kk] = stateKeys.indexOf(stateAt(lo, la));
  }
  // regions: a jittered grid of seeds; each cell goes to the nearest seed in its own state, so regions keep to state lines
  const cols = Math.max(4, Math.round(W / REGION_STEP)), rows = Math.max(3, Math.round(H / REGION_STEP));
  const seeds = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = clamp((c + 0.5) * (W / cols) + R.range(-14, 14), 4, W - 4), z = clamp((r + 0.5) * (H / rows) + R.range(-12, 12), 4, H - 4);
    const kk = Math.floor(z / CELL) * GW + Math.floor(x / CELL);
    seeds.push({ x, z, st: cellState[kk] });
  }
  // a state with land on the map but no seed of its own gets one at its first land cell (so its towns have a region)
  const has = new Set(seeds.map(s => s.st));
  for (let kk = 0; kk < GW * GH && seeds.length < 250; kk++) {
    if (water[kk] === 2 || has.has(cellState[kk])) continue;
    let n = 0; for (let q = kk; q < GW * GH; q += 7) if (cellState[q] === cellState[kk] && water[q] !== 2) n++;
    if (n < 25) { has.add(cellState[kk]); continue; }
    has.add(cellState[kk]); seeds.push({ x: (kk % GW) * CELL + 1, z: Math.floor(kk / GW) * CELL + 1, st: cellState[kk] });
  }
  const byState = new Map(); seeds.forEach((s, id) => { if (!byState.has(s.st)) byState.set(s.st, []); byState.get(s.st).push(id); });
  const regionMap = new Uint8Array(GW * GH).fill(255);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const kk = j * GW + i; if (water[kk] === 2) continue;
    const x = i * CELL + 1 + (nz.fbm(i * 0.08, j * 0.08, 3) - 0.5) * 22, z = j * CELL + 1 + (nz.fbm(i * 0.08 + 50, j * 0.08, 3) - 0.5) * 22;
    const list = byState.get(cellState[kk]) || seeds.map((_, id) => id);
    let best = list[0], bd = 1e9;
    for (const s of list) { const dx = seeds[s].x - x, dz = seeds[s].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = s; } }
    regionMap[kk] = best;
  }
  const regions = seeds.map((s, id) => ({ id, cx: 0, cz: 0, n: 0, owner: -1, blight: 0, cult: 0, nb: [], biome: 'lowland', name: '', state: stateKeys[s.st] }));
  for (let kk = 0; kk < GW * GH; kk++) { const r = regionMap[kk]; if (r === 255) continue; regions[r].cx += (kk % GW) * CELL + 1; regions[r].cz += Math.floor(kk / GW) * CELL + 1; regions[r].n++; }
  const nbSet = regions.map(() => new Set());
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const a = regionMap[j * GW + i]; if (a === 255) continue;
    if (i + 1 < GW) { const b = regionMap[j * GW + i + 1]; if (b !== 255 && b !== a) { nbSet[a].add(b); nbSet[b].add(a); } }
    if (j + 1 < GH) { const b = regionMap[(j + 1) * GW + i]; if (b !== 255 && b !== a) { nbSet[a].add(b); nbSet[b].add(a); } }
  }
  // the real capitals that fall on the map, and the region each sits in
  const capitals = [];
  for (const key of stateKeys) {
    const S = STATES[key]; if (!S.capital) continue;
    const [cx, cz] = toWorld(G, S.capital[1], S.capital[2]);
    if (cx < 14 || cz < 14 || cx > W - 14 || cz > H - 14) continue;
    const kk = Math.floor(cz / CELL) * GW + Math.floor(cx / CELL);
    if (regionMap[kk] === 255 || stateKeys[cellState[kk]] !== key) continue;
    capitals.push({ state: key, name: S.capital[0], x: cx, z: cz, region: regionMap[kk] });
  }
  // region names: the most important real town of the period that lies inside the region (TOWNS is listed by
  // importance), else the nearest unused town close by, else an invented country name. Capitals name their regions.
  const taken = new Set(capitals.map(c => c.name + '|' + c.state));
  const inRegion = new Map(); // region -> [town names in order]
  for (const key of stateKeys) for (const [nm, lo, la] of TOWNS[key] || []) {
    const [x, z] = toWorld(G, lo, la); if (x < 1 || z < 1 || x > W - 1 || z > H - 1) continue;
    // river towns sit on the bank: look a few cells round for dry ground of the town's own state
    let kk = -1;
    for (let r = 0; r <= 4 && kk < 0; r++) for (let dj = -r; dj <= r && kk < 0; dj++) for (let di = -r; di <= r; di++) {
      const i = Math.floor(x / CELL) + di, j = Math.floor(z / CELL) + dj; if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const q = j * GW + i; if (regionMap[q] !== 255 && stateKeys[cellState[q]] === key) { kk = q; break; }
    }
    if (kk < 0) continue; const rid = regionMap[kk];
    if (!inRegion.has(rid)) inRegion.set(rid, []); inRegion.get(rid).push({ nm, key, x, z });
  }
  const GENERIC = ['Cotton Bend', 'Hawk Ridge', 'Black Creek', 'Saltlick', 'Ember Flats', 'Widow Hollow', 'Magnolia Run', 'Cypress Deep', 'Iron Gap', 'Bluestem', 'Lantern Ford', 'Copperhead', 'Gallows Draw', 'Sweetwater', 'Red Bluff', 'Thistle Downs', 'Owl Roost', 'Sable Marsh', 'Coyote Wells', 'Bonepile', 'Dry Fork', 'Pale Rock', 'Sutter Pines', 'Whistle Pass', 'Lone Elm', 'Crow Point', 'Painted Gulch', 'Brimstone', 'Mule Crossing', 'Hollis Field', 'Kettle Lake', 'Goshen', 'Rattler Butte', 'Juniper', 'Cold Spring', 'Gray Pines', 'Dutchman Flat', 'Ghost Bayou', 'Longhorn', 'Starfall', 'Deadwater', 'Featherstone', 'Sorrow Creek', 'Tin Cup', 'Rosemead', 'Haystack', 'Mesquite', 'Quarry Hill', 'Vesper', 'Possum Trot', 'Brier Patch', 'Muscadine', 'Indigo Landing', 'Turpentine Camp', 'Sorghum Mill', 'Dogwood', 'Laurel Grove', 'Hickory Flat', 'Pine Barren', 'Live Oak', 'Sandhill', 'Canebrake', 'Cedar Glade', 'Wolf Pen', 'Buzzard Roost', 'Bear Wallow', 'Shady Grove', 'Sugar Tree', 'Pigeon Roost', 'Big Lick', 'Cane Bottom', 'Bitter Creek', 'Panther Branch', 'Scuffletown', 'Frog Level', 'Burnt Corn', 'Lick Skillet', 'Shake Rag', 'Hard Labor', 'Needmore', 'Hurricane Shoals', 'Flat Rock', 'Bald Knob', 'Gourdvine', 'Rabbit Hash', 'Sulphur Springs', 'Hogeye', 'Gum Swamp', 'Bee Branch', 'Plum Thicket', 'Grindstone', 'Chinquapin', 'Ironwood', 'Tar Kiln', 'Sawdust', 'Calico Rock', 'Polecat', 'Bluff Spring', 'Dead Man\'s Bend', 'Old Fort', 'Mustang Draw', 'Comanche Gap', 'Painted Rock', 'Agua Fria', 'Ojo Seco', 'Mal Pais', 'Tinaja', 'Jornada', 'Piedra Pintada', 'Llano Seco'];
  for (let i = GENERIC.length - 1; i > 0; i--) { const j = R.int(i + 1); [GENERIC[i], GENERIC[j]] = [GENERIC[j], GENERIC[i]]; }
  let gi = 0; const usedNames = new Set();
  const nameFor = (rg, id) => {
    for (const t of inRegion.get(id) || []) if (!taken.has(t.nm + '|' + t.key)) { taken.add(t.nm + '|' + t.key); return t.nm; }
    // nearest unused town of the same state within about a region's width
    let best = null, bd = (REGION_STEP * 0.75) ** 2;
    for (const [nm, lo, la] of TOWNS[rg.state] || []) { if (taken.has(nm + '|' + rg.state)) continue; const [x, z] = toWorld(G, lo, la); const d = (x - rg.cx) ** 2 + (z - rg.cz) ** 2; if (d < bd) { bd = d; best = nm; } }
    if (best) { taken.add(best + '|' + rg.state); return best; }
    while (gi < GENERIC.length && usedNames.has(GENERIC[gi])) gi++;
    return gi < GENERIC.length ? GENERIC[gi++] : `Open Country ${id}`;
  };
  regions.forEach((rg, id) => {
    rg.nb = [...nbSet[id]];
    if (rg.n) { rg.cx /= rg.n; rg.cz /= rg.n; } else { rg.cx = seeds[id].x; rg.cz = seeds[id].z; }
    if (rg.state === 'MX') { rg.closed = true; rg.name = rg.n ? `Mexico (${['Coahuila', 'Chihuahua', 'Nuevo León', 'Tamaulipas', 'Sonora'][id % 5]})` : 'Mexico'; }
    const [lo, la] = geoAt(rg.cx, rg.cz);
    const kk = Math.floor(rg.cz / CELL) * GW + Math.floor(rg.cx / CELL);
    rg.biome = biomeAt(lo, la, rg.state, (coastD[kk] || 99) / G.k, (riverD[kk] || 999) / G.k, nz2.n2(rg.cx * 0.03, rg.cz * 0.03));
    rg.river = riverD[kk] < 30;
  });
  // names in three passes: capitals, towns inside their regions, then the rest
  for (const rg of regions) { const cap = capitals.find(c => c.region === rg.id); if (cap) { rg.name = cap.name; usedNames.add(rg.name); } }
  for (const rg of regions) { if (rg.name || rg.closed) continue; for (const t of inRegion.get(rg.id) || []) if (!taken.has(t.nm + '|' + t.key)) { taken.add(t.nm + '|' + t.key); rg.name = t.nm; usedNames.add(rg.name); break; } }
  for (const rg of regions) if (!rg.name && !rg.closed) { rg.name = nameFor(rg, rg.id); usedNames.add(rg.name); }
  // keep the region count inside the one-byte region grid
  if (regions.length > 254) throw new Error('too many regions');
  const nearRiver = (x, z) => { const kk = Math.floor(clamp(z, 0, H - 1) / CELL) * GW + Math.floor(clamp(x, 0, W - 1) / CELL); return riverD[kk] < 24; };
  const coast = (x, z) => { const kk = Math.floor(clamp(z, 0, H - 1) / CELL) * GW + Math.floor(clamp(x, 0, W - 1) / CELL); return coastD[kk] < 14; };
  return { seed, style: 'geo', size, stKey, G, hv, VW, VH, heightAt, water, slope, regionMap, regions, fords: fords.map(f => f[1]), fordPts: fords, R,
    riverD, coastD, cellState, stateKeys, capitals, rivers, nearRiver, coast };
}

// chamfer (3-4) distance in vertices from each vertex to the nearest marked vertex
function chamfer(src, w, h) {
  const out = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) out[k] = src[k] ? 0 : 1e6;
  const D = 1.4142;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; let v = out[k];
    if (i > 0) v = Math.min(v, out[k - 1] + 1);
    if (j > 0) { v = Math.min(v, out[k - w] + 1); if (i > 0) v = Math.min(v, out[k - w - 1] + D); if (i < w - 1) v = Math.min(v, out[k - w + 1] + D); }
    out[k] = v;
  }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {
    const k = j * w + i; let v = out[k];
    if (i < w - 1) v = Math.min(v, out[k + 1] + 1);
    if (j < h - 1) { v = Math.min(v, out[k + w] + 1); if (i < w - 1) v = Math.min(v, out[k + w + 1] + D); if (i > 0) v = Math.min(v, out[k + w - 1] + D); }
    out[k] = v;
  }
  return out;
}
// city-block distance in vertices from each cell to the nearest cell of the other kind (0/1 mask)
function distField(mask, w, h) {
  const out = new Float32Array(w * h).fill(1e6);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, m = mask[k];
    if ((i > 0 && mask[k - 1] !== m) || (j > 0 && mask[k - w] !== m) || (i < w - 1 && mask[k + 1] !== m) || (j < h - 1 && mask[k + w] !== m)) out[k] = 0;
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (i > 0) out[k] = Math.min(out[k], out[k - 1] + 1); if (j > 0) out[k] = Math.min(out[k], out[k - w] + 1); }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (i < w - 1) out[k] = Math.min(out[k], out[k + 1] + 1); if (j < h - 1) out[k] = Math.min(out[k], out[k + w] + 1); }
  return out;
}
