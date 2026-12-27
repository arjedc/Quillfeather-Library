// the questions the page asks: searches, and the words of a book
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { shelves, sections, pick, search, by, ask, surprise, brief } from './find.js';
import { drop, clean } from './box.js';
import * as gifts from './gifts.js';

const AGENT = 'LibraryReader/1.0', KEEP = process.env.VERCEL ? path.join(os.tmpdir(), 'books') : path.join(import.meta.dirname, '..', 'data', 'books');
export function send(req, res, code, body, type = 'application/json', cache = 'no-store') {
  if (typeof body === 'object' && !Buffer.isBuffer(body)) body = JSON.stringify(body);
  const head = { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', vary: 'accept-encoding' };
  if (body.length > 1400 && /gzip/.test(req.headers['accept-encoding'] || '') && !/image|audio|woff/.test(type)) { body = zlib.gzipSync(body, { level: 6 }); head['content-encoding'] = 'gzip'; }
  res.writeHead(code, head); res.end(body);
}
// a book's words, without the notices wrapped round them. Kept, so they're only asked for once
const waiting = new Map();
async function words(id) {
  const file = path.join(KEEP, id + '.txt'); if (fs.existsSync(file)) return fs.promises.readFile(file, 'utf8');
  if (!waiting.has(id)) waiting.set(id, (async () => {
    let raw;
    for (const url of [`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`, `https://www.gutenberg.org/ebooks/${id}.txt.utf-8`, `https://gutenberg.pglaf.org/cache/epub/${id}/pg${id}.txt`]) { const r = await fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(15000) }).catch(() => null); if (r?.ok && !/html/.test(r.headers.get('content-type'))) { raw = await r.text(); break; } }
    if (!raw) return null; raw = raw.replace(/\r/g, '').replace(/^\ufeff/, '');
    const a = raw.search(/\*\*\* ?START OF TH.*\n/), b = raw.search(/\*\*\* ?END OF TH/); let text = raw.slice(a < 0 ? 0 : raw.indexOf('\n', a) + 1, b < 0 ? undefined : b);
    text = text.replace(/^\s*(Produced by|E-text prepared by)[^\n]*\n(?:[^\n]+\n)*/i, '').trim();
    await fs.promises.mkdir(KEEP, { recursive: true }).then(() => fs.promises.writeFile(file, text)).catch(() => {}); return text;
  })().finally(() => waiting.delete(id)));
  return waiting.get(id);
}
// a few asks a second each, so nobody can use the library to pester the places the books come from
const asks = new Map(); setInterval(() => asks.clear(), 10000).unref();
const greedy = (req) => { const ip = (process.env.VERCEL && String(req.headers['x-forwarded-for'] || '').split(',')[0]) || req.socket.remoteAddress; asks.set(ip, (asks.get(ip) || 0) + 1); return asks.get(ip) > 40; };
const who = (req) => (process.env.VERCEL && String(req.headers['x-forwarded-for'] || '').split(',')[0]) || req.socket.remoteAddress, wrote = new Map(); setInterval(() => wrote.clear(), 600000).unref();
const scribbles = (req) => { const n = (wrote.get(who(req)) || 0) + 1; wrote.set(who(req), n); return n > 5; };
// whatever's been posted, up to a limit. Null when it's too much
async function posted(req, most) { let raw = ''; if (req.body !== undefined) raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body); else for await (const d of req) { raw += d; if (raw.length > most) return null; } if (raw.length > most) return null; try { return JSON.parse(raw) || {}; } catch { return {}; } }
const gave = new Map(), tried = new Map(); setInterval(() => { gave.clear(); tried.clear(); }, 600000).unref();
const outside = new Map();
async function world(q) {
  if (outside.has(q)) return outside.get(q);
  const r = await fetch('https://openlibrary.org/search.json?limit=14&fields=key,title,author_name,first_publish_year,ebook_access,ia&q=' + encodeURIComponent(q), { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('open library ' + r.status);
  // free to read by anyone: it opens here. Otherwise it's a loan, and that's between you and them
  const out = (await r.json()).docs.map((d) => ({ key: d.key, title: d.title, author: (d.author_name || ['Unknown'])[0], year: d.first_publish_year, scan: d.ebook_access === 'public' && d.ia ? d.ia.find((x) => /^[\w.-]+$/.test(x)) : null, loan: d.ebook_access === 'borrowable' }));
  if (outside.size > 500) outside.clear(); outside.set(q, out); return out;
}
const DAY = 'public, max-age=3600, s-maxage=86400', EVER = 'public, max-age=86400, s-maxage=31536000';
export async function desk(req, res) {
  try {
    const u = new URL(req.url, 'http://x'), p = u.pathname, q = (u.searchParams.get('q') || '').trim().slice(0, 200), say = (body, cache) => send(req, res, 200, body, 'application/json', cache);
    if (greedy(req)) return send(req, res, 429, { error: 'Slow down a moment' });
    if (p === '/api/suggest') {
      if (req.method !== 'POST') return send(req, res, 405, { error: 'Post it' }); let raw = ''; if (req.body !== undefined) raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body); else for await (const d of req) { raw += d; if (raw.length > 8000) return send(req, res, 413, { error: 'Too long' }); }
      let t; try { t = clean(JSON.parse(raw).text); } catch { return send(req, res, 400, { error: 'Nothing in it' }); } if (t.length < 3) return send(req, res, 400, { error: 'Nothing in it' });
      if (scribbles(req)) return send(req, res, 429, { error: 'Thank you! Give the box a few minutes before the next one.' });
      return (await drop(t)) ? say({ ok: true }) : send(req, res, 503, { error: 'no box', nobox: true });
    }
    if (p === '/api/gifts') return say({ books: gifts.ready() ? await gifts.shown() : [], open: gifts.ready() }, 'public, max-age=20');
    if (p === '/api/gift') {
      if (req.method !== 'POST') return send(req, res, 405, { error: 'Post it' }); if (!gifts.ready()) return send(req, res, 503, { error: 'The library can’t take books in yet. Its keeper needs to connect a database first.' });
      const d = await posted(req, gifts.LIMIT); if (!d) return send(req, res, 413, { error: 'That book is too long for one volume.' }); if ((gave.get(who(req)) || 0) >= 5) return send(req, res, 429, { error: 'Thank you! Give the keeper a few minutes before the next one.' });
      const wrong = await gifts.give(d, sections()); if (wrong) return send(req, res, 400, { error: wrong }); gave.set(who(req), (gave.get(who(req)) || 0) + 1); return say({ ok: true });
    }
    if (p === '/api/keeper') {
      if (req.method !== 'POST') return send(req, res, 405, { error: 'Post it' }); if (!gifts.ready() || !gifts.key()) return send(req, res, 503, { error: gifts.ready() ? 'Set an OWNER_KEY of at least 8 characters for this site first.' : 'Connect a Redis database to this site first.' });
      if ((tried.get(who(req)) || 0) >= 10) return send(req, res, 429, { error: 'Too many wrong keys. Wait ten minutes.' }); const d = await posted(req, 4000); if (!d || !gifts.keeper(d.key)) { tried.set(who(req), (tried.get(who(req)) || 0) + 1); return send(req, res, 403, { error: 'That isn’t the key.' }); }
      const r = await gifts.keep(d.what, String(d.id)); return r ? say(r) : send(req, res, 404, { error: 'That one isn’t here any more.' });
    }
    const gift = p.match(/^\/api\/book\/(g[0-9a-f]{10})$/); if (gift) { const b = gifts.ready() && (await gifts.open(gift[1])); return b ? say(b) : send(req, res, 404, { error: 'That one isn’t on the shelf any more' }); }
    if (p === '/api/search') return say(search(q), DAY);
    if (p === '/api/by') return say({ books: by(q) }, DAY);
    if (p === '/api/ask') return say(ask(q), DAY);
    if (p === '/api/pick') return say(pick((u.searchParams.get('ids') || '').split(',').slice(0, 40).map(Number)), DAY);
    if (p === '/api/surprise') return say(surprise());
    if (p === '/api/world') return say(q.length < 3 ? [] : await world(q.toLowerCase()), DAY);
    const m = p.match(/^\/api\/book\/(\d+)$/), b = m && shelves().byId.get(+m[1]);
    if (b) { const text = await words(b.id); return text ? say({ ...brief(b), text }, EVER) : send(req, res, 502, { error: "This one's pages wouldn't open. Try again in a minute" }); }
    send(req, res, 404, { error: 'Not on any shelf' });
  } catch (e) { console.error(req.url, e.message); if (!res.headersSent) send(req, res, 502, { error: 'Something went wrong fetching that' }); }
}
