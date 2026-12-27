// the whole library on one machine: npm start, then http://localhost:5173
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { desk, send } from './lib/desk.js';
import { live } from './lib/live.js';

const PUBLIC = path.join(import.meta.dirname, 'public'), PORT = +process.env.PORT || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.startsWith('/api/')) return desk(req, res);
    const file = path.join(PUBLIC, p === '/' ? 'index.html' : p); if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(req, res, 404, 'Not found', 'text/plain');
    send(req, res, 200, await fs.promises.readFile(file), TYPES[path.extname(file)] || 'application/octet-stream', 'no-cache');
  } catch (e) { console.error(req.url, e.message); if (!res.headersSent) send(req, res, 400, 'Bad request', 'text/plain'); }
});
live(server, '/api/live');
server.listen(PORT, () => console.log(`The library is open: http://localhost:${PORT}`));
