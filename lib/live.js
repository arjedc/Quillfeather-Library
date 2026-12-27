// who's in the hall: where people stand, what they say nearby, and passing on the notes that let their voices connect.
// One server is enough on its own. Where a host runs several copies, REDIS_URL lets them talk to each other
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { wire } from './wire.js';
import { fit } from './look.js';

const MAX = 40, HEAR = 17, NEAR = 32, AIR = 24, GRACE = 5000;
const rooms = new Map(), ME = crypto.randomBytes(6).toString('hex');
const clean = (s, n) => String(s ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const gap = (a, b) => Math.hypot(a.p[0] - b.p[0], (a.p[1] - b.p[1]) * 1.5, a.p[2] - b.p[2]);
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);
const about = (g) => ({ id: g.id, name: g.name, look: g.look, p: g.p, mic: g.mic, book: g.book, seat: g.seat });
const tell = (g, m) => { if (g.ws?.readyState === 1) g.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const all = (hall, m, but) => { const s = JSON.stringify(m); for (const g of hall.values()) if (g !== but) tell(g, s); };
const room = (r) => { if (!rooms.has(r)) rooms.set(r, new Map()); return rooms.get(r); };
const drop = (r, g) => { const hall = rooms.get(r); if (!hall || hall.get(g.id) !== g) return; hall.delete(g.id); all(hall, { t: 'out', id: g.id }); if (!hall.size) rooms.delete(r); };

// ---------------------------------------------------------------- the other copies, if there are any
let post = () => {}; const others = new Map();
if (process.env.REDIS_URL) {
  post = wire(process.env.REDIS_URL, 'midnight-stacks', (m) => {
    if (!m || m.f === ME) return; const first = !others.has(m.f); others.set(m.f, Date.now()); if (first) hello();
    if (m.t === 'here') { for (const [r, l] of m.all) for (const d of l) settle(r, d, m.f); return; }
    if (m.t === 'air') { const h = rooms.get(m.r), from = h?.get(m.id); if (from) for (const id of m.to) { const g = h.get(id); if (g?.ws && gap(g, from) < AIR) tell(g, { t: 'air', from: m.id, d: m.d }); } return; }
    if (m.t === 'to') { const g = rooms.get(m.r)?.get(m.to), from = rooms.get(m.r)?.get(m.id); if (g?.ws && from && gap(g, from) < NEAR) tell(g, { t: 'rtc', from: m.id, data: m.data }); return; }
    if (m.t === 'in') { settle(m.r, m.who, m.f); return; } const hall = rooms.get(m.r); if (!hall) return;
    if (m.t === 'ps') { for (const [id, ...p] of m.all) { const g = hall.get(id); if (g && !g.ws) g.p = p; } all(hall, { t: 'ps', all: m.all }); return; }
    const g = hall.get(m.id); if (!g || g.ws) return;
    if (m.t === 'out') drop(m.r, g); else if (m.t === 'me') { g.mic = m.mic; g.book = m.book; all(hall, { t: 'me', id: g.id, mic: g.mic, book: g.book }); } else if (m.t === 'look') { g.look = fit(m.look); all(hall, { t: 'look', id: g.id, look: g.look }); } else if (m.t === 'sit') { g.seat = m.n; all(hall, { t: 'sit', id: g.id, n: m.n }); } else if (m.t === 'say') { for (const x of hall.values()) if (gap(x, g) < HEAR) tell(x, { t: 'say', id: g.id, text: m.text }); }
  }, () => hello());
}
const hello = () => post({ t: 'here', f: ME, all: [...rooms].map(([r, hall]) => [r, [...hall.values()].filter((g) => g.ws).map(about)]) });
function settle(r, d, from) { const hall = room(r), old = hall.get(d.id); if (old && !old.ws && old.from === from) return; hall.set(d.id, { ...d, from }); if (!old) all(hall, { t: 'in', who: d }); }
const send = (r, m) => { if (others.size) post({ ...m, r, f: ME }); };

// ---------------------------------------------------------------- people
export function live(server, path) {
  const wss = new WebSocketServer({ server, path, maxPayload: 32 * 1024 });
  wss.on('connection', (ws, req) => {
    const r = clean(new URL(req.url, 'http://x').searchParams.get('room'), 24).toLowerCase() || 'hall';
    if ((rooms.get(r)?.size || 0) >= MAX + 2) { ws.close(4001, 'full'); return; }
    const me = { id: '', ws, name: '', look: null, p: [0, 0, 0, 0, 0, 0], mic: false, book: '', seat: -1, tokens: 60, last: Date.now(), alive: true }; let hall;
    ws.on('pong', () => { me.alive = true; });
    ws.on('message', (raw) => {
      const now = Date.now(); me.tokens = Math.min(120, me.tokens + (now - me.last) * 0.06); me.last = now; if (--me.tokens < 0) return;
      let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
      if (m.t === 'join' && !me.name) {
        // your key never leaves you and the server; the others only see what it hashes to. Come back with it and you're the same person
        me.id = crypto.createHash('sha256').update(/^[\w-]{16,64}$/.test(m.key) ? m.key : crypto.randomBytes(16)).digest('hex').slice(0, 10); hall = room(r); const old = hall.get(me.id);
        if (!old && hall.size >= MAX) { ws.close(4001, 'full'); return; }
        me.name = clean(m.name, 20) || 'Reader'; me.look = fit(m.look, parseInt(me.id.slice(0, 6), 16)); const changed = old && String(old.look) !== String(me.look); if (old) { me.p = old.p; me.seat = old.seat; me.mic = old.mic; me.book = old.book; clearTimeout(old.going); }
        hall.set(me.id, me); tell(me, { t: 'hello', id: me.id, life: process.env.VERCEL ? 230 : 0, all: [...hall.values()].filter((g) => g !== me).map(about) });
        if (!old) all(hall, { t: 'in', who: about(me) }, me); else if (old.ws && old.ws !== ws) old.ws.close(4002, 'moved'); else if (changed) all(hall, { t: 'look', id: me.id, look: me.look }, me); send(r, { t: 'in', who: about(me) }); if (changed) send(r, { t: 'look', id: me.id, look: me.look }); return;
      }
      if (!me.name || hall.get(me.id) !== me) return;
      if (m.t === 'p' && Array.isArray(m.p)) { me.p = [num(m.p[0], -15, 15), num(m.p[1], -1, 12), num(m.p[2], -90, 10), num(m.p[3], -1e4, 1e4), num(m.p[4], -2, 2), m.p[5] ? 1 : 0].map((v) => +v.toFixed(3)); me.moved = me.stirred = true; }
      else if (m.t === 'say') { const text = clean(m.text, 200); me.tokens -= 6; if (text) { for (const g of hall.values()) if (g === me || gap(g, me) < HEAR) tell(g, { t: 'say', id: me.id, text }); send(r, { t: 'say', id: me.id, text }); } }
      else if (m.t === 'me') { me.mic = !!m.mic; me.book = clean(m.book, 80); all(hall, { t: 'me', id: me.id, mic: me.mic, book: me.book }, me); send(r, { t: 'me', id: me.id, mic: me.mic, book: me.book }); }
      else if (m.t === 'look') { me.tokens -= 3; me.look = fit(m.look); all(hall, { t: 'look', id: me.id, look: me.look }, me); send(r, { t: 'look', id: me.id, look: me.look }); }
      else if (m.t === 'sit') {
        const n = Number.isInteger(m.n) && m.n >= 0 && m.n < 200 ? m.n : -1, taken = n >= 0 && [...hall.values()].some((g) => g !== me && g.seat === n);
        me.seat = taken ? -1 : n; if (taken) tell(me, { t: 'taken', n }); all(hall, { t: 'sit', id: me.id, n: me.seat }, me); send(r, { t: 'sit', id: me.id, n: me.seat });
      } else if (m.t === 'air' && me.mic && Array.isArray(m.to) && typeof m.d === 'string' && m.d.length < 2600 && /^[\w+/=]+$/.test(m.d)) {
        // a voice whose network won't let it go straight across is passed along from here, to people close by only
        const off = []; for (const id of new Set(m.to.slice(0, 8))) { const g = hall.get(id); if (!g || g === me || gap(g, me) >= AIR) continue; if (g.ws) tell(g, { t: 'air', from: me.id, d: m.d }); else off.push(id); } if (off.length) send(r, { t: 'air', id: me.id, to: off, d: m.d });
      } else if (m.t === 'rtc') { const g = hall.get(m.to); if (g && gap(g, me) < NEAR) { if (g.ws) tell(g, { t: 'rtc', from: me.id, data: m.data }); else send(r, { t: 'to', id: me.id, to: g.id, data: m.data }); } }
    });
    // shutting the page is leaving. A dropped line gets a few seconds to come back before anyone's told
    ws.on('close', (code) => { if (!hall || hall.get(me.id) !== me) return; const go = () => { drop(r, me); send(r, { t: 'out', id: me.id }); }; if (code === 1000 || code === 1001) go(); else me.going = setTimeout(go, GRACE); });
    ws.on('error', () => {}); ws.me = me;
  });
  const beat = setInterval(() => { for (const hall of rooms.values()) { const l = [...hall.values()].filter((g) => g.moved); if (!l.length) continue; all(hall, { t: 'ps', all: l.map((g) => [g.id, ...g.p]) }); for (const g of l) g.moved = false; } }, 90);
  const far = setInterval(() => { if (!others.size) return; for (const [r, hall] of rooms) { const l = [...hall.values()].filter((g) => g.stirred); if (!l.length) continue; send(r, { t: 'ps', all: l.map((g) => [g.id, ...g.p]) }); for (const g of l) g.stirred = false; } }, 220);
  const check = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.me) continue; if (!ws.me.alive) { ws.terminate(); continue; } ws.me.alive = false; ws.ping(); }
    if ([...rooms.values()].some((h) => [...h.values()].some((g) => g.ws))) hello(); for (const [f, at] of others) if (Date.now() - at > 50000) { others.delete(f); for (const [r, hall] of rooms) for (const g of hall.values()) if (!g.ws && g.from === f) drop(r, g); }
  }, 20000);
  for (const t of [beat, far, check]) t.unref?.();
}
