// Weapons: stats, first person viewmodels with hands, animation, muzzle flash, shell casings and bullet holes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const WEAPONS = {
  rifle: {
    id: 'rifle', name: 'M4 CARBINE', slot: 1, auto: true, rpm: 720, dmg: 30, mag: 30, reserveMax: 270, reserve: 150,
    spread: 0.012, adsSpread: 0.0015, moveSpread: 0.016, airSpread: 0.03, recoilV: 0.0095, recoilH: 0.0035, punch: 0.011, kick: 0.045,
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
const mats = {
  steel: M({ color: 0x2a2c30, metalness: 0.85, roughness: 0.32 }),
  dark: M({ color: 0x1b1c1e, metalness: 0.5, roughness: 0.45 }),
  poly: M({ color: 0x8a7352, metalness: 0.05, roughness: 0.7 }),
  black: M({ color: 0x151515, metalness: 0.1, roughness: 0.75 }),
  wood: M({ color: 0x6b4426, metalness: 0, roughness: 0.6 }),
  glove: M({ color: 0x2b2a27, metalness: 0, roughness: 0.85 }),
  sleeve: M({ color: 0x5a5242, metalness: 0, roughness: 0.95 }),
  brass: M({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 }),
  red: M({ color: 0xa01c18, metalness: 0.1, roughness: 0.6 }),
};
function box(w, h, d, mat, x, y, z, r = 0.22) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r), mat); m.position.set(x, y, z); return m; }
function cylZ(r1, r2, len, mat, x, y, z, seg = 14) { const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return m; }

// Gloved hand with fingers wrapped around a grip, plus a sleeve running back out of view.
function hand(g, x, y, z, rotX, rotZ, flip = 1) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.set(rotX, 0, rotZ); g.add(h);
  h.add(box(0.05, 0.075, 0.085, mats.glove, 0, 0, 0, 0.4)); // palm
  for (let i = 0; i < 4; i++) h.add(box(0.019, 0.02, 0.05, mats.glove, flip * 0.035, 0.028 - i * 0.02, 0.012, 0.45)); // fingers
  const th = box(0.02, 0.02, 0.05, mats.glove, -flip * 0.022, 0.035, -0.02, 0.45); th.rotation.y = flip * 0.5; h.add(th);
  // forearm angles down and back so it leaves the bottom of the screen instead of running into the camera
  const half = 0.16, piv = new THREE.Group(); piv.position.set(0, -0.02, 0.04); piv.rotation.order = 'YXZ'; piv.rotation.set(0.5 - rotX, flip * 0.55, 0); h.add(piv);
  piv.add(box(0.08, 0.078, half * 2, mats.sleeve, 0, 0, half, 0.4));
  const cuff = box(0.07, 0.07, 0.05, mats.black, 0, -0.005, 0.055, 0.35); h.add(cuff);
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
  const g = new THREE.Group(), p = {};
  g.add(box(0.058, 0.064, 0.27, mats.steel, 0, 0, 0.01));            // lower/upper receiver
  g.add(box(0.05, 0.016, 0.42, mats.dark, 0, 0.04, -0.06));          // picatinny rail
  for (let i = 0; i < 12; i++) g.add(box(0.054, 0.006, 0.012, mats.dark, 0, 0.05, 0.1 - i * 0.03, 0.1));
  g.add(box(0.068, 0.07, 0.25, mats.poly, 0, -0.002, -0.27));         // handguard
  for (let i = 0; i < 6; i++) g.add(box(0.072, 0.014, 0.024, mats.dark, 0, 0.0, -0.17 - i * 0.04, 0.2)); // vents
  g.add(cylZ(0.0115, 0.0115, 0.2, mats.steel, 0, 0.004, -0.49));       // barrel
  g.add(cylZ(0.019, 0.017, 0.07, mats.dark, 0, 0.004, -0.61, 8));      // flash hider
  g.add(box(0.03, 0.05, 0.03, mats.dark, 0, 0.03, -0.37));            // front sight base
  p.mag = box(0.032, 0.17, 0.07, mats.dark, 0, -0.105, -0.03); p.mag.rotation.x = 0.16; g.add(p.mag);
  const grip = box(0.034, 0.11, 0.048, mats.poly, 0, -0.075, 0.1); grip.rotation.x = -0.32; g.add(grip);
  g.add(box(0.03, 0.012, 0.07, mats.dark, 0, -0.04, 0.05));           // trigger guard
  g.add(cylZ(0.016, 0.016, 0.14, mats.dark, 0, -0.005, 0.21));         // buffer tube
  g.add(box(0.045, 0.08, 0.13, mats.poly, 0, -0.018, 0.3));           // stock
  g.add(box(0.048, 0.1, 0.025, mats.black, 0, -0.022, 0.37));          // butt pad
  p.bolt = box(0.014, 0.014, 0.05, mats.steel, 0.032, 0.012, 0.02); g.add(p.bolt); // charging handle / bolt carrier peeking out
  // red dot optic
  g.add(box(0.032, 0.022, 0.06, mats.dark, 0, 0.058, -0.02));
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 20, 1, true).rotateX(Math.PI / 2), M({ color: 0x1b1c1f, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
  tube.position.set(0, 0.0935, -0.02); g.add(tube);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 20), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.1, depthWrite: false }));
  lens.position.set(0, 0.0935, -0.054); g.add(lens);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(6), toneMapped: false }));
  dot.position.set(0, 0.0935, -0.058); g.add(dot);
  hand(g, 0.005, -0.07, 0.1, -0.35, 0.05, 1);         // right hand on the grip
  p.lhand = hand(g, -0.012, -0.05, -0.26, 0.15, -0.3, -1); // left hand on the handguard
  p.muzzle = new THREE.Object3D(); p.muzzle.position.set(0, 0.004, -0.65); g.add(p.muzzle);
  p.eject = new THREE.Object3D(); p.eject.position.set(0.035, 0.015, 0.0); g.add(p.eject);
  p.flash = makeFlash(p.muzzle, 0.26);
  return { group: g, parts: p };
}
function buildPistolModel() {
  const g = new THREE.Group(), p = {};
  p.slide = new THREE.Group(); g.add(p.slide);
  p.slide.add(box(0.034, 0.036, 0.2, mats.dark, 0, 0.02, -0.06));
  for (let i = 0; i < 6; i++) p.slide.add(box(0.036, 0.024, 0.005, mats.black, 0, 0.022, 0.02 + i * 0.008 - 0.02, 0.1)); // serrations
  p.slide.add(box(0.006, 0.01, 0.006, mats.dark, 0, 0.043, -0.15, 0.1));  // front sight
  p.slide.add(box(0.026, 0.01, 0.008, mats.dark, 0, 0.043, 0.025, 0.1)); // rear sight
  const dotM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7dff6a).multiplyScalar(2), toneMapped: false });
  const fd = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 6, 4), dotM); fd.position.set(0, 0.047, -0.153); p.slide.add(fd);
  g.add(box(0.032, 0.024, 0.18, mats.black, 0, -0.004, -0.06));       // frame
  const grip = box(0.032, 0.11, 0.052, mats.black, 0, -0.065, 0.015); grip.rotation.x = -0.22; g.add(grip);
  p.mag = box(0.026, 0.1, 0.042, mats.dark, 0, -0.07, 0.02); p.mag.rotation.x = -0.22; g.add(p.mag);
  g.add(box(0.026, 0.01, 0.05, mats.black, 0, -0.028, -0.03));         // trigger guard
  hand(g, 0.004, -0.065, 0.03, -0.25, 0.04, 1);
  p.lhand = hand(g, -0.024, -0.072, 0.015, -0.2, -0.45, -1);
  p.muzzle = new THREE.Object3D(); p.muzzle.position.set(0, 0.02, -0.17); g.add(p.muzzle);
  p.eject = new THREE.Object3D(); p.eject.position.set(0.02, 0.03, -0.03); g.add(p.eject);
  p.flash = makeFlash(p.muzzle, 0.17);
  return { group: g, parts: p };
}
function buildShotgunModel() {
  const g = new THREE.Group(), p = {};
  g.add(box(0.05, 0.07, 0.22, mats.dark, 0, 0, 0.0));                  // receiver
  g.add(cylZ(0.014, 0.014, 0.5, mats.steel, 0, 0.022, -0.36));          // barrel
  g.add(cylZ(0.013, 0.013, 0.4, mats.dark, 0, -0.012, -0.31));          // magazine tube
  g.add(box(0.012, 0.01, 0.46, mats.dark, 0, 0.04, -0.34, 0.2));         // vent rib
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); bead.position.set(0, 0.0475, -0.59); g.add(bead);
  p.pump = new THREE.Group(); g.add(p.pump);
  p.pump.add(box(0.05, 0.045, 0.16, mats.wood, 0, -0.012, -0.26));
  for (let i = 0; i < 6; i++) p.pump.add(box(0.052, 0.004, 0.012, mats.black, 0, -0.012, -0.21 - i * 0.02, 0.1));
  const grip = box(0.034, 0.1, 0.05, mats.wood, 0, -0.065, 0.12); grip.rotation.x = -0.4; g.add(grip);
  g.add(box(0.045, 0.085, 0.22, mats.wood, 0, -0.03, 0.27));           // stock
  g.add(box(0.047, 0.1, 0.025, mats.black, 0, -0.04, 0.385));
  g.add(box(0.028, 0.012, 0.07, mats.dark, 0, -0.045, 0.06));
  hand(g, 0.004, -0.07, 0.11, -0.4, 0.05, 1);
  p.lhand = hand(g, -0.01, -0.05, -0.26, 0.1, -0.35, -1); p.pump.attach(p.lhand);
  p.muzzle = new THREE.Object3D(); p.muzzle.position.set(0, 0.022, -0.62); g.add(p.muzzle);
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
