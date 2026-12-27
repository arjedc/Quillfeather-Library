// the little bit of Redis we need: say something on a channel, and hear what the others say on it
import net from 'node:net';
import tls from 'node:tls';

const pack = (...a) => `*${a.length}\r\n` + a.map((s) => `$${Buffer.byteLength(s)}\r\n${s}\r\n`).join('');
// one reply off the front of the buffer: [value, bytes used], or null if it hasn't all come yet
function read(b, i = 0) {
  const e = b.indexOf('\r\n', i); if (e < 0) return null; const k = b[i], s = b.toString('utf8', i + 1, e); let j = e + 2;
  if (k === 43 || k === 45 || k === 58) return [s, j]; const n = +s; if (n < 0) return [null, j];
  if (k === 36) return b.length < j + n + 2 ? null : [b.toString('utf8', j, j + n), j + n + 2];
  const l = []; for (let q = 0; q < n; q++) { const r = read(b, j); if (!r) return null; l.push(r[0]); j = r[1]; } return [l, j];
}
// ask something and wait for the answers, on a line of its own
export function once(url, ...asks) {
  const u = new URL(url), port = +u.port || 6379, host = u.hostname, pass = decodeURIComponent(u.password), user = decodeURIComponent(u.username), all = pass ? [user ? ['AUTH', user, pass] : ['AUTH', pass], ...asks] : asks;
  return new Promise((done, fail) => {
    const s = u.protocol === 'rediss:' ? tls.connect({ host, port, servername: host }) : net.connect({ host, port }), got = []; let b = Buffer.alloc(0); s.setTimeout(8000, () => s.destroy(new Error('no answer')));
    s.on(u.protocol === 'rediss:' ? 'secureConnect' : 'connect', () => s.write(all.map((a) => pack(...a)).join(''))); s.on('error', fail);
    s.on('data', (d) => { b = Buffer.concat([b, d]); for (let r; b.length && (r = read(b)); ) { if (b[0] === 45) { s.destroy(); fail(new Error(r[0])); return; } b = b.subarray(r[1]); got.push(r[0]); } if (got.length >= all.length) { s.end(); done(pass ? got.slice(1) : got); } });
    s.on('close', () => fail(new Error('hung up')));
  });
}
export function wire(url, channel, hear, ready) {
  const u = new URL(url), port = +u.port || 6379, host = u.hostname, pass = decodeURIComponent(u.password), user = decodeURIComponent(u.username); let out = null;
  const dial = (first, got, up) => {
    let wait = 500; const go = () => {
      const s = u.protocol === 'rediss:' ? tls.connect({ host, port, servername: host }) : net.connect({ host, port }); let b = Buffer.alloc(0);
      s.setKeepAlive(true, 15000); s.setNoDelay(true); s.unref?.();
      s.on(u.protocol === 'rediss:' ? 'secureConnect' : 'connect', () => { wait = 500; if (pass) s.write(user ? pack('AUTH', user, pass) : pack('AUTH', pass)); if (first) s.write(first); up(s); });
      s.on('data', (d) => { b = Buffer.concat([b, d]); for (let r; b.length && (r = read(b)); ) { b = b.subarray(r[1]); got(r[0]); } });
      s.on('error', (e) => console.error('redis', e.message)); s.on('close', () => { up(null); setTimeout(go, (wait = Math.min(15000, wait * 2))).unref?.(); });
    }; go();
  };
  dial('', () => {}, (s) => { out = s; });
  dial(pack('SUBSCRIBE', channel), (r) => { if (!Array.isArray(r)) return; if (r[0] === 'subscribe') setTimeout(ready, 100); else if (r[0] === 'message') { let m; try { m = JSON.parse(r[2]); } catch { return; } hear(m); } }, () => {});
  return (m) => { if (out?.writable) out.write(pack('PUBLISH', channel, JSON.stringify(m))); };
}
