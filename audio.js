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
  // target practice: a wooden knock as a target flips up, and a bell when you hit one (two notes for the middle)
  knock(dist = 0) { if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol(dist * 0.5); this.noiseHit(t, 'bandpass', 900, 3, 0.35 * v, 0.05); this.noiseHit(t + 0.012, 'lowpass', 320, 0.8, 0.25 * v, 0.07); }
  ding(bull) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    for (const [f, d] of bull ? [[1319, 0], [1976, 0.08]] : [[1568, 0]]) for (const [m, pk] of [[1, 0.16], [2.76, 0.035]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      this.env(g, t + d, 0.003, pk, 0.45); o.connect(g).connect(this.out); o.start(t + d); o.stop(t + d + 0.5);
    }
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
  // ---------- music for the menus: a relaxed, sunny loop made on the fly ----------
  // four chords (F major 7, G, E minor 7, A minor 7) with a warm pad, soft plucked keys, a round bass and light drums;
  // every other pass a simple melody comes in. It fades in on the menus and out when a match starts.
  music(on) {
    if (!this.ctx || !!on === !!this.musOn) return; this.musOn = !!on;
    const c = this.ctx, t = c.currentTime;
    if (!this.musG) {
      this.musG = c.createGain(); this.musG.gain.value = 0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
      this.musBus = c.createGain(); this.musBus.gain.value = 1; this.musBus.connect(comp).connect(this.musG).connect(this.out);
      // a little room: a soft echo on the keys and the melody
      this.musFx = c.createGain(); this.musFx.gain.value = 0.22; const dl = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter();
      dl.delayTime.value = 60 / this.BPM * 0.75; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 2400;
      this.musFx.connect(dl).connect(lp).connect(fb).connect(dl); lp.connect(this.musBus);
    }
    this.musG.gain.cancelScheduledValues(t); this.musG.gain.setTargetAtTime(on ? 0.55 : 0, t, on ? 0.9 : 0.35);
    if (on && !this.musTimer) { this.musStep = 0; this.musNext = t + 0.15; this.musTimer = setInterval(() => this.musTick(), 40); }
    if (!on) { clearTimeout(this.musStop); this.musStop = setTimeout(() => { if (!this.musOn) { clearInterval(this.musTimer); this.musTimer = null; } }, 2500); }
  }
  get BPM() { return 92; }
  musTick() {
    const c = this.ctx, step = 60 / this.BPM / 4;
    if (this.musNext < c.currentTime - 0.3) this.musNext = c.currentTime + 0.05; // after a stall (a hidden tab), pick up again instead of rushing to catch up
    while (this.musNext < c.currentTime + 0.2) { this.musPlay(this.musStep, this.musNext, step); this.musNext += step; this.musStep++; }
  }
  musPlay(n, t, step) {
    const CH = [[53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [57, 60, 64, 67]], BASS = [41, 43, 40, 45];
    const MEL = [[[0, 72, 4], [4, 69, 2], [6, 72, 2], [8, 76, 6], [14, 74, 2]], [[0, 74, 4], [4, 71, 2], [6, 74, 2], [8, 79, 6], [14, 76, 2]],
      [[0, 76, 4], [4, 74, 2], [6, 71, 2], [8, 74, 4], [12, 72, 4]], [[0, 72, 6], [8, 69, 4], [12, 67, 2], [14, 69, 2]]];
    const s = n % 16, bar = Math.floor(n / 16), b = bar % 4, pass = Math.floor(bar / 4), ch = CH[b], bus = this.musBus;
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const tone = (m, at, dur, type, peak, dest, a = 0.006) => { // one note with a quick rise and a smooth fall
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + dur);
      o.connect(g); for (const d of dest) g.connect(d); o.start(at); o.stop(at + a + dur + 0.05);
    };
    if (s === 0) { // the pad: the whole chord for the bar, two slightly detuned voices through a soft filter
      const f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), len = step * 16; f.type = 'lowpass'; f.frequency.value = 1150; f.connect(g).connect(bus);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.5); g.gain.setValueAtTime(0.05, t + len - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.5);
      for (const m of ch) for (const det of [-6, 6]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + len + 0.6); }
    }
    // the bass: root notes with a little bounce
    const bs = { 0: [0, 5], 7: [0, 1.5], 8: [0, 4], 14: [12, 1.5] }[s]; if (bs) { tone(BASS[b] + bs[0], t, step * bs[1], 'sine', 0.2, [bus], 0.01); tone(BASS[b] + bs[0] + 12, t, step * bs[1] * 0.7, 'triangle', 0.04, [bus], 0.01); } // (the upper voice lets phone speakers carry it)
    // the keys: a gentle arpeggio up and down the chord, an octave up, in eighths
    if (s % 2 === 0) { const ord = [0, 1, 2, 3, 2, 1, 2, 3][s / 2]; tone(ch[ord] + 12, t, step * 2.4, 'triangle', s % 4 === 0 ? 0.05 : 0.035, [bus, this.musFx]); tone(ch[ord] + 24, t, step * 1.1, 'sine', 0.014, [bus, this.musFx], 0.003); } // with a soft bell on top
    // drums: a soft kick, a light snare on two and four, and closed hats
    if (s === 0 || s === 8 || (s === 10 && b === 3)) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); this.env(g, t, 0.003, 0.32, 0.22); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.3); }
    if (s === 4 || s === 12) { this.noiseHit(t, 'bandpass', 1900, 0.8, 0.09, 0.11, bus); this.noiseHit(t, 'highpass', 5000, 0.7, 0.07, 0.07, bus); }
    if (s % 2 === 0 && pass > 0) this.noiseHit(t, 'highpass', 7600, 0.8, s % 4 === 2 ? 0.07 : 0.035, 0.035, bus); // the hats come in after the first pass
    // the melody, every other pass
    if (pass % 2 === 1) for (const [ms, m, len] of MEL[b]) if (ms === s) { tone(m, t, step * len * 0.9, 'sine', 0.09, [bus, this.musFx], 0.015); tone(m + 12, t, step * len * 0.5, 'triangle', 0.022, [bus, this.musFx], 0.015); }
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
