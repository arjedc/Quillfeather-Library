// the book you were shown to: a line of light drawn round it, and its name beside it
import * as THREE from 'three';
import { time } from './surfaces.js';
const PAD = 0.09;
export class Mark {
  constructor(scene) {
    this.k = 0; this.u = { size: { value: new THREE.Vector2() }, k: { value: 0 }, uTime: time };
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: this.u,
      vertexShader: 'varying vec2 v; uniform vec2 size; void main() { v = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * size, 0.0, 1.0); }',
      // the line never gets thinner than a pixel or two, so it still shows from across the room
      fragmentShader: `varying vec2 v; uniform vec2 size; uniform float k, uTime;
        void main() { vec2 h = size * 0.5 - ${PAD.toFixed(3)}, q = abs(v) - h + 0.004; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.004, w = max(0.0022, fwidth(d) * 1.1);
          float line = 1.0 - smoothstep(w * 0.6, w * 1.5, abs(d)), halo = d > 0.0 ? exp(-d * 42.0) * smoothstep(${PAD.toFixed(3)}, 0.03, d) : exp(d * 190.0) * 0.5, p = 0.88 + 0.12 * sin(uTime * 2.6);
          gl_FragColor = vec4((vec3(0.80, 0.93, 1.0) * line * 2.6 + vec3(0.25, 0.55, 1.0) * halo * 0.75) * k * p, 1.0); }` }));
    const c = (this.c = document.createElement('canvas')); c.width = 1024; c.height = 224; this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace;
    this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.t, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); this.s.scale.set(0.8, 0.175, 1); this.s.center.set(0.5, 0);
    for (const x of [this.m, this.s]) { x.visible = false; x.renderOrder = 21; scene.add(x); }
  }
  show(stacks, at, title, author) {
    const s = stacks.spot(at), m = stacks.place(s.f, at[1], s.b, 0.08, new THREE.Matrix4()), p = new THREE.Vector3(0, 0.5, 0).applyMatrix4(m); this.u.size.value.set(s.b.w + 0.01 + PAD * 2, s.b.h + 0.012 + PAD * 2);
    this.m.position.copy(p); this.m.rotation.set(0, Math.atan2(s.n.x, s.n.z), s.b.lean, 'YXZ'); this.s.position.copy(p).addScaledVector(s.n, 0.05).y += s.b.h / 2 + 0.035;
    const g = this.c.getContext('2d'), fit = (t, font, size, max) => { g.font = `${font}${size}px "IM Fell English", Georgia, serif`; while (t.length > 4 && g.measureText(t).width > max) t = t.replace(/…$/, '').slice(0, -2).trimEnd() + '…'; return [t, g.measureText(t).width]; };
    g.clearRect(0, 0, 1024, 224); g.textAlign = 'center'; g.textBaseline = 'middle'; const [b, wb] = fit(author || '', 'italic ', 44, 900), [a, wa] = fit(title, '', 62, 940), W = Math.max(wa, wb) + 64;
    g.fillStyle = 'rgba(12, 9, 10, .86)'; g.beginPath(); g.roundRect(512 - W / 2, 30, W, 176, 10); g.fill(); g.strokeStyle = 'rgba(190, 225, 255, .65)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#f6ead0'; g.fillText(a, 512, author ? 92 : 118); g.font = 'italic 44px "IM Fell English", Georgia, serif'; g.fillStyle = '#b9cfe2'; g.fillText(b, 512, 158); this.t.needsUpdate = true; this.on = true;
  }
  hide() { this.on = false; }
  // named: whether you're already being told the title because you're looking straight at it
  tick(dt, eye, named) {
    this.k += ((this.on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 5)); if (!this.on && this.k < 0.02) this.k = 0; this.u.k.value = this.k; this.m.visible = this.k > 0; const o = this.s.material; o.opacity += ((this.on && !named ? 1 : 0) - o.opacity) * (1 - Math.exp(-dt * 7)); this.s.visible = this.k > 0 && o.opacity > 0.02;
    // about the same size to read from anywhere near
    const z = Math.min(4, Math.max(0.6, this.s.position.distanceTo(eye) / 1.5)); this.s.scale.set(0.8 * z, 0.175 * z, 1);
  }
}
