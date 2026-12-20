// Synthesized sound effects (no audio files needed).
export class Sfx {
  constructor() { this.ctx = null; this.vol = 0.7; }
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol;
    const comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 1.5; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  get ok() { return !!this.ctx && this.ctx.state === 'running'; }
  noiseBurst({ dur = 0.2, freq = 1000, q = 0.7, type = 'lowpass', gain = 1, attack = 0.002, sweep = null }) {
    const c = this.ctx, t = c.currentTime, src = c.createBufferSource(); src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  tone({ freq = 440, to = null, dur = 0.2, type = 'sine', gain = 0.3, attack = 0.005 }) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  // outdoor slapback echo for gunshots
  echoBus() {
    if (this.echo) return this.echo;
    const c = this.ctx, d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(), out = c.createGain();
    d.delayTime.value = 0.16; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 1400; out.gain.value = 0.35;
    d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out); out.connect(this.master);
    this.echo = d; return d;
  }
  layer(dest, { dur, freq, q = 0.7, type = 'lowpass', gain, sweep = null, attack = 0.001 }) {
    const c = this.ctx, t = c.currentTime, src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); if (dest) g.connect(dest); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  shot(kind = 'rifle') {
    if (!this.ok) return; const e = this.echoBus();
    if (kind === 'pistol') {
      this.layer(e, { dur: 0.09, freq: 3800, sweep: 900, gain: 0.85, type: 'bandpass', q: 0.8 });
      this.layer(e, { dur: 0.22, freq: 1400, sweep: 300, gain: 0.5 });
      this.tone({ freq: 180, to: 60, dur: 0.08, type: 'triangle', gain: 0.45 });
    } else if (kind === 'shotgun') {
      this.layer(e, { dur: 0.35, freq: 2200, sweep: 200, gain: 1.0 });
      this.layer(e, { dur: 0.8, freq: 500, sweep: 80, gain: 0.5, attack: 0.004 });
      this.tone({ freq: 95, to: 32, dur: 0.3, type: 'sine', gain: 0.9 });
      this.layer(null, { dur: 0.05, freq: 6000, gain: 0.4, type: 'highpass' });
    } else {
      this.layer(e, { dur: 0.13, freq: 3200, sweep: 500, gain: 0.85 });
      this.layer(e, { dur: 0.45, freq: 900, sweep: 120, gain: 0.32, attack: 0.003 });
      this.tone({ freq: 150, to: 42, dur: 0.11, type: 'triangle', gain: 0.65 });
      this.layer(null, { dur: 0.03, freq: 7000, gain: 0.3, type: 'highpass' });
    }
  }
  mech(kind) { // weapon handling sounds
    if (!this.ok) return;
    const click = (f, g = 0.35, d = 0.05) => { this.noiseBurst({ dur: d, freq: f, type: 'bandpass', q: 4, gain: g }); this.tone({ freq: f / 6, dur: 0.03, type: 'square', gain: 0.03 }); };
    if (kind === 'magout') click(2200, 0.4, 0.06);
    if (kind === 'magin') { click(1600, 0.5, 0.05); setTimeout(() => click(2600, 0.35, 0.04), 60); }
    if (kind === 'bolt') { click(3000, 0.45, 0.05); setTimeout(() => click(2000, 0.55, 0.07), 110); }
    if (kind === 'slide') { click(3400, 0.4, 0.04); setTimeout(() => click(2400, 0.5, 0.05), 80); }
    if (kind === 'pump') { this.noiseBurst({ dur: 0.1, freq: 1200, type: 'bandpass', q: 2, gain: 0.5 }); setTimeout(() => this.noiseBurst({ dur: 0.09, freq: 1800, type: 'bandpass', q: 2, gain: 0.55 }), 170); }
    if (kind === 'shell') click(1300, 0.4, 0.05);
    if (kind === 'swap') { this.noiseBurst({ dur: 0.12, freq: 900, gain: 0.18 }); setTimeout(() => click(2500, 0.25, 0.04), 160); }
    if (kind === 'dry') this.tone({ freq: 2600, dur: 0.025, type: 'square', gain: 0.07 });
  }
  headshot() { if (!this.ok) return; this.tone({ freq: 2400, to: 1900, dur: 0.12, type: 'sine', gain: 0.16 }); this.tone({ freq: 3600, dur: 0.08, type: 'sine', gain: 0.07 }); }
  kill() { if (!this.ok) return; this.tone({ freq: 900, to: 600, dur: 0.12, type: 'triangle', gain: 0.12 }); }
  casing() { if (!this.ok) return; const f = 4000 + Math.random() * 2500; setTimeout(() => this.tone({ freq: f, dur: 0.05, type: 'sine', gain: 0.025 }), 380 + Math.random() * 200); }
  hit() { if (!this.ok) return; this.tone({ freq: 1800, to: 1200, dur: 0.06, type: 'square', gain: 0.08 }); }
  explode(dist = 30) { if (!this.ok) return; const g = Math.min(1, 40 / (dist + 10)); this.noiseBurst({ dur: 1.4, freq: 900, sweep: 60, gain: g, attack: 0.005 }); this.tone({ freq: 70, to: 25, dur: 0.8, type: 'sine', gain: g * 0.8 }); }
  laser(dist = 30) { if (!this.ok) return; const g = Math.min(0.25, 8 / (dist + 10)); this.tone({ freq: 1400, to: 180, dur: 0.22, type: 'sawtooth', gain: g }); }
  enemyShot(dist = 30) { if (!this.ok) return; const g = Math.min(0.5, 14 / (dist + 10)); this.noiseBurst({ dur: 0.18, freq: 1600, sweep: 300, gain: g }); this.tone({ freq: 110, to: 50, dur: 0.1, type: 'triangle', gain: g * 0.5 }); }
  thud() { if (!this.ok) return; this.noiseBurst({ dur: 0.25, freq: 300, gain: 0.35 }); }
  reload() { if (!this.ok) return; const c = this.ctx; [0, 0.55, 1.35].forEach((d, i) => setTimeout(() => { this.noiseBurst({ dur: 0.07, freq: 3000 + i * 500, type: 'bandpass', q: 3, gain: 0.5 }); this.tone({ freq: 500 + i * 200, dur: 0.05, type: 'square', gain: 0.05 }); }, d * 1000)); }
  click() { if (!this.ok) return; this.tone({ freq: 2500, dur: 0.03, type: 'square', gain: 0.06 }); }
  jump() { if (!this.ok) return; this.noiseBurst({ dur: 0.12, freq: 500, gain: 0.15 }); }
  hurt() { if (!this.ok) return; this.tone({ freq: 220, to: 110, dur: 0.18, type: 'sawtooth', gain: 0.12 }); this.noiseBurst({ dur: 0.15, freq: 800, gain: 0.3 }); }
  pickup() { if (!this.ok) return; this.tone({ freq: 660, dur: 0.1, type: 'triangle', gain: 0.2 }); setTimeout(() => this.tone({ freq: 990, dur: 0.15, type: 'triangle', gain: 0.2 }), 90); }
  alarm() { if (!this.ok) return; [0, 0.35, 0.7].forEach(d => setTimeout(() => this.tone({ freq: 880, to: 600, dur: 0.28, type: 'square', gain: 0.07 }), d * 1000)); }
  clear() { if (!this.ok) return; [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone({ freq: f, dur: 0.25, type: 'triangle', gain: 0.15 }), i * 110)); }
  startHum() {
    if (!this.ctx || this.hum) return;
    const c = this.ctx; this.hum = c.createGain(); this.hum.gain.value = 0; this.hum.connect(this.master);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 2; f.connect(this.hum);
    [118, 121.5, 236].forEach(fr => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); });
  }
  setHum(v) { if (this.hum) this.hum.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2); }
}
