// run with the server up
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { FACES, CAPACITY, shelf, split } from '../src/layout.js';
const B = process.env.URL || 'http://localhost:5173';
let bad = 0;
const ok = (c, w) => { if (!c) bad++; console.log((c ? 'ok    ' : 'FAIL  ') + w); };
const get = async (p) => { const r = await fetch(B + p); return [r.status, await r.json().catch(() => null)]; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const [, hall] = await get('/shelves/hall.json');
ok(hall.counts.reduce((a, b) => a + b) === hall.total, `all ${hall.total} books shelved, room for ${CAPACITY}`);
ok(hall.counts.every((n, i) => n > 0 && n <= FACES[i].count), 'no case empty or overfull');
const owned = hall.sections.flatMap((s) => s.faces);
ok(owned.length === FACES.length && new Set(owned).size === FACES.length && hall.sections.every((s) => s.count === s.faces.reduce((n, f) => n + hall.counts[f], 0)), `${hall.sections.length} genres, and no bookcase shared between two`);
const full = hall.counts.map((n, i) => Math.round((n / FACES[i].count) * 100)).sort((a, b) => a - b);
console.log(`      cases are ${full[0]}% to ${full.at(-1)}% full`);
let over = 0;
for (const f of FACES) split(f, hall.counts[f.id]).forEach((n, r) => { const s = shelf(f, r, n), l = s.at(-1); if (l.x + l.w / 2 > f.len / 2 + 0.03 || s.some((b) => b.h > f.rowH - 0.02)) over++; });
ok(over === 0, 'every book fits its shelf');
console.log('      signs:', hall.signs.map((s) => s.join(' / ')).join(' | '));
for (const [q, id] of [['dracula', 345], ['frankenstein', 84], ['pride and prejudice', 1342], ['alice wonderland', 11], ['sherlock holmes', 1661], ['don quijote', 2000]]) {
  const [, r] = await get('/api/search?q=' + encodeURIComponent(q));
  ok(r.books.slice(0, 6).some((b) => b.id === id), `search "${q}": ${r.books.slice(0, 2).map((b) => b.title.slice(0, 40)).join(' | ')}`);
}
const [, found] = await get('/api/search?q=dracula');
const b0 = found.books.find((b) => b.id === 345);
const [, f0] = await get(`/shelves/${b0.at[0]}.json`);
const rows = split(FACES[b0.at[0]], f0.length);
ok(f0[rows.slice(0, b0.at[1]).reduce((a, b) => a + b, 0) + b0.at[2]][0] === 345, 'Dracula is where the search says');
const [st, bk] = await get('/api/book/345');
ok(st === 200 && bk.text.length > 5e5 && !/START OF TH/.test(bk.text) && !/END OF TH.*GUTENBERG/.test(bk.text), 'it opens, without the notices');
ok((await get('/api/book/99999999'))[0] === 404 && (await fetch(B + '/..%2fserver.js')).status === 404 && (await fetch(B + '/shelves/..%2f..%2fserver.js')).status === 404, 'nothing opens that should not');

const [, au] = await get('/api/search?q=jane+austin'); ok(au.authors.some((a) => a.name === 'Jane Austen'), 'a misspelt author is still found');
const [, bys] = await get('/api/by?q=Charles+Dickens'); ok(bys.books.length > 100 && bys.books.every((b) => b.author === 'Charles Dickens'), `${bys.books.length} books by Dickens`);
for (const [q, id] of [['a man wakes up as a giant insect', 5200], ['captain obsessed with a whale', 2701], ['knight who fights windmills', 996], ['aliens from mars invade', 36], ['a vampire in a castle', 345]]) { const [, r] = await get('/api/ask?q=' + encodeURIComponent(q)); ok(r.books.slice(0, 3).some((b) => b.id === id), `described "${q}": ${r.books[0]?.title.slice(0, 40)}`); }
ok((await get('/api/ask?q=the+a+of'))[1].books.length === 0 && (await get('/api/surprise'))[1].id > 0, 'nothing said, nothing found; a surprise is a real book');

const guest = (name, room = 'test', key) => new Promise((res) => { const w = new WebSocket(B.replace('http', 'ws') + '/api/live?room=' + room); w.got = []; w.on('message', (m) => w.got.push(JSON.parse(m))); w.on('open', () => { w.send(JSON.stringify({ t: 'join', name, robe: 2, key })); setTimeout(() => res(w), 150); }); });
const say = (w, m) => w.send(JSON.stringify(m));
const a = await guest('Ada'), b = await guest('<b>Bo</b>'), c = await guest('Cy'), d = await guest('Dee', 'other');
const idOf = (w) => w.got.find((m) => m.t === 'hello').id;
say(a, { t: 'p', p: [0, 0, 0, 0, 0] }); say(b, { t: 'p', p: [5, 0, -5, 0, 0] }); say(c, { t: 'p', p: [0, 0, -60, 0, 0] });
await wait(250);
ok(a.got.some((m) => m.t === 'ps'), 'they see each other move');
say(a, { t: 'say', text: 'hello' }); say(a, { t: 'rtc', to: idOf(b), data: 1 }); say(a, { t: 'rtc', to: idOf(c), data: 1 }); a.send('nonsense{'); say(a, { t: 'p', p: ['x', null, 9e9] });
await wait(250);
const heard = (w, t) => w.got.some((m) => m.t === t);
ok(heard(b, 'say') && !heard(c, 'say') && !heard(d, 'say'), 'near hears, far does not, other rooms never');
ok(heard(b, 'rtc') && !heard(c, 'rtc'), 'voice only connects people who are near');
say(a, { t: 'sit', n: 3 }); await wait(80); say(c, { t: 'sit', n: 3 }); await wait(120);
ok(c.got.some((m) => m.t === 'taken' && m.n === 3) && a.got.some((m) => m.t === 'sit' && m.n === -1) && b.got.some((m) => m.t === 'sit' && m.id === idOf(a) && m.n === 3), 'one reader to a chair, and the others see who sits');
const k = 'k'.repeat(24), e1 = await guest('Eve', 'test', k), n0 = a.got.length, e2 = await guest('Eve', 'test', k); await wait(200);
ok(idOf(e1) === idOf(e2) && !a.got.slice(n0).some((m) => m.t === 'out' || m.t === 'in'), 'changing lines is invisible to everyone else'); e2.terminate(); await wait(300); ok(!a.got.slice(n0).some((m) => m.t === 'out'), 'a dropped line gets a moment to come back'); const e3 = await guest('Eve', 'test', k); await wait(5500); ok(!a.got.slice(n0).some((m) => m.t === 'out'), 'and coming back keeps your place'); e3.close(1000);
b.close(1000); await wait(150);
ok(heard(a, 'out'), 'leaving is noticed');
const mark = 'test ' + Date.now(), post = (body, method = 'POST') => fetch(B + '/api/suggest', { method, headers: { 'content-type': 'application/json' }, body }).then((r) => r.status);
const st1 = [await post(JSON.stringify({ text: mark })), await post(JSON.stringify({ text: ' ' })), await post('nonsense{'), await post(JSON.stringify({ text: 'x'.repeat(20000) })), await post(undefined, 'GET')];
if (st1[0] === 429) console.log('      suggestion box: too many tries in ten minutes, skipped'); else { ok(st1.join() === '200,400,400,413,405', 'the box takes a suggestion, and nothing else: ' + st1);
  const f = path.join(import.meta.dirname, '..', 'data', 'suggestions.jsonl'); if (/localhost/.test(B) && fs.existsSync(f)) { const l = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); ok(l.some((x) => JSON.parse(x).text === mark), 'and keeps it'); const rest = l.filter((x) => !/"test \d+"/.test(x)); rest.length ? fs.writeFileSync(f, rest.join('\n') + '\n') : fs.rmSync(f); } }
for (const n of ['hall', 'rain', 'fire', 'page', 'trailer']) { const r = await fetch(B + `/sound/${n}.m4a`); ok(r.status === 200 && (await r.arrayBuffer()).byteLength > 9000, `sound: ${n}`); }
say(c, { t: 'p', p: [1, 0.4, -60, 0, 0, 1] }); await wait(250); ok(a.got.some((m) => m.t === 'ps' && m.all.some((q) => q[0] === idOf(c) && q[2] === 0.4 && q[6] === 1)), 'jumping and crouching reach the others');
for (const w of [a, c, d]) w.close();
console.log('FAILS', bad);
process.exit(bad ? 1 : 0);
