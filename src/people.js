// everyone else: robes that sway, a hood, a face, a lamp to read by
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lamplit, time } from './surfaces.js';
import { LOOK, AT, fit } from '../lib/look.js';
import { tailor } from './body.js';
const shade = (k, l) => LOOK[AT[k]][3][l[AT[k]]];
const V2 = (p) => new THREE.Vector2(...p);
export const plain = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };
// twill: fine slanting ribs
let W; export function weave() { if (W) return W; const N = 64, d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, a = ((x + y) / 8) * 6.28319, b = ((x - y) / 32) * 6.28319; d[i * 4] = 128 + Math.cos(a) * 46 + Math.cos(b) * 12; d[i * 4 + 1] = 128 + Math.cos(a) * 46 - Math.cos(b) * 12; d[i * 4 + 2] = 225; d[i * 4 + 3] = 255; } W = new THREE.DataTexture(d, N, N); W.wrapS = W.wrapT = THREE.RepeatWrapping; W.repeat.set(18, 16); W.magFilter = THREE.LinearFilter; W.minFilter = THREE.LinearMipmapLinearFilter; W.generateMipmaps = true; W.anisotropy = 4; W.needsUpdate = true; return W; }
let G;
export const DOWN = 0.26; // how much lower your head is in a chair
export function shapes() {
  if (G) return G;
  // the cloth falls in folds that deepen towards the hem
  const LINE = [[0.36, 0], [0.345, 0.02], [0.32, 0.12], [0.27, 0.45], [0.225, 0.8], [0.2, 1.0], [0.215, 1.16], [0.225, 1.28], [0.19, 1.39], [0.1, 1.45], [0.07, 1.48]], gown = (line, amp = 1) => { const robe = new THREE.LatheGeometry(line.map(V2), 56), p = robe.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), f = Math.max(0, 1 - y / 1.1), k = 1 + (Math.sin(a * 9) * 0.075 + Math.sin(a * 5 + 1) * 0.05) * f * amp; p.setX(i, p.getX(i) * k * (1 + 0.14 * Math.max(0, y - 0.95))); p.setZ(i, p.getZ(i) * k * (y > 1 ? 0.8 : 0.8 + 0.2 * f)); } robe.computeVertexNormals(); return robe; }, robe = gown(LINE);
  // sleeves hang: narrow at the shoulder, wide and heavy at the cuff, the cuff turned back so it has a thickness
  // one arm is made and the other is its reflection
  const sleeve = (s, slim) => { const g = arm(slim); if (s < 0) return g; const q = g.attributes.position, ix = g.index.array; for (let i = 0; i < q.count; i++) q.setX(i, -q.getX(i)); for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); return g; };
  const arm = (slim, s = -1) => {
    const c = new THREE.CatmullRomCurve3([[0.15, 1.35, 0.0], [0.245, 1.24, 0.02], [0.27, 1.09, 0.0], [0.215, 1.03, -0.13], [0.135, 1.05, -0.27]].map((q) => new THREE.Vector3(q[0] * s, q[1], q[2]))), N = 22, K = 20, P = [], U = [], I = [], up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), top = new THREE.Vector3(), out = new THREE.Vector3(1, 0, 0), F = slim && c.computeFrenetFrames(N);
    for (let i = 0; i <= N + 2; i++) {
      const lip = i > N, t = Math.min(1, i / N) - (i === N + 2 ? 0.16 : 0), m = c.getPoint(t), d = c.getTangent(t), r = (slim ? 0.064 - 0.02 * t : 0.066 + 0.012 * Math.sin(t * 3.1) + 0.034 * t ** 3) * (lip ? 0.9 : 1);
      side.crossVectors(d, Math.abs(d.y) > 0.8 ? out : up).normalize(); top.crossVectors(side, d).normalize(); if (top.y < 0 || (Math.abs(d.y) > 0.8 && top.z > 0)) { top.negate(); side.negate(); } if (F) { side.copy(F.normals[Math.min(N, i)]); top.copy(F.binormals[Math.min(N, i)]); }
      for (let k = 0; k <= K; k++) { const a = (k / K) * 6.28319, dn = Math.max(0, -Math.sin(a)), f = 1 + 0.05 * Math.sin(a * 5 + t * 7) * (1 - t * 0.5); const v = m.clone().addScaledVector(side, Math.cos(a) * r * f).addScaledVector(top, Math.sin(a) * r * f * (1 + dn * (slim ? 0 : 0.75) * t ** 3)); P.push(v.x, v.y, v.z); U.push(k / K, t); }
    }
    for (let i = 0; i < N + 2; i++) for (let k = 0; k < K; k++) { const p = i * (K + 1) + k, q = p + K + 1; I.push(p, q, p + 1, q, q + 1, p + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const hood = new THREE.SphereGeometry(0.185, 32, 22, 0, 6.2832, 0, 2.25); { const q = hood.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const front = Math.max(0, -z / 0.185); if (front > 0.35 && y < 0.115) { const k = Math.min(1, (front - 0.35) * 2.2); x += Math.sign(x || 1) * 0.075 * k; z += 0.13 * k; } if (z > 0) z *= 1.12; if (y > 0.12) { z += (y - 0.12) * 0.6; y *= 1.05; } if (y < 0) { x *= 1.02 - y * 0.6; } q.setXYZ(i, x, y, z); } hood.computeVertexNormals(); hood.translate(0, 1.625, 0.01); }
  const head = new THREE.SphereGeometry(0.135, 28, 20); head.scale(0.9, 1.12, 0.95); head.translate(0, 1.6, -0.015);
  const nose = new THREE.SphereGeometry(0.02, 10, 8); nose.scale(0.8, 1.3, 1); nose.translate(0, 1.592, -0.146); const ear = (s) => { const g = new THREE.SphereGeometry(0.03, 10, 8); g.scale(0.4, 1, 0.7); g.translate(s * 0.12, 1.6, 0); return g; };
  const blob = (r, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
  // a palm, four curled fingers and a thumb, coming out of the middle of the cuff
  const hand = (s) => mergeGeometries([blob(0.034, s * 0.112, 1.045, -0.315, 0.62, 0.95, 1.25, 0, s * 0.5), ...[0, 1, 2, 3].map((i) => blob(0.0125, s * 0.086, 1.071 - i * 0.0175, -0.352 + (i === 3 ? 0.006 : 0), 1, 0.85, 2.1, 0, s * 0.95)), blob(0.012, s * 0.086, 1.082, -0.318, 1, 0.9, 1.9, 0.35, s * 0.7)].map(plain));
  const eye = (s) => { const g = new THREE.SphereGeometry(0.0165, 12, 9); g.scale(0.9, 1.25, 0.6); g.translate(s * 0.047, 1.622, -0.131); return g; };
  // hair under the hood, brows, and a mouth that's nearly smiling
  const hair = new THREE.SphereGeometry(0.143, 28, 16, 0, 6.2832, 0, 1.45); { const q = hair.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(x, -z), fr = Math.max(0, -z / 0.143); q.setXYZ(i, x * 0.94, y * 1.12 - 0.0 + fr * (0.018 + 0.012 * Math.sin(a * 7)) - (y < 0.06 ? 0.05 * (1 - fr) : 0), z * 0.98); } hair.computeVertexNormals(); hair.translate(0, 1.6, -0.012); }
  const curve = (p, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 10, r, 6);
  const brow = (s) => curve([[s * 0.026, 1.652, -0.136], [s * 0.047, 1.66, -0.132], [s * 0.068, 1.651, -0.119]], 0.0042);
  const mouth = curve([[-0.026, 1.553, -0.13], [0, 1.546, -0.137], [0.026, 1.553, -0.13]], 0.0036);
  // a knitted scarf: one loop, a knot, two tails that lie on the chest
  const scarf = new THREE.TorusGeometry(0.112, 0.036, 12, 40); { const q = scarf.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)), k = 1 + 0.04 * Math.sin(a * 11 + q.getZ(i) * 90); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * (1.15 + 0.12 * Math.sin(a * 3))); } scarf.computeVertexNormals(); scarf.rotateX(Math.PI / 2 + 0.16); scarf.scale(1.12, 0.95, 0.98); scarf.translate(0, 1.458, 0); }
  const chest = (y) => { const T = [[1.0, 0.2], [1.16, 0.215 * 1.03], [1.28, 0.225 * 1.05], [1.39, 0.19 * 1.06], [1.45, 0.106]]; let i = 0; while (i < 3 && T[i + 1][0] < y) i++; const k = Math.min(1, Math.max(0, (y - T[i][0]) / (T[i + 1][0] - T[i][0]))); return (T[i][1] + (T[i + 1][1] - T[i][1]) * k) * 0.8; };
  const tail = (x0, x1, y0, y1) => { const g = new THREE.BoxGeometry(1, 1, 1, 8, 18, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i), t = 0.5 - q.getY(i), y = y0 + (y1 - y0) * t, w = 0.05 + 0.028 * t, x = x0 + (x1 - x0) * t + u * w, body = chest(y), z = -Math.sqrt(Math.max(0.0004, body * body - x * x * 0.64)); q.setXYZ(i, x, y - (t === 1 ? 0.012 * Math.abs(Math.sin(u * 14)) : 0), z - 0.012 + q.getZ(i) * -0.022 - 0.004 * Math.sin(u * 9.4 + t * 4)); } g.computeVertexNormals(); return g; };
  const wrap = [scarf, blob(0.04, 0.03, 1.415, -0.13, 1.05, 0.95, 0.7), tail(0.02, -0.03, 1.4, 1.13), tail(0.045, 0.075, 1.4, 1.19)];
  // gilt at the hem and cuffs, and a cord round the middle
  const rope = (r, y, t) => { const g = new THREE.TorusGeometry(r, t, 8, 60), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)); q.setZ(i, q.getZ(i) * (1 + 0.35 * Math.sin(a * 30))); } return g.rotateX(Math.PI / 2).scale(1, 1, 0.82).translate(0, y, 0); };
  const hem = new THREE.LatheGeometry([[0.366, 0.03], [0.369, 0.034], [0.353, 0.075], [0.349, 0.075]].map(V2), 72); { const q = hem.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), y = q.getY(i), f = 1 - y / 1.1, k = 1 + (Math.sin(a * 9) * 0.075 + Math.sin(a * 5 + 1) * 0.05) * f; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k * (0.8 + 0.2 * f)); } hem.computeVertexNormals(); }
  const cord = curve([[-0.05, 1.0, -0.172], [-0.062, 0.85, -0.196], [-0.058, 0.66, -0.222]], 0.0085), trim = [rope(0.207, 1.0, 0.0125), hem, cord, blob(0.02, -0.052, 1.0, -0.172, 1, 1, 0.8), blob(0.017, -0.058, 0.635, -0.226, 0.8, 1.9, 0.8)];
  const book = [new THREE.BoxGeometry(0.15, 0.012, 0.21), new THREE.BoxGeometry(0.15, 0.012, 0.21)]; book[0].rotateZ(-0.18).translate(-0.075, 0, 0); book[1].rotateZ(0.18).translate(0.075, 0, 0); const pages = book.map((b, i) => b.clone().scale(0.93, 1, 0.94).translate(i ? 0.002 : -0.002, 0.011, 0));
  // sitting down: the cloth goes forward over the thighs, round the knees and down to the floor; the rest just comes down with you
  const bend = (g) => {
    const q = g.attributes.position, A = 0.12, B = 0.42, C = 0.54, R = A / (Math.PI / 2);
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), s = 0.95 - y; if (s <= 0) { q.setY(i, y - DOWN); continue; }
      let a, cy = 0.95 - DOWN, cz = 0; if (s < A) { a = s / R; cy -= R * Math.sin(a); cz -= R * (1 - Math.cos(a)); } else if (s < B) { a = Math.PI / 2; cy -= R; cz -= R + s - A; } else if (s < C) { a = Math.PI / 2 - (s - B) / R; cy -= R + R * (1 - Math.sin(a)); cz -= R + B - A + R * Math.cos(a); } else { a = 0; cy -= 2 * R + (s - C) * 1.24; cz -= 2 * R + B - A; }
      const e = Math.min(1, s / 0.16), low = Math.max(0, (s - C) / 0.41), k = 1 - 0.42 * e - 0.1 * low, f = -z * k; q.setXYZ(i, x * (1 - 0.06 * e - 0.2 * low), cy + Math.sin(a) * f, cz - Math.cos(a) * f);
    }
    g.computeVertexNormals(); return g;
  };
  const finer = (line) => { const fine = []; for (let i = 0; i < line.length - 1; i++) { const [r0, y0] = line[i], [r1, y1] = line[i + 1], n = Math.max(1, Math.ceil((y1 - y0) / 0.025)); for (let k = 0; k < n; k++) fine.push([r0 + (r1 - r0) * k / n, y0 + (y1 - y0) * k / n]); } fine.push(line.at(-1)); return fine; };
  const lap = (g) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setY(i, (y < 1 ? 1 - (1 - y) * 0.3 : y) - DOWN); } g.computeVertexNormals(); return g; };
  return (G = { parts: { robe, sleeve, head, ear, eye, hand, hair, hem, rope, blob, gown, bend, lap, finer, curve, tail, hood, nose, scarf: wrap, cord: trim.slice(2), LINE }, cover: mergeGeometries(book.map(plain)), pages: mergeGeometries(pages.map(plain)), ring: new THREE.RingGeometry(0.42, 0.47, 48).rotateX(-Math.PI / 2) });
}
export function tag() { const c = document.createElement('canvas'); c.width = 768; c.height = 320; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(1.5, 0.625, 1); s.center.set(0.5, 0); s.position.y = 1.9; s.renderOrder = 20; return { c, t, s }; }

export class Person {
  constructor(scene, M, d, chairs) {
    this.chairs = chairs; this.set = {}; const g = shapes(), n = parseInt(d.id.slice(0, 6), 16) || 0; this.id = d.id; this.name = d.name; this.mic = d.mic; this.book = d.book; this.walk = 0; this.loud = 0; this.at = new THREE.Vector3(d.p[0], d.p[1], d.p[2]); this.to = this.at.clone(); this.yaw = this.toYaw = d.p[3]; this.pitch = 0;
    const o = (this.o = new THREE.Group()), sway = (this.sway = { value: 0 }), stride = (this.stride = { value: 0 }), move = (s) => { s.uniforms.sway = sway; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float sway, uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat low = pow(max(0.0, 1.0 - position.y / 1.2), 1.5); transformed.z += low * (sin(sway) * 0.05 + sin(uTime * 1.1) * 0.008); transformed.x += low * sin(sway * 0.5 + position.y * 3.0) * 0.045;'); };
    // one leg after the other, the knee folding as it comes through
    const step = (s) => { s.uniforms.sway = sway; s.uniforms.stride = stride; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float sway, stride;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat lg = position.x < 0.0 ? -1.0 : 1.0, an = sin(sway) * 0.4 * stride * lg, up = max(0.0, 0.88 - position.y), kn = max(0.0, 0.48 - position.y), kb = max(0.0, cos(sway) * lg) * 0.75 * stride; transformed.z -= sin(an) * up; transformed.y += (1.0 - cos(an)) * up + kn * (1.0 - cos(kb)); transformed.z += kn * sin(kb);'); };
    const wool = (n, o) => new THREE.MeshStandardMaterial({ roughness: 0.94, normalMap: weave(), normalScale: new THREE.Vector2(n, n), ...o }), add = (k, m, s = true) => { const x = new THREE.Mesh(undefined, m); x.castShadow = s; o.add(x); this.set[k] = x; };
    add('robe', lamplit(wool(0.5, { side: THREE.DoubleSide }), move)); add('skin', lamplit(new THREE.MeshStandardMaterial({ roughness: 0.6 }))); add('eyes', new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 0.12 })); add('scarf', lamplit(wool(1.6)));
    add('hair', lamplit(wool(1.2, { roughness: 0.6, side: THREE.DoubleSide }))); add('mouth', lamplit(new THREE.MeshStandardMaterial({ roughness: 0.7 })), false); add('trim', lamplit(new THREE.MeshStandardMaterial({ color: 0xb98a3e, roughness: 0.5, metalness: 0.35 }), move)); add('legs', lamplit(wool(0.5, { vertexColors: true }), step));
    this.vol = new THREE.Group(); const cv = new THREE.Mesh(g.cover, M.loose2), pg = new THREE.Mesh(g.pages, M.paper); this.vol.add(cv, pg); this.vol.position.set(0, 1.06, -0.37); this.vol.rotation.x = 0.65; this.vol.visible = false; o.add(this.vol);
    this.ring = new THREE.Mesh(g.ring, new THREE.MeshBasicMaterial({ color: 0xffb75a, transparent: true, opacity: 0, depthWrite: false })); this.ring.position.y = 0.035; o.add(this.ring);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.5, 0.1, length(v)) * 0.6); }' })); sh.position.y = 0.032; o.add(sh); this.sh = sh; this.low = this.toLow = 0;
    this.label = tag(); o.add(this.label.s); this.scene = scene; scene.add(o); this.paint(); this.seat = this.chairs?.[d.seat] || null; this.wear(d.look, n);
  }
  // put something else on
  wear(look, seed) {
    const l = (this.look = fit(look, seed)), m = (k) => this.set[k].material.color, dye = (c, k, w, b) => m(k).set(c).lerp(new THREE.Color(0x4a3f38), w).multiplyScalar(b); this.geo = tailor(l); this.tall = [1.045, 0.985, 1][l[AT.body]]; this.hat = l[AT.hat] === 3 ? 0.17 : 0;
    dye(shade('colour', l), 'robe', 0.2, 0.8); dye(shade('legs', l), 'legs', 0.1, 0.9); dye(l[AT.scarf] ? shade('scarf', l) : shade('colour', l), 'scarf', 0.05, 0.75); m('skin').set(shade('skin', l)); m('mouth').set(shade('skin', l)).multiply(new THREE.Color(l[AT.body] === 1 ? 0xb0524c : 0x7a4238)); m('hair').set(shade('tint', l)).multiplyScalar(0.85);
    this.sit(this.chairs?.indexOf(this.seat) ?? -1);
  }

  paint() {
    const { c, t } = this.label, g = c.getContext('2d'); g.clearRect(0, 0, 768, 320); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 8;
    g.font = '46px "IM Fell English", Georgia, serif'; g.fillStyle = '#f3dfb4'; g.fillText(this.name, 384, 290, 660);
    if (this.quiet || this.mic) { const x = 384 - Math.min(660, g.measureText(this.name).width) / 2 - 30; g.save(); g.translate(x, 288); g.strokeStyle = g.fillStyle = this.quiet ? '#b98a7a' : '#ffc46a'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.roundRect(-6, -17, 12, 22, 6); g.fill(); g.beginPath(); g.arc(0, -2, 11, 0.1, 3.04); g.moveTo(0, 9); g.lineTo(0, 16); if (this.quiet) { g.moveTo(-13, -16); g.lineTo(13, 14); } g.stroke(); g.restore(); }
    if (this.book) { g.font = 'italic 32px "IM Fell English", Georgia, serif'; g.fillStyle = '#cbb285'; g.fillText('reading ' + this.book, 384, 244, 740); }
    if (this.words) { g.font = '36px "IM Fell English", Georgia, serif'; const lines = [''], bottom = this.book ? 214 : 250; for (const w of this.words.split(' ')) { if (g.measureText(lines.at(-1) + w).width > 640) { if (lines.length > 3) { lines[3] += '…'; break; } lines.push(''); } lines[lines.length - 1] += w + ' '; } const h = lines.length * 40 + 24, W = Math.max(...lines.map((l) => g.measureText(l).width)) + 48; g.shadowBlur = 0; g.fillStyle = 'rgba(236,214,166,.95)'; g.beginPath(); g.roundRect(384 - W / 2, bottom - h, W, h, 16); g.fill(); g.fillStyle = '#23150a'; lines.forEach((l, i) => g.fillText(l.trim(), 384, bottom - h + 32 + i * 40, 690)); }
    t.needsUpdate = true;
  }
  say(w) { this.words = w; this.paint(); clearTimeout(this.hush); this.hush = setTimeout(() => { this.words = ''; this.paint(); }, 3500 + w.length * 60); }
  sit(n) {
    this.seat = this.chairs?.[n] || null; const on = !!this.seat;
    for (const [k, m] of Object.entries(this.set)) { const g = this.geo[k]; m.scale.y = 1; m.visible = !!g; if (!g) continue; m.geometry = (on && g.sat) || g.up; m.position.y = on && !g.sat ? -DOWN : 0; } this.o.scale.setScalar(on ? 1 : this.tall);
    this.vol.position.set(0, on ? 1.09 - DOWN : 1.06, on ? -0.4 : -0.37); this.label.s.position.y = (on ? 1.9 - DOWN : 1.9) + this.hat;
  }
  tick(dt, eye) {
    if (this.seat) { this.to.set(this.seat.x + Math.sin(this.seat.yaw) * 0.03, 0, this.seat.z + Math.cos(this.seat.yaw) * 0.03); this.toYaw = this.seat.yaw; this.walk = 0; }
    const k = 1 - Math.exp(-dt * 10), was = this.at.clone(); if (this.at.distanceTo(this.to) > 6) this.at.copy(this.to); else this.at.lerp(this.to, k);
    let d = this.toYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k; const v = Math.hypot(this.at.x - was.x, this.at.z - was.z) / Math.max(dt, 0.001); this.pace = (this.pace || 0) + (Math.min(1, v / 2.6) - (this.pace || 0)) * Math.min(1, dt * 8); this.walk += dt * Math.min(v, 5) * 3.1; this.sway.value = this.walk; this.stride.value = this.pace;
    this.low += (this.toLow - this.low) * Math.min(1, dt * 9); if (!this.seat) { const l = this.low * 0.22; for (const [n, m] of Object.entries(this.set)) { if (n === 'robe' || n === 'trim' || n === 'legs') m.scale.y = 1 - l; else m.position.y = -l * 1.42; } this.vol.position.y = 1.06 - l * 1.1; this.label.s.position.y = 1.9 + this.hat - l * 1.42; }
    { const lift = Person.floor ? Math.max(0, this.at.y - Person.floor(this.at.x, this.at.z, this.at.y)) : 0; this.sh.position.y = 0.032 - lift; this.ring.position.y = 0.035 - lift; }
    this.o.position.copy(this.at); this.o.position.y += Math.abs(Math.sin(this.walk)) * 0.035 * this.pace; this.o.rotation.set(-0.05 * this.pace, this.yaw, Math.sin(this.walk) * 0.025 * this.pace, 'YXZ'); this.vol.visible = !!this.book;
    this.ring.material.opacity += (Math.min(0.9, this.loud * 14) - this.ring.material.opacity) * 0.25; this.ring.scale.setScalar(1 + Math.min(0.5, this.loud * 3)); this.label.s.visible = this.at.distanceTo(eye) < 18;
  }
  gone() { clearTimeout(this.hush); this.scene.remove(this.o); this.label.t.dispose(); this.label.s.material.dispose(); for (const m of Object.values(this.set)) m.material.dispose(); }
}
