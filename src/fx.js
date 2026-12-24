// CPU-simulated particle pools drawn as soft point sprites (one additive, one alpha-blended), plus tracers.
import * as THREE from 'three';

const VS = `
attribute float aSize; attribute vec4 aCol;
varying vec4 vCol;
uniform float uScale;
void main(){
  vCol = aCol;
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  gl_PointSize = aSize * uScale / max(1.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
varying vec4 vCol;
uniform float uSoft;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = dot(c,c)*4.0;
  if (d > 1.0) discard;
  float a = pow(1.0 - d, uSoft);
  gl_FragColor = vec4(vCol.rgb, vCol.a * a);
}`;

class Pool {
  constructor(n, additive, soft) {
    this.n = n; this.i = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.c = new Float32Array(n * 4); this.grav = new Float32Array(n); this.drag = new Float32Array(n); this.fade = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    this.size = new THREE.BufferAttribute(new Float32Array(n), 1); this.size.setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.col.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aSize', this.size); g.setAttribute('aCol', this.col);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(192, 0, 128), 600);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uScale: { value: 300 }, uSoft: { value: soft } },
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 3 : 2;
    this.alive = 0;
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = 0, fade = 1) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b; this.c[i * 4 + 3] = a; this.grav[i] = grav; this.drag[i] = drag; this.fade[i] = fade;
  }
  update(dt, wind) {
    const P = this.pos.array, S = this.size.array, C = this.col.array; let alive = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { if (S[i] !== 0) { S[i] = 0; C[i * 4 + 3] = 0; } continue; }
      this.life[i] -= dt; alive++;
      const t = 1 - Math.max(0, this.life[i]) / this.max[i];
      const k = 1 - this.drag[i] * dt;
      this.v[i * 3] = this.v[i * 3] * k + wind[0] * dt * this.drag[i]; this.v[i * 3 + 1] = this.v[i * 3 + 1] * k - this.grav[i] * dt; this.v[i * 3 + 2] = this.v[i * 3 + 2] * k + wind[1] * dt * this.drag[i];
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      P[i * 3] = this.p[i * 3]; P[i * 3 + 1] = this.p[i * 3 + 1]; P[i * 3 + 2] = this.p[i * 3 + 2];
      S[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      const fa = this.fade[i] === 1 ? (1 - t) : this.fade[i] === 2 ? Math.sin(t * Math.PI) : (1 - t * t);
      C[i * 4] = this.c[i * 4]; C[i * 4 + 1] = this.c[i * 4 + 1]; C[i * 4 + 2] = this.c[i * 4 + 2]; C[i * 4 + 3] = this.c[i * 4 + 3] * fa;
    }
    this.alive = alive;
    this.pos.needsUpdate = true; this.size.needsUpdate = true; this.col.needsUpdate = true;
  }
}

export class FX {
  constructor(scene, quality, heightAt) {
    const mul = quality === 'high' ? 1 : quality === 'medium' ? 0.6 : 0.35;
    this.mul = mul; this.heightAt = heightAt;
    this.add = new Pool(Math.floor(7000 * mul), true, 1.6);
    this.alpha = new Pool(Math.floor(6000 * mul), false, 1.2);
    scene.add(this.add.points); scene.add(this.alpha.points);
    // tracers
    this.tn = 600; this.ti = 0;
    const tg = new THREE.BufferGeometry();
    this.tpos = new THREE.BufferAttribute(new Float32Array(this.tn * 6), 3); this.tpos.setUsage(THREE.DynamicDrawUsage);
    this.tcol = new THREE.BufferAttribute(new Float32Array(this.tn * 8), 4); this.tcol.setUsage(THREE.DynamicDrawUsage);
    tg.setAttribute('position', this.tpos); tg.setAttribute('color', this.tcol);
    this.tl = new Float32Array(this.tn); this.td = new Float32Array(this.tn * 6); this.tc = new Float32Array(this.tn * 3);
    this.tracers = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tracers.frustumCulled = false; this.tracers.renderOrder = 4;
    scene.add(this.tracers);
    this.wind = [1.2, 0.4];
    this.weather = 0; // ash amount
  }
  R() { return Math.random(); }
  muzzle(x, y, z, dx, dz, big) {
    const n = big ? 3 : 1;
    for (let i = 0; i < n; i++) this.add.emit(x + dx * 0.6, y, z + dz * 0.6, dx * 2, 0.3, dz * 2, 0.07, big ? 3.5 : 1.6, big ? 5 : 2.2, 1, 0.75, 0.35, 1, 0, 0, 1);
    const sm = big ? 6 : 1.4 * this.mul;
    for (let i = 0; i < sm; i++) if (this.R() < sm) this.alpha.emit(x + dx * 0.8, y, z + dz * 0.8, dx * (1 + this.R()) + (this.R() - 0.5), 0.4 + this.R() * 0.5, dz * (1 + this.R()) + (this.R() - 0.5), big ? 3.5 : 1.8, big ? 2 : 0.8, big ? 7 : 3, 0.82, 0.8, 0.76, big ? 0.55 : 0.35, -0.08, 0.6, 3);
  }
  tracer(x0, y0, z0, x1, y1, z1, col, life = 0.08) {
    const i = this.ti; this.ti = (this.ti + 1) % this.tn;
    this.td.set([x0, y0, z0, x1, y1, z1], i * 6); this.tl[i] = life; this.tc.set(col, i * 3);
  }
  impact(x, z, hit) {
    const y = this.heightAt(x, z) + 0.1;
    for (let i = 0; i < (hit ? 2 : 3); i++) this.alpha.emit(x, y, z, (this.R() - 0.5) * 2, 1 + this.R() * 1.5, (this.R() - 0.5) * 2, 0.7, 0.5, 1.6, 0.55, 0.45, 0.33, 0.6, 3, 0.8, 1);
    if (hit) this.alpha.emit(x, y + 0.9, z, 0, 0.3, 0, 0.4, 0.4, 0.8, 0.45, 0.04, 0.04, 0.7, 1, 0, 1);
  }
  explosion(x, z, r, purple) {
    const y = this.heightAt(x, z);
    const n = Math.floor((10 + r * 6) * Math.max(0.5, this.mul));
    for (let i = 0; i < n; i++) {
      const a = this.R() * 6.28, s = this.R() * r * 2;
      this.add.emit(x, y + 0.5, z, Math.cos(a) * s, 2 + this.R() * 4, Math.sin(a) * s, 0.25 + this.R() * 0.25, r * 1.2, r * 2.5, purple ? 0.7 : 1, purple ? 0.4 : 0.55, purple ? 1 : 0.2, 1, 4, 1, 1);
      this.alpha.emit(x + (this.R() - 0.5) * r, y + 0.5, z + (this.R() - 0.5) * r, Math.cos(a) * s * 0.4, 1.5 + this.R() * 2.5, Math.sin(a) * s * 0.4, 2.5 + this.R() * 2, r * 1.2, r * 4, 0.25, 0.22, 0.2, 0.75, -0.2, 0.7, 3);
      if (i % 2 === 0) this.alpha.emit(x, y + 0.3, z, Math.cos(a) * s * 1.4, 5 + this.R() * 5, Math.sin(a) * s * 1.4, 1.2, 0.35, 0.35, 0.3, 0.24, 0.16, 1, 14, 0.2, 0);
    }
  }
  collapse(x, z, r) {
    const y = this.heightAt(x, z);
    for (let i = 0; i < 40 * this.mul + 10; i++) {
      const a = this.R() * 6.28, d = this.R() * r;
      this.alpha.emit(x + Math.cos(a) * d, y + this.R() * 3, z + Math.sin(a) * d, Math.cos(a) * 2, 1 + this.R() * 2, Math.sin(a) * 2, 4 + this.R() * 3, r, r * 3.5, 0.42, 0.38, 0.32, 0.7, -0.1, 0.5, 3);
      if (i % 3 === 0) this.add.emit(x + Math.cos(a) * d, y + 1, z + Math.sin(a) * d, 0, 3 + this.R() * 2, 0, 1 + this.R(), 1.5, 0.3, 1, 0.5, 0.15, 1, 0, 0.3, 1);
    }
  }
  smoke(x, y, z, dark, fire) {
    this.alpha.emit(x + (this.R() - 0.5), y, z + (this.R() - 0.5), 0, 1.2 + this.R(), 0, 4 + this.R() * 2, 1.5, 6, dark ? 0.12 : 0.6, dark ? 0.11 : 0.58, dark ? 0.1 : 0.56, dark ? 0.6 : 0.3, -0.05, 0.4, 3);
    if (fire) this.add.emit(x + (this.R() - 0.5) * 2, y, z + (this.R() - 0.5) * 2, 0, 1.5 + this.R() * 2, 0, 0.5 + this.R() * 0.4, 1.4, 0.4, 1, 0.45, 0.12, 0.9, -1, 0.5, 1);
  }
  dust(x, z, s = 1) {
    const y = this.heightAt(x, z) + 0.2;
    this.alpha.emit(x, y, z, (this.R() - 0.5), 0.4 + this.R() * 0.4, (this.R() - 0.5), 1.4, 0.6 * s, 2.4 * s, 0.6, 0.52, 0.4, 0.25, -0.05, 0.6, 2);
  }
  glow(x, y, z, r, g, b, n = 8, spread = 1, up = 1.5, life = 1.2, size = 1) {
    for (let i = 0; i < n; i++) this.add.emit(x + (this.R() - 0.5) * spread, y + this.R() * 0.5, z + (this.R() - 0.5) * spread, (this.R() - 0.5) * 0.6, up * (0.5 + this.R()), (this.R() - 0.5) * 0.6, life * (0.6 + this.R() * 0.6), 0.6 * size, 0.1, r, g, b, 1, 0, 0.3, 1);
  }
  ring(x, z, rad, r, g, b, n = 40) {
    const y = this.heightAt(x, z) + 0.3;
    for (let i = 0; i < n; i++) { const a = i / n * 6.28; this.add.emit(x + Math.cos(a) * rad * 0.2, y, z + Math.sin(a) * rad * 0.2, Math.cos(a) * rad * 1.6, 0.6, Math.sin(a) * rad * 1.6, 0.6, 1.6, 0.6, r, g, b, 1, 0, 1.5, 1); }
  }
  rise(x, z) {
    const y = this.heightAt(x, z);
    for (let i = 0; i < 10; i++) this.alpha.emit(x + (this.R() - 0.5) * 3, y + 0.2, z + (this.R() - 0.5) * 3, 0, 0.8 + this.R(), 0, 2, 1, 3.5, 0.25, 0.18, 0.3, 0.6, -0.1, 0.5, 2);
    this.glow(x, y + 0.5, z, 0.7, 0.35, 1, 10, 2.5, 1.5);
  }
  weatherTick(dt, cx, cz, ash, rain, glassAround) {
    // falling ash after the Black Noon, around the camera target
    const n = ash * 60 * dt * this.mul;
    for (let i = 0; i < n; i++) if (this.R() < n) {
      const x = cx + (this.R() - 0.5) * 140, z = cz + (this.R() - 0.5) * 100;
      this.alpha.emit(x, this.heightAt(x, z) + 18 + this.R() * 10, z, this.wind[0], -1.4 - this.R(), this.wind[1], 14, 0.28, 0.22, 0.24, 0.22, 0.21, 0.5, 0, 0.1, 2);
    }
    const m = (0.1 + glassAround) * 6 * dt * this.mul;
    for (let i = 0; i < m; i++) if (this.R() < m) {
      const x = cx + (this.R() - 0.5) * 120, z = cz + (this.R() - 0.5) * 90;
      this.add.emit(x, this.heightAt(x, z) + 0.5 + this.R() * 3, z, this.wind[0] * 0.3, 0.15, this.wind[1] * 0.3, 4, 0.25, 0.25, 1, 0.85, 0.5, 0.6, 0, 0.1, 2);
    }
  }
  update(dt) {
    this.add.update(dt, this.wind); this.alpha.update(dt, this.wind);
    const P = this.tpos.array, C = this.tcol.array;
    for (let i = 0; i < this.tn; i++) {
      if (this.tl[i] <= 0) { if (C[i * 8 + 3] !== 0) { C[i * 8 + 3] = 0; C[i * 8 + 7] = 0; } continue; }
      this.tl[i] -= dt;
      const a = Math.max(0, this.tl[i] / 0.08);
      for (let k = 0; k < 6; k++) P[i * 6 + k] = this.td[i * 6 + k];
      C[i * 8] = this.tc[i * 3]; C[i * 8 + 1] = this.tc[i * 3 + 1]; C[i * 8 + 2] = this.tc[i * 3 + 2]; C[i * 8 + 3] = a * 0.15;
      C[i * 8 + 4] = this.tc[i * 3]; C[i * 8 + 5] = this.tc[i * 3 + 1]; C[i * 8 + 6] = this.tc[i * 3 + 2]; C[i * 8 + 7] = a;
    }
    this.tpos.needsUpdate = true; this.tcol.needsUpdate = true;
  }
  setScale(h) { this.add.mat.uniforms.uScale.value = h * 0.9; this.alpha.mat.uniforms.uScale.value = h * 0.9; }
}
