// the suggestion box. Kept in Redis when there is one (REDIS_URL), or in data/suggestions.jsonl on your own machine
import fs from 'node:fs';
import path from 'node:path';
import { once } from './wire.js';
const FILE = path.join(import.meta.dirname, '..', 'data', 'suggestions.jsonl'), KEY = 'midnight-stacks:suggestions';
export const clean = (s) => String(s ?? '').replace(/[^\P{C}\n]/gu, '').trim().slice(0, 1000);
export async function drop(text) {
  const line = JSON.stringify({ at: new Date().toISOString(), text });
  if (process.env.REDIS_URL) { await once(process.env.REDIS_URL, ['LPUSH', KEY, line], ['LTRIM', KEY, '0', '4999']); return true; }
  if (process.env.VERCEL) return false; await fs.promises.mkdir(path.dirname(FILE), { recursive: true }); await fs.promises.appendFile(FILE, line + '\n'); return true;
}
export async function open() {
  const l = process.env.REDIS_URL ? (await once(process.env.REDIS_URL, ['LRANGE', KEY, '0', '-1']))[0] : fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8').split('\n').filter(Boolean).reverse() : [];
  return l.map((x) => JSON.parse(x));
}
