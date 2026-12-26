// Fills the shelves: turns Project Gutenberg's catalogue into the files the library is served from.
// Only needed when you want newer books: node tools/stock.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { open } from './catalogue.mjs';

const ROOT = path.join(import.meta.dirname, '..'), OUT = path.join(ROOT, 'public', 'shelves'), lib = await open();
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(path.join(ROOT, 'stock'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'hall.json'), JSON.stringify({ total: lib.books.length, signs: lib.signs, sections: lib.sections, counts: lib.faces.map((f) => f.length) }));
lib.faces.forEach((f, i) => fs.writeFileSync(path.join(OUT, i + '.json'), JSON.stringify(f.map((b) => [b.id, b.title.slice(0, 140), b.author]))));
// for searching: every book in shelf order, with its subjects kept once each
const subjects = [], no = new Map(), tag = (s) => { if (!no.has(s)) { no.set(s, subjects.length); subjects.push(s); } return no.get(s); };
const rows = lib.faces.flat().map((b) => [b.id, b.title, b.author, b.lang, [...new Set(b.about.split(/;\s*/).map((s) => s.replace(/^Category: |\.$/g, '').trim()).filter(Boolean))].map(tag)]);
fs.writeFileSync(path.join(ROOT, 'stock', 'books.json.gz'), zlib.gzipSync(JSON.stringify({ counts: lib.faces.map((f) => f.length), sections: lib.sections, subjects, rows }), { level: 9 }));

console.log(`${rows.length} books, ${subjects.length} subjects`);
