// a minute in the library, filmed as you watch: a list of shots, each with its own camera, words and goings-on
import * as THREE from 'three';
import { Person } from './people.js';
import { ALICE } from './alice.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = (u) => u * u * (3 - 2 * u), soft = (u) => u + (ease(u) - u) * 0.5, cut = (u) => Math.min(1, Math.max(0, u)), mix = (a, b, u) => a.clone().lerp(b, u);
const FADE = 0.32;

export function trailer(L) {
  const { scene, hall, stacks, me, eye, hold, dust, reader, cam } = L, chairs = hall.chairs, cast = [], $ = (s) => document.querySelector(s);
  const put = (name, look, x, z, yaw, o = {}) => { const p = new Person(scene, hall.M, { id: 'cast', name, look, p: [x, o.y || 0, z, yaw], mic: false, book: '', seat: o.seat ?? -1 }, chairs); cast.push(p); return p; };
  const clear = () => { for (const p of cast.splice(0)) p.gone(); hold.visible = false; dust.forEach((m) => (m.visible = false)); L.quit(); if (reader.shown) reader.close(); reader.el.style.cssText = 'transition:none;visibility:hidden;opacity:0'; $('#book').style.cssText = ''; };
  // the seat for the flying book: a chair on the right-hand side, halfway down
  const seat = chairs.reduce((b, c, i) => (c.x > 0 && Math.abs(c.z + 28) < Math.abs(chairs[b].z + 28) ? i : b), chairs.findIndex((c) => c.x > 0)), C = chairs[seat];
  const ALICE_AT = [25, 3, 124], KAFKA = { id: 5200, title: 'Metamorphosis', author: 'Franz Kafka', at: [1, 5, 38] }, DRACULA = { at: [1, 9, 64] };
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), open = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, -1.25, 0.12)), Z = V(0, 0, 1);
  let book, path, wren, talk;

  for (const f of [25, 1]) stacks.names(f);
  const SHOTS = [
    { len: 6, words: [[0.9, 5.4, 'Somewhere, a library stays open all night.']],
      cam: (u) => [mix(V(0.5, 0.75, -2.7), V(0, 1.75, -8), soft(u)), mix(V(0, 3.4, -40), V(0, 3.9, -60), u), 56] },
    { len: 6, words: [[0.6, 5.5, `${stacks.total.toLocaleString('en')} real books on its shelves.`]],
      cam: (u) => [mix(V(3.4, 1.9, -11), V(2.7, 5.5, -33), soft(u)), mix(V(-3.5, 3.2, -30), V(-0.5, 4.6, -66), ease(u)), 62] },
    { len: 7.4, words: [[0.5, 3.6, 'Pick any one up.'], [4.4, 7, 'It opens.']],
      start() { stacks.names(ALICE_AT[0]); book = stacks.spot(ALICE_AT); L.dress(book); hold.visible = false; },
      cam: (u, t) => { const s = book.at, w = ease(cut(t / 3)); return [mix(V(s.x - 1.35, s.y + 0.5, s.z - 1.5), V(s.x - 1.15, s.y + 0.22, s.z - 0.1), w), mix(V(s.x, s.y + 0.15, s.z + 0.3), V(s.x, s.y, s.z), w), 50]; },
      tick(t) {
        const b = book.b, out = ease(cut((t - 2.7) / 1.3)); hold.visible = t > 2.7; stacks.hide(ALICE_AT, t > 2.7);
        if (hold.visible) { const from = book.at.clone().sub(V(0, b.h / 2, 0)), to = L.look.clone().multiplyScalar(0.55).add(eye); to.y -= 0.13; const p = from.clone().addScaledVector(book.n, 0.3 * ease(cut((t - 2.7) / 0.6))).lerp(to, out); q0.setFromUnitVectors(Z, book.n); q1.copy(cam.quaternion).multiply(open); hold.matrix.compose(p, q0.slerp(q1, out), V(b.w, b.h, b.d)); hold.matrixWorldNeedsUpdate = true; }
        if (t > 3.8 && !reader.shown) { reader.page1("Alice's Adventures in Wonderland", 'Lewis Carroll', 'CHAPTER I. Down the Rabbit-Hole', ALICE); }
        if (reader.shown) { const k = ease(cut((t - 3.8) / 0.5)); reader.el.style.cssText = `transition:none;visibility:visible;opacity:${k}`; $('#book').style.cssText = `transition:none;scale:${0.86 + 0.1 * k + 0.02 * cut((t - 4.3) / 3)}`; }
      },
      end() { stacks.hide(ALICE_AT, false); } },
    { len: 7.6, words: [[0.5, 3.5, 'Forgot the title? Describe it to Orlin.'], [3.7, 5.6, '“A man who wakes up as a giant insect…”'], [5.7, 7.4, '“Ah. Metamorphosis.”']],
      cam: (u) => [mix(V(1.5, 1.95, -63.6), V(0.42, 1.86, -65.55), soft(u)), mix(V(0, 1.78, -68), V(0, 1.88, -68), u), 42] },
    { len: 8.6, words: [[0.5, 4, 'He sends a light to show you the way.'], [5.6, 8.3, 'Follow it.']],
      start() { me.p.set(3.4, 0, -37); L.guide(KAFKA); path = new THREE.CatmullRomCurve3([V(3.5, 1.75, -34), V(3.2, 1.75, -38.6), V(0, 1.8, -40.1), V(-3.1, 1.75, -41.6), V(-3.4, 1.7, -46), V(-3.1, 1.7, -53), V(-3.0, 1.7, -57.4), V(-4.9, 1.7, -59.7)], false, 'centripetal'); this.at = null; },
      cam(u, t, dt) { const p = path.getPointAt(ease(cut(t / 7.6)) * 0.7 + cut(t / 7.6) * 0.3), l = L.light(), k = this.at ? 1 - Math.exp(-dt * 5) : 1; me.p.set(p.x, 0, p.z); if (t > 6.4) me.p.set(-8, 0, -60); this.at ??= l.clone(); this.at.lerp(l, k); return [p, this.at, 62]; } },
    { len: 8, words: [[0.5, 4.2, 'Take a seat, and your book comes to you.']],
      start() {
        wren = put('Wren', [1, 4, 5, 3, 0, 0, 2, 5, 2, 6], C.x, C.z, C.yaw, { seat });
        book = stacks.spot([25, 6, 60]); L.dress(book); path = L.route(book, C); const hands = V(C.x - Math.sin(C.yaw) * 0.42, 1.0, C.z - Math.cos(C.yaw) * 0.42); path = new THREE.CatmullRomCurve3([...path.points.slice(-6, -1), hands], false, 'centripetal'); hold.visible = true; dust.forEach((m) => { m.visible = true; m.position.copy(path.points[0]); }); },
      cam: (u) => [mix(V(C.x - 4.3, 1.75, C.z - 2.9), V(C.x - 3.2, 1.6, C.z - 1.9), soft(u)), mix(V(C.x - 0.5, 1.75, C.z + 0.5), V(C.x - 0.1, 1.08, C.z + 0.1), ease(cut(u * 1.4))), 40],
      tick(t, dt) {
        const u = ease(cut((t - 0.2) / 4.9)), b = book.b, p = path.getPointAt(u), mid = Math.sin(u * Math.PI); p.y += Math.sin(L.time.value * 5) * 0.05 * mid; const there = u >= 1; if (there && !wren.book) { wren.book = 'Treasure Island'; wren.paint(); hold.visible = false; }
        q0.setFromUnitVectors(Z, book.n); q1.setFromEuler(new THREE.Euler(-0.6, C.yaw + 1.2, Math.sin(L.time.value * 3.1) * 0.3 * mid)); if (!there) { hold.matrix.compose(p, q0.slerp(q1, u), V(b.w, b.h, b.d)); hold.matrixWorldNeedsUpdate = true; }
        const k = there ? 0 : 1; dust[0].position.copy(p).y += b.h / 2; dust[0].material.opacity = 0.4 * k; for (let i = dust.length - 1; i; i--) { dust[i].position.lerp(dust[i - 1].position, 1 - Math.exp(-dt * 24)); dust[i].material.opacity = 0.5 * (1 - i / dust.length) * k; }
      } },
    { len: 7.4, words: [[0.5, 4.2, 'Bring friends. Walk up to anyone and talk.']],
      start() {
        const c = V(1.2, 0, -7.2), ring = [['Marguerite', [1, 6, 2, 0, 0, 0, 3, 0, 4, 1], 5.2], ['Ivo', [0, 1, 1, 2, 2, 0, 1, 2, 0, 2], 6.5]]; ring.forEach(([n, r, a]) => put(n, r, c.x + Math.cos(a) * 1.1, c.z + Math.sin(a) * 1.1, Math.atan2(Math.cos(a), Math.sin(a)), {}));
        const pip = put('Pip', [2, 2, 0, 4, 0, 3, 0, 1, 0, 1], -3.4, -7.6, -1.4); pip.goal = c.clone().add(V(-1.25, 0, 0.55)); talk = [[1.3, 0, 'Has anyone found the second volume?'], [3.6, 1, 'Third shelf, by the ladder.'], [5.2, 2, 'I’ll race you!']]; },
      cam: (u) => [mix(V(-1.9, 1.7, -3.4), V(-0.5, 1.65, -4.0), soft(u)), mix(V(0.5, 1.5, -7.3), V(1.0, 1.55, -7.3), u), 44],
      tick(t, dt) {
        const pip = cast[2], d = pip.goal.clone().sub(pip.to), l = d.length(), s = Math.min(l, dt * 1.7); if (l > 0.01) pip.to.addScaledVector(d, s / l); pip.toYaw = l > 0.25 ? Math.atan2(-d.x, -d.z) : -1.3;
        while (talk.length && t > talk[0][0]) { const [, i, w] = talk.shift(); cast.forEach((p) => { p.words = ''; p.loud = 0; p.paint(); }); cast[i].words = w; cast[i].paint(); cast[i].loud = 0.05; }
      } },
    { len: 9, title: 1.6, words: [],
      cam: (u) => [mix(V(0, 4.6, -19), V(0, 5.75, -4.2), 1 - (1 - u) ** 2), mix(V(0, 5, -60), V(0, 4.7, -50), u), 60] },
  ];
  const total = SHOTS.reduce((s, x) => s + x.len, 0), box = $('#film'), line = $('#f-line'), name = $('#f-name'), dark = $('#f-dark'); let n = -1, t = 0, all = 0;
  const begin = (i) => { SHOTS[n]?.end?.(); clear(); n = i; t = 0; SHOTS[n].start?.(); aim(0.001); stacks.rush = true; for (let k = 0; k < 30; k++) { stacks.t = k ? 1 : -1; stacks.tick(0.001, eye, L.look, null); } stacks.rush = false; };
  const tall = (f) => { const k = Math.max(1, 1.25 / cam.aspect); return Math.min(82, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(f) / 2) * k))); };
  function aim(dt) { const s = SHOTS[n], [p, at, fov] = s.cam(t / s.len, t, dt); eye.copy(p); const x = at.x - p.x, y = at.y - p.y, z = at.z - p.z; me.yaw = Math.atan2(-x, -z); me.pitch = Math.atan2(y, Math.hypot(x, z)); cam.fov = tall(fov); cam.updateProjectionMatrix(); cam.position.copy(eye); cam.rotation.set(me.pitch, me.yaw, 0); cam.updateMatrixWorld(); L.look.set(0, 0, -1).applyEuler(cam.rotation); }
  box.hidden = false; line.textContent = ''; dark.style.opacity = 1;
  return {
    total, get at() { return all; }, get shot() { return n; }, cast, walls: hall.walls,
    seek(to) { let i = 0, s = 0; while (i < SHOTS.length - 1 && s + SHOTS[i].len <= to) s += SHOTS[i++].len; begin(i); all = s; const f = 1 / 30; while (all + f <= to) { this.tick(f); L.lead(f); } this.tick(Math.max(0.0001, to - all)); },
    // false once it's over
    tick(dt) {
      if (n < 0) begin(0); t += dt; all += dt; if (t >= SHOTS[n].len) { if (n === SHOTS.length - 1) return false; const over = t - SHOTS[n].len; begin(n + 1); t = Math.min(over, 0.05); }
      const s = SHOTS[n]; aim(dt); s.tick?.(t, dt); for (const p of cast) p.tick(dt, eye);
      const first = n === 0 ? 1.6 : FADE, last = n === SHOTS.length - 1 ? 1.2 : FADE; dark.style.opacity = Math.max(1 - ease(cut(t / first)), 1 - ease(cut((s.len - t) / last))).toFixed(3);
      const w = s.words.find(([a, b]) => t >= a && t < b); if (w) { if (line.textContent !== w[2]) line.textContent = w[2]; const k = Math.min(ease(cut((t - w[0]) / 0.5)), ease(cut((w[1] - t) / 0.35))); line.style.opacity = k.toFixed(3); } else line.style.opacity = 0;
      name.style.opacity = s.title ? ease(cut((t - s.title) / 1.4)).toFixed(3) : 0; name.style.letterSpacing = s.title ? (0.02 + 0.03 * cut((t - s.title) / 7)).toFixed(4) + 'em' : ''; return true;
    },
    end() { SHOTS[n]?.end?.(); clear(); reader.el.style.cssText = ''; box.hidden = true; },
  };
}
