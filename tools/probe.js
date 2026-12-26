// for checking the hall by hand: await import('/probe.js') in the console, then go(x, y, z, yaw, pitch) or cost()
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
window.enter = async (name = 'Tester') => { document.querySelector('#g-name').value = name; document.querySelector('#g-in').click(); await wait(700); };
window.go = async (x, y, z, yaw, pitch) => {
  document.querySelector('#hint').className = 'off'; const m = lib.me; m.p.set(x, y, z); m.y = y; m.v.set(0, 0, 0); m.yaw = yaw; m.pitch = pitch;
  for (let i = 0; i < 16; i++) lib.step(0.05); await wait(500); for (let i = 0; i < 26; i++) lib.step(0.03); return cost();
};
window.cost = (n = 10) => {
  const g = lib.R.getContext(), px = new Uint8Array(4), stop = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
  lib.step(0.001); stop(); const t = performance.now(); for (let i = 0; i < n; i++) lib.step(0.004); stop(); const ms = (performance.now() - t) / n;
  lib.R.info.autoReset = false; lib.R.info.reset(); lib.step(0.001); const { calls, triangles } = lib.R.info.render; lib.R.info.autoReset = true;
  return `${ms.toFixed(1)} ms, ${calls} calls, ${triangles} triangles, ${innerWidth}x${innerHeight} at ${lib.R.getPixelRatio()}`;
};

// anywhere you can stand, is any of you inside something? walks at random, hard, for n steps
window.stumble = (n = 60000) => {
  const m = lib.me, W = lib.hall.walls, bad = [], seen = new Set(); let a = 0; const inside = () => W.find(([x0, x1, z0, z1, y0, y1]) => m.p.y + 1.5 > y0 && m.p.y + 0.35 < y1 && m.p.x > x0 + 0.02 && m.p.x < x1 - 0.02 && m.p.z > z0 + 0.02 && m.p.z < z1 - 0.02);
  for (let i = 0; i < n; i++) { if (i % 1500 === 0) { m.p.set(i % 3000 ? 0.0 : 8.2, i % 3000 ? 0 : 5.2, i % 3000 ? -2.6 - ((i / 3000) % 7) * 0.1 : -5 - ((i / 1500) % 50)); } if (i % 40 === 0) a += (Math.random() - 0.5) * 2.6; m.yaw = a; lib.keys.add('KeyW'); lib.keys.add('ShiftLeft'); lib.walk(0.033); const w = inside(); if (w || Math.abs(m.p.x) > 11.6 || m.p.z > 0.1 || m.p.z < -75) bad.push([...m.p.toArray().map((v) => +v.toFixed(2)), w]); seen.add([Math.round(m.p.x), Math.round(m.p.z), m.p.y > 2.6].join()); }
  lib.keys.clear(); return { bad: bad.length, first: bad.slice(0, 3), places: seen.size, up: [...seen].filter((s) => s.endsWith('true')).length };
};
// can you really follow the light to a book? walks the trail with feet that obey the walls
window.follow = (n = 40) => {
  const m = lib.me, S = lib.stacks, lost = []; let done = 0;
  for (let i = 0; i < n; i++) {
    const f = Math.floor(Math.random() * S.counts.length); if (!S.counts[f]) continue; const at = [f, 0, 0]; if (i % 4 === 0) { m.p.set(0, 0, -2.5); }
    const s0 = m.p.toArray().map((v) => +v.toFixed(1)); lib.guide({ at, title: 'x', author: '' }); const { P } = lib.trail; let ok = true;
    for (let k = 1; k < P.length - 1 && ok; k++) { let t = 0; const gap = () => Math.hypot(P[k].x - m.p.x, P[k].z - m.p.z); while (gap() > 0.7 && t++ < 1200) { m.yaw = Math.atan2(m.p.x - P[k].x, m.p.z - P[k].z); lib.keys.add('KeyW'); lib.walk(0.033); } if (gap() > 0.7) { ok = false; lost.push({ from: s0, book: P.at(-1).toArray().map((v) => +v.toFixed(1)), stuck: m.p.toArray().map((v) => +v.toFixed(1)), going: P[k].toArray().map((v) => +v.toFixed(1)) }); } }
    lib.keys.clear(); const d = m.p.distanceTo(P.at(-1)); if (ok && d < 5.5) done++; else if (ok) lost.push({ from: s0, far: +d.toFixed(1), at: m.p.toArray().map((v) => +v.toFixed(1)), book: P.at(-1).toArray().map((v) => +v.toFixed(1)) });
  }
  return { done, lost: lost.length, first: lost.slice(0, 5) };
};

// hold still and look from anywhere: shot(from x, y, z, at x, y, z)
window.shot = (x, y, z, tx, ty, tz) => { lib.R.setAnimationLoop(null); const c = lib.cam; lib.step(0.001); c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(); document.querySelector('#hud').style.opacity = 0; lib.post ? lib.post.render(lib.scene, c) : lib.R.render(lib.scene, c); };
// every section: is the place you land clear, on the right floor, and looking at the right case?
window.landings = () => lib.stacks.sections.map((s) => { const t = lib.arrive(s), m = lib.me; m.p.set(t.x, t.y, t.z); m.y = t.y; m.yaw = t.yaw; m.pitch = 0; m.v.set(0, 0, 0); lib.keys.clear(); lib.walk(0.03); const moved = Math.hypot(m.p.x - t.x, m.p.z - t.z), d = { x: -Math.sin(t.yaw), y: 0, z: -Math.cos(t.yaw) }, o = { x: t.x, y: t.y + 1.62, z: t.z }; let own = null; for (const [dy, a] of [[0, 0], [0.06, 0.05], [-0.06, -0.05], [0.12, 0.12], [0, -0.12], [0, 0.2], [0, -0.2]]) { const k = lib.stacks.pick(o, { x: -Math.sin(t.yaw + a), y: dy, z: -Math.cos(t.yaw + a) }, 4.5); if (k) { own = lib.stacks.own[k.f.id]; break; } } return { s: s.name, ok: moved < 0.02 && Math.abs(m.p.y - t.y) < 0.01 && own === s.name, moved: +moved.toFixed(2), own }; });
const any = (n) => { const L = []; while (L.length < n) { const f = Math.floor(Math.random() * lib.stacks.counts.length), rows = lib.stacks.lay({ ...lib.FACES[f] }); const row = Math.floor(Math.random() * rows.length); if (rows[row].length) L.push([f, row, Math.floor(Math.random() * rows[row].length)]); } return L; };
// teleporting to one book: do you land in the clear, with that very book under your eye?
window.besides = (n = 300) => { const bad = []; for (const at of any(n)) { const t = lib.arrive({ at }), s = lib.stacks.spot(at), m = lib.me; if (t.pitch === undefined) { bad.push(['nowhere', at]); continue; } m.p.set(t.x, t.y, t.z); m.y = t.y; m.v.set(0, 0, 0); m.glide = 0; lib.keys.clear(); lib.walk(0.03); const c = Math.cos(t.pitch), k = lib.stacks.pick({ x: t.x, y: t.y + 1.62, z: t.z }, { x: -Math.sin(t.yaw) * c, y: Math.sin(t.pitch), z: -Math.cos(t.yaw) * c }); if (Math.hypot(m.p.x - t.x, m.p.z - t.z) > 0.02 || !k || k.f.id !== at[0] || k.row !== at[1] || Math.abs(k.col - at[2]) > (s.b.lean ? 2 : 0)) bad.push([at, k && [k.f.id, k.row, k.col], t]); } return { n, bad: bad.length, first: bad.slice(0, 4) }; };
// does a flying book ever go through something? every route is checked against the real shapes in the hall
window.flights = (n = 40) => { const T = lib.THREE, ray = new T.Raycaster(), solid = []; lib.scene.traverse((o) => { if (o.isMesh && !o.material.transparent && !lib.stacks.far.includes(o) && ![...lib.stacks.live.values()].includes(o) && o !== lib.hold) solid.push(o); }); const bad = []; let longest = 0; for (const at of any(n)) { const c = Math.floor(Math.random() * lib.hall.chairs.length), path = lib.route(lib.stacks.spot(at), lib.hall.chairs[c]), L = path.getLength(), N = Math.ceil(L / 0.5); longest = Math.max(longest, L); let a = path.getPointAt(0.3 / L); for (let i = 1; i <= N; i++) { const b = path.getPointAt(Math.max(0.35 / L, i / N)), d = b.clone().sub(a), len = d.length(); if (len > 0.01) { ray.set(a, d.normalize()); ray.far = len; const h = ray.intersectObjects(solid, false)[0]; if (h) { bad.push({ at, chair: c, hit: h.point.toArray().map((v) => +v.toFixed(2)), mat: h.object.material.name || h.object.material.color?.getHexString() }); break; } } a = b; } } return { n, longest: +longest.toFixed(1), bad: bad.length, first: bad.slice(0, 6) }; };
