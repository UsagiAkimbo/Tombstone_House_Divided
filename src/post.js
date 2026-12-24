// Post-processing chain per quality preset.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uEcl: { value: 0 }, uAsh: { value: 0 }, uNight: { value: 0 }, uDusk: { value: 0 }, uCA: { value: 0.0015 }, uGrain: { value: 0.035 }, uVig: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uEcl, uAsh, uNight, uDusk, uCA, uGrain, uVig; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p + uTime, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c);
      vec2 off = c * uCA * (1.0 + r2 * 4.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      // grade: warm frontier sun, cooler night, blood-red eclipse, ashen world after the Black Noon
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(col, col * vec3(1.06, 1.0, 0.9), 0.6);
      col = mix(col, vec3(l) * vec3(0.8,0.9,1.15), uNight * 0.35);
      col = mix(col, vec3(l), uAsh * 0.12);
      col = mix(col, col * vec3(1.35, 0.7, 0.55), uEcl * 0.6);
      col = mix(col, col * vec3(1.1, 0.95, 0.85), uDusk * 0.3);
      // gentle S-curve contrast in linear space
      col = col / (1.0 + col * 0.04);
      // vignette and film grain
      col *= 1.0 - uVig * smoothstep(0.1, 0.6, r2 * 1.6) - uEcl * 0.2 * r2;
      col += (rnd(vUv * 731.0) - 0.5) * uGrain * (0.4 + l);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export class Post {
  constructor(renderer, scene, camera, mode) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.mode = mode;
    this.grade = null;
    if (mode === 'low') return;
    const caps = renderer.capabilities, ext = renderer.extensions;
    // HDR targets need WebGL2 (or half-float colour buffers on WebGL1); otherwise fall back to 8-bit targets without bloom.
    const hdr = caps.isWebGL2 || (ext.has('OES_texture_half_float') && ext.has('EXT_color_buffer_half_float'));
    this.hdr = hdr;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType });
    const cmp = this.cmp = new EffectComposer(renderer, rt);
    cmp.addPass(new RenderPass(scene, camera));
    if (mode === 'high' && renderer.capabilities.isWebGL2) {
      try { this.gtao = new GTAOPass(scene, camera, 4, 4); this.gtao.blendIntensity = 0.75; this.gtao.updateGtaoMaterial({ radius: 1.2, distanceFallOff: 1.0, thickness: 1.0, scale: 1.0, samples: 12 }); cmp.addPass(this.gtao); } catch (e) { this.gtao = null; }
    }
    if (hdr) { this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), mode === 'high' ? 0.55 : 0.45, 0.6, 0.82); cmp.addPass(this.bloom); }
    this.grade = new ShaderPass(GradeShader); cmp.addPass(this.grade);
    if (mode === 'medium') { this.grade.uniforms.uCA.value = 0.0008; this.grade.uniforms.uGrain.value = 0.025; }
    cmp.addPass(new OutputPass());
    if (mode === 'high') { this.aa = new SMAAPass(4, 4); cmp.addPass(this.aa); }
    else { this.aa = new ShaderPass(FXAAShader); cmp.addPass(this.aa); }
  }
  setSize(w, h, pr) {
    if (!this.cmp) return;
    this.cmp.setPixelRatio(pr); this.cmp.setSize(w, h);
    if (this.mode === 'medium' && this.aa) this.aa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    if (this.bloom) this.bloom.resolution.set(w * pr * 0.5, h * pr * 0.5);
  }
  setGrade(g) {
    if (!this.grade) return;
    const u = this.grade.uniforms; u.uEcl.value = g.ecl; u.uAsh.value = g.ash; u.uNight.value = g.night; u.uDusk.value = g.dusk;
    if (this.bloom) this.bloom.strength = (this.mode === 'high' ? 0.5 : 0.4) + g.night * 0.35 + g.ecl * 0.5;
  }
  dispose() {
    if (!this.cmp) return;
    for (const p of this.cmp.passes) if (typeof p.dispose === 'function') p.dispose();
    this.cmp.dispose(); // both ping-pong render targets and the internal copy pass
    this.cmp = null;
  }
  render(dt) {
    if (!this.cmp) { this.r.render(this.scene, this.camera); return; }
    this.grade.uniforms.uTime.value += dt;
    this.cmp.render(dt);
  }
}
