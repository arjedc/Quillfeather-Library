// the building. Everything's made of the pieces the real thing would be, then welded together per material and stretch
// of hall so it draws in a few dozen calls
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAY, BAYS, END, APSE, WALL, EDGE, FLOOR2, FACES, ALCOVES, RESTRICTED, rng } from './layout.js';
import { surfaces, glass, lamplit, time, small } from './surfaces.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SPRING = 11.4, TOP = 18.6;
export const STAIR = { z0: APSE + 1.5, z1: END - 0.3, x0: 7.6, x1: 10.4 };
// pointed arch: height above the springing at u (-1..1)
const R = 1.32;
const arch = (u) => Math.sqrt(Math.max(0, R * R - (Math.abs(u) + R - 1) ** 2)) / Math.sqrt(R * R - (R - 1) ** 2);

// a box with its edges taken off: 24 corners, 44 triangles, and the light still rolls round it
function eased(w, h, d, r) {
  const P = [], N = [], I = [], H = [w / 2, h / 2, d / 2], id = (a, s) => (a * 2 + (s[a] > 0 ? 1 : 0)) * 4 + (s[(a + 1) % 3] > 0 ? 1 : 0) + (s[(a + 2) % 3] > 0 ? 2 : 0);
  for (let a = 0; a < 3; a++) for (const sa of [-1, 1]) for (const q of [-1, 1]) for (const p of [-1, 1]) { const v = [0, 0, 0], n = [0, 0, 0]; v[a] = sa * H[a]; v[(a + 1) % 3] = p * (H[(a + 1) % 3] - r); v[(a + 2) % 3] = q * (H[(a + 2) % 3] - r); n[a] = sa; P.push(...v); N.push(...n); }
  const at = (i) => new THREE.Vector3().fromArray(P, i * 3), tri = (a, b, c) => { const A = at(a), n = at(b).sub(A).cross(at(c).sub(A)); if (n.dot(A.add(at(b)).add(at(c))) < 0) I.push(a, c, b); else I.push(a, b, c); }, quad = (a, b, c, e) => { tri(a, b, c); tri(b, e, c); };
  for (let k = 0; k < 24; k += 4) quad(k, k + 1, k + 2, k + 3);
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const sb of [-1, 1]) for (const sc of [-1, 1]) { const s = (x) => { const v = [0, 0, 0]; v[a] = x; v[b] = sb; v[c] = sc; return v; }; quad(id(b, s(-1)), id(b, s(1)), id(c, s(-1)), id(c, s(1))); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(48), 2)); g.setIndex(I); return g;
}

export function build(scene) {
  const M = surfaces();
  const walls = []; // [x0, x1, z0, z1, y0, y1]
  const block = (x0, x1, z0, z1, y0 = 0, y1 = 20) => walls.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), y0, y1]);
  const buckets = new Map(), shared = new WeakMap(); // corners used by several triangles are only stored once
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();

  function add(mat, geo, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    if (!shared.has(geo)) { const c = geo.clone(); c.clearGroups(); for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k); shared.set(geo, mergeVertices(c, 1e-4)); }
    const g = shared.get(geo).clone();
    g.applyMatrix4(m4.compose(V(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), V(s, s, s)));
    g.computeBoundingBox();
    // tiny ornaments go in piles of their own, put away when they're too far off to make out
    const z3 = g.boundingBox.getSize(V(0, 0, 0)), fine = Math.max(z3.x, z3.y, z3.z) < 0.22 && !['amber', 'cold', 'wax'].includes(mat);
    const key = mat + (fine ? '|fine|' : '|big|') + Math.floor(-(g.boundingBox.min.z + g.boundingBox.max.z) / 2 / 16);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(g);
  }
  // stretch the picture by real size, along the longest side so the grain runs the right way
  function grain(g, scale = 1, along) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    g.computeBoundingBox();
    const s = g.boundingBox.getSize(V(0, 0, 0)).toArray();
    const L = along ?? s.indexOf(Math.max(...s)), off = (s[0] * 7.3 + s[1] * 3.1 + s[2] * 5.7) % 1;
    for (let i = 0; i < p.count; i++) {
      const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], c = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = a.indexOf(Math.max(...a));
      let [u, v] = [0, 1, 2].filter((j) => j !== k);
      if (v === L) [u, v] = [v, u];
      uv.setXY(i, c[u] * scale + off, c[v] * scale + off * 3);
    }
    return g;
  }
  const made = new Map();
  function box(w, h, d, r = 0.012, scale = 1) {
    const k = [w, h, d, r, scale].join();
    if (!made.has(k)) made.set(k, grain(small && Math.min(w, h, d) < 0.2 ? new THREE.BoxGeometry(w, h, d) : eased(w, h, d, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), scale));
    return made.get(k);
  }
  const turned = (pts, seg = 16, scale = 1) => {
    if (small && seg > 8) seg = Math.max(7, Math.round(seg * 0.6));
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
    const uv = g.attributes.uv, c = pts.reduce((a, p) => Math.max(a, p[0]), 0) * 6.28, h = Math.abs(pts[pts.length - 1][1] - pts[0][1]);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(c * scale)), uv.getY(i) * h * scale);
    return g;
  };
  const cut = (shape, depth, bevel = 0.02, scale = 0.5, curve = 10) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: curve });
    g.translate(0, 0, -depth / 2 + bevel);
    return grain(g, scale);
  };
  const tube = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad);
  const ring = (x, y, r, n = 48) => new THREE.Path().setFromPoints(Array.from({ length: n }, (_, i) => new THREE.Vector2(x + Math.cos((i / n) * 6.28319) * r, y + Math.sin((i / n) * 6.28319) * r)));
  // walk round a pointed opening, bottom left to bottom right
  const lancet = (path, w, y0, y1, rise, n = 12) => {
    path.moveTo(-w / 2, y0);
    path.lineTo(-w / 2, y1);
    for (let i = 1; i <= n * 2; i++) { const u = -1 + i / n; path.lineTo((u * w) / 2, y1 + arch(u) * rise); }
    path.lineTo(w / 2, y0);
    path.closePath();
    return path;
  };

  // ---------------------------------------------------------------- floors
  const plane = (mat, w, d, x, y, z, tile, down) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(down ? Math.PI / 2 : -Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile); add(mat, g, x, y, z); };
  for (let z = 0; z > APSE; z -= 15) plane('floor', WALL * 2 + 0.6, 15, 0, 0, z - 7.5, 3.2);
  // the runner has a thickness and a fringe
  const rugL = -END - 6;
  { const g = new THREE.PlaneGeometry(4.4, rugL, 1, 1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * rugL / 8.8); add('rug', g, 0, 0.022, END / 2); }
  for (const s of [-1, 1]) add('rug', box(0.03, 0.022, rugL, 0.01), s * 2.2, 0.011, END / 2);
  for (const z of [-3, END + 3]) for (let i = 0; i < 88; i++) add('paper', new THREE.CylinderGeometry(0.007, 0.004, 0.16, 4), -2.18 + i * 0.05, 0.012, z + (z > -4 ? 0.07 : -0.07), (i % 5) * 0.09 - 0.2, Math.PI / 2);

  // the gallery: boards on beams, open down the middle, joined up across the front
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) add('pale', box(0.6, 0.06, 16, 0.006, 0.8), s * (EDGE + 0.32 + i * 0.615), FLOOR2 - 0.03, -8 - k * 16);
    for (let z = -0.0; z >= END; z -= 2) add('wood', box(5.4, 0.26, 0.17, 0.02), s * 8.8, FLOOR2 - 0.19, z - (z === 0 ? 0.1 : z === END ? -0.1 : 0));
    plane('wood', 5.6, -END, s * 8.8, FLOOR2 - 0.065, END / 2, 2, true);
  }
  for (let i = 0; i < 4; i++) add('pale', box(12, 0.06, 0.47, 0.006, 0.8), 0, FLOOR2 - 0.03, -0.24 - i * 0.48);
  plane('wood', 12, 1.95, 0, FLOOR2 - 0.065, -0.97, 2, true);

  // ---------------------------------------------------------------- piers and the arcade that carries the gallery
  const shaftBase = turned([[0.0, 0], [0.17, 0], [0.17, 0.09], [0.145, 0.12], [0.155, 0.17], [0.125, 0.21], [0.105, 0.26], [0.105, 0.3]], 14);
  const shaftCap = turned([[0.1, 0], [0.125, 0.02], [0.125, 0.06], [0.105, 0.08], [0.115, 0.2], [0.165, 0.32], [0.18, 0.34], [0.18, 0.42], [0, 0.42]], 14);
  const leaf = (() => { const g = new THREE.SphereGeometry(0.05, 7, 5); g.scale(0.8, 1.5, 0.6); return g; })();
  const shaft = (x, y0, y1, z) => {
    add('carved', shaftBase, x, y0, z);
    add('carved', turned([[0.105, 0], [0.1, y1 - y0 - 0.7]], 14), x, y0 + 0.3, z);
    add('carved', shaftCap, x, y1 - 0.42, z);
    if (!small) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add('carved', leaf, x + Math.cos(a) * 0.135, y1 - 0.2, z + Math.sin(a) * 0.135, -a + Math.PI / 2, 0.35); }
  };
  const plinth = turned([[0, 0], [0.44, 0], [0.44, 0.16], [0.4, 0.2], [0.41, 0.26], [0.34, 0.32], [0.34, 0.4]], 8);
  for (const s of [-1, 1]) for (let i = 0; i <= BAYS; i++) {
    const x = s * EDGE, z = -i * BAY + (i === 0 ? -0.32 : i === BAYS ? 0.32 : 0);
    add('stone', plinth, x, 0, z, Math.PI / 8);
    add('stone', turned([[0.27, 0], [0.27, 3.6]], 8), x, 0.38, z, Math.PI / 8);
    for (const [a, b] of [[0.27, 0], [-0.27, 0], [0, 0.27], [0, -0.27]]) shaft(x + a, 0.36, 3.95, z + b);
    add('stone', box(0.86, 0.14, 0.86, 0.04), x, 4.0, z);
    block(x - 0.42, x + 0.42, z - 0.42, z + 0.42, 0, 5);
  }
  {
    const open = BAY - 0.8, s1 = new THREE.Shape();
    s1.moveTo(-BAY / 2, 4.05); s1.lineTo(-open / 2, 4.05);
    for (let i = 1; i < 28; i++) { const u = -1 + i / 14; s1.lineTo((u * open) / 2, 4.05 + arch(u) * 0.78); }
    s1.lineTo(open / 2, 4.05); s1.lineTo(BAY / 2, 4.05); s1.lineTo(BAY / 2, 5.0); s1.lineTo(-BAY / 2, 5.0); s1.closePath();
    // pierced corners
    for (const s of [-1, 1]) for (const [dx, y, r] of [[3.32, 4.72, 0.17], [2.82, 4.83, 0.09]]) { const h = new THREE.Path(); for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.2832, rr = r * (0.72 + 0.28 * Math.abs(Math.cos(a * 2))); h[k ? 'lineTo' : 'moveTo'](s * dx + Math.cos(a) * rr, y + Math.sin(a) * rr); } s1.holes.push(h); }
    const g = cut(s1, 0.3, 0.025, 0.7);
    const mold = Array.from({ length: 29 }, (_, i) => { const u = -1 + i / 14; return V((u * open) / 2, 4.05 + arch(u) * 0.78, 0); });
    const rib = tube(mold, 0.05, 40, 8);
    for (const s of [-1, 1]) for (let i = 0; i < BAYS; i++) {
      const z = -(i + 0.5) * BAY;
      add('wood', g, s * EDGE, 0, z, Math.PI / 2);
      for (const o of [-0.16, 0.16]) add('pale', rib, s * EDGE + o, -0.02, z, Math.PI / 2);
      add('wood', box(0.5, 0.2, BAY, 0.05), s * EDGE, 5.08, z);
      add('pale', box(0.58, 0.05, BAY, 0.02), s * EDGE, 5.0, z);
    }
    const f = new THREE.Shape(); const fo = 11;
    f.moveTo(-6, 4.05); f.lineTo(-fo / 2, 4.05); for (let i = 1; i < 28; i++) { const u = -1 + i / 14; f.lineTo((u * fo) / 2, 4.05 + arch(u) * 0.8); } f.lineTo(fo / 2, 4.05); f.lineTo(6, 4.05); f.lineTo(6, 5.0); f.lineTo(-6, 5.0); f.closePath();
    add('wood', cut(f, 0.3, 0.025, 0.7), 0, 0, -1.9);
    add('wood', box(12, 0.2, 0.5, 0.05), 0, 5.08, -1.9);
  }

  // ---------------------------------------------------------------- balustrades: turned balusters, a rail worn by hands
  const spindle = turned([[0.045, 0], [0.045, 0.06], [0.026, 0.08], [0.03, 0.14], [0.048, 0.26], [0.044, 0.34], [0.022, 0.5], [0.02, 0.62], [0.03, 0.66], [0.02, 0.7], [0.04, 0.74], [0.04, 0.8]], small ? 6 : 9);
  const spindles = [];
  const rail = (x0, z0, x1, z1, y = FLOOR2, y1 = y) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), tilt = -Math.atan2(y1 - y, L), D = Math.hypot(L, y1 - y);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cy = (y + y1) / 2;
    add('wood', box(0.17, 0.08, D, 0.035), cx, cy + 1.03, cz, ry, tilt);
    add('wood', box(0.1, 0.05, D, 0.012), cx, cy + 0.97, cz, ry, tilt);
    add('wood', box(0.15, 0.09, D, 0.02), cx, cy + 0.11, cz, ry, tilt);
    const n = Math.round(L / 0.27);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; spindles.push([x0 + (x1 - x0) * t, y + (y1 - y) * t + 0.15, z0 + (z1 - z0) * t]); }
  };
  const newel = (x, z, y = FLOOR2, lamp) => {
    add('wood', box(0.2, 1.12, 0.2, 0.03), x, y + 0.56, z);
    add('pale', box(0.27, 0.06, 0.27, 0.025), x, y + 1.13, z);
    if (!lamp) { add('pale', turned([[0, 0], [0.05, 0.01], [0.04, 0.05], [0.1, 0.13], [0.1, 0.2], [0.04, 0.29], [0.015, 0.36], [0, 0.37]], 14), x, y + 1.15, z); return; }
    lantern(x, y + 1.16, z);
  };
  const flames = [];
  const lantern = (x, y, z, cold, hang) => {
    if (hang) { for (let i = 0; i < hang / 0.09; i++) add('brass', new THREE.TorusGeometry(0.028, 0.008, 5, 9), x, y + 0.52 + i * 0.083, z, (i % 2) * Math.PI / 2, 0, 0); }
    add('brass', turned([[0, 0], [0.13, 0], [0.13, 0.03], [0.1, 0.05], [0.1, 0.07]], 6), x, y, z);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; add('brass', box(0.014, 0.3, 0.014, 0.004), x + Math.cos(a) * 0.1, y + 0.22, z + Math.sin(a) * 0.1, -a); }
    add('brass', turned([[0.125, 0], [0.125, 0.02], [0.09, 0.07], [0.05, 0.1], [0.045, 0.14], [0.015, 0.17], [0, 0.175]], 6), x, y + 0.36, z);
    add(cold ? 'cold' : 'amber', turned([[0.03, 0], [0.05, 0.02], [0.055, 0.12], [0.03, 0.2], [0, 0.22]], 10), x, y + 0.09, z);
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < BAYS; i++) { const a = -i * BAY - (i === 0 ? 1.9 : 0.12), b = -(i + 1) * BAY + 0.12; rail(s * 6.12, a, s * 6.12, b); }
    for (let i = 1; i <= BAYS; i++) newel(s * 6.12, -i * BAY + (i === BAYS ? 0.12 : 0), FLOOR2, true);
    newel(s * 6.12, -1.92, FLOOR2, true);
    block(s * 5.95, s * 6.3, -1.8, END, FLOOR2 - 0.5, FLOOR2 + 1.5);
    // the far end, either side of the stairs
    rail(s * 6.12, END + 0.12, s * STAIR.x0, END + 0.12);
    newel(s * STAIR.x0, END + 0.12);
    block(s * 6, s * STAIR.x0, END - 0.1, END + 0.3, FLOOR2 - 0.5, FLOOR2 + 1.5);
    block(s * STAIR.x1, s * WALL, END - 0.1, END + 0.3, FLOOR2 - 0.5, FLOOR2 + 1.5);
    rail(s * STAIR.x1, END + 0.12, s * 11.3, END + 0.12); newel(s * STAIR.x1, END + 0.12);
  }
  rail(-6.0, -1.9, 6.0, -1.9);
  block(-6.1, 6.1, -2.05, -1.75, FLOOR2 - 0.5, FLOOR2 + 1.5);

  // ---------------------------------------------------------------- stairs up at the far end
  for (const s of [-1, 1]) {
    const n = 26, rise = FLOOR2 / n, run = (STAIR.z1 - STAIR.z0) / n, w = STAIR.x1 - STAIR.x0, cx = s * 9;
    for (let i = 0; i < n; i++) {
      const y = rise * (i + 1), z = STAIR.z0 + run * (i + 0.5);
      add('pale', box(w, 0.05, run + 0.05, 0.015), cx, y - 0.025, z - 0.02);
      add('wood', box(w - 0.04, rise, 0.03, 0.004), cx, y - rise / 2 - 0.03, z - run / 2 + 0.02);
      add('rug', box(1.5, 0.012, run + 0.02, 0.004, 1.7), cx, y + 0.006, z - 0.02);
    }
    const L = STAIR.z1 - STAIR.z0, tilt = -Math.atan2(FLOOR2, L), D = Math.hypot(L, FLOOR2);
    for (const x of [STAIR.x0, STAIR.x1]) {
      add('wood', box(0.12, 0.5, D, 0.03), s * x, FLOOR2 / 2 - 0.08, (STAIR.z0 + STAIR.z1) / 2, 0, tilt);
      rail(s * x, STAIR.z0 + 0.1, s * x, STAIR.z1 + 0.3, 0.12, FLOOR2 + 0.02);
      newel(s * x, STAIR.z0 - 0.02, 0, x === STAIR.x0);
      block(s * x - 0.12, s * x + 0.12, STAIR.z0 - 0.1, STAIR.z1 + 0.2, 0, 7);
    }
    // panelled in underneath
    const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(L, 0); p.lineTo(L, FLOOR2 - 0.35); p.lineTo(0.3, 0); p.closePath();
    add('wood', cut(p, 0.08, 0.01, 1), s * STAIR.x0, 0, STAIR.z0, -Math.PI / 2);
    for (let i = 2; i < 9; i++) { const h = (i / 9.2) * FLOOR2 - 0.75; if (h > 0.3) { const t = new THREE.Shape(); lancet(t, 0.7, 0, Math.max(0.05, h - 0.5), 0.45); const hole = new THREE.Path(); lancet(hole, 0.54, 0.08, Math.max(0.1, h - 0.5), 0.36); t.holes.push(hole); add('pale', cut(t, 0.05, 0.01, 1), s * (STAIR.x0 - 0.05), 0.2, STAIR.z0 + i * 1.0, -Math.PI / 2); } }
  }

  // ---------------------------------------------------------------- outer walls, windows, vault
  const win = { w: 1.25, y0: 9.35, y1: 13.2, rise: 1.5, off: 1.1 };
  const wall = new THREE.Shape(); wall.moveTo(-BAY / 2, 0); wall.lineTo(BAY / 2, 0); wall.lineTo(BAY / 2, TOP + 0.3); wall.lineTo(-BAY / 2, TOP + 0.3); wall.closePath();
  for (const o of [-win.off, win.off]) { const h = new THREE.Path(); const t = new THREE.Path(); lancet(t, win.w, win.y0, win.y1, win.rise); h.setFromPoints(t.getPoints().map((p) => new THREE.Vector2(p.x + o, p.y))); wall.holes.push(h); }
  wall.holes.push(ring(0, 15.55, 0.62, 28));
  const wallG = cut(wall, 0.7, 0, 0.5, 20);
  const frame = (() => { const t = new THREE.Shape(); lancet(t, win.w + 0.3, win.y0 - 0.15, win.y1, win.rise + 0.18); const h = new THREE.Path(); lancet(h, win.w - 0.04, win.y0 + 0.02, win.y1, win.rise - 0.02); t.holes.push(h); return cut(t, 0.16, 0.035, 0.7); })();
  const pane = (() => { const t = new THREE.Shape(); lancet(t, win.w, win.y0, win.y1, win.rise); const g = new THREE.ShapeGeometry(t); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / win.w + 0.5, (p.getY(i) - win.y0) / (win.y1 + win.rise - win.y0)); return g; })();
  const round = (() => { const g = new THREE.CircleGeometry(0.62, 28); return g; })();
  const paneMat = [0, 1, 2, 3].map((k) => new THREE.MeshBasicMaterial({ map: glass(k), color: new THREE.Color(1.5, 1.65, 2.0), fog: false }));
  const roseMap = glass('rose');
  const panes = [[], [], [], []], mid = [];
  for (const s of [-1, 1]) for (let i = 0; i < BAYS + 1; i++) {
    const last = i === BAYS, z = last ? (END + APSE) / 2 : -(i + 0.5) * BAY, sx = last ? (END - APSE) / BAY : 1, ry = -s * Math.PI / 2;
    const wg = last ? wallG.clone().scale(sx, 1, 1) : wallG;
    add('stone', wg, s * (WALL + 0.35), 0, z, ry);
    for (const o of [-1, 1]) {
      add('carved', last ? frame.clone().scale(sx, 1, 1) : frame, s * WALL, 0, z + o * win.off * sx, ry);
      const g = pane.clone(); if (last) g.scale(sx, 1, 1); g.rotateY(ry); g.translate(s * (WALL + 0.3), 0, z + o * win.off * sx); panes[(i * 2 + (o > 0 ? 1 : 0) + (s > 0 ? 1 : 0)) % 4].push(g);
      for (const yy of [10.4, 11.5, 12.6]) add('iron', box(win.w * sx, 0.025, 0.03, 0.005), s * (WALL + 0.27), yy, z + o * win.off * sx, ry);
    }
    add('carved', new THREE.TorusGeometry(0.66, 0.08, 8, 32), s * WALL, 15.55, z, ry, 0, 0, 1);
    const c = round.clone(); if (last) c.scale(sx, 1, 1); c.rotateY(ry); c.translate(s * (WALL + 0.28), 15.55, z); mid.push(c);
    add('carved', box(BAY * sx, 0.16, 0.24, 0.05), s * (WALL - 0.05), 9.1, z, ry);
    add('stone', box(BAY * sx, 0.4, 0.14, 0.04), s * (WALL - 0.04), 0.2, z, ry);
  }
  const still = (geos, mat) => { const m = new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), mat); scene.add(m); return m; };
  panes.forEach((g, k) => g.length && still(g, paneMat[k]));
  still(mid, new THREE.MeshBasicMaterial({ map: roseMap, color: new THREE.Color(1.5, 1.6, 1.9), fog: false }));
  block(-WALL - 1, -WALL + 0.32, 2, APSE - 1, FLOOR2 - 1, 20); block(WALL - 0.32, WALL + 1, 2, APSE - 1, FLOOR2 - 1, 20);
  block(-WALL - 1, -WALL + 0.1, 2, APSE - 1); block(WALL - 0.1, WALL + 1, 2, APSE - 1);

  // the vault: two pointed barrels crossing in every bay
  const vaultY = (x, t) => SPRING + (TOP - SPRING) * Math.max(arch(x / WALL), arch(t));
  const vault = (z0, len) => {
    const n = small ? 20 : 32, g = new THREE.PlaneGeometry(WALL * 2, len, n, n); g.rotateX(Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, vaultY(p.getX(i), p.getZ(i) / (len / 2)));
    g.computeVertexNormals(); add('sky', g, 0, 0, z0 - len / 2);
    const cz = z0 - len / 2, line = (f, r) => add('carved', tube(Array.from({ length: 25 }, (_, i) => f(-1 + i / 12)), r, small ? 28 : 44, 8));
    line((u) => V(u * WALL, vaultY(u * WALL, u) - 0.06, cz + (u * len) / 2), 0.13);
    line((u) => V(u * WALL, vaultY(u * WALL, u) - 0.06, cz - (u * len) / 2), 0.13);
    line((u) => V(u * WALL, TOP - 0.03, cz), 0.075);
    line((u) => V(0, TOP - 0.03, cz + (u * len) / 2), 0.075);
    const boss = turned([[0, -0.32], [0.1, -0.3], [0.2, -0.2], [0.34, -0.12], [0.36, 0.02], [0.2, 0.1]], 16); add('brass', boss, 0, TOP - 0.05, cz);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; add('brass', leaf, Math.cos(a) * 0.36, TOP - 0.13, cz + Math.sin(a) * 0.36, -a + Math.PI / 2, 1.2, 0, 1.9); }
  };
  const cross = (z, r = 0.2) => { const f = (o, k) => Array.from({ length: 25 }, (_, i) => { const u = -1 + i / 12; return V(u * (WALL - k), SPRING + (TOP - SPRING - k) * arch(u) - 0.02, z + o); }); add('carved', tube(f(0, 0.12), r, small ? 32 : 52, 10)); for (const o of [-0.21, 0.21]) add('carved', tube(f(o, 0.02), 0.09, small ? 32 : 52, 7)); };
  for (let i = 0; i < BAYS; i++) vault(-i * BAY, BAY);
  vault(END, END - APSE);
  for (let i = 0; i <= BAYS; i++) cross(-i * BAY - (i === 0 ? 0.1 : 0)); cross(APSE + 0.1);
  for (const s of [-1, 1]) for (let i = 0; i <= BAYS + 1; i++) {
    const z = i > BAYS ? APSE + 0.2 : -i * BAY - (i === 0 ? 0.2 : 0);
    for (const o of [-0.24, 0, 0.24]) shaft(s * (WALL - (o ? 0.02 : 0.12)), FLOOR2, SPRING, z + o);
    add('stone', box(0.42, 0.16, 0.9, 0.05), s * (WALL - 0.08), SPRING + 0.06, z);
  }

  // ---------------------------------------------------------------- the two end walls
  const gable = (hole) => { const w = new THREE.Shape(); w.moveTo(-WALL - 0.4, 0); w.lineTo(WALL + 0.4, 0); w.lineTo(WALL + 0.4, TOP + 0.3); w.lineTo(-WALL - 0.4, TOP + 0.3); w.closePath(); for (const h of hole) w.holes.push(h); return cut(w, 0.7, 0, 0.5, 40); };
  const roseHole = ring(0, 11.6, 3.7, 72);
  add('stone', gable([roseHole]), 0, 0, APSE - 0.35);
  for (const [r, t] of [[3.78, 0.2], [4.1, 0.09]]) add('carved', new THREE.TorusGeometry(r, t, 10, 64), 0, 11.6, APSE);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; add('carved', leaf, Math.cos(a) * 3.96, 11.6 + Math.sin(a) * 3.96, APSE + 0.12, 0, 0, a - Math.PI / 2, 1.7); }
  { // stone tracery over the glass
    for (const r of [2.92, 1.5]) add('carved', new THREE.TorusGeometry(r, 0.055, 7, 56), 0, 11.6, APSE - 0.12);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832 + 0.2618; add('carved', new THREE.CylinderGeometry(0.05, 0.05, 2.2, 7), Math.cos(a) * 2.6, 11.6 + Math.sin(a) * 2.6, APSE - 0.12, 0, 0, a - Math.PI / 2); }
  }
  const rose = new THREE.Mesh(new THREE.CircleGeometry(3.72, 56), new THREE.MeshBasicMaterial({ map: roseMap, color: new THREE.Color(1.55, 1.65, 1.95), fog: false })); rose.position.set(0, 11.6, APSE - 0.3); scene.add(rose);
  block(-14, 14, APSE - 2, APSE + 0.1);

  add('stone', gable([]), 0, 0, 0.35);
  block(-14, 14, -0.1, 2);
  lantern(0, 3.85, -1.0, false, 0.62);
  { // the door you came in by: planks, straps, studs
    { const b = new THREE.Shape(); lancet(b, 2.95, -0.1, 2.5, 1.33); add('dark', cut(b, 0.02, 0), 0, 0, -0.012); }
    const t = new THREE.Shape(); lancet(t, 3.7, -0.2, 2.5, 1.7); const h = new THREE.Path(); lancet(h, 2.9, -0.1, 2.5, 1.3); t.holes.push(h); add('carved', cut(t, 0.5, 0.07, 0.7), 0, 0, -0.1);
    for (let i = 0; i < 10; i++) { const x = -1.305 + i * 0.29, u = Math.abs(x) + 0.13, top = 2.5 + arch(Math.min(1, u / 1.45)) * 1.3; add('wood', box(0.283, top, 0.12, 0.018), x, top / 2, -0.08); }
    for (const y of [0.55, 1.55, 2.55]) for (const s of [-1, 1]) { add('iron', box(1.25, 0.1, 0.03, 0.01), s * 0.74, y, -0.155); for (let i = 0; i < 6; i++) add('iron', new THREE.SphereGeometry(0.026, 8, 6), s * (0.2 + i * 0.22), y, -0.17); add('iron', new THREE.TorusGeometry(0.09, 0.02, 6, 14, 4.2), s * 0.14, y, -0.16, 0, 0, s > 0 ? 0.6 : 3.6); }
    for (const s of [-1, 1]) add('brass', new THREE.TorusGeometry(0.1, 0.016, 8, 20), s * 0.13, 1.12, -0.2, 0, 0.25);
  }
  // a clock over the bridge, keeping your own time
  const clock = new THREE.Group(); clock.position.set(0, 10.6, -0.12); clock.rotation.y = Math.PI; scene.add(clock);
  {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.translate(512, 512);
    const gr = g.createRadialGradient(0, 0, 60, 0, 0, 512); gr.addColorStop(0, '#f1dcae'); gr.addColorStop(1, '#a97b42'); g.fillStyle = gr; g.fillRect(-512, -512, 1024, 1024);
    g.fillStyle = '#1d120a'; g.strokeStyle = '#1d120a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px "IM Fell English", Georgia, serif';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { g.save(); g.rotate(i / 12 * 6.2832); g.fillText(n, 0, -390); g.restore(); });
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * 6.2832); g.fillRect(-3, -486, i % 5 ? 4 : 10, i % 5 ? 20 : 34); g.restore(); }
    g.lineWidth = 6; for (const r of [320, 460, 496]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    clock.add(new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffb860, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.5 })));
    add('brass', new THREE.TorusGeometry(1.56, 0.12, 10, 56), 0, 10.6, -0.12); add('carved', new THREE.TorusGeometry(1.78, 0.14, 8, 56), 0, 10.6, -0.06);
  }
  const hand = (w, l) => { const s = new THREE.Shape(); s.moveTo(-w, -0.25); s.lineTo(w, -0.25); s.lineTo(w * 0.6, l * 0.62); s.lineTo(w * 1.8, l * 0.7); s.lineTo(0, l); s.lineTo(-w * 1.8, l * 0.7); s.lineTo(-w * 0.6, l * 0.62); s.closePath(); const m = new THREE.Mesh(cut(s, 0.03, 0.006), M.iron); clock.add(m); return m; };
  const hh = hand(0.045, 0.85), mh = hand(0.03, 1.25); hh.position.z = 0.05; mh.position.z = 0.09;

  // ---------------------------------------------------------------- bookcases
  const finial = turned([[0, 0], [0.06, 0], [0.06, 0.03], [0.03, 0.05], [0.065, 0.12], [0.06, 0.17], [0.02, 0.26], [0, 0.3]], 12);
  const caseFor = (f) => {
    const H = f.rows * f.rowH, ry = Math.atan2(f.nx, f.nz), rx = f.nz, rz = -f.nx; // rx, rz: along the shelf
    const at = (u, v, w) => [f.x + rx * u + f.nx * w, f.y + v, f.z + rz * u + f.nz * w];
    const put = (mat, g, u, v, w, tilt = 0) => { const p = at(u, v, w); add(mat, g, p[0], p[1], p[2], ry, 0, tilt); };
    const D = 0.27, W = f.len + 0.02;
    put('dark', box(W, H + 0.1, 0.02, 0.002), 0, H / 2, -D + 0.012);
    for (let r = 0; r <= f.rows; r++) put('wood', box(W, 0.024, D, 0.006), 0, r * f.rowH - 0.012, -D / 2 + 0.012);
    const posts = Math.max(1, Math.round(f.len / 2));
    for (const s of [-1, 1]) {
      put('wood', box(0.09, H + 0.34, D + 0.05, 0.015), s * (W / 2 + 0.045), H / 2 - 0.06, -D / 2 + 0.03);
      put('pale', turned([[0.034, 0], [0.034, 0.12], [0.022, 0.16], [0.022, H - 0.16], [0.034, H - 0.12], [0.034, H]], 10), s * (W / 2 + 0.045), 0, 0.055);
      put('pale', finial, s * (W / 2 + 0.03), H + 0.24, 0);
    }
    put('wood', box(W + 0.2, 0.25, D + 0.06, 0.02), 0, -0.15, -D / 2 + 0.035);
    put('pale', box(W + 0.24, 0.05, D + 0.12, 0.018), 0, -0.012 - 0.02, -D / 2 + 0.045);
    put('wood', box(W + 0.18, 0.13, D + 0.05, 0.02), 0, H + 0.07, -D / 2 + 0.03);
    put('pale', box(W + 0.26, 0.045, D + 0.12, 0.018), 0, H + 0.155, -D / 2 + 0.05);
    put('pale', box(W + 0.34, 0.05, D + 0.18, 0.02), 0, H + 0.2, -D / 2 + 0.06);
    // a carved crest: little pointed arches in a row
    const n = Math.round(W / 0.3);
    for (let i = 0; i < n; i++) put('pale', crest, -W / 2 + (i + 0.5) * (W / n), H + 0.225, 0.0);
    // brass rail for the ladder
    if (!f.upper) { put('brass', new THREE.CylinderGeometry(0.014, 0.014, W, 8), 0, H - 0.05, 0.075, Math.PI / 2); for (let i = 0; i <= posts; i++) put('brass', box(0.03, 0.05, 0.09, 0.006), -W / 2 + (i / posts) * W, H - 0.05, 0.035); }
    const c0 = at(-W / 2 - 0.12, 0, 0.07), c1 = at(W / 2 + 0.12, 0, -D - 0.2);
    block(c0[0], c1[0], c0[2], c1[2], f.y - 0.5, f.y + 3.8);
  };
  const crest = (() => { const t = new THREE.Shape(); lancet(t, 0.26, 0, 0.05, 0.17, 3); const h = new THREE.Path(); lancet(h, 0.13, 0.03, 0.06, 0.08, 2); t.holes.push(h); return cut(t, 0.04, 0, 1, 6); })();
  for (const f of FACES) caseFor(f);
  // the ends of the stacks, facing the nave: panelled, with a pointed arch
  const endPanel = (() => { const t = new THREE.Shape(); lancet(t, 0.62, 0, 2.7, 0.62); const h = new THREE.Path(); lancet(h, 0.46, 0.1, 2.7, 0.48); t.holes.push(h); return cut(t, 0.06, 0.018, 1); })();
  const endInner = (() => { const t = new THREE.Shape(); lancet(t, 0.24, 0, 0.9, 0.24); const h = new THREE.Path(); lancet(h, 0.15, 0.06, 0.9, 0.16); t.holes.push(h); return cut(t, 0.04, 0.01, 1); })();
  for (const s of [-1, 1]) for (let i = 0; i <= BAYS; i++) {
    const z = -i * BAY + (i === 0 ? -0.24 : i === BAYS ? 0.24 : 0), w = i === 0 || i === BAYS ? 0.48 : 0.94, x = s * 6.93;
    add('wood', box(0.07, 4.55, w, 0.015), x, 2.28, z);
    const k = w / 0.94;
    add('pale', k < 1 ? endPanel.clone().scale(0.6, 1, 1) : endPanel, x - s * 0.05, 0.62, z, Math.PI / 2);
    if (k === 1) for (const o of [-0.12, 0.12]) for (const y of [0.8, 2.05]) add('pale', endInner, x - s * 0.045, y, z + o, Math.PI / 2);
    add('pale', box(0.13, 0.3, w + 0.04, 0.03), x - s * 0.02, 0.15, z);
    add('pale', box(0.12, 0.08, w + 0.06, 0.025), x - s * 0.02, 4.55, z);
    block(x - 0.08, x + 0.08, z - w / 2, z + w / 2, 0, 5);
    if (i === 0 || i === BAYS) add('wood', box(4.5, 5, 0.06, 0.01), s * 9.2, 2.4, i === 0 ? -0.1 : END + 0.02);
  }
  block(-WALL, -6.9, END - 0.05, END + 0.4, 0, 5); block(WALL, 6.9, END - 0.05, END + 0.4, 0, 5);

  // ladders
  const ladder = (f, u) => {
    const ry = Math.atan2(f.nx, f.nz), rx = f.nz, rz = -f.nx, lean = 0.2, L = 4.15;
    for (const o of [-0.21, 0.21]) add('pale', box(0.045, L, 0.07, 0.014), f.x + rx * (u + o) + f.nx * 0.5, L / 2 - 0.02, f.z + rz * (u + o) + f.nz * 0.5, ry, -lean);
    for (let i = 0; i < 12; i++) { const h = 0.3 + i * 0.32, w = 0.5 - (h - L / 2) * Math.tan(lean); add('pale', new THREE.CylinderGeometry(0.017, 0.017, 0.42, 8), f.x + rx * u + f.nx * w, h, f.z + rz * u + f.nz * w, ry, 0, Math.PI / 2); }
    for (const o of [-0.21, 0.21]) add('brass', new THREE.TorusGeometry(0.05, 0.018, 7, 16), f.x + rx * (u + o) + f.nx * 0.9, 0.06, f.z + rz * (u + o) + f.nz * 0.9, ry + Math.PI / 2);
    const x = f.x + rx * u + f.nx * 0.55, z = f.z + rz * u + f.nz * 0.55; block(x - 0.35, x + 0.35, z - 0.35, z + 0.35, 0, 4);
  };
  ALCOVES.forEach((a) => { if (!a.upper && (a.bay + (a.side > 0 ? 1 : 0)) % 2 === 0) ladder(FACES[a.faces[1]], a.bay % 4 ? 1.2 : -1.3); });

  // lamps hung in the alcoves, and a name over each
  for (const a of ALCOVES) if (!a.upper) lantern(a.side * 8.7, 3.95, a.z, a.id === RESTRICTED, 0.45);

  // ---------------------------------------------------------------- reading tables, chairs, what people left on them
  const r = rng(99);
  const leg = turned([[0.05, 0], [0.065, 0.03], [0.045, 0.07], [0.04, 0.12], [0.075, 0.24], [0.08, 0.34], [0.045, 0.45], [0.04, 0.5], [0.06, 0.54], [0.06, 0.68]], 14);
  const chairs = [];
  const chair = (() => {
    const parts = { wood: [], rug: [] };
    const put = (m, g, x, y, z, rx = 0) => { g = (g.index ? g.toNonIndexed() : g.clone()); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.rotateX(rx); g.translate(x, y, z); parts[m].push(g); };
    for (const x of [-0.2, 0.2]) { put('wood', box(0.045, 0.44, 0.045, 0.012), x, 0.22, 0.2); put('wood', box(0.045, 1.16, 0.045, 0.012), x, 0.57, -0.23, -0.05); put('wood', finial.clone().scale(0.5, 0.5, 0.5), x, 1.14, -0.26); }
    put('wood', box(0.47, 0.05, 0.47, 0.018), 0, 0.445, 0); put('rug', box(0.4, 0.05, 0.4, 0.024, 2), 0, 0.485, 0);
    for (const y of [0.18]) { put('wood', box(0.36, 0.03, 0.03, 0.01), 0, y, 0.2); put('wood', box(0.03, 0.03, 0.4, 0.01), -0.2, y, 0); put('wood', box(0.03, 0.03, 0.4, 0.01), 0.2, y, 0); }
    const t = new THREE.Shape(); lancet(t, 0.38, 0, 0.34, 0.3); for (const o of [-0.09, 0.09]) { const h = new THREE.Path(), k = new THREE.Path(); lancet(k, 0.12, 0.05, 0.3, 0.13); h.setFromPoints(k.getPoints().map((p) => new THREE.Vector2(p.x + o, p.y))); t.holes.push(h); }
    put('wood', cut(t, 0.03, 0.008, 1), 0, 0.6, -0.25, -0.05);
    return { wood: mergeVertices(mergeGeometries(parts.wood)), rug: mergeVertices(mergeGeometries(parts.rug)) };
  })();
  const openBook = (x, y, z, ry, s = 1) => {
    for (const k of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.17, 0.02, 0.25, 8, 1, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = Math.min(1, Math.max(0, p.getX(i) / 0.17 + 0.5)); p.setY(i, p.getY(i) > 0 ? 0.012 + Math.sin(Math.pow(k > 0 ? u : 1 - u, 0.55) * Math.PI) * 0.026 : 0); }
      g.computeVertexNormals(); const c = Math.cos(ry), n = Math.sin(ry);
      add('paper', g, x + c * k * 0.086 * s, y + 0.012, z - n * k * 0.086 * s, ry, 0, 0, s);
      add('leather', box(0.185, 0.01, 0.27, 0.004), x + c * k * 0.092 * s, y + 0.006, z - n * k * 0.092 * s, ry, 0, 0, s);
    }
  };
  const pile = (x, y, z, n) => { let h = y; for (let i = 0; i < n; i++) { const t = 0.03 + r() * 0.035, w = 0.15 + r() * 0.05, l = 0.21 + r() * 0.06, a = r() * 0.9 - 0.45; add('loose' + (r() * 4 | 0), box(w, t, l, 0.007), x, h + t / 2, z, a); add('paper', box(w - 0.006, t - 0.012, l - 0.01, 0.002), x + 0.006 * Math.cos(a), h + t / 2, z - 0.006 * Math.sin(a), a); h += t; } };
  const quill = (x, y, z) => { add('dark', turned([[0, 0], [0.035, 0], [0.04, 0.02], [0.03, 0.045], [0.016, 0.055], [0.018, 0.065]], 12), x, y, z); const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.035, 0.14, 0.012, 0.27); s.quadraticCurveTo(-0.03, 0.16, 0, 0); const g = new THREE.ShapeGeometry(s, 8); add('paper', g, x, y + 0.03, z, 0.7, 0, -0.5); add('paper', g.clone().rotateY(Math.PI), x, y + 0.03, z, 0.7, 0, -0.5); };
  const tableLamp = (x, y, z) => {
    add('brass', turned([[0, 0], [0.09, 0], [0.09, 0.015], [0.05, 0.03], [0.02, 0.06], [0.03, 0.1], [0.014, 0.14], [0.014, 0.34], [0.03, 0.36], [0, 0.38]], 16), x, y, z);
    add('amber', turned([[0.055, 0.17], [0.13, 0.05], [0.16, 0], [0.155, 0], [0.12, 0.05], [0.05, 0.16]], 20), x, y + 0.3, z);
    add('brass', turned([[0.06, 0], [0.06, 0.012], [0.02, 0.03], [0.012, 0.05], [0, 0.055]], 14), x, y + 0.465, z);
  };
  for (let i = 1; i < BAYS - 1; i++) {
    const z = -(i + 0.5) * BAY, L = 4.6, W = 1.3;
    add('pale', box(W, 0.06, L, 0.022), 0, 0.77, z); add('wood', box(W - 0.16, 0.1, L - 0.2, 0.012), 0, 0.69, z);
    for (const x of [-0.48, 0.48]) for (const o of [-2, 0, 2]) add('wood', leg, x, 0.022, z + o);
    for (const o of [-2, 0, 2]) add('wood', box(0.9, 0.05, 0.06, 0.015), 0, 0.16, z + o); add('wood', box(0.07, 0.05, 4, 0.015), 0, 0.2, z);
    block(-0.68, 0.68, z - L / 2, z + L / 2, 0, 1.4);
    tableLamp(0, 0.8, z);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const cz = z + (k - 1) * 1.45 + (r() - 0.5) * 0.12, out = 1.27 + r() * 0.1, x = s * out;
      chairs.push([x, cz, -s * Math.PI / 2 + (r() - 0.5) * 0.5]); block(x - 0.24, x + 0.24, cz - 0.24, cz + 0.24, 0, 1.2);
      const roll = r();
      if (roll < 0.45) openBook(s * 0.36, 0.8, cz, s * Math.PI / 2 + (r() - 0.5) * 0.4); else if (roll < 0.75) pile(s * 0.38, 0.8, cz + 0.1, 1 + (r() * 5 | 0));
      if (r() < 0.4) quill(s * 0.28, 0.8, cz + 0.32);
    }
  }
  const sit = (g, m, list) => { const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((c, i) => im.setMatrixAt(i, m4.compose(V(c[0], c[3] ?? 0.0, c[1]), q.setFromEuler(e.set(0, c[2] ?? 0, 0)), V(1, 1, 1)))); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  sit(chair.wood, M.wood, chairs); sit(chair.rug, M.rug, chairs);
  sit(spindle, M.pale, spindles.map((p) => [p[0], p[2], 0, p[1]]));

  // ---------------------------------------------------------------- the librarian's desk, and the great orrery over it
  const desk = { x: 0, z: END - 4.6 };
  {
    const arc = (r0, r1, y0, y1, mat) => { const g = new THREE.LatheGeometry([[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]].map((p) => new THREE.Vector2(...p)), 40, -Math.PI / 2 - 0.35, Math.PI + 0.7); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i)); g.computeVertexNormals(); add(mat, g, desk.x, 0, desk.z); };
    arc(1.45, 2.05, 0, 0.12, 'pale'); arc(1.5, 1.98, 0.12, 1.02, 'wood'); arc(1.42, 2.1, 1.02, 1.08, 'pale'); arc(1.44, 2.07, 0.94, 0.98, 'pale');
    for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 - 0.25 + (i / 12) * (Math.PI + 0.5); add('pale', endInner.clone().scale(1.35, 0.66, 1), desk.x + Math.sin(a) * 2.0, 0.17, desk.z + Math.cos(a) * 2.0, a); }
    for (let i = 0; i < 22; i++) { const a = -1.9 + i * 0.181, rr = 1.76; block(Math.sin(a) * rr - 0.3, Math.sin(a) * rr + 0.3, desk.z + Math.cos(a) * rr - 0.3, desk.z + Math.cos(a) * rr + 0.3, 0, 1.6); }
    openBook(0, 1.08, desk.z + 1.76, 0, 1.7); quill(0.55, 1.08, desk.z + 1.6); pile(-0.75, 1.08, desk.z + 1.5, 5); pile(1.35, 1.08, desk.z + 0.9, 7); pile(-1.4, 1.08, desk.z + 0.9, 3);
    tableLamp(1.05, 1.08, desk.z + 1.35); tableLamp(-1.15, 1.08, desk.z + 1.3);
  }
  const orrery = new THREE.Group(); orrery.position.set(0, 5.6, desk.z); scene.add(orrery);
  const rings = [];
  {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), M.amber); orrery.add(sun);
    const ringG = (rad, t) => { const g = new THREE.LatheGeometry([[rad, -t], [rad + 0.05, -t], [rad + 0.05, t], [rad, t], [rad, -t]].map((p) => new THREE.Vector2(...p)), 72); g.computeVertexNormals(); return g; };
    const tint = [0x6f8fb5, 0xb5683c, 0x3f7f76, 0xcaa766, 0x7a6aa8];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), rad = 0.85 + i * 0.36; g.rotation.set(0.25 + i * 0.31, 0, i * 0.5);
      const ring = new THREE.Mesh(ringG(rad, 0.03), M.brass); g.add(ring);
      const marks = new THREE.InstancedMesh(box(0.012, 0.1, 0.03, 0.003), M.brass, 36); for (let k = 0; k < 36; k++) { const a = (k / 36) * 6.283; marks.setMatrixAt(k, m4.compose(V(Math.sin(a) * (rad + 0.03), 0, Math.cos(a) * (rad + 0.03)), q.setFromEuler(e.set(0, a, 0)), V(1, k % 3 ? 0.8 : 1.4, 1))); } g.add(marks);
      const size = [0.08, 0.12, 0.13, 0.22, 0.17][i];
      const pl = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), lamplit(new THREE.MeshStandardMaterial({ color: tint[i], roughness: 0.4, metalness: 0.3, normalMap: M.carved.normalMap }))); pl.position.set(rad + 0.03, 0, 0); g.add(pl);
      if (i === 3) { const h = new THREE.Mesh(new THREE.TorusGeometry(size * 1.65, 0.02, 6, 40), M.brass); h.scale.z = 0.3; h.rotation.x = 1.25; pl.add(h); }
      orrery.add(g); rings.push(g);
    }
    for (let i = 0; i < 118; i++) add('brass', new THREE.TorusGeometry(0.05, 0.013, 5, 10), 0, 6.2 + i * 0.103, desk.z, (i % 2) * Math.PI / 2);
    add('brass', turned([[0, 0], [0.08, 0], [0.12, 0.1], [0.05, 0.2], [0.02, 0.3]], 14), 0, 6.0, desk.z);
    // its glow is worked out in surfaces.js with the other lamps
  }
  // globes either side of the way in
  for (const s of [-1, 1]) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = s > 0 ? '#20304f' : '#8c6a3c'; g.fillRect(0, 0, 512, 256); const rr = rng(s + 5);
    if (s < 0) { g.fillStyle = '#4b3a1e'; for (let i = 0; i < 9; i++) { const x = rr() * 512, y = 50 + rr() * 150; for (let k = 0; k < 26; k++) { g.beginPath(); g.ellipse(x + (rr() - 0.5) * 70, y + (rr() - 0.5) * 46, 6 + rr() * 16, 4 + rr() * 11, rr(), 0, 7); g.fill(); } } }
    else { g.fillStyle = '#e3c983'; const p = []; for (let i = 0; i < 90; i++) { const x = rr() * 512, y = 20 + rr() * 216; p.push([x, y]); g.beginPath(); g.arc(x, y, 0.8 + rr() * 2, 0, 7); g.fill(); } g.strokeStyle = '#a88f55'; for (let i = 0; i < 88; i += 1) if (Math.hypot(p[i][0] - p[i + 1][0], p[i][1] - p[i + 1][1]) < 90) { g.beginPath(); g.moveTo(...p[i]); g.lineTo(...p[i + 1]); g.stroke(); } }
    g.strokeStyle = 'rgba(20,12,6,.45)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 42.7, 0); g.lineTo(i * 42.7, 256); g.stroke(); } for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 42.7); g.lineTo(512, i * 42.7); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.46, 36, 24), lamplit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }))); ball.position.set(s * 4.1, 1.12, -4.4); ball.rotation.z = 0.4; ball.castShadow = true; scene.add(ball); rings.push(Object.assign(ball, { slow: true }));
    add('brass', new THREE.TorusGeometry(0.51, 0.018, 8, 48), s * 4.1, 1.12, -4.4, 0.5); add('wood', new THREE.TorusGeometry(0.55, 0.045, 8, 40), s * 4.1, 1.12, -4.4, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; add('wood', leg.clone().scale(0.9, 1.6, 0.9), s * 4.1 + Math.cos(a) * 0.52, 0, -4.4 + Math.sin(a) * 0.52); } add('wood', box(0.74, 0.04, 0.07, 0.012), s * 4.1, 0.25, -4.4, 0.785); add('wood', box(0.74, 0.04, 0.07, 0.012), s * 4.1, 0.25, -4.4, -0.785);
    block(s * 4.1 - 0.62, s * 4.1 + 0.62, -5, -3.8, 0, 1.8);
  }

  // ---------------------------------------------------------------- the grille
  {
    const x = -6.42, z0 = -7 * BAY - 0.45, z1 = END + 0.45, gap0 = -60.75, gap1 = -59.25;
    const bar = turned([[0.016, 0], [0.016, 3.3], [0.03, 3.33], [0.012, 3.4], [0.034, 3.46], [0, 3.62]], 7);
    const run = (a, b, put) => { const n = Math.round(Math.abs(b - a) / 0.15); for (let i = 0; i <= n; i++) put(bar, a + ((b - a) * i) / n, i); };
    for (const [a, b] of [[z0, gap1], [gap0, z1]]) {
      run(a, b, (g, z) => add('iron', g, x, 0.02, z)); for (const y of [0.18, 1.7, 3.15]) add('iron', box(0.035, 0.05, Math.abs(b - a), 0.01), x, y, (a + b) / 2);
      for (let i = 0; i < 8; i++) { const z = a + (b - a) * (i + 0.5) / 8; add('iron', new THREE.TorusGeometry(0.13, 0.013, 6, 18), x, 1.92, z, Math.PI / 2); add('iron', new THREE.TorusGeometry(0.075, 0.011, 6, 14), x, 2.9, z, Math.PI / 2); }
      block(x - 0.12, x + 0.12, a, b, 0, 4);
    }
    for (const z of [gap0, gap1]) { add('iron', box(0.08, 3.7, 0.08, 0.015), x, 1.85, z); add('iron', new THREE.SphereGeometry(0.07, 12, 9), x, 3.75, z); }
    // the gate, left open just enough
    const ga = 1.15, gw = 1.4, gx = (d) => x - Math.sin(ga) * d, gz = (d) => gap1 - Math.cos(ga) * d;
    for (let i = 0; i <= 9; i++) add('iron', bar.clone().scale(1, 0.94, 1), gx(0.08 + i * gw / 9.4), 0.05, gz(0.08 + i * gw / 9.4)); for (const y of [0.2, 1.7, 3.05]) add('iron', box(0.03, 0.05, gw, 0.01), gx(gw / 2 + 0.04), y, gz(gw / 2 + 0.04), ga);
    add('brass', box(0.05, 0.2, 0.16, 0.02), gx(gw), 1.45, gz(gw), ga);
    for (let k = 0; k < 4; k++) { const a = gx(0.1), b = gz(0.1); block(gx(k * 0.42) - 0.12, gx(k * 0.42) + 0.12, gz(k * 0.42) - 0.12, gz(k * 0.42) + 0.12, 0, 4); }
    // chains hung across the bars
    const chain = (za, ya, zb, yb, sag) => { const n = Math.round(Math.hypot(zb - za, yb - ya) * 1.25 / 0.075); for (let i = 0; i <= n; i++) { const t = i / n, y = ya + (yb - ya) * t - Math.sin(t * Math.PI) * sag, sl = Math.atan2((yb - ya) - Math.cos(t * Math.PI) * Math.PI * sag, zb - za); const g = new THREE.TorusGeometry(0.036, 0.011, 6, 10); g.scale(1.35, 1, 1); if (i % 2) g.rotateX(Math.PI / 2); g.rotateZ(sl); add('iron', g, x + 0.05, y, za + (zb - za) * t, -Math.PI / 2); } };
    chain(-56.7, 2.7, -59.2, 2.3, 0.5); chain(-56.9, 1.3, -59.2, 2.6, 0.35); chain(-60.8, 2.5, -63.3, 2.9, 0.6); chain(-60.8, 1.5, -63.2, 1.9, 0.45);
  }

  // ---------------------------------------------------------------- weld it all together
  const tones = [0x5a1a1c, 0x1f3a34, 0x23304f, 0x4a3018];
  tones.forEach((t, i) => { M['loose' + i] = lamplit(new THREE.MeshStandardMaterial({ map: M.leather.map, normalMap: M.leather.normalMap, roughnessMap: M.leather.roughnessMap, color: new THREE.Color(t).multiplyScalar(1.5) })); });
  let tris = 0; const fines = [];
  for (const [k, list] of buckets) {
    const mat = k.split('|')[0], g = mergeGeometries(list); tris += g.index.count / 3;
    const m = new THREE.Mesh(g, M[mat]); m.castShadow = !['rug', 'dark', 'amber', 'cold'].includes(mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); if (k.includes('|fine|')) { g.computeBoundingBox(); small ? (m.castShadow = false) : 0; fines.push(m); }
    list.forEach((x) => x.dispose());
  }
  // darkness where things stand on the floor
  {
    const W = 512, H = 1536, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), X = (x) => (x / 24 + 0.5) * W, Z = (z) => (z / APSE) * H;
    g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.8)'; for (const [x0, x1, z0, z1, y0] of walls) if (y0 <= 0.1) g.fillRect(X(x0) - 2, Z(z1) - 2, X(x1) - X(x0) + 4, Z(z0) - Z(z1) + 4);
    g.filter = 'blur(22px)'; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, X(-6.2), Z(END)); g.fillRect(X(6.2), 0, W, Z(END));
    const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(24, -APSE), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: 0x000000 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.027, APSE / 2); m.renderOrder = 1; scene.add(m);
  }

  // ---------------------------------------------------------------- candles that hold themselves up
  const cn = small ? 14 : 24, spots = [];
  for (let b = 0; b < BAYS + 1; b++) for (let i = 0; i < cn; i++) { const a = i * 2.4 + b, rad = 0.7 + Math.sqrt((i + 0.5) / cn) * 4.3; spots.push([Math.cos(a) * rad, 6.9 + r() * 2.6 + (b === BAYS ? 2.4 : 0), -(b + 0.5) * BAY + Math.sin(a) * rad * 0.85 - (b === BAYS ? 1 : 0), 0.7 + r() * 0.7]); }
  const drift = `
    float bob(vec3 c) { return sin(uTime * 0.55 + c.x * 2.1 + c.z * 1.3) * 0.13 + sin(uTime * 0.23 + c.z) * 0.08; }`;
  const candle = turned([[0, 0], [0.032, 0], [0.036, 0.02], [0.034, 0.1], [0.037, 0.13], [0.033, 0.2], [0.036, 0.235], [0.029, 0.25], [0.02, 0.243], [0, 0.24]], 8);
  { const p = candle.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.max(0, Math.sin(a * 3 + p.getY(i) * 8)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } candle.computeVertexNormals(); }
  const waxM = M.wax.clone(); lamplit(waxM, (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;' + drift).replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += bob(instanceMatrix[3].xyz) / length(instanceMatrix[1].xyz);'); });
  waxM.emissiveIntensity = 0.7;
  const cm = new THREE.InstancedMesh(candle, waxM, spots.length); spots.forEach((s, i) => cm.setMatrixAt(i, m4.compose(V(s[0], s[1], s[2]), q.identity(), V(1.25, s[3] * 1.4, 1.25)))); cm.frustumCulled = false; scene.add(cm);
  const fire = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vN; ${drift}
      void main() { vec3 c = instanceMatrix[3].xyz; float h = length(instanceMatrix[1].xyz); vUv = uv * 2.0 - 1.0; vN = c.x * 3.0 + c.z; c.y += bob(c) + 0.247 * h + 0.045;
        vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * vec2(0.62); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vN;
      void main() { vec2 p = vUv; float t = uTime * 6.0 + vN * 9.0; float sway = sin(t) * 0.02 + sin(t * 2.3) * 0.012; float y = p.y * 3.6 + 0.35; float x = (p.x - sway * max(0.0, y)) * 3.6;
        float w = 0.2 * smoothstep(-0.12, 0.12, y) * (1.0 - smoothstep(0.1, 0.92 + sin(t * 1.7) * 0.07, y)); float body = smoothstep(w, w * 0.3, abs(x)) * step(0.001, w);
        vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.5), smoothstep(0.75, 0.1, y)) * body * 2.4; float r = length(p); float halo = pow(max(0.0, 1.0 - r), 3.0) * 0.34;
        gl_FragColor = vec4(col + vec3(1.0, 0.5, 0.17) * halo * (0.92 + 0.08 * sin(t)), 1.0); }`,
  }), spots.length);
  spots.forEach((s, i) => fire.setMatrixAt(i, m4.compose(V(s[0], s[1], s[2]), q.identity(), V(1, s[3] * 1.4, 1)))); fire.frustumCulled = false; scene.add(fire);

  // ---------------------------------------------------------------- the moon, and what it does to the dust
  const MOON = V(17, 19, 5.5);
  const moon = new THREE.DirectionalLight(0x9dbdff, 2.6); moon.position.set(MOON.x, MOON.y, MOON.z + APSE / 2); moon.target.position.set(0, 0, APSE / 2); scene.add(moon, moon.target);
  moon.castShadow = true; moon.shadow.mapSize.set(small ? 1024 : 4096, small ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -48, right: 48, top: 25, bottom: -13, near: 1, far: 70 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04; moon.shadow.radius = 3;
  scene.add(new THREE.HemisphereLight(0x6a7fb0, 0x5a3a24, 0.75));
  const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vP;
      float n(vec3 p) { return 0.5 + 0.5 * sin(p.x * 1.7 + sin(p.y * 1.3 + p.z * 0.9) * 1.6) * sin(p.z * 1.9 + sin(p.x * 1.1 - p.y * 1.5) * 1.4); }
      void main() { float side = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x); float along = pow(max(0.0, 1.0 - vUv.y), 1.3) * smoothstep(0.0, 0.05, vUv.y); float d = n(vP * 1.1 + vec3(uTime * 0.06, -uTime * 0.03, 0.0)) * 0.7 + 0.5; float near = smoothstep(0.6, 3.5, distance(cameraPosition, vP));
        gl_FragColor = vec4(vec3(0.42, 0.58, 1.0) * side * along * d * near * 0.031, 1.0); }` });
  {
    const g = [], dir = MOON.clone().normalize().multiplyScalar(-1), len = 21;
    for (let i = 0; i < BAYS + 1; i++) for (const o of [-1, 1]) for (let k = 0; k < (small ? 3 : 4); k++) {
      const z = (i === BAYS ? (END + APSE) / 2 : -(i + 0.5) * BAY) + o * win.off, n = small ? 3 : 4, t = (k + 0.5) / n;
      const top = V(WALL, win.y1 + win.rise, z), bot = V(WALL, win.y0, z), p = new THREE.BufferGeometry(), a = top.clone().lerp(bot, t), b = a.clone().addScaledVector(dir, len), w = win.w * 0.52;
      p.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z - w, a.x, a.y, a.z + w, b.x, b.y, b.z + w, a.x, a.y, a.z - w, b.x, b.y, b.z + w, b.x, b.y, b.z - w], 3)); p.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.push(p);
      if (k < n / 2) { const v = new THREE.BufferGeometry(), zz = z + (t * 2 - 0.5) * w * 1.2, c0 = V(WALL, bot.y, zz), c1 = V(WALL, top.y - 0.3, zz), d0 = c0.clone().addScaledVector(dir, len), d1 = c1.clone().addScaledVector(dir, len); v.setAttribute('position', new THREE.Float32BufferAttribute([...c0, ...c1, ...d1, ...c0, ...d1, ...d0], 3)); v.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.push(v); }
    }
    const m = new THREE.Mesh(mergeGeometries(g), beam); m.renderOrder = 5; m.frustumCulled = false; scene.add(m);
  }
  {
    const n = small ? 500 : 1600, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = r() * 16; p[i * 3 + 1] = r() * 9; p[i * 3 + 2] = r() * 16; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uH: { value: innerHeight } },
      vertexShader: `uniform float uTime, uH; varying float vA; void main() { vec3 q = position; q += vec3(sin(uTime * 0.13 + q.y * 3.0) * 0.5, uTime * -0.035, cos(uTime * 0.11 + q.x * 2.0) * 0.5); vec3 box = vec3(16.0, 9.0, 16.0); vec3 o = cameraPosition - box * 0.5; q = o + mod(q - o, box); vec4 mv = viewMatrix * vec4(q, 1.0); float d = -mv.z; vA = smoothstep(0.5, 1.5, d) * smoothstep(8.0, 3.0, d) * (0.5 + 0.5 * sin(uTime * 0.7 + position.x * 30.0)) * step(0.05, q.y); gl_PointSize = clamp(uH * 0.0042 / d * 1.6, 1.0, 5.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.8, 0.55) * smoothstep(0.5, 0.1, r) * vA * 0.32, 1.0); }' })); m.frustumCulled = false; scene.add(m);
  }

  // where your feet are
  function floorAt(x, z, y) {
    const ax = Math.abs(x);
    if (ax > STAIR.x0 && ax < STAIR.x1 && z < STAIR.z1 + 0.3 && z > STAIR.z0 - 0.2) return Math.min(FLOOR2, Math.max(0, (z - STAIR.z0) / (STAIR.z1 - STAIR.z0)) * FLOOR2);
    return y > 3.6 && z > END - 0.4 && (ax > 5.9 || z > -2.1) ? FLOOR2 : 0;
  }
  function tick(dt, eye) {
    if (eye) for (const m of fines) m.visible = m.geometry.boundingBox.distanceToPoint(eye) < (small ? 9 : 14);
    rings.forEach((g, i) => { if (g.slow) g.rotation.y += dt * 0.05; else { g.rotateY(dt * (0.34 - i * 0.055)); } });
    const d = new Date(), h = (d.getHours() % 12) + d.getMinutes() / 60, mi = d.getMinutes() + d.getSeconds() / 60; hh.rotation.z = -h / 12 * 6.2832; mh.rotation.z = -mi / 60 * 6.2832;
  }
  return { M, walls, floorAt, tick, desk, chairs: chairs.map(([x, z, ry]) => ({ x, z, yaw: ry + Math.PI })), moon, tris, lancet, cut, box, turned };
}
