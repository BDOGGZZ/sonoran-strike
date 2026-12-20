// W Paradise Dr between N 33rd Ave and N 35th Ave, house by house, matched to a Google Street View
// walk-through of the street (March 2025). Keys are building indexes in maps/home_osm.json.
// Fields: wall / trim / roof colors, roof 'gable' (ridge parallel to the street) or 'hip',
// fg = color of a front-facing gable (siding), gar = garage | carport | open | converted,
// door = garage door color, yard = lawn | dirt | gravel | red, and a list of yard extras.
import * as THREE from 'three';

const W = 0xf0ece4; // white trim
export const STREET = {
  // ---- north side (even numbers), east to west ----
  659: { addr: 3302, wall: 0x8e6050, trim: W, roof: 0x7d7062, roofType: 'gable', fg: 0x5a3a28, gar: 'garage', door: 0xf4f4f0, yard: 'lawn', x: ['goal', 'chimney', 'hedge'], cars: [['drive', 'sedan', 0xb8bcc2], ['drive2', 'sedan', 0x3a3d42]] },
  734: { addr: 3308, wall: 0x6f8090, trim: W, roof: 0x6b6e70, roofType: 'gable', fg: 0x66788a, gar: 'carport', yard: 'dirt', x: ['hedge', 'cooler', 'trailer'], cars: [['drive2', 'sedan', 0xb4b8bc]] },
  735: { addr: 3314, wall: 0x7c8a94, trim: W, roof: 0x707274, roofType: 'gable', gar: 'garage', door: 0xeeeeea, yard: 'lawn', x: ['dead', 'bins'], cars: [['drive', 'suv', 0x2b2b2e]] },
  733: { addr: 3320, wall: 0xcdb08a, trim: W, roof: 0x7a6e62, roofType: 'gable', fg: 0xc4a680, gar: 'carport', yard: 'dirt', x: ['chimney', 'dead'], cars: [['curb', 'truck', 0xf2f2f0], ['port', 'suv', 0x8a8d92]] },
  732: { addr: 3326, wall: 0x8a9a8a, trim: W, roof: 0x6c6e6a, roofType: 'gable', gar: 'garage', door: 0xeeeeea, yard: 'lawn', grille: 0xf4f4f0, x: ['rust', 'hoop', 'worktruck'], cars: [['drive', 'suv', 0xc0c4c8]] },
  730: { addr: 3332, wall: 0xb39a7e, trim: W, roof: 0x7a6a5a, roofType: 'hip', gar: 'carport', yard: 'dirt', x: ['boat'], cars: [] },
  731: { addr: 3338, wall: 0xe2e0da, trim: W, roof: 0x9a9a96, roofType: 'gable', fg: 0xe8e6e0, gar: 'garage', door: 0xf4f4f0, yard: 'red', x: ['porthole', 'bins', 'sunburst'], cars: [['curb', 'suv', 0xeeeeea]] },
  724: { addr: 3344, wall: 0x8798a4, trim: W, roof: 0x5e6062, roofType: 'gable', gar: 'garage', door: 0x4a4e52, yard: 'dirt', x: ['boxtruck'], cars: [['drive2', 'suv', 0x2050c0]] },
  725: { addr: 3350, wall: 0xeeeeea, trim: W, roof: 0x9aa094, roofType: 'gable', gar: 'carport', yard: 'dirt', grille: 0x2a2a2a, x: ['brick'], cars: [['port', 'sedan', 0xf2f2f2], ['curb', 'suv', 0x55575a]] },
  189: { addr: 3402, wall: 0xe6e4dc, trim: W, roof: 0x8a8478, roofType: 'gable', fg: 0xe6e4dc, gar: 'carport', yard: 'lawn', x: ['porthole'], cars: [['curb', 'suv', 0xf0f0ee], ['port', 'sedan', 0x8a8d92]] },
  188: { addr: 3408, wall: 0xd8ccb4, trim: W, roof: 0x8c7864, roofType: 'gable', gar: 'open', yard: 'dirt', fence: 'picket', x: ['hedge', 'tree', 'inflatables'], cars: [['curb', 'sedan', 0xf4f4f4], ['curb2', 'suv', 0xf0f0f0]] },
  186: { addr: 3414, wall: 0xe0d4bc, trim: W, roof: 0x806e5c, roofType: 'gable', fg: 0xe8dcc4, gar: 'garage', door: 0xf0ece4, yard: 'lawn', x: ['porch', 'hedge'], cars: [['drive', 'sedan', 0x1d3a6e], ['curb', 'sedan', 0xb8bcc2]] },
  187: { addr: 3420, wall: 0x8a5242, trim: W, roof: 0x6e6258, roofType: 'hip', gar: 'carport', yard: 'dirt', x: ['hoop', 'tree', 'tree', 'planters', 'patio'], cars: [['port', 'sedan', 0x3a3c40], ['curb', 'sedan', 0x2b2b2e]] },
  159: { addr: 3426, wall: 0xc9ad88, trim: W, roof: 0x7a7064, roofType: 'gable', gar: 'garage', door: 0xf4f4f0, yard: 'dirt', x: [], cars: [['drive', 'truck', 0x8a8d92], ['curb', 'sedan', 0xe5e5e0]] },
  160: { addr: 3432, wall: 0xc4bcae, trim: W, roof: 0x6c6c6a, roofType: 'gable', gar: 'carport', yard: 'dirt', x: ['bins', 'chain'], cars: [['port', 'suv', 0x7a1418], ['curb', 'sedan', 0xf2f2f2]] },
  158: { addr: 3438, wall: 0xd2a08c, trim: W, roof: 0x5c5c5c, roofType: 'gable', gar: 'garage', door: 0x2a4a8a, yard: 'dirt', x: ['tree'], cars: [['drive', 'sedan', 0xc0141c], ['curb', 'suv', 0x1a1a1c]] },
  157: { addr: 3442, wall: 0x9a9c9e, trim: W, roof: 0x6a6a6a, roofType: 'gable', gar: 'garage', door: 0xd8d8d4, yard: 'dirt', fence: 'block', x: ['boarded', 'olive'], cars: [['drive', 'suv', 0xf2f2f2], ['curb', 'sedan', 0x8a8d92]] },
  // ---- south side (odd numbers), east to west ----
  692: { addr: 3301, wall: 0xd9a597, trim: W, roof: 0xa9a9a4, roofType: 'gable', gar: 'carport', yard: 'gravel', awn: true, fence: 'wood', x: ['logs'] },
  693: { addr: 3307, wall: 0xd6b48e, trim: W, roof: 0xa4a29c, roofType: 'gable', gar: 'carport', yard: 'dirt', x: ['palm', 'tree'], cars: [['port', 'suv', 0x1f4fa0]] },
  694: { addr: 3315, wall: 0xece6d8, trim: 0x9a4a3a, roof: 0xa8a8a4, roofType: 'gable', gar: 'carport', yard: 'dirt', x: ['tree', 'palm'], cars: [['port', 'sedan', 0x3a3c40], ['port2', 'suv', 0x6a6e72]] },
  695: { addr: 3321, wall: 0xe8e6e0, trim: W, roof: 0x8a8680, roofType: 'gable', gar: 'garage', door: 0x9ab4c4, yard: 'gravel', x: ['bins'], cars: [['drive', 'suv', 0x9a1c24]] },
  696: { addr: 3327, wall: 0xeeeeea, trim: 0x3a8a8a, roof: 0x8e8e88, roofType: 'gable', fg: 0xeeeeea, gar: 'carport', yard: 'gravel', x: ['mesq'], cars: [['port', 'sedan', 0xb8bcc2]] },
  720: { addr: 3333, wall: 0xc8ab86, trim: W, roof: 0x7e6e5e, roofType: 'gable', fg: 0x4a3428, gar: 'garage', door: 0xf4f4f0, yard: 'gravel', solar: true, x: [], cars: [['drive', 'sedan', 0xc0141c], ['drive2', 'sedan', 0x8a8d92]] },
  721: { addr: 3339, wall: 0xd2b892, trim: W, roof: 0x847462, roofType: 'gable', gar: 'garage', door: 0xf4f4f0, yard: 'dirt', solar: true, x: ['porch', 'organ'], cars: [['drive', 'suv', 0x5a1a24]] },
  722: { addr: 3345, wall: 0xd8dcdc, trim: W, roof: 0x7a7a78, roofType: 'gable', gar: 'carport', yard: 'dirt', fence: 'iron', x: [], cars: [['drive', 'suv', 0x2a4ec0], ['curb', 'sedan', 0xf2f2f2]] },
  723: { addr: 3351, wall: 0xc8a882, trim: W, roof: 0x7c6c5c, roofType: 'hip', gar: 'carport', carportC: 0x6a4a32, yard: 'dirt', x: ['planters', 'organ'], cars: [['port', 'truck', 0x2b2b2e], ['curb', 'sedan', 0xb8bcc2]] },
  190: { addr: 3401, wall: 0xece4d2, trim: W, roof: 0x7e6a58, roofType: 'hip', gar: 'garage', door: 0xeeeeea, yard: 'red', x: ['breeze'], cars: [['drive', 'suv', 0x5a5a5c], ['curb', 'sedan', 0xf2f2f2]] },
  191: { addr: 3407, wall: 0xd4a888, trim: 0x9a3a2a, roof: 0x7a6250, roofType: 'gable', gar: 'carport', yard: 'dirt', x: [], cars: [['port', 'sedan', 0x2b2b2e], ['curb', 'sedan', 0x7a1418]] },
  196: { addr: 3415, wall: 0x9a5a44, trim: W, roof: 0x7a6a5c, roofType: 'gable', gar: 'carport', yard: 'lawn', x: ['tree', 'hydrant'], cars: [['drive', 'truck', 0x8a8d92], ['curb', 'sedan', 0x1d3a6e]] },
  197: { addr: 3421, wall: 0xf2f0ea, trim: 0xd88a9a, roof: 0xb8988a, roofType: 'gable', fg: 0xf2f0ea, gar: 'garage', door: 0xf4f4f0, yard: 'gravel', solar: true, shutters: 0xd8788a, x: [], cars: [['curb', 'sedan', 0xf0f0f0], ['drive', 'sedan', 0x2b2b2e]] },
  198: { addr: 3427, wall: 0x8e9c8c, trim: W, roof: 0x6a6c6a, roofType: 'gable', fg: 0x85948a, gar: 'carport', yard: 'lawn', fence: 'picket', x: [], cars: [['port', 'suv', 0xe5e5e0], ['curb', 'sedan', 0xc0141c]] },
  199: { addr: 3433, wall: 0xf0eeea, trim: W, roof: 0x8a8a86, roofType: 'gable', gar: 'carport', yard: 'dirt', wains: 0x8a4a3a, x: ['sail', 'bins'], cars: [['drive', 'sedan', 0x2050c8], ['curb', 'sedan', 0xf2f2f2]] },
  200: { addr: 3437, wall: 0xeeeae2, trim: W, roof: 0x8a847c, roofType: 'gable', gar: 'garage', door: 0xf4f4f0, yard: 'lawn', solar: true, x: ['mesq'], cars: [['drive', 'suv', 0xf2f2f2], ['curb', 'truck', 0xb8bcc2]] },
  201: { addr: 3443, wall: 0xc9a090, trim: W, roof: 0x7a6252, roofType: 'gable', gar: 'converted', yard: 'dirt', x: [], cars: [['curb', 'sedan', 0x8a8d92]] },
};

// the playable strip: Paradise Dr from 33rd Ave to 35th Ave, with the front and back yards on both sides
export function streetBounds(hx, hz) { return { minx: hx - 392, maxx: hx + 36, minz: hz - 82, maxz: hz + 36 }; }
export function inStreet(nb, x, z, pad = 0) { const p = nb.play; return x > p.minx - pad && x < p.maxx + pad && z > p.minz - pad && z < p.maxz + pad; }

let STRIPES = null;
function stripeTex() {
  if (STRIPES) return STRIPES;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const c = cv.getContext('2d');
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f2efe8' : '#b8322a'; c.fillRect(i * 8, 0, 8, 8); }
  STRIPES = new THREE.CanvasTexture(cv); STRIPES.colorSpace = THREE.SRGBColorSpace; return STRIPES;
}
let SOLAR = null;
function solarTex() {
  if (SOLAR) return SOLAR;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.fillStyle = '#1b2638'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#8a96a8'; c.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.stroke(); }
  for (let j = 0; j <= 2; j++) { c.beginPath(); c.moveTo(0, j * 64); c.lineTo(128, j * 64); c.stroke(); }
  SOLAR = new THREE.CanvasTexture(cv); SOLAR.colorSpace = THREE.SRGBColorSpace; return SOLAR;
}
let BREEZE = null;
function breezeTex() {
  if (BREEZE) return BREEZE;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#efeae0'; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(0,0,0,0)';
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(i * 16 + 8, j * 16 + 8, 5.2, 0, 7); c.fill(); }
  BREEZE = new THREE.CanvasTexture(cv); BREEZE.colorSpace = THREE.SRGBColorSpace; BREEZE.wrapS = BREEZE.wrapT = THREE.RepeatWrapping; return BREEZE;
}

// Builds the props that make each house on the street its own: awnings, solar panels, fences, yard
// things (soccer goal, boat, box truck, shade sail, hoop), and the trees and cactus seen in each yard.
export class StreetDetail {
  constructor(nb) {
    this.nb = nb; this.solar = []; this.awn = []; this.breeze = []; this.extraTrees = []; this.cars = [];
  }
  // frame for a house: front normal n, tangent t, half sizes, and a point helper P(t, n) measured from the front wall
  frame(h) {
    const main = h.rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
    const [cx, cz, L, Dp] = main, ang = h.ang, f = h.front >= 0 ? h.front : 3;
    const nu = [1, -1, 0, 0][f], nv = [0, 0, 1, -1][f], c = Math.cos(ang), s = Math.sin(ang);
    const nx = nu * c - nv * s, nz = nu * s + nv * c, tx = -nv * c - nu * s, tz = -nv * s + nu * c;
    const halfN = nu ? L / 2 : Dp / 2, halfT = nu ? Dp / 2 : L / 2;
    const P = (t, n) => ({ x: cx + nx * (halfN + n) + tx * t, z: cz + nz * (halfN + n) + tz * t });
    return { cx, cz, nx, nz, tx, tz, halfN, halfT, P, fry: Math.atan2(nx, nz), side: h.side ?? 1 };
  }
  build(houses, plants) {
    const nb = this.nb, B = nb.B, r = Math.random;
    for (const h of houses) {
      const st = h.style; if (!st) continue;
      const F = this.frame(h), { P, fry, halfT, halfN, side } = F, gt = side * (halfT - 3.0);
      const y = (p) => nb.y(p.x, p.z), curb = 8.4; // front wall to curb (sidewalk edge) in meters
      const roofBase = h.base + h.wallH + 0.27;
      if (st.solar) { // panels on the street-facing roof slope
        const pitch = h.pitch || 0.3, k = Math.max(1.2, halfN * 0.42), p = P(-side * halfT * 0.15, -k);
        const hgt = roofBase + (k + 0.55) * pitch + 0.1, w = Math.min(halfT * 1.1, 9), d = Math.min(halfN * 0.6, 4.2);
        this.solar.push({ x: p.x, y: hgt, z: p.z, w, d, fry, tilt: Math.atan(pitch) });
      }
      if (st.wains) { // brick wainscot along the front
        const p = P(0, 0.05); B.trim.add(p.x, h.base + 0.25, p.z, halfT * 2, 0.85, 0.12, fry, st.wains);
      }
      if (st.gar === 'carport') this.carport(F, st, gt, h);
      if (st.cars) this.park(F, st, gt, h);
      if (st.fence) this.fence(F, st.fence, gt, curb, h);
      this.rocks(F, st, gt, h);
      for (const k of st.x || []) this.extra(k, F, gt, curb, h, plants);
    }
    this.finish();
  }
  // carport: a flat roof out over the driveway on thin posts, as most of these houses have
  carport(F, st, gt, h) {
    const nb = this.nb, B = nb.B, { P, fry } = F, top = h.base + h.wallH - 0.05, depth = 5.6, wdt = 5.9;
    const c = P(gt, depth / 2 - 0.2); B.trim.add(c.x, top - 0.16, c.z, wdt, 0.16, depth, fry, 0xe9e6e0);
    const fa = P(gt, depth - 0.2); B.trim.add(fa.x, top - 0.3, fa.z, wdt + 0.1, 0.3, 0.07, fry, st.carportC || st.trim);
    for (const sd of [-1, 1]) {
      const q = P(gt + sd * (wdt / 2 - 0.15), depth - 0.35), y = nb.y(q.x, q.z);
      B.trim.add(q.x, y, q.z, 0.13, top - y, 0.13, fry, st.carportC || st.trim); nb.addBox(q.x, q.z, 0.08, 0.08, 0, y, top - y);
    }
  }
  // the cars parked at each house in the video: under the carport, in the driveway, or at the curb
  park(F, st, gt, h) {
    const nb = this.nb, L = nb.lane, { P, nx, nz, side, halfT } = F, inAng = Math.atan2(-nx, -nz);
    const has = (w) => st.cars.some(c => c[0] === w), open = st.gar === 'carport' || st.gar === 'open';
    const busy = (st.x || []).some(k => ['boat', 'boxtruck', 'trailer'].includes(k));
    for (const [where, kind, col] of st.cars) {
      let p, ang = inAng;
      if (where === 'port') p = P(has('port2') ? gt + side * 1.35 : gt, 2.7);
      else if (where === 'port2') p = P(gt - side * 1.35, 2.7);
      else if (where === 'drive') p = P(has('drive2') && !busy ? gt + side * 1.35 : gt, open ? 3.0 : 3.4);
      else if (where === 'drive2') p = P(has('drive') || busy ? gt - side * (busy ? 3.0 : 1.35) : gt, 3.6);
      else { // curb, in the parking lane in front of the yard, facing the way traffic goes on that side
        const q = P(-side * halfT * (where === 'curb2' ? 0.9 : 0.35), 0), sgn = Math.sign(q.z - L.z) || 1;
        p = { x: q.x, z: L.z + sgn * 3.55 }; ang = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      this.cars.push([kind, p.x, p.z, ang, col]);
    }
  }
  // gravel and river rock scattered over desert yards, plus a few landscape boulders
  rocks(F, st, gt, h) {
    const nb = this.nb, B = nb.B, { P, halfT, side } = F, q = nb.q; if (q === 'low' || st.yard === 'lawn') return;
    const n = q === 'high' ? 90 : 40, tint = st.yard === 'red' ? [0x9a5a44, 0x8a4a38, 0xa86a52] : st.yard === 'gravel' ? [0xc8c0b2, 0xa8a094, 0x8a8478, 0xd8d0c2] : [0xa08a70, 0x8a7660, 0xb8a284];
    for (let i = 0; i < n; i++) {
      const t = (Math.random() * 2 - 1) * (halfT + 1.2); if (Math.abs(t - gt) < 3.2) continue;
      const p = P(t, 0.6 + Math.random() * 6.4), y = nb.y(p.x, p.z), sz = 0.04 + Math.pow(Math.random(), 3) * 0.14;
      B.rock.add(p.x, y + sz * 0.2, p.z, sz * (0.8 + Math.random() * 0.6), sz * 0.6, sz * (0.8 + Math.random() * 0.6), Math.random() * 6.3, tint[i % tint.length]);
    }
    for (let i = 0; i < 3; i++) { const t = -side * (halfT * (0.2 + Math.random() * 0.7)); if (Math.abs(t - gt) < 3.5) continue; const p = P(t, 1.5 + Math.random() * 4.5), sz = 0.25 + Math.random() * 0.35; B.rock.add(p.x, nb.y(p.x, p.z), p.z, sz * 1.3, sz * 0.75, sz, Math.random() * 6.3, 0x8a7a68); }
  }
  fence(F, kind, gt, curb, h) {
    const nb = this.nb, B = nb.B, { P, fry, halfT, side } = F;
    // runs along the front of the lot, just inside the sidewalk, leaving the driveway open
    const n = curb - 1.6, t0 = -halfT - 1.8, t1 = halfT + 1.8, gap0 = gt - 3.2, gap1 = gt + 3.2;
    const seg = (a, b) => {
      if (b - a < 0.5) return;
      const m = P((a + b) / 2, n), yy = nb.y(m.x, m.z), L = b - a;
      if (kind === 'picket') {
        for (let t = a; t <= b; t += 0.16) { const q = P(t, n); B.trim.add(q.x, yy, q.z, 0.08, 0.95, 0.03, fry, 0xf4f4f0); }
        B.trim.add(m.x, yy + 0.3, m.z, L, 0.07, 0.04, fry, 0xf4f4f0); B.trim.add(m.x, yy + 0.75, m.z, L, 0.07, 0.04, fry, 0xf4f4f0);
      } else if (kind === 'iron') {
        for (let t = a; t <= b; t += 0.13) { const q = P(t, n); B.trim.add(q.x, yy, q.z, 0.025, 1.15, 0.025, fry, 0x1a1a1a); }
        B.trim.add(m.x, yy + 0.12, m.z, L, 0.04, 0.04, fry, 0x1a1a1a); B.trim.add(m.x, yy + 1.1, m.z, L, 0.04, 0.04, fry, 0x1a1a1a);
        for (let t = a; t <= b + 0.01; t += Math.max(2.5, L / Math.ceil(L / 3))) { const q = P(t, n); B.trim.add(q.x, yy, q.z, 0.42, 1.35, 0.42, fry, 0xf2f0ea); }
      } else if (kind === 'wood') {
        B.trim.add(m.x, yy, m.z, L, 1.8, 0.06, fry, 0x7a5a3e);
      } else if (kind === 'block') {
        B.block.add(m.x, yy - 0.1, m.z, L, 1.7, 0.2, fry, 0x9a9c9e);
      }
      nb.addBox(m.x, m.z, L / 2, 0.12, Math.atan2(F.tz, F.tx), yy, 1.2);
    };
    if (kind === 'wood') { // the home's side fence and gate, on the carport side
      const a = P(side * (halfT + 0.6), -2), b = P(side * (halfT + 0.6), -12), yy = nb.y(a.x, a.z);
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; B.trim.add(mx, yy, mz, 0.06, 1.8, 10, fry, 0x7a5a3e); nb.addBox(mx, mz, 5, 0.1, Math.atan2(F.nz, F.nx), yy, 1.8);
      return;
    }
    seg(Math.min(t0, t1), Math.min(gap0, gap1)); seg(Math.max(gap0, gap1), Math.max(t0, t1));
  }
  extra(k, F, gt, curb, h, plants) {
    const nb = this.nb, B = nb.B, { P, fry, halfT, halfN, side, nx, nz, tx, tz } = F;
    const at = (t, n) => { const p = P(t, n); return { ...p, y: nb.y(p.x, p.z) }; };
    const yardT = -side * halfT * 0.45; // middle of the front yard, away from the driveway
    switch (k) {
      case 'palm': { const p = at(yardT + side * 1.5, curb - 3); plants.push(['fan', p.x, p.z, 1.15]); break; }
      case 'tree': { const p = at(yardT, curb - 3.5 + Math.random()); plants.push(['shade', p.x, p.z, 1.15 + Math.random() * 0.3]); break; }
      case 'rust': { const p = at(yardT, curb - 3.5); plants.push(['rust', p.x, p.z, 1.1]); break; }
      case 'olive': { const p = at(yardT, curb - 3); plants.push(['shade', p.x, p.z, 0.8]); break; }
      case 'dead': { const p = at(yardT - side * 1, curb - 3.2); plants.push(['dead', p.x, p.z, 1.1 + Math.random() * 0.3]); break; }
      case 'mesq': { const p = at(yardT, curb - 3.6); plants.push(['mesq', p.x, p.z, 0.75]); break; }
      case 'organ': { const p = at(yardT + side * 2, curb - 4.5); plants.push(['organ', p.x, p.z, 1]); break; }
      case 'hedge': { const p = at(side * (halfT + 0.9), curb - 5.5); B.hedge.add(p.x, p.y, p.z, 1.6, 2.2, 7.5, fry, 0x5a7a34); nb.addBox(p.x, p.z, 0.8, 3.75, Math.atan2(nz, nx), p.y, 2.2); break; }
      case 'goal': { // soccer goal on the lawn
        const p = at(yardT - side * 1.5, curb - 4.5), w = 3.6, hgt = 1.8;
        for (const s of [-1, 1]) { const q = P(yardT - side * 1.5 + s * w / 2, curb - 4.5); B.trim.add(q.x, p.y, q.z, 0.07, hgt, 0.07, fry, 0xf4f4f0); }
        B.trim.add(p.x, p.y + hgt, p.z, w, 0.07, 0.07, fry, 0xf4f4f0);
        const bk = P(yardT - side * 1.5, curb - 5.6); B.net.add(bk.x, p.y, bk.z, w, hgt, 0.03, fry, 0xffffff);
        break;
      }
      case 'hoop': {
        const p = at(gt + side * 2.9, curb - 1.0); B.pole.add(p.x, p.y, p.z, 1, 3.05, 1, 0, 0x3a3a3a);
        const bb = P(gt + side * 2.9, curb - 1.15); B.trim.add(bb.x, p.y + 2.95, bb.z, 1.8, 1.05, 0.06, fry, 0xffffff);
        const rim = P(gt + side * 2.9, curb - 1.5); B.trim.add(rim.x, p.y + 3.05, rim.z, 0.46, 0.03, 0.46, fry, 0xff5a1f); break;
      }
      case 'boat': { // boat on a trailer in the driveway
        const p = at(gt, 3.2), ry = Math.atan2(nx, nz);
        B.trim.add(p.x, p.y + 0.35, p.z, 0.12, 0.1, 6.2, ry, 0x3a3a3a);
        B.hull.add(p.x, p.y + 0.55, p.z, 2.1, 0.9, 5.6, ry, 0xf4f4f0);
        B.trim.add(p.x, p.y + 1.15, p.z, 2.15, 0.12, 5.5, ry, 0x1e3a6a);
        nb.addBox(p.x, p.z, 1.1, 3, Math.atan2(-nx, nz), p.y, 1.6); break;
      }
      case 'boxtruck': case 'trailer': {
        const p = at(gt, 4.2), m = nb.carMesh(k === 'boxtruck' ? 'truck' : 'sedan', 0xf2f2f0); m.position.set(p.x, p.y, p.z); m.rotation.y = Math.atan2(-nz, nx); nb.scene.add(m);
        if (k === 'boxtruck') { const q = at(gt, 2.4); B.trim.add(q.x, q.y + 0.8, q.z, 2.3, 2.5, 4.2, Math.atan2(nx, nz), 0xf6f6f4); }
        else { const q = at(gt, 9.5); B.trim.add(q.x, q.y + 0.45, q.z, 1.8, 0.5, 3.0, Math.atan2(nx, nz), 0x3a3a3a); }
        nb.addBox(p.x, p.z, 1.2, 3.4, Math.atan2(-nx, nz), p.y, 3); break;
      }
      case 'sail': { // red shade sail over the front patio
        const p = at(yardT, 3.2); B.trim.add(p.x, p.y + 2.7, p.z, 5.5, 0.04, 4.5, fry, 0xc0282a);
        for (const [a, b] of [[-2.6, 1.2], [2.6, 5.4]]) { const q = P(yardT + a, b); B.trim.add(q.x, p.y, q.z, 0.1, 2.75, 0.1, fry, 0x6a5a48); } break;
      }
      case 'breeze': { // decorative breeze-block screen wall by the entry
        const p = at(-side * (halfT - 2.2), 1.6); this.breeze.push({ x: p.x, y: p.y, z: p.z, w: 3.2, h: 2.6, fry }); break;
      }
      case 'porch': { // porch posts under the front eave
        for (const t of [-side * halfT * 0.1, -side * halfT * 0.55]) { const q = at(t, 0.45); B.trim.add(q.x, h.base + 0.25, q.z, 0.2, h.wallH, 0.2, fry, 0xf2f0ea); } break;
      }
      case 'chimney': { const q = P(side * -halfT * 0.55, -halfN * 0.9); B.wall.add(q.x, h.base, q.z, 1.2, h.wallH + 2.6, 0.9, fry, 0x9a6a54); break; }
      case 'cooler': { const q = P(0, -halfN * 0.7); B.ac.add(q.x, h.base + h.wallH + 1.0, q.z, 1.2, 0.9, 1.1, fry, 0xffffff); break; }
      case 'porthole': { const q = P(-side * halfT * 0.25, 0.06); B.frame.add(q.x, h.base + 1.4, q.z, 0.6, 0.6, 0.06, fry, 0xf4f4f0); B.glass.add(q.x, h.base + 1.45, q.z, 0.45, 0.45, 0.08, fry, 0xffffff); break; }
      case 'sunburst': { const q = P(0, 0.1); B.trim.add(q.x, h.base + h.wallH + 0.45, q.z, 1.4, 0.5, 0.06, fry, 0xd8c8a0); break; }
      case 'boarded': { const q = P(side * halfT * 0.4, 0.07); B.trim.add(q.x, h.base + 1.0, q.z, 1.6, 1.25, 0.06, fry, 0xb89470); break; }
      case 'bins': { for (const o of [0, 0.75]) { const q = at(gt + side * (3.2 + o), 6.5); B.trim.add(q.x, q.y, q.z, 0.6, 1.05, 0.7, fry, o ? 0x2a7ab8 : 0x2e4a2e); } break; }
      case 'hydrant': { const q = at(yardT, curb - 0.6); B.pole.add(q.x, q.y, q.z, 1.4, 0.75, 1.4, 0, 0xe0c020); break; }
      case 'planters': { for (const t of [-halfT * 0.7, -halfT * 0.2]) { const q = at(t * side * -1, 1.4); B.trim.add(q.x, q.y, q.z, 2.2, 0.45, 0.8, fry, 0x9a4a36); } break; }
      case 'brick': { const q = P(0, 0.05); B.trim.add(q.x, h.base + 0.25, q.z, halfT * 2, 0.6, 0.1, fry, 0xd8d4cc); break; }
      case 'chain': { const m = at(0, curb - 1.6); B.net.add(m.x, m.y, m.z, halfT * 2 + 3, 1.2, 0.02, fry, 0xb0b4b8); break; }
      case 'inflatables': { // the folded bounce house piled on the driveway
        for (let i = 0; i < 9; i++) { const q = at(gt + side * (0.5 + (i % 3) * 0.9 - 1.2), 4.2 + Math.floor(i / 3) * 0.8); B.lump.add(q.x, q.y, q.z, 0.7 + Math.random() * 0.4, 0.35 + Math.random() * 0.25, 0.6 + Math.random() * 0.4, Math.random() * 6, [0x3ac43a, 0xe88ab8, 0x8a8e94, 0x3ac43a, 0x2a2a2e][i % 5]); }
        break;
      }
      case 'worktruck': { // white utility truck with ladder racks parked at the curb
        const L = nb.L || nb.lane, q = P(-side * halfT * 0.75, 0), sgn = Math.sign(q.z - L.z) || 1, x = q.x, z = L.z + sgn * 3.5, y = nb.y(x, z), ry = sgn > 0 ? 0 : Math.PI;
        this.cars.push(['truck', x + (sgn > 0 ? 0 : 0), z, sgn > 0 ? Math.PI / 2 : -Math.PI / 2, 0xf2f2f0]);
        B.trim.add(x - (sgn > 0 ? 1.4 : -1.4), y + 0.9, z, 2.9, 1.15, 2.1, ry, 0xf4f4f2);
        for (const o of [-0.85, 0.85]) B.trim.add(x - (sgn > 0 ? 1.0 : -1.0), y + 2.2, z + o, 4.2, 0.08, 0.08, ry, 0xb02020);
        break;
      }
      case 'patio': { // patio chairs and a bench on the brick pavers
        for (const [t, n] of [[-1.2, 2.2], [0.6, 2.4], [1.8, 2.0]]) { const tt = -side * halfT * 0.35 + t, q = at(tt, n), b = P(tt, n - 0.32); B.trim.add(q.x, q.y, q.z, 0.75, 0.45, 0.7, fry, 0xe8e2d4); B.trim.add(b.x, q.y + 0.45, b.z, 0.75, 0.45, 0.1, fry, 0xe8e2d4); }
        const pv = at(-side * halfT * 0.35, 2.2); B.trim.add(pv.x, pv.y - 0.06, pv.z, 6, 0.08, 3.2, fry, 0x9a4a3a); break;
      }
      case 'logs': { // landscape timbers edging the home's gravel parking pad
        const q = at(gt - side * 5.5, 5.5); B.trim.add(q.x, q.y, q.z, 0.2, 0.22, 6.5, fry, 0x6a4a30); break;
      }
    }
  }
  finish() {
    const nb = this.nb, cast = nb.q !== 'low';
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3();
    const inst = (list, geo, mat, fill) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => { fill(o); im.setMatrixAt(i, m4.compose(p, q, s)); });
      im.castShadow = cast; im.receiveShadow = true; nb.scene.add(im);
    };
    inst(this.awn, new THREE.BoxGeometry(1, 1, 1), awningMat(),
      (o) => { p.set(o.x, o.y, o.z); q.setFromEuler(e.set(o.tilt, o.fry, 0)); s.set(o.w, 0.03, o.d); });
    inst(this.solar, new THREE.BoxGeometry(1, 0.06, 1), new THREE.MeshStandardMaterial({ map: solarTex(), roughness: 0.25, metalness: 0.5, envMapIntensity: 1.4 }),
      (o) => { p.set(o.x, o.y, o.z); q.setFromEuler(e.set(o.tilt, o.fry, 0)); s.set(o.w, 1, o.d); });
    const bz = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); const bt = breezeTex();
    inst(this.breeze, bz, new THREE.MeshStandardMaterial({ map: bt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }),
      (o) => { p.set(o.x, o.y, o.z); q.setFromEuler(e.set(0, o.fry, 0)); s.set(o.w, o.h, 0.2); });
  }
}

// awning over a window: a slanted striped canvas
export function awningMat() { return new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.8, side: THREE.DoubleSide }); }
