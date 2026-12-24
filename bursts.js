// Tag bursts: a comic book word that pops up where you tag someone. It is a cosmetic from the Outfits shop
// (the Burst tab), so everyone in the match sees the burst of the player who made the tag.
// Each one is drawn once onto a canvas (smooth curves, thick ink outline, a drop shadow) and shown as a sprite
// in the name tag layer, after the comic pass, so ink lines never cut through it.
import * as THREE from 'three';

// shape: star (spiky burst), bolt (sharp, uneven spikes), cloud (round puffs) or blob (a paint splat in the team's color)
export const BURST_LOOKS = {
  splat: { word: 'SPLAT!', shape: 'blob', fill: null, ink: '#ffffff' },
  pow: { word: 'POW!', shape: 'star', fill: ['#fff57a', '#ffc21a'], ink: '#e8231f', spikes: 12 },
  bam: { word: 'BAM!', shape: 'star', fill: ['#9df4ff', '#26b9ea'], ink: '#10307a', spikes: 14 },
  boom: { word: 'BOOM!', shape: 'cloud', fill: ['#ffc04a', '#ff6a1a'], ink: '#fff3a6' },
  zap: { word: 'ZAP!', shape: 'bolt', fill: ['#c99bff', '#7b2ff0'], ink: '#ffe94a', spikes: 11 },
  wham: { word: 'WHAM!', shape: 'star', fill: ['#ff9be0', '#ff2f9a'], ink: '#ffffff', spikes: 16 },
  kapow: { word: 'KAPOW!', shape: 'star', fill: ['#fff4b8', '#e2a414'], ink: '#ffffff', spikes: 18, shine: true },
};
const W = 512, H = 384, INK = '#14161a';
const FONT = (px) => 'italic 900 ' + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, "Arial Black", sans-serif';

// a fixed pseudo random sequence, so a burst always has the same outline
function rng(seed) { let s = seed >>> 0; return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0; return (s >>> 8) / 16777216; }; }

function outline(c, look, cx, cy, rx, ry) {
  c.beginPath();
  if (look.shape === 'star' || look.shape === 'bolt') {
    const n = look.spikes, r = rng(n * 977 + look.word.length), sharp = look.shape === 'bolt';
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2 + (sharp ? (r() - 0.5) * 0.22 : 0);
      const k = i % 2 === 0 ? (sharp ? 0.86 + r() * 0.2 : 0.95 + r() * 0.08) : (sharp ? 0.5 + r() * 0.1 : 0.7 + r() * 0.05);
      const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
  } else if (look.shape === 'cloud') { // round puffs around an ellipse, joined into one shape
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * rx * 0.7, y = cy + Math.sin(a) * ry * 0.66, pr = (i % 2 ? 0.34 : 0.4) * ry;
      c.moveTo(x + pr, y); c.arc(x, y, pr, 0, Math.PI * 2);
    }
    c.moveTo(cx + rx * 0.72, cy); c.ellipse(cx, cy, rx * 0.72, ry * 0.7, 0, 0, Math.PI * 2);
  } else { // a paint splat: a round body, a few round drops flung out, and two drips
    c.ellipse(cx, cy, rx * 0.74, ry * 0.68, 0, 0, Math.PI * 2);
    const r = rng(4242);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4, d = 0.8 + r() * 0.12, pr = ry * (0.1 + r() * 0.08), x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      c.moveTo(x + pr, y); c.arc(x, y, pr, 0, Math.PI * 2);
    }
    for (const dx of [-0.32, 0.22]) { // drips running down from the bottom edge
      const x = cx + rx * dx, top = cy + ry * 0.5, len = ry * (dx < 0 ? 0.42 : 0.3), w = ry * 0.075;
      c.moveTo(x + w, top); c.lineTo(x + w, top + len); c.arc(x, top + len, w, 0, Math.PI); c.lineTo(x - w, top); c.closePath(); // same turning way as the rest, so it adds on
    }
  }
}

function draw(look, teamCss) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const cx = W / 2, cy = H / 2 - 6, rx = W * 0.44, ry = H * 0.4;
  c.lineJoin = look.shape === 'cloud' || look.shape === 'blob' ? 'round' : 'miter'; c.miterLimit = 6;
  // drop shadow, then a thick ink line, then the fill over its inner half: only the outer edge stays inked,
  // even where the round puffs of a cloud or splat overlap
  c.save(); c.translate(9, 11); outline(c, look, cx, cy, rx, ry); c.fillStyle = 'rgba(10,12,16,0.55)'; c.fill('nonzero'); c.restore();
  outline(c, look, cx, cy, rx, ry); c.lineWidth = 22; c.strokeStyle = INK; c.stroke();
  if (look.fill) { const g = c.createRadialGradient(cx - rx * 0.15, cy - ry * 0.25, 10, cx, cy, rx); g.addColorStop(0, look.fill[0]); g.addColorStop(1, look.fill[1]); c.fillStyle = g; }
  else c.fillStyle = teamCss || '#2f7bff';
  c.fill('nonzero');
  if (look.shine) { // a few four point sparkles for the gold one
    c.fillStyle = '#ffffff';
    for (const [x, y, s] of [[0.2, 0.24, 26], [0.83, 0.3, 20], [0.76, 0.8, 24], [0.15, 0.74, 16]]) {
      const px = x * W, py = y * H; c.beginPath(); c.moveTo(px, py - s);
      c.quadraticCurveTo(px, py, px + s, py); c.quadraticCurveTo(px, py, px, py + s); c.quadraticCurveTo(px, py, px - s, py); c.quadraticCurveTo(px, py, px, py - s); c.fill();
    }
  }
  // the word: slanted a little, with a thick ink outline and a lighter edge on top
  c.save(); c.translate(cx, cy + 4); c.rotate(-0.1);
  let px = 132; c.font = FONT(px); const want = rx * (look.word.length > 5 ? 1.42 : 1.3);
  const m = c.measureText(look.word).width; if (m > want) { px = Math.floor(px * want / m); c.font = FONT(px); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = Math.round(px * 0.2); c.strokeStyle = INK; c.strokeText(look.word, 4, 6);
  c.strokeText(look.word, 0, 0); c.fillStyle = look.ink; c.fillText(look.word, 0, 0);
  c.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const LIFE = 0.95; // seconds on screen
export class Bursts {
  constructor(layer) { this.layer = layer; this.tex = new Map(); this.live = []; this.free = []; }
  texture(id, teamCss) {
    const look = BURST_LOOKS[id]; if (!look) return null;
    const key = look.fill ? id : id + teamCss; let t = this.tex.get(key);
    if (!t) { t = draw(look, teamCss); this.tex.set(key, t); }
    return t;
  }
  // id: the burst the tagger wears ('none' or unknown shows nothing); at: where the paint hit; size: width in meters up close
  pop(id, at, teamCss, camera, size = 1.5) {
    const map = this.texture(id, teamCss); if (!map || !at) return null;
    const d = camera.position.distanceTo(at); if (d > 75) return null;
    let s = this.free.pop();
    if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false })); s.renderOrder = 8; }
    s.material.map = map; s.material.opacity = 1; s.material.rotation = (Math.random() - 0.5) * 0.3; s.material.needsUpdate = true;
    s.position.set(at.x, at.y + 0.35, at.z);
    s.userData.t = 0; s.userData.w = Math.max(size, d * 0.1); // far away it stays big enough to read
    s.scale.set(0.01, 0.01, 1);
    this.layer.add(s); this.live.push(s);
    if (this.live.length > 6) this.drop(this.live[0]);
    return s;
  }
  drop(s) { const i = this.live.indexOf(s); if (i >= 0) this.live.splice(i, 1); this.layer.remove(s); this.free.push(s); }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i], u = s.userData; u.t += dt; const t = u.t;
      if (t >= LIFE) { this.drop(s); continue; }
      // pop out past full size, settle, hold while drifting up a little, then grow slightly as it fades
      let k;
      if (t < 0.11) { const x = t / 0.11; k = 0.25 + (1.14 - 0.25) * (1 - (1 - x) * (1 - x)); }
      else if (t < 0.2) k = 1.14 - 0.14 * ((t - 0.11) / 0.09);
      else k = 1 + Math.max(0, t - 0.66) * 0.45;
      s.material.opacity = t < 0.66 ? 1 : Math.max(0, 1 - (t - 0.66) / (LIFE - 0.66));
      s.position.y += dt * 0.28;
      s.scale.set(u.w * k, u.w * k * (H / W), 1);
    }
  }
  clear() { while (this.live.length) this.drop(this.live[0]); }
}
