// three.js renderer: terrain, water, sky, lights, nature, buildings, units, selection, fog of war.
import * as THREE from 'three';
import { W, H, CELL, GW, GH, WATER_Y } from './map.js';
import { trainPos, trainIndex } from './trains.js';
import { FACTIONS, F, ROLES, BUILDINGS, BIOMES } from './data.js';
import { makeUnitGeos, makeBlenderBuildingGeos, makeBlenderTreeGeos, makeNatureGeos, makeSoldierGeos, SOLDIER_META, SOLDIER_TEX_URI, makeSoldierSkinGeos, SOLDIER_RIG_META, makeUnionGeos, UNION_TEX_URI, makeWorkerGeos, WORKER_FIGS, WORKER_TEX_URI } from './assets.js';
import { bakeWorkerClips, FPS as WORKER_FPS } from './workerAnim.js';
import { WORKER_META } from './workers.js';
import { bakeUnionClips, FPS as UNION_FPS } from './unionAnim.js';
import { UNION_META } from './union.js';
import { FX } from './fx.js';
import { Post } from './post.js';
import { buildSplat, requestDetail, detailReady, patchTerrainShader, TERRAIN_COLOR } from './terrain.js';
import { lensFrame, manDim, slabLevels, LENS_DIM, KEEP_ABOVE, KEEP_BELOW, KEEP_UNIT, SLAB_T } from './lens.js';
import { ROOMS } from './rooms.js';
import { STOREY_SHOW } from './garrison.js';

const NEUTRAL = 6;
// grass blade colours (linear), matched to the painted grass and dry grass ramps
const GRASS_LUSH = [0.075, 0.14, 0.025], GRASS_DRY = [0.26, 0.2, 0.08];
export const QUALITY = {
  high: { shadow: 2048, pr: 2, grass: 9000, post: 'high', env: true, lod: 1.0, label: 'High' },
  medium: { shadow: 1024, pr: 1.5, grass: 4000, post: 'medium', env: true, lod: 0.85, label: 'Medium' },
  low: { shadow: 0, pr: 1, grass: 0, post: 'low', env: false, lod: 0.6, label: 'Low' },
};
// 4.4: ordered 4x4 dither for the interior lens's screen-door fade (other levels, men on other floors)
const BAYER = 'float lensBayer(vec2 a){ a = mod(floor(a), 4.0); vec2 h = floor(a * 0.5); float b1 = fract(dot(h, vec2(0.5, h.y * 0.75))); float b0 = fract(dot(a, vec2(0.5, a.y * 0.75))); return b1 * 0.25 + b0 + 0.03125; }\n';
const SKIN = [[0.24, 0.15, 0.1], [0.36, 0.23, 0.15], [0.55, 0.38, 0.26], [0.78, 0.6, 0.46], [0.88, 0.72, 0.6]];
const NEUTRAL_COL = new THREE.Color(0x9a8a6a);
const LOOK_ALIAS = { alliance: ['cherokee', 'comanche'] }; // 3.0: a Free Play power that borrows two kits
const UMESH = { worker: 'worker', healer: 'healer', line: 'man', sharp: 'man' };
// The Compact's line infantry use the textured soldier model (three LODs); everyone else keeps the procedural figures.
const COMPACT = FACTIONS.findIndex(f => f.key === 'compact');
const GLOW_CAP = 900;
const ADEPT_ON_FOOT = new Set(['line', 'sharp', 'healer']); // 3.7: these lines' adept walks with them as the conjurer figure
const meshOf = (role, f) => (role === 'line' && f === COMPACT) ? 'soldier' : (UMESH[role] || ROLES[role].mesh);
// 3.4: Free Play powers dress their infantry and riders in their own kit (assets.js KIT); the corpse keeps the base figure
const KIT_LOOKS = new Set(['barons', 'alliance', 'rival', 'outsider']);
const KIT_ROLES = { line: 'man_', sharp: 'man_', cav: 'rider_' };
const corpseKey = (k) => k.startsWith('man_') ? 'man' : k.startsWith('rider_') ? 'rider' : k;
const SOLDIER_LOD = [55, 115];
// 2.5: the Union's line infantry use Mr. Pena's Union infantryman, GPU-skinned from a bone texture (see skinChunk).
const UNION_LOD = [40, 80];         // camera distance for LOD0 -> LOD1 -> LOD2 (scaled by the quality preset)
const UNION_BLEND = 0.18, UNION_BLEND_SLOW = 0.35; // crossfade between clips (s); the slow one for dropping prone or kneeling
const UNION_CAP = { union0: 240, union1: 600, union2: 900 };
let _unionBake = null; // clips are built from code once per page (a few ms)
// 4.2: the Compact soldier plays the same clips on his own proportions: his rows follow the Union man's in one bone texture
// (so both share the skinned depth, see-through and outline materials). Mesh keys csol0-2; without float vertex textures
// he keeps the old limb-swing figure ('soldier0-2').
const unionBake = () => {
  if (_unionBake) return _unionBake;
  const U = bakeUnionClips(UNION_META), S = bakeUnionClips(SOLDIER_RIG_META), rows = U.rows + S.rows;
  const data = new Float32Array(U.width * rows * 4); data.set(U.data); data.set(S.data, U.data.length);
  const sClips = {}; for (const k in S.clips) sClips[k] = Object.assign({}, S.clips[k], { start: S.clips[k].start + U.rows });
  return (_unionBake = { data, width: U.width, rows, clips: U.clips, sClips, maxErr: Math.max(U.maxErr, S.maxErr) });
};
const CSOL_CAP = { csol0: 240, csol1: 600, csol2: 900 };
// 4.1: workers and Homesteaders use Mr. Pena's worker figures (woman in a headwrap, Irishman in a brown cap, ...), GPU-skinned
// the same way from their own bone texture. Each worker keeps one figure for life (picked from its id). Mesh keys: wk_<fig><lod>.
const WORKER_LOD = [24, 60]; // camera distance for LOD0 -> LOD1 -> LOD2 (scaled by the quality preset)
const WORKER_CAP = [160, 400, 600];
const WORKER_ROLES = new Set(['worker', 'homesteader']);
const WORK_CLIP = [null, 'chop', 'mine', 'hoe', 'butcher', 'build']; // s.working: 1 chop, 2 dig/mine, 3 hoe, 4 butcher, 5 hammer
let _workerBake = null;
const workerBake = () => _workerBake || (_workerBake = bakeWorkerClips(WORKER_META));
const figOf = (id) => WORKER_FIGS[Math.floor((Math.imul((id | 0) + 7, 2654435761) >>> 0) / 4294967296 * WORKER_FIGS.length)]; // high bits: an even mix
// Selection highlight (2.3): the UI palette's gold (--gold #d8b04a) for your own units and buildings, its red lightened
// (#c8463a) for anyone else's, warm ink (--ink #f0e6d0, dimmed) for hover. Stored before tone mapping, so after ACES at
// the day exposure they show on screen as those hex colours (night exposure makes them a touch brighter).
const SLAB_WOOD = [0.2, 0.13, 0.075], SLAB_STONE = [0.15, 0.14, 0.13]; // 4.4: lens floor boards, cellar flags (linear)
const SEL_OWN = [0.5707, 0.2874, 0.0352], SEL_ENEMY = [0.4042, 0.0556, 0.0408], SEL_HOVER = [1.11, 0.744, 0.357];
const RING_W = 0.045;   // ring stroke as a fraction of its radius (2.2 and earlier: 0.18, so 75% thinner)
const OUTLINE_PX = 1.6; // selected-unit outline width in CSS pixels (constant on screen at any zoom)
const fv3 = (c) => `vec3(${c.map(fx4).join(',')})`;
// Blender trees (2.3). Variant order is fixed: the index is stored per tree.
const TREE_KEYS = ['tree_longleaf', 'tree_loblolly', 'tree_liveoak', 'tree_magnolia', 'tree_cypress', 'tree_deadpine', 'tree_deadoak', 'cactus'];
const TREE_LOD = [85, 170]; // camera-to-tree distance for LOD0 -> LOD1 -> LOD2 (scaled by the quality preset)
const CARRY_CODE = { food: 10, wood: 20, silver: 30, glass: 40 }; // packed with the skin index into aAnim.z
const BLD_LOD = [85, 165];         // camera-to-building distance for building LOD0 -> LOD1 -> LOD2 (scaled by the quality preset)
const BLD_SCORCH = `float bHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float bNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;      // camera-to-squad distance for LOD0 -> LOD1 -> LOD2 (scaled by the quality preset)
const fx4 = (v) => v.toFixed(4);
const smoothstep01 = (u) => u * u * (3 - 2 * u);
let sharedGL = null; // see Renderer constructor
// limb pivots: codes 1-4 are the procedural figures; 5 (legs) and 6 (arms) are the soldier, with a skin weight in the fraction
const LIMB_PIVOT = `float al = abs(aLimb);
        float lp = al < 1.5 ? 0.46 : al < 2.5 ? 0.92 : al < 3.5 ? 0.8 : al < 4.5 ? 3.0 : al < 5.75 ? ${fx4(SOLDIER_META.hip)} : ${fx4(SOLDIER_META.shoulder)};
        float lz = al < 4.5 ? 0.0 : al < 5.75 ? ${fx4(SOLDIER_META.hipZ)} : ${fx4(SOLDIER_META.shoulderZ)};
        float lw = al < 4.5 ? 1.0 : clamp(1.0 - fract(al) / 0.45, 0.0, 1.0);`;

// Instanced GPU skinning (2.5). Per vertex: 4 joints and weights (aJ, aW). Per instance aSk = (row A, row B, blend):
// rows of the bone texture (3 RGBA texels per bone: its 3x4 matrix), row A may have a fraction (SK_LERP blends it with
// the next row, 30 fps clips stay smooth at any frame rate), row B is the frozen pose of the clip being faded out.
const skinChunk = (lerpRows) => `attribute vec4 aJ; attribute vec4 aW; attribute vec3 aSk; uniform sampler2D uBoneTex; uniform vec2 uBoneSize;
  mat4 skBone(float b, float row){ float y = (row + 0.5) / uBoneSize.y, x = (b * 3.0 + 0.5) / uBoneSize.x, dx = 1.0 / uBoneSize.x;
    vec4 r0 = texture2D(uBoneTex, vec2(x, y)), r1 = texture2D(uBoneTex, vec2(x + dx, y)), r2 = texture2D(uBoneTex, vec2(x + 2.0 * dx, y));
    return mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0); }
  mat4 skRow(float row){ mat4 m = skBone(aJ.x, row) * aW.x;
    if (aW.y > 0.0) m += skBone(aJ.y, row) * aW.y; if (aW.z > 0.0) m += skBone(aJ.z, row) * aW.z; if (aW.w > 0.0) m += skBone(aJ.w, row) * aW.w; return m; }
  mat4 skinMat(){ float ra = floor(aSk.x); mat4 m = skRow(ra);
    ${lerpRows ? 'float fr = aSk.x - ra; if (fr > 0.01) m = m * (1.0 - fr) + skRow(ra + 1.0) * fr;' : ''}
    if (aSk.z > 0.002) m = m * (1.0 - aSk.z) + skRow(aSk.y) * aSk.z;
    return m; }`;
function patchSkin(sh, lerpRows, uBone, uBoneSize) {
  sh.uniforms.uBoneTex = uBone; sh.uniforms.uBoneSize = uBoneSize;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + skinChunk(lerpRows))
    .replace('void main() {', 'void main() {\n  mat4 skM = skinMat();')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = normalize(mat3(skM) * objectNormal);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = (skM * vec4(transformed, 1.0)).xyz;');
}

// shared shader patch for every model material: team colour, skin, emissive parts, limb swing, wind
function patchModel(mat, opts = {}) {
  if (opts.skin) mat.customProgramCacheKey = () => 'unionskin' + (opts.lerp ? 1 : 0) + (opts.key || '');
  mat.onBeforeCompile = (sh) => {
    if (opts.skin) patchSkin(sh, opts.lerp, opts.skin.tex, opts.skin.size);
    sh.uniforms.uTime = mat.userData.uTime; sh.uniforms.uNight = mat.userData.uNight; sh.uniforms.uGlow = mat.userData.uGlow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aPart; attribute float aLimb; ${opts.anim ? 'attribute vec3 aAnim;' : ''}
      ${opts.bld ? 'attribute vec2 aBld; attribute vec3 aLens; varying float vObjY; varying vec2 vBld; varying vec3 vWp; varying vec3 vLens;' : ''}
      ${opts.anim ? 'varying float vDim;' : ''}
      uniform float uTime; uniform float uNight; varying float vEmit; ${opts.skin ? 'varying float vProp;' : ''}
      vec3 skinTone(float i){ return i<0.5?vec3(${SKIN[0]}):i<1.5?vec3(${SKIN[1]}):i<2.5?vec3(${SKIN[2]}):i<3.5?vec3(${SKIN[3]}):vec3(${SKIN[4]}); }`)
      .replace('#include <color_vertex>', `
      vColor = color;
      #ifdef USE_INSTANCING_COLOR
        if (aPart > 0.5 && aPart < 1.5) vColor = instanceColor * color.r;
        if (aPart > 5.5 && aPart < 6.5) vColor = instanceColor * color.r; // 4.1: team-coloured headgear on the far worker LOD
        if (aPart > 6.5 && aPart < 7.5) vColor = mix(vec3(1.0), instanceColor * 1.9, color.r); // and a lighter tint on the clothing (strength in color.r)
        if (aPart > 7.5) vColor = mix(color, instanceColor * (dot(color, vec3(0.3, 0.55, 0.15)) * 1.9), aPart - 8.0); // far LOD: strength in the fraction
      #endif
      ${opts.anim ? `if (aPart > 1.5 && aPart < 2.5) vColor = skinTone(mod(aAnim.z, 10.0));
      if (abs(aLimb) > 6.5) { float ct = mod(floor(aAnim.z / 10.0 + 0.01), 10.0);
        vColor *= ct < 1.5 ? vec3(0.86,0.70,0.36) : ct < 2.5 ? vec3(0.55,0.36,0.2) : ct < 3.5 ? vec3(0.78,0.8,0.84) : vec3(0.55,0.9,1.0); }` : 'if (aPart > 1.5 && aPart < 2.5) vColor = skinTone(1.0);'}
      vEmit = (aPart > 2.5 && aPart < 3.5) ? 1.0 : (aPart > 3.5 && aPart < 4.5) ? uNight * 1.6 : (aPart > 4.5) ? 0.35 : 0.0;
      if (aPart > 3.5 && aPart < 4.5) vColor = mix(vColor, vec3(1.0,0.72,0.35), uNight);
      ${opts.skin ? 'vProp = step(4.5, aPart); if (aPart > 6.5 && aPart < 7.5) vProp = 0.0; if (vProp > 0.5 || aPart > 6.5) vEmit = 0.0;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${opts.bld ? 'vObjY = position.y; vBld = aBld; vLens = aLens; vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;' : ''}
      ${opts.anim ? 'vDim = step(999.5, aAnim.z) * (1.0 - step(1999.5, aAnim.z));' : ''}
      ${opts.anim ? `
      { ${LIMB_PIVOT}
        float mv = aAnim.y, wk = 0.0;
        if (mv > 1.5) { wk = mv - 1.0; mv = 0.0; } // 1 chop, 2 dig, 3 hoe, 4 butcher, 5 hammer (standing still)
        float sw = 0.5 + 0.5 * sin(aAnim.x); sw = sw * sw; // slow lift, fast strike
        if (al > 6.5) { if (mod(floor(aAnim.z / 10.0 + 0.01), 10.0) < 0.5) transformed = vec3(0.0, 0.8, -0.2); }
        else if (abs(aLimb) > 0.5) {
          float sgn = aLimb > 0.0 ? 1.0 : -1.0;
          float ang = sin(aAnim.x) * sgn * mv * lw * ((al > 3.5 && al < 4.5) ? 0.35 : al > 5.75 ? 0.42 : 0.6);
          bool arm = (al > 1.5 && al < 2.5) || al > 5.75;
          if (wk > 0.5 && arm) ang = -(wk > 2.5 && wk < 3.5 ? 0.35 + 0.7 * sw : 0.45 + (sgn < 0.0 ? 1.7 : 1.2) * sw) * lw;
          float yy = transformed.y - lp; float zz = transformed.z - lz;
          transformed.y = lp + yy * cos(ang) - zz * sin(ang);
          transformed.z = lz + yy * sin(ang) + zz * cos(ang);
        }
        transformed.y += abs(sin(aAnim.x)) * 0.05 * mv + sin(uTime * 1.7 + aAnim.x) * 0.01 - 0.035 * sw * step(0.5, wk);
        transformed.z += 0.07 * sw * step(0.5, wk) * max(0.0, transformed.y - 0.5); // lean into the swing
      }` : ''}
      ${opts.wind ? `
      { vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float w = max(0.0, transformed.y - 0.8) * 0.045 * ${opts.wind.toFixed(2)};
        transformed.x += sin(uTime * 1.3 + ip.x * 0.21 + ip.z * 0.13) * w;
        transformed.z += cos(uTime * 1.1 + ip.x * 0.17) * w * 0.6; }` : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEmit; uniform float uGlow;' + (opts.skin ? '\nvarying float vProp;' : '') +
        (opts.bld ? '\nvarying float vObjY; varying vec2 vBld; varying vec3 vWp; varying vec3 vLens;\n' + BLD_SCORCH : '') + (opts.bld || opts.anim ? '\n' + BAYER : '') + (opts.anim ? 'varying float vDim;\n' : ''))
      .replace('#include <map_fragment>', opts.skin ? 'vec4 dcPre = diffuseColor;\n#include <map_fragment>\n if (vProp > 0.5) diffuseColor = dcPre;' : '#include <map_fragment>')
      .replace('#include <emissivemap_fragment>', (opts.bld || opts.anim ? '\n diffuseColor.rgb *= lensDim;\n' : '') + '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vEmit * uGlow;' +
        (opts.bld ? `
        if (vBld.y > 0.01) { // battle damage: soot and char spread over the building as its health drops, embers when it's nearly gone
          float n = bNoise(vWp * 0.55) * 0.65 + bNoise(vWp * 1.7) * 0.35;
          float cov = vBld.y * 0.62;                       // at most ~60% of the surface chars
          float burn = smoothstep(1.0 - cov, 1.1 - cov, n);
          diffuseColor.rgb *= mix(1.0, 0.22, burn);
          float rim = burn * (1.0 - smoothstep(0.0, 0.035, n - (1.0 - cov))) * smoothstep(0.6, 0.9, vBld.y);
          totalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * rim * 0.9;
        }` : ''))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + (opts.bld ? `
 if (vObjY > vBld.x) discard;
 float lensDim = 1.0;
 if (vLens.z > 0.5) { // 4.4: the interior lens: outside the level in focus, darker and thinned out
   bool lab = vObjY > vLens.y;
   if (lab || vObjY < vLens.x) { if (lensBayer(gl_FragCoord.xy) > (lab ? ${KEEP_ABOVE.toFixed(3)} : ${KEEP_BELOW.toFixed(3)})) discard; lensDim = ${LENS_DIM.toFixed(3)}; }
 }` : opts.anim ? `
 float lensDim = 1.0;
 if (vDim > 0.5) { if (lensBayer(gl_FragCoord.xy) > ${KEEP_UNIT.toFixed(3)}) discard; lensDim = ${LENS_DIM.toFixed(3)}; }` : ''));
  };
  return mat;
}

export class Renderer {
  constructor(canvas, sim, quality = 'high') {
    this.canvas = canvas; this.sim = sim; this.qname = quality; this.Q = QUALITY[quality];
    // team colours per faction slot (3.0: Free Play powers have their own), slot 6 the neutral towns
    this.team = sim.factions.map((fc, i) => { const d = sim.fdef(i); return i === NEUTRAL || !d ? NEUTRAL_COL : new THREE.Color(d.color); });
    // One WebGLRenderer per canvas for the whole page: restarting a mission, changing quality or going back to the menu
    // reuses it instead of building a new one on the same WebGL context (three keeps a few shadow-pass shaders per renderer
    // that it never frees, so a fresh renderer each time slowly piled up GPU programs).
    if (!sharedGL || sharedGL.domElement !== canvas) sharedGL = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.r = sharedGL;
    r.setRenderTarget(null); r.info.reset();
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this.Q.shadow > 0; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 1, 1600);
    this.cam = { x: 0, z: 0, dist: 70, yaw: 0, pitch: 0.95, tx: 0, tz: 0, tdist: 70, tyaw: 0, shake: 0 };
    this.time = 0; this.uTime = { value: 0 }; this.uNight = { value: 0 }; this.uGlow = { value: 1.6 };
    this.resScale = 1; this.frameMs = 16; this.fpsAcc = 0; this.fpsN = 0; this.fps = 60;
    this.selected = new Set(); this.hoverId = 0;
    this.lensOn = false; this.lensPick = null; this.lensMap = new Map(); this.slabStats = 0; // 4.4: interior lens (Tab), level picked with Page Up/Down
    this.noonAt = null;
    this.corpseI = 0;
    this.build();
  }

  // ---------- construction ----------
  build() {
    const sim = this.sim, map = sim.map, scene = this.scene;
    this.heightAt = (x, z) => map.heightAt(Math.max(0, Math.min(W - 0.01, x)), Math.max(0, Math.min(H - 0.01, z)));
    // lights
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x5a4a32, 0.9); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3.0);
    if (this.Q.shadow) {
      this.sun.castShadow = true; this.sun.shadow.mapSize.set(this.Q.shadow, this.Q.shadow);
      const sc = this.sun.shadow.camera; sc.near = 1; sc.far = 400; sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80;
      this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06;
    }
    scene.add(this.sun); scene.add(this.sun.target);
    this.fog = new THREE.Fog(0xa8b4c0, 120, 520); scene.fog = this.fog;
    this.buildSky(); this.buildTerrain(); this.buildWater();
    this.fx = new FX(scene, this.qname, this.heightAt);
    this.buildNature(); this.buildBuildings(); this.buildSlabs(); this.buildUnits(); this.buildOverlays();
    if (this.Q.grass) this.buildGrass();
    this.post = new Post(this.r, scene, this.camera, this.Q.post);
    this.pmrem = this.Q.env ? new THREE.PMREMGenerator(this.r) : null; this.envT = -99;
    const th = sim.factions[sim.player].capital && sim.bById.get(sim.factions[sim.player].capital);
    const start = sim.battle ? sim.squads.find(s => s.f === sim.player) : th;
    if (start) this.lookAt(start.x, start.z + (sim.battle ? -12 : 0), true);
  }
  modelMat(opts = {}) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0.0, flatShading: true });
    m.userData = { uTime: this.uTime, uNight: this.uNight, uGlow: this.uGlow };
    return patchModel(m, opts);
  }
  soldierMat(opts = {}) { // smooth-shaded, textured with the baked albedo atlas
    if (!this.soldierTex) {
      // uniform-grey placeholder until the embedded webp decodes, so the squad never flashes black
      const t = this.soldierTex = new THREE.DataTexture(new Uint8Array([128, 122, 112, 255]), 1, 1);
      t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      this.soldierMats = [];
      new THREE.ImageLoader().load(SOLDIER_TEX_URI, (img) => {
        if (this.disposed) return; // restarted or left before the texture finished decoding
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = Math.min(4, this.r.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
        this.soldierTex = tex;
        for (const m of this.soldierMats) { m.map = tex; m.needsUpdate = true; }
      });
    }
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.soldierTex, roughness: opts.rough ?? 0.9, metalness: 0.0 });
    m.userData = { uTime: this.uTime, uNight: this.uNight, uGlow: this.uGlow };
    this.soldierMats.push(m);
    return patchModel(m, opts);
  }

  buildSky() {
    const g = new THREE.SphereGeometry(1000, 32, 16);
    this.skyU = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 }, uEclipse: { value: 0 }, uAsh: { value: 0 }, uTime: this.uTime, uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun; uniform float uDay, uEclipse, uAsh, uTime; uniform vec3 uHorizon, uZenith;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
        void main(){
          vec3 d = normalize(vDir); float y = max(d.y, 0.0);
          vec3 col = mix(uHorizon, uZenith, pow(y, 0.55));
          float sd = max(dot(d, normalize(uSun)), 0.0);
          // sun glow (Mie-ish) and disc, or the black sun with a corona
          col += vec3(1.0,0.7,0.4) * pow(sd, 8.0) * 0.35 * uDay * (1.0 - uEclipse);
          float disc = smoothstep(0.9993, 0.9996, sd);
          col = mix(col, vec3(1.0,0.95,0.85) * 6.0, disc * uDay * (1.0 - uEclipse));
          float corona = smoothstep(0.996, 0.9993, sd) * (1.0 - disc);
          col += vec3(1.0, 0.55, 0.3) * corona * 3.0 * uEclipse + vec3(0.9,0.3,0.2) * pow(sd, 30.0) * uEclipse;
          col = mix(col, vec3(0.0), disc * uEclipse);
          // stars
          float night = clamp(1.0 - uDay + uEclipse * 0.8, 0.0, 1.0);
          vec2 sp = d.xz / (d.y + 0.3) * 140.0; float st = step(0.9965, h(floor(sp))) * smoothstep(0.0, 0.2, d.y);
          col += vec3(st) * night * (0.6 + 0.4 * sin(uTime * 3.0 + h(floor(sp)) * 40.0));
          // clouds
          vec2 cp = d.xz / (d.y + 0.12) * 2.0 + vec2(uTime * 0.008, uTime * 0.003);
          float c = smoothstep(0.48, 0.85, fbm(cp)) * smoothstep(0.0, 0.25, d.y);
          vec3 cc = mix(vec3(0.15,0.13,0.14), vec3(1.0,0.97,0.92), uDay * (1.0 - uEclipse * 0.8));
          cc += vec3(1.0,0.55,0.3) * pow(sd, 4.0) * 0.6 * uDay;
          col = mix(col, cc, c * (0.75 + uAsh * 0.2));
          col = mix(col, uHorizon, smoothstep(0.08, -0.05, d.y));
          gl_FragColor = vec4(col, 1.0);
        }` });
    this.sky = new THREE.Mesh(g, m); this.sky.renderOrder = -1; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  buildTerrain() {
    const map = this.sim.map, VW = map.VW, VH = map.VH;
    const pos = new Float32Array(VW * VH * 3), col = new Float32Array(VW * VH * 3);
    // painted ground: splat maps say which material goes where; vertex colours carry only a soft soil tint per biome
    const sp = this.splat = buildSplat(map, this.sim);
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
      const k = j * VW + i; const x = i * CELL, z = j * CELL; const h = map.hv[k];
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      const t = sp.tintAt(x, z); const hi = 1 + Math.min(1, Math.max(0, (h - 6) / 14)) * 0.08;
      col[k * 3] = t[0] * hi; col[k * 3 + 1] = t[1] * hi; col[k * 3 + 2] = t[2] * hi;
    }
    const idx = new Uint32Array((VW - 1) * (VH - 1) * 6); let q = 0;
    for (let j = 0; j < VH - 1; j++) for (let i = 0; i < VW - 1; i++) {
      const a = j * VW + i, b = a + 1, c = a + VW, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    // fog-of-war / territory textures (cell resolution)
    this.fogData = new Uint8Array(GW * GH * 4); this.fogTex = new THREE.DataTexture(this.fogData, GW, GH, THREE.RGBAFormat); this.fogTex.magFilter = THREE.LinearFilter; this.fogTex.minFilter = THREE.LinearFilter;
    this.terData = new Uint8Array(GW * GH * 4); this.terTex = new THREE.DataTexture(this.terData, GW, GH, THREE.RGBAFormat); this.terTex.magFilter = THREE.LinearFilter; this.terTex.minFilter = THREE.LinearFilter;
    const splatTex = (data) => { const t = new THREE.DataTexture(data, sp.SW, sp.SH, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.splatA = splatTex(sp.A); this.splatB = splatTex(sp.B);
    this.terrU = { uFog: { value: this.fogTex }, uTer: { value: this.terTex }, uTime: this.uTime, uWorld: { value: new THREE.Vector2(W, H) }, uBorders: { value: 1 }, uAsh: { value: 0 },
      uSplatA: { value: this.splatA }, uSplatB: { value: this.splatB }, uDetA: { value: null }, uDetB: { value: null },
      uDetScale: { value: 1 / 8.5 }, uGain: { value: 1.25 }, uBumpScale: { value: 0.022 }, uNight: this.uNight };
    this.setDetail(detailReady(512));
    if (!detailReady(512)) requestDetail(512, (d) => { if (!this.disposed) this.setDetail(d); });
    const hq = this.Q.post !== 'low';
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.terrU);
      patchTerrainShader(sh, hq, this.qname === 'high' || this.qname === 'medium');
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D uFog; uniform sampler2D uTer; uniform float uTime; uniform vec2 uWorld; uniform float uBorders; uniform float uAsh;
        float th(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 uv = vW.xz / uWorld;
          vec4 fg = texture2D(uFog, uv); float wear = fg.a;
          ${TERRAIN_COLOR}
          float d2 = tn(vW.xz * 0.6 + 7.0);
          // blight
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16,0.12,0.16) + 0.05 * d2, fg.b * 0.75);
          // territory tint and borders
          vec4 tr = texture2D(uTer, uv);
          float edge = smoothstep(0.35, 0.95, tr.a);
          diffuseColor.rgb = mix(diffuseColor.rgb, tr.rgb, (tr.a * 0.12 + edge * 0.55) * uBorders);
          // cloud shadows
          float cl = smoothstep(0.45, 0.8, tn(vW.xz * 0.012 + vec2(uTime * 0.012, uTime * 0.005)));
          diffuseColor.rgb *= 1.0 - cl * 0.28;
          // fog of war: unexplored black, explored-not-visible dim and desaturated
          float vis = fg.r, ex = fg.g;
          float l = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
          diffuseColor.rgb = mix(vec3(l) * 0.45, diffuseColor.rgb, vis * 0.7 + 0.3 * vis);
          diffuseColor.rgb *= mix(0.06, 1.0, ex) * mix(0.55, 1.0, vis);
          tEmit *= ex * vis * (1.0 - cl * 0.5);
        }`);
    };
    this.terrain = new THREE.Mesh(g, m); this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
    this.updateFog(true); this.updateTerritory();
  }

  // swap in the painted detail textures (a flat mid-grey stands in until the painter finishes)
  setDetail(d) {
    const mk = (data, n) => {
      const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (n > 1) { t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(this.qname === 'high' ? 8 : this.qname === 'medium' ? 4 : 1, this.r.capabilities.getMaxAnisotropy()); }
      t.needsUpdate = true; return t;
    };
    const grey = new Uint8Array([128, 128, 128, 128]);
    const A = d ? mk(d.A, d.N) : mk(grey, 1), B = d ? mk(d.B, d.N) : mk(grey.slice(), 1);
    for (const [u, t] of [['uDetA', A], ['uDetB', B]]) { const old = this.terrU[u].value; this.terrU[u].value = t; if (old) old.dispose(); }
    this.detA = A; this.detB = B; // kept on the renderer so dispose() finds them
  }

  buildWater() {
    const g = new THREE.PlaneGeometry(W + 400, H + 400, 1, 1); g.rotateX(-Math.PI / 2); g.translate(W / 2, 0.32, H / 2);
    // depth texture from terrain heights so water darkens with depth and foams at the shore
    const dd = new Uint8Array(GW * GH * 4);
    for (let k = 0; k < GW * GH; k++) { const i = k % GW, j = (k / GW) | 0; const h = this.sim.map.heightAt(i * CELL + 1, j * CELL + 1); dd[k * 4] = Math.max(0, Math.min(255, (0.32 - h) / 3 * 255)); dd[k * 4 + 3] = 255; }
    const dt = new THREE.DataTexture(dd, GW, GH, THREE.RGBAFormat); dt.magFilter = THREE.LinearFilter; dt.minFilter = THREE.LinearFilter; dt.needsUpdate = true;
    this.waterU = { uTime: this.uTime, uDepth: { value: dt }, uFog: { value: this.fogTex }, uWorld: { value: new THREE.Vector2(W, H) }, uSky: { value: new THREE.Color(0x8aa0b8) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), transparent: true, depthWrite: false, fog: true,
      vertexShader: `varying vec3 vW; varying float vFogDepth; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vW; varying float vFogDepth; uniform float uTime; uniform sampler2D uDepth; uniform sampler2D uFog; uniform vec2 uWorld; uniform vec3 uSky; uniform vec3 uSunDir; uniform vec3 uSunCol;
        uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 uv = vW.xz / uWorld; float depth = texture2D(uDepth, uv).r;
          if (vW.x < 0.0 || vW.z < 0.0 || vW.x > uWorld.x || vW.z > uWorld.y) depth = 1.0;
          // Gerstner-like normal from layered moving noise
          vec2 p = vW.xz * 0.35; float t = uTime;
          float h1 = wn(p + vec2(t * 0.35, t * 0.2)), h2 = wn(p * 2.3 - vec2(t * 0.25, -t * 0.4)), h3 = wn(p * 5.1 + vec2(-t * 0.6, t * 0.5));
          vec3 n = normalize(vec3((h1 - 0.5) * 0.5 + (h2 - 0.5) * 0.35 + (h3 - 0.5) * 0.2, 1.0, (h2 - 0.5) * 0.5 - (h1 - 0.5) * 0.3 + (h3 - 0.5) * 0.2));
          vec3 v = normalize(cameraPosition - vW);
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          vec3 shallow = vec3(0.05, 0.09, 0.06), deep = vec3(0.006, 0.022, 0.03);
          vec3 col = mix(shallow, deep, smoothstep(0.0, 0.7, depth));
          col = mix(col, uSky * 0.7, fres * 0.6);
          vec3 r = reflect(-v, n); float spec = pow(max(dot(r, normalize(uSunDir)), 0.0), 120.0);
          col += uSunCol * spec * 2.5;
          float foam = smoothstep(0.035, 0.0, depth) * (0.5 + 0.5 * sin(t * 2.0 + vW.x * 0.6 + h2 * 6.0));
          col = mix(col, vec3(0.55, 0.55, 0.5), foam * 0.45);
          float alpha = mix(0.35, 0.92, smoothstep(0.0, 0.25, depth));
          vec4 fg = texture2D(uFog, uv); float ex = (vW.x < 0.0 || vW.z < 0.0 || vW.x > uWorld.x || vW.z > uWorld.y) ? 0.0 : fg.g;
          col *= mix(0.06, 1.0, ex) * mix(0.6, 1.0, fg.r);
          float ff = smoothstep(fogNear, fogFar, vFogDepth); col = mix(col, fogColor, ff);
          gl_FragColor = vec4(col, alpha);
        }` });
    Object.assign(m.uniforms, this.waterU);
    this.water = new THREE.Mesh(g, m); this.water.renderOrder = 1;
    this.scene.add(this.water);
  }

  inst(geo, mat, n, shadow = true, receive = true) {
    const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.castShadow = shadow && !!this.Q.shadow; m.receiveShadow = receive;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    this.scene.add(m); return m;
  }
  setM(arr, i, x, y, z, yaw, s, sy = s, tilt = 0) {
    const c = Math.cos(yaw), si = Math.sin(yaw), o = i * 16;
    if (!tilt) {
      arr[o] = c * s; arr[o + 1] = 0; arr[o + 2] = -si * s; arr[o + 3] = 0;
      arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = si * s; arr[o + 9] = 0; arr[o + 10] = c * s; arr[o + 11] = 0;
    } else { // lying down (rotate -90 about local x, then yaw)
      arr[o] = c * s; arr[o + 1] = 0; arr[o + 2] = -si * s; arr[o + 3] = 0;
      arr[o + 4] = si * sy; arr[o + 5] = 0; arr[o + 6] = c * sy; arr[o + 7] = 0;
      arr[o + 8] = 0; arr[o + 9] = -s; arr[o + 10] = 0; arr[o + 11] = 0;
    }
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  }

  buildNature() {
    const sim = this.sim; const N = makeNatureGeos(); this.N = N;
    const treeMat = this.modelMat({ wind: 1 }), rockMat = this.modelMat({ rough: 0.9 }), glassMat = this.modelMat({ rough: 0.2, metal: 0.1 });
    this.buildTrees(treeMat);
    // props
    const pcount = [0, 0, 0, 0, 0, 0]; for (const p of sim.props) pcount[p.type]++;
    // 2.4: rifle pits, shell craters and fallen logs appear during play, so their meshes keep room for the caps in sim.js
    // 2.7: fences and stone walls are Blender models (worm fence, fieldstone wall, and the wall knocked half down once a
    // shell has hit it), three LODs each, rebucketed by camera distance and view with the trees
    const BG = makeBlenderBuildingGeos();
    this.kitGeo = [BG.fence_rail, BG.wall_stone, BG.wall_broken];
    const kcap = [pcount[0] + 1, pcount[1] + 1, pcount[1] + 1];
    this.kitMeshes = this.kitGeo.map((lods, v) => lods.map(g => { const m = this.inst(g, rockMat, kcap[v]); m.visible = false; return m; }));
    this.kitProps = []; this.kitStats = { drawn: 0, tris: 0, calls: 0 };
    this.propMeshes = [null, null, this.inst(N.boulder, rockMat, pcount[2] + 1),
      this.inst(N.pit, rockMat, pcount[3] + 170, false), this.inst(N.craterRim, rockMat, pcount[4] + 120, false), this.inst(N.log, rockMat, pcount[5] + 80)];
    this.refreshProps();
    // resources: silver, moonglass, herds
    this.silverMesh = this.inst(N.silver, this.modelMat({ rough: 0.4, metal: 0.4 }), 120);
    this.glassMesh = this.inst(N.glass, glassMat, 120);
    this.cowMesh = this.inst(N.cow, rockMat, 400); this.bisonMesh = this.inst(N.bison, rockMat, 400);
    this.refreshResources();
  }
  refreshProps() {
    const c = [0, 0, 0, 0, 0, 0];
    this.kitProps.length = 0; this.treesDirty = true;
    for (const p of this.sim.props) {
      if (p.hp <= 0) continue;
      if (p.type === 0 || p.type === 1) { // yaw is the negative of the sim's angle (see below)
        this.kitProps.push({ v: p.type === 0 ? 0 : p.hp < 3 ? 2 : 1, x: p.x, y: this.heightAt(p.x, p.z) - 0.04, z: p.z, yaw: -p.rot });
        continue;
      }
      const m = this.propMeshes[p.type]; if (!m || c[p.type] >= m.instanceMatrix.count) continue;
      const i = c[p.type]++;
      // yaw is the negative of the sim's angle so a mesh's local +x lies along the sim's (cos rot, sin rot): walls along
      // their line (2.3 drew them mirrored by a few degrees), rifle pits facing the enemy, logs along their fall
      const y = this.heightAt(p.x, p.z) - (p.type === 2 ? 0.3 : p.type === 3 ? 0.12 : p.type === 4 ? -0.04 : 0);
      this.setM(m.instanceMatrix.array, i, p.x, y, p.z, -p.rot, p.s || 1);
    }
    this.propMeshes.forEach((m, i) => { if (!m) return; m.count = c[i]; m.visible = c[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }
  refreshResources() {
    let si = 0, gi = 0, ci = 0, bi = 0;
    for (const n of this.sim.nodes) {
      if (n.amt <= 0) continue;
      if (n.type === 'silver') this.setM(this.silverMesh.instanceMatrix.array, si++, n.x, this.heightAt(n.x, n.z) - 0.2, n.z, n.id, 0.6 + 0.4 * n.amt / n.max);
      else if (n.type === 'glass') this.setM(this.glassMesh.instanceMatrix.array, gi++, n.x, this.heightAt(n.x, n.z) - 0.2, n.z, n.id, 0.6 + 0.5 * n.amt / n.max);
      else if (n.type === 'herd') {
        const cnt = Math.max(1, Math.ceil(4 * n.amt / n.max));
        for (let k = 0; k < cnt; k++) {
          const a = n.id * 1.7 + k * 2.1, x = n.x + Math.cos(a) * (1.5 + k * 0.8), z = n.z + Math.sin(a) * (1.5 + k * 0.8);
          if (n.kind === 1 && bi < 400) this.setM(this.bisonMesh.instanceMatrix.array, bi++, x, this.heightAt(x, z), z, a * 3, 1);
          else if (ci < 400) this.setM(this.cowMesh.instanceMatrix.array, ci++, x, this.heightAt(x, z), z, a * 3, 1);
        }
      }
    }
    this.silverMesh.count = si; this.glassMesh.count = gi; this.cowMesh.count = ci; this.bisonMesh.count = bi;
    for (const m of [this.silverMesh, this.glassMesh, this.cowMesh, this.bisonMesh]) m.instanceMatrix.needsUpdate = true;
    this.resDirty = false;
  }
  // ---------- trees (2.3): Blender models, 3 LODs, rebucketed by camera distance and view ----------
  // Each tree keeps its own state; every time the camera moves (or a tree falls, or blight spreads) the visible ones are
  // written into one instanced mesh per model and LOD. Trees outside the view (plus a margin for shadows) are skipped.
  buildTrees(treeMat) {
    const sim = this.sim, TG = makeBlenderTreeGeos(), N = this.N;
    this.treeGeos = TREE_KEYS.map(k => k === 'cactus' ? [N.cactus] : TG[k]);
    this.treeBox = TREE_KEYS.map((k, v) => { const b = v === 7 ? [-0.9, 0, -0.9, 0.9, 2.6, 0.9] : TG[k][0].userData.bbox; return { h: b[4], r: Math.max(b[3] - b[0], b[5] - b[2]) * 0.42 }; });
    this.trees = []; this.treeById = new Map();
    const caps = new Array(TREE_KEYS.length).fill(0);
    for (const n of sim.nodes) if (n.type === 'tree') {
      const t = { id: n.id, n, kind: n.kind || 0, v: 0, x: n.x, y: this.heightAt(n.x, n.z) - 0.1, z: n.z, rot: n.rot || 0, st: n.amt > 0 ? 0 : 2, ft: 0,
        s: (n.s || 1) * (n.kind === 3 ? 0.75 : 0.72), sy: (n.kind === 3 ? 1 : 0.9 + ((n.id * 7) % 5) * 0.05), h: ((n.id * 2654435761) >>> 0) / 4294967296 };
      t.v = this.treeVariant(t, false);
      this.trees.push(t); this.treeById.set(n.id, t);
      // capacity: its own model, plus the snag it can turn into if blight reaches it
      caps[t.v]++; if (t.kind !== 3) { caps[t.kind === 0 ? 5 : 6]++; if (t.v === 5 || t.v === 6) caps[t.v]--; }
    }
    this.treeMeshes = this.treeGeos.map((lods, v) => lods.map(g => { const m = this.inst(g, treeMat, Math.max(1, caps[v])); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.visible = false; return m; }));
    this.treeCam = null; this.treesDirty = true; this.blightSig = this.regionBlightSig(); this.treeStats = { drawn: 0, tris: 0, calls: 0, ms: 0 };
  }
  regionBlightSig() { let s = ''; for (const r of this.sim.regions) s += r.blight ? '1' : '0'; return s; }
  // which model a tree uses: kind 0 pine woods, 1 broadleaf, 2 wet ground, 3 desert; blighted regions turn to snags
  treeVariant(t, blight = true) {
    if (t.kind === 3) return 7;
    const map = this.sim.map, ci = Math.floor(t.z / CELL) * GW + Math.floor(t.x / CELL), rid = map.regionMap[ci], rg = rid !== 255 ? this.sim.regions[rid] : null;
    if ((blight && rg && rg.blight) || t.h < 0.03) return t.kind === 0 ? 5 : 6; // blight, plus a few dead snags anywhere
    if (t.kind === 2) return 4;                                                   // bald cypress
    if (t.kind === 0) return (rg && (rg.biome === 'pine' || rg.biome === 'hills' || rg.biome === 'plains')) === (t.h < 0.72) ? 0 : 1; // longleaf on dry ridges, loblolly in the lowlands
    return t.h < 0.66 ? 2 : 3;                                                    // live oak, magnolia
  }
  treeShape(n) { const t = this.treeById && this.treeById.get(n.id); if (!t) return null; const b = this.treeBox[t.v]; return [b.h * t.s * t.sy, Math.max(0.8, b.r * t.s)]; }
  removeTree(id) {
    const t = this.treeById && this.treeById.get(id); if (!t || t.st) return;
    t.st = 1; t.ft = 25; t.rot = (id * 2.3) % 6.28; this.treesDirty = true; // fell it: it lies on the ground for a while
  }
  updateTrees(dt) {
    const T0 = performance.now();
    for (const t of this.trees) if (t.st === 1 && (t.ft -= dt) <= 0) { t.st = 2; this.treesDirty = true; }
    this.blightT = (this.blightT || 0) + dt;
    if (this.blightT > 1) { this.blightT = 0; const sig = this.regionBlightSig(); if (sig !== this.blightSig) { this.blightSig = sig; for (const t of this.trees) t.v = this.treeVariant(t); this.treesDirty = true; } }
    const cp = this.camera.position, c = this.cam, last = this.treeCam;
    if (!this.treesDirty && last && Math.abs(cp.x - last[0]) + Math.abs(cp.y - last[1]) + Math.abs(cp.z - last[2]) < 1.5 && Math.abs(c.yaw - last[3]) < 0.02) return;
    this.treeCam = [cp.x, cp.y, cp.z, c.yaw]; this.treesDirty = false;
    this.camera.updateMatrixWorld();
    const fr = this.treeFr || (this.treeFr = new THREE.Frustum()), pm = this.treePM || (this.treePM = new THREE.Matrix4()), sph = this.treeSph || (this.treeSph = new THREE.Sphere());
    pm.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    const l0 = (TREE_LOD[0] * this.Q.lod) ** 2, l1 = (TREE_LOD[1] * this.Q.lod) ** 2, margin = this.Q.shadow ? 14 : 6;
    const cnt = this.treeMeshes.map(l => l.map(() => 0));
    let drawn = 0, tris = 0;
    for (const t of this.trees) {
      if (t.st === 2) continue;
      sph.center.set(t.x, t.y + 3 * t.s, t.z); sph.radius = 4.5 * t.s + margin;
      if (!fr.intersectsSphere(sph)) continue;
      const dx = t.x - cp.x, dy = t.y - cp.y, dz = t.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      const lods = this.treeMeshes[t.v], lod = Math.min(lods.length - 1, d2 < l0 ? 0 : d2 < l1 ? 1 : 2), m = lods[lod], i = cnt[t.v][lod]++;
      if (i >= m.instanceMatrix.count) continue;
      if (t.st === 1) this.setM(m.instanceMatrix.array, i, t.x, t.y + 0.3, t.z, t.rot, t.s, t.s, 1);
      else this.setM(m.instanceMatrix.array, i, t.x, t.y, t.z, t.rot, t.s, t.s * t.sy);
      drawn++; tris += this.treeGeos[t.v][lod].index ? this.treeGeos[t.v][lod].index.count / 3 : this.treeGeos[t.v][lod].attributes.position.count / 3;
    }
    let calls = 0;
    this.treeMeshes.forEach((lods, v) => lods.forEach((m, lod) => {
      const n = Math.min(cnt[v][lod], m.instanceMatrix.count); m.count = n; m.visible = n > 0; if (n) calls++;
      if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }
    }));
    // fences and walls, same view and distance test (they are small: LODs switch sooner)
    if (this.kitMeshes) {
      const k0 = l0 * 0.45, k1 = l1 * 0.45, kc = this.kitMeshes.map(l => l.map(() => 0)); let kd = 0, kt = 0;
      for (const p of this.kitProps) {
        sph.center.set(p.x, p.y + 0.6, p.z); sph.radius = 1.6 + margin * 0.4;
        if (!fr.intersectsSphere(sph)) continue;
        const dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
        const lod = d2 < k0 ? 0 : d2 < k1 ? 1 : 2, m = this.kitMeshes[p.v][lod], i = kc[p.v][lod]++;
        if (i >= m.instanceMatrix.count) continue;
        this.setM(m.instanceMatrix.array, i, p.x, p.y, p.z, p.yaw, 1); kd++; kt += m.userData.tris || 0;
      }
      let kcalls = 0;
      this.kitMeshes.forEach((lods, v) => lods.forEach((m, lod) => {
        const n = Math.min(kc[v][lod], m.instanceMatrix.count); m.count = n; m.visible = n > 0; if (n) kcalls++;
        if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }
        if (!m.userData.tris) m.userData.tris = this.kitGeo[v][lod].index ? this.kitGeo[v][lod].index.count / 3 : 0;
      }));
      this.kitStats = { drawn: kd, tris: kt, calls: kcalls };
    }
    this.treeStats = { drawn, tris, calls, ms: performance.now() - T0 };
  }

  buildBuildings() {
    // Blender building kit: one instanced mesh per model and LOD, created on first use and drawn only while it has instances.
    this.BG = makeBlenderBuildingGeos();
    this.bMat = this.modelMat({ rough: 0.82, bld: true });
    // shadow pass honours the construction cut too (otherwise a half-built hall casts its finished shadow)
    const dm = this.bDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBld; varying float vObjY; varying float vCut;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjY = position.y; vCut = aBld.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vObjY; varying float vCut;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vObjY > vCut) discard;');
    };
    this.bMeshes = {}; this.bLodOf = new Map();
    this.rubble = []; this.bStats = { tris: 0, calls: 0 };
  }
  bMesh(key, lod) {
    const k = key + '#' + lod; let m = this.bMeshes[k];
    if (m) return m;
    const cap = key === 'scaffold' || key === 'rubble' ? 24 : (key === 'house' || key === 'farm' ? 48 : 16);
    return this.growBMesh(key, lod, cap);
  }
  growBMesh(key, lod, cap) {
    const k = key + '#' + lod, old = this.bMeshes[k];
    if (old) { this.scene.remove(old); old.geometry.dispose(); }
    const g = this.BG[key][lod].clone();
    const ab = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); ab.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aBld', ab);
    const al = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); al.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aLens', al); // 4.4: focus band lo, hi, on
    const m = this.inst(g, this.bMat, cap, key !== 'rubble', true);
    m.customDepthMaterial = this.bDepth;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.userData.cap = cap; m.userData.tris = g.userData.tris; m.visible = false;
    return (this.bMeshes[k] = m);
  }
  bKey(type, f, mst) { // faction version of a building when the kit has one (Comanche Great Camp, Syndicate Saloon, ...)
    // Mission 1: every plantation's seat is a plantation house; other buildings use the Compact's base kit
    if (type === 'townhall' && this.sim.isPlantation(f) && this.BG.townhall_plantation) return 'townhall_plantation';
    if (type === 'monument') { const d = this.sim.fp && this.sim.roster && this.sim.roster[f], k = 'monument_' + (mst || (d && d.state)); return k && this.BG[k] ? k : null; } // 3.9: each state's own
    const fk = f >= 0 && f !== NEUTRAL && this.sim.factions[f] ? this.sim.lookKey(f) : null;
    for (const k of LOOK_ALIAS[fk] || [fk]) if (k && this.BG[type + '_' + k]) return type + '_' + k;
    return this.BG[type] ? type : null;
  }

  // 4.4: floor boards for the interior lens: one instanced box, drawn only for lensed buildings, in the model's frame.
  // Takes the building's light and the sun's shadow, casts none (the cut walls already let the light in).
  buildSlabs() {
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, -0.5, 0); // top face at y = 0: the floor the men stand on
    const mat = this.slabMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSlab; varying float vSlab;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlab = aSlab;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSlab;\n' + BAYER)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vSlab < 0.999 && lensBayer(gl_FragCoord.xy) > vSlab) discard;')
        .replace('#include <emissivemap_fragment>', `if (vSlab < 0.999) diffuseColor.rgb *= ${LENS_DIM.toFixed(3)};\n#include <emissivemap_fragment>`);
    };
    mat.customProgramCacheKey = () => 'lens-slab';
    this.slabCap = 0; this.slabQ = []; this.slabs = null; this.growSlabs(96);
  }
  growSlabs(cap) {
    if (this.slabs) { this.scene.remove(this.slabs); this.slabs.dispose(); }
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, -0.5, 0);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSlab', a);
    const m = this.slabs = new THREE.InstancedMesh(g, this.slabMat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = false; m.receiveShadow = this.Q.shadow > 0; m.frustumCulled = false; m.count = 0; m.visible = false;
    this.scene.add(m); this.slabCap = cap;
  }
  queueSlabs(b, key, y, le) {
    const R = ROOMS[key]; if (!R) return;
    for (const L of slabLevels(le.lv, key)) {
      const r = R[L.idx]; if (!r) continue;
      let keep = 1;
      if (le.focus >= 0 && L.idx !== le.focus) keep = L.idx > le.focus ? KEEP_ABOVE : KEEP_BELOW;
      else if (le.focus < 0 && L.y > le.cut) keep = KEEP_UNIT; // a lookout above the roof cut
      this.slabQ.push(b, y, r, L, keep);
    }
  }
  flushSlabs() {
    const Q = this.slabQ, n = Q.length / 5;
    if (n > this.slabCap) { this.growSlabs(Math.ceil(n * 1.5)); }
    const m = this.slabs, M = m.instanceMatrix.array, C = m.instanceColor.array, A = m.geometry.attributes.aSlab.array;
    let i = 0;
    for (let q = 0; q < Q.length; q += 5) {
      const b = Q[q], y = Q[q + 1], r = Q[q + 2], L = Q[q + 3], keep = Q[q + 4];
      const w = r[2] - r[0], d = r[3] - r[1], lx = (r[0] + r[2]) / 2, lz = (r[1] + r[3]) / 2, yaw = b.rot || 0, c = Math.cos(yaw), si = Math.sin(yaw), o = i * 16;
      M[o] = c * w; M[o + 1] = 0; M[o + 2] = -si * w; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = SLAB_T; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = si * d; M[o + 9] = 0; M[o + 10] = c * d; M[o + 11] = 0;
      M[o + 12] = b.x + c * lx + si * lz; M[o + 13] = y + L.y; M[o + 14] = b.z - si * lx + c * lz; M[o + 15] = 1;
      const col = L.base ? SLAB_STONE : SLAB_WOOD; C[i * 3] = col[0]; C[i * 3 + 1] = col[1]; C[i * 3 + 2] = col[2];
      A[i] = keep; i++;
    }
    Q.length = 0;
    m.count = i; m.visible = i > 0;
    if (i) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aSlab.needsUpdate = true; }
    this.slabStats = i;
  }

  buildUnits() {
    this.UG = makeUnitGeos();
    makeSoldierGeos().forEach((g, i) => { this.UG['soldier' + i] = g; });
    const mat = this.modelMat({ anim: true, rough: 0.8 });
    this.uMat = mat; this.sMat = this.soldierMat({ anim: true });
    // see-through silhouettes: units hidden behind trees, buildings or hills show as a dithered team-coloured figure
    // (AoE-style). Drawn in the opaque pass before the units themselves (renderOrder), so a unit never tints itself.
    this.unionOn = this.unionSupported();
    if (this.unionOn) { makeUnionGeos().forEach((g, i) => { this.UG['union' + i] = g; }); makeSoldierSkinGeos().forEach((g, i) => { this.UG['csol' + i] = g; }); this.buildUnionSkin(); }
    this.workersOn = this.unionOn && !(typeof window !== 'undefined' && window.ASHES_NO_WORKERS);
    if (this.workersOn) { const WG = makeWorkerGeos(); for (const f of WORKER_FIGS) WG[f].forEach((g, i) => { this.UG['wk_' + f + i] = g; }); this.buildWorkerSkin(); }
    this.xMat = this.xrayMat(null);
    this.uOW = { value: 0.0015 };
    this.oMat = this.outlineMat(null);
    if (this.unionOn) { const sk = this.uSkin; this.xSkMat = this.xrayMat(sk); this.oSkMat = [this.outlineMat(sk, true), this.outlineMat(sk, false)]; }
    if (this.workersOn) { const sk = this.wSkin; this.wXMat = this.xrayMat(sk); this.wOMat = [this.outlineMat(sk, true), this.outlineMat(sk, false)]; }
    this.oMeshes = {}; this.outN = {};
    this.uMeshes = {}; this.uCap = {};
    const CAP = Object.assign({ man: 900, worker: 500, ghoul: 500, soldier0: 240, soldier1: 600, soldier2: 600 }, UNION_CAP, CSOL_CAP);
    if (this.workersOn) for (const f of WORKER_FIGS) WORKER_CAP.forEach((c, i) => { CAP['wk_' + f + i] = c; });
    for (const k in this.UG) if (!(this.unionOn && k.startsWith('soldier'))) this.makeUnitMesh(k, CAP[k] || 160); // the old soldier only as the fallback
    this.buildCorpses();
  }
  // see-through silhouette material (optionally skinned)
  xrayMat(skin) {
    const xm = new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false });
    xm.userData = { uTime: this.uTime, uNight: this.uNight, uGlow: this.uGlow };
    patchModel(xm, { anim: true, skin, lerp: false, key: 'x' }); const base = xm.onBeforeCompile;
    xm.onBeforeCompile = (sh, r) => {
      base(sh, r);
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vXr; varying float vXs;\nvoid main() {')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_INSTANCING_COLOR\n vXr = instanceColor;\n#else\n vXr = vec3(1.0);\n#endif\n vXs = mod(floor(aAnim.z / 100.0 + 0.01), 10.0) + (aAnim.z > 999.5 ? 100.0 : 0.0);');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vXr; varying float vXs;\nvoid main() {')
        .replace('#include <color_fragment>', `#include <color_fragment>
 if (vXs > 99.5 || mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; // 4.4: no see-through figure for men inside a lensed building (floors hide them)
 diffuseColor.rgb = vXs > 1.5 ? ${fv3(SEL_ENEMY)} : vXs > 0.5 ? ${fv3(SEL_OWN)} : mix(vXr, vec3(1.0), 0.3) * 1.15;`);
    };
    xm.customProgramCacheKey = () => skin ? 'unit-xray-skin' : 'unit-xray';
    return xm;
  }
  // Outline for the figures of selected units (2.3): an inverted hull. Each unit mesh has an outline twin that holds only
    // the selected figures (copied in syncUnits), drawn back faces only and pushed out along smoothed normals by a constant
    // on-screen width. No extra full-screen pass; costs one draw call per figure type that has something selected.
  outlineMat(skin, lerp) {
    const om = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
    om.userData = { uTime: this.uTime, uNight: this.uNight, uGlow: this.uGlow };
    patchModel(om, { anim: true, skin, lerp, key: 'o' }); const obase = om.onBeforeCompile; const uOW = this.uOW;
    om.onBeforeCompile = (sh, r) => {
      obase(sh, r); sh.uniforms.uOW = uOW;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aOutN; uniform float uOW; varying vec3 vOc;\nvoid main() {')
        .replace('#include <project_vertex>', `#include <project_vertex>
        { vec3 on = (modelViewMatrix * instanceMatrix * vec4(${skin ? 'mat3(skM) * aOutN' : 'aOutN'}, 0.0)).xyz; on.z *= 0.35; on = normalize(on + 1e-5);
          mvPosition.xyz += on * uOW * max(4.0, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition; }`)
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_INSTANCING_COLOR\n vOc = instanceColor;\n#else\n vOc = vec3(1.0);\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vOc;\nvoid main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vOc;');
    };
    om.customProgramCacheKey = () => skin ? 'unit-outline-skin' + (lerp ? 1 : 0) : 'unit-outline';
    return om;
  }
  // ---- Union infantryman (2.5) ----
  // GPU skinning needs float textures in the vertex shader; without them the Union keeps the 2.4 procedural figures.
  unionSupported() {
    if (typeof window !== 'undefined' && window.ASHES_NO_UNION) return false;
    const c = this.r.capabilities; return !!(c.floatVertexTextures && c.maxVertexTextures > 0);
  }
  buildUnionSkin() {
    const B = unionBake();
    const t = new THREE.DataTexture(B.data, B.width, B.rows, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    this.uBone = { value: t }; this.uBoneSize = { value: new THREE.Vector2(B.width, B.rows) }; this.uClips = B.clips; this.sClips = B.sClips;
    this.uSkin = { tex: this.uBone, size: this.uBoneSize };
    this.uAnimSt = new WeakMap(); this.uFireSt = new WeakMap();
    // albedo: grey placeholder until the embedded webp decodes
    const ph = this.unionTex = new THREE.DataTexture(new Uint8Array([70, 72, 90, 255]), 1, 1); ph.colorSpace = THREE.SRGBColorSpace; ph.needsUpdate = true;
    const mats = this.unionMats = [];
    const mk = (lerp, rough) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.unionTex, roughness: rough, metalness: 0.0 });
      m.userData = { uTime: this.uTime, uNight: this.uNight, uGlow: this.uGlow }; mats.push(m); return patchModel(m, { anim: true, skin: this.uSkin, lerp, key: 's' + rough }); };
    this.uSkMat = [mk(true, 0.85), mk(false, 0.85)]; this.cSkMat = mk(false, 0.95);
    // the Compact soldier: his own albedo atlas (soldierMat), same skinned shader programs
    this.sSkMat = [true, false].map(lerp => this.soldierMat({ anim: true, skin: this.uSkin, lerp, key: 's0.9', rough: 0.9 })); this.sCSkMat = this.soldierMat({ anim: true, skin: this.uSkin, lerp: false, key: 's0.95', rough: 0.95 });
    new THREE.ImageLoader().load(UNION_TEX_URI, (img) => {
      if (this.disposed) return;
      const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = Math.min(4, this.r.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
      this.unionTex = tex; for (const m of mats) { m.map = tex; m.needsUpdate = true; }
    });
    // shadows follow the pose (the default depth material would cast a T-pose shadow)
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (sh) => patchSkin(sh, false, this.uBone, this.uBoneSize); dm.customProgramCacheKey = () => 'unionskin-depth';
    this.dSkMat = dm;
  }
  // row of the bone texture for a clip at time t (s); loops wrap, one-shots hold their last frame
  unionRow(clip, t, clips = this.uClips) {
    const c = clips[clip], f = t * UNION_FPS;
    return c.loop ? c.start + ((f % c.len) + c.len) % c.len : c.start + Math.min(c.len - 1, Math.max(0, f));
  }
  // Which clip a figure plays, from what the simulation already tracks: moving, digging, pinned, firing, in cover.
  unionPose(s, mem, out, oi, idx, clips = this.uClips) {
    let st = this.uAnimSt.get(mem);
    let fi = this.uFireSt.get(s); const lf = s.lf ?? -99;
    if (!fi) { fi = { lf, at: -99 }; this.uFireSt.set(s, fi); }
    if (lf !== fi.lf) { fi.lf = lf; fi.at = this.time - Math.max(0, this.sim.t - lf); }
    const gp = s.gar ? this.garPost(s, mem) : null; // 2.7: at a loophole, fire step or platform he stands to fire; in the bombproof he waits
    const gb = !!gp && (gp.kind === 'shelter' || mem.rp > this.sim.t), off = (mem.walk || 0) * 3.7 + idx * 0.61, fs = this.time - fi.at, kneel = !gp && !s.moving && (s.coverV >= 0.6 || s.dug);
    let clip, t;
    if (mem.mv) { const run = s.order && s.order.type === 'retreat'; clip = run ? 'run' : 'march'; t = (mem.walk || 0) * (run ? 0.24 : 0.35); }
    else if (s.working === 2) { clip = 'dig'; t = this.time + off; }
    else if (s.supp > 90) { clip = 'pinned'; t = this.time + off; }
    else if (!gb && (s.target || fs < 4)) {
      const ft = Math.max(0, fs - idx * 0.025); // the volley is together; the loading drifts apart a little man by man
      if (ft >= 0 && ft < 0.4) { clip = kneel ? 'kneelFire' : 'fire'; t = ft; }
      else if (ft >= 0.4 && ft < 1.9) { clip = kneel ? 'kneelReload' : 'reload'; t = ft - 0.4; }
      else { clip = kneel ? 'kneelAim' : 'aim'; t = this.time + off; }
    } else { clip = kneel ? 'kneel' : 'idle'; t = this.time + off; }
    const row = this.unionRow(clip, t, clips);
    if (!st) { st = { c: clip, row, pr: row, b0: -9, bd: UNION_BLEND }; this.uAnimSt.set(mem, st); }
    else if (st.c !== clip) {
      const slow = clip === 'pinned' || st.c === 'pinned' || clip.startsWith('kneel') !== st.c.startsWith('kneel');
      st.pr = st.row; st.b0 = this.time; st.bd = slow ? UNION_BLEND_SLOW : UNION_BLEND; st.c = clip;
    }
    st.row = row;
    const bl = 1 - (this.time - st.b0) / st.bd;
    out[oi] = row; out[oi + 1] = Math.floor(st.pr); out[oi + 2] = bl > 0 ? smoothstep01(bl) : 0;
  }
  // ---- worker figures (4.1) ----
  buildWorkerSkin() {
    const B = workerBake();
    const t = new THREE.DataTexture(B.data, B.width, B.rows, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    this.wBone = { value: t }; this.wBoneSize = { value: new THREE.Vector2(B.width, B.rows) }; this.wClips = B.clips;
    this.wSkin = { tex: this.wBone, size: this.wBoneSize };
    this.wAnimSt = new WeakMap(); this.workerTex = {}; this.workerMats = []; this.wMat = {}; this.wCMat = {};
    for (const f of WORKER_FIGS) {
      const ph = new THREE.DataTexture(new Uint8Array([110, 96, 84, 255]), 1, 1); ph.colorSpace = THREE.SRGBColorSpace; ph.needsUpdate = true; this.workerTex[f] = ph;
      const mats = [];
      const mk = (lerp, rough) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: ph, roughness: rough, metalness: 0.0 });
        m.userData = { uTime: this.uTime, uNight: this.uNight, uGlow: this.uGlow }; mats.push(m); this.workerMats.push(m); return patchModel(m, { anim: true, skin: this.wSkin, lerp, key: 's' + rough }); };
      this.wMat[f] = [mk(true, 0.85), mk(false, 0.85)]; this.wCMat[f] = mk(false, 0.95);
      new THREE.ImageLoader().load(WORKER_TEX_URI[f], (img) => {
        if (this.disposed) return;
        const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = Math.min(4, this.r.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
        this.workerTex[f] = tex; for (const m of mats) { m.map = tex; m.needsUpdate = true; }
      });
    }
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (sh) => patchSkin(sh, false, this.wBone, this.wBoneSize); dm.customProgramCacheKey = () => 'unionskin-depth';
    this.wDMat = dm;
  }
  workerRow(fig, clip, t) {
    const c = this.wClips[fig][clip], f = t * WORKER_FPS;
    return c.loop ? c.start + ((f % c.len) + c.len) % c.len : c.start + Math.min(c.len - 1, Math.max(0, f));
  }
  // Which clip a worker plays, from what the simulation already tracks: walking (with a load or not), the work at hand, a fight.
  workerPose(s, mem, fig, out, oi) {
    let st = this.wAnimSt.get(mem), clip, t;
    const off = (mem.walk || 0) * 3.7;
    if (mem.mv) { clip = s.carry && s.carry.a > 0.5 ? 'carry' : 'walk'; t = (mem.walk || 0) * 0.35; }
    else if (s.working && WORK_CLIP[s.working]) { clip = WORK_CLIP[s.working]; t = this.time + off; }
    else if (s.target) { clip = 'chop'; t = this.time + off; } // a worker cornered: swings whatever is in hand
    else { clip = 'idle'; t = this.time + off; }
    const row = this.workerRow(fig, clip, t);
    if (!st) { st = { c: clip, row, pr: row, b0: -9, bd: UNION_BLEND }; this.wAnimSt.set(mem, st); }
    else if (st.c !== clip) { st.pr = st.row; st.b0 = this.time; st.bd = clip === 'butcher' || st.c === 'butcher' ? UNION_BLEND_SLOW : UNION_BLEND; st.c = clip; }
    st.row = row;
    const bl = 1 - (this.time - st.b0) / st.bd;
    out[oi] = row; out[oi + 1] = Math.floor(st.pr); out[oi + 2] = bl > 0 ? smoothstep01(bl) : 0;
  }
  // 4.4: the building the lens focuses for your selection (garrisoned squads first, else a selected building) and stepping
  // its level up or down (Page Up / Page Down), XCOM-style. Returns { b, L } for the message, or null.
  lensTarget() {
    for (const [bid, e] of this.lensMap) if (e.lv.levels.length > 1 && (this.selected.has(bid) || [...this.selected].some(id => { const s = this.sim.sqById.get(id); return s && s.gar === bid; }))) return { b: this.sim.bById.get(bid), e };
    return null;
  }
  stepLens(dir) {
    const t = this.lensTarget(); if (!t || !t.b) return null;
    const n = t.e.lv.levels.length, f = this.lensPick && this.lensPick.bid === t.b.id ? this.lensPick.lvl : t.e.focus, cur = f < 0 ? (dir > 0 ? -1 : n) : f, next = Math.max(0, Math.min(n - 1, cur + dir));
    this.lensPick = { bid: t.b.id, lvl: next };
    return { b: t.b, L: t.e.lv.levels[next] };
  }
  garPost(s, mem) { const b = this.sim.bById.get(s.gar), d = b && this.sim.garDef(b); return d ? d.posts[mem.post] || null : null; }
  buildCorpses() {
    const cmat = this.modelMat({ anim: true, rough: 0.9 });
    this.corpses = []; this.cMeshes = {};
    const scmat = this.soldierMat({ anim: true, rough: 0.95 });
    for (const k of ['man', 'worker', 'rider', 'healer', 'conjurer', 'soldier']) {
      const geo = k === 'soldier' ? this.UG.soldier2 : this.UG[k];
      const m = this.inst(geo, k === 'soldier' ? scmat : cmat, 200, false, true); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3); m.geometry = geo.clone(); m.geometry.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3)); this.cMeshes[k] = { m, list: [] }; }
    if (this.unionOn) { // the Union infantryman falls with a death clip (mid LOD), then lies there like the others
      const geo = this.UG.union1.clone(), m = this.inst(geo, this.cSkMat, 200, false, true);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3);
      geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3));
      const a = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aSk', a);
      this.cMeshes.union = { m, list: [] };
      const sg = this.UG.csol1.clone(), sm = this.inst(sg, this.sCSkMat, 200, false, true); // 4.2: and so does the Compact soldier
      sm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3);
      sg.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3));
      const sa = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3); sa.setUsage(THREE.DynamicDrawUsage); sg.setAttribute('aSk', sa);
      sm.customDepthMaterial = this.dSkMat;
      this.cMeshes.csol = { m: sm, list: [], clips: this.sClips };
    }
    if (this.workersOn) for (const f of WORKER_FIGS) { // 4.1: a worker falls with the death clip, then lies there
      const geo = this.UG['wk_' + f + '1'].clone(), m = this.inst(geo, this.wCMat[f], 200, false, true);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3);
      geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3));
      const a = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aSk', a);
      m.customDepthMaterial = this.wDMat;
      this.cMeshes['wk_' + f] = { m, list: [], fig: f };
    }
  }
  meshOf(role, f) {
    const lk = this.sim.lookKey(f);
    if (this.unionOn && role === 'line' && lk === 'union') return 'union';
    if (this.unionOn && role === 'line' && f === COMPACT) return 'csol';
    if (KIT_ROLES[role] && KIT_LOOKS.has(lk) && !(role === 'line' && f === COMPACT)) return KIT_ROLES[role] + lk;
    return meshOf(role, f);
  }
  makeUnitMesh(k, cap, mat) {
    if (this.uMeshes[k]) { const old = this.uMeshes[k]; this.scene.remove(old); if (old.userData.shTwin) { this.scene.remove(old.userData.shTwin); old.userData.shTwin.geometry.dispose(); } if (old.userData.xray) { this.scene.remove(old.userData.xray); if (old.userData.xray.geometry !== old.geometry) old.userData.xray.geometry.dispose(); } old.geometry.dispose(); }
    if (this.oMeshes[k]) { const old = this.oMeshes[k]; this.scene.remove(old); old.geometry.dispose(); }
    const wk = k.startsWith('wk_'), wf = wk ? k.slice(3, -1) : null;
    const cs = k.startsWith('csol'), g = this.UG[k].clone(), sk = k.startsWith('union') || cs || wk, lerp = k === 'union0' || k === 'csol0' || (wk && k.endsWith('0')); // frame blending only up close; 30 fps steps don't show further out
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); anim.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', anim);
    if (sk) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSk', a); }
    const m = this.inst(g, mat || (wk ? this.wMat[wf][lerp ? 0 : 1] : cs ? this.sSkMat[lerp ? 0 : 1] : sk ? this.uSkMat[lerp ? 0 : 1] : k.startsWith('soldier') ? this.sMat : this.uMat), cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.renderOrder = 0.6;
    if (sk) m.customDepthMaterial = wk ? this.wDMat : this.dSkMat;
    if (wk && m.castShadow && !k.endsWith('2')) { // 4.1: near workers cast their shadow with the far LOD (a third of the vertices), from a twin
      m.castShadow = false;               // that draws nothing on screen and shares the instance data
      const sg = this.UG['wk_' + wf + '2'].clone(); sg.setAttribute('aAnim', anim); sg.setAttribute('aSk', g.attributes.aSk);
      const t = new THREE.InstancedMesh(sg, this.wNoDraw || (this.wNoDraw = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }' })), cap);
      t.instanceMatrix = m.instanceMatrix; t.castShadow = true; t.receiveShadow = false; t.frustumCulled = false; t.count = 0; t.customDepthMaterial = this.wDMat;
      this.scene.add(t); m.userData.shTwin = t;
    }
    if (this.xMat) { // silhouette twin: same geometry, matrices, colours and animation; only its material differs
      let xg = g; // the Union's see-through silhouette is dithered and flat: draw it with the far LOD, sharing the instance data
      const far = wk ? 'wk_' + wf + '2' : cs ? 'csol2' : 'union2';
      if (sk && k !== far) { xg = this.UG[far].clone(); xg.setAttribute('aAnim', anim); xg.setAttribute('aSk', g.attributes.aSk); }
      const x = new THREE.InstancedMesh(xg, wk ? this.wXMat : sk ? this.xSkMat : this.xMat, cap); x.instanceMatrix = m.instanceMatrix; x.instanceColor = m.instanceColor;
      x.count = 0; x.frustumCulled = false; x.renderOrder = 0.5; this.scene.add(x); m.userData.xray = x;
    }
    if (this.oMat) { // outline twin: its own compact list of selected figures
      const og = this.UG[k].clone(); og.setAttribute('aOutN', this.outlineNormals(k));
      const oa = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); oa.setUsage(THREE.DynamicDrawUsage); og.setAttribute('aAnim', oa);
      if (sk) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); a.setUsage(THREE.DynamicDrawUsage); og.setAttribute('aSk', a); }
      const o = new THREE.InstancedMesh(og, wk ? this.wOMat[lerp ? 0 : 1] : sk ? this.oSkMat[lerp ? 0 : 1] : this.oMat, cap); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.instanceColor.setUsage(THREE.DynamicDrawUsage);
      o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 0.65;
      this.scene.add(o); this.oMeshes[k] = o;
    }
    this.uMeshes[k] = m; this.uCap[k] = cap;
  }

  // smoothed normals for the outline hull: the figures are flat shaded (split vertices), so average the normals of every
  // vertex at the same position, otherwise the pushed-out hull would crack open at each edge.
  outlineNormals(k) {
    if (this.outN[k]) return this.outN[k];
    const g = this.UG[k], P = g.attributes.position.array; let N = g.attributes.normal && g.attributes.normal.array;
    if (!N) { const t = g.clone(); t.computeVertexNormals(); N = t.attributes.normal.array; }
    const n = P.length / 3, acc = new Map(), keyOf = (i) => `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`;
    for (let i = 0; i < n; i++) { const kk = keyOf(i); let a = acc.get(kk); if (!a) acc.set(kk, a = [0, 0, 0]); a[0] += N[i * 3]; a[1] += N[i * 3 + 1]; a[2] += N[i * 3 + 2]; }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = acc.get(keyOf(i)); const L = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / L; out[i * 3 + 1] = a[1] / L; out[i * 3 + 2] = a[2] / L; }
    return (this.outN[k] = new THREE.BufferAttribute(out, 3));
  }

  buildOverlays() {
    // selection rings (one per selected squad / building)
    const rg = new THREE.RingGeometry(0.82, 1, 32); rg.rotateX(-Math.PI / 2); // ghost and ability rings keep the old band
    // 2.3: the selection ring is drawn by a shader on a quad: a thin band (RING_W of the radius, 75% thinner than before)
    // with its outer edge at the radius, anti-aliased per pixel and never thinner than ~1.6 px, with a faint dark rim so
    // it stays readable on pale ground.
    const sq = new THREE.PlaneGeometry(2.3, 2.3); sq.rotateX(-Math.PI / 2);
    const rmat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
    rmat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vRp;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec2 vRp;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
        { float d = length(vRp), aa = max(fwidth(d), 1e-4);
          float hw = max(${RING_W.toFixed(3)}, aa * 1.6) * 0.5;
          float e = abs(d - (1.0 - hw));
          float core = 1.0 - smoothstep(hw - aa * 0.5, hw + aa * 0.5, e);
          float rim = 1.0 - smoothstep(hw + aa * 0.6, hw + aa * 2.0, e);
          diffuseColor.rgb = mix(vec3(0.03, 0.02, 0.012), diffuseColor.rgb, core);
          diffuseColor.a *= max(core, rim * 0.4);
          if (diffuseColor.a < 0.004) discard; }`);
    };
    rmat.extensions = { derivatives: true }; // fwidth on WebGL1
    rmat.customProgramCacheKey = () => 'sel-ring';
    this.rings = new THREE.InstancedMesh(sq, rmat, 400);
    this.rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(400 * 3), 3); this.rings.count = 0; this.rings.frustumCulled = false; this.rings.renderOrder = 2;
    this.scene.add(this.rings);
    // 3.2: a small gold star over every squad that carries an exceptional individual (one draw call)
    const sg = new THREE.OctahedronGeometry(0.32, 0); sg.scale(1, 1.5, 0.35);
    this.nbMarks = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0xffd860, fog: false, depthTest: false, transparent: true, opacity: 0.95 }), 128);
    this.nbMarks.count = 0; this.nbMarks.frustumCulled = false; this.nbMarks.renderOrder = 3; this.scene.add(this.nbMarks); // seen through roofs, like the silhouettes
    // 3.7: moonglass shards on the men of infused squads (later forms of a unit line), one draw call
    const gg = new THREE.OctahedronGeometry(0.11, 0); gg.scale(1, 1.8, 1);
    this.glowMarks = new THREE.InstancedMesh(gg, new THREE.MeshBasicMaterial({ color: 0x9ff4ff, fog: false, toneMapped: false }), GLOW_CAP);
    this.glowMarks.count = 0; this.glowMarks.frustumCulled = false; this.glowMarks.castShadow = false; this.scene.add(this.glowMarks);
    // placement ghost
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x80ff80, transparent: true, opacity: 0.45, depthWrite: false }));
    this.ghost.visible = false; this.scene.add(this.ghost);
    this.ghostRing = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x80ff80, transparent: true, opacity: 0.6, depthWrite: false })); this.ghostRing.visible = false; this.scene.add(this.ghostRing);
    // order marker
    this.marker = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x9cff7a, transparent: true, opacity: 1, depthWrite: false, fog: false })); this.marker.visible = false; this.scene.add(this.marker); this.markerT = 0;
    // ability target circle
    this.abRing = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.7, depthWrite: false, fog: false })); this.abRing.visible = false; this.scene.add(this.abRing);
  }

  buildGrass() {
    const n = this.Q.grass;
    // Plain Lambert grass: vertex gradient x per-instance biome colour (three multiplies them), cheap vertex wind.
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const uTime = this.uTime;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec2 wp = instanceMatrix[3].xz;
        float sw = sin(uTime * 1.9 + wp.x * 0.21 + wp.y * 0.17) + 0.5 * sin(uTime * 3.1 + wp.x * 0.5);
        transformed.x += sw * 0.09 * position.y; transformed.z += sw * 0.05 * position.y;
        #endif`);
      // both faces lit as if facing the sky, so blades never turn black from behind
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.grass = this.inst(this.N.grass, mat, n, false, false);
    this.grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.grassAt = { x: -999, z: -999 };
  }
  placeGrass(cx, cz) {
    const sim = this.sim, map = sim.map, n = this.Q.grass, A = this.grass.instanceMatrix.array, C = this.grass.instanceColor.array;
    let c = 0; let seed = 1;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const span = 110;
    for (let t = 0; t < n * 2 && c < n; t++) {
      const x = Math.floor(cx / 4) * 4 + (rnd() - 0.5) * span, z = Math.floor(cz / 4) * 4 + (rnd() - 0.5) * span * 0.8;
      const k = sim.cellK(x, z); if (k < 0 || map.water[k] || map.slope[k] > 1.3 || sim.bmap[k] || !sim.explored[k]) continue;
      // blades grow only where the painted ground is grass or dry grass, tinted to match it
      const gw = this.splat.cellGrass[k]; if (gw < 0.25 || rnd() > gw * 1.15) continue;
      const dr = this.splat.cellDry[k]; const g = dr > 0.5 ? GRASS_DRY : GRASS_LUSH; const s = 0.45 + rnd() * 0.45;
      this.setM(A, c, x, this.heightAt(x, z) - 0.05, z, rnd() * 6.28, s, s * (dr > 0.5 ? 1.4 : 1));
      const v = 0.8 + rnd() * 0.4; C[c * 3] = g[0] * v; C[c * 3 + 1] = g[1] * v; C[c * 3 + 2] = g[2] * v; c++;
    }
    this.grass.count = c; this.grass.instanceMatrix.needsUpdate = true; this.grass.instanceColor.needsUpdate = true;
    this.grassAt = { x: cx, z: cz };
  }

  // ---------- data textures ----------
  updateFog(force) {
    const sim = this.sim, D = this.fogData; const vis = sim.vis, ex = sim.explored;
    const blight = new Uint8Array(sim.regions.length); for (const r of sim.regions) blight[r.id] = r.blight ? 255 : 0;
    for (let k = 0; k < GW * GH; k++) { D[k * 4] = vis[k] ? 255 : 0; D[k * 4 + 1] = ex[k] ? 255 : 0; const rid = sim.map.regionMap[k]; D[k * 4 + 2] = rid !== 255 ? blight[rid] : 0; }
    this.updateWear();
    this.fogTex.needsUpdate = true;
  }
  // alpha of the fog texture: bare, trampled earth under and around buildings (footprint blurred out by two cells)
  updateWear() {
    const bm = this.sim.bmap, D = this.fogData, R = 2;
    const tmp = this.wearTmp || (this.wearTmp = new Float32Array(GW * GH));
    for (let j = 0; j < GH; j++) { const o = j * GW; for (let i = 0; i < GW; i++) { let s = 0; for (let d = -R; d <= R; d++) { const ii = i + d; if (ii >= 0 && ii < GW && bm[o + ii]) s++; } tmp[o + i] = s; } }
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let s = 0; for (let d = -R; d <= R; d++) { const jj = j + d; if (jj >= 0 && jj < GH) s += tmp[jj * GW + i]; } D[(j * GW + i) * 4 + 3] = Math.min(255, s * 255 / 9); }
  }
  updateTerritory() {
    const sim = this.sim, D = this.terData, rm = sim.map.regionMap;
    const own = sim.regions.map(r => r.owner);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const k = j * GW + i; const rid = rm[k]; const o = rid !== 255 ? own[rid] : -1;
      if (o < 0) { D[k * 4 + 3] = 0; continue; }
      let edge = false;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue; const r2 = rm[jj * GW + ii]; const o2 = r2 !== 255 ? own[r2] : -1; if (o2 !== o) { edge = true; break; } }
      const c = this.team[o] || this.team[6];
      D[k * 4] = c.r * 255; D[k * 4 + 1] = c.g * 255; D[k * 4 + 2] = c.b * 255; D[k * 4 + 3] = edge ? 255 : 60;
    }
    this.terTex.needsUpdate = true;
  }

  // ---------- camera ----------
  lookAt(x, z, snap) { this.cam.tx = x; this.cam.tz = z; if (snap) { this.cam.x = x; this.cam.z = z; } }
  shake(a) { if (this.shakeOn === false) return; this.cam.shake = Math.min(1.5, this.cam.shake + a); }
  updateCamera(dt) {
    const c = this.cam; const k = 1 - Math.exp(-dt * 9);
    c.tx = Math.max(0, Math.min(W, c.tx)); c.tz = Math.max(0, Math.min(H, c.tz));
    c.tdist = Math.max(22, Math.min(170, c.tdist));
    c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.dist += (c.tdist - c.dist) * k; c.yaw += (c.tyaw - c.yaw) * k;
    c.pitch = 0.72 + (c.dist - 22) / 148 * 0.42;
    const gy = this.heightAt(c.x, c.z);
    const sx = (Math.random() - 0.5) * c.shake, sz = (Math.random() - 0.5) * c.shake; c.shake *= Math.exp(-dt * 6);
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    this.camera.position.set(c.x + Math.sin(c.yaw) * cp * c.dist + sx, gy + sp * c.dist, c.z + Math.cos(c.yaw) * cp * c.dist + sz);
    this.camera.lookAt(c.x + sx * 0.5, gy, c.z + sz * 0.5);
    this.fog.near = c.dist * 1.6; this.fog.far = c.dist * 5.5 + 120;
  }
  // ray from screen point to terrain
  pick(px, py) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((px - rect.left) / rect.width) * 2 - 1, -((py - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    let t = 0, prev = null;
    for (let i = 0; i < 600; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const h = this.heightAt(x, z);
      if (y <= Math.max(h, 0.32)) {
        if (prev) { // refine
          let a = prev, b = t; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; const mx = o.x + d.x * m, my = o.y + d.y * m, mz = o.z + d.z * m; if (my <= Math.max(this.heightAt(mx, mz), 0.32)) b = m; else a = m; } t = b;
        }
        return { x: o.x + d.x * t, z: o.z + d.z * t };
      }
      prev = t; t += Math.max(0.5, (y - h) * 0.5);
      if (t > 2000) break;
    }
    return null;
  }
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * rect.width + rect.left, y: (1 - v.y) / 2 * rect.height + rect.top, z: v.z };
  }

  // ---------- events from the simulation ----------
  handleEvents(evs, audio) {
    const sim = this.sim, fx = this.fx;
    const cx = this.cam.x, cz = this.cam.z, near = (x, z, r = 140) => Math.abs(x - cx) < r && Math.abs(z - cz) < r * 0.8;
    let fogDirty = false;
    for (const e of evs) {
      switch (e.k) {
        case 'shot': {
          if (!near(e.x, e.z) || !sim.visibleAt(e.x, e.z) && !sim.visibleAt(e.tx, e.tz)) break;
          const y0 = this.heightAt(e.x, e.z) + (e.y || 1.1), y1 = this.heightAt(e.tx, e.tz) + (e.ty || 0.8);
          const dx = e.tx - e.x, dz = e.tz - e.z, l = Math.hypot(dx, dz) || 1;
          const R = ROLES[e.role] || {};
          const hollow = R.hollow;
          if (R.melee) { fx.dust(e.tx, e.tz, 0.6); if (audio) audio.play('melee', e.tx, e.tz); break; }
          if (hollow || e.role === 'root' || e.role === 'elder') {
            const col = hollow ? [0.8, 0.4, 1] : [0.55, 0.95, 1];
            fx.glow(e.x, y0, e.z, col[0], col[1], col[2], 3, 0.5, 0.5, 0.4);
            fx.tracer(e.x, y0, e.z, e.tx, y1, e.tz, col, 0.2); fx.glow(e.tx, y1, e.tz, col[0], col[1], col[2], 5, 1, 1, 0.5);
            if (audio) audio.play(hollow ? 'wail' : 'hex', e.x, e.z); break;
          }
          const big = e.role === 'art' || e.boom;
          let mx = e.x, my = y0, mz = e.z;
          if (e.id && e.role === 'line' && !e.y) { const s = sim.sqById.get(e.id); // the Union infantryman's muzzle, standing or kneeling
            const mk = s && this.meshOf('line', s.f); if (mk === 'union' || mk === 'csol') { const kn = s.coverV >= 0.6 || s.dug; mx += s.hx * 1.32 - s.hz * 0.16; mz += s.hz * 1.32 + s.hx * 0.16; my = this.heightAt(e.x, e.z) + (kn ? 1.05 : 1.5); } }
          fx.muzzle(mx, my, mz, dx / l, dz / l, big);
          if (e.boom) { fx.explosion(e.tx, e.tz, e.boom * 0.8); if (near(e.tx, e.tz, 60)) this.shake(0.35); if (audio) audio.play('boom', e.tx, e.tz); }
          else { fx.tracer(mx, my, mz, e.tx, y1, e.tz, e.role === 'elite' ? [1, 0.8, 0.4] : [1, 0.9, 0.7]); fx.impact(e.tx, e.tz, e.hit); }
          if (audio) audio.play(big ? 'cannon' : e.role === 'elite' ? 'gatling' : e.role === 'sharp' ? 'rifle' : 'musket', e.x, e.z);
          break;
        }
        case 'die': {
          if (!sim.visibleAt(e.x, e.z)) break;
          const R = ROLES[e.role];
          if (R.hollow) { fx.rise(e.x, e.z); break; }
          let k = corpseKey(this.meshOf(e.role, e.f)); if (k === 'worker' && this.workersOn && WORKER_ROLES.has(e.role)) k = 'wk_' + figOf(e.id); const cm = this.cMeshes[k];
          if (cm) cm.list.push({ x: e.x, z: e.z, yaw: Math.atan2(e.hx, e.hz) + (Math.random() - 0.5), f: e.f, t: 45, skin: Math.floor(Math.random() * 5),
            clip: k === 'union' || k === 'csol' ? (Math.random() < 0.55 ? 'death1' : 'death2') : cm.fig ? 'death' : null, t0: this.time });
          if (cm && cm.list.length > 190) cm.list.shift();
          break;
        }
        case 'collapse': fx.collapse(e.x, e.z, e.r); if (e.type !== 'rift' && e.type !== 'berm' && e.type !== 'rail' && this.rubble) { this.rubble.push({ x: e.x, z: e.z, s: e.r * 0.85, yaw: (e.id * 2.39) % 6.28, t: 40 }); if (this.rubble.length > 40) this.rubble.shift(); } if (near(e.x, e.z, 80)) this.shake(0.8); if (audio) audio.play('collapse', e.x, e.z); break;
        case 'node': { const n = sim.nodeById.get(e.id); if (n && n.type === 'tree') this.removeTree(e.id); else this.resDirty = true; break; }
        case 'prop': this.propsDirty = true; break;
        case 'magazine': if (sim.exploredAt(e.x, e.z)) { fx.explosion(e.x, e.z, 7); fx.explosion(e.x + 1.5, e.z - 1, 4); fx.collapse(e.x, e.z, 4); if (near(e.x, e.z, 90)) this.shake(1); if (audio) { audio.play('boom', e.x, e.z); audio.play('collapse', e.x, e.z); } } break;
        case 'region': this.terDirty = true; fogDirty = true; break;
        case 'cast': {
          const col = e.ab === 'rite' ? [0.75, 0.6, 1] : [0.55, 0.95, 1];
          fx.ring(e.x, e.z, e.ab === 'rite' ? 10 : 6, col[0], col[1], col[2], 60); fx.glow(e.x, this.heightAt(e.x, e.z) + 0.5, e.z, col[0], col[1], col[2], 50, e.ab === 'rite' ? 16 : 9, 4, 1.4, 1.4);
          if (near(e.x, e.z, 70)) this.shake(0.5); if (audio) audio.play('cast', e.x, e.z); break;
        }
        case 'heal': if (near(e.x, e.z, 90) && Math.random() < 0.3) fx.glow(e.x, this.heightAt(e.x, e.z) + 1, e.z, 1, 0.9, 0.5, 3, 1.5, 0.8, 0.8, 0.8); break;
        case 'work': if (e.t !== 'wood' && e.t !== 'build') this.resWork = true; if (near(e.x, e.z, 70) && Math.random() < 0.15) { fx.dust(e.tx, e.tz, 0.5); if (audio && Math.random() < 0.3) audio.play(e.t === 'wood' ? 'chop' : e.t === 'build' ? 'hammer' : 'pick', e.tx, e.tz); } break;
        case 'promote': fx.glow(e.x, this.heightAt(e.x, e.z) + 1, e.z, 0.55, 0.95, 1, 30, 3, 2, 1.5); break;
        case 'rise': if (near(e.x, e.z)) fx.rise(e.x, e.z); break;
        case 'noon': this.noonAt = this.time; this.shake(1); break;
        case 'built': case 'bspawn': case 'bflip': this.bDirty = true; break;
        case 'reload': this.updateTerritory(); this.updateFog(true); this.refreshResources(); this.refreshProps(); break;
      }
    }
    // herds thin out and silver shrinks as they are worked (refreshed at most twice a second, a few hundred instances)
    if (this.resWork && this.time - (this.resT || 0) > 0.5) { this.resWork = false; this.resT = this.time; this.resDirty = true; }
    if (this.resDirty) this.refreshResources();
    if (this.propsDirty) { this.propsDirty = false; this.refreshProps(); }
    if (this.terDirty) { this.terDirty = false; this.updateTerritory(); }
    if (fogDirty) this.updateFog();
  }

  // ---------- lighting and atmosphere ----------
  updateAtmosphere(dt) {
    const sim = this.sim;
    if (this.noonAt === null && sim.noonDone) this.noonAt = this.time - 999;
    const hour = sim.clock();
    const sunAng = (hour - 6) / 12 * Math.PI; // 0 at 6am, PI at 6pm
    const elev = Math.sin(sunAng);
    const day = Math.max(0, Math.min(1, elev * 3 + 0.25));
    let ecl = 0;
    if (this.noonAt !== null) { const t = this.time - this.noonAt; ecl = t < 0 ? 0 : t < 4 ? t / 4 : t < 70 ? 1 : t < 160 ? 1 - (t - 70) / 90 : 0; ecl = Math.max(0, Math.min(1, ecl)); }
    const ash = sim.noonDone ? 1 : 0;
    this.ecl = ecl; this.ash = ash;
    const sunDir = new THREE.Vector3(Math.cos(sunAng) * 0.8, Math.max(0.08, elev) * 1.1 + 0.05, -0.45 + Math.cos(sunAng) * 0.15).normalize();
    // colours
    const dusk = Math.max(0, 1 - Math.abs(elev) * 3.2) * (elev > -0.2 ? 1 : 0);
    const hz = new THREE.Color().setRGB(0.62, 0.72, 0.84).lerp(new THREE.Color(0.95, 0.55, 0.32), dusk * 0.8).lerp(new THREE.Color(0.06, 0.07, 0.12), 1 - day);
    const zn = new THREE.Color().setRGB(0.25, 0.45, 0.78).lerp(new THREE.Color(0.25, 0.22, 0.35), dusk * 0.5).lerp(new THREE.Color(0.01, 0.015, 0.04), 1 - day);
    if (ash) { hz.lerp(new THREE.Color(0.6, 0.52, 0.45), 0.25 * day); zn.lerp(new THREE.Color(0.35, 0.33, 0.36), 0.2 * day); }
    hz.lerp(new THREE.Color(0.22, 0.08, 0.05), ecl * 0.9); zn.lerp(new THREE.Color(0.03, 0.01, 0.02), ecl * 0.95);
    this.skyU.uSun.value.copy(sunDir); this.skyU.uDay.value = day; this.skyU.uEclipse.value = ecl; this.skyU.uAsh.value = ash;
    this.skyU.uHorizon.value.copy(hz); this.skyU.uZenith.value.copy(zn);
    this.sky.position.copy(this.camera.position);
    this.fog.color.copy(hz).multiplyScalar(0.92);
    // sun / moon light
    const moon = day < 0.3;
    const sunCol = new THREE.Color(1, 0.95, 0.86).lerp(new THREE.Color(1, 0.6, 0.35), dusk);
    const lightDir = moon ? new THREE.Vector3(-sunDir.x, 0.8, -sunDir.z).normalize() : sunDir;
    this.sun.color.copy(moon ? new THREE.Color(0.55, 0.65, 0.95) : sunCol);
    this.sun.intensity = (moon ? 1.25 : 0.4 + 2.8 * day) * (1 - ecl * 0.9);
    if (ecl > 0) this.sun.color.lerp(new THREE.Color(1, 0.35, 0.2), ecl);
    this.hemi.color.copy(zn).lerp(new THREE.Color(1, 1, 1), 0.45); if (moon) this.hemi.color.lerp(new THREE.Color(0.45, 0.55, 0.85), 0.7); if (ecl > 0) this.hemi.color.lerp(new THREE.Color(0.75, 0.4, 0.3), ecl * 0.6); this.hemi.groundColor.set(0x4a3e2c);
    this.hemi.intensity = 0.55 + 0.6 * day - ecl * 0.35 + (moon ? 0.45 : 0);
    this.uNight.value = Math.max(1 - day, ecl * 0.9);
    // shadow frustum follows the camera target
    const c = this.cam; const ext = Math.min(140, 40 + c.dist * 0.9);
    this.sun.position.set(c.x + lightDir.x * 200, this.heightAt(c.x, c.z) + lightDir.y * 200, c.z + lightDir.z * 200);
    this.sun.target.position.set(c.x, this.heightAt(c.x, c.z), c.z);
    if (this.Q.shadow) { const sc = this.sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); } }
    this.waterU.uSky.value.copy(hz).lerp(zn, 0.5); this.waterU.uSunDir.value.copy(sunDir); this.waterU.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.4);
    this.terrU.uAsh.value = ash;
    this.r.toneMappingExposure = 1.2 + (1 - day) * 0.35;
    this.post.setGrade({ ecl, ash, night: 1 - day, dusk });
    // environment lighting refresh (IBL from the sky dome)
    if (this.pmrem && Math.abs(hour - this.envT) > 0.4 || this.pmrem && Math.abs(ecl - (this.envE || 0)) > 0.2) {
      this.envT = hour; this.envE = ecl;
      try {
        const sc = new THREE.Scene(); const s2 = new THREE.Mesh(this.sky.geometry, this.sky.material); sc.add(s2);
        const rt = this.pmrem.fromScene(sc, 0, 1, 2000);
        if (this.envRT) this.envRT.dispose(); this.envRT = rt; this.scene.environment = rt.texture;
        this.scene.environmentIntensity = 0.35; // r162 supports environmentIntensity on scene
      } catch (e) { this.pmrem = null; }
    }
    return { sunDir, day, ecl };
  }

  // ---------- per-frame entity sync ----------
  syncBuildings(dt = 0.016) {
    const sim = this.sim; const cnt = {};
    for (const k in this.bMeshes) cnt[k] = 0;
    const cp = this.camera.position, l0 = (BLD_LOD[0] * this.Q.lod) ** 2, l1 = (BLD_LOD[1] * this.Q.lod) ** 2;
    const sig = this.selected.size ? [...this.selected].join() : ''; if (sig !== this._selSig) { this._selSig = sig; this.lensPick = null; } // a new selection drops a picked level
    const LF = this.lensMap = lensFrame(sim, this.selected, this.lensOn, this.lensPick, (b) => sim.garDef(b)); // 4.4
    let lensLo = 0, lensHi = 0, lensOn = 0;
    const put = (key, lod, x, y, z, yaw, sx, sy, sz, cut, dmg, col) => {
      const m = this.bMesh(key, lod), k = key + '#' + lod;
      let i = cnt[k] || 0;
      if (i >= m.userData.cap) { this.bGrow = this.bGrow || {}; this.bGrow[k] = true; return; }
      cnt[k] = i + 1;
      const c = Math.cos(yaw), si = Math.sin(yaw), M = m.instanceMatrix.array, o = i * 16;
      M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -si * sx; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = si * sz; M[o + 9] = 0; M[o + 10] = c * sz; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      const A = m.geometry.attributes.aBld.array; A[i * 2] = cut; A[i * 2 + 1] = dmg;
      const AL = m.geometry.attributes.aLens.array; AL[i * 3] = lensLo; AL[i * 3 + 1] = lensHi; AL[i * 3 + 2] = lensOn;
      m.instanceColor.array[i * 3] = col.r; m.instanceColor.array[i * 3 + 1] = col.g; m.instanceColor.array[i * 3 + 2] = col.b;
    };
    for (const b of sim.buildings) {
      if (b.f !== sim.player && !sim.exploredAt(b.x, b.z) && !(b.f >= 0 && b.f < 6 && sim.factions[b.f].joined === sim.player)) continue;
      const key = b.bridge && this.BG.rail_bridge ? 'rail_bridge' : b.heavy && this.BG.rail_heavy ? 'rail_heavy' : this.bKey(b.type, b.f, b.mst); if (!key) continue; // 3.8: heavy rail; 3.9: a monument keeps its state's model
      const y = b.bridge ? Math.max(this.heightAt(b.x, b.z), WATER_Y) + 0.3 : b.type === 'rail' ? this.heightAt(b.x, b.z) - 0.03 : this.heightAt(b.x, b.z) - 0.15; // 3.3: a trestle stands on the river
      const dx = b.x - cp.x, dy = y - cp.y, dz = b.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      const lod = d2 < l0 ? 0 : d2 < l1 ? 1 : 2;
      const bb = this.BG[key][0].userData.bbox, col = this.team[b.f] || this.team[6];
      const dmg = b.built ? Math.max(0, Math.min(1, (0.75 - b.hp / b.max) / 0.65)) : 0;
      const le = b.built ? LF.get(b.id) : null; // 4.4: interior lens: roof off, and the level in focus
      const cut = b.built ? (le ? le.cut : 1e4) : bb[1] + (bb[4] - bb[1]) * (0.06 + 0.94 * b.prog);
      if (le && le.focus >= 0) { const L = le.lv.levels[le.focus]; lensLo = L.lo; lensHi = Math.min(L.hi, L.y + STOREY_SHOW); lensOn = 1; } // the focus keeps its lower walls solid; above them it thins out with the floors overhead
      put(key, lod, b.x, y, b.z, b.rot || 0, 1, 1, 1, cut, dmg, col);
      lensOn = 0;
      if (le) this.queueSlabs(b, key, y, le);
      if (!b.built && !BUILDINGS[b.type].line) { // scaffold around the rising frame (a berm or track just rises from the ground)
        const w = (bb[3] - bb[0]) * 0.9, d = (bb[5] - bb[2]) * 0.9, h = Math.min(bb[4] - bb[1], 7) * (0.35 + 0.65 * Math.min(1, b.prog * 1.4));
        const cx = (bb[0] + bb[3]) / 2, cz = (bb[2] + bb[5]) / 2, c = Math.cos(b.rot || 0), si = Math.sin(b.rot || 0);
        put('scaffold', Math.min(2, lod + (lod ? 1 : 0)), b.x + c * cx + si * cz, y, b.z - si * cx + c * cz, b.rot || 0, w, h, d, 1e4, 0, col);
      }
      // damage smoke & fire, chimney smoke
      if (b.hp < b.max * 0.6 && !BUILDINGS[b.type].line && Math.random() < 0.25 && sim.visibleAt(b.x, b.z)) this.fx.smoke(b.x + (Math.random() - 0.5) * b.r, y + 3, b.z + (Math.random() - 0.5) * b.r, true, b.hp < b.max * 0.35);
      else if (b.built && (b.type === 'house' || b.type === 'foundry' || b.type === 'townhall') && Math.random() < 0.04 && Math.abs(b.x - this.cam.x) < 90) this.fx.smoke(b.x + 1.2, y + 4.5, b.z + 0.6, false, false);
      if (b.type === 'rift' && Math.random() < 0.3) this.fx.glow(b.x, y + 1, b.z, 0.75, 0.35, 1, 2, 5, 2.5, 1.6, 1.4);
      if (b.type === 'lodge' && b.built && Math.random() < 0.05) this.fx.glow(b.x + 2.6, y + 2.2, b.z + 2.3, 0.55, 0.95, 1, 1, 1, 0.6, 1.2);
    }
    // 3.8: through trains (a lodestar locomotive and three cars), drawn wherever they are on their line
    if (sim.trains && this.BG.train_loco) for (const t of sim.trains) {
      if (t.gone) continue;
      const parts = [['train_loco', 0], ['train_tender', 4.35], ['train_car', 8.97], ['train_car', 14.67]], col = this.team[t.f] || this.team[6];
      for (const [k, back] of parts) {
        if (!this.BG[k]) continue; const p = trainPos(sim, t, back); if (!p) continue;
        const sb = sim.bById.get(t.ids[Math.max(0, Math.min(t.ids.length - 1, Math.round(trainIndex(sim, t) - back / 2.8)))]);
        const y = sb && sb.bridge ? Math.max(this.heightAt(p.x, p.z), WATER_Y) + 0.8 : this.heightAt(p.x, p.z) + 0.12;
        const dx = p.x - cp.x, dz = p.z - cp.z, d2 = dx * dx + dz * dz + cp.y * cp.y;
        put(k, d2 < l0 ? 0 : d2 < l1 ? 1 : 2, p.x, y, p.z, p.yaw, 1, 1, 1, 1e4, 0, col);
        if (k === 'train_loco' && t.state === 'run' && Math.random() < 0.5 && Math.abs(p.x - this.cam.x) < 120) this.fx.smoke(p.x + Math.cos(p.yaw) * 1.6, y + 3.6, p.z - Math.sin(p.yaw) * 1.6, false, false);
      }
    }
    // rubble left where a building fell; it settles into the ground and clears after a while
    for (let j = this.rubble.length - 1; j >= 0; j--) { const r = this.rubble[j]; r.t -= dt; if (r.t <= 0) { this.rubble.splice(j, 1); continue; } }
    for (const r of this.rubble) {
      if (!sim.exploredAt(r.x, r.z)) continue;
      const sink = r.t < 8 ? (8 - r.t) * 0.07 : 0, y = this.heightAt(r.x, r.z) - 0.1 - sink;
      const dx = r.x - cp.x, dz = r.z - cp.z, d2 = dx * dx + dz * dz + cp.y * cp.y;
      put('rubble', d2 < l0 ? 0 : d2 < l1 ? 1 : 2, r.x, y, r.z, r.yaw, r.s, r.s * 0.9, r.s, 1e4, 0, this.team[6]);
    }
    let tris = 0, calls = 0;
    for (const k in this.bMeshes) {
      const m = this.bMeshes[k], n = cnt[k] || 0;
      m.count = n; m.visible = n > 0;
      if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aBld.needsUpdate = true; m.geometry.attributes.aLens.needsUpdate = true; tris += n * m.userData.tris; calls++; }
    }
    this.bStats.tris = tris; this.bStats.calls = calls;
    this.flushSlabs();
    if (this.bGrow) { for (const k in this.bGrow) { const [key, lod] = k.split('#'); this.growBMesh(key, +lod, this.bMeshes[k].userData.cap * 2); } this.bGrow = null; }
  }
  syncUnits(dt) {
    const sim = this.sim; const cnt = {}, ocnt = {};
    for (const k in this.uMeshes) { cnt[k] = 0; ocnt[k] = 0; }
    const need = {};
    let gi = 0; const GM = this.glowMarks ? this.glowMarks.instanceMatrix.array : null, gt = this.time;
    const cp = this.camera.position, l0 = (SOLDIER_LOD[0] * this.Q.lod) ** 2, l1 = (SOLDIER_LOD[1] * this.Q.lod) ** 2, u0 = (UNION_LOD[0] * this.Q.lod) ** 2, u1 = (UNION_LOD[1] * this.Q.lod) ** 2;
    const w0 = (WORKER_LOD[0] * this.Q.lod) ** 2, w1 = (WORKER_LOD[1] * this.Q.lod) ** 2;
    for (const s of sim.squads) {
      if (!sim.seen(s)) continue; // fog of war, and enemies hidden in cover (2.4)
      let k = this.meshOf(s.role, s.f);
      let wfig = null;
      if (k === 'worker' && this.workersOn && WORKER_ROLES.has(s.role)) { wfig = figOf(s.id); const dx = s.x - cp.x, dy = this.heightAt(s.x, s.z) - cp.y, dz = s.z - cp.z, d2 = dx * dx + dy * dy + dz * dz; k = 'wk_' + wfig + (d2 < w0 ? '0' : d2 < w1 ? '1' : '2'); }
      else if (k === 'soldier' || k === 'union' || k === 'csol') { const dx = s.x - cp.x, dy = this.heightAt(s.x, s.z) - cp.y, dz = s.z - cp.z, d2 = dx * dx + dy * dy + dz * dz; k += d2 < (k === 'union' ? u0 : l0) ? '0' : d2 < (k === 'union' ? u1 : l1) ? '1' : '2'; }
      const cs = k.charCodeAt(0) === 99 && k.startsWith('csol'), sk = !!wfig || cs || (k.charCodeAt(0) === 117 && k.startsWith('union')); let SK = null, OSK = null;
      const m = this.uMeshes[k]; if (!m) continue;
      const yaw = Math.atan2(s.hx, s.hz);
      const R = ROLES[s.role]; const c = this.team[s.f] || this.team[6];
      const A = m.geometry.attributes.aAnim.array, M = m.instanceMatrix.array, C = m.instanceColor.array;
      const sc = (R.hollow && s.role === 'colossus' ? 1 : s.role === 'elder' ? 1.05 : wfig ? 0.97 + 0.06 * (((s.id | 0) * 37) % 11) / 10 : 1) * 1.35; // workers vary a little in height
      // selected: +100 (yours) / +200 (anyone else's) in aAnim.z tints the see-through silhouette; figures are copied to the outline twin
      const sel = this.selected.has(s.id) ? (s.f === sim.player ? 1 : 2) : 0;
      const gle = s.gar && this.lensMap ? this.lensMap.get(s.gar) : null, gd = gle ? gle.d : null; // 4.4: the interior lens
      const om = sel ? this.oMeshes[k] : null, oc = sel === 1 ? SEL_OWN : SEL_ENEMY;
      if (sk) { SK = m.geometry.attributes.aSk.array; if (om) OSK = om.geometry.attributes.aSk.array; }
      let mi = 0;
      const tier = s.tier || 0, adept = tier >= 3 && ADEPT_ON_FOOT.has(s.role) && s.m.length > 1 && this.uMeshes.conjurer;
      for (const mem of s.m) {
        if (tier >= 2 && GM && gi < GLOW_CAP) { // a shard at the weapon, bobbing a little; adepts of horse and guns carry a lodestar overhead
          const lift = tier >= 3 && !adept && mem === s.m[0] ? 3.1 : 1.55;
          this.setM(GM, gi++, mem.x + s.hx * 0.35, this.heightAt(mem.x, mem.z) + lift + Math.sin(gt * 3 + mem.walk) * 0.05, mem.z + s.hz * 0.35, gt * 1.5 + mem.walk, lift > 2 ? 2.2 : 1);
        }
        if (adept && mem === s.m[0]) { // the adept: drawn as the conjurer figure, in team colours
          const am = this.uMeshes.conjurer, ai = cnt.conjurer++;
          if (ai < this.uCap.conjurer) {
            this.setM(am.instanceMatrix.array, ai, mem.x, this.heightAt(mem.x, mem.z), mem.z, yaw, sc);
            const AA = am.geometry.attributes.aAnim.array; AA[ai * 3] = mem.walk * 2.2; AA[ai * 3 + 1] = mem.mv ? 1 : 0; AA[ai * 3 + 2] = mem.skin ?? 2;
            const CC = am.instanceColor.array; CC[ai * 3] = c.r; CC[ai * 3 + 1] = c.g; CC[ai * 3 + 2] = c.b;
          } else need.conjurer = true;
          mi++; continue;
        }
        let i = cnt[k]++;
        if (i >= this.uCap[k]) { need[k] = true; continue; }
        let y = this.heightAt(mem.x, mem.z);
        if (R.fly) y += 1.6 + Math.sin(this.time * 2 + mem.walk) * 0.3;
        if (s.role === 'wailer') y += 0.3 + Math.sin(this.time * 1.5 + mem.walk) * 0.15;
        if (s.gar) y = this.heightAt(s.x, s.z) + (mem.gy || 0); // 2.7: on his floor inside the building, facing out of his post
        this.setM(M, i, mem.x, y, mem.z, s.gar && mem.fy !== undefined ? mem.fy : yaw, sc);
        const wk = !mem.mv && s.working ? s.working : 0;
        A[i * 3] = wk ? this.time * (wk === 3 ? 4.5 : 6.5) + mem.walk : mem.walk * 2.2; A[i * 3 + 1] = wk ? 1 + wk : mem.mv ? 1 : 0;
        A[i * 3 + 2] = (mem.skin ?? 2) + (s.carry && s.carry.a > 0.5 ? CARRY_CODE[s.carry.t] || 0 : 0) + (gle ? (manDim(gle, gd && gd.posts[mem.post]) ? 1000 : 2000) : 0); // 4.4: inside a lensed building (2000), on another floor (1000)
        if (sk) { A[i * 3] = 0; A[i * 3 + 1] = 0; if (wfig) this.workerPose(s, mem, wfig, SK, i * 3); else this.unionPose(s, mem, SK, i * 3, mi, cs ? this.sClips : this.uClips); }
        mi++;
        C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
        if (sel) {
          A[i * 3 + 2] += sel * 100;
          if (om) { const j = ocnt[k]++, OM = om.instanceMatrix.array, OA = om.geometry.attributes.aAnim.array, OC = om.instanceColor.array;
            for (let q = 0; q < 16; q++) OM[j * 16 + q] = M[i * 16 + q];
            OA[j * 3] = A[i * 3]; OA[j * 3 + 1] = A[i * 3 + 1]; OA[j * 3 + 2] = A[i * 3 + 2];
            if (OSK) { OSK[j * 3] = SK[i * 3]; OSK[j * 3 + 1] = SK[i * 3 + 1]; OSK[j * 3 + 2] = SK[i * 3 + 2]; }
            OC[j * 3] = oc[0]; OC[j * 3 + 1] = oc[1]; OC[j * 3 + 2] = oc[2]; }
        }
      }
      // marching dust and cavalry dust
      if (s.moving && (s.role === 'cav' || s.role === 'hound' || s.role === 'titan' || s.role === 'art') && Math.random() < 0.35 && Math.abs(s.x - this.cam.x) < 90) this.fx.dust(s.x - s.hx * 2, s.z - s.hz * 2, s.role === 'titan' ? 1.5 : 1);
      if ((s.role === 'root' || s.role === 'elder') && Math.random() < 0.08) { const mm = s.m[0]; if (mm) this.fx.glow(mm.x + 0.4, this.heightAt(mm.x, mm.z) + 1.7, mm.z, 0.55, 0.95, 1, 1, 0.3, 0.4, 0.8, 0.6); }
    }
    for (const k in this.uMeshes) { const m = this.uMeshes[k]; m.count = Math.min(cnt[k], this.uCap[k]); m.visible = m.count > 0; if (m.userData.xray) { m.userData.xray.count = m.count; m.userData.xray.visible = m.count > 0; } if (m.userData.shTwin) { m.userData.shTwin.count = m.count; m.userData.shTwin.visible = m.count > 0; } m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aAnim.needsUpdate = true;
      const ska = m.geometry.attributes.aSk; if (ska && m.count) { ska.needsUpdate = true; ska.clearUpdateRanges && ska.clearUpdateRanges(); ska.addUpdateRange && ska.addUpdateRange(0, m.count * 3); }
      const o = this.oMeshes[k]; if (o) { const n = Math.min(ocnt[k], this.uCap[k]); if (n || o.count) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; o.geometry.attributes.aAnim.needsUpdate = true; if (o.geometry.attributes.aSk) o.geometry.attributes.aSk.needsUpdate = true; } o.count = n; o.visible = n > 0; } }
    for (const k in need) this.makeUnitMesh(k, Math.ceil(this.uCap[k] * 1.8));
    if (this.glowMarks && (gi || this.glowMarks.count)) { this.glowMarks.count = gi; this.glowMarks.visible = gi > 0; this.glowMarks.instanceMatrix.needsUpdate = true; }
    // corpses
    for (const k in this.cMeshes) {
      const cm = this.cMeshes[k]; const m = cm.m; let i = 0;
      const A = m.geometry.attributes.aAnim.array, M = m.instanceMatrix.array, C = m.instanceColor.array;
      for (let j = cm.list.length - 1; j >= 0; j--) { const c = cm.list[j]; c.t -= dt; if (c.t <= 0) { cm.list.splice(j, 1); continue; } }
      for (const c of cm.list) {
        if (i >= 200) break;
        const sink = c.t < 5 ? (5 - c.t) * 0.08 : 0;
        if (c.clip) this.setM(M, i, c.x, this.heightAt(c.x, c.z) - sink, c.z, c.yaw, 1.35);
        else this.setM(M, i, c.x, this.heightAt(c.x, c.z) + 0.15 - sink, c.z, c.yaw, 1, 1, 1);
        A[i * 3] = 0; A[i * 3 + 1] = 0; A[i * 3 + 2] = c.skin;
        if (c.clip) { const SKc = m.geometry.attributes.aSk.array; SKc[i * 3] = cm.fig ? this.workerRow(cm.fig, c.clip, this.time - c.t0) : this.unionRow(c.clip, this.time - c.t0, cm.clips); SKc[i * 3 + 1] = 0; SKc[i * 3 + 2] = 0; }
        const tc = this.team[c.f] || this.team[6]; C[i * 3] = tc.r * 0.6; C[i * 3 + 1] = tc.g * 0.6; C[i * 3 + 2] = tc.b * 0.6; i++;
      }
      m.count = i; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aAnim.needsUpdate = true;
      if (m.geometry.attributes.aSk) m.geometry.attributes.aSk.needsUpdate = true;
    }
  }
  syncOverlays(ui) {
    const sim = this.sim; let i = 0; const M = this.rings.instanceMatrix.array, C = this.rings.instanceColor.array;
    const ring = (x, z, r, col) => { if (i >= 400) return; this.setM(M, i, x, this.heightAt(x, z) + 0.25, z, 0, r); C[i * 3] = col[0]; C[i * 3 + 1] = col[1]; C[i * 3 + 2] = col[2]; i++; };
    for (const id of this.selected) {
      const s = sim.sqById.get(id);
      if (s) { const own = s.f === sim.player; const r = s.m.length > 1 ? 2.2 + Math.sqrt(s.m.length) * 0.9 : (ROLES[s.role].members === 1 && (s.role === 'titan' || s.role === 'colossus') ? 3.2 : 1.4); ring(s.x, s.z, r, own ? SEL_OWN : SEL_ENEMY); continue; }
      const b = sim.bById.get(id); if (b) ring(b.x, b.z, b.r + 1.5, b.f === sim.player ? SEL_OWN : SEL_ENEMY);
    }
    if (this.hoverId && !this.selected.has(this.hoverId)) { const s = sim.sqById.get(this.hoverId); if (s) ring(s.x, s.z, 2 + Math.sqrt(s.m.length) * 0.8, SEL_HOVER); }
    this.rings.count = i; this.rings.instanceMatrix.needsUpdate = true; this.rings.instanceColor.needsUpdate = true;
    if (sim.fp) { // notables' stars, bobbing a little, turning
      let j = 0; const NM = this.nbMarks.instanceMatrix.array, t = performance.now() * 0.002;
      for (const s of sim.squads) {
        if (!s.nbk || j >= 128 || !s.m.length || !sim.seen(s)) continue;
        const m = s.m[0], y = this.heightAt(m.x, m.z) + 2.9 + Math.sin(t + s.id) * 0.12;
        this.setM(NM, j, m.x, y, m.z, t + s.id, 1); j++;
      }
      if (j !== this.nbMarks.count || j) { this.nbMarks.count = j; this.nbMarks.instanceMatrix.needsUpdate = true; }
    }
    if (this.markerT > 0) { this.markerT -= 0.016; this.marker.visible = true; const s = 0.5 + this.markerT * 2; this.marker.scale.set(s, 1, s); this.marker.material.opacity = Math.min(1, this.markerT * 2); } else this.marker.visible = false;
  }
  showMarker(x, z, color) { this.marker.position.set(x, this.heightAt(x, z) + 0.3, z); this.marker.material.color.set(color); this.markerT = 0.6; }
  setGhost(type, x, z, ok, rot) {
    if (!type) { this.ghost.visible = false; this.ghostRing.visible = false; return; }
    this.ghost.rotation.y = rot || 0; // 2.8: a battery being aimed
    if (this.ghostType !== type) { const key = this.bKey(type, this.sim.player); if (key) this.ghost.geometry = this.BG[key][1]; this.ghostType = type; }
    const y = this.heightAt(x, z);
    this.ghost.position.set(x, y, z); this.ghost.visible = true; this.ghost.material.color.set(ok ? 0x80ff80 : 0xff6060);
    this.ghostRing.position.set(x, y + 0.3, z); const r = BUILDINGS[type].r + 1; this.ghostRing.scale.set(r, 1, r); this.ghostRing.visible = true; this.ghostRing.material.color.set(ok ? 0x80ff80 : 0xff6060);
  }
  // 2.7: a berm being laid out: one ghost segment per stretch, green where it fits, red where it is blocked
  setGhostLine(type, pts, rot) {
    if (!type || !pts) { if (this.ghostLine) this.ghostLine.visible = false; return; }
    if (!this.ghostLine || this.ghostLineType !== type) {
      if (this.ghostLine) { this.scene.remove(this.ghostLine); }
      const key = this.bKey(type, this.sim.player); if (!key) return;
      const m = new THREE.InstancedMesh(this.BG[key][1], new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), 64); // 3.3: a railroad lays up to 60 stretches at once
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(64 * 3), 3); m.frustumCulled = false; m.renderOrder = 5;
      this.scene.add(m); this.ghostLine = m; this.ghostLineType = type;
    }
    const m = this.ghostLine, n = Math.min(64, pts.length);
    for (let i = 0; i < n; i++) {
      const p = pts[i]; this.setM(m.instanceMatrix.array, i, p.x, Math.max(this.heightAt(p.x, p.z), type === 'rail' ? WATER_Y + 0.3 : -99) + 0.05, p.z, -rot, 1);
      const c = p.ok ? [0.5, 1, 0.5] : [1, 0.38, 0.38]; m.instanceColor.array.set(c, i * 3);
    }
    m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
  setAbilityRing(x, z, r) { if (r === null) { this.abRing.visible = false; return; } this.abRing.position.set(x, this.heightAt(x, z) + 0.35, z); this.abRing.scale.set(r, 1, r); this.abRing.visible = true; }

  // ---------- frame ----------
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.uOW) this.uOW.value = OUTLINE_PX * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / Math.max(200, h);
    this.applyPR(); this.fx.setScale(h);
  }
  applyPR() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.Q.pr) * this.resScale;
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.post.setSize(w, h, pr);
  }
  frame(dt, ui) {
    this.r.info.autoReset = false; this.r.info.reset();
    this.time += dt; this.uTime.value = this.time;
    this.updateCamera(dt);
    this.updateAtmosphere(dt);
    this.updateTrees(dt);
    this.fogT = (this.fogT || 0) + dt; if (this.fogT > 0.25) { this.fogT = 0; this.updateFog(); }
    this.syncBuildings(dt); this.syncUnits(dt); this.syncOverlays(ui);
    this.grassT = (this.grassT || 0) + dt;
    if (this.grass && (this.grassT > 4 || Math.abs(this.cam.x - this.grassAt.x) > 24 || Math.abs(this.cam.z - this.grassAt.z) > 18)) { this.grassT = 0; this.placeGrass(this.cam.x, this.cam.z); }
    if (this.grass) this.grass.visible = this.cam.dist < 120;
    let glassNear = 0; // sparkle near moonglass
    this.fx.weatherTick(dt, this.cam.x, this.cam.z, this.ash * (0.6 + this.ecl), 0, glassNear);
    this.fx.update(dt);
    this.post.render(dt);
    // dynamic resolution: keep frame time under budget
    this.frameMs = this.frameMs * 0.92 + dt * 1000 * 0.08;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc >= 1) {
      this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0;
      if (this.dynRes !== false) {
        const old = this.resScale;
        if (this.fps < 55) this.resScale = Math.max(0.55, this.resScale - 0.08);
        else if (this.fps > 59 && this.frameMs < 14) this.resScale = Math.min(1, this.resScale + 0.04);
        if (old !== this.resScale) this.applyPR();
      }
    }
  }
  stats() { const i = this.r.info; return { fps: this.fps, ms: this.frameMs, res: this.resScale, calls: i.render.calls, tris: i.render.triangles }; }
  // Free everything this renderer put on the GPU. The canvas (and its WebGL context) is reused by the next renderer,
  // so without this every restart, quality change or trip to the menu would leave the old buffers and textures behind.
  dispose() {
    this.disposed = true;
    const seen = new Set();
    const tex = (t) => { if (t && t.isTexture && !seen.has(t)) { seen.add(t); t.dispose(); } };
    const mat = (m) => {
      if (!m || seen.has(m)) return; seen.add(m);
      for (const k in m) tex(m[k]);
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (Array.isArray(v)) v.forEach(tex); else tex(v); }
      m.dispose();
    };
    const geo = (g) => { if (g && !seen.has(g)) { seen.add(g); g.dispose(); } };
    const pools = [this.uMeshes, this.cMeshes].flatMap(o => o ? Object.values(o).map(v => v && (v.m || v)) : []);
    const walk = (o) => {
      if (!o || seen.has(o)) return; seen.add(o);
      geo(o.geometry); (Array.isArray(o.material) ? o.material : [o.material]).forEach(mat);
      if (typeof o.dispose === 'function') o.dispose(); // instanced meshes, lights (shadow maps)
      for (const c of o.children) walk(c);
    };
    walk(this.scene); pools.forEach(walk);
    if (this.UG) for (const k in this.UG) geo(this.UG[k]); // shared unit geometries cloned into the instanced meshes
    tex(this.soldierTex); (this.soldierMats || []).forEach(mat); mat(this.bDepth);
    if (this.wBone) { tex(this.wBone.value); for (const f in this.workerTex) tex(this.workerTex[f]); (this.workerMats || []).forEach(mat); [this.wDMat, this.wXMat, this.wNoDraw, ...(this.wOMat || [])].forEach(mat); }
    if (this.uBone) { tex(this.uBone.value); tex(this.unionTex); (this.unionMats || []).forEach(mat); [this.dSkMat, this.xSkMat, ...(this.oSkMat || [])].forEach(mat); }
    // textures that only live in onBeforeCompile uniforms (terrain fog/territory maps, water depth) are reachable from here
    for (const k of Object.keys(this)) {
      const v = this[k]; if (!v || typeof v !== 'object') continue;
      if (v.isTexture) tex(v); else if (v.isWebGLRenderTarget) v.dispose();
      else if (!v.isObject3D && !v.isMaterial && !v.isBufferGeometry && Object.getPrototypeOf(v) === Object.prototype) for (const u of Object.values(v)) if (u && typeof u === 'object' && 'value' in u) tex(u.value);
    }
    if (this.envRT) this.envRT.dispose();
    if (this.pmrem) this.pmrem.dispose();
    if (this.post) this.post.dispose();
    this.scene.clear(); this.scene.environment = null;
    this.r.renderLists.dispose(); // the shared WebGLRenderer itself stays alive for the next mission
    this.r.setRenderTarget(null);
  }
}
