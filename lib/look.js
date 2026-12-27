// how somebody looks: ten small numbers, shared by the page and the server
export const LOOK = [
  ['body', 'Body', ['Man', 'Woman', 'Neither']],
  ['skin', 'Skin', ['Porcelain', 'Fair', 'Light', 'Tan', 'Olive', 'Brown', 'Deep brown', 'Ebony'], [0xf4d3b5, 0xe8b98f, 0xd9a47a, 0xc48d60, 0xa9774c, 0x8a5636, 0x673f28, 0x472a1c]],
  ['hair', 'Hair', ['Cropped', 'Swept back', 'Curly', 'Bob', 'Long', 'Ponytail', 'Bun', 'Shaved']],
  ['tint', 'Hair colour', ['Black', 'Dark brown', 'Brown', 'Auburn', 'Ginger', 'Blond', 'Grey', 'White', 'Blue', 'Pink'], [0x15100e, 0x2e1c11, 0x553218, 0x6e2c16, 0xa84f1c, 0xc49a52, 0x77736e, 0xd6d1c8, 0x27508f, 0xb8557f]],
  ['beard', 'Facial hair', ['None', 'Moustache', 'Short beard', 'Full beard']],
  ['hat', 'On your head', ['Nothing', 'Hood', 'Beret', 'Pointed hat']],
  ['outfit', 'Clothes', ['Robe', 'Long coat', 'Jumper', 'Dress']],
  ['colour', 'Colour', ['Red', 'Green', 'Blue', 'Purple', 'Amber', 'Teal', 'Rose', 'Grey', 'Black', 'Cream', 'Sky', 'Brown'], [0x8a1f2d, 0x1f5a45, 0x24468a, 0x6b4a96, 0xb57c26, 0x24707c, 0xa04468, 0x5a5e68, 0x1d1c22, 0xd9cba8, 0x6c95c0, 0x5f3c25]],
  ['legs', 'Trousers or tights', ['Charcoal', 'Navy', 'Brown', 'Tan', 'Black', 'Moss'], [0x3a3b41, 0x1f2c4c, 0x4d3422, 0x9a7a50, 0x17161a, 0x3b4a2e]],
  ['scarf', 'Scarf', ['None', 'Gold', 'Red', 'Green', 'Blue', 'Purple', 'Cream', 'Black', 'Pink'], [0, 0xd8ab58, 0xa32a30, 0x2c7a55, 0x2f5fae, 0x7a4fae, 0xe2d6b8, 0x222126, 0xd07a98]],
];
export const AT = Object.fromEntries(LOOK.map(([k], i) => [k, i]));
// whatever arrives, a look that can be worn comes out
export function fit(l, seed = 0) { return LOOK.map(([, , names], i) => (Array.isArray(l) && Number.isInteger(l[i]) && l[i] >= 0 && l[i] < names.length ? l[i] : some(seed)[i])); }
// somebody or other
export function some(seed) {
  let a = seed >>> 0; const r = (n) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); }, pick = (l) => l[r(l.length)], body = r(3);
  return [body, r(8), pick([[0, 0, 1, 1, 2, 7], [3, 4, 4, 5, 6, 2], [0, 1, 2, 3, 5, 6]][body]), r(8), body === 1 ? 0 : body ? pick([0, 0, 0, 1]) : pick([0, 0, 1, 2, 3]), pick([0, 0, 0, 1, 2, 3]), pick([[0, 1, 1, 2, 2], [0, 1, 2, 3, 3], [0, 0, 1, 2, 2]][body]), r(12), r(6), r(9)];
}
