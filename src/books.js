// 78,000 spines. Close by they're real books you can pull out; further off each case is one painted picture of the same ones
import * as THREE from 'three';
import { FACES, ALCOVES, RESTRICTED, FLOOR2, shelf, split, rng } from './layout.js';
import { lamplit, time, small, once } from './surfaces.js';

const HUES = ['#5b1a1d', '#6e2a1c', '#3d1518', '#243d33', '#1c2f2a', '#3b4a2a', '#22335a', '#1b2440', '#35507a', '#4a2f1b', '#6a4526', '#2f1f14', '#7a5a34', '#8c6f45', '#3a2440', '#50284a', '#1a1a1e', '#2b2b31', '#5d5142', '#75653f', '#6b1f2f', '#214a4c', '#94805a', '#44301f'];
// old leather: the dyes have browned and faded towards each other
const AGE = new THREE.Color('#4a3524'), LEATHER = HUES.map((h) => { const c = new THREE.Color(h), o = {}; c.getHSL(o); c.setHSL(o.h, o.s * 0.72, o.l); return c.lerp(AGE, 0.3).multiplyScalar(1.5); });
const DARKS = [16, 11, 7, 2, 14, 17, 4];
const tone = (f, b) => (f.alcove === RESTRICTED ? DARKS[b.tone % DARKS.length] : b.tone);

// sixteen bindings: raised bands, gilt lines, little ornaments. Red: leather, green: gold
function bindings() {
  const W = 64, H = 512, c = document.createElement('canvas'); c.width = W * 16; c.height = H;
  const g = c.getContext('2d'), r = rng(77);
  for (let i = 0; i < 16; i++) {
    g.save(); g.translate(i * W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.fillStyle = 'rgb(190,0,0)'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${r() < 0.5 ? 120 : 230},0,0,.12)`; g.fillRect(r() * W, r() * H, 1 + r() * 5, 2 + r() * 26); }
    const gold = 'rgb(200,235,0)', line = (y, h) => { g.fillStyle = gold; g.fillRect(0, y, W, h); };
    const bands = [0, 4, 5, 3, 4, 0, 6, 2][i % 8];
    for (let k = 1; k <= bands; k++) { const y = 26 + k * ((H - 52) / (bands + 1)); g.fillStyle = 'rgb(250,0,0)'; g.fillRect(0, y - 7, W, 7); g.fillStyle = 'rgb(70,0,0)'; g.fillRect(0, y, W, 6); if (i % 3) { line(y - 12, 2); line(y + 10, 2); } }
    if (i % 4 !== 1) { line(14, 3); line(H - 17, 3); } if (i % 5 === 0) { line(22, 7); line(H - 29, 7); }
    if (i % 3 === 2) { g.fillStyle = 'rgb(60,0,0)'; g.fillRect(0, 70, W, 78); line(68, 2); line(147, 2); }
    g.fillStyle = gold; const cx = W / 2;
    for (const y of i % 2 ? [H - 62] : [48, H - 62]) { if (bands > 5) break; g.beginPath(); if (i % 3 === 0) { for (let k = 0; k < 8; k++) { const a = k / 4 * Math.PI, q = k % 2 ? 4 : 11; g.lineTo(cx + Math.sin(a) * q, y - Math.cos(a) * q); } } else if (i % 3 === 1) { g.arc(cx, y, 9, 0.7, 5); g.arc(cx + 4, y - 2, 7, 4.9, 0.8, true); } else { g.moveTo(cx, y - 13); g.lineTo(cx + 8, y); g.lineTo(cx, y + 13); g.lineTo(cx - 8, y); } g.fill(); }
    g.fillStyle = 'rgba(60,0,0,.5)'; g.fillRect(0, 0, W, 7); g.fillRect(0, H - 7, W, 7);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

function volume() {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 1), p = g.attributes.position, uv = g.attributes.uv, n = p.count, part = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i), side = i < 8 ? 1 : 0; // the box lists its two sides first
    if (z > 0) p.setZ(i, 0.5 - (x * x) * 0.32); // rounded back
    part[i] = side ? 1 : g.attributes.normal.getY(i) > 0.5 ? 2 : g.attributes.normal.getZ(i) > 0.5 ? 0 : 1;
    uv.setXY(i, x + 0.5, p.getY(i) + 0.5);
  }
  g.translate(0, 0.5, -0.5);
  const nm = g.attributes.normal; for (let i = 0; i < n; i++) if (part[i] === 0) { const x = p.getX(i), v = new THREE.Vector3(x * 1.6, 0, 1).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
  // nobody ever sees the bottom or the back
  const idx = [...g.index.array], keep = []; for (let i = 0; i < idx.length; i += 3) { const a = idx[i], y = nm.getY(a), z = nm.getZ(a); if (y < -0.5 || (part[a] === 1 && z < -0.5)) continue; keep.push(idx[i], idx[i + 1], idx[i + 2]); }
  g.setIndex(keep); g.setAttribute('part', new THREE.BufferAttribute(part, 1));
  return g;
}

// two materials, two draws, instead of one for every side
const twoSided = (g, n) => { g.clearGroups(); g.addGroup(0, n, 0); g.addGroup(n, 36 - n, 1); return g; };

export class Stacks {
  constructor(scene, hall) {
    this.scene = scene; this.hall = hall; this.meta = new Map(); this.live = new Map(); this.rows = new Map(); this.queue = [];
    this.geo = volume();
    const atlas = { value: bindings() };
    this.mat = lamplit(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }), (s) => {
      s.uniforms.atlas = atlas;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute float bind; varying float vPart, vBind; varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part; vBind = bind; vS = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D atlas; varying float vPart, vBind; varying vec2 vS; float gilt = 0.0;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vPart > 1.5) { float l = 0.93 + 0.07 * sin(vS.x * 70.0); diffuseColor.rgb = vec3(0.42, 0.37, 0.27) * l * 0.55; if (vS.x < 0.09 || vS.x > 0.91) diffuseColor.rgb = vColor.rgb * 0.5; }
          else if (vPart < 0.5) { vec4 b = texture2D(atlas, vec2((floor(vBind + 0.5) + clamp(vS.x, 0.03, 0.97)) / 16.0, vS.y)); gilt = smoothstep(0.25, 0.7, b.g); diffuseColor.rgb = mix(diffuseColor.rgb * b.r * 1.5, vec3(0.86, 0.62, 0.27), gilt); diffuseColor.rgb *= mix(1.0, 0.5, smoothstep(0.7, 1.02, vS.y)) * mix(0.72, 1.0, smoothstep(0.0, 0.16, min(vS.x, 1.0 - vS.x))); }
          else diffuseColor.rgb *= 0.5;`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gilt * 0.85; roughnessFactor = mix(roughnessFactor, 0.32, gilt);');
    });
    this.m = new THREE.Matrix4(); this.held = null; this.far = [];
    this.signs = [];
  }

  async open(asked) {
    const h = await asked;
    this.counts = h.counts; this.total = h.total; this.reach = small ? 7 : 13; let t = performance.now();
    for (const f of FACES) { this.picture(f); if (performance.now() - t > 30) { await new Promise((r) => setTimeout(r)); t = performance.now(); } }
    this.sections = h.sections; h.signs.forEach((s, i) => this.sign(ALCOVES[i], s));
    // where an alcove is shared, each case says whose it is
    const own = []; h.sections.forEach((q) => q.faces.forEach((f) => (own[f] = q.name))); this.own = own;
    for (const a of ALCOVES) if (new Set(a.faces.map((f) => own[f])).size > 1) for (const f of a.faces) this.plate(FACES[f], own[f]);
  }

  lay(f) {
    if (!this.rows.has(f.id)) this.rows.set(f.id, split(f, this.counts[f.id]).map((n, r) => shelf(f, r, n)));
    return this.rows.get(f.id);
  }

  // painted straight into bytes: thousands of little rectangles are far quicker that way than on a canvas
  picture(f) {
    const W = small ? 512 : 1024, H = small ? 256 : 512, sx = W / f.len, sy = H / (f.rows * f.rowH), px = new Uint32Array(W * H).fill(0xff030508), col = new THREE.Color(), dark = (c, k) => 0xff000000 | (((c >> 16 & 255) * k) << 16) | (((c >> 8 & 255) * k) << 8) | ((c & 255) * k), gilt = (c) => 0xff000000 | (((c >> 16 & 255) * 0.25 + 52) << 16) | (((c >> 8 & 255) * 0.25 + 111) << 8) | ((c & 255) * 0.25 + 147);
    const bar = (x0, x1, y0, y1, c) => { for (let y = Math.max(0, y0); y < y1; y++) px.fill(c, y * W + x0, y * W + x1); };
    this.lay(f).forEach((row, r) => {
      const y0 = Math.round(r * f.rowH * sy), lip = Math.round((r + 1) * f.rowH * sy - f.rowH * sy * 0.16);
      for (const b of row) {
        const x = Math.max(0, Math.round((b.x - b.w / 2 + f.len / 2) * sx)), x1 = Math.min(W, Math.round((b.x + b.w / 2 + f.len / 2) * sx)), y1 = Math.min(H, Math.round(y0 + b.h * sy)), h = y1 - y0; if (x1 <= x) continue;
        const hex = col.copy(LEATHER[tone(f, b)]).multiplyScalar(b.shade * 0.82).getHex(), c = 0xff000000 | ((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16), low = dark(c, 0.58), top = Math.min(lip, y1 - Math.round(h * 0.12)), g = gilt(c);
        bar(x, x1 - 1, y0, top, c); bar(x, x1, top, y1, low); bar(x1 - 1, x1, y0, y1, low); if (y1 > lip) bar(x, x1, Math.max(lip, y0), y1, dark(c, 0.4));
        if (b.style % 4 !== 1) { const a = y0 + Math.round(h * 0.955) - 1, d = y0 + Math.round(h * 0.05); bar(x, x1 - 1, a, a + 1, dark(g, a > lip ? 0.65 : 1)); bar(x, x1 - 1, d, d + 1, g); if (b.style % 3 === 0 && x1 - x > 3) bar(x + 1, x1 - 2, y0 + Math.round(h * 0.12), y0 + Math.round(h * 0.12) + 2, g); }
      }
    });
    const t = once(new THREE.DataTexture(new Uint8Array(px.buffer), W, H)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = small ? 4 : 8; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(f.len, f.rows * f.rowH - 0.03), lamplit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.62 })));
    m.position.set(f.x - f.nx * 0.015, f.y + (f.rows * f.rowH) / 2 - 0.015, f.z - f.nz * 0.015); m.rotation.y = Math.atan2(f.nx, f.nz);
    m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); this.far[f.id] = m;
  }

  place(f, row, b, out, m) {
    const L = f.nz, K = -f.nx, w = -0.012 + (b.d - 0.2) * 0.35 + out, x = f.x + L * b.x + f.nx * w, z = f.z + K * b.x + f.nz * w;
    const c = Math.cos(b.lean), s = Math.sin(b.lean), bw = b.w * 0.965;
    // columns: along the shelf, up, and out of it
    return m.set(L * c * bw, -L * s * b.h, f.nx * b.d, x, s * bw, c * b.h, 0, f.y + row * f.rowH + (b.lean ? b.w * 0.1 : 0), K * c * bw, -K * s * b.h, f.nz * b.d, z, 0, 0, 0, 1);
  }

  // a case of real books is set out a little each frame, and only shown when every one's in place
  bring(f, ms = 2) {
    const j = (this.laying ??= new Map()); let o = j.get(f.id);
    if (!o) { const n = this.counts[f.id]; j.set(f.id, (o = { n, i: 0, r: 0, k: 0, at: new Float32Array(n * 16), col: new Float32Array(n * 3), bind: new Float32Array(n), c: new THREE.Color() })); }
    const rows = this.lay(f), until = performance.now() + ms;
    while (o.r < rows.length) { const row = rows[o.r]; for (; o.k < row.length; o.k++) { const b = row[o.k]; this.place(f, o.r, b, 0, this.m).toArray(o.at, o.i * 16); o.c.copy(LEATHER[tone(f, b)]).multiplyScalar(b.shade).toArray(o.col, o.i * 3); o.bind[o.i++] = b.style; } o.r++; o.k = 0; if (performance.now() > until) return false; }
    const g = new THREE.InstancedBufferGeometry(); g.index = this.geo.index; Object.assign(g.attributes, this.geo.attributes); g.setAttribute('bind', new THREE.InstancedBufferAttribute(o.bind, 1));
    const im = new THREE.InstancedMesh(g, this.mat, 0); im.instanceMatrix = new THREE.InstancedBufferAttribute(o.at, 16); im.instanceColor = new THREE.InstancedBufferAttribute(o.col, 3); im.count = o.n;
    const H = f.rows * f.rowH; im.boundingSphere = new THREE.Sphere(new THREE.Vector3(f.x, f.y + H / 2, f.z), Math.hypot(f.len, H) / 2 + 0.3);
    im.receiveShadow = true; im.matrixAutoUpdate = false; this.scene.add(im); this.live.set(f.id, im); this.far[f.id].visible = false; j.delete(f.id); return true;
  }
  away(id) { const im = this.live.get(id); this.scene.remove(im); for (const k of ['bind']) im.geometry.attributes[k] && (im.geometry.attributes = { bind: im.geometry.attributes.bind }); im.geometry.index = null; im.geometry.dispose(); im.dispose(); this.live.delete(id); this.far[id].visible = true; }

  names(id) {
    if (!this.meta.has(id)) { this.meta.set(id, null); fetch(`/shelves/${id}.json`).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((d) => this.meta.set(id, d)).catch(() => setTimeout(() => this.meta.delete(id), 3000)); }
    return this.meta.get(id);
  }
  index(f, row, col) { const s = this.lay(f); let i = col; for (let r = 0; r < row; r++) i += s[r].length; return i; }

  // titles in gilt on whichever case you're reading. Each shelf is a strip of its own, a few titles are written each
  // frame, and a strip only goes to the graphics card when it's finished, so nothing ever stops to wait for it
  strips() {
    const W = small ? 2048 : 4096, H = small ? 96 : 176, MAX = 11;
    return (this.slots ??= Array.from({ length: small ? 1 : 2 }, () => ({ face: -1, used: 0, rows: Array.from({ length: MAX }, () => {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = !small; if (small) t.minFilter = THREE.LinearFilter;
      const mesh = new THREE.Mesh((this.strip ??= new THREE.PlaneGeometry(1, 1)), lamplit(new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.06, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      mesh.visible = false; mesh.renderOrder = 2; this.scene.add(mesh); return { c, g, t, mesh, k: 0, i: 0, done: false };
    }) })));
  }
  letter(f, eye, ms = 1.6) {
    this.strips(); const W = small ? 2048 : 4096, H = small ? 96 : 176;
    let s = this.slots.find((x) => x.face === f.id);
    if (!s) {
      if (!this.names(f.id)) return; s = this.slots.reduce((a, b) => (a.used < b.used ? a : b)); s.face = f.id;
      s.rows.forEach((q, r) => { q.mesh.visible = false; q.done = r >= f.rows; q.k = 0; if (q.done) return; q.i = this.index(f, r, 0); q.g.clearRect(0, 0, W, H); q.mesh.scale.set(f.len, f.rowH, 1); q.mesh.position.set(f.x + f.nx * 0.004, f.y + (r + 0.5) * f.rowH, f.z + f.nz * 0.004); q.mesh.rotation.y = Math.atan2(f.nx, f.nz); });
      // the shelf at eye level first
      const mid = (eye.y - f.y) / f.rowH; s.todo = s.rows.map((q, r) => r).filter((r) => r < f.rows).sort((a, b) => Math.abs(a + 0.5 - mid) - Math.abs(b + 0.5 - mid));
    }
    s.used = time.value; if (!s.todo.length) return;
    const r = s.todo[0], q = s.rows[r], g = q.g, d = this.meta.get(f.id), row = this.lay(f)[r], sx = W / f.len, sy = H / f.rowH, until = performance.now() + ms;
    g.textBaseline = 'middle';
    while (q.k < row.length) {
      const b = row[q.k++], [, title, who] = d[q.i++], w = b.w * sx, h = b.h * sy; if (b.lean) continue;
      const size = Math.min(w * 0.62, small ? 13 : 24), last = who.split(' ').pop();
      g.save(); g.translate((b.x + f.len / 2) * sx, H - h * 0.88); g.rotate(Math.PI / 2); g.fillStyle = b.tone === 22 || b.tone === 13 ? '#2a1a0c' : '#f0cf8a'; g.scale(sy / sx, 1);
      const L = (h * 0.76) * (sx / sy); g.font = `${size * 0.8}px "IM Fell English", Georgia, serif`; const aw = Math.min(L * 0.3, g.measureText(last).width);
      g.fillText(last, L - aw, 1, L * 0.3); g.font = `${size}px "IM Fell English", Georgia, serif`;
      let t = title.split(/[:;]/)[0]; const room = L - aw - size * 0.8, wide = g.measureText(t).width; if (wide > room * 1.25) t = t.slice(0, Math.max(3, Math.floor(t.length * room * 1.25 / wide) - 1)).trimEnd() + '…'; g.fillText(t, 0, 1, room); g.restore();
      if (performance.now() > until) break;
    }
    if (q.k >= row.length) { q.t.needsUpdate = true; q.mesh.visible = true; s.todo.shift(); }
  }

  sign(a, [title, sub]) {
    const cold = a.id === RESTRICTED, c = document.createElement('canvas'); c.width = 1024; c.height = 224; const g = c.getContext('2d');
    g.fillStyle = cold ? '#15100f' : '#2a170b'; g.fillRect(0, 0, 1024, 224); const r = rng(a.id + 3); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '150,90,45'},.07)`; g.fillRect(0, r() * 224, 1024, 1 + r() * 3); }
    g.strokeStyle = cold ? '#7d2c2c' : '#b58a45'; g.lineWidth = 5; g.strokeRect(18, 18, 988, 188); g.lineWidth = 2; g.strokeRect(30, 30, 964, 164);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = cold ? '#e08a78' : '#f0cd87'; g.font = '84px "IM Fell English", Georgia, serif'; g.fillText(title, 512, 92, 900); g.font = 'italic 44px "IM Fell English", Georgia, serif'; g.globalAlpha = 0.8; g.fillText(sub, 512, 162, 880);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const W = 2.3, H = 0.5, side = this.hall.M.wood, face = lamplit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffc070, emissiveMap: t, emissiveIntensity: 0.16 }));
    const m = new THREE.Mesh(twoSided(new THREE.BoxGeometry(W, H, 0.06), 24), [side, face]); m.castShadow = true;
    if (a.upper) { m.position.set(a.side * 10.86, FLOOR2 + 3.62, a.z); m.rotation.y = -a.side * Math.PI / 2; m.scale.setScalar(0.9); }
    else { m.position.set(a.side * 6.05, 3.62, a.z); m.rotation.y = -a.side * Math.PI / 2; for (const o of [-0.95, 0.95]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.9, 6), this.hall.M.brass); k.position.set(o, 0.68, 0); m.add(k); } }
    this.scene.add(m); this.signs.push([m, small ? 26 : 40]);
  }

  plate(f, name) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 128; const g = c.getContext('2d'), r = rng(f.id + 60); g.fillStyle = '#b98d43'; g.fillRect(0, 0, 768, 128); for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,42,12' : '245,214,140'},.09)`; g.fillRect(r() * 768, r() * 128, 30 + r() * 120, 1 + r() * 2); }
    g.strokeStyle = '#3a230c'; g.lineWidth = 4; g.strokeRect(12, 12, 744, 104); g.fillStyle = '#3a230c'; for (const x of [28, 740]) { g.beginPath(); g.arc(x, 64, 6, 0, 7); g.fill(); } g.font = '62px "IM Fell English", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d1005'; g.fillText(name, 384, 66, 670);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(twoSided(new THREE.BoxGeometry(1.74, 0.29, 0.03), 24), [0, 1].map((k) => (k ? lamplit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.42, metalness: 0.35, emissive: 0xffc070, emissiveMap: t, emissiveIntensity: 0.1 })) : this.hall.M.brass)));
    m.position.set(f.x + f.nx * 0.185, f.y + f.rows * f.rowH + 0.215, f.z + f.nz * 0.185); m.rotation.y = Math.atan2(f.nx, f.nz); this.scene.add(m); this.signs.push([m, small ? 12 : 20]);
  }

  // which book is under your eye
  pick(o, d, reach = 3.4) {
    let best = null, near = reach;
    for (const f of FACES) {
      const k = d.x * f.nx + d.z * f.nz; if (k > -0.05) continue;
      const t = ((f.x - o.x) * f.nx + (f.z - o.z) * f.nz) / k; if (t < 0.1 || t > near) continue;
      const u = (o.x + d.x * t - f.x) * f.nz - (o.z + d.z * t - f.z) * f.nx, v = o.y + d.y * t - f.y; if (Math.abs(u) > f.len / 2 || v < 0 || v > f.rows * f.rowH) continue;
      near = t; best = null; const row = Math.floor(v / f.rowH), s = this.lay(f)[row], h = v - row * f.rowH, col = s ? s.findIndex((b) => u >= b.x - b.w / 2 && u <= b.x + b.w / 2) : -1;
      if (col >= 0 && h < s[col].h + 0.02) best = { f, row, col, key: f.id + '.' + row + '.' + col };
    }
    return best;
  }
  data(p) { const d = this.names(p.f.id); return d ? d[this.index(p.f, p.row, p.col)] : null; }
  spot(at) { const f = FACES[at[0]], b = this.lay(f)[at[1]][at[2]]; return { f, b, at: new THREE.Vector3(f.x + f.nz * b.x, f.y + at[1] * f.rowH + b.h / 2, f.z - f.nx * b.x), n: new THREE.Vector3(f.nx, 0, f.nz), color: LEATHER[tone(f, b)].clone().multiplyScalar(b.shade) }; }

  // take one off its shelf altogether, or put it back
  hide([id, row, col], gone) { const f = FACES[id], im = this.live.get(id); if (!im) return; const m = this.place(f, row, this.lay(f)[row][col], 0, this.m); if (gone) m.scale(new THREE.Vector3(0.001, 0.001, 0.001)); this.set(im, this.index(f, row, col), m); }

  // send the card the one book that moved, not the whole case
  set(im, i, m) { im.setMatrixAt(i, m); im.instanceMatrix.addUpdateRange(i * 16, 16); im.instanceMatrix.needsUpdate = true; }

  slide(p, out) { const im = this.live.get(p.f.id); if (!im) return; this.set(im, this.index(p.f, p.row, p.col), this.place(p.f, p.row, this.lay(p.f)[p.row][p.col], out, this.m)); }

  tick(dt, eye, look, pick) {
    // the one you're looking at eases out; the last one goes back
    this.moving ??= new Map(); if (pick && !this.moving.has(pick.key)) this.moving.set(pick.key, { p: pick, v: 0 });
    for (const [k, o] of this.moving) { const to = pick && pick.key === k ? 0.07 : 0; o.v += (to - o.v) * Math.min(1, dt * 12); if (!to && o.v < 0.0005) { this.slide(o.p, 0); this.moving.delete(k); } else this.slide(o.p, o.v); }
    this.t = (this.t || 0) - dt;
    if (this.t < 0) {
      this.t = 0.2; for (const [m, d] of this.signs) { const far = m.position.distanceTo(eye); m.visible = far < d; for (const k of m.children) k.visible = far < 18; } const R = this.reach; this.queue.length = 0;
      for (const f of FACES) { const d = Math.hypot(f.x - eye.x, (f.y + 1.6 - eye.y) * 1.4, f.z - eye.z); if (d < R && !this.live.has(f.id)) this.queue.push([d, f]); else if (d > R + 2 && this.live.has(f.id)) this.away(f.id); }
      this.queue.sort((a, b) => a[0] - b[0]);
    }
    const q = this.queue[0]; if (q && (this.live.has(q[1].id) || this.bring(q[1], this.rush ? 100 : 2))) this.queue.shift();
    let face = null, best = small ? 3 : 4.2; for (const f of FACES) { const k = look.x * f.nx + look.z * f.nz; if (k > -0.3) continue; const t = ((f.x - eye.x) * f.nx + (f.z - eye.z) * f.nz) / k; const u = (eye.x + look.x * t - f.x) * f.nz - (eye.z + look.z * t - f.z) * f.nx; if (t > 0 && t < best && Math.abs(u) < f.len / 2 + 0.4 && Math.abs(eye.y - f.y - 1.5) < 2.5) { best = t; face = f; } }
    this.reading = !!face && best < 3.4; if (face) this.letter(face, eye, this.rush ? 100 : 1.6);
  }
}
