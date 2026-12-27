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

const guest = (name, room = 'test', key) => new Promise((res) => { const w = new WebSocket(B.replace('http', 'ws') + '/api/live?room=' + room); w.got = []; w.on('message', (m) => w.got.push(JSON.parse(m))); w.on('open', () => { w.send(JSON.stringify({ t: 'join', name, look: [0, 1, 2, 3, 1, 3, 1, 7, 2, 4], key })); setTimeout(() => res(w), 150); }); });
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
for (const n of ['hall', 'rain', 'page', 'trailer']) { const r = await fetch(B + `/sound/${n}.m4a`); ok(r.status === 200 && (await r.arrayBuffer()).byteLength > 9000, `sound: ${n}`); }
say(c, { t: 'p', p: [1, 0.4, -60, 0, 0, 1] }); await wait(250); ok(a.got.some((m) => m.t === 'ps' && m.all.some((q) => q[0] === idOf(c) && q[2] === 0.4 && q[6] === 1)), 'jumping and crouching reach the others');
// a voice passed along: only from a microphone that's on, only to people close by
{ const airs = (w) => w.got.filter((m) => m.t === 'air').length; say(a, { t: 'p', p: [0, 0, 0, 0, 0] }); const e = await guest('Ear'); say(e, { t: 'p', p: [2, 0, 0, 0, 0] }); await wait(150); const to = [idOf(e), idOf(c)];
  say(a, { t: 'air', to, d: 'AAAA' }); await wait(120); const off = airs(e); say(a, { t: 'me', mic: true }); say(a, { t: 'air', to, d: 'AAAA' }); say(a, { t: 'air', to, d: '<b>' }); say(a, { t: 'air', to: 'x', d: 'AAAA' }); await wait(150); ok(off === 0 && airs(e) === 1 && airs(c) === 0, 'a voice is passed along to people close by, and only with the microphone on'); say(a, { t: 'me', mic: false }); e.close(1000); await wait(100); }
{ const [, r] = await get('/api/pick?ids=4507,x,345,999999999'); ok(r.map((b) => b.id).join() === '4507,345' && r[0].at, 'books can be asked for by number'); }
// clothes
ok(String(c.got.find((m) => m.t === 'hello').all.find((g) => g.id === idOf(a))?.look) === '0,1,2,3,1,3,1,7,2,4', 'newcomers see what you have on');
say(a, { t: 'look', look: [1, 5, 4, 0, 0, 0, 3, 11, 0, 8] }); await wait(120); ok(c.got.some((m) => m.t === 'look' && m.id === idOf(a) && String(m.look) === '1,5,4,0,0,0,3,11,0,8'), 'changing clothes reaches the others');
say(a, { t: 'look', look: [99, 'x', null, -1, 1.5] }); await wait(120); ok(c.got.filter((m) => m.t === 'look').at(-1).look.length === 10 && c.got.filter((m) => m.t === 'look').at(-1).look.every((n) => Number.isInteger(n) && n >= 0 && n < 12), 'nonsense clothes are swapped for real ones');
// books given, and the keeper. Only here at home, where the key is to hand
if (/localhost/.test(B)) {
  const { gzipSync } = await import('node:zlib'), J = (p, body) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => [r.status, await r.json()]), words = '<script>alert(1)</script> CHAPTER I\n\n' + 'It was a dark night in the test. '.repeat(40), z = (t) => gzipSync(t).toString('base64');
  const book = { title: mark, author: 'Tess Ter', section: 'Poetry', rights: 0, by: 'Tess', text: z(words) }, key = fs.readFileSync(path.join(import.meta.dirname, '..', 'data', 'keeper-key.txt'), 'utf8').trim(), K = (what, id) => J('/api/keeper', { key, what, id });
  const bad4 = [await J('/api/gift', { ...book, title: '' }), await J('/api/gift', { ...book, rights: 9 }), await J('/api/gift', { ...book, section: 'Nowhere' }), await J('/api/gift', { ...book, text: z('x'.repeat(9e6)) }), await J('/api/gift', { ...book, text: 'junk' }), await J('/api/gift', { ...book, text: 'x'.repeat(4.3e6) })].map((r) => r[0]).join(); ok(bad4 === '400,400,400,400,400,413', 'books with something wrong are turned away: ' + bad4);
  const [st] = await J('/api/gift', book); if (st === 429) console.log('      giving: too many in ten minutes, skipped'); else {
    ok(st === 200, 'a book can be given'); const g = (await K('list'))[1].books.find((x) => x.title === mark); ok(g?.state === 'waiting' && (await get('/api/book/' + g.id))[0] === 404 && !(await get('/api/gifts'))[1].books.some((x) => x.id === g.id), 'nobody sees it until the keeper says so');
    ok((await J('/api/keeper', { key: 'wrong', what: 'list' }))[0] === 403 && (await J('/api/keeper', { what: 'yes', id: g.id }))[0] === 403, 'only the keeper can say so'); ok((await K('read', g.id))[1].text.includes('dark night'), 'the keeper can read it first');
    await K('yes', g.id); const [s2, b2] = await get('/api/book/' + g.id); ok(s2 === 200 && b2.by === 'Tess' && b2.text.includes('dark night') && (await get('/api/gifts'))[1].books.some((x) => x.id === g.id), 'let in, it opens for everyone');
    await K('wait', g.id); ok((await get('/api/book/' + g.id))[0] === 404, 'and can be taken off again'); await K('no', g.id); ok(!(await K('list'))[1].books.some((x) => x.id === g.id), 'or turned down for good'); }
}
for (const w of [a, c, d]) w.close();
console.log('FAILS', bad);
process.exit(bad ? 1 : 0);
