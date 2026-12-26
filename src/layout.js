// the floor plan, used by the page to build the hall and by the server to give every book a place in it.
// Metres. The nave runs away from the door towards -z
export const BAY = 8, BAYS = 8, END = -BAY * BAYS, APSE = END - 11;
export const WALL = 11.5, EDGE = 6, FLOOR2 = 5.2;
export const PITCH = 0.0355; // an average book's thickness

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// a face is one side of a bookcase. x, y, z: middle of its bottom edge, where the spines are. nx, nz: which way it looks
export const FACES = [];
export const ALCOVES = [];
function face(alcove, x, y, z, nx, nz, len, rows, rowH) {
  const n = Math.floor(len / PITCH);
  const f = { id: FACES.length, alcove: alcove.id, x, y, z, nx, nz, len, rows, rowH, n, count: n * rows, upper: y > 4 };
  FACES.push(f);
  alcove.faces.push(f.id);
}
for (const upper of [false, true]) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < BAYS; k++) {
      const i = side < 0 ? BAYS - 1 - k : k; // round the hall in one walk
      const a = { id: ALCOVES.length, side, bay: i, upper, faces: [], x: side * 9, z: -(i + 0.5) * BAY };
      ALCOVES.push(a);
      const near = -i * BAY - 0.46, far = -(i + 1) * BAY + 0.46;
      if (upper) {
        face(a, side * 11.02, FLOOR2 + 0.28, a.z, -side, 0, 6.9, 9, 0.35);
      } else {
        face(a, side * 9.0, 0.28, near, 0, -1, 4.0, 11, 0.37);
        face(a, side * 11.02, 0.28, a.z, -side, 0, 5.9, 11, 0.37);
        face(a, side * 9.0, 0.28, far, 0, 1, 4.0, 11, 0.37);
      }
    }
  }
}
export const CAPACITY = FACES.reduce((s, f) => s + f.count, 0);
// behind the iron grille: the last alcove on the left
export const RESTRICTED = ALCOVES.find((a) => !a.upper && a.side < 0 && a.bay === BAYS - 1).id;

// the books on one shelf: where each sits along it and how big it is. Same every time, so a book can always be found again
export function shelf(f, row, filled) {
  const r = rng(f.id * 1013 + row * 71 + 5);
  const n = Math.min(f.n, filled);
  const out = [];
  let total = 0;
  let set = 0, w = 0, h = 0, tone = 0, style = 0;
  for (let i = 0; i < n; i++) {
    if (set <= 0) {
      // now and then a run of matching volumes
      set = r() < 0.12 ? 3 + Math.floor(r() * 7) : 1;
      w = 0.65 + r() * 0.8; h = 0.66 + r() * 0.27; tone = Math.floor(r() * 24); style = Math.floor(r() * 16);
    }
    set--;
    const one = { w: w * (0.97 + r() * 0.06), h: h * f.rowH * (0.995 + r() * 0.01), d: 0.2 + r() * 0.035, tone, style, shade: 0.75 + r() * 0.4, lean: 0, x: 0 };
    total += one.w;
    out.push(one);
  }
  const room = f.len * (n / f.n) * 0.992;
  let x = -f.len / 2;
  for (const b of out) {
    b.w *= room / total;
    b.x = x + b.w / 2;
    x += b.w;
  }
  // a shelf with room to spare is kept in a few clumps, the last book of each leaning back on its neighbours
  const slack = f.len / 2 - x, clumps = slack > 0.14 && n > 3 ? Math.min(4, 1 + Math.floor(slack / 0.8), Math.floor(n / 4)) : 0, share = Array.from({ length: clumps }, () => 0.15 + r()), all = share.reduce((p, q) => p + q, 0);
  let shift = 0, from = 0;
  for (let k = 0; k < clumps; k++) {
    const to = k === clumps - 1 ? n : Math.round((n * (k + 0.6 + r() * 0.8)) / clumps); for (let i = from; i < to; i++) out[i].x += shift;
    if (to - from > 2) { const b = out[to - 1]; b.lean = 0.2; b.x += Math.min(b.h, out[to - 2].h) * 0.203; }
    shift += (slack * share[k]) / all; from = to;
  }
  return out;
}

// which of a face's shelves a book count reaches. Every shelf gets its share, so no case stands empty
export function split(f, books) {
  const per = Math.floor(books / f.rows), extra = books - per * f.rows;
  return Array.from({ length: f.rows }, (_, i) => per + (i < extra ? 1 : 0));
}
