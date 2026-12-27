// the tailor: bodies, hair, hats and clothes, cut to measure and kept, so two people dressed alike share the same cloth
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shapes, plain, DOWN } from './people.js';
import { AT } from '../lib/look.js';

const kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
const merge = (l) => mergeGeometries(l.map(plain)), each = (g, f) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const p = f(q.getX(i), q.getY(i), q.getZ(i)); q.setXYZ(i, ...p); } g.computeVertexNormals(); return g; };
const run = (T, y) => { if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i], u = (y - a) / (b - a); return p + (q - p) * u * u * (3 - 2 * u); } return T.at(-1)[1]; };
// broad shoulders and a straight waist, or narrow ones and a curve. Everything worn goes through the same change, so it all still fits
const WIDE = [[[0, 1], [0.85, 1], [1.0, 1.05], [1.18, 1.1], [1.36, 1.13], [1.46, 1]], [[0, 1], [0.7, 1], [0.88, 1.03], [1.02, 0.86], [1.16, 0.92], [1.34, 0.91], [1.46, 1]], [[0, 1]]];
const shape = (g, b) => (b === 2 ? g : each(g, (x, y, z) => { const deep = b ? 1 + (run(WIDE[1], y) - 1) * 0.6 : 1 + (run(WIDE[0], y) - 1) * 0.5, chest = b === 1 && z < 0 ? Math.exp(-(((y - 1.235) / 0.06) ** 2)) * Math.exp(-(((Math.abs(x) - 0.075) / 0.06) ** 2)) * 0.03 : 0; return [x * run(WIDE[b], y), y, z * deep - chest]; }));

const TOP = [[0.2, 1.0], [0.215, 1.16], [0.225, 1.28], [0.19, 1.39], [0.1, 1.45], [0.07, 1.48]];
const CUT = [null, { line: [[0.262, 0.5], [0.285, 0.5], [0.282, 0.52], [0.255, 0.7], [0.222, 0.88], ...TOP], fold: 0.35 }, { line: [[0.16, 0.875], [0.2, 0.865], [0.214, 0.885], [0.21, 0.93], ...TOP], fold: 0 }, { line: [[0.35, 0.3], [0.345, 0.315], [0.305, 0.5], [0.245, 0.8], [0.192, 0.98], [0.188, 1.03], [0.206, 1.14], [0.223, 1.27], [0.19, 1.39], [0.1, 1.45], [0.07, 1.48]], fold: 1 }];
const lathe = (l, n = 48) => new THREE.LatheGeometry(l.map((p) => new THREE.Vector2(...p)), n);
const radius = (line, y) => { for (let i = 1; i < line.length; i++) if (y <= line[i][1]) { const [r0, y0] = line[i - 1], [r1, y1] = line[i]; return y1 === y0 ? r1 : r0 + (r1 - r0) * Math.max(0, y - y0) / (y1 - y0); } return 0.07; };
// where the front of a piece of clothing is, x to the side of the middle
const front = (c, x, y) => { const r = radius(c.line, y), f = Math.max(0, 1 - y / 1.1), z = r * (y > 1 ? 0.8 : 0.8 + 0.2 * f); return -z * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * (1 + 0.04 * f * c.fold); };

const cone = () => { const g = lathe([[0.262, 1.683], [0.266, 1.687], [0.262, 1.692], [0.14, 1.704], [0.133, 1.715], [0.112, 1.79], [0.078, 1.88], [0.045, 1.97], [0.016, 2.05], [0.001, 2.06]], 40); return each(g, (x, y, z) => { const t = Math.max(0, (y - 1.82) / 0.24), w = y < 1.705 ? 0.018 * Math.sin(Math.atan2(z, x) * 2 + 0.6) * ((Math.hypot(x, z) - 0.13) / 0.13) : 0; return [x + 0.05 * t * t, y + w - 0.05 * t * t, z + 0.09 * t * t + 0.01]; }); };
function cloth(o, b, hat) {
  const { parts: S } = shapes(), c = CUT[o], line = c ? c.line : S.LINE, over = [...(hat === 1 ? [S.hood.clone()] : []), ...(hat === 3 ? [cone()] : [])], arms = () => [S.sleeve(1, !!c), S.sleeve(-1, !!c)];
  // a collar to stand where the hood would be
  const collar = lathe([[0.09, 1.4], [0.094, 1.47], [0.088, 1.5], [0.098, 1.505], [0.125, 1.462], [0.142, 1.425], [0.13, 1.42]], 40); each(collar, (x, y, z) => [x, y - (z < 0 ? -z * 0.22 : 0), z * 0.95]); if (o !== 3) over.push(collar);
  return { up: merge([shape(S.gown(line, c ? c.fold : 1), b), ...arms().map((g) => shape(g, b)), ...over]), sat: merge([shape(S.bend(S.gown(S.finer(line), c ? c.fold : 1)), 2), ...arms().map((g) => S.lap(shape(g, b))), ...over.map((g) => g.clone().translate(0, -DOWN, 0))]) };
}
function trim(o, b) {
  const { parts: S } = shapes(), c = CUT[o]; if (o === 2) return null; let l;
  if (!o) l = [S.rope(0.207, 1.0, 0.0125), S.hem.clone(), ...S.cord.map((g) => g.clone())];
  else if (o === 1) l = [S.rope(0.209, 1.0, 0.011), ...[1.32, 1.22, 1.12, 0.9, 0.78, 0.66].flatMap((y) => [-0.052, 0.052].map((x) => S.blob(0.0145, x, y, front(c, x, y) - 0.003, 1, 1, 0.5)))];
  else l = [S.rope(0.196, 1.02, 0.01), S.blob(0.02, 0, 1.02, -0.163, 1.3, 1, 0.6)];
  return { up: merge(l.map((g) => shape(g.clone(), b))), sat: merge(l.map((g) => S.bend(g.clone()))) };
}
// a pair of legs, standing and sat down. The shoes are the same stuff, only darker
function legs(o, b) {
  if (!o) return null; const { parts: S } = shapes(), slim = o === 3 ? 0.74 : [1.06, 0.92, 1][b], paint = (g, v) => { g = plain(g); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
  const limb = (p, r) => { const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(c, 24, 1, 14), q = g.attributes.position; for (let i = 0; i <= 24; i++) { const m = c.getPointAt(i / 24), w = run(r, i / 24) * slim; for (let k = 0; k <= 14; k++) { const j = i * 15 + k; q.setXYZ(j, m.x + (q.getX(j) - m.x) * w, m.y + (q.getY(j) - m.y) * w, m.z + (q.getZ(j) - m.z) * w); } } g.computeVertexNormals(); return g; };
  const shoe = (s, y, z) => { const g = new THREE.SphereGeometry(1, 16, 12); each(g, (x, h, d) => [s * 0.098 + x * (0.043 + (d < 0 ? 0.006 : 0)), Math.max(0.004, 0.036 + h * (d < 0 ? 0.034 : 0.05)), z - 0.045 + d * 0.115]); return g.translate(0, y, 0); }, boot = (s, z) => lathe([[0.062, 0.04], [0.07, 0.12], [0.08, 0.27], [0.084, 0.31], [0.07, 0.312]], 18).translate(s * 0.098, 0, z);
  const R = [[0, 0.092], [0.25, 0.086], [0.55, 0.066], [0.8, 0.06], [1, o === 3 ? 0.04 : 0.058]], one = (sit) => merge2([1, -1].flatMap((s) => [paint(sit ? limb([[s * 0.09, 0.64, 0.02], [s * 0.096, 0.625, -0.2], [s * 0.1, 0.585, -0.4], [s * 0.1, 0.42, -0.45], [s * 0.099, 0.06, -0.43]], R) : limb([[s * 0.088, 0.93, 0], [s * 0.094, 0.7, -0.006], [s * 0.097, 0.48, -0.008], [s * 0.098, 0.06, 0.008]], R), 1), paint(shoe(s, 0, sit ? -0.43 : 0), 0.3), ...(o === 1 ? [paint(boot(s, sit ? -0.43 : 0.006), 0.3)] : [])]).concat(paint(S.blob(1, 0, sit ? 0.66 : 0.9, sit ? 0.0 : 0, 0.182, 0.085, 0.14), 1)));
  return { up: one(false), sat: one(true) };
}
const merge2 = (l) => mergeGeometries(l);
function skin(b) {
  const { parts: S } = shapes(), head = each(S.head.clone(), (x, y, z) => { const low = Math.max(0, Math.min(1, (1.585 - y) / 0.11)), k = b === 0 ? 1 + 0.13 * Math.sin(low * 2.4) : b === 1 ? 1 - 0.07 * low : 1; return [x * k, y - (b === 0 ? 0.008 * low : 0), z * (b === 0 && z < 0 ? 1 + 0.05 * low : 1)]; });
  const nose = S.nose.clone(); if (b === 0) nose.translate(0, -1.592, 0.146).scale(1.25, 1.2, 1.25).translate(0, 1.59, -0.147); if (b === 1) nose.translate(0, -1.592, 0.146).scale(0.85, 0.88, 0.9).translate(0, 1.592, -0.145);
  return { up: merge([head, nose, S.ear(1), S.ear(-1), new THREE.CylinderGeometry([0.064, 0.047, 0.055][b], [0.074, 0.056, 0.064][b], 0.14, 18).translate(0, 1.45, 0.004), shape(S.hand(1), b), shape(S.hand(-1), b)]) };
}
// hair and beards are a second skin over the head: it stands off where hair grows and sinks out of sight where it doesn't
const HX = 0.1215, HY = 0.151, HZ = 0.128, CY = 1.6, CZ = -0.015;
const shell = (f) => each(new THREE.SphereGeometry(1, 64, 44), (x, y, z) => { const az = Math.abs(Math.atan2(x, -z)), t = f(az, y, x, z); if (Array.isArray(t)) return t; const k = t > 0 ? 1 : 0.93; return [x * (HX * k + Math.max(0, t)), CY + y * (HY * k + Math.max(0, t)), CZ + z * (HZ * k + Math.max(0, t))]; });
const EDGE = { short: [[0, 0.52], [0.5, 0.5], [0.85, 0.42], [1.05, 0.12], [1.25, -0.12], [1.55, -0.1], [1.85, -0.38], [3.2, -0.66]], tight: [[0, 0.56], [0.6, 0.52], [1.0, 0.3], [1.3, 0.04], [1.6, 0], [1.9, -0.36], [3.2, -0.6]], bob: [[0, 0.4], [0.55, 0.4], [0.8, 0.28], [1.0, -0.5], [1.12, -1.1], [3.2, -1.1]] };
// falls straight from the widest part of the head to y, then tucks under
const drop = (az, h, x, z, t, y) => { const n = Math.hypot(x, z) || 1, fall = Math.min(1, -h / 0.93), r = h < -0.93 ? (1 + h) / 0.07 : 1, w = 1 + 0.05 * Math.sin(az * 17) * fall; return [(x / n) * (HX + t + 0.012 * fall) * w * r, CY - (CY - y) * fall, CZ + 0.008 + (z / n) * (HZ + t + 0.014 * fall) * w * r]; };
function hairs(style, b, beard, hat) {
  const { parts: S } = shapes(), l = [], put = (g) => l.push(g), fat = b === 0 ? 0.0064 : b === 1 ? 0.0036 : 0.0044;
  for (const s of [1, -1]) { put(S.curve(b === 0 ? [[s * 0.022, 1.651, -0.138], [s * 0.048, 1.656, -0.134], [s * 0.073, 1.648, -0.118]] : [[s * 0.026, 1.654, -0.136], [s * 0.047, 1.663, -0.132], [s * 0.068, 1.653, -0.119]], fat)); if (b === 1) put(S.curve([[s * 0.034, 1.637, -0.141], [s * 0.05, 1.643, -0.139], [s * 0.066, 1.639, -0.128], [s * 0.073, 1.645, -0.122]], 0.0026)); }
  if (style !== 7) {
    const grow = (E, f) => shell((az, h, x, z) => { const e = run(EDGE[E], az); return h > e ? f(az, h, x, z, Math.min(1, (h - e) / 0.12)) : 0; });
    if (hat === 1) { put(grow('bob', (az, h, x, z, k) => (h < 0 && az > 1.0 && style > 2 && style < 5 ? drop(az, h, x, z, 0.008, 1.5) : h < -0.2 ? 0 : 0.004 + k * 0.012 + 0.002 * Math.sin(az * 15 + h * 9)))); style = 7; }
    if (style === 0) put(grow('short', (az, h, x, z, k) => 0.004 + k * (0.011 + 0.008 * Math.max(0, h) + 0.002 * Math.sin(az * 23 + h * 17))));
    if (style === 1) put(grow('short', (az, h, x, z, k) => { const top = Math.max(0, h - 0.3) / 0.7; return 0.004 + k * (0.01 + top * (0.024 + 0.026 * Math.max(0, -z)) + 0.0045 * Math.sin(x * 26 + z * 5) * top); }));
    if (style === 2) put(grow('short', (az, h, x, z, k) => 0.006 + k * (0.04 + 0.016 * Math.max(0, h) + 0.017 * Math.sin(x * 13 + 0.6) * Math.sin(h * 13 + 0.9) * Math.sin(z * 13 + 0.4) * 1.5)));
    if (style === 3 || style === 4) put(grow('bob', (az, h, x, z, k) => (h < 0 ? drop(az, h, x, z, 0.024, style === 3 ? 1.475 : 1.44) : 0.005 + Math.max(k, az > 1.05 ? 1 : 0) * (0.019 + 0.002 * Math.sin(az * 15 + h * 9)))));
    if (style === 5 || style === 6) put(grow('tight', (az, h, x, z, k) => 0.004 + k * (0.009 + 0.0018 * Math.sin(az * 26 - h * 8))));
    // down the back, over the collar and the shoulders
    if (style === 4) { const g = new THREE.PlaneGeometry(1, 1, 44, 26); each(g, (u, v) => { u *= 2; v = 0.5 - v; const a = u * (1.85 - 0.75 * v), y = 1.63 - 0.45 * v, back = run([[0, 0.142], [0.3, 0.176], [0.6, 0.212], [1, 0.226]], v), side = run([[0, 0.142], [0.3, 0.182], [0.5, 0.186], [1, 0.178]], v), w = 1 + 0.045 * Math.sin(u * 19) * v + 0.02 * Math.sin(u * 7 + v * 5); return [Math.sin(a) * side * w, y - (v > 0.97 ? 0.02 * Math.abs(Math.sin(u * 9)) : 0), CZ + 0.015 + Math.cos(a) * back * w]; }); put(g); }
    const rope = (p, r) => { const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(c, 26, 1, 18), q = g.attributes.position; for (let i = 0; i <= 26; i++) { const m = c.getPointAt(i / 26); for (let k = 0; k <= 18; k++) { const j = i * 19 + k, w = run(r, i / 26) * (1 + 0.09 * Math.sin(k * 2.1 + i * 0.25)); q.setXYZ(j, m.x + (q.getX(j) - m.x) * w, m.y + (q.getY(j) - m.y) * w, m.z + (q.getZ(j) - m.z) * w); } } g.computeVertexNormals(); return g; };
    if (style === 5) put(rope([[0, 1.655, 0.1], [0, 1.668, 0.16], [0, 1.61, 0.215], [0.005, 1.47, 0.232], [0, 1.31, 0.226], [0.004, 1.2, 0.232]], [[0, 0.02], [0.12, 0.022], [0.3, 0.042], [0.6, 0.038], [0.9, 0.018], [1, 0.002]]));
    if (style === 6) { const g = new THREE.SphereGeometry(0.056, 26, 18); each(g, (x, y, z) => { const a = Math.atan2(y, x), k = 1 + 0.05 * Math.sin(a * 3 + Math.hypot(x, y) * 120); return [x * k, 1.628 + y * k, 0.148 + z * 0.8]; }); put(g); }
  }
  // what's under a hat lies flat
  if (hat > 1) for (const g of l) each(g, (x, y, z) => { if (y < 1.672) return [x, y, z]; const n = Math.hypot(x, z - 0) || 1, m = Math.min(1, 0.128 / n), k = Math.min(1, (y - 1.672) / 0.02), h = 1 + (m - 1) * k; return y > 1.7 || n > 0.128 ? [x * h, y > 1.69 ? 1.69 + (y - 1.69) * 0.35 : y, z * h] : [x, y, z]; });
  if (beard) {
    const tash = (s) => { const g = S.curve([[s * 0.002, 1.5665, -0.146], [s * 0.022, 1.567, -0.146], [s * 0.042, 1.556, -0.139], [s * 0.052, 1.547, -0.13]], 0.0085); return each(g, (x, y, z) => { const t = Math.min(1, Math.abs(x) / 0.055); return [x, 1.565 + (y - 1.565) * (1 - 0.15 * t), z]; }); }; put(tash(1)); put(tash(-1));
    const J = [[0, -0.47], [0.28, -0.46], [0.42, -0.3], [0.62, -0.2], [0.95, -0.12], [1.15, 0.1], [1.45, 0.16], [1.62, 0.1], [1.75, -1.2]];
    if (beard > 1) put(shell((az, h, x, z) => { const e = run(J, az), long = beard === 3; if (h > e || az > 1.72) return 0; const k = Math.min(1, (e - h) / 0.14), t = 0.003 + k * (long ? 0.02 : 0.009) + 0.0022 * Math.sin(az * 21 + h * 13) * k, w = b === 0 ? 1 + 0.12 * Math.sin(Math.min(1, Math.max(0, -h / 0.75)) * 2.4) : 1, d = long ? Math.max(0, -h - 0.45) / 0.55 : 0, f = Math.max(0, Math.cos(az)); return [x * (HX * w + t) * (1 + d * 0.5), CY + h * (HY + t + 0.006) - d * 0.075 * f, CZ + z * (HZ * (b === 0 ? 1.04 : 1) + t) - d * (0.075 * f + 0.02)]; }));
  }
  return { up: merge(l) };
}
function scarf(b, on, hat) {
  const { parts: S } = shapes(), l = on ? S.scarf.map((g) => shape(g.clone(), b)) : [];
  if (hat === 2) { const g = new THREE.SphereGeometry(1, 40, 22); each(g, (x, y, z) => [x * 0.168 * (y < 0 ? 1 + y * 0.18 : 1), y * (y < 0 ? 0.04 : 0.058) * (1 + 0.06 * Math.sin(Math.atan2(z, x) * 7) * (1 - y)), z * 0.168 * (y < 0 ? 1 + y * 0.18 : 1)]); g.rotateZ(-0.2).rotateX(0.1).translate(0.022, 1.735, 0.004); l.push(g, S.blob(0.011, 0.034, 1.796, 0.004, 1, 1.3, 1), lathe([[0.128, 1.683], [0.134, 1.69], [0.136, 1.712], [0.13, 1.724]], 36).scale(1, 1, 1.05)); }
  return l.length ? { up: merge(l) } : null;
}
export function tailor(l) {
  const { parts: S } = shapes(), g = (k) => l[AT[k]], b = g('body'), o = g('outfit'), hat = g('hat');
  return {
    robe: once(`c${o}${b}${hat === 2 ? 0 : hat}`, () => cloth(o, b, hat)), trim: once(`t${o}${b}`, () => trim(o, b)), legs: once(`l${o}${b}`, () => legs(o, b)), skin: once(`s${b}`, () => skin(b)), eyes: once('e', () => ({ up: merge([S.eye(1), S.eye(-1)]) })),
    hair: once(`h${g('hair')}${b}${g('beard')}${Math.min(2, hat)}`, () => hairs(g('hair'), b, g('beard'), hat)), scarf: once(`w${b}${g('scarf') ? 1 : 0}${hat === 2}`, () => scarf(b, g('scarf') > 0, hat)),
    mouth: once(`m${b}`, () => ({ up: plain(b === 0 ? S.curve([[-0.03, 1.55, -0.128], [0, 1.5465, -0.139], [0.03, 1.55, -0.128]], 0.0034) : S.curve([[-0.026, 1.553, -0.13], [0, 1.546, -0.137], [0.026, 1.553, -0.13]], b ? 0.0052 : 0.0038)) })),
  };
}
