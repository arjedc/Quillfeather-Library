// every surface in the hall is painted here, colour, bumps and shine together, so nothing has to be downloaded
import * as THREE from 'three';
import { rng, END } from './layout.js';
import { cloud, paint, NAMES, sizeOf } from './paints.js';

export const time = { value: 0 };
// how much detail to build: your own choice if you've made one, otherwise a guess from the device
export const wish = (() => { try { return localStorage.getItem('stacks.detail') || 'auto'; } catch { return 'auto'; } })();
export const small = wish === 'light' || (wish !== 'full' && (matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 480 || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2));
export const wisp = { value: new THREE.Vector4() };
// slow-changing noise doesn't need working out for every pixel
const coarse = (f, n = 128) => { const g = new Float32Array(n * n); for (let i = 0; i < n * n; i++) g[i] = f((i % n) / n, Math.floor(i / n) / n); return (x, y) => { x = (((x % 1) + 1) % 1) * n; y = (((y % 1) + 1) % 1) * n; const a = x | 0, b = y | 0, u = x - a, v = y - b, A = (a + 1) % n, B = (b + 1) % n; return (g[b * n + a] * (1 - u) + g[b * n + A] * u) * (1 - v) + (g[B * n + a] * (1 - u) + g[B * n + A] * u) * v; }; };

// painted by helpers in the background; a flat stand-in is used until each one is ready
export const jobs = [];
function painted(S) {
  const names = [...NAMES].sort((a, b) => sizeOf(b, S) - sizeOf(a, S)), sets = {};
  const tex = (size, srgb) => { const t = new THREE.DataTexture(null, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 4 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (const n of names) { const z = sizeOf(n, S), o = tex(z); sets[n] = { map: tex(z, true), normalMap: tex(z), roughnessMap: o, metalnessMap: o }; }
  const fill = (n, d) => { const m = sets[n]; for (const [t, k] of [[m.map, d.c], [m.normalMap, d.n], [m.roughnessMap, d.o]]) { t.image = { data: k, width: d.size, height: d.size }; t.needsUpdate = true; once(t); } };
  jobs.push(new Promise((done) => {
    let left = names.length; const todo = [...names], ok = (n, d) => { fill(n, d); if (!--left) done(); }, here = (n) => ok(n, paint(n, S));
    const hands = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < hands; i++) {
      let w, mine = todo.shift(); if (!mine) break;
      const lost = () => { w?.terminate(); if (mine) { const n = mine; mine = null; here(n); } while (todo.length) here(todo.shift()); };
      try { w = new Worker('/painter.js'); } catch { lost(); break; }
      w.onmessage = ({ data }) => { mine = todo.shift(); ok(data.name, data); if (mine) w.postMessage([mine, S]); else w.terminate(); }; w.onerror = lost; w.postMessage([mine, S]);
    }
  }));
  return sets;
}
// once a picture is on the graphics card there's no need to keep a second copy
export function once(t) { t.onUpdate = () => { t.onUpdate = null; const { width, height } = t.image; t.image = { data: null, width, height }; }; return t; }

// the lamps repeat every bay, so each pixel can work out the ones near it from where it is. Hundreds of flames, no
// lights popping on as you walk, and it costs the same however long the hall gets
const LAMPS = /* glsl */ `
uniform float uTime; uniform vec4 uWisp;
varying vec3 vWP;
float flick(float n) { return 0.93 + 0.07 * sin(uTime * 7.0 + n * 41.0) * sin(uTime * 3.1 + n * 17.0); }
`;
// the same sums three.js does for a lamp, with everything that doesn't change between lamps worked out once
const LIT = /* glsl */ `
{
  vec3 N = inverseTransformDirection(geometryNormal, viewMatrix), E = normalize(cameraPosition - vWP), dif = vec3(0.0), spe = vec3(0.0);
  float al = material.roughness * material.roughness, a2 = al * al, nv = saturate(dot(N, E)) + 1e-4;
  #define LAMP(P, C, REACH, SOFT) { vec3 d = (P) - vWP; float q = dot(d, d), w = 1.0 - q * q / ((REACH) * (REACH) * (REACH) * (REACH)), nl = dot(N, d); \
    if (w > 0.0 && nl > 0.0) { d *= inversesqrt(q); nl = dot(N, d); vec3 h = normalize(d + E); float nh = saturate(dot(N, h)), k2 = nh * nh * (a2 - 1.0) + 1.0; \
      vec3 I = (C) * (nl * w * w / (q + (SOFT))); dif += I; spe += I * min(a2 / (k2 * k2) * 0.5 / mix(2.0 * nl * nv, nl + nv, al), 4e3) * (material.specularColorBlended + (1.0 - material.specularColorBlended) * exp2(-9.0 * saturate(dot(E, h)))); } }
  if (uWisp.w > 0.0) LAMP(uWisp.xyz, vec3(0.56, 0.77, 1.0) * uWisp.w, 6.0, 0.12)
  if (vWP.z < ORB + 15.0) LAMP(vec3(0.0, 5.4, ORB), vec3(1.0, 0.352, 0.069) * 32.0, 15.0, 0.4)
  vec3 warm = vec3(1.0, 0.56, 0.22);
  float k0 = clamp(floor(-vWP.z / 8.0), 0.0, 7.0);
  float k1 = clamp(k0 + (fract(-vWP.z / 8.0) > 0.5 ? 1.0 : -1.0), 0.0, 7.0);
  float under = 1.0 - smoothstep(5.14, 5.18, vWP.y);
  float deep = smoothstep(5.7, 7.2, abs(vWP.x)) * under;
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? k0 : k1, z = -8.0 * k - 4.0;
    if (i == 1 && k1 == k0) break;
    LAMP(vec3(0.0, 7.7, z), warm * (82.0 * (1.0 - deep * 0.93) * flick(k * 4.0)), 19.0, 0.35)
    if (under > 0.01) { if (k < 0.5) LAMP(vec3(0.0, 3.95, -1.0), warm * (15.0 * under * flick(1.0)), 9.0, 0.35) else if (k < 6.5) LAMP(vec3(0.0, 1.5, z), warm * (5.0 * under * flick(k * 4.0 + 1.0)), 7.0, 0.35) }
    for (float s = -1.0; s < 2.0; s += 2.0) {
      float side = smoothstep(-3.5, 1.0, s * vWP.x); if (side <= 0.0) continue;
      // behind the grille the lamp burns the wrong colour
      bool low = under > 0.5, cold = low && k > 6.5 && s < 0.0;
      LAMP(low ? vec3(s * 8.7, 4.05, z) : vec3(s * 6.35, 7.0, z + 4.0), (cold ? vec3(0.34, 0.62, 0.9) * 1.7 : warm) * (side * (low ? 36.0 : 24.0) * flick(k * 4.0 + 2.5 + s * 0.5)), 12.0, 0.35)
    }
  }
  reflectedLight.directDiffuse += dif * material.diffuseContribution * RECIPROCAL_PI; reflectedLight.directSpecular += spe * RECIPROCAL_PI * material.multiScatteringCompensation;
}
`.replaceAll('ORB', (END - 4.6).toFixed(2));
export function lamplit(mat, more) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time; s.uniforms.uWisp = wisp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        vWP = (modelMatrix * w).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LAMPS)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + LIT);
    if (more) more(s);
  };
  mat.customProgramCacheKey = () => 'lamp' + (more ? more.toString() : '');
  return mat;
}

export function surfaces() {
  const S = small ? 256 : 512;
  const std = (o, more) => lamplit(new THREE.MeshStandardMaterial(o), more);
  const M = {};

  const sets = painted(S), c1 = coarse(cloud(31, 6, 5));
  for (const n of NAMES) M[n] = std({ ...sets[n], metalness: 1 });
  M.dark = std({ color: 0x0b0705, roughness: 0.95 });
  M.paper = std({ color: 0xcdb78c, roughness: 0.85 });
  M.wax = std({ color: 0xe9dcbc, roughness: 0.55, emissive: 0x9a4d14, emissiveIntensity: 0.32 });
  M.amber = new THREE.MeshStandardMaterial({ color: 0x3a1a05, emissive: 0xff9a3c, emissiveIntensity: 2.6, roughness: 0.25 });
  M.cold = new THREE.MeshStandardMaterial({ color: 0x05202a, emissive: 0x7ad0ff, emissiveIntensity: 2.2, roughness: 0.25 });

  // the runner: deep red, gold keywork down both sides, moons and stars up the middle
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024;
  const g = cv.getContext('2d');
  g.fillStyle = '#3d0a10'; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = '#1b1020'; g.fillRect(26, 0, 70, 1024); g.fillRect(416, 0, 70, 1024);
  g.strokeStyle = '#a5813c'; g.lineWidth = 5;
  for (const x of [20, 102, 410, 492]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  g.lineWidth = 4;
  for (const x of [61, 451]) for (let y = 0; y < 1024; y += 64) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 24, y + 32); g.lineTo(x, y + 58); g.lineTo(x - 24, y + 32); g.closePath(); g.stroke(); g.beginPath(); g.arc(x, y + 32, 6, 0, 7); g.fillStyle = '#a5813c'; g.fill(); }
  const star = (x, y, r, n) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * 0.4 : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.closePath(); g.fill(); };
  g.fillStyle = '#b08c46';
  for (const y of [128, 640]) { g.beginPath(); g.arc(256, y, 62, 0, 7); g.arc(278, y - 8, 52, 7, 0, true); g.fill('evenodd'); star(286, y - 8, 18, 5); }
  for (const y of [384, 896]) { star(256, y, 66, 8); g.fillStyle = '#3d0a10'; g.beginPath(); g.arc(256, y, 17, 0, 7); g.fill(); g.fillStyle = '#b08c46'; }
  for (let y = 0; y < 1024; y += 128) for (const x of [150, 362]) star(x, y + 64, 11, 4);
  const id = g.getImageData(0, 0, 512, 1024), rr = rng(4);
  for (let i = 0; i < id.data.length; i += 4) { const y = i / 4 / 512 | 0, x = (i / 4) % 512, k = 0.72 + rr() * 0.32 + ((x + y) % 3 === 0 ? 0.08 : 0) - ((x % 4 === 0) ? 0.12 : 0) - c1(x / 512, y / 1024) * 0.18; id.data[i] *= k; id.data[i + 1] *= k; id.data[i + 2] *= k; }
  g.putImageData(id, 0, 0);
  const rug = new THREE.CanvasTexture(cv); rug.colorSpace = THREE.SRGBColorSpace; rug.wrapT = THREE.RepeatWrapping; rug.anisotropy = 8;
  M.rug = std({ map: rug, roughness: 0.96, normalMap: M.leather.normalMap });

  // painted night between the ribs, gold stars that catch the candles
  M.sky = lamplit(new THREE.MeshStandardMaterial({ color: 0x4560b4, roughness: 0.85, side: THREE.DoubleSide, normalMap: M.carved.normalMap }), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q = vWP.xz * 2.3; vec2 c = floor(q); vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
        vec2 f = fract(q) - 0.5 - (h - 0.5) * 0.6; float r = length(f); float a = atan(f.y, f.x);
        float big = step(0.86, fract(h.x * 57.0)); float size = mix(0.045, 0.12, big) * step(0.42, h.y);
        float pts = size * (0.62 + 0.38 * cos(a * mix(4.0, 8.0, big)));
        float on = smoothstep(pts, pts * 0.55, r);
        float tw = 0.65 + 0.35 * sin(uTime * (0.5 + h.x * 1.6) + h.y * 40.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.55, 0.24), on);
        totalEmissiveRadiance += vec3(1.0, 0.74, 0.36) * on * tw * 0.75; }`);
  });
  return M;
}

// leaded glass, painted: moonlight behind blue and smoke, a few warm pieces
export function glass(kind) {
  const W = kind === 'rose' ? 1024 : 256, H = kind === 'rose' ? 1024 : 768;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(kind === 'rose' ? 12 : 40 + kind);
  const cool = ['#6f94c9', '#87a9d8', '#577bb4', '#a5c0e4', '#40619a', '#93a7d6', '#5d6fb0'], warm = ['#c98d3f', '#a03a38', '#cfae62', '#3f8a78'];
  const pick = (w) => (r() < w ? warm[r() * warm.length | 0] : cool[r() * cool.length | 0]);
  g.lineJoin = 'round'; g.strokeStyle = '#06080d';
  if (kind === 'rose') {
    g.fillStyle = '#06080d'; g.fillRect(0, 0, W, H); g.translate(512, 512);
    const ring = (n, a, b, w, turn = 0, lw = 7) => { for (let i = 0; i < n; i++) { const p = (i / n) * 6.2832 + turn, q = ((i + 1) / n) * 6.2832 + turn, m = (p + q) / 2; g.fillStyle = pick(w); g.beginPath(); g.moveTo(Math.cos(p) * a, Math.sin(p) * a); g.lineTo(Math.cos(p) * b * 0.94, Math.sin(p) * b * 0.94); g.quadraticCurveTo(Math.cos(m) * b * 1.07, Math.sin(m) * b * 1.07, Math.cos(q) * b * 0.94, Math.sin(q) * b * 0.94); g.lineTo(Math.cos(q) * a, Math.sin(q) * a); g.closePath(); g.fill(); g.lineWidth = lw; g.stroke(); } };
    ring(24, 400, 500, 0.12); ring(48, 330, 400, 0.05, 0.03, 4);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; g.fillStyle = i % 2 ? '#a03a38' : '#c98d3f'; g.beginPath(); g.arc(Math.cos(a) * 268, Math.sin(a) * 268, 52, 0, 7); g.fill(); g.lineWidth = 9; g.stroke(); g.fillStyle = '#a5c0e4'; g.beginPath(); g.arc(Math.cos(a) * 268, Math.sin(a) * 268, 22, 0, 7); g.fill(); g.lineWidth = 5; g.stroke(); }
    ring(12, 110, 215, 0.25, 0.26, 9); ring(12, 60, 110, 0.6, 0, 6);
    g.fillStyle = '#f1e3b4'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); g.lineWidth = 10; g.stroke();
    g.fillStyle = '#06080d'; g.beginPath(); g.arc(20, -6, 44, 0, 7); g.fill(); // a thin moon
  } else {
    g.fillStyle = '#577bb4'; g.fillRect(0, 0, W, H);
    for (let y = -1; y < 17; y++) for (let x = -1; x < 6; x++) { const X = x * 51 + (y % 2 ? 25 : 0), Y = y * 48; g.fillStyle = pick(x === 0 || x === 4 ? 0.2 : 0.03); g.beginPath(); g.moveTo(X + 25, Y - 48); g.lineTo(X + 51, Y); g.lineTo(X + 25, Y + 48); g.lineTo(X, Y); g.closePath(); g.fill(); g.lineWidth = 4; g.stroke(); }
    // a small picture in each: moon, owl's eye, key, flame
    g.fillStyle = '#1c2b52'; g.beginPath(); g.ellipse(128, 330, 74, 96, 0, 0, 7); g.fill(); g.lineWidth = 9; g.stroke();
    g.fillStyle = '#e9d49a'; g.strokeStyle = '#06080d'; g.lineWidth = 5; g.beginPath();
    if (kind === 0) { g.arc(128, 330, 44, 0.6, 5.1); g.arc(148, 318, 34, 4.8, 0.9, true); }
    else if (kind === 1) { g.moveTo(128, 262); g.bezierCurveTo(180, 330, 160, 392, 128, 394); g.bezierCurveTo(96, 392, 76, 330, 128, 262); }
    else if (kind === 2) { g.arc(128, 292, 24, 0, 7); g.moveTo(123, 314); g.lineTo(123, 396); g.lineTo(152, 396); g.lineTo(152, 384); g.lineTo(134, 384); g.lineTo(134, 372); g.lineTo(148, 372); g.lineTo(148, 360); g.lineTo(134, 360); g.lineTo(134, 314); }
    else { for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI, q = i % 2 ? 20 : 52; g.lineTo(128 + Math.sin(a) * q, 330 - Math.cos(a) * q); } }
    g.closePath(); g.fill(); g.stroke();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const id = g.getImageData(0, 0, W, H), n = coarse(cloud(kind === 'rose' ? 5 : 6, 6, 4));
  for (let i = 0; i < id.data.length; i += 4) { const k = 0.55 + n(((i / 4) % W) / W, (i / 4 / W | 0) / H) * 0.75; id.data[i] *= k; id.data[i + 1] *= k; id.data[i + 2] *= k; }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
