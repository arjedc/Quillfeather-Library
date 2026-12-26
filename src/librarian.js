// Orlin Quillfeather, who has always worked here
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lamplit, time } from './surfaces.js';
import { shapes, weave, plain, tag } from './people.js';
import { rng } from './layout.js';

export const NAME = 'Orlin Quillfeather';
const v3 = (p) => new THREE.Vector3(...p), merge = (l) => mergeGeometries(l.map(plain));

// midnight cloth sewn with gilt stars, moons and small comets
function starcloth() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), r = rng(31); g.fillStyle = '#18204a'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '8,10,30' : '50,60,120'},.12)`; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 4, 10 + r() * 50); }
  g.fillStyle = '#d3a850'; g.strokeStyle = '#d3a850'; g.lineWidth = 3; g.lineCap = 'round';
  const star = (x, y, R, n, k = 0.4) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI, q = i % 2 ? R * k : R; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.closePath(); g.fill(); };
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const x = (i + 0.5 + (j % 2 ? 0.25 : -0.25)) * 170 + (r() - 0.5) * 40, y = (j + 0.5) * 170 + (r() - 0.5) * 40, k = (i * 5 + j * 3) % 7;
    if (k === 0) { g.beginPath(); g.arc(x, y, 34, 0.7, 5.2); g.arc(x + 14, y - 5, 27, 4.9, 0.95, true); g.fill(); } else if (k === 3) { star(x, y, 20, 5); for (const o of [-7, 0, 7]) { g.beginPath(); g.moveTo(x + 16, y - 14 + o); g.lineTo(x + 58, y - 40 + o * 1.6); g.stroke(); } } else star(x, y, 13 + r() * 22, k % 2 ? 5 : 8, k % 2 ? 0.42 : 0.3);
  }
  for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(r() * 1024, r() * 1024, 2 + r() * 2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// a lock of hair, thick in the middle, combed into strands
function lock(pts, R, { flat = 1, ridges = 7, seg = 26, k = 28 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(v3)), P = [], U = [], I = [], side = new THREE.Vector3(), out = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= seg; i++) { const t = i / seg, m = c.getPoint(t), d = c.getTangent(t), r = R(t); side.crossVectors(d, Math.abs(d.x) > 0.8 ? new THREE.Vector3(0, 1, 0) : Z).normalize(); if (side.lengthSq() < 0.1) side.copy(X); out.crossVectors(side, d).normalize();
    for (let j = 0; j <= k; j++) { const a = (j / k) * 6.28319, f = 1 + 0.09 * Math.sin(a * ridges + t * 9) + 0.04 * Math.sin(a * ridges * 2.3 - t * 14); const v = m.clone().addScaledVector(side, Math.cos(a) * r * f).addScaledVector(out, Math.sin(a) * r * flat * f); P.push(v.x, v.y, v.z); U.push(j / k, t); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < k; j++) { const p = i * (k + 1) + j, q = p + k + 1; I.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export class Librarian {
  constructor(scene, M, desk) {
    const { parts: S } = shapes(), std = (o) => lamplit(new THREE.MeshStandardMaterial(o)), at = (this.at = new THREE.Vector3(desk.x, 0, desk.z + 0.62)), o = (this.o = new THREE.Group()); o.position.copy(at); o.rotation.y = Math.PI; o.scale.setScalar(1.14); scene.add(o);
    const stars = starcloth(), robeT = stars.clone(); robeT.repeat.set(2, 1.6); robeT.needsUpdate = true;
    const cloth = std({ map: robeT, roughness: 0.93, side: THREE.DoubleSide, normalMap: weave(), normalScale: new THREE.Vector2(0.5, 0.5) }), velvet = std({ color: 0x3a1526, roughness: 0.98, side: THREE.DoubleSide, normalMap: weave(), normalScale: new THREE.Vector2(0.35, 0.35) });
    const gilt = std({ color: 0xc4933f, roughness: 0.42, metalness: 0.55 }), silver = std({ color: 0xc9c6c0, roughness: 0.62, side: THREE.DoubleSide }), skin = std({ color: 0xc08a62, roughness: 0.62 }), black = new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: 0.1 });
    const pivot = (p) => { const g = new THREE.Group(); g.position.y = 1.46; p.add(g); return g; }, put = (to, g, m, s = true) => { const x = new THREE.Mesh(g, m); if (to !== o) x.position.y = -1.46; x.castShadow = s; x.receiveShadow = true; to.add(x); return x; };
    const lathe = (p, n = 64) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), n);

    // robe, sleeves, a velvet mantle with a gilt edge, and hands
    put(o, merge([S.robe, S.sleeve(1), S.sleeve(-1)]), cloth); put(o, merge([S.hand(1), S.hand(-1)]), skin);
    const fold = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + Math.sin(a * 13) * 0.035 * Math.min(1, Math.max(0, (1.42 - y) / 0.2)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.82); } g.computeVertexNormals(); return g; };
    put(o, fold(lathe([[0.337, 1.175], [0.35, 1.17], [0.352, 1.185], [0.338, 1.24], [0.297, 1.325], [0.22, 1.405], [0.13, 1.455], [0.1, 1.475], [0.108, 1.53], [0.118, 1.535]], 96)), velvet);
    // the belt stays under the cloth where the sleeves hang over it
    const belt = S.rope(0.207, 1.0, 0.0125); { const p = belt.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = z < 0.08 && Math.abs(x) > 0.085 ? 0.8 : 1; p.setXYZ(i, x * k, p.getY(i), z * k); } }
    put(o, merge([S.hem, belt, fold(new THREE.TorusGeometry(0.349, 0.009, 8, 96).rotateX(Math.PI / 2).translate(0, 1.176, 0)), S.blob(0.026, 0.062, 1.44, -0.128, 1, 1, 0.5), S.blob(0.026, -0.062, 1.44, -0.128, 1, 1, 0.5)]), gilt);

    // the head turns; the beard follows half as far
    const H = (this.head = pivot(o)), B = (this.beard = pivot(o));
    put(H, merge([S.head, new THREE.SphereGeometry(0.023, 14, 10).scale(0.8, 1.2, 1.25).rotateX(-0.25).translate(0, 1.588, -0.15), S.ear(1), S.ear(-1), new THREE.CylinderGeometry(0.06, 0.07, 0.14, 16).translate(0, 1.46, 0)]), skin);
    this.eyes = put(H, merge([S.eye(1), S.eye(-1)]), black, false);
    const fall = (() => { const g = new THREE.CylinderGeometry(0.128, 0.165, 0.5, 84, 18, true, -2.12, 4.24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), y = p.getY(i), k = 1 + 0.045 * Math.sin(a * 21 + y * 9) + 0.03 * Math.sin(a * 6 + 1) * (0.25 - y), low = Math.max(0, -y / 0.25) ** 3; p.setXYZ(i, p.getX(i) * k, y + low * 0.075 * Math.abs(Math.sin(a * 5.5 + 0.6 * Math.sin(a * 3))), p.getZ(i) * k + low * 0.02); } g.computeVertexNormals(); return g.translate(0, 1.455, 0.012); })();
    const tash = (s) => lock([[s * 0.003, 1.566, -0.158], [s * 0.036, 1.563, -0.178], [s * 0.074, 1.532, -0.19], [s * 0.106, 1.478, -0.196], [s * 0.128, 1.452, -0.19], [s * 0.139, 1.468, -0.184]], (t) => 0.003 + 0.019 * Math.sin(Math.min(1, t * 1.25 + 0.12) * 2.75), { flat: 0.8, ridges: 5, seg: 20, k: 16 });
    const brow = (s) => lock([[s * 0.02, 1.659, -0.143], [s * 0.05, 1.671, -0.138], [s * 0.086, 1.652, -0.121], [s * 0.103, 1.63, -0.112]], (t) => 0.002 + 0.0095 * Math.sin((0.15 + t * 0.85) * 3.1), { ridges: 4, seg: 12, k: 12 });
    put(H, merge([fall, tash(1), tash(-1), brow(1), brow(-1)]), silver);
    const cheek = (s) => lock([[s * 0.118, 1.665, -0.03], [s * 0.121, 1.6, -0.06], [s * 0.104, 1.53, -0.115], [s * 0.078, 1.44, -0.18], [s * 0.05, 1.34, -0.245]], (t) => 0.012 + 0.03 * Math.sin((0.08 + t * 0.9) * 3.1), { flat: 0.75, ridges: 6, seg: 24, k: 22 });
    put(B, merge([cheek(1), cheek(-1), lock([[0, 1.565, -0.085], [0, 1.5, -0.142], [0, 1.4, -0.21], [0.004, 1.29, -0.282], [0, 1.19, -0.308], [0.006, 1.115, -0.3], [0.004, 1.07, -0.292]], (t) => (t < 0.4 ? 0.1 + 0.022 * Math.sin(t * 5) : 0.12 * (1 - ((t - 0.4) / 0.6) ** 1.35) + 0.006), { flat: 0.42, ridges: 11, seg: 44, k: 64 })]), silver);
    put(B, new THREE.TorusGeometry(0.049, 0.0075, 10, 36).scale(1, 0.54, 1).rotateX(Math.PI / 2).translate(0.005, 1.122, -0.301), gilt);

    // half-moon spectacles, low on the nose
    const wire = []; for (const s of [-1, 1]) { wire.push(new THREE.TorusGeometry(0.031, 0.0028, 7, 26, Math.PI).rotateZ(Math.PI).translate(s * 0.047, 1.614, -0.157), new THREE.CylinderGeometry(0.0026, 0.0026, 0.062, 7).rotateZ(Math.PI / 2).translate(s * 0.047, 1.614, -0.157), new THREE.CylinderGeometry(0.0022, 0.0022, 0.155, 6).rotateX(Math.PI / 2).rotateY(s * 0.28).translate(s * 0.1, 1.614, -0.083)); }
    wire.push(new THREE.TorusGeometry(0.0165, 0.0026, 6, 14, Math.PI).translate(0, 1.608, -0.159)); put(H, merge(wire), gilt, false);
    put(H, merge([-1, 1].map((s) => new THREE.CircleGeometry(0.03, 22, Math.PI, Math.PI).rotateY(Math.PI).translate(s * 0.047, 1.614, -0.158))), new THREE.MeshStandardMaterial({ color: 0xdfeaff, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }), false);

    // the hat: a wavy brim, and a crown that gave up standing straight some time ago
    const hat = lathe([[0.128, 0.0], [0.19, -0.004], [0.252, 0.004], [0.257, 0.01], [0.252, 0.017], [0.19, 0.013], [0.137, 0.022], [0.128, 0.07], [0.112, 0.15], [0.094, 0.23], [0.073, 0.32], [0.05, 0.41], [0.028, 0.49], [0.01, 0.545], [0, 0.55]], 60), bend = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), t = Math.max(0, y - 0.03) / 0.52; const wv = r > 0.15 ? (r - 0.15) * (0.28 * Math.sin(a * 2 + 0.6) + 0.12 * Math.sin(a * 3)) : 0, cr = t > 0 ? 1 + 0.055 * Math.sin(t * 24 + a) * Math.sin(Math.min(1, t * 1.3) * Math.PI) : 1; p.setXYZ(i, x * cr + 0.12 * t ** 2.4, y * (1 - 0.13 * t * t) + wv, z * cr + 0.1 * t ** 2); } g.computeVertexNormals(); return g.rotateX(-0.07).translate(0, 1.692, 0.004); };
    const hatT = stars.clone(); hatT.repeat.set(1.5, 0.9); hatT.needsUpdate = true; put(H, bend(hat), std({ map: hatT, roughness: 0.93, side: THREE.DoubleSide, normalMap: weave(), normalScale: new THREE.Vector2(0.5, 0.5) }));
    put(H, bend(lathe([[0.137, 0.024], [0.143, 0.027], [0.139, 0.062], [0.13, 0.064]], 48)), velvet); put(H, merge([bend(new THREE.TorusGeometry(0.253, 0.0052, 7, 80).rotateX(Math.PI / 2).translate(0, 0.0105, 0)), bend(new THREE.TorusGeometry(0.021, 0.0048, 7, 24).translate(0.0, 0.044, -0.146))]), gilt);

    // a small light he keeps for company
    const orb = (this.orb = new THREE.Group()); orb.position.set(0, 1.2, -0.44); o.add(orb); const glow = document.createElement('canvas'); glow.width = glow.height = 64; { const g = glow.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,240,205,.9)'); q.addColorStop(0.3, 'rgba(255,200,120,.28)'); q.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
    orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.5) }))); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); halo.scale.setScalar(0.24); orb.add(halo); const pl = new THREE.PointLight(0xffc98a, 0.2, 2.6, 1.8); orb.add(pl);

    this.label = tag(); this.label.s.position.y = 2.24; o.add(this.label.s); this.say(''); this.yaw = this.pitch = 0; this.blink = 2; this.tris = 0; o.traverse((x) => { if (x.isMesh) this.tris += (x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count) / 3; });
  }
  say(sub) {
    const { c, t } = this.label, g = c.getContext('2d'); g.clearRect(0, 0, 768, 320); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 8; g.font = '44px "IM Fell English", Georgia, serif'; g.fillStyle = '#f0c674'; g.fillText(NAME, 384, 290); g.font = 'italic 32px "IM Fell English", Georgia, serif'; g.fillStyle = '#cbb285'; g.fillText(sub || 'Librarian', 384, 246, 740); t.needsUpdate = true;
  }
  tick(dt, eye, people) {
    // he looks at whoever's closest, as far as an old neck allows
    const T = time.value; let best = 11, who = null; for (const p of [eye, ...people]) { const d = Math.hypot(p.x - this.at.x, p.z - this.at.z); if (d < best) { best = d; who = p; } }
    let y = Math.sin(T * 0.23) * 0.22, x = -0.16 + Math.sin(T * 0.4) * 0.03; if (who && who.z > this.at.z - 0.5) { y = Math.max(-0.62, Math.min(0.62, Math.atan2(who.x - this.at.x, who.z - this.at.z))); x = Math.max(-0.2, Math.min(0.16, Math.atan2((who === eye ? who.y : who.y + 1.6) - 1.85, best))); }
    const k = 1 - Math.exp(-dt * 2.6); this.yaw += (y - this.yaw) * k; this.pitch += (x - this.pitch) * k; this.head.rotation.set(this.pitch, this.yaw, Math.sin(T * 0.6) * 0.012, 'YXZ'); this.beard.rotation.set(Math.max(0, this.pitch) * 0.3 + Math.sin(T * 1.25) * 0.006, this.yaw * 0.42, 0, 'YXZ');
    const b = Math.sin(T * 1.25); this.o.scale.set(1.14 * (1 + b * 0.004), 1.14 * (1 + b * 0.003), 1.14 * (1 + b * 0.007)); this.blink -= dt; if (this.blink < -0.12) this.blink = 2 + Math.random() * 4; this.eyes.scale.y = this.blink < 0 ? 0.1 : 1; this.eyes.position.y = this.blink < 0 ? -1.46 + 1.622 * 0.9 : -1.46;
    this.orb.position.set(0.2 + Math.sin(T * 0.7) * 0.04, 1.2 + Math.sin(T * 1.1) * 0.025, -0.56 + Math.cos(T * 0.7) * 0.025); this.label.s.visible = best < 16;
  }
}
