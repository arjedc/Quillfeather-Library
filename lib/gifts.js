// books people give the library. Each waits out of sight until the keeper has looked at it.
// Kept in Redis when there is one (REDIS_URL), or in data/gifts/ on your own machine
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { once } from './wire.js';

const DIR = path.join(import.meta.dirname, '..', 'data', 'gifts'), LIST = 'midnight-stacks:gifts', PAGES = 'midnight-stacks:gift:', url = () => process.env.REDIS_URL, FULL = 200;
export const LIMIT = 4_200_000, RIGHTS = ['I wrote it', 'The author said yes', 'It’s out of copyright'];
const line = (s, n) => String(s ?? '').replace(/[\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n), okId = (id) => /^g[0-9a-f]{10}$/.test(id);
export const ready = () => !!url() || !process.env.VERCEL;

async function all() {
  if (url()) return (await once(url(), ['HVALS', LIST]))[0].map((x) => JSON.parse(x));
  if (!fs.existsSync(DIR)) return []; return fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')));
}
const card = async (g) => { if (url()) await once(url(), ['HSET', LIST, g.id, JSON.stringify(g)]); else fs.writeFileSync(path.join(DIR, g.id + '.json'), JSON.stringify(g)); };
let shelf = null, read = 0;
const fresh = async () => { if (!shelf || Date.now() - read > 20000) { shelf = await all(); read = Date.now(); } return shelf; };
// what everyone sees: only the ones let in
export const shown = async () => (await fresh()).filter((g) => g.state === 'in').sort((a, b) => b.in - a.in).map(({ id, title, author, section, by }) => ({ id, title, author, section, by }));
export async function pages(id) {
  if (!okId(id)) return null; let z; if (url()) z = (await once(url(), ['GET', PAGES + id]))[0]; else { const f = path.join(DIR, id + '.gz'); z = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; }
  return z && zlib.gunzipSync(Buffer.from(z, 'base64'), { maxOutputLength: 12e6 }).toString('utf8');
}
export async function open(id) { const g = (await fresh()).find((x) => x.id === id && x.state === 'in'); return g ? { title: g.title, author: g.author, by: g.by, text: await pages(id) } : null; }

// take a book in. Says what's wrong with it, or null
export async function give(d, sections) {
  const g = { id: 'g' + crypto.randomBytes(5).toString('hex'), title: line(d.title, 140), author: line(d.author, 80), section: line(d.section, 60), by: line(d.by, 30) || 'A reader', rights: RIGHTS[d.rights], state: 'waiting', at: Date.now() };
  if (!g.title || !g.author) return 'It needs a title and an author.'; if (!g.rights) return 'Say why it’s free to share.'; if (!sections.includes(g.section)) return 'Pick a section for it.';
  let text; try { text = zlib.gunzipSync(Buffer.from(String(d.text), 'base64'), { maxOutputLength: 8e6 }).toString('utf8'); } catch { return 'The pages didn’t arrive in one piece. Try again.'; }
  text = text.replace(/\r/g, '').replace(/[^\P{C}\n\t]/gu, '').trim(); if (text.length < 200) return 'There’s hardly anything in it.'; g.size = text.length; const z = zlib.gzipSync(text, { level: 9 }).toString('base64');
  if ((await all()).filter((x) => x.state === 'waiting').length >= FULL) return 'The keeper has a very tall pile already. Try again in a few days.';
  if (url()) await once(url(), ['SET', PAGES + g.id, z]); else { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, g.id + '.gz'), z); } await card(g); shelf = null; return null;
}

// ---------------------------------------------------------------- the keeper
const LOCAL = path.join(import.meta.dirname, '..', 'data', 'keeper-key.txt');
// OWNER_KEY on a host. At home one is made up the first time it's needed
export function key() {
  if ((process.env.OWNER_KEY || '').length >= 8) return process.env.OWNER_KEY; if (process.env.VERCEL) return null;
  if (!fs.existsSync(LOCAL)) { fs.mkdirSync(path.dirname(LOCAL), { recursive: true }); fs.writeFileSync(LOCAL, crypto.randomBytes(12).toString('hex')); } return fs.readFileSync(LOCAL, 'utf8').trim();
}
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
export const keeper = (k) => { const own = key(); return !!own && same(String(k ?? ''), own); };
export async function keep(what, id) {
  const l = await all(); if (what === 'list') return { books: l.sort((a, b) => b.at - a.at) }; const g = l.find((x) => x.id === id); if (!g) return null;
  if (what === 'read') return { text: await pages(id) }; shelf = null;
  if (what === 'yes') { await card({ ...g, state: 'in', in: Date.now() }); return { ok: true }; } if (what === 'wait') { await card({ ...g, state: 'waiting' }); return { ok: true }; }
  if (what === 'no') { if (url()) await once(url(), ['HDEL', LIST, id], ['DEL', PAGES + id]); else for (const e of ['.json', '.gz']) fs.rmSync(path.join(DIR, id + e), { force: true }); return { ok: true }; } return null;
}
