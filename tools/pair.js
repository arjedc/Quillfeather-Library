// two copies of the library, and a pretend Redis between them: can people on different copies meet?
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
const ears = new Set(); let auth = 0;
const redis = net.createServer((s) => { let b = ''; s.on('error', () => {}); s.on('close', () => ears.delete(s)); s.setEncoding('latin1'); s.on('data', (d) => { b += d; for (;;) { const m = b.match(/^\*(\d+)\r\n/); if (!m) return; let i = m[0].length; const a = []; for (let k = 0; k < +m[1]; k++) { const e = b.indexOf('\r\n', i); if (e < 0) return; const n = +b.slice(i + 1, e); if (b.length < e + 4 + n) return; a.push(b.slice(e + 2, e + 2 + n)); i = e + 4 + n; } b = b.slice(i); if (a[0] === 'AUTH') { auth++; s.write('+OK\r\n'); } else if (a[0] === 'SUBSCRIBE') { ears.add(s); s.write(`*3\r\n$9\r\nsubscribe\r\n$${a[1].length}\r\n${a[1]}\r\n:1\r\n`, 'latin1'); } else if (a[0] === 'PUBLISH') { for (const e of ears) e.write(`*3\r\n$7\r\nmessage\r\n$${a[1].length}\r\n${a[1]}\r\n$${a[2].length}\r\n${a[2]}\r\n`, 'latin1'); s.write(`:${ears.size}\r\n`); } } }); }).listen(6399);
const run = (port) => spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.js')], { env: { ...process.env, PORT: port, REDIS_URL: 'redis://user:pw@localhost:6399' }, stdio: 'inherit' });
const kids = [run(5181), run(5182)], wait = (ms) => new Promise((r) => setTimeout(r, ms)); await wait(2500);
let bad = 0; const ok = (c, w) => { if (!c) bad++; console.log((c ? 'ok    ' : 'FAIL  ') + w); };
const guest = async (port, name, key) => { const w = new WebSocket(`ws://localhost:${port}/api/live?room=t`); w.got = []; w.on('message', (m) => w.got.push(JSON.parse(m))); await new Promise((r) => w.on('open', r)); w.send(JSON.stringify({ t: 'join', name, robe: 1, key: key || name.padEnd(20, 'x') })); await wait(300); w.id = w.got.find((m) => m.t === 'hello').id; return w; };
const say = (w, m) => w.send(JSON.stringify(m)), had = (w, f) => w.got.some(f);
const a = await guest(5181, 'Ana'), b = await guest(5182, 'Béa'); await wait(300);
ok(auth >= 4, 'signed in to Redis'); ok(had(a, (m) => m.t === 'in' && m.who.name === 'Béa'), 'Ana sees Béa arrive on the other copy'); ok(had(b, (m) => (m.t === 'in' && m.who.id === a.id) || (m.t === 'hello' && m.all.some((g) => g.id === a.id))), 'Béa sees Ana, who was there first');
say(a, { t: 'p', p: [1, 0, -5, 0, 0] }); say(b, { t: 'p', p: [2, 0, -5, 0, 0] }); await wait(500); ok(had(b, (m) => m.t === 'ps' && m.all.some((x) => x[0] === a.id && x[1] === 1)), 'and sees Ana move');
say(a, { t: 'say', text: 'hallo ü' }); say(a, { t: 'rtc', to: b.id, data: 7 }); say(a, { t: 'sit', n: 4 }); await wait(300); ok(had(b, (m) => m.t === 'say' && m.text === 'hallo ü'), 'hears Ana'); ok(had(b, (m) => m.t === 'rtc' && m.data === 7), 'their voices can connect'); ok(had(b, (m) => m.t === 'sit' && m.n === 4), 'sees Ana sit');
const n = b.got.length, a2 = await guest(5182, 'Ana'); a.close(1000); await wait(500); ok(a2.id === a.id && !b.got.slice(n).some((m) => m.t === 'out' || m.t === 'in'), 'Ana moves to the other copy and nobody notices');
b.close(1000); const c = await guest(5181, 'Cy'); await wait(300); ok(had(c, (m) => (m.t === 'hello' && m.all.some((g) => g.id === a.id)) || (m.t === 'in' && m.who.id === a.id)), 'someone new on the first copy finds Ana'); a2.close(1000); await wait(400); ok(had(c, (m) => m.t === 'out' && m.id === a.id), 'and sees Ana leave');
for (const k of kids) k.kill(); console.log('FAILS', bad); process.exit(bad ? 1 : 0);
