// what the hall sounds like: rain on the windows, candles, a page turning, somebody at a piano. All real recordings,
// credited in the README. Nothing is fetched until you're inside
import { keep } from './reader.js';
const LOOPS = { rain: 40, fire: 22 };
export class Sound {
  constructor() { this.mode = keep.get('sound') ?? 2; this.buf = {}; } // 2: everything, 1: no music, 0: silence
  wake() {
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()), g = (to, v) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.all = g(c.destination, this.mode ? 1 : 0); this.rain = g(this.all, 0); this.fire = g(this.all, 0); this.music = g(this.all, 0);
    for (const n of ['rain', 'fire', 'page']) fetch(`/sound/${n}.m4a`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((b) => c.decodeAudioData(b)).then((b) => {
      this.buf[n] = b; if (!LOOPS[n]) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = 0.2 + LOOPS[n]; s.connect(this[n]); s.start(0, 0.2 + Math.random() * 10);
    }).catch(() => {});
    // an iPhone lets only a tap start sound, and a phone that's been asleep needs waking again
    addEventListener('pointerdown', () => { if (c.state !== 'running') c.resume().catch(() => {}); if (this.tune?.paused && this.want) this.tune.play().catch(() => {}); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend().catch(() => {}); else c.resume().catch(() => {}); });
  }
  // one long piece at a time, played as it arrives
  play(name, loop) {
    if (!this.ctx) return; if (!this.tune) { this.tune = new Audio(); this.tune.preload = 'auto'; this.ctx.createMediaElementSource(this.tune).connect(this.music); }
    if (this.name === name) return; this.name = name; this.tune.src = `/sound/${name}.m4a`; this.tune.loop = !!loop; this.want = true; if (this.mode === 2) this.tune.play().catch(() => {});
  }
  stop() { this.want = false; this.name = ''; this.tune?.pause(); }
  set(mode) { this.mode = mode; keep.set('sound', mode); if (!this.ctx) return; this.all.gain.setTargetAtTime(mode ? 1 : 0, this.ctx.currentTime, 0.12); if (!this.tune) return; if (mode === 2 && this.want) this.tune.play().catch(() => {}); else this.tune.pause(); }
  page() { const b = this.buf.page; if (!b || !this.mode) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = 0.5; s.connect(g).connect(this.all); s.start(); }
  // rain is louder by the windows, candles by the tables, and the piano steps back when somebody speaks
  tick(eye, talking, film) {
    if (!this.ctx || (this.n = (this.n || 0) + 1) % 6) return; const t = this.ctx.currentTime, out = Math.min(1, Math.abs(eye.x) / 11), up = Math.min(1, Math.max(0, (eye.y - 2) / 5));
    this.rain.gain.setTargetAtTime(film ? 0 : 0.1 + out * 0.12 + up * 0.14, t, 0.4); this.fire.gain.setTargetAtTime(film ? 0 : 0.55 * (1 - out * 0.6), t, 0.4); this.music.gain.setTargetAtTime(film ? 0.8 : talking ? 0.07 : 0.24, t, talking ? 0.25 : 0.9);
  }
}
