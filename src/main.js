import * as THREE from 'three';
import { Post } from './post.js';
import { build, STAIR } from './hall.js';
import { Stacks } from './books.js';
import { Reader, keep } from './reader.js';
import { Voice } from './voice.js';
import { Person, DOWN } from './people.js';
import { LOOK, AT, fit as fits, some } from '../lib/look.js';
import { Librarian } from './librarian.js';
import { trailer } from './trailer.js';
import { Sound } from './sound.js';
import { Mark } from './mark.js';
import { sideways } from './sideways.js';
import { unpack, pack, Wrong } from './gifts.js';
import { time, small, wish, wisp as wispLight, jobs } from './surfaces.js';
import { ALCOVES, FACES, RESTRICTED, BAY, END, APSE, FLOOR2 } from './layout.js';

const $ = (s) => document.querySelector(s), room = new URLSearchParams(location.search).get('room') || '';
const h = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
const asked = fetch('/shelves/hall.json').then((r) => (r.ok ? r.json() : Promise.reject())); asked.catch(() => {});
const shut = (line, button) => { $('#g-line').textContent = line; $('#g-in').textContent = button; };
// a laptop can have a mouse and a touchscreen: go by whichever was used last
let touch = matchMedia('(pointer: coarse)').matches; const hands = (t) => { touch = t; document.body.classList.toggle('touch', t); }; hands(touch); sideways();
addEventListener('pointerdown', (e) => { if ((e.pointerType === 'touch') !== touch) hands(e.pointerType === 'touch'); }, true);
$('#g-detail').value = wish; $('#g-detail').onchange = (e) => { try { localStorage.setItem('stacks.detail', e.target.value); } catch {} location.reload(); };
await Promise.race([document.fonts.load('40px "IM Fell English"').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);

const stats = { at: {} }, mark = (n) => (stats.at[n] = Math.round(performance.now())); mark('fonts');
let R;
try { R = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: small, powerPreference: 'high-performance' }); } catch { shut("This browser can't draw 3D. Try another one, or turn on hardware acceleration.", "Can't open the doors"); throw new Error('no webgl'); }
// phones take the graphics away when they run short of memory. Come back lighter, standing in the same place
$('#view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); R.setAnimationLoop(null); const n = +(session('lost') || 0) + 1; session('lost', n); if (n > 1) try { localStorage.setItem('stacks.detail', 'light'); } catch {} if (me?.inside) session('back', JSON.stringify([me.p.x, me.p.y, me.p.z, me.yaw])); if (n > 3) { $('#gate').classList.remove('gone'); $('#gate').inert = false; $('#g-in').disabled = true; shut('This device ran out of graphics memory. Close some other tabs and reload.', 'Reload to try again'); return; } setTimeout(() => location.reload(), 600); });
function session(k, v) { try { if (v === undefined) return sessionStorage.getItem('stacks.' + k); if (v === null) sessionStorage.removeItem('stacks.' + k); else sessionStorage.setItem('stacks.' + k, v); } catch { return null; } }
const rest = () => new Promise((done) => setTimeout(done)); let me; await rest();
// nearest first, so what's hidden behind it never has to be lit
R.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || Math.round((a.z - b.z) * 60) || a.material.id - b.material.id || a.id - b.id);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060b); scene.fog = new THREE.FogExp2(0x0b0d18, 0.0125);
const cam = new THREE.PerspectiveCamera(66, 1, 0.06, 130); cam.rotation.order = 'YXZ';
{ // what brass and polished stone have to reflect: warm lamps low, blue windows high
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(1, 12, 8), put = (c, k, x, y, z, r, sx = 1) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(r * sx, r, r); s.add(m); };
  s.background = new THREE.Color(0x0d0a0a); for (let i = 0; i < 9; i++) { const a = i * 0.7; put(0xff9a45, 9, Math.cos(a) * 9, 1.5 + (i % 3) * 1.6, Math.sin(a) * 9, 0.5); } for (let i = 0; i < 6; i++) put(0x5f86d8, 3, (i % 2 ? 1 : -1) * 9, 7, (i - 3) * 4, 1.5, 0.2);
  const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, 0.03).texture; scene.environmentIntensity = 0.5; p.dispose();
}
mark('scene'); const hall = build(scene); mark('hall'); await rest(); const stacks = new Stacks(scene, hall), orlin = new Librarian(scene, hall.M, hall.desk); hall.walls.push([-0.45, 0.45, orlin.at.z - 0.42, orlin.at.z + 0.42, 0, 3]);
R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
mark('orlin'); await stacks.open(asked).catch(() => { $('#g-in').textContent = "The library isn't answering. Reload to try again"; throw new Error('no hall'); });
$('#g-line').textContent = `A public library, open all night. All ${stacks.total.toLocaleString()} books on the shelves can be read, and people near you can hear you talk.`;

const post = small || !Post.ok(R) ? null : new Post(R);
// steps down when a device struggles: [sharpness, edge smoothing, how far real books reach]
const LEVELS = small ? [[1.5, 0, 7], [1.25, 0, 7], [1, 0, 6], [0.8, 0, 5], [0.65, 0, 5]] : [[1.5, 4, 13], [1.25, 4, 13], [1, 4, 12], [1, 2, 11], [1, 0, 10], [0.85, 0, 9], [0.72, 0, 8], [0.6, 0, 7]].filter(([s, a], i, l) => !i || s < devicePixelRatio || a !== l[i - 1][1]);
let level = 0, ratio = 1, close = false, still = 0; // close: stopped at a shelf, where small print matters more than anything
const fit = () => { const w = innerWidth, hh = innerHeight, [sharp0, smooth, reach] = LEVELS[level], sharp = close ? Math.max(1.25, sharp0) : sharp0; ratio = Math.min(devicePixelRatio * Math.min(1, sharp), sharp, Math.sqrt(3.2e6 / (w * hh))); stacks.reach = reach; post?.smooth(smooth); R.setPixelRatio(ratio); R.setSize(w, hh, false); post?.size(Math.round(w * ratio), Math.round(hh * ratio)); cam.aspect = w / hh; cam.fov = w < hh ? 78 : 66; cam.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();

// ---------------------------------------------------------------- you
me = { p: new THREE.Vector3(0, 0, -2.4), v: new THREE.Vector3(), yaw: 0, pitch: 0.06, y: 0, step: 0, inside: false, seat: -1, glide: 0, hop: 0, up: 0, low: 0 }; const eye = new THREE.Vector3(), look = new THREE.Vector3(), EYE = 1.62, FAT = 0.27;
let film = null, mirror = null, wearing = fits(keep.get('look'), Math.floor(Math.random() * 1e9)); const keys = new Set(), stick = { x: 0, y: 0 };
const busy = () => reader.shown || flying || mirror || document.activeElement?.matches('input, select, textarea');
function walk(dt) {
  let x = 0, z = 0; if (!busy()) { x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x; z = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick.y; }
  if (me.seat >= 0) { if (Math.hypot(x, z) > 0.4) stand(); else { const c = hall.chairs[me.seat]; me.v.set(0, 0, 0); settle(dt, c.x + Math.sin(c.yaw) * 0.02, EYE - DOWN, c.z + Math.cos(c.yaw) * 0.02); return; } }
  const l = Math.hypot(x, z), down = keys.has('KeyC') || crouch, sp = (down ? 1.5 : keys.has('ShiftLeft') || keys.has('ShiftRight') || l > 0.98 && touch ? 5.4 : 3.1) * Math.min(1, l) / (l || 1), s = Math.sin(me.yaw), c = Math.cos(me.yaw), k = 1 - Math.exp(-dt * 9);
  me.v.x += ((x * c + z * s) * sp - me.v.x) * k; me.v.z += ((z * c - x * s) * sp - me.v.z) * k;
  if (me.up || me.hop) { me.up -= 11 * dt; me.hop = Math.max(0, me.hop + me.up * dt); if (!me.hop) me.up = 0; } me.low += ((down ? 1 : 0) - me.low) * (1 - Math.exp(-dt * 11));
  const n = Math.max(1, Math.ceil(Math.hypot(me.v.x, me.v.z) * dt / 0.12));
  for (let i = 0; i < n; i++) { me.p.x += me.v.x * dt / n; me.p.z += me.v.z * dt / n; push(); me.p.y = hall.floorAt(me.p.x, me.p.z, me.p.y); }
  me.y += (me.p.y - me.y) * (1 - Math.exp(-dt * 14)); const v = Math.hypot(me.v.x, me.v.z); me.step += v * dt * 2.05;
  settle(dt, me.p.x, me.y + EYE + me.hop - me.low * 0.78 + (calm ? 0 : Math.sin(me.step * 2) * 0.018 * Math.min(1, v / 3)), me.p.z);
}
// getting in and out of a chair takes a moment
function settle(dt, x, y, z) {
  if (me.glide <= 0) { eye.set(x, y, z); return; } me.glide -= dt; const k = 1 - Math.exp(-dt * 8); eye.x += (x - eye.x) * k; eye.y += (y - eye.y) * k; eye.z += (z - eye.z) * k;
  if (me.seat >= 0) { const d = hall.chairs[me.seat].yaw - me.yaw; me.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k; me.pitch += (-0.05 - me.pitch) * k; }
}
let crouch = false; const jump = () => { if (me.inside && me.seat < 0 && !busy() && !me.hop && !me.up) { squat(false); me.up = 3.5; } }, squat = (on) => { crouch = on; $('#b-down').setAttribute('aria-pressed', on); };
const free = (n) => n !== me.seat && ![...people.values()].some((p) => p.seat === hall.chairs[n]);
function sit(n, now) {
  if (!free(n)) return; const c = hall.chairs[n]; me.seat = n; squat(false); me.hop = me.up = me.low = 0; me.p.set(c.x, 0, c.z); me.y = 0; me.v.set(0, 0, 0); me.glide = now ? 0 : 1; if (now) { me.yaw = c.yaw; me.pitch = -0.05; } document.body.classList.add('seated'); tell({ t: 'sit', n }); send(true);
  hint(touch ? 'Search for a book and it will fly to you. Walk to get up' : 'Search for a book and it will fly to you. Press any walking key to get up', 6);
}
function stand() {
  if (me.seat < 0) return; const c = hall.chairs[me.seat]; me.seat = -1; me.p.set(c.x + Math.sin(c.yaw) * 0.62, 0, c.z + Math.cos(c.yaw) * 0.62); push(); me.glide = 0.6; document.body.classList.remove('seated'); tell({ t: 'sit', n: -1 }); send(true);
  if (coming && !coming.back) { coming.back = true; hint('You got up, so your book is going back to its shelf', 5); }
}
// the free chair you're looking at
function chairAt(v) { if (me.seat >= 0 || me.p.y > 1) return -1; let best = -1, near = 2.5; hall.chairs.forEach((c, n) => { const x = c.x - eye.x, y = 0.62 - eye.y, z = c.z - eye.z, d = Math.hypot(x, z); if (d < near && (x * v.x + y * v.y + z * v.z) / Math.hypot(x, y, z) > 0.94 && free(n)) { near = d; best = n; } }); return best; }
function push() { for (const [x0, x1, z0, z1, y0, y1] of hall.walls) { if (me.p.y + 1.5 < y0 || me.p.y + 0.35 > y1) continue; const cx = Math.min(x1, Math.max(x0, me.p.x)), cz = Math.min(z1, Math.max(z0, me.p.z)), dx = me.p.x - cx, dz = me.p.z - cz, d = Math.hypot(dx, dz); if (d >= FAT) continue; if (d > 1e-4) { me.p.x = cx + dx / d * FAT; me.p.z = cz + dz / d * FAT; } else { const o = [me.p.x - x0, x1 - me.p.x, me.p.z - z0, z1 - me.p.z], i = o.indexOf(Math.min(...o)); if (i === 0) me.p.x = x0 - FAT; else if (i === 1) me.p.x = x1 + FAT; else if (i === 2) me.p.z = z0 - FAT; else me.p.z = z1 + FAT; } } }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const turn = (dx, dy, k) => { me.yaw -= dx * k; me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - dy * k)); };
const view = $('#view'); let drag = null, moved = 0, over = null; const aim = new THREE.Vector3();
// without the mouse captured, whatever's under the pointer is what you're looking at
view.addEventListener('pointermove', (e) => { over = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; if (over && touch && !e.buttons) hands(false); }); view.addEventListener('pointerleave', () => (over = null));
const ray = (x, y) => new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(cam).sub(eye).normalize(), free2 = () => !touch && !locked() && over && !drag;
// a click on the hall takes hold of the mouse first. Only with it held does a click pick anything up, unless this
// browser never lets go of it
let refused = document.body.requestPointerLock ? 0 : 9, held = 0; document.addEventListener('pointerlockchange', () => { if (locked()) { refused = 0; held = performance.now(); } }); document.addEventListener('pointerlockerror', () => refused++); const loner = () => !touch && refused < 4;
const locked = () => document.pointerLockElement === view, lock = () => { if (!touch && !film) { over = null; try { view.requestPointerLock()?.catch?.(() => {}); } catch {} } };
addEventListener('mousemove', (e) => { if (locked()) turn(Math.max(-120, Math.min(120, e.movementX)), Math.max(-120, Math.min(120, e.movementY)), 0.0021); });
view.addEventListener('pointerdown', (e) => { if (!me.inside && !mirror) return; document.activeElement?.blur?.(); if (locked()) { if (e.button === 0 && performance.now() - held > 350) take(); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; moved = 0; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', (e) => { if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (mirror) { mirror.spin += dx * 0.011; return; } turn(dx, dy, touch ? 0.0052 : 0.0034); });
view.addEventListener('pointerup', (e) => { if (drag?.id !== e.pointerId) return; const d = drag; drag = null; if (moved > 9 || mirror) return; if (touch) { const v = ray(d.sx, d.sy), p = stacks.pick(eye, v, 6); if (p) { if (tapped && tapped.key === p.key) take(); else { tapped = p; clearTimeout(untap); untap = setTimeout(() => (tapped = null), 5000); } } else { tapped = null; const o = orlin.at.clone().setY(1.6).sub(eye), far = o.length(); const n = chairAt(v); if (far < 5.5 && o.normalize().dot(v) > 0.955) panel('ask'); else if (n >= 0) sit(n); } } else if (sel && !loner()) take(); else { panel(null); lock(); } }); view.addEventListener('pointercancel', () => (drag = null));
let tapped = null, untap;
$('#tip').addEventListener('click', () => take());
const st = $('#stick'); { let id = null; const mv = (e) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 62) / 46, y = (e.clientY - r.top - 62) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; st.firstChild.style.translate = `${x * 37}px ${y * 37}px`; }; st.onpointerdown = (e) => { id = e.pointerId; st.setPointerCapture(id); mv(e); }; st.onpointermove = (e) => { if (e.pointerId === id) mv(e); }; st.onpointerup = st.onpointercancel = () => { id = null; stick.x = stick.y = 0; st.firstChild.style.translate = ''; }; }
addEventListener('keydown', (e) => {
  if (mirror && e.key === 'Escape') { panel(null); return; } if (!me.inside) return; const typing = document.activeElement?.matches('input, select, textarea');
  if (e.key === 'Escape' && !reader.shown) { panel(null); chat(false); document.activeElement?.blur?.(); return; } if (typing || reader.shown || e.ctrlKey || e.metaKey || e.altKey) return;
  keys.add(e.code); if (e.repeat) return; if (e.code === 'KeyE') take(); else if (e.code === 'KeyF') { e.preventDefault(); panel('find'); } else if (e.code === 'KeyG') panel('ask'); else if (e.code === 'Space') jump(); else if (e.code === 'KeyX') { if (me.seat >= 0) stand(); else { const n = chairAt(aim); if (n >= 0) sit(n); } } else if (e.code === 'KeyB') { e.preventDefault(); panel('box'); } else if (e.code === 'KeyL') panel('wear'); else if (e.code === 'KeyM') mic(); else if (e.code === 'KeyP') panel('who'); else if (e.key === 'Enter' || e.code === 'KeyT') { e.preventDefault(); chat(true); } if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

// ---------------------------------------------------------------- books in and out of the hand
const sound = new Sound(), reader = new Reader({ turn: () => sound.page(), open(t) { sound.page(); document.body.classList.add('reading'); if (locked()) document.exitPointerLock(); keys.clear(); tell({ t: 'me', mic: voice.on, book: t }); }, close() { document.body.classList.remove('reading'); tell({ t: 'me', mic: voice.on, book: '' }); if (coming?.held) { coming.held = false; coming.back = true; } if (flying) { flying.back = true; flying.t = 0; } } });
let flying = null, sel = null, coming = null;
const hold = new THREE.Mesh(stacks.geo.clone(), stacks.mat); { hold.geometry.setAttribute('bind', new THREE.BufferAttribute(new Float32Array(hold.geometry.attributes.position.count), 1)); hold.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(hold.geometry.attributes.position.count * 3), 3)); hold.material = stacks.mat.clone(); hold.material.vertexColors = true; hold.material.onBeforeCompile = stacks.mat.onBeforeCompile; hold.material.customProgramCacheKey = stacks.mat.customProgramCacheKey; } hold.visible = false; hold.matrixAutoUpdate = false; scene.add(hold);
// from: a shelf nearby, or straight down out of the dark when you've asked the catalogue
function dress(s) { const b = s.b; hold.geometry.attributes.bind.array.fill(b.style); hold.geometry.attributes.bind.needsUpdate = true; const c = hold.geometry.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, s.color.r, s.color.g, s.color.b); c.needsUpdate = true; }
function fetchBook(id, title, author, at, summoned) {
  if (flying || coming || reader.shown) return; panel(null); const s = stacks.spot(at), b = s.b; dress(s);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.n); let from = s.at.clone().sub(new THREE.Vector3(0, b.h / 2, 0)); if (summoned && from.distanceTo(eye) > 6) from = eye.clone().addScaledVector(look, 7).add(new THREE.Vector3(1.6, 3.2, 0));
  flying = { t: 0, from, q, size: new THREE.Vector3(b.w, b.h, b.d), len: summoned ? 1.1 : 0.62 }; hold.visible = true; setTimeout(() => reader.gutenberg(id, title, author), flying.len * 860);
}
const tq = new THREE.Quaternion(), tp = new THREE.Vector3(), flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, -1.25, 0.12));
function fly(dt) { const f = flying; if (!f) return; f.t += dt / (f.back ? 0.45 : f.len); let u = Math.min(1, f.t); u = u * u * (3 - 2 * u); if (f.back) u = 1 - u; tp.copy(look).multiplyScalar(0.55).add(eye).y -= 0.13; tq.copy(cam.quaternion).multiply(flat); const p = f.from.clone().lerp(tp, u); p.y += Math.sin(u * Math.PI) * 0.12; hold.matrix.compose(p, f.q.clone().slerp(tq, u), f.size); if (f.back && f.t >= 1) { flying = null; hold.visible = false; } }
// sitting down, you're waited on: the book leaves its shelf, comes out through the arch, along the hall and down over the table
function route(s, c) {
  const up = s.f.upper, tx = s.f.x < 0 ? -1 : 1, sx = c.x < 0 ? -1 : 1, az = ALCOVES[s.f.alcove].z, H = up ? FLOOR2 + 1.75 : 2.05, P = [], add = (x, y, z) => P.push(new THREE.Vector3(x, y, z)), dir = Math.sign(c.z - az) || 1, run = Math.min(3, Math.abs(c.z - az) / 2);
  const out = s.at.clone().addScaledVector(s.n, 0.45); P.push(s.at.clone(), out); add(s.f.nx ? tx * 8.6 : out.x, (out.y + H) / 2, s.f.nx ? (out.z + az) / 2 : (out.z + az) / 2); add(tx * 7.2, H, az); add(tx * 5.2, H, az); add(tx * 3.3, up ? 5 : 2.6, az + dir * Math.min(1.4, run)); if (run > 1.5) add(tx * 2.4, 3.1, az + dir * run); add(-sx * 3.9, 3, c.z - dir * Math.min(2.4, run + 0.6)); add(-sx * 3.1, 2.7, c.z - dir * 0.7); add(-sx * 1.1, 2.1, c.z); add(sx * 0.35, 1.5, c.z);
  return new THREE.CatmullRomCurve3(P, false, 'centripetal');
}
const DUST = 18, dust = Array.from({ length: DUST }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: 0xffc777, opacity: 0.5 * (1 - i / DUST) })); m.scale.setScalar(i ? 0.2 * (1 - i / (DUST + 3)) : 0.75); m.visible = false; scene.add(m); return m; });
function bring(b) {
  if (coming && !coming.back) { hint('One at a time. Your book is on the way', 4); return; } if (flying || reader.shown || me.seat < 0) return; panel(null); lock(); const s = stacks.spot(b.at); dress(s); fetch('/api/book/' + b.id).catch(() => {});
  const path = route(s, hall.chairs[me.seat]), len = Math.min(7, Math.max(3, path.getLength() / 7)); coming = { t: 0, len, path, b, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.n), size: new THREE.Vector3(s.b.w, s.b.h, s.b.d) }; dust.forEach((m) => { m.visible = true; m.position.copy(s.at); }); hold.visible = true;
  hint(`Your book is on the way: “${b.title.length > 60 ? b.title.slice(0, 58) + '…' : b.title}”`, len);
}
const cp = new THREE.Vector3(), cq = new THREE.Quaternion(), roll = new THREE.Quaternion(), up1 = new THREE.Vector3(0, 0, 1);
function deliver(dt) {
  const f = coming; if (!f) return; if (!f.held) f.t += (f.back ? -dt * 1.5 : dt) / f.len; if (f.back && f.t <= 0) { coming = null; hold.visible = false; dust.forEach((m) => (m.visible = false)); return; }
  const t = Math.min(1, f.t), u = t * t * (3 - 2 * t), near = Math.max(0, (u - 0.9) / 0.1), w = near * near * (3 - 2 * near); f.path.getPointAt(u, cp); tp.copy(look).multiplyScalar(0.55).add(eye).y -= 0.13; tq.copy(cam.quaternion).multiply(flat);
  const mid = Math.sin(u * Math.PI); cp.y += Math.sin(time.value * 5) * 0.05 * mid; cp.lerp(tp, f.back && me.seat < 0 ? 0 : w); cq.copy(f.q).multiply(roll.setFromAxisAngle(up1, Math.sin(time.value * 3.1) * 0.35 * mid)).slerp(tq, f.back && me.seat < 0 ? 0 : w); hold.matrix.compose(cp, cq, f.size); hold.matrixWorldNeedsUpdate = true;
  const k = f.held ? 0 : 1 - w; dust[0].position.copy(cp).y += f.size.y / 2; dust[0].material.opacity = 0.4 * k; for (let i = DUST - 1; i; i--) { dust[i].position.lerp(dust[i - 1].position, 1 - Math.exp(-dt * 24)); dust[i].material.opacity = 0.5 * (1 - i / DUST) * k; }
  if (!f.back && !f.held && f.t >= 1) { f.held = true; panel(null); reader.gutenberg(f.b.id, f.b.title, f.b.author); }
}
function take() { if (busy()) return; if (me.seat >= 0 && !sel) { panel('find'); return; } const chair = chairAt(aim); const d = me.p.distanceTo(new THREE.Vector3(hall.desk.x, 0, hall.desk.z)); if (sel) { const b = stacks.data(sel); if (b) { fetchBook(b[0], b[1], b[2], [sel.f.id, sel.row, sel.col]); tapped = null; } } else if (d < 4.2) panel('ask'); else if (chair >= 0) sit(chair); }

// ---------------------------------------------------------------- panels
function panel(id) { for (const p of document.querySelectorAll('.panel')) p.classList.toggle('on', p.id === id && !p.classList.contains('on')); const on = id && $('#' + id).classList.contains('on'); if (!(on && id === 'wear')) undress(); if (on) { if (locked()) document.exitPointerLock(); keys.clear(); if (id === 'ask') { if (!$('#ask').classList.contains('telling')) greet(); } else if (id === 'find') { news().then(() => { if ($('#q').value.trim().length < 2) suggest(); }); $('#q').focus(); $('#q').select(); } else if (id === 'box') { if (!touch) $('#b-text').focus(); } else if (id === 'wear') wardrobe(); else if (id === 'who') list(); } else if (document.activeElement?.closest?.('.panel')) document.activeElement.blur(); }
document.querySelectorAll('.panel .x').forEach((b) => (b.onclick = () => panel(null)));
$('#b-find').onclick = () => panel('find'); $('#b-ask').onclick = () => panel('ask'); $('#a-one').onclick = () => panel('find'); $('#b-who').onclick = () => panel('who'); $('#b-chat').onclick = () => chat(true); $('#b-mic').onclick = () => mic(); $('#b-idea').onclick = () => panel('box'); $('#b-wear').onclick = $('#g-wear').onclick = () => panel('wear'); $('#b-up').onclick = jump; $('#b-down').onclick = () => squat(!crouch);
const HEARD = ['Sound off', 'No music', 'Sound on'], heard = () => { $('#b-sound').querySelector('span').textContent = HEARD[sound.mode]; $('#b-sound').dataset.mode = sound.mode; }; heard(); $('#b-sound').onclick = () => { sound.set((sound.mode + 2) % 3); heard(); };
// the suggestion box
$('#b-form').onsubmit = async (e) => {
  e.preventDefault(); const text = $('#b-text').value.trim(), say = $('#b-say'), b = $('#b-post'); if (text.length < 3) { say.textContent = 'Write a few words first.'; return; } b.disabled = true; say.textContent = 'Posting…';
  try { const r = await fetch('/api/suggest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }), d = await r.json().catch(() => ({}));
    if (r.ok) { $('#b-text').value = ''; say.textContent = 'Thank you. It’s in the box.'; }
    else if (d.nobox) say.replaceChildren('The box here isn’t connected yet. ', h('a', { textContent: 'Post it on GitHub instead', target: '_blank', rel: 'noopener', href: REPO + '/issues/new?title=' + encodeURIComponent('Suggestion: ' + text.slice(0, 60)) + '&body=' + encodeURIComponent(text) }), ' (you’ll need an account, and anyone can read it there).');
    else say.textContent = d.error || 'That didn’t post. Try again in a moment.';
  } catch { say.textContent = 'That didn’t post. Check your connection and try again.'; } b.disabled = false;
};
const REPO = 'https://github.com/arjedc/Quillfeather-Library';
// ---------------------------------------------------------------- what you're wearing, seen from in front, on the rug by the door
const STAGE = new THREE.Vector3(1.2, 0, -7.2);
const chosen = () => { keep.set('look', wearing); if (card) card.look = wearing; mirror?.p.wear(wearing); };
let told = null; const bodies = () => [...$('#g-body div').children].forEach((b, i) => b.setAttribute('aria-pressed', wearing[AT.body] === i));
$('#g-body div').append(...LOOK[AT.body][2].map((n, i) => h('button', { type: 'button', textContent: n, onclick: () => { wearing = wearing.with(AT.body, i); chosen(); bodies(); } }))); bodies();
const show = () => { chosen(); bodies(); clearTimeout(told); told = setTimeout(() => tell({ t: 'look', look: wearing }), 350); for (const g of $('#w-all').children) { const k = AT[g.dataset.k]; g.hidden = (g.dataset.k === 'legs' && !wearing[AT.outfit]) || (g.dataset.k === 'tint' && wearing[AT.hair] === 7 && !wearing[AT.beard]); [...g.lastChild.children].forEach((b, i) => b.setAttribute('aria-pressed', wearing[k] === i)); } };
const css = (c) => '#' + c.toString(16).padStart(6, '0');
$('#w-all').append(...['body', 'outfit', 'colour', 'legs', 'scarf', 'hat', 'hair', 'tint', 'beard', 'skin'].map((k) => { const [, name, names, hues] = LOOK[AT[k]], f = h('fieldset', {}, h('legend', { textContent: name }), h('div', { className: hues ? 'hues' : 'cuts' }, ...names.map((n, i) => { const b = h('button', { type: 'button', textContent: hues ? '' : n, title: n, ariaLabel: n, onclick: () => { wearing = wearing.with(AT[k], i); show(); } }); if (hues) { if (k === 'scarf' && !i) b.className = 'none'; else b.style.background = css(hues[i]); } return b; }))); f.dataset.k = k; return f; }));
$('#w-any').onclick = () => { wearing = some(Math.random() * 1e9); show(); }; $('#w-ok').onclick = () => { panel(null); if (me.inside) lock(); };
function wardrobe() { mirror = { p: new Person(scene, hall.M, { id: 'mirror', name: '', look: wearing, p: [STAGE.x, 0, STAGE.z, Math.PI], seat: -1 }, hall.chairs), spin: 0.35, turn: 0, up: me.pitch, yaw: me.yaw }; document.body.classList.add('dressing'); show(); $('#w-all').scrollTop = 0; }
function undress() { if (!mirror) return; mirror.p.gone(); me.pitch = mirror.up; me.yaw = mirror.yaw; mirror = null; document.body.classList.remove('dressing'); for (const q of people.values()) q.o.visible = true; cam.clearViewOffset(); fit(); }
function reflect(dt) {
  const m = mirror, w = innerWidth, H = innerHeight, r = $('#wear').getBoundingClientRect(), low = r.width > w * 0.8, room = low ? (H - r.height) / H : 1, d = low ? 3.1 / room : 4.6; m.turn += (m.spin - m.turn) * (1 - Math.exp(-dt * 10)); m.p.yaw = m.p.toYaw = Math.PI + m.turn; const look1 = m.p.hat ? 1.08 : 1.0;
  eye.set(STAGE.x, 1.25, STAGE.z + Math.min(6.6, d)); me.yaw = 0; me.pitch = Math.atan2(look1 - eye.y, eye.z - STAGE.z); cam.fov = 40; cam.aspect = w / H; cam.setViewOffset(w, H, low ? 0 : r.width / 2, low ? r.height / 2 : 0, w, H); m.p.tick(dt, eye); for (const q of people.values()) q.o.visible = Math.hypot(q.at.x - STAGE.x, q.at.z - STAGE.z) > 6 || q.at.z < STAGE.z - 2.5;
}

// ---------------------------------------------------------------- books readers have given, and giving one
let given = [], parcel = null;
const news = () => fetch('/api/gifts').then((r) => r.json()).then((r) => { given = (r.books || []).map((b) => { const s = stacks.sections.find((x) => x.name === b.section) || stacks.sections[0], f = s.faces[0]; return { ...b, at: [f, 5, stacks.lay(FACES[f])[5].length >> 1] }; }); }).catch(() => {}); 
const gift = (b) => h('div', { className: 'hit' }, h('b', { textContent: b.title }), h('span', { textContent: `${b.author} · ${b.section}` }), h('i', { textContent: 'Given by ' + b.by }), h('div', {}, h('button', { className: 'sit-only', textContent: 'Bring it to me', onclick: () => bring(b) }), h('button', { className: 'stand-only', textContent: 'Read now', onclick: () => fetchBook(b.id, b.title, b.author, b.at, true) })));
const giving = () => h('button', { className: 'wide', textContent: 'Give the library a book', onclick: () => panel('give') });
$('#v-file').onchange = async (e) => {
  const f = e.target.files[0], say = $('#v-say'); parcel = null; if (!f) return; $('#v-name').textContent = f.name; say.textContent = 'Opening it…';
  try { const b = await unpack(f); parcel = b.text; $('#v-title').value = b.title; $('#v-author').value = b.author; say.textContent = `About ${Math.max(1, Math.round(b.text.length / 1800)).toLocaleString()} pages. It begins “${b.text.slice(0, 110).replace(/\s+/g, ' ').trim()}…”`; } catch (x) { say.textContent = x instanceof Wrong ? x.message : 'That file wouldn’t open. Give us an EPUB or a plain text file.'; }
};
$('#v-form').onsubmit = async (e) => {
  e.preventDefault(); const say = $('#v-say'), b = $('#v-post'); if (!parcel) { say.textContent = 'Choose a file that opens first.'; return; } b.disabled = true; say.textContent = 'Handing it over…';
  try {
    const text = await pack(parcel); if (text.length > 4.1e6) throw new Wrong('That book is too long for one volume.');
    const r = await fetch('/api/gift', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: $('#v-title').value, author: $('#v-author').value, section: $('#v-section').value, rights: +$('#v-rights').value, by: $('#v-by').value, text }) }), d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Wrong(d.error || 'That didn’t go through. Try again in a moment.'); $('#v-form').reset(); parcel = null; $('#v-name').textContent = 'Choose an EPUB or text file'; say.textContent = 'Thank you. It’s waiting for the keeper, and it’ll be in the catalogue once they’ve let it in.';
  } catch (x) { say.textContent = x instanceof Wrong ? x.message : 'That didn’t go through. Check your connection and try again.'; } b.disabled = false;
};
$('#v-section').append(...stacks.sections.map((s) => s.name).sort().map((n) => h('option', { textContent: n }))); news();
let turnNo = 0, later, before;
// books worth knowing about, by number on our shelves. The last lot are too new to give away, but can be borrowed
const PICKS = {
  'Famous': [345, 84, 1661, 1342, 11, 64317, 1513, 1184, 2554, 514, 1727, 2701], 'Self-help': [4507, 2680, 2274, 59844, 74878, 45109, 368, 132, 58585, 205, 20203, 1232],
  'Magic': [55, 16, 12753, 708, 65910, 8599, 2591, 67090, 169, 325, 62, 236], 'Scary': [43, 68283, 174, 8492, 5200, 36, 345, 84], 'Mystery': [863, 69087, 1661, 2554, 1184], 'Love': [1342, 1260, 768, 1513, 514, 45], 'Filipino': [6737, 10676, 12814, 11028, 10771],
};
const MODERN = [['OL82563W', "Harry Potter and the Philosopher's Stone", 'J. K. Rowling'], ['OL27482W', 'The Hobbit', 'J. R. R. Tolkien'], ['OL27513W', 'The Fellowship of the Ring', 'J. R. R. Tolkien'], ['OL492658W', 'The Lightning Thief', 'Rick Riordan'], ['OL5735363W', 'The Hunger Games', 'Suzanne Collins'], ['OL5720023W', 'Twilight', 'Stephenie Meyer'], ['OL257943W', 'A Game of Thrones', 'George R. R. Martin'], ['OL3140822W', 'To Kill a Mockingbird', 'Harper Lee'], ['OL76837W', 'The Da Vinci Code', 'Dan Brown'], ['OL16444438W', 'The Fault in Our Stars', 'John Green'], ['OL2629977W', 'The 7 Habits of Highly Effective People', 'Stephen R. Covey'], ['OL1063267W', 'How to Win Friends and Influence People', 'Dale Carnegie'], ['OL527464W', 'Think and Grow Rich', 'Napoleon Hill'], ['OL2010879W', 'Rich Dad, Poor Dad', 'Robert Kiyosaki'], ['OL5727686W', 'The Power of Now', 'Eckhart Tolle']];
let aisle = 'Famous'; const picked = new Map();
function suggest() {
  const list = h('section'), tabs = h('div', { className: 'cuts picks' }, ...[...Object.keys(PICKS), 'Modern'].map((n) => h('button', { type: 'button', textContent: n, onclick: () => { aisle = n; fill(); } })));
  const fill = async () => {
    const mine = aisle; [...tabs.children].forEach((b) => b.setAttribute('aria-pressed', b.textContent === mine));
    if (mine === 'Modern') { list.replaceChildren(h('p', { textContent: 'These are still in copyright, so we can’t keep them here. Open Library lends them free with an account. Some have a waiting list.' }), ...MODERN.map(([k, t, a]) => h('div', { className: 'hit' }, h('b', { textContent: t }), h('span', { textContent: a }), h('div', {}, h('a', { textContent: 'Borrow at Open Library', href: 'https://openlibrary.org/works/' + k, target: '_blank', rel: 'noopener' }))))); return; }
    if (!picked.has(mine)) { list.replaceChildren(h('p', { textContent: 'Looking…' })); try { picked.set(mine, await ask('/api/pick?ids=' + PICKS[mine])); } catch { if (aisle === mine) list.replaceChildren(h('p', { textContent: "The catalogue didn't answer. Try again in a moment." })); return; } }
    if (aisle === mine) list.replaceChildren(...picked.get(mine).map(hit));
  };
  $('#found').replaceChildren(h('p', { textContent: 'Search by title or by author, or start with one of these.' }), tabs, list, ...(given.length ? [h('h3', { textContent: 'Given by readers' }), ...given.slice(0, 12).map(gift)] : []), giving()); fill();
}
const ask = async (url, signal) => { const r = await fetch(url, { signal }); if (!r.ok) throw new Error('no answer'); return r.json(); };
// one book in a list, with the ways to get to it
const hit = (b) => h('div', { className: 'hit' }, h('b', { textContent: b.title }), h('button', { className: 'by', title: 'Everything by ' + b.author, textContent: b.author, onclick: () => shelf(b.author) }), h('span', { textContent: (b.lang === 'en' ? '' : ' · ' + tongue(b.lang)) + (b.group ? ' · ' + b.group : '') }), h('div', {}, h('button', { className: 'sit-only', textContent: 'Bring it to me', onclick: () => bring(b) }), h('button', { textContent: 'Take me there', onclick: () => whisk(b) }), h('button', { textContent: 'Show me the way', onclick: () => guide(b) }), h('button', { className: 'stand-only', textContent: 'Read now', onclick: () => fetchBook(b.id, b.title, b.author, b.at, true) })));
const fresh = () => { before?.abort(); before = new AbortController(); return [++turnNo, before.signal]; };
// everything we have by one person
async function shelf(name) {
  if (!$('#find').classList.contains('on')) panel('find'); clearTimeout(later); $('#q').value = name; const [n, signal] = fresh(), box = $('#found'); box.replaceChildren(h('p', { textContent: 'Looking…' })); box.scrollTop = 0;
  try { const { books } = await ask('/api/by?q=' + encodeURIComponent(name), signal); if (n !== turnNo) return; box.replaceChildren(h('h3', { textContent: `${books.length === 200 ? 'The first 200 books' : books.length === 1 ? 'One book' : books.length + ' books'} by ${name}` }), ...books.map(hit)); } catch { if (n === turnNo) box.replaceChildren(h('p', { textContent: "The catalogue didn't answer. Try again in a moment." })); }
}
async function seek() {
  const q = $('#q').value.trim(), [n, signal] = fresh(), box = $('#found'); if (q.length < 2) return suggest();
  const far = h('section'), near = h('section', {}, h('p', { textContent: 'Looking…' })); box.replaceChildren(near, far); box.scrollTop = 0;
  try {
    const r = await ask('/api/search?q=' + encodeURIComponent(q), signal); if (n !== turnNo) return;
    near.replaceChildren(...(r.meant ? [h('p', { textContent: `Nothing for “${q}”. Showing “${r.meant}”.` })] : []), ...(r.authors.length ? [h('h3', { textContent: 'Authors' }), ...r.authors.map((a) => h('button', { className: 'hit plain', onclick: () => shelf(a.name) }, h('em', { textContent: a.count === 1 ? '1 book' : a.count + ' books' }), h('b', { textContent: a.name })))] : []), h('h3', { textContent: r.books.length ? 'On our shelves' : 'Not on our shelves' }), ...r.books.map(hit));
    { const w = q.toLowerCase().split(/\s+/), l = given.filter((b) => w.every((x) => (b.title + ' ' + b.author).toLowerCase().includes(x))); if (l.length) near.prepend(h('h3', { textContent: 'Given by readers' }), ...l.map(gift)); }
    if (!r.books.length) near.append(h('button', { className: 'wide', textContent: 'Describe it to Orlin instead', onclick: () => { panel('ask'); $('#d').value = q; tellOrlin(); } }));
  } catch { if (n === turnNo) near.replaceChildren(h('p', { textContent: "The catalogue didn't answer. Try again in a moment." })); }
  if (q.length < 3 || n !== turnNo) return; far.replaceChildren(h('h3', { textContent: 'Held elsewhere' }), h('p', { textContent: 'Asking other libraries…' })); await new Promise((r) => setTimeout(r, 600)); if (n !== turnNo) return;
  try { const r = await ask('/api/world?q=' + encodeURIComponent(q), signal); if (n !== turnNo) return; const ok = r.filter((b) => b.scan || b.loan); far.replaceChildren(h('h3', { textContent: 'Held elsewhere' }), ...(ok.length ? ok.map((b) => h('div', { className: 'hit' }, h('b', { textContent: b.title }), h('span', { textContent: b.author + (b.year ? ', ' + b.year : '') }), h('div', {}, b.scan ? h('button', { textContent: 'Read the scan', onclick: () => { panel(null); reader.scan(b.scan, b.title, b.author); } }) : h('a', { textContent: 'Borrow at Open Library', href: 'https://openlibrary.org' + b.key, target: '_blank', rel: 'noopener' })))) : [h('p', { textContent: 'Nothing free to read or borrow.' })])); } catch { if (n === turnNo) far.replaceChildren(h('h3', { textContent: 'Held elsewhere' }), h('p', { textContent: "Other libraries aren't answering right now." })); }
}
const names = new Intl.DisplayNames(['en'], { type: 'language' }), tongue = (l) => l.split('; ').map((x) => { try { return names.of(x); } catch { return x; } }).join(', ');
$('#q').addEventListener('input', () => { clearTimeout(later); later = setTimeout(seek, 280); }); $('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(later); seek(); if (touch) e.target.blur(); } });

// ---------------------------------------------------------------- the librarian, who can point or simply send you
const HELLO = ['Good evening. Where would you like to be?', 'Ah, a reader. I can light the way, or save your feet entirely.', 'Everything is where it should be, for once. What are you after?', 'Mind the third stair. Now, which shelves?'];
const floorOf = (s) => (ALCOVES[s.alcoves[0]].upper ? 1 : 0);
function greet() {
  $('#a-line').textContent = `“${HELLO[Math.floor(Math.random() * HELLO.length)]}”`; if ($('#sections').children.length > 1) return;
  for (const up of [0, 1]) $('#sections').append(h('h3', { textContent: up ? 'Up in the gallery' : 'On the ground floor' }), ...stacks.sections.filter((s) => floorOf(s) === up).sort((a, b) => a.name.localeCompare(b.name)).map((s) => h('div', { className: 'hit' }, h('em', { textContent: s.count.toLocaleString() }), h('b', { textContent: s.name }), h('span', { textContent: s.about }), h('div', {}, h('button', { textContent: 'Take me there', onclick: () => whisk(s) }), h('button', { textContent: 'Show me the way', onclick: () => guide({ at: [s.faces[0], 5, stacks.lay(FACES[s.faces[0]])[5].length >> 1], title: s.name, section: true }) })))));
}
// tell him what it's about and he'll think of something
let thought = 0; const TRY = ['something scary at sea', 'a funny story about a dog', 'a knight who fights windmills', 'pirates and treasure for children', 'a detective in London', 'time travel'];
$('#ideas').append(...TRY.map((t) => h('button', { type: 'button', textContent: t, onclick: () => { $('#d').value = t; tellOrlin(); } })), h('button', { type: 'button', textContent: 'Surprise me', onclick: () => tellOrlin(true) }));
const orlinSays = (t) => { $('#a-line').textContent = `“${t}”`; };
async function tellOrlin(any) {
  const q = $('#d').value.trim(), n = ++thought, box = $('#told'); if (any !== true && q.length < 3) { box.replaceChildren(); $('#ask').classList.remove('telling'); return; }
  if (any === true) $('#d').value = ''; $('#ask').classList.add('telling'); orlinSays('Let me think…'); const back = h('button', { className: 'wide', textContent: 'Back to the sections', onclick: () => { $('#d').value = ''; tellOrlin(); greet(); } });
  try {
    if (any === true) { const b = await ask('/api/surprise'); if (n !== thought) return; orlinSays('Close your eyes. This one.'); box.replaceChildren(hit(b), h('button', { className: 'wide', textContent: 'Another', onclick: () => tellOrlin(true) }), back); return; }
    const r = await ask('/api/ask?q=' + encodeURIComponent(q)); if (n !== thought) return; const most = r.books[0]?.why.length || 0;
    orlinSays(!r.books.length ? "I can't place that one. Try a few plain words: who is in it, where it happens, how it feels." : most < r.words.length && r.words.length > 1 ? 'Nothing has all of that, but one of these may be it.' : 'I know just the shelf. One of these, I think.');
    box.replaceChildren(...r.books.map((b) => { const e = hit(b); if (r.words.length > 1) e.insertBefore(h('i', { textContent: 'Because you said ' + b.why.join(', ') }), e.lastChild); return e; }), back); box.scrollTop = 0;
  } catch { if (n === thought) { orlinSays('Forgive me, my mind wandered. Ask me again in a moment.'); box.replaceChildren(back); } }
}
$('#tell').onsubmit = (e) => { e.preventDefault(); if (touch) $('#d').blur(); tellOrlin(); };
// a spot of clear floor in front of a section's first case, looking at it
const open = (x, z, y) => !hall.walls.some(([x0, x1, z0, z1, y0, y1]) => y + 1.5 >= y0 && y + 0.35 <= y1 && x > x0 - 0.32 && x < x1 + 0.32 && z > z0 - 0.32 && z < z1 + 0.32) && ![...people.values()].some((p) => Math.hypot(p.to.x - x, p.to.z - z) < 0.6 && Math.abs(p.to.y - y) < 1);
// the same for one book: right in front of it, eyes on it
function beside(b) {
  const { f, at, n } = stacks.spot(b.at), y = f.upper ? FLOOR2 : 0, side = f.nx === 0; let best = null, cost = 1e9;
  for (const d of [1.5, 1.8, 2.1, 2.4]) for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) { const x = at.x + n.x * d + (side ? o : 0), z = at.z + n.z * d + (side ? 0 : o), c = Math.abs(d - (at.y - y > 2.6 ? 2.1 : 1.8)) + Math.abs(o); if (c < cost && open(x, z, y) && Math.abs(hall.floorAt(x, z, y) - y) < 0.1) { cost = c; best = { x, z }; } }
  if (!best) return null; const dx = best.x - at.x, dz = best.z - at.z; return { ...best, y, yaw: Math.atan2(dx, dz), pitch: Math.atan2(at.y - y - EYE, Math.hypot(dx, dz)) };
}
function arrive(s) {
  if (s.who) { const q = s.who.to; for (const r of [1.4, 1.9, 1, 2.6]) for (let i = 0; i < 12; i++) { const a = s.who.toYaw + Math.PI + i * (i % 2 ? 1 : -1) * 0.27, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; if (open(x, z, q.y) && Math.abs(hall.floorAt(x, z, q.y) - q.y) < 0.4) return { x, y: hall.floorAt(x, z, q.y), z, yaw: Math.atan2(x - q.x, z - q.z) }; } return { x: q.x, y: q.y, z: q.z, yaw: 0 }; }
  if (s.at) return beside(s) || arrive({ faces: [s.at[0]] });
  const f = FACES[s.faces[0]], a = ALCOVES[f.alcove], side = f.nx === 0; let yaw = Math.atan2(f.nx, f.nz); const spots = side ? [[a.side * 8.7, f.z + f.nz * 2.7], [a.side * 8.2, f.z + f.nz * 2.3], [a.side * 7.8, a.z]] : [[f.x + f.nx * 3.4, f.z], [f.x + f.nx * 2.6, f.z], [f.x + f.nx * 2.9, f.z - 1], [f.x + f.nx * 2.9, f.z + 1]];
  const y = f.upper ? FLOOR2 : 0, clear = ([x, z]) => open(x, z, y);
  for (const [x, z] of [...spots]) for (const o of [0, 0.7, -0.7]) spots.push(side ? [x + o, z] : [x, z + o]); const [x, z] = spots.find(clear) || spots[0]; return { x, y, z, yaw };
}
let whisking = false;
function whisk(s) {
  if (whisking) return; whisking = true; panel(null); const d = $('#shade'); d.className = 'dip'; lock();
  setTimeout(() => {
    if (me.seat >= 0) stand(); if (trail) { trail = null; wisp.visible = false; }
    if (s.chair !== undefined) sit(s.chair, true); else { const t = arrive(s); me.p.set(t.x, t.y, t.z); me.y = t.y; me.v.set(0, 0, 0); me.glide = 0; me.yaw = t.yaw; me.pitch = t.pitch || 0; send(true); if (s.who) hint(`Here’s ${s.who.name}`, 4); else if (s.at) { guide(s); trail.d = trail.L.at(-1); bits.forEach((x) => x.position.copy(trail.P.at(-1))); } else hint(`${s.name}: ${s.about[0].toLowerCase() + s.about.slice(1)}`, 5); }
    setTimeout(() => { d.className = 'rise'; whisking = false; }, 160);
  }, 300);
}
$('#seat').onclick = () => { let best = -1, near = 1e9; hall.chairs.forEach((c, n) => { const d = Math.hypot(c.x - me.p.x, c.z - me.p.z); if (d < near && free(n)) { near = d; best = n; } }); if (best < 0) hint('Every chair is taken', 4); else whisk({ chair: best }); };

// ---------------------------------------------------------------- a light to follow
const wisp = new THREE.Group(); wisp.visible = false; scene.add(wisp);
const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(210,240,255,.95)'); r.addColorStop(0.35, 'rgba(110,180,255,.28)'); r.addColorStop(1, 'rgba(60,120,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(); for (const m of dust) m.material.map = glowT;
const bits = Array.from({ length: 26 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: i ? 0.4 * (1 - i / 26) : 1 })); s.scale.setScalar(i ? 0.3 * (1 - i / 28) : 0.62); wisp.add(s); return s; });
const mark2 = new Mark(scene); let trail = null, sunk = 0; // sunk: how far the ball of light has gone into the book
const glow = (k) => bits.forEach((s, i) => (s.material.opacity = (i ? 0.4 * (1 - i / 26) : 1) * k));
function guide(b) {
  mark2.hide(); sunk = 0; glow(1);
  panel(null); lock(); const s = stacks.spot(b.at), up = s.f.upper, high = me.p.y > 2.6, sx = me.p.x < 0 ? -1 : 1, tx = s.f.x < 0 ? -1 : 1, P = [], add = (x, y, z) => P.push(new THREE.Vector3(x, y, z)), lane = 3.4, mid = (z) => Math.max(END + 1, Math.min(-7, -Math.round(-z / BAY) * BAY)); const az = ALCOVES[s.f.alcove].z, door = () => { const z = az > -7 ? -6.3 : az; add(tx * lane, A, z); add(tx * 5.6, A, z); add(tx * 7.6, A, az); }; /* round the globes by the door */ const A = 1.5, G = FLOOR2 + 1.5, gx = 8.2; add(me.p.x, me.p.y + A, me.p.z);
  if (!high && !up && sx === tx && Math.abs(me.p.x) > 5.6 && Math.abs(me.p.z - az) < BAY / 2) ; // already in the right alcove: straight to the book
  else if (!high && !up) { if (Math.abs(me.p.x) > 5) add(sx * 5.2, A, me.p.z > -5.6 ? -6.3 : me.p.z); add(sx * lane, A, me.p.z); if (sx !== tx) { const z = mid(me.p.z); add(sx * lane, A, z); add(tx * lane, A, z); } door(); }
  else if (!high && up) { if (Math.abs(me.p.x) > 5) add(sx * 5.2, A, me.p.z > -5.6 ? -6.3 : me.p.z); add(sx * lane, A, me.p.z); if (sx !== tx) { const z = mid(me.p.z); add(sx * lane, A, z); add(tx * lane, A, z); } add(tx * lane, A, END - 1); add(tx * 5.8, A, APSE + 2.4); add(tx * 6.4, A, APSE + 0.7); add(tx * 9, A, APSE + 0.8); add(tx * 9, A + 0.2, STAIR.z0 + 0.6); add(tx * 9, G, STAIR.z1 + 0.6); add(tx * gx, G, END + 1.6); add(tx * gx, G, s.at.z); }
  else if (high && up) { add(sx * gx, G, me.p.z); if (sx !== tx) { add(sx * gx, G, -1); add(tx * gx, G, -1); } add(tx * gx, G, s.at.z); }
  else { add(sx * gx, G, me.p.z); add(sx * gx, G, END + 1.4); add(sx * 9, G, STAIR.z1 + 0.5); add(sx * 9, A + 0.2, STAIR.z0 + 0.6); add(sx * 9, A, APSE + 0.8); add(sx * 6.4, A, APSE + 0.7); add(sx * 5.8, A, APSE + 2.4); add(sx * lane, A, END - 1); if (sx !== tx) add(tx * lane, A, END + 0.6); door(); }
  P.push(s.at.clone().addScaledVector(s.n, 0.3)); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); trail = { P, L, d: 1, spot: s, b, key: b.at.join('.') }; wisp.visible = true; bits.forEach((x) => x.position.copy(P[0])); hint(b.section ? `Follow the light to ${b.title}` : `Follow the light to “${b.title.length > 60 ? b.title.slice(0, 58) + '…' : b.title}”`, 7);
}
function lead(dt) {
  mark2.tick(dt, eye, !!sel && sel.key === trail?.key); if (!trail) { mark2.hide(); wispLight.value.w = 0; return; } const { P, L } = trail, at = (d) => { let i = 1; while (i < P.length - 1 && L[i] < d) i++; return P[i - 1].clone().lerp(P[i], Math.min(1, Math.max(0, (d - L[i - 1]) / (L[i] - L[i - 1] || 1)))); }, end = L[L.length - 1], here = at(trail.d), gap = Math.hypot(here.x - me.p.x, (here.y - me.p.y - 1.5) * 1.5, here.z - me.p.z);
  trail.d = Math.min(end, trail.d + dt * Math.max(0, Math.min(8, (5 - gap) * 4))); const t = time.value, to = here.add(new THREE.Vector3(Math.sin(t * 2.1) * 0.09, Math.sin(t * 3.3) * 0.08, Math.cos(t * 1.7) * 0.09)); bits[0].position.lerp(to, 1 - Math.exp(-dt * 9)); for (let i = bits.length - 1; i; i--) bits[i].position.lerp(bits[i - 1].position, 1 - Math.exp(-dt * 26)); wispLight.value.set(...bits[0].position, 5 * (1 - sunk)); if (trail.done && !trail.b.section) { sunk += (1 - sunk) * (1 - Math.exp(-dt * 6)); glow(1 - sunk); wisp.visible = sunk < 0.97; }
  if (trail.d >= end - 0.01 && me.p.distanceTo(trail.spot.at) < (trail.b.section ? 6.5 : 5) && !trail.done) { trail.done = t; if (!trail.b.section) mark2.show(stacks, trail.b.at, trail.b.title, trail.b.author); hint(trail.b.section ? `Here you are: ${trail.b.title}` : "It's the one with the light around it", 5); } if (trail.done && (t - trail.done > (trail.b.section ? 6 : 40) || reader.shown)) { trail = null; wisp.visible = false; }
}

// ---------------------------------------------------------------- everyone else
const people = new Map(), voice = new Voice((to, data) => tell({ t: 'rtc', to, data }), (to, d) => tell({ t: 'air', to, d })); let ws = null, myId = null, card = null, tries = 0;
const tell = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
// only the server ever sees this. It's how you stay the same person when the line drops and comes back
const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
let away;
function join() {
  const w = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live?room=${encodeURIComponent(room)}`), mine = () => ws === w; let on = false;
  w.onopen = () => w.send(JSON.stringify({ t: 'join', key, ...card }));
  w.onmessage = (e) => { const m = JSON.parse(e.data);
    if (m.t === 'hello') {
      const old = ws; ws = w; on = true; myId = m.id; clearTimeout(away); if (tries > 1) note('Back with everyone'); tries = 0; const here = new Set(m.all.map((d) => d.id)); for (const p of people.values()) if (!here.has(p.id)) out(p);
      for (const d of m.all) { const p = people.get(d.id); if (!p) enter(d); else { p.to.set(d.p[0], d.p[1], d.p[2]); p.toLow = d.p[5] || 0; p.toYaw = d.p[3]; p.pitch = d.p[4]; p.mic = d.mic; p.book = d.book; p.sit(d.seat); p.paint(); } } count();
      if (old && old !== w) old.close(1000); send(true); tell({ t: 'sit', n: me.seat }); tell({ t: 'me', mic: voice.on, book: reader.shown ? $('#r-title').textContent : '' }); if (m.life) setTimeout(() => { if (mine()) join(); }, m.life * 1000); return;
    }
    if (!mine()) return; const p = people.get(m.id); if (m.t === 'in') { if (!p) { note(`${m.who.name} came in`); } enter(m.who); count(); } else if (m.t === 'out' && p) { out(p); note(`${p.name} left`); count(); }
    else if (m.t === 'ps') { for (const [id, x, y, z, a, b, low] of m.all) { const q = people.get(id); if (q) { q.to.set(x, y, z); q.toYaw = a; q.pitch = b; q.toLow = low || 0; } } } else if (m.t === 'me' && p) { p.mic = m.mic; p.book = m.book; p.paint(); if ($('#who').classList.contains('on')) list(); } else if (m.t === 'look' && p) p.wear(m.look); else if (m.t === 'sit' && p) p.sit(m.n); else if (m.t === 'taken') { if (me.seat === m.n) { stand(); hint('Somebody just took that chair', 4); } } else if (m.t === 'say') { if (m.id === myId) note(m.text, card.name); else if (p && !p.quiet) { p.say(m.text); note(m.text, p.name); } } else if (m.t === 'rtc' && people.has(m.from)) voice.hear(m.from, m.data); else if (m.t === 'air' && people.has(m.from)) voice.air(m.from, m.d); };
  w.onclose = (e) => {
    if (on && !mine()) return; if (!on && ws?.readyState === 1) { setTimeout(join, 4000); return; } // a spare line that never connected
    if (mine()) ws = null; if (e.code === 4001) { for (const p of people.values()) out(p); count(); note('The hall is full. You can still read, but nobody can see you.'); return; }
    clearTimeout(away); away = setTimeout(() => { if (ws) return; for (const p of people.values()) out(p); count(); }, 5000); if (++tries === 2) note('Lost touch with everyone. Trying again…'); setTimeout(join, tries < 2 ? 300 : Math.min(15000, 800 * 2 ** tries) * (0.7 + Math.random() * 0.6));
  };
}
const out = (p) => { p.gone(); people.delete(p.id); voice.cut(p.id, true); };
Person.floor = hall.floorAt;
const enter = (d) => { people.get(d.id)?.gone(); people.set(d.id, new Person(scene, hall.M, d, hall.chairs)); };
let last = 0, was = ''; function send(now) { const t = performance.now(); if (!now && t - last < 100) return; const p = [me.p.x, me.p.y + me.hop, me.p.z, me.yaw, me.pitch, me.low > 0.5 ? 1 : 0].map((v) => +v.toFixed(2)), k = p.join(); if (!now && k === was) return; last = t; was = k; tell({ t: 'p', p }); }
function count() { $('#n-who').textContent = people.size + 1; if ($('#who').classList.contains('on')) list(); }
function list() { $('#people').replaceChildren(h('div', { className: 'person' }, h('div', { textContent: card.name + ' (you)' })), ...[...people.values()].map((p) => { const b = h('button', { textContent: p.quiet ? 'Unmute' : 'Mute' }); b.onclick = () => { p.quiet = !p.quiet; p.quiet ? voice.muted.add(p.id) : voice.muted.delete(p.id); p.paint(); list(); }; return h('div', { className: 'person' }, h('div', { textContent: p.name }, h('span', { textContent: (p.book ? 'reading ' + p.book : p.mic ? 'microphone on' : 'looking around') + ', ' + steps(Math.hypot(p.to.x - me.p.x, p.to.y - me.p.y, p.to.z - me.p.z)) })), h('button', { textContent: 'Go to', onclick: () => whisk({ who: p }) }), b); })); }
$('#b-link').onclick = async (e) => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Copied'; } catch { e.target.textContent = location.href; } setTimeout(() => (e.target.textContent = 'Copy an invite link'), 2500); };
function note(t, who) { const p = h('p', { className: who ? '' : 'sys' }); if (who) p.append(h('b', { textContent: who + ': ' })); p.append(t); $('#log').append(p); while ($('#log').children.length > 6) $('#log').firstChild.remove(); setTimeout(() => (p.style.opacity = 0), 9000); setTimeout(() => p.remove(), 10200); }
// who can hear you from here, and if nobody can, who's nearest
const EARSHOT = 17, crowd = () => [...people.values()].map((p) => [Math.hypot(p.to.x - me.p.x, (p.to.y - me.p.y), p.to.z - me.p.z), p]).sort((a, b) => a[0] - b[0]), steps = (d) => (d < 1.5 ? 'right here' : `${Math.round(d / 0.8)} steps away`);
const alone = () => { const c = crowd(); return !c.length ? 'Nobody else is here yet' : c[0][0] < EARSHOT ? '' : `Nobody is close enough. ${c[0][1].name} is ${steps(c[0][0])}. Open the people list to go to them`; };
function chat(on) { if (on) { const n = crowd().filter((c) => c[0] < EARSHOT); $('#chat input').placeholder = n.length ? `Say something. ${n.length === 1 ? n[0][1].name : n.length + ' people'} can hear you` : 'Nobody is close enough to hear'; } $('#chat').classList.toggle('on', on); const i = $('#chat input'); if (on) { if (locked()) document.exitPointerLock(); keys.clear(); i.focus(); } else i.blur(); }
$('#chat').onsubmit = (e) => { e.preventDefault(); const i = $('#chat input'), t = i.value.trim(); if (t) { tell({ t: 'say', text: t }); if (alone()) hint(alone(), 7); } i.value = ''; chat(false); lock(); }; $('#chat input').onblur = () => setTimeout(() => $('#chat').classList.remove('on'), 150);
let quiet; async function mic() { const b = $('#b-mic'), s = b.querySelector('span'); try { const on = await voice.toggle(); b.setAttribute('aria-pressed', on); s.textContent = on ? 'Mic on' : 'Mic off'; tell({ t: 'me', mic: on, book: reader.shown ? $('#r-title').textContent : '' }); clearTimeout(quiet); if (on) { hint(alone() ? 'Your microphone is on. ' + alone() : 'People near you can hear you. They fade as you walk away', 7); let top = 0; const ear = setInterval(() => (top = Math.max(top, voice.self)), 100); quiet = setTimeout(() => { clearInterval(ear); if (voice.on && top < 0.0004) hint('No sound is coming from your microphone. Check it isn’t muted, and that the browser is using the right one', 9); }, 7000); } } catch (e) { hint(e.name === 'NotAllowedError' ? 'The browser is blocking your microphone. Allow it in the address bar' : e.name === 'NotFoundError' ? 'No microphone found' : e.message, 6); } }
let ht; function hint(t, s) { const e = $('#hint'); e.textContent = t; e.className = ''; clearTimeout(ht); ht = setTimeout(() => (e.className = 'off'), s * 1000); }

// ---------------------------------------------------------------- at the door
$('#g-name').value = keep.get('name') || '';
$('#gate').onsubmit = (e) => { e.preventDefault(); if ($('#g-in').disabled) return; card = { name: $('#g-name').value.trim() || 'Reader', look: wearing }; keep.set('name', card.name); keep.set('look', wearing); $('#gate').classList.add('gone'); $('#gate').inert = true; $('#hud').hidden = false; for (let i = 0; i < 12; i++) { me.p.set((Math.random() - 0.5) * 3.6, 0, -1.7 - Math.random() * 2.6); if (![...people.values()].some((p) => Math.hypot(p.to.x - me.p.x, p.to.z - me.p.z) < 0.9)) break; } me.inside = true; me.yaw = 0; me.pitch = 0.05; document.activeElement.blur(); voice.wake(); sound.wake(); sound.stop(); sound.play('hall', true); lock(); join(); const back = session('back'); if (back) { session('back', null); const [x, y, z, a] = JSON.parse(back); me.p.set(x, y, z); me.y = y; me.yaw = a; } hint(touch ? 'Left thumb walks. Drag anywhere else to look. Tap a book, then tap its name to open it' : 'W A S D to walk, mouse to look, Shift to hurry, Space to jump, C to crouch. Click a book to open it. F searches', 10); };

// ---------------------------------------------------------------- the trailer
function playFilm() { if (film || me.inside || $('#g-in').disabled) return; $('#gate').classList.add('gone'); $('#gate').inert = true; document.activeElement.blur(); document.body.classList.add('filming'); sound.wake(); sound.stop(); sound.play('trailer'); film = trailer({ scene, hall, stacks, me, eye, look, hold, dust, lead, dress, route, reader, cam, time, guide, light: () => bits[0].position, quit: () => { trail = null; wisp.visible = false; flying = null; } }); }
function endFilm() { if (!film) return; film.end(); film = null; sound.stop(); document.body.classList.remove('filming'); me.p.set(0, 0, -2.4); me.y = 0; $('#gate').classList.remove('gone'); $('#gate').inert = false; fit(); $('#g-in').focus({ preventScroll: true }); }
$('#g-film').onclick = playFilm; $('#f-skip').onclick = endFilm; addEventListener('keydown', (e) => { if (film && e.key === 'Escape') { e.stopImmediatePropagation(); endFilm(); } }, true);

// ---------------------------------------------------------------- the clock
let prev = performance.now(), spot = -1, shownKey = null, tipKey = ''; const from = new THREE.Vector3();
function where() { const a = ALCOVES.findIndex((v) => Math.abs(me.p.x) > 5.9 && v.side * me.p.x > 0 && v.upper === me.p.y > 3 && Math.abs(me.p.z - v.z) < BAY / 2 - 0.3); if (a === spot) return; spot = a; const w = $('#where'); if (a < 0) { w.className = ''; return; } w.textContent = a === RESTRICTED ? signs[a][0] : [...new Set(ALCOVES[a].faces.map((f) => stacks.own?.[f]))].join('  ·  ') || signs[a][0]; w.className = 'on'; clearTimeout(where.t); where.t = setTimeout(() => (w.className = ''), 3200); }
const signs = (await asked).signs;
const times = []; let due = 0, skip = 0, judged = null, settled = false, top = 0, easy = 0;
function frame(now) {
  if (small && now < due - 3) return; due = Math.max(now, due + 1000 / 60); // a fast phone screen would only drain the battery
  const raw = now - prev, dt = Math.min(0.05, raw / 1000); prev = now; time.value += dt; step(dt, reader.shown && ++skip % 12 > 0);
  { const c = !film && me.inside && stacks.reading && Math.hypot(me.v.x, me.v.z) < 0.4; still = c === close ? 0 : still + dt; if (still > (c ? 0.25 : 0.1)) { close = c; still = 0; if (LEVELS[level][0] < 1.25) fit(); } if (close) { times.length = 0; return; } }
  // hold the frame rate before the sharpness. The middle of fifty frames, so one hiccup doesn't count
  if (settled || reader.shown || document.visibilityState !== 'visible' || raw > 400) { if (raw > 400) times.length = 0; return; } times.push(raw); if (times.length < 50) return;
  const ms = times.sort((a, b) => a - b)[25]; times.length = 0; stats.ms = ms; stats.level = level; const go = (n) => { level = n; easy = 0; fit(); };
  if (judged && ms > judged.ms * 0.93) { if (++judged.n > 1) { settled = true; go(judged.level); return; } } else judged = null; // no quicker for it: something else is holding it back, like a battery saver
  if (ms > 21) { if (level === LEVELS.length - 1) return; judged ??= { ms, level, n: 0 }; top = Math.max(top, level + 1); go(Math.min(LEVELS.length - 1, level + (ms > 40 ? 2 : 1))); }
  else if (ms < 17.5 && level > top && ++easy > 2) go(level - 1); // running easily, so try the next one up. Whatever stuttered isn't tried twice
}
function step(dt, still) {
  if (film) { if (!film.tick(dt)) endFilm(); } else if (mirror && !me.inside) { /* standing at the mirror */ } else if (me.inside) walk(dt); else { const t = time.value * 0.05; eye.set(Math.sin(t) * 1.4 + 1.8, 2.5 + Math.sin(t * 1.7) * 0.3, -5.5 + Math.cos(t) * 1.2); me.yaw = 0.16 + Math.sin(t * 1.3) * 0.12; me.pitch = 0.1 + Math.sin(t * 0.9) * 0.04; }
  if (mirror) reflect(dt); cam.position.copy(eye); cam.rotation.set(me.pitch, me.yaw, 0); look.set(0, 0, -1).applyEuler(cam.rotation); hall.tick(dt, eye); orlin.tick(dt, eye, [...people.values()].map((p) => p.at)); fly(dt); deliver(dt); lead(dt);
  const loose = free2(); if (loose) { cam.updateMatrixWorld(); aim.copy(ray(over.x, over.y)); } else aim.copy(look); const p = me.inside && !busy() && (loose || !$('.panel.on')) ? (touch ? tapped : stacks.pick(eye, aim, 6)) : null; sel = p; const glow = p || (trail?.done && !trail.b.section && !reader.shown ? { f: trail.spot.f, row: trail.b.at[1], col: trail.b.at[2], key: trail.key } : null); stacks.tick(dt, eye, look, glow);
  if (trail?.done) { bits[0].position.copy(trail.spot.at).addScaledVector(trail.spot.n, 0.16); }
  const d = p && stacks.data(p), atDesk = !p && me.inside && !busy() && !$('.panel.on') && me.p.y < 1 && Math.hypot(me.p.x - hall.desk.x, me.p.z - hall.desk.z) < 4.2, atSeat = !p && me.seat >= 0 && !busy() && !coming && !$('.panel.on') && Math.cos(me.yaw - hall.chairs[me.seat].yaw) > 0.8 && me.pitch < 0.3, chair = !p && !atDesk && me.inside && !busy() && !$('.panel.on') ? chairAt(aim) : -1, free = loose && loner(), k = d ? p.key + (free ? '~' : '') : p ? 'wait' : atDesk ? 'desk' : atSeat ? 'seat' : chair >= 0 ? 'chair' : ''; if (k !== tipKey) { tipKey = k; const t = $('#tip'); t.className = k ? 'on' : ''; t.style.pointerEvents = k && touch ? 'auto' : 'none'; $('#dot').className = k ? 'on' : ''; if (k) { const [a, b, c] = t.children; const W = d ? [d[1], d[2], 'open'] : k === 'wait' ? ['…', '', 'open'] : { desk: ['Orlin Quillfeather', 'He knows where everything is', 'ask him'], seat: ['What would you like to read?', 'Any book will come to you here', 'search'], chair: ['A free chair', 'Sit, and books will come to you', 'sit down'] }[k]; a.textContent = W[0]; b.textContent = W[1]; c.textContent = free ? 'Click to look around' : (touch ? 'Tap here to ' : 'Click to ') + W[2]; } }
  { const t = $('#tip'), f = loose && p; if (f) { const w = t.offsetWidth / 2 + 10, H = t.offsetHeight, y = over.y + 26; t.style.translate = `calc(-50% + ${(Math.min(innerWidth - w, Math.max(w, over.x)) - innerWidth / 2).toFixed(0)}px) ${((y + H > innerHeight - 8 ? over.y - H - 18 : y) - innerHeight / 2 - 34).toFixed(0)}px`; } else if (t.style.translate) t.style.translate = ''; const c = f ? 'pointer' : ''; if (view.style.cursor !== c) { view.style.cursor = c; $('#dot').style.opacity = f ? 0 : ''; } }
  if (me.inside) { where(); send(); } for (const q of people.values()) { q.tick(dt, eye); if (!mirror) q.o.visible = Math.hypot(q.at.x - eye.x, q.at.z - eye.z) > 0.6 || Math.abs(q.at.y - me.p.y) > 1.7; } // never from inside somebody's head
  voice.tick(myId, eye, look, people); sound.tick(eye, [...people.values()].some((q) => q.loud > 0.02), !!film); if (voice.on) $('#b-mic').style.setProperty('--loud', Math.min(1, voice.self * 12).toFixed(2));
  if (still) return; post ? post.render(scene, cam) : R.render(scene, cam);
}
mark('books'); await Promise.all(jobs); mark('paint');
{ // hand every picture to the graphics card now, a few at a time, so nothing stops to load as you walk
  const all = new Set(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v?.isTexture && v.image) all.add(v); }); let t = performance.now(); for (const v of all) { R.initTexture(v); if (performance.now() - t > 24) { await rest(); t = performance.now(); } }
}
// get the shaders ready for the picture they'll really be drawn into. Prepared for anything else, they'd all be made twice
const tryOn = new Person(scene, hall.M, { id: 'mirror', name: '', look: [1, 1, 1, 1, 0, 2, 1, 1, 1, 1], p: [1.2, 0, -7.2, 0], seat: -1 }, hall.chairs);
mark('upload'); eye.set(1.8, 2.5, -4.3); stacks.strips(); stacks.rush = true; for (let i = 0; i < 4; i++) stacks.tick(0.001, eye, look, null); stacks.rush = false; mark('near'); R.setRenderTarget(post?.full || null); await R.compileAsync(scene, cam).catch(() => {}); R.setRenderTarget(null); stats.programs = R.info.programs.length; mark('compile'); step(0.001); mark('drawn1'); step(0.001); stats.programs2 = R.info.programs.length; stats.names = {}; for (const p of R.info.programs) { const k = p.name + (p.cacheKey.includes('lamp') ? '+lamp' : ''); stats.names[k] = (stats.names[k] || 0) + 1; } mark('drawn');
// one glance at how long a picture takes here, so a slow device starts light instead of stuttering first
{
  const g = R.getContext(), px = new Uint8Array(4), wait = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px), look3 = () => { let best = 1e9; step(0.001); wait(); for (let i = 0; i < 3; i++) { const t = performance.now(); step(0.001); wait(); best = Math.min(best, performance.now() - t); } return best; };
  for (;;) { const ms = look3(); stats.first ??= ms; if (ms < 18 || level >= LEVELS.length - 3) break; level = Math.min(LEVELS.length - 3, level + (ms > 40 ? 2 : 1)); fit(); await rest(); }
}
tryOn.gone(); mark('judged'); prev = performance.now(); R.setAnimationLoop(frame); $('#shade').classList.add('lit'); setTimeout(() => $('#shade').classList.remove('first'), 1700); $('#g-in').disabled = false; $('#g-in').textContent = 'Come in'; $('#g-film').hidden = $('#g-wear').disabled = false; if (new URLSearchParams(location.search).has('trailer')) playFilm(); setTimeout(() => session('lost', null), 60000);
window.lib = { Person, enter, some, sound, jump, get film() { return film; }, playFilm, endFilm, THREE, FACES, hold, post, sit, stand, bring, route, get coming() { return coming; }, orlin, whisk, arrive, keys, walk, me, hall, stacks, reader, voice, people, stats, R, cam, step, fit, get level() { return level; }, set level(n) { level = n; settled = true; fit(); }, get ws() { return ws; }, join, guide, scene, get trail() { return trail; } };
