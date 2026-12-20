// Weapons: stats, first person viewmodels with hands, animation, muzzle flash, shell casings and bullet holes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const WEAPONS = {
  rifle: {
    id: 'rifle', name: 'M4 CARBINE', slot: 1, auto: true, rpm: 720, dmg: 30, mag: 30, reserveMax: 270, reserve: 150,
    spread: 0.012, adsSpread: 0.0015, moveSpread: 0.016, airSpread: 0.03, recoilV: 0.0078, recoilH: 0.003, punch: 0.011, kick: 0.045,
    reload: 2.0, emptyReload: 2.45, range: 900, pellets: 1, headMult: 2.4, falloff: 0, adsFov: 46, adsTime: 0.2, moveMult: 0.95,
    hip: [0.17, -0.185, -0.52], aim: [0, -0.0935, -0.3], casing: 'brass',
  },
  pistol: {
    id: 'pistol', name: 'M17 PISTOL', slot: 2, auto: false, rpm: 420, dmg: 36, mag: 17, reserveMax: 136, reserve: 68,
    spread: 0.01, adsSpread: 0.0025, moveSpread: 0.01, airSpread: 0.02, recoilV: 0.019, recoilH: 0.006, punch: 0.02, kick: 0.06,
    reload: 1.35, emptyReload: 1.6, range: 450, pellets: 1, headMult: 2.2, falloff: 0, adsFov: 58, adsTime: 0.13, moveMult: 1.05,
    hip: [0.14, -0.16, -0.44], aim: [0, -0.047, -0.4], casing: 'brass',
  },
  shotgun: {
    id: 'shotgun', name: 'M870 SHOTGUN', slot: 3, auto: false, rpm: 72, dmg: 17, mag: 7, reserveMax: 49, reserve: 21,
    spread: 0.075, adsSpread: 0.055, moveSpread: 0.012, airSpread: 0.02, recoilV: 0.045, recoilH: 0.012, punch: 0.05, kick: 0.12,
    reload: 0.55, emptyReload: 0.55, range: 140, pellets: 9, headMult: 1.6, falloff: 18, adsFov: 60, adsTime: 0.22, moveMult: 0.92,
    hip: [0.16, -0.18, -0.5], aim: [0, -0.0475, -0.38], casing: 'shell', perShell: true,
  },
};
export const ORDER = ['rifle', 'pistol', 'shotgun'];

// ---------- materials ----------
const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.2, ...o });
// small canvas textures: desert camo fabric for the sleeves, a fine stipple for polymer and gloves, and wear on the steel
function canvasTex(size, draw, rep = 1, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'); draw(c, size);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const blob = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (0.6 + Math.random() * 0.6), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.7; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.fill(); };
const camoTex = canvasTex(256, (c, s) => {
  c.fillStyle = '#a2936f'; c.fillRect(0, 0, s, s);
  for (const [col, n, r] of [['#7d7353', 22, 26], ['#6a5236', 16, 18], ['#c6b892', 18, 16], ['#5c5a40', 10, 10]]) for (let i = 0; i < n; i++) {
    const x = Math.random() * s, y = Math.random() * s; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) blob(c, x + ox, y + oy, r, col);
  }
  for (let i = 0; i < 9000; i++) { const v = Math.random() < 0.5 ? 0 : 255; c.fillStyle = `rgba(${v},${v},${v},.06)`; c.fillRect(Math.random() * s, Math.random() * s, 1, 1); }
  c.strokeStyle = 'rgba(0,0,0,.07)'; for (let y = 0; y < s; y += 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); } // weave
}, 1.5);
const stipple = canvasTex(128, (c, s) => { c.fillStyle = '#808080'; c.fillRect(0, 0, s, s); for (let i = 0; i < 5000; i++) { const v = 90 + Math.random() * 90 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(Math.random() * s, Math.random() * s, 1.5, 1.5); } }, 24, false);
const wear = canvasTex(256, (c, s) => { c.fillStyle = '#5a5a5a'; c.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const v = 30 + Math.random() * 120 | 0; c.strokeStyle = `rgba(${v},${v},${v},.5)`; c.lineWidth = 0.6 + Math.random(); c.beginPath(); const x = Math.random() * s, y = Math.random() * s, a = Math.random() * 6.3, l = 4 + Math.random() * 18; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }, 8, false);
const mats = {
  steel: M({ color: 0x2a2c30, metalness: 0.85, roughness: 0.55, roughnessMap: wear }),
  dark: M({ color: 0x1b1c1e, metalness: 0.5, roughness: 0.45 }),
  poly: M({ color: 0x8a7352, metalness: 0.05, roughness: 0.7, bumpMap: stipple, bumpScale: 0.6 }),
  black: M({ color: 0x151515, metalness: 0.1, roughness: 0.75 }),
  wood: M({ color: 0x6b4426, metalness: 0, roughness: 0.6 }),
  glove: M({ color: 0x2b2a27, metalness: 0, roughness: 0.85, bumpMap: stipple, bumpScale: 0.8 }),
  sleeve: M({ map: camoTex, metalness: 0, roughness: 0.95, bumpMap: camoTex, bumpScale: 0.4 }),
  brass: M({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 }),
  red: M({ color: 0xa01c18, metalness: 0.1, roughness: 0.6 }),
};
function box(w, h, d, mat, x, y, z, r = 0.22) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * r), mat); m.position.set(x, y, z); return m; }
function cylZ(r1, r2, len, mat, x, y, z, seg = 28) { const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return m; }
// side profile (z along the gun, y up) extruded across the gun's width, with rounded edges
function prof(pts, width, mat, bevel = 0.004, x = 0) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const q = pts[i]; if (q.length === 4) s.quadraticCurveTo(q[0], q[1], q[2], q[3]); else s.lineTo(q[0], q[1]); }
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.x = x; return m;
}
// merge the fixed parts of a gun into one mesh per material (moving parts and hands stay separate)
function mergeStatic(g, keep) {
  const by = new Map(), drop = [];
  for (const c of g.children) {
    if (!c.isMesh || keep.has(c)) continue;
    c.updateMatrix(); const geo = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()).applyMatrix4(c.matrix);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    (by.get(c.material) || by.set(c.material, []).get(c.material)).push(geo); drop.push(c);
  }
  for (const c of drop) g.remove(c);
  for (const [mat, list] of by) g.add(new THREE.Mesh(mergeGeometries(list), mat));
}

// Gloved hand: palm, knuckles, three-joint fingers curled around the grip, thumb, and a sleeve with a cuff
function hand(g, x, y, z, rotX, rotZ, flip = 1) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.set(rotX, 0, rotZ); g.add(h);
  h.add(box(0.05, 0.078, 0.082, mats.glove, 0, 0, 0, 0.45)); // palm
  const capX = (r, len, px, py, pz, rx, ry, rz) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), mats.glove); c.rotation.set(rx, ry, rz); c.position.set(px, py, pz); h.add(c); return c; };
  const H2 = Math.PI / 2;
  for (let i = 0; i < 4; i++) { // each finger: knuckle, then three joints wrapping around the grip
    const fy = 0.03 - i * 0.02, r = i === 3 ? 0.0075 : 0.0088;
    capX(r * 1.2, 0.004, flip * 0.026, fy, 0.014, 0, 0, H2);
    capX(r, 0.018, flip * 0.04, fy, 0.014, 0, 0, H2);
    capX(r * 0.95, 0.016, flip * 0.052, fy, -0.002, H2, 0, 0);
    capX(r * 0.9, 0.01, flip * 0.044, fy, -0.019, 0, 0, H2);
  }
  capX(0.0098, 0.02, -flip * 0.02, 0.038, -0.016, H2 * 0.6, 0, 0.5 * flip); capX(0.009, 0.016, -flip * 0.014, 0.046, -0.038, H2, 0, 0); // thumb
  // forearm angles down and back so it leaves the bottom of the screen instead of running into the camera
  const half = 0.17, piv = new THREE.Group(); piv.position.set(0, -0.02, 0.04); piv.rotation.order = 'YXZ'; piv.rotation.set(0.5 - rotX, flip * 0.55, 0); h.add(piv);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, half * 2, 24, 6).rotateX(Math.PI / 2), mats.sleeve); arm.position.z = half; piv.add(arm);
  { const p = arm.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const zz = p.getZ(k), a = Math.atan2(p.getY(k), p.getX(k)), f = 1 + 0.06 * Math.sin(zz * 60 + a * 3) * Math.max(0, zz + 0.05); p.setX(k, p.getX(k) * f); p.setY(k, p.getY(k) * f); } arm.geometry.computeVertexNormals(); } // fabric folds
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 10, 24), mats.black); cuff.position.set(0, -0.004, 0.06); h.add(cuff);
  return h;
}

let FLASH_TEX = null;
function flashTex() {
  if (FLASH_TEX) return FLASH_TEX;
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d');
  c.translate(s / 2, s / 2);
  for (let i = 0; i < 7; i++) { c.rotate(Math.PI * 2 / 7 + Math.random() * 0.3); const g = c.createLinearGradient(0, 0, s / 2, 0); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -5); c.lineTo(s / 2 * (0.6 + Math.random() * 0.4), 0); c.lineTo(0, 5); c.fill(); }
  const rg = c.createRadialGradient(0, 0, 0, 0, 0, s / 3); rg.addColorStop(0, 'rgba(255,255,240,1)'); rg.addColorStop(0.35, 'rgba(255,200,110,.85)'); rg.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = rg; c.beginPath(); c.arc(0, 0, s / 3, 0, 7); c.fill();
  FLASH_TEX = new THREE.CanvasTexture(cv); FLASH_TEX.colorSpace = THREE.SRGBColorSpace; return FLASH_TEX;
}
function makeFlash(parent, size) {
  const mat = new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const f = new THREE.Group(); f.visible = false; parent.add(f);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat); f.add(front);
  for (let i = 0; i < 2; i++) { const side = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.55, size * 1.9), mat); side.rotation.set(Math.PI / 2, i * Math.PI / 2, 0); side.position.z = -size * 0.75; f.add(side); }
  return f;
}

// ---------- viewmodels ----------
function buildRifleModel() {
  const g = new THREE.Group(), p = {}, keep = new Set();
  // upper receiver with ejection port and forward assist
  g.add(prof([[-0.13, 0], [0.13, 0], [0.135, 0.016], [0.128, 0.031], [-0.13, 0.031]], 0.054, mats.steel, 0.005));
  g.add(box(0.004, 0.018, 0.06, mats.dark, 0.028, 0.014, 0.0, 0.3)); // dust cover
  g.add(cylZ(0.008, 0.008, 0.035, mats.steel, 0.026, 0.024, 0.085)); g.add(cylZ(0.009, 0.009, 0.008, mats.dark, 0.026, 0.024, 0.1));
  // lower receiver: magwell, trigger guard and take-down pins
  g.add(prof([[-0.085, 0.002], [0.125, 0.002], [0.13, -0.014], [0.11, -0.03], [0.0, -0.03], [-0.012, -0.064], [-0.075, -0.064], [-0.09, -0.028]], 0.05, mats.steel, 0.005));
  g.add(prof([[-0.005, -0.03], [0.07, -0.03], [0.075, -0.046], [0.07, -0.05], [0.0, -0.05], [-0.006, -0.042]], 0.012, mats.dark, 0.002));
  const trig = prof([[0.025, -0.03], [0.032, -0.03], [0.03, -0.044, 0.024, -0.05]], 0.006, mats.steel, 0.001); g.add(trig);
  for (const zz of [-0.07, 0.11]) { const pin = cylZ(0.004, 0.004, 0.003, mats.dark, 0.027, -0.012, zz, 12); pin.rotation.y = Math.PI / 2; g.add(pin); }
  // top rail with teeth
  g.add(box(0.046, 0.012, 0.5, mats.dark, 0, 0.037, -0.1, 0.25));
  for (let i = 0; i < 24; i++) g.add(box(0.05, 0.006, 0.01, mats.dark, 0, 0.046, 0.13 - i * 0.021, 0.15));
  // free-float handguard: round tube with slots
  const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.29, 32, 1).rotateX(Math.PI / 2), mats.poly); hg.position.set(0, 0.003, -0.28); g.add(hg);
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const sl = box(0.006, 0.012, 0.032, mats.black, sd * 0.034, 0.003, -0.17 - i * 0.05, 0.5); g.add(sl); }
  g.add(cylZ(0.037, 0.037, 0.012, mats.dark, 0, 0.003, -0.135)); // barrel nut
  g.add(cylZ(0.0115, 0.0115, 0.22, mats.steel, 0, 0.004, -0.52)); g.add(box(0.024, 0.026, 0.03, mats.dark, 0, 0.006, -0.45, 0.3)); // barrel, gas block
  // flash hider with prongs
  g.add(cylZ(0.016, 0.016, 0.022, mats.dark, 0, 0.004, -0.635));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, pr = box(0.008, 0.008, 0.045, mats.dark, Math.cos(a) * 0.012, 0.004 + Math.sin(a) * 0.012, -0.665, 0.3); g.add(pr); }
  // curved magazine with ribs and a base plate
  p.mag = new THREE.Group(); p.mag.position.set(0, -0.064, -0.044); g.add(p.mag);
  p.mag.add(prof([[-0.03, 0.004], [0.028, 0.004], [0.022, -0.1, 0.004, -0.17], [-0.058, -0.162], [-0.04, -0.09, -0.03, 0.004]], 0.03, mats.dark, 0.004));
  for (let i = 0; i < 5; i++) p.mag.add(box(0.032, 0.006, 0.05, mats.black, 0, -0.03 - i * 0.022, -0.004 - i * 0.004, 0.4));
  { const bp = box(0.036, 0.012, 0.07, mats.black, 0, -0.168, -0.026, 0.35); bp.rotation.x = 0.28; p.mag.add(bp); }
  keep.add(p.mag);
  // pistol grip with finger grooves
  g.add(prof([[0.08, -0.028], [0.118, -0.028], [0.15, -0.135, 0.148, -0.14], [0.112, -0.143], [0.104, -0.12, 0.1, -0.11], [0.096, -0.09, 0.092, -0.08], [0.088, -0.06, 0.084, -0.05]], 0.034, mats.poly, 0.006));
  // buffer tube and collapsible stock
  g.add(cylZ(0.016, 0.016, 0.16, mats.dark, 0, 0.004, 0.21));
  g.add(prof([[0.2, 0.024], [0.36, 0.03], [0.372, 0.02], [0.375, -0.07], [0.35, -0.08], [0.32, -0.074, 0.29, -0.04], [0.24, -0.02], [0.2, -0.016]], 0.046, mats.poly, 0.006));
  g.add(box(0.05, 0.11, 0.022, mats.black, 0, -0.024, 0.382, 0.4));
  p.bolt = box(0.016, 0.012, 0.05, mats.steel, 0.012, 0.028, 0.11); g.add(p.bolt); keep.add(p.bolt); // charging handle
  // red dot optic on a riser
  g.add(box(0.034, 0.024, 0.06, mats.dark, 0, 0.058, -0.02, 0.3));
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 32, 1, true).rotateX(Math.PI / 2), M({ color: 0x1b1c1f, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
  tube.position.set(0, 0.0935, -0.02); g.add(tube);
  for (const zz of [-0.054, 0.014]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0035, 10, 32), mats.dark); ring.position.set(0, 0.0935, zz); g.add(ring); }
  { const knob = cylZ(0.007, 0.007, 0.016, mats.dark, 0.03, 0.094, -0.02); knob.rotation.set(0, Math.PI / 2, 0); g.add(knob); }
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 32), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.1, depthWrite: false }));
  lens.position.set(0, 0.0935, -0.054); g.add(lens);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(6), toneMapped: false }));
  dot.position.set(0, 0.0935, -0.058); g.add(dot); keep.add(lens); keep.add(dot);
  mergeStatic(g, keep);
  hand(g, 0.005, -0.07, 0.1, -0.35, 0.05, 1);         // right hand on the grip
  p.lhand = hand(g, -0.012, -0.05, -0.26, 0.15, -0.3, -1); // left hand on the handguard
  p.muzzle = new THREE.Object3D(); p.muzzle.position.set(0, 0.004, -0.68); g.add(p.muzzle);
  p.eject = new THREE.Object3D(); p.eject.position.set(0.035, 0.015, 0.0); g.add(p.eject);
  p.flash = makeFlash(p.muzzle, 0.26);
  return { group: g, parts: p };
}
function buildPistolModel() {
  const g = new THREE.Group(), p = {}, keep = new Set();
  p.slide = new THREE.Group(); g.add(p.slide);
  p.slide.add(prof([[-0.16, 0.004], [0.035, 0.004], [0.038, 0.03], [0.03, 0.039], [-0.15, 0.039], [-0.16, 0.03]], 0.032, mats.dark, 0.004));
  for (let i = 0; i < 7; i++) p.slide.add(box(0.0335, 0.026, 0.0035, mats.black, 0, 0.022, 0.0 + i * 0.0045, 0.2));
  p.slide.add(box(0.012, 0.004, 0.03, mats.black, 0.016, 0.03, -0.04, 0.2)); // ejection port
  p.slide.add(box(0.006, 0.01, 0.006, mats.dark, 0, 0.043, -0.15, 0.1)); p.slide.add(box(0.026, 0.01, 0.008, mats.dark, 0, 0.043, 0.025, 0.1));
  const dotM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7dff6a).multiplyScalar(2), toneMapped: false });
  const fd = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 6, 4), dotM); fd.position.set(0, 0.047, -0.153); p.slide.add(fd);
  p.slide.add(cylZ(0.006, 0.006, 0.01, mats.steel, 0, 0.022, -0.163, 20));
  // polymer frame with accessory rail, trigger guard and a textured grip
  g.add(prof([[-0.15, 0.004], [0.03, 0.004], [0.03, -0.02], [-0.03, -0.018], [-0.06, -0.012], [-0.15, -0.012]], 0.03, mats.black, 0.004));
  g.add(prof([[-0.06, -0.012], [-0.005, -0.018], [0.0, -0.048], [-0.008, -0.052], [-0.055, -0.05], [-0.064, -0.03]], 0.008, mats.black, 0.002));
  g.add(prof([[-0.02, -0.018], [0.035, -0.018], [0.062, -0.118, 0.058, -0.125], [0.012, -0.128], [0.0, -0.06, -0.02, -0.018]], 0.031, mats.black, 0.006));
  for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) g.add(box(0.002, 0.004, 0.03, mats.dark, sd * 0.0165, -0.04 - i * 0.009, 0.012 + i * 0.0035, 0.4));
  p.mag = box(0.024, 0.012, 0.044, mats.dark, 0, -0.13, 0.034); g.add(p.mag); keep.add(p.mag); // magazine base plate
  mergeStatic(g, keep);
  hand(g, 0.004, -0.065, 0.03, -0.25, 0.04, 1);
  p.lhand = hand(g, -0.024, -0.072, 0.015, -0.2, -0.45, -1);
  p.muzzle = new THREE.Object3D(); p.muzzle.position.set(0, 0.022, -0.17); g.add(p.muzzle);
  p.eject = new THREE.Object3D(); p.eject.position.set(0.02, 0.03, -0.03); g.add(p.eject);
  p.flash = makeFlash(p.muzzle, 0.17);
  return { group: g, parts: p };
}
function buildShotgunModel() {
  const g = new THREE.Group(), p = {}, keep = new Set();
  g.add(prof([[-0.11, -0.03], [0.11, -0.03], [0.115, 0.0], [0.105, 0.036], [-0.1, 0.036], [-0.11, 0.02]], 0.05, mats.dark, 0.005));
  g.add(box(0.003, 0.02, 0.06, mats.black, 0.026, 0.008, -0.01, 0.3)); // ejection port
  g.add(cylZ(0.014, 0.014, 0.52, mats.steel, 0, 0.022, -0.37)); g.add(cylZ(0.013, 0.013, 0.42, mats.dark, 0, -0.012, -0.32));
  g.add(cylZ(0.016, 0.016, 0.02, mats.dark, 0, -0.012, -0.535)); // magazine cap
  g.add(box(0.012, 0.008, 0.48, mats.dark, 0, 0.038, -0.35, 0.3));
  for (let i = 0; i < 16; i++) g.add(box(0.004, 0.006, 0.006, mats.dark, 0, 0.034, -0.14 - i * 0.03, 0.2)); // rib posts
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); bead.position.set(0, 0.0455, -0.6); g.add(bead);
  p.pump = new THREE.Group(); g.add(p.pump);
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.17, 28).rotateX(Math.PI / 2), mats.wood); fore.position.set(0, -0.012, -0.26); fore.scale.set(1, 0.95, 1); p.pump.add(fore);
  for (let i = 0; i < 9; i++) { const gr = new THREE.Mesh(new THREE.TorusGeometry(0.0252, 0.0022, 6, 28), mats.black); gr.position.set(0, -0.012, -0.2 - i * 0.015); p.pump.add(gr); }
  g.add(prof([[0.09, -0.03], [0.125, -0.03], [0.16, -0.12, 0.158, -0.126], [0.122, -0.128], [0.11, -0.07, 0.092, -0.03]], 0.034, mats.wood, 0.006));
  g.add(prof([[0.11, 0.03], [0.37, 0.0], [0.38, -0.008], [0.38, -0.1], [0.36, -0.1], [0.24, -0.07, 0.15, -0.05], [0.11, -0.03]], 0.044, mats.wood, 0.006));
  g.add(box(0.047, 0.1, 0.024, mats.black, 0, -0.05, 0.392, 0.4));
  g.add(prof([[0.0, -0.03], [0.075, -0.03], [0.08, -0.046], [0.074, -0.05], [0.004, -0.05], [-0.004, -0.04]], 0.012, mats.dark, 0.002));
  keep.add(bead); mergeStatic(g, keep);
  hand(g, 0.004, -0.07, 0.11, -0.4, 0.05, 1);
  p.lhand = hand(g, -0.01, -0.05, -0.26, 0.1, -0.35, -1); p.pump.attach(p.lhand);
  p.muzzle = new THREE.Object3D(); p.muzzle.position.set(0, 0.022, -0.635); g.add(p.muzzle);
  p.eject = new THREE.Object3D(); p.eject.position.set(0.03, 0.01, -0.02); g.add(p.eject);
  p.flash = makeFlash(p.muzzle, 0.36);
  return { group: g, parts: p };
}

export class Viewmodel {
  constructor(camera) {
    this.root = new THREE.Group(); camera.add(this.root);
    this.models = { rifle: buildRifleModel(), pistol: buildPistolModel(), shotgun: buildShotgunModel() };
    for (const k in this.models) { const m = this.models[k]; m.group.visible = false; m.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } }); this.root.add(m.group); m.magHome = m.parts.mag ? m.parts.mag.position.clone() : null; }
    this.cur = 'rifle'; this.kick = 0; this.rot = 0; this.roll = 0; this.flashT = 0; this.slide = 0; this.lagX = 0; this.lagY = 0; this.raise = 1;
    this.show('rifle');
  }
  show(id) { for (const k in this.models) this.models[k].group.visible = k === id; this.cur = id; this.raise = 0; }
  get muzzle() { return this.models[this.cur].parts.muzzle; }
  get eject() { return this.models[this.cur].parts.eject; }
  fire(w) {
    this.kick = Math.min(0.12, this.kick + w.kick); this.rot = Math.min(0.35, this.rot + w.kick * 1.6); this.roll += (Math.random() - 0.5) * w.kick * 1.2;
    this.slide = 1; this.flashT = 0.045;
    const f = this.models[this.cur].parts.flash; f.visible = true; f.rotation.z = Math.random() * 6.28; f.scale.setScalar(0.8 + Math.random() * 0.5);
  }
  // state: { w, ads, bob, bobAmt, sprint, reloadT (0..1 or -1), pumpT, lookX, lookY, dt, moving }
  update(s) {
    const { w, dt } = s, m = this.models[this.cur], p = m.parts;
    this.raise = Math.min(1, this.raise + dt / 0.32);
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) p.flash.visible = false; }
    this.kick *= Math.pow(0.00002, dt); this.rot *= Math.pow(0.0005, dt); this.roll *= Math.pow(0.002, dt); this.slide = Math.max(0, this.slide - dt * 14);
    // look lag (weapon trails the view a little)
    this.lagX += (-s.lookX * 0.00035 - this.lagX) * Math.min(1, dt * 10); this.lagY += (-s.lookY * 0.00035 - this.lagY) * Math.min(1, dt * 10);
    this.lagX = Math.max(-0.05, Math.min(0.05, this.lagX)); this.lagY = Math.max(-0.05, Math.min(0.05, this.lagY));
    const ads = s.ads, hip = w.hip, aim = w.aim, k = 1 - ads;
    const breathe = Math.sin(s.time * 1.6) * 0.004 * k, bobX = Math.sin(s.bob * 0.5) * 0.014 * s.bobAmt * (1 - ads * 0.85), bobY = Math.abs(Math.cos(s.bob * 0.5)) * 0.012 * s.bobAmt * (1 - ads * 0.85);
    let x = hip[0] + (aim[0] - hip[0]) * ads + bobX + this.lagX * k;
    let y = hip[1] + (aim[1] - hip[1]) * ads - bobY + breathe + this.lagY * k;
    let z = hip[2] + (aim[2] - hip[2]) * ads + this.kick * (1 - ads * 0.4);
    let rx = this.rot * (1 - ads * 0.6) + this.lagY * 2 * k, ry = this.lagX * 2 * k + 0.04 * k, rz = this.roll + this.lagX * 1.5 * k;
    // sprint pose
    const sp = s.sprintAmt;
    x += sp * -0.03; y += sp * -0.05; rx += sp * -0.25; ry += sp * 0.55; rz += sp * 0.3;
    // reload animation
    if (s.reloadT >= 0) {
      const t = s.reloadT, inn = Math.min(1, t / 0.18), out = Math.min(1, (1 - t) / 0.18), e = Math.min(inn, out);
      if (w.perShell) { rz += e * 0.45; rx += e * 0.15; y -= e * 0.03; const shell = (s.shellPhase || 0); p.lhand && (p.lhand.position.y = -0.05 - Math.sin(shell * Math.PI) * 0.03); }
      else {
        rz += e * 0.55; rx += e * 0.25; y -= e * 0.04; x -= e * 0.02;
        if (p.mag) { // magazine drops out, a fresh one goes in
          const outT = THREE.MathUtils.smoothstep(t, 0.2, 0.38), inT = THREE.MathUtils.smoothstep(t, 0.5, 0.72);
          p.mag.position.copy(m.magHome); p.mag.position.y -= (outT - inT) * 0.3; p.mag.visible = !(outT > 0.98 && inT < 0.02);
        }
        if (this.cur === 'rifle' && s.empty) { const ch = THREE.MathUtils.smoothstep(t, 0.78, 0.86) - THREE.MathUtils.smoothstep(t, 0.88, 0.95); p.bolt.position.z = 0.02 + ch * 0.06; }
        if (this.cur === 'pistol' && s.empty) { this.slideHold = t < 0.85; }
      }
    } else if (p.mag) { p.mag.position.copy(m.magHome); p.mag.visible = true; }
    // switching: weapon comes up from below
    const r = 1 - this.raise; y -= r * r * 0.25; rx -= r * 0.8;
    // moving parts
    if (p.slide) p.slide.position.z = (this.slideHold && s.reloadT >= 0 ? 0.035 : 0) + Math.sin(this.slide * Math.PI) * 0.035;
    if (p.bolt && s.reloadT < 0) p.bolt.position.z = 0.02 + Math.sin(this.slide * Math.PI) * 0.03;
    if (p.pump) p.pump.position.z = Math.sin(Math.max(0, Math.min(1, s.pumpT)) * Math.PI) * 0.09;
    m.group.position.set(x, y, z); m.group.rotation.set(rx, ry, rz);
  }
}

// ---------- shell casings with simple physics ----------
export class Casings {
  constructor(scene, n = 40) {
    this.n = n; this.i = 0; this.items = [];
    const brassGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.045, 8); brassGeo.rotateZ(Math.PI / 2);
    const shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.065, 10); shellGeo.rotateZ(Math.PI / 2);
    this.meshes = { brass: new THREE.InstancedMesh(brassGeo, mats.brass, n), shell: new THREE.InstancedMesh(shellGeo, mats.red, n) };
    for (const k in this.meshes) { const im = this.meshes[k]; im.count = n; im.frustumCulled = false; for (let j = 0; j < n; j++) im.setMatrixAt(j, new THREE.Matrix4().makeScale(0, 0, 0)); scene.add(im); }
    for (const k in this.meshes) for (let j = 0; j < n; j++) this.items.push({ k, j, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3() });
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.one = new THREE.Vector3(1, 1, 1);
  }
  emit(kind, pos, vel) {
    const list = this.items.filter(c => c.k === kind); const c = list.reduce((a, b) => (b.life < a.life ? b : a));
    c.life = 2.5; c.p.copy(pos); c.v.copy(vel); c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); c.w.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30);
  }
  update(dt, groundAt) {
    const dirty = new Set();
    for (const c of this.items) {
      if (c.life <= 0) continue;
      c.life -= dt; dirty.add(c.k);
      c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt);
      c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
      const gy = groundAt(c.p.x, c.p.z) + 0.006;
      if (c.p.y < gy) { c.p.y = gy; c.v.y = Math.abs(c.v.y) * 0.3; c.v.x *= 0.5; c.v.z *= 0.5; c.w.multiplyScalar(0.5); if (c.v.y < 0.3) { c.v.set(0, 0, 0); c.w.set(0, 0, 0); } }
      this.q.setFromEuler(c.r); this.m.compose(c.p, this.q, c.life > 0 ? this.one : new THREE.Vector3(0, 0, 0));
      this.meshes[c.k].setMatrixAt(c.j, this.m);
    }
    for (const k of dirty) this.meshes[k].instanceMatrix.needsUpdate = true;
  }
}

// ---------- bullet holes ----------
export class Decals {
  constructor(scene, n = 90) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(10,8,6,1)'); g.addColorStop(0.25, 'rgba(25,20,16,.95)'); g.addColorStop(0.45, 'rgba(60,50,40,.5)'); g.addColorStop(1, 'rgba(80,70,60,0)');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 1 });
    this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, n); this.im.frustumCulled = false; this.n = n; this.i = 0;
    for (let j = 0; j < n; j++) this.im.setMatrixAt(j, new THREE.Matrix4().makeScale(0, 0, 0));
    scene.add(this.im); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.z = new THREE.Vector3(0, 0, 1); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
  }
  add(pos, normal, size = 0.12) {
    this.q.setFromUnitVectors(this.z, normal); const spin = new THREE.Quaternion().setFromAxisAngle(this.z, Math.random() * 6.28); this.q.multiply(spin);
    this.p.copy(pos).addScaledVector(normal, 0.01); this.s.set(size, size, size);
    this.m.compose(this.p, this.q, this.s); this.im.setMatrixAt(this.i, this.m); this.im.instanceMatrix.needsUpdate = true; this.i = (this.i + 1) % this.n;
  }
}
