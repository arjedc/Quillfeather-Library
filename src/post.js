// the camera's side of things: glow round the flames, film tone, a little vignette. One smoothed render, a chain of
// shrinking blurs, and a single pass to the screen
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { time } from './surfaces.js';

const VERT = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const LEVELS = 5;
export class Post {
  static ok(R) { const g = R.getContext(); return !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); }
  constructor(R) {
    this.R = R; const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.full = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.down = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, half));
    const sh = (fragmentShader, uniforms, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o }));
    // the first step keeps only what's brighter than paper, and tames single hot pixels so they don't sparkle
    this.shrink = sh(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 v;
      vec3 s(vec2 o) { vec3 c = min(texture2D(t, v + o * px).rgb, vec3(12.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 1.5, l) / (1.0 + l * 0.12); } return c; }
      void main() { gl_FragColor = vec4((s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.25, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.grow = sh(`uniform sampler2D t; uniform vec2 px; varying vec2 v;
      void main() { vec3 c = texture2D(t, v).rgb * 4.0; for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1); c += texture2D(t, v + o * px).rgb * 2.0; } c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + px * vec2(1, -1)).rgb + texture2D(t, v - px * vec2(1, -1)).rgb; gl_FragColor = vec4(c / 16.0, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.last = sh(`uniform sampler2D t, b; uniform float uTime, glow, soft; uniform vec2 px; varying vec2 v;
      // jagged edges, found by brightness and smoothed along their length. A tenth of the cost of drawing everything four times
      vec3 g3(vec2 p) { return min(texture2D(t, p).rgb, vec3(6.0)); } float lu(vec3 c) { float l = dot(c, vec3(0.3, 0.59, 0.11)); return sqrt(l / (0.25 + l)); }
      vec3 edges(vec2 p) {
        vec3 m = texture2D(t, p).rgb; float M = lu(m), a = lu(g3(p + vec2(-0.5, -0.5) * px)), b = lu(g3(p + vec2(0.5, -0.5) * px)), c = lu(g3(p + vec2(-0.5, 0.5) * px)), d = lu(g3(p + vec2(0.5, 0.5) * px)), lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d)));
        if (hi - lo < max(0.025, hi * 0.09)) return m; vec2 r = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float cut = max((a + b + c + d) * 0.03, 0.008); r = clamp(r / (min(abs(r.x), abs(r.y)) + cut), -8.0, 8.0) * px;
        vec3 A = 0.5 * (g3(p + r * (1.0 / 3.0 - 0.5)) + g3(p + r * (2.0 / 3.0 - 0.5))), B = A * 0.5 + 0.25 * (g3(p - r * 0.5) + g3(p + r * 0.5)); float L = lu(B); return L < lo || L > hi ? A : B; }
      void main() { gl_FragColor = vec4((soft > 0.5 ? edges(v) : texture2D(t, v).rgb) + texture2D(b, v).rgb * glow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c * vec3(0.93, 0.98, 1.09), c * vec3(1.05, 1.0, 0.93), smoothstep(0.05, 0.5, l)); c = mix(vec3(l), c, 1.08);
        c *= 1.0 - 0.5 * pow(length((v - 0.5) * vec2(1.05, 0.95)) * 1.25, 2.6); c += (fract(sin(dot(v * 913.0 + fract(uTime), vec2(12.9, 78.2))) * 43758.5) - 0.5) * 0.014; gl_FragColor = vec4(c, 1.0); }`, { t: { value: this.full.texture }, b: { value: this.down[0].texture }, uTime: time, soft: { value: 0 }, px: { value: new THREE.Vector2() }, glow: { value: 0.3 } }, { toneMapped: true });
  }
  smooth(n) { this.last.material.uniforms.soft.value = n ? 0 : 1; if (this.full.samples === n) return; this.full.samples = n; this.full.dispose(); }
  size(w, h) { this.last.material.uniforms.px.value.set(1 / w, 1 / h); this.full.setSize(w, h); this.down.forEach((d, i) => d.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  render(scene, cam) {
    const R = this.R, go = (q, to) => { R.setRenderTarget(to); q.render(R); }, auto = R.autoClear;
    R.setRenderTarget(this.full); R.render(scene, cam); R.autoClear = false;
    let from = this.full; const s = this.shrink.material.uniforms, g = this.grow.material.uniforms;
    this.down.forEach((d, i) => { s.t.value = from.texture; s.px.value.set(1 / from.width, 1 / from.height); s.first.value = i ? 0 : 1; go(this.shrink, d); from = d; });
    for (let i = LEVELS - 1; i > 0; i--) { const d = this.down[i]; g.t.value = d.texture; g.px.value.set(1 / d.width, 1 / d.height); go(this.grow, this.down[i - 1]); }
    go(this.last, null); R.autoClear = auto;
  }
}
