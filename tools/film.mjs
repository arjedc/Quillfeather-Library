// films the trailer, one picture at a time, so it comes out smooth on any computer.
//   node tools/film.mjs out.mp4 [fps] [w] [h]      the whole thing (needs Chrome, and FFMPEG set to an ffmpeg with libx264)
//   node tools/film.mjs stills folder [every] [w] [h]   one picture every so many seconds
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const stills = process.argv[2] === 'stills', a = process.argv.slice(stills ? 3 : 2), out = a[0], every = +(a[1] || (stills ? 2 : 30)), W = +(a[2] || 1920), H = +(a[3] || 1080), from = +(process.env.FROM || 0), to = +(process.env.TO || 1e9);
const port = 9300 + (process.pid % 500), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
const chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--force-device-scale-factor=1', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
const nap = (ms) => new Promise((r) => setTimeout(r, ms)); let page;
for (let i = 0; i < 60 && !page; i++) { await nap(250); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let id = 0, caught = null; await new Promise((r) => (ws.onopen = r));
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Page.screencastFrame') { ws.send(JSON.stringify({ id: ++id + 1e6, method: 'Page.screencastFrameAck', params: { sessionId: m.params.sessionId } })); caught?.(m.params); } else if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type)) console.log(m.params.type, m.params.args.map((x) => x.value).join(' ').slice(0, 300)); };
const say = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = (await say('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const shoot = async (type = 'jpeg') => Buffer.from((await say('Page.captureScreenshot', { format: type, quality: 96, optimizeForSpeed: true })).result.data, 'base64');
try {
  await say('Runtime.enable'); await say('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const site = process.env.SITE || 'http://localhost:5173'; await say('Page.navigate', { url: site }); await nap(1500); await run("localStorage.setItem('stacks.detail', 'full')"); await say('Page.navigate', { url: site });
  for (let i = 0; i < 240; i++) { await nap(500); if (await run("!!window.lib && !document.querySelector('#g-in').disabled").catch(() => false)) break; }
  const total = await run("lib.R.setAnimationLoop(null); lib.level = 0; document.querySelector('#shade').style.display = 'none'; document.querySelector('#f-skip').style.display = 'none'; document.querySelector('#gate').style.display = 'none'; lib.playFilm(); lib.film.total");
  const gpu = await run("(() => { const g = lib.R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL); })()"); console.log('length', total.toFixed(1), 's on', gpu);
  const paint = (js) => run(`new Promise((r) => requestAnimationFrame(() => { ${js}; requestAnimationFrame(() => r(1)); }))`);
  if (stills) { fs.mkdirSync(out, { recursive: true }); for (let t = from + every / 2; t < Math.min(to, total); t += every) { await run(`lib.film.seek(${t})`); await paint('lib.step(0.001)'); fs.writeFileSync(path.join(out, t.toFixed(1).padStart(5, '0') + '.jpg'), await shoot()); } }
  else {
    const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(every), '-i', '-', ...(process.env.SOUND ? ['-i', process.env.SOUND, '-c:a', 'copy', '-shortest'] : []), '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((r) => ff.on('close', r));
    // Chrome's own feed of what's on screen: far quicker than asking for a screenshot each time
    let last = null, missed = 0; await say('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: W, maxHeight: H, everyNthFrame: 1 }); await nap(400);
    const frame = async (js) => { const t = Date.now() / 1000, got = new Promise((r) => { caught = (f) => { if (f.metadata.timestamp >= t) r(Buffer.from(f.data, 'base64')); }; }); await paint(js); const b = await Promise.race([got, nap(1500)]); caught = null; if (b) last = b; else missed++; return last; };
    if (from) await run(`lib.film.seek(${from})`); const frames = Math.floor((Math.min(to, total) - from) * every) - 1, began = Date.now();
    for (let i = 0; i < frames; i++) { if (!ff.stdin.write(await frame(`lib.step(${1 / every})`))) await new Promise((r) => ff.stdin.once('drain', r)); if (i % 200 === 0) console.log(i, '/', frames, ((Date.now() - began) / (i + 1)).toFixed(0), 'ms each'); }
    ff.stdin.end(); console.log('finished', await done, 'missed', missed);
  }
} finally { await say('Browser.close'); await nap(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
