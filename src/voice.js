// voices carry from where people stand: full at arm's length, gone by the next bay but one. Sound goes straight from
// one browser to another and never through the library
const HEAR = 17, DROP = 22, MOST = 8;
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };

export class Voice {
  constructor(send) { this.send = send; this.links = new Map(); this.mic = null; this.on = false; this.muted = new Set(); }
  wake() { this.ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); }
  async toggle() {
    this.wake();
    if (this.on) { this.on = false; this.mic.getAudioTracks().forEach((t) => (t.enabled = false)); return false; }
    if (!this.mic) {
      if (!navigator.mediaDevices) throw new Error('A microphone needs the site to be on https');
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const a = this.ctx.createAnalyser(); a.fftSize = 512; this.ctx.createMediaStreamSource(this.mic).connect(a); this.own = a;
      for (const l of this.links.values()) l.tx?.sender.replaceTrack(this.mic.getAudioTracks()[0]);
    }
    this.mic.getAudioTracks().forEach((t) => (t.enabled = true)); this.on = true; return true;
  }
  link(id) {
    const pc = new RTCPeerConnection(ICE), l = { pc, wait: [], born: performance.now() }; this.links.set(id, l);
    pc.onicecandidate = (e) => { if (e.candidate) this.send(id, { ice: e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.cut(id); };
    pc.ontrack = (e) => {
      const s = e.streams[0] || new MediaStream([e.track]); this.wake();
      l.tag = new Audio(); l.tag.srcObject = s; l.tag.muted = true; l.tag.play().catch(() => {}); // Chrome won't feed a remote stream to the graph without this
      l.src = this.ctx.createMediaStreamSource(s); l.ear = this.ctx.createAnalyser(); l.ear.fftSize = 512; l.gain = this.ctx.createGain(); l.gain.gain.value = 0;
      l.pan = new PannerNode(this.ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: 1.1 }); l.src.connect(l.ear); l.src.connect(l.gain).connect(l.pan).connect(this.ctx.destination);
    };
    return l;
  }
  track() { return this.mic ? this.mic.getAudioTracks()[0] : null; }
  async call(id) { const l = this.link(id); l.tx = l.pc.addTransceiver('audio', { direction: 'sendrecv' }); if (this.track()) await l.tx.sender.replaceTrack(this.track()); await l.pc.setLocalDescription(); this.send(id, { sdp: l.pc.localDescription }); }
  async hear(id, d) {
    try {
      if (d.bye) return this.cut(id, true);
      let l = this.links.get(id);
      if (d.sdp?.type === 'offer') {
        if (l) this.cut(id, true); l = this.link(id); await l.pc.setRemoteDescription(d.sdp); l.tx = l.pc.getTransceivers()[0]; l.tx.direction = 'sendrecv'; if (this.track()) await l.tx.sender.replaceTrack(this.track()); await l.pc.setLocalDescription(); this.send(id, { sdp: l.pc.localDescription });
      } else if (d.sdp && l) await l.pc.setRemoteDescription(d.sdp);
      else if (d.ice && l) { if (l.pc.remoteDescription) await l.pc.addIceCandidate(d.ice); else l.wait.push(d.ice); return; }
      if (l) { for (const c of l.wait) await l.pc.addIceCandidate(c).catch(() => {}); l.wait = []; }
    } catch (e) { console.warn('voice', e.message); this.cut(id); }
  }
  cut(id, quiet) { const l = this.links.get(id); if (!l) return; this.links.delete(id); l.pc.close(); if (l.tag) l.tag.srcObject = null; l.pan?.disconnect(); if (!quiet) this.send(id, { bye: true }); }
  level(a) { if (!a) return 0; const b = (this.buf ??= new Float32Array(512)); a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; return Math.sqrt(s / 512); }
  tick(me, eye, look, people) {
    const near = [...people.values()].map((p) => [Math.hypot(p.at.x - eye.x, (p.at.y + 1.6 - eye.y) * 1.5, p.at.z - eye.z), p]).sort((a, b) => a[0] - b[0]);
    const want = new Set(near.slice(0, MOST).filter((n) => n[0] < HEAR && (this.on || n[1].mic)).map((n) => n[1].id)), dist = new Map(near.map((n) => [n[1].id, n[0]]));
    for (const id of this.links.keys()) if (!dist.has(id)) this.cut(id, true); else if (dist.get(id) > DROP) this.cut(id);
    for (const id of want) if (!this.links.has(id) && me < id) this.call(id).catch(() => this.cut(id, true)); // one side rings, always the same one
    for (const p of people.values()) if (!this.links.has(p.id)) p.loud = 0;
    if (!this.ctx) return;
    const L = this.ctx.listener, t = this.ctx.currentTime;
    if (L.positionX) { L.positionX.setTargetAtTime(eye.x, t, 0.05); L.positionY.setTargetAtTime(eye.y, t, 0.05); L.positionZ.setTargetAtTime(eye.z, t, 0.05); L.forwardX.setTargetAtTime(look.x, t, 0.05); L.forwardY.setTargetAtTime(look.y, t, 0.05); L.forwardZ.setTargetAtTime(look.z, t, 0.05); } else { L.setPosition(eye.x, eye.y, eye.z); L.setOrientation(look.x, look.y, look.z, 0, 1, 0); }
    for (const [id, l] of this.links) { if (!l.pan) continue; const p = people.get(id), d = dist.get(id); l.pan.positionX.setTargetAtTime(p.at.x, t, 0.06); l.pan.positionY.setTargetAtTime(p.at.y + 1.6, t, 0.06); l.pan.positionZ.setTargetAtTime(p.at.z, t, 0.06); l.gain.gain.setTargetAtTime(this.muted.has(id) ? 0 : 1.5 * Math.min(1, Math.max(0, (HEAR - d) / 6)), t, 0.1); p.loud = this.muted.has(id) ? 0 : this.level(l.ear); }
    this.self = this.on ? this.level(this.own) : 0;
  }
}
