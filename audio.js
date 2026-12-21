// Sounds made on the fly with Web Audio: the pneumatic pop of a marker, paint breaking, the ref's whistle, and a quiet park.
export class Sfx {
  constructor() { this.ctx = null; this.volume = 0.8; this.muted = false; }
  setMuted(m) { this.muted = !!m; if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03); }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : this.volume;
      this.lp = this.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.5; // muffles everything during slow motion
      this.out.connect(this.lp).connect(this.ctx.destination);
      const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.startAmbience();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  noiseHit(t, type, freq, q, peak, dec, dest) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); this.env(g, t, 0.002, peak, dec);
    s.connect(f).connect(g).connect(dest || this.out); s.start(t, Math.random() * 0.5); s.stop(t + dec + 0.05);
  }
  vol(dist) { return Math.max(0.03, 1 / (1 + (dist || 0) * 0.12)); }
  shot(dist = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol(dist);
    this.noiseHit(t, 'bandpass', 1500 + Math.random() * 300, 1.2, 0.5 * v, 0.06);
    this.noiseHit(t, 'highpass', 4200, 0.7, 0.18 * v, 0.03);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.06);
    this.env(g, t, 0.002, 0.45 * v, 0.07); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.1);
  }
  // paint flying past your head: a quick falling hiss
  whiz() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 4;
    f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.14);
    const g = this.ctx.createGain(); this.env(g, t, 0.02, 0.22, 0.13); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5); s.stop(t + 0.2);
  }
  // a paint grenade: a soft lob, then a deep wet whump
  toss(dist = 0) { if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol(dist); this.noiseHit(t, 'highpass', 5200, 0.8, 0.12 * v, 0.02); this.noiseHit(t + 0.03, 'bandpass', 700, 0.7, 0.16 * v, 0.16); }
  boom(dist = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol(dist * 0.6);
    this.noiseHit(t, 'lowpass', 520, 0.7, 0.95 * v, 0.38); this.noiseHit(t + 0.012, 'bandpass', 1300, 1.1, 0.42 * v, 0.2);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.28);
    this.env(g, t, 0.004, 0.8 * v, 0.32); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.4);
  }
  // a paint firework at the end of a match: a soft pop, then a little crackle as it spreads
  firework(dist = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol(dist * 0.5) * 0.7;
    this.noiseHit(t, 'lowpass', 700, 0.8, 0.6 * v, 0.22);
    for (let i = 0; i < 6; i++) this.noiseHit(t + 0.12 + Math.random() * 0.45, 'highpass', 3200 + Math.random() * 2500, 1.2, 0.12 * v, 0.03);
  }
  splat(dist = 0) { if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol(dist); this.noiseHit(t, 'lowpass', 900 + Math.random() * 400, 0.8, 0.35 * v, 0.09); }
  tagged() { if (!this.ctx) return; const t = this.ctx.currentTime; this.noiseHit(t, 'lowpass', 700, 0.9, 0.9, 0.16); this.noiseHit(t, 'bandpass', 2400, 2, 0.3, 0.05); }
  hitConfirm() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [f, d] of [[880, 0], [1320, 0.07]]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; this.env(g, t + d, 0.005, 0.18, 0.12); o.connect(g).connect(this.out); o.start(t + d); o.stop(t + d + 0.2); } }
  whistle(long = false) {
    if (!this.ctx) return; const t = this.ctx.currentTime, dur = long ? 0.9 : 0.45;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.setValueAtTime(0.22, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 32; lg.gain.value = 120; lfo.connect(lg);
    for (const f of [2750, 2950]) { const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; lg.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + dur); }
    g.connect(this.out); lfo.start(t); lfo.stop(t + dur);
  }
  // the flag changes hands: a bright rising call when your team gets it, a falling one when they do
  flag(good) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    for (const [f, d] of good ? [[659, 0], [880, 0.08], [1175, 0.16]] : [[622, 0], [415, 0.11]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f;
      this.env(g, t + d, 0.008, 0.2, 0.24); o.connect(g).connect(this.out); o.start(t + d); o.stop(t + d + 0.35);
    }
  }
  // several tags in a row: a quick rising run of notes, one more for each tag
  streak(n) { if (!this.ctx) return; const t = this.ctx.currentTime, notes = [659, 784, 988, 1175, 1319, 1568].slice(0, Math.min(6, n + 1)); notes.forEach((f, i) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; this.env(g, t + 0.1 + i * 0.065, 0.005, 0.13, 0.16); o.connect(g).connect(this.out); o.start(t + 0.1 + i * 0.065); o.stop(t + 0.1 + i * 0.065 + 0.25); }); }
  beep(high = false) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = high ? 1046 : 660; this.env(g, t, 0.01, 0.2, high ? 0.45 : 0.18); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.6); }
  // the jetpack's roar: one soft looping rush, louder while you burn and for jetpacks close by
  jet(level) {
    if (!this.ctx) return;
    if (!this.jetG) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
      this.jetG = this.ctx.createGain(); this.jetG.gain.value = 0; this.jetF = bp;
      src.connect(bp).connect(lp).connect(this.jetG).connect(this.out); src.start();
    }
    const t = this.ctx.currentTime, v = Math.max(0, Math.min(1, level));
    this.jetG.gain.setTargetAtTime(0.32 * v, t, v > (this.jetV || 0) ? 0.04 : 0.12); this.jetF.frequency.setTargetAtTime(420 + 260 * v, t, 0.1); this.jetV = v;
  }
  land(hard) { if (!this.ctx) return; const t = this.ctx.currentTime; this.noiseHit(t, 'lowpass', 260, 0.7, 0.25 + 0.3 * hard, 0.12); }
  // slow motion: everything sounds muffled and far away, with a low whoosh as time slows down
  slowmo(on) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(on ? 650 : 20000, t, on ? 0.06 : 0.18);
    if (on) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.7); this.env(g, t, 0.04, 0.22, 0.8); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.9); }
  }
  click() { if (!this.ctx) return; const t = this.ctx.currentTime; this.noiseHit(t, 'highpass', 3000, 0.7, 0.12, 0.02); }
  startAmbience() {
    const t = this.ctx.currentTime;
    // a soft breeze
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.025; s.connect(f).connect(g).connect(this.out); s.start(t);
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.015; lfo.connect(lg).connect(g.gain); lfo.start(t);
    // birds now and then by day, crickets after dark
    const chirp = () => {
      if (!this.ctx) return;
      if (this.night) { this.crickets(); setTimeout(chirp, 900 + Math.random() * 2200); return; }
      const t0 = this.ctx.currentTime, n = 2 + Math.floor(Math.random() * 4), base = 2600 + Math.random() * 1800;
      for (let i = 0; i < n; i++) {
        const o = this.ctx.createOscillator(), gg = this.ctx.createGain(), st = t0 + i * (0.09 + Math.random() * 0.05);
        o.type = 'sine'; o.frequency.setValueAtTime(base, st); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), st + 0.05);
        this.env(gg, st, 0.01, 0.025, 0.06); o.connect(gg).connect(this.out); o.start(st); o.stop(st + 0.1);
      }
      setTimeout(chirp, 2500 + Math.random() * 6000);
    };
    setTimeout(chirp, 1500);
  }
  // a cricket: a quick run of soft, high pulses, panned a little to one side so a few of them sound spread around the park
  crickets() {
    const t0 = this.ctx.currentTime, f = 4200 + Math.random() * 900, n = 3 + Math.floor(Math.random() * 4), gap = 0.055 + Math.random() * 0.02;
    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null; if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.out); }
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
      const st = t0 + r * (n * gap + 0.18) + i * gap, o = this.ctx.createOscillator(), gg = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; this.env(gg, st, 0.006, 0.012, 0.03); o.connect(gg).connect(pan || this.out); o.start(st); o.stop(st + 0.05);
    }
  }
}
