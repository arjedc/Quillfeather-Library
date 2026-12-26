// the surfaces themselves, one pixel at a time. Slow work, so it's done off to the side where it can't hold up the page
import { rng } from './layout.js';

function noise(period, seed, tall = period) {
  const r = rng(seed), g = new Float32Array(period * tall).map(() => r());
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    x *= period; y *= tall;
    const xi = Math.floor(x), yi = Math.floor(y), a = s(x - xi), b = s(y - yi);
    const X = ((xi % period) + period) % period, Y = ((yi % tall) + tall) % tall, X1 = (X + 1) % period, Y1 = (Y + 1) % tall;
    const p = g[Y * period + X], q = g[Y * period + X1], m = g[Y1 * period + X], n = g[Y1 * period + X1];
    return p + (q - p) * a + (m + (n - m) * a - p - (q - p) * a) * b;
  };
}
export const cloud = (seed, first = 4, n = 4) => {
  const l = Array.from({ length: n }, (_, i) => noise(first << i, seed + i * 17));
  return (x, y) => { let v = 0, a = 0.5; for (const f of l) { v += f(x, y) * a; a *= 0.5; } return v / (1 - 0.5 ** n); };
};

// fn(u, v, out) fills out: r g b (0-1), h (height), s (roughness)
function dab(size, fn, bump) {
  const N = size * size, H = new Float32Array(N), c = new Uint8Array(N * 4), o = new Uint8Array(N * 4), n = new Uint8Array(N * 4), out = {};
  for (let i = 0; i < N; i++) {
    fn((i % size) / size, Math.floor(i / size) / size, out);
    H[i] = out.h;
    c[i * 4] = out.r * 255; c[i * 4 + 1] = out.g * 255; c[i * 4 + 2] = out.b * 255; c[i * 4 + 3] = 255;
    o[i * 4] = 255; o[i * 4 + 1] = out.s * 255; o[i * 4 + 2] = (out.m ?? 0) * 255; o[i * 4 + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = (H[y * size + ((x + 1) % size)] - H[y * size + ((x + size - 1) % size)]) * bump;
    const dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * bump;
    const l = 1 / Math.hypot(dx, dy, 1);
    n[i * 4] = (-dx * l * 0.5 + 0.5) * 255; n[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; n[i * 4 + 2] = (l * 0.5 + 0.5) * 255; n[i * 4 + 3] = 255;
  }
  return { c, n, o };
}

let set;
function recipes(S) {
  const mix = (a, b, t) => a + (b - a) * t, P = {};
  // oiled oak, nearly black where hands haven't been
  const g1 = cloud(3, 4, 5), g2 = noise(5, 9, 150), g3 = noise(2, 21, 6), g4 = noise(3, 33, 9);
  const wood = (a, b, gloss) => (u, v, o) => {
    const ring = Math.abs(Math.sin((v * 7 + g3(u, v) * 1.5 + g4(u, v) * 0.6) * Math.PI));
    const fine = g2(u, v);
    const t = ring * 0.55 + fine * 0.45, wear = g1(u + 0.3, v + 0.7);
    o.r = mix(a[0], b[0], t) * (0.8 + wear * 0.4); o.g = mix(a[1], b[1], t) * (0.8 + wear * 0.4); o.b = mix(a[2], b[2], t) * (0.8 + wear * 0.4);
    o.h = t * 0.6 + fine * 0.4; o.s = gloss + 0.22 * (1 - t) + 0.12 * wear;
  };
  P.wood = [S, wood([0.10, 0.05, 0.028], [0.30, 0.165, 0.085], 0.36), 1.6];
  P.pale = [S, wood([0.24, 0.13, 0.065], [0.46, 0.28, 0.145], 0.3), 1.2];

  // cut stone in courses, each block its own shade, worn round the edges
  const c1 = cloud(31, 6, 5), c2 = noise(128, 5), tone = rng(8), shade = Array.from({ length: 64 }, () => tone());
  P.stone = [S, (u, v, o) => {
    const row = Math.floor(v * 6), off = (row % 2) * 0.5, x = u * 3 + off, col = Math.floor(x) % 3;
    const e = c1(u, v) * 0.05;
    const fx = x - Math.floor(x), fy = v * 6 - row;
    const edge = Math.min(Math.min(fx, 1 - fx) * 0.667, Math.min(fy, 1 - fy) * 0.333) + e * 0.35 - 0.012;
    const joint = Math.min(1, Math.max(0, edge / 0.02));
    const t = shade[(row * 7 + col * 13) % 64], n = c1(u * 2, v * 2), grit = c2(u, v);
    const l = (0.3 + t * 0.12 + n * 0.18 - grit * 0.05) * mix(0.45, 1, joint);
    o.r = l * 1.06; o.g = l * 0.99; o.b = l * 0.9;
    o.h = joint * 0.9 + n * 0.35 + grit * 0.12; o.s = 0.82 + grit * 0.14;
  }, 3];

  // smooth dressed stone for the shafts and ribs
  P.carved = [S, (u, v, o) => {
    const n = c1(u, v), grit = c2(u, v), l = 0.36 + n * 0.2 - grit * 0.05;
    o.r = l * 1.05; o.g = l * 0.985; o.b = l * 0.89; o.h = n * 0.5 + grit * 0.2; o.s = 0.72 + grit * 0.2;
  }, 1.2];

  // the floor: black and bone marble, polished by feet, dull in the joints
  const v1 = cloud(77, 4, 5), v2 = cloud(91, 3, 4);
  P.floor = [S * 2, (u, v, o) => {
    const x = u * 4, y = v * 4, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const dark = (i + j) % 2, edge = Math.min(fx, 1 - fx, fy, 1 - fy), joint = Math.min(1, edge / 0.014);
    const w = v2(u + i * 0.13, v + j * 0.27) * 1.6;
    const vein = Math.pow(1 - Math.abs(Math.sin((v1(u + w * 0.2, v) * 5 + w * 2) * Math.PI)), 9);
    const t = shade[(i * 5 + j * 11) % 64] * 0.12, wear = v2(u, v);
    const l = dark ? 0.055 + vein * 0.16 + t * 0.2 : 0.42 + t - vein * 0.16 + wear * 0.06;
    const k = mix(0.3, 1, joint);
    o.r = l * 1.05 * k; o.g = l * (dark ? 1.0 : 0.96) * k; o.b = l * (dark ? 1.08 : 0.84) * k;
    o.h = joint; o.s = mix(0.8, 0.2 + wear * 0.26 + vein * 0.05, joint);
  }, 1.1];

  P.leather = [256, (u, v, o) => { const n = c2(u, v), m = c1(u * 2, v * 2); const l = 0.75 + m * 0.35; o.r = o.g = o.b = Math.min(1, l * 0.8); o.h = n * 0.6 + m * 0.4; o.s = 0.5 + n * 0.25; }, 1.4];
  P.brass = [256, (u, v, o) => { const n = c1(u, v), g = c2(u, v), d = Math.max(0, n - 0.45) * 1.6; o.r = mix(0.86, 0.3, d); o.g = mix(0.6, 0.23, d); o.b = mix(0.26, 0.13, d); o.h = g * 0.4 + n * 0.3; o.s = 0.24 + d * 0.5 + g * 0.08; o.m = 1 - d * 0.5; }, 0.5];
  P.iron = [256, (u, v, o) => { const n = c1(u, v), g = c2(u, v), r = Math.max(0, n - 0.5) * 1.6; o.r = mix(0.09, 0.22, r); o.g = mix(0.09, 0.11, r); o.b = mix(0.1, 0.07, r); o.h = g * 0.7 + n * 0.5; o.s = 0.5 + r * 0.4 + g * 0.1; o.m = 0.9 - r * 0.7; }, 1.6];
  return P;
}
export const NAMES = ['wood', 'pale', 'stone', 'carved', 'floor', 'leather', 'brass', 'iron'];
export const sizeOf = (name, S) => (name === 'floor' ? S * 2 : ['leather', 'brass', 'iron'].includes(name) ? 256 : S);
export function paint(name, S) { set ??= recipes(S); const [size, fn, bump] = set[name]; return { size, ...dab(size, fn, bump) }; }
