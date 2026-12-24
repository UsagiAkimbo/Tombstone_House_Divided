import { rng, makeNoise, clamp } from './util.js';
import { BIOMES, F } from './data.js';

// 3.0: the map's size varies (Free Play State, Region and Nation maps). These are live bindings: setMapSize is called
// before a Sim is built, and every module that imports them sees the new values.
export const CELL = 2;
export let W = 384, H = 256, GW = W / CELL, GH = H / CELL;
export function setMapSize(w, h) { W = w; H = h; GW = w / CELL; GH = h / CELL; }
export const WATER_Y = 0;

// River centerline x as a function of z (north at z=0 to the gulf in the south)
export function riverX(z, seed) {
  return 250 + Math.sin(z * 0.035 + seed * 0.7) * 14 + Math.sin(z * 0.011 + seed) * 10;
}

// style: 'frontier' (the continent: plains and desert in the west) or 'georgia' (Mission 1: piedmont red hills in the
// north, cotton lowland and pine woods in the middle, cypress swamp in the south-east; no western mesas)
export function genMap(seed, style = 'frontier') {
  const GA = style === 'georgia';
  const R = rng(seed * 7919 + 17);
  const nz = makeNoise(seed);
  const nz2 = makeNoise(seed + 101);
  // heights on vertex grid (GW+1)x(GH+1), vertex spacing CELL
  const VW = GW + 1, VH = GH + 1;
  const hv = new Float32Array(VW * VH);
  const fords = [40 + R.int(20), 115 + R.int(25), 185 + R.int(15)];
  const coastZ = (x) => 238 + Math.sin(x * 0.05) * 5 + nz.fbm(x * 0.03, 3.3) * 8;
  for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
    const x = i * CELL, z = j * CELL;
    const west = clamp(1 - x / 260, 0, 1); // west is higher plateau
    let h = 2.2 + west * 7 + nz.fbm(x * 0.012, z * 0.012, 5) * 7 - 3.2;
    // ridges / mesas in southwest badlands
    const mesa = nz2.fbm(x * 0.03, z * 0.03, 3);
    if (!GA && x < 170 && z > 150) h += Math.max(0, mesa - 0.55) * 30;
    if (GA && z < 100) h += Math.max(0, mesa - 0.5) * 7; // rolling piedmont
    // hills band (middle)
    if (x > 140 && x < 230) h += Math.max(0, nz2.fbm(x * 0.02 + 9, z * 0.02, 4) - 0.5) * 18;
    // river
    const rx = riverX(z, seed);
    const d = Math.abs(x - rx);
    let rw = 5.5 + z * 0.012;
    let ford = false;
    for (const fz of fords) if (Math.abs(z - fz) < 5) ford = true;
    if (d < rw) h = ford ? 0.35 : -2.4;
    else if (d < rw + 9) { const t = (d - rw) / 9; const sm = t * t * (3 - 2 * t); h = 0.6 + (Math.max(h, 1.0) - 0.6) * sm; }
    // gulf coast in the south-east
    if (x > 190) {
      const cz = coastZ(x);
      if (z > cz) h = Math.min(h, 0.5 - (z - cz) * 0.5);
      else if (z > cz - 8) h = Math.min(h, 0.6 + (cz - z) * 0.25);
    }
    // ponds in bayou
    const pond = nz2.fbm(x * 0.05 + 40, z * 0.05, 3);
    if (x > 190 && x < 330 && z > 170 && pond > 0.66) h = Math.min(h, 0.6 - (pond - 0.66) * 25);
    // edges
    const e = Math.min(x, W - x, z, H - z);
    if (e < 6) h += (6 - e) * 0.4;
    hv[j * VW + i] = h;
  }
  const heightAt = (x, z) => {
    const fx = clamp(x / CELL, 0, GW - 0.001), fz = clamp(z / CELL, 0, GH - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = hv[j * VW + i], b = hv[j * VW + i + 1], c = hv[(j + 1) * VW + i], d = hv[(j + 1) * VW + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  // cell grids
  const water = new Uint8Array(GW * GH); // 1 shallow (passable ford), 2 deep
  const slope = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CELL + 1, z = j * CELL + 1;
    const h = heightAt(x, z);
    const s = Math.max(Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)), Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1))) / 2;
    slope[j * GW + i] = s;
    water[j * GW + i] = h < -0.2 ? 2 : h < 0.45 ? 1 : 0;
  }
  // regions: jittered grid of seeds
  const seeds = [];
  const cols = 9, rows = 6;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c + 0.5) * (W / cols) + R.range(-14, 14);
    const z = (r + 0.5) * (H / rows) + R.range(-12, 12);
    seeds.push({ x, z });
  }
  const regionMap = new Uint8Array(GW * GH).fill(255);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i;
    if (water[k] === 2) continue;
    const x = i * CELL + 1 + (nz.fbm(i * 0.08, j * 0.08, 3) - 0.5) * 22;
    const z = j * CELL + 1 + (nz.fbm(i * 0.08 + 50, j * 0.08, 3) - 0.5) * 22;
    let best = 0, bd = 1e9;
    for (let s = 0; s < seeds.length; s++) {
      const dx = seeds[s].x - x, dz = seeds[s].z - z; const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = s; }
    }
    regionMap[k] = best;
  }
  // build region list with land centroid
  const regions = seeds.map((s, id) => ({ id, cx: 0, cz: 0, n: 0, owner: -1, blight: 0, cult: 0, nb: [], biome: 'lowland', name: '' }));
  for (let k = 0; k < GW * GH; k++) {
    const r = regionMap[k]; if (r === 255) continue;
    regions[r].cx += (k % GW) * CELL + 1; regions[r].cz += Math.floor(k / GW) * CELL + 1; regions[r].n++;
  }
  const nbSet = regions.map(() => new Set());
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const a = regionMap[j * GW + i]; if (a === 255) continue;
    if (i + 1 < GW) { const b = regionMap[j * GW + i + 1]; if (b !== 255 && b !== a) { nbSet[a].add(b); nbSet[b].add(a); } }
    if (j + 1 < GH) { const b = regionMap[(j + 1) * GW + i]; if (b !== 255 && b !== a) { nbSet[a].add(b); nbSet[b].add(a); } }
  }
  const NAMES = ['Cotton Bend', 'Hawk Ridge', 'Black Creek', 'Saltlick', 'Ember Flats', 'Widow Hollow', 'Magnolia Run', 'Cypress Deep', 'Iron Gap', 'Bluestem', 'Lantern Ford', 'Copperhead', 'Ash Mesa', 'Gallows Draw', 'Sweetwater', 'Red Bluff', 'Thistle Downs', 'Owl Roost', 'Sable Marsh', 'Coyote Wells', 'Bonepile', 'Dry Fork', 'Pale Rock', 'Sutter Pines', 'Whistle Pass', 'Lone Elm', 'Crow Point', 'Painted Gulch', 'Brimstone', 'Silver Tongue', 'Mule Crossing', 'Hollis Field', 'Kettle Lake', 'Shiloh Bend', 'Goshen', 'Rattler Butte', 'Juniper', 'Cold Spring', 'Gray Pines', 'Dutchman Flat', 'Ghost Bayou', 'Longhorn', 'Starfall', 'Deadwater', 'Featherstone', 'Sorrow Creek', 'Paradise', 'Tin Cup', 'Rosemead', 'Haystack', 'Mesquite', 'Quarry Hill', 'Lowell', 'Vesper'];
  const nameOrder = (GA ? GA_NAMES : NAMES).slice(); for (let i = nameOrder.length - 1; i > 0; i--) { const j = R.int(i + 1); [nameOrder[i], nameOrder[j]] = [nameOrder[j], nameOrder[i]]; }
  regions.forEach((rg, id) => {
    rg.nb = [...nbSet[id]];
    if (rg.n) { rg.cx /= rg.n; rg.cz /= rg.n; } else { rg.cx = seeds[id].x; rg.cz = seeds[id].z; }
    rg.name = nameOrder[id % nameOrder.length];
    const x = rg.cx, z = rg.cz;
    const wet = Math.abs(x - riverX(z, seed)) < 40 && z > 120;
    let b;
    if (x > 220) b = z > 165 ? 'bayou' : (nz2.n2(x * 0.02, z * 0.02) > 0.5 ? 'pine' : 'lowland');
    else if (x > 140) b = nz.n2(x * 0.03, z * 0.03) > 0.55 ? 'hills' : (z < 110 ? 'pine' : 'lowland');
    else if (x > 70) b = z > 160 ? 'badlands' : 'plains';
    else b = z > 120 ? 'desert' : 'plains';
    if (wet && b !== 'bayou' && x > 200) b = 'bayou';
    if (GA) {
      const n = nz.n2(x * 0.03, z * 0.03);
      b = z < 90 ? (n > 0.5 ? 'hills' : 'pine') : (z > 195 && x > 210) || (wet && z > 160) ? 'bayou' : n > 0.62 ? 'pine' : n < 0.24 ? 'hills' : 'lowland';
    }
    rg.biome = b;
  });
  // cell biome blend source for rendering
  return { seed, style, hv, VW, VH, heightAt, water, slope, regionMap, regions, fords, R };
}

// pick nearest land region to point
export function nearestRegion(map, x, z, exclude) {
  let best = -1, bd = 1e9;
  for (const r of map.regions) {
    if (!r.n || r.n < 60 || (exclude && exclude.has(r.id))) continue;
    const d = (r.cx - x) ** 2 + (r.cz - z) ** 2;
    if (d < bd) { bd = d; best = r.id; }
  }
  return best;
}

// Scatter static content (trees, herds, silver, props). Returns arrays.
export function scatter(map) {
  const { R, regions, regionMap, water, slope, heightAt } = map;
  const nz = makeNoise(map.seed + 555);
  const trees = [], herds = [], silver = [], props = [];
  const cellOk = (x, z) => {
    if (x < 6 || z < 6 || x > W - 6 || z > H - 6) return false;
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = j * GW + i;
    return water[k] === 0 && slope[k] < 1.6;
  };
  // trees: noise patches per biome density
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i; const rgi = regionMap[k]; if (rgi === 255) continue;
    const b = BIOMES[regions[rgi].biome];
    const x = i * CELL + R.range(0.2, 1.8), z = j * CELL + R.range(0.2, 1.8);
    if (!cellOk(x, z)) continue;
    const patch = nz.fbm(x * 0.035, z * 0.035, 4);
    const p = b.trees * Math.max(0, patch - 0.42) * 3.2;
    if (R() < p * 0.55) {
      const kind = b.cactus ? 3 : (regions[rgi].biome === 'bayou' ? 2 : (regions[rgi].biome === 'pine' || patch > 0.6) ? 0 : 1);
      trees.push({ x, z, s: R.range(0.8, 1.35), kind, rot: R() * 6.28 });
    }
  }
  // herds and silver per region
  for (const rg of regions) {
    if (!rg.n) continue;
    const b = BIOMES[rg.biome];
    const nh = b.herds + (R() < 0.5 ? 1 : 0);
    for (let h = 0; h < nh; h++) {
      for (let tries = 0; tries < 20; tries++) {
        const x = rg.cx + R.range(-18, 18), z = rg.cz + R.range(-18, 18);
        if (cellOk(x, z) && regionMap[Math.floor(z / CELL) * GW + Math.floor(x / CELL)] === rg.id) { herds.push({ x, z, kind: (rg.biome === 'plains' ? 1 : 0) }); break; }
      }
    }
    const ns = (b.silver || 0) + (R() < 0.35 ? 1 : 0);
    for (let s = 0; s < ns; s++) {
      for (let tries = 0; tries < 20; tries++) {
        const x = rg.cx + R.range(-20, 20), z = rg.cz + R.range(-20, 20);
        if (cellOk(x, z) && regionMap[Math.floor(z / CELL) * GW + Math.floor(x / CELL)] === rg.id) { silver.push({ x, z }); break; }
      }
    }
    // fence / stone wall lines for cover in settled lands
    if (['lowland', 'plains', 'pine', 'hills'].includes(rg.biome)) {
      const nf = 2 + R.int(4);
      for (let f = 0; f < nf; f++) {
        const x0 = rg.cx + R.range(-22, 22), z0 = rg.cz + R.range(-22, 22);
        const ang = R() < 0.5 ? 0 : Math.PI / 2; const a2 = ang + R.range(-0.25, 0.25);
        const segs = 3 + R.int(6); const type = (rg.biome === 'hills' || R() < 0.3) ? 1 : 0; // 0 fence, 1 stone wall
        for (let s = 0; s < segs; s++) {
          const x = x0 + Math.cos(a2) * s * 2.4, z = z0 + Math.sin(a2) * s * 2.4;
          if (!cellOk(x, z)) break;
          props.push({ x, z, rot: a2, type, hp: type ? 3 : 1 });
        }
      }
    }
    // boulders
    const nb = rg.biome === 'badlands' || rg.biome === 'desert' || rg.biome === 'hills' ? 6 : 2;
    for (let s = 0; s < nb; s++) {
      const x = rg.cx + R.range(-24, 24), z = rg.cz + R.range(-24, 24);
      if (cellOk(x, z)) props.push({ x, z, rot: R() * 6.28, type: 2, hp: 99, s: R.range(0.7, 1.6) });
    }
  }
  return { trees, herds, silver, props };
}

// Mission 1 region names: middle Georgia, 1863 (rivers and counties of the real state, the rest invented)
const GA_NAMES = ['Ocmulgee Bend', 'Oconee Ford', 'Flint River', 'Ogeechee Landing', 'Altamaha Reach', 'Satilla Marsh', 'Canoochee', 'Red Clay Hills', 'Fall Line', 'Sandhill',
  'Pine Barren', 'Live Oak', 'Laurel Grove', 'Hickory Flat', 'Muscadine', 'Indigo Landing', 'Rice Landing', 'Turpentine Camp', 'Sorghum Mill', 'Dogwood',
  'Brier Patch', 'Possum Trot', 'Ebenezer', 'Broad River', 'Elbert Rise', 'Cotton Bend', 'Magnolia Run', 'Cypress Deep', 'Sweetwater', 'Red Bluff',
  'Sable Marsh', 'Hollis Field', 'Shiloh Bend', 'Goshen', 'Rosemead', 'Featherstone', 'Sorrow Creek', 'Black Creek', 'Widow Hollow', 'Lantern Ford',
  'Owl Roost', 'Thistle Downs', 'Gray Pines', 'Cold Spring', 'Juniper', 'Kettle Lake', 'Haystack', 'Quarry Hill', 'Mule Crossing', 'Copperhead',
  'Pigeon Roost', 'Tobesofkee', 'Echeconnee', 'Big Sandy', 'Toccoa Gap', 'Ichawaynochaway'];
export const START_POINTS = {
  [F.compact]: [325, 175],
  [F.union]: [325, 45],
  [F.cherokee]: [185, 110],
  [F.comanche]: [55, 70],
  [F.outlaws]: [80, 205],
  [F.hollow]: [215, 222],
};
