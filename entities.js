// Rifle viewmodel, enemy drones, pickups, laser bolts.
import * as THREE from 'three';
import { makePerson } from './neighborhood.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

const metal = new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: 0.75, roughness: 0.38 });
const polymer = new THREE.MeshStandardMaterial({ color: 0x8a7352, metalness: 0.05, roughness: 0.72 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0, roughness: 0.9 });

function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22), mat); m.position.set(x, y, z); return m; }
function cylZ(r1, r2, len, mat, x, y, z, seg = 12, open = false) {
  const g = new THREE.CylinderGeometry(r1, r2, len, seg, 1, open); g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return m;
}

export function buildRifle(glow) {
  const g = new THREE.Group();
  g.add(box(0.058, 0.07, 0.30, metal, 0, 0, 0));                 // receiver
  g.add(box(0.05, 0.012, 0.36, metal, 0, 0.041, -0.04));         // top rail
  g.add(box(0.07, 0.075, 0.26, polymer, 0, -0.002, -0.27));      // handguard
  for (let i = 0; i < 5; i++) g.add(box(0.074, 0.012, 0.025, rubber, 0, 0.012, -0.18 - i * 0.045)); // grip ridges
  g.add(cylZ(0.012, 0.012, 0.22, metal, 0, 0.004, -0.5));        // barrel
  g.add(cylZ(0.02, 0.02, 0.06, metal, 0, 0.004, -0.62));         // muzzle brake
  const mag = box(0.034, 0.16, 0.075, polymer, 0, -0.1, -0.03); mag.rotation.x = 0.18; g.add(mag);
  const grip = box(0.036, 0.11, 0.05, polymer, 0, -0.075, 0.1); grip.rotation.x = -0.3; g.add(grip);
  g.add(box(0.048, 0.075, 0.2, polymer, 0, -0.012, 0.25));       // stock
  g.add(box(0.05, 0.1, 0.03, rubber, 0, -0.02, 0.36));           // butt pad
  // red dot optic
  g.add(box(0.03, 0.03, 0.05, metal, 0, 0.06, -0.03));
  const tube = cylZ(0.024, 0.024, 0.075, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }), 0, 0.095, -0.03, 16, true);
  g.add(tube);
  const lens = cylZ(0.022, 0.022, 0.002, new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.12, depthWrite: false }), 0, 0.095, -0.065, 16);
  g.add(lens);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(5), toneMapped: false }));
  dot.position.set(0, 0.095, -0.07); g.add(dot);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.004, -0.66); g.add(muzzle);
  const flashMat = new THREE.SpriteMaterial({ map: glow, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  const flash = new THREE.Sprite(flashMat); flash.scale.setScalar(0.22); flash.visible = false; muzzle.add(flash);
  const flash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.32), new THREE.MeshBasicMaterial({ map: glow, color: 0xffd090, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
  flash2.rotation.x = Math.PI / 2; flash2.position.z = -0.12; flash2.visible = false; muzzle.add(flash2);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  let ft = 0;
  return {
    group: g, muzzle, kick: 0,
    flash() { ft = 0.045; flash.visible = flash2.visible = true; flash.material.rotation = Math.random() * 6.28; flash.scale.setScalar(0.18 + Math.random() * 0.12); flash2.rotation.y = Math.random() * 6.28; },
    update(dt) { if (ft > 0) { ft -= dt; if (ft <= 0) flash.visible = flash2.visible = false; } },
  };
}

// ---------- drones ----------
const geoCache = {};
function droneGeos() {
  if (geoCache.body) return geoCache;
  geoCache.body = new THREE.CapsuleGeometry(0.32, 0.5, 4, 12); geoCache.body.rotateZ(Math.PI / 2);
  geoCache.dome = new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  geoCache.arm = new THREE.BoxGeometry(1.5, 0.06, 0.1);
  geoCache.motor = new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10);
  geoCache.rotor = new THREE.CylinderGeometry(0.36, 0.36, 0.01, 20);
  geoCache.eye = new THREE.SphereGeometry(0.11, 14, 10);
  geoCache.gun = new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8); geoCache.gun.rotateX(Math.PI / 2);
  return geoCache;
}
const accentMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, metalness: 0.3, roughness: 0.45, emissive: 0xff5a00, emissiveIntensity: 0.4 });
const rotorMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.35, depthWrite: false });
const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3020).multiplyScalar(4), toneMapped: false });

export class Drone {
  constructor(type, glow, wave) {
    this.type = type; const G = droneGeos();
    const hunter = type === 'hunter';
    this.maxHp = this.hp = hunter ? 200 + wave * 8 : 70 + wave * 2;
    this.radius = hunter ? 1.5 : 0.95;
    this.speed = hunter ? 8 : 11;
    this.bodyMat = new THREE.MeshStandardMaterial({ color: hunter ? 0x4a2420 : 0x30343a, metalness: 0.7, roughness: 0.32, emissive: 0xffffff, emissiveIntensity: 0 });
    const g = new THREE.Group(); const m = new THREE.Group(); g.add(m); this.model = m;
    const body = new THREE.Mesh(G.body, this.bodyMat); m.add(body);
    const dome = new THREE.Mesh(G.dome, this.bodyMat); dome.position.y = 0.12; dome.scale.set(1.3, 0.6, 1); m.add(dome);
    this.rotors = [];
    for (let i = 0; i < 2; i++) {
      const arm = new THREE.Mesh(G.arm, accentMat); arm.rotation.y = Math.PI / 4 + i * Math.PI / 2; arm.position.y = 0.1; m.add(arm);
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
      const mo = new THREE.Mesh(G.motor, this.bodyMat); mo.position.set(x, 0.16, z); m.add(mo);
      const ro = new THREE.Mesh(G.rotor, rotorMat); ro.position.set(x, 0.25, z); m.add(ro); this.rotors.push(ro);
    }
    const eye = new THREE.Mesh(G.eye, eyeMat); eye.position.set(0, -0.05, 0.42); m.add(eye);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    gl.scale.setScalar(0.9); gl.position.copy(eye.position); m.add(gl); this.eyeGlow = gl;
    const gun = new THREE.Mesh(G.gun, this.bodyMat); gun.position.set(0, -0.28, 0.2); m.add(gun);
    this.muzzleLocal = new THREE.Vector3(0, -0.28, 0.5);
    if (hunter) { m.scale.setScalar(1.7); this.muzzleLocal.multiplyScalar(1.7); }
    m.traverse(o => { if (o.isMesh && o.material !== rotorMat) o.castShadow = true; });
    this.group = g;
    this.vel = new THREE.Vector3();
    this.orbit = Math.random() * Math.PI * 2; this.orbitDir = Math.random() < 0.5 ? 1 : -1;
    this.dist = hunter ? 45 + Math.random() * 25 : 28 + Math.random() * 30;
    this.hover = 5 + Math.random() * 9;
    this.fireT = 2 + Math.random() * 2; this.burst = 0; this.hitT = 0; this.t = Math.random() * 10;
    this.dead = false; this.deathT = 0;
  }
  hit(dmg) { this.hp -= dmg; this.hitT = 0.08; this.vel.y += 1.5; }
  update(dt, G, w, target, shoot) {
    this.t += dt; const p = this.group.position;
    for (const r of this.rotors) r.rotation.y += dt * 60;
    if (this.dead) {
      this.deathT += dt; this.vel.y -= 18 * dt; p.addScaledVector(this.vel, dt);
      this.model.rotation.x += dt * 4; this.model.rotation.z += dt * 6; this.eyeGlow.visible = false;
      return p.y < w.heightAt(p.x, p.z) || this.deathT > 4;
    }
    // hit flash
    if (this.hitT > 0) { this.hitT -= dt; this.bodyMat.emissiveIntensity = 0.8; } else this.bodyMat.emissiveIntensity = 0;
    // steering: orbit the player at a preferred distance, hover above the ground
    this.orbit += dt * this.orbitDir * (this.type === 'hunter' ? 0.12 : 0.25);
    if (Math.random() < dt * 0.15) this.orbitDir *= -1;
    const tx = target.x + Math.cos(this.orbit) * this.dist, tz = target.z + Math.sin(this.orbit) * this.dist;
    let ty = Math.max(w.heightAt(tx, tz) + this.hover + (w.minClear ? 4 : 0), target.y + 3);
    const dx = tx - p.x, dy = ty - p.y + Math.sin(this.t * 1.7) * 1.2, dz = tz - p.z, dl = Math.hypot(dx, dy, dz) || 1;
    const sp = Math.min(this.speed, dl * 0.8);
    this.vel.x += (dx / dl * sp - this.vel.x) * Math.min(1, dt * 1.6);
    this.vel.y += (dy / dl * sp - this.vel.y) * Math.min(1, dt * 1.6);
    this.vel.z += (dz / dl * sp - this.vel.z) * Math.min(1, dt * 1.6);
    p.addScaledVector(this.vel, dt);
    const ground = w.heightAt(p.x, p.z) + (w.minClear || 2.5); if (p.y < ground) { p.y = ground; this.vel.y = Math.max(0, this.vel.y); }
    // face the player, bank with velocity
    const fx = target.x - p.x, fz = target.z - p.z;
    this.group.rotation.y = Math.atan2(fx, fz);
    const cos = Math.cos(-this.group.rotation.y), sin = Math.sin(-this.group.rotation.y);
    const lx = this.vel.x * cos - this.vel.z * sin, lz = this.vel.x * sin + this.vel.z * cos;
    this.model.rotation.z = -lx * 0.04; this.model.rotation.x = lz * 0.04;
    this.eyeGlow.material.opacity = 0.7 + Math.sin(this.t * 10) * 0.3;
    // weapons
    const dist = Math.hypot(fx, target.y - p.y, fz);
    this.fireT -= dt;
    if (this.fireT <= 0 && dist < 150) {
      const from = this.model.localToWorld(this.muzzleLocal.clone());
      const travel = dist / 55;
      const aim = new THREE.Vector3(target.x + G.vel.x * travel * 0.7, target.y + G.vel.y * travel * 0.3, target.z + G.vel.z * travel * 0.7);
      const spread = 0.025 + dist * 0.00025;
      const dir = aim.sub(from).normalize(); dir.x += (Math.random() - 0.5) * spread; dir.y += (Math.random() - 0.5) * spread; dir.z += (Math.random() - 0.5) * spread; dir.normalize();
      if (this.type === 'hunter') {
        shoot(from, dir, 12);
        this.burst++; if (this.burst >= 3) { this.burst = 0; this.fireT = 2.4 + Math.random(); } else this.fireT = 0.16;
      } else { shoot(from, dir, 8); this.fireT = 1.5 + Math.random() * 1.3; }
    }
    return false;
  }
  dispose() { this.bodyMat.dispose(); this.eyeGlow.material.dispose(); }
}

// ---------- laser bolts ----------
const boltGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6); boltGeo.rotateX(Math.PI / 2);
const boltMats = {};
const boltMat = (c) => boltMats[c] || (boltMats[c] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4), toneMapped: false }));
const segTmp = new THREE.Vector3(), segTmp2 = new THREE.Vector3();
export class Bolt {
  constructor(glow, from, dir, dmg, color = 0xff4a30, speed = 55) {
    this.mesh = new THREE.Mesh(boltGeo, boltMat(color)); this.mesh.position.copy(from); this.mesh.lookAt(segTmp.copy(from).add(dir));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.scale.set(0.6, 0.6, 1); this.mesh.add(s); this.sprite = s;
    this.dir = dir.clone(); this.speed = speed; this.dmg = dmg; this.life = 4;
  }
  update(dt, target, w) {
    const p = this.mesh.position; const a = segTmp.copy(p);
    p.addScaledVector(this.dir, this.speed * dt); this.life -= dt;
    // distance from target to segment a->p
    const ab = segTmp2.subVectors(p, a), t = Math.max(0, Math.min(1, ab.dot(new THREE.Vector3().subVectors(target, a)) / ab.lengthSq()));
    const closest = a.addScaledVector(ab, t);
    const dxz = Math.hypot(closest.x - target.x, closest.z - target.z), dy = Math.abs(closest.y - target.y);
    if (dxz < 0.55 && dy < 1.0) return 'player';
    if (p.y < w.heightAt(p.x, p.z)) return 'ground';
    return this.life <= 0 ? 'expire' : null;
  }
  dispose() { this.sprite.material.dispose(); }
}

// ---------- pickups ----------
let BEAM_TEX = null;
function beamTex() {
  if (BEAM_TEX) return BEAM_TEX;
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,.9)');
  c.fillStyle = g; c.fillRect(0, 0, 4, 64); BEAM_TEX = new THREE.CanvasTexture(cv); return BEAM_TEX;
}
const PK = {};
function pkMats() {
  if (PK.white) return PK;
  PK.white = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.4, metalness: 0.05 });
  PK.red = new THREE.MeshStandardMaterial({ color: 0xd8201c, roughness: 0.5, emissive: 0x600000, emissiveIntensity: 0.4 });
  PK.olive = new THREE.MeshStandardMaterial({ color: 0x4f5a34, roughness: 0.55, metalness: 0.35 });
  PK.dark = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.6 });
  PK.yellow = new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.5, emissive: 0x403000, emissiveIntensity: 0.3 });
  PK.brass = new THREE.MeshStandardMaterial({ color: 0xc8a050, roughness: 0.3, metalness: 0.9 });
  return PK;
}
export class Pickup {
  constructor(kind, persistent = false) {
    this.kind = kind; this.life = persistent ? Infinity : 30; this.t = Math.random() * 6;
    const g = new THREE.Group(), health = kind === 'health', P = pkMats();
    if (health) { // first aid case
      g.add(box(0.56, 0.34, 0.2, P.white, 0, 0, 0));
      for (const z of [-0.102, 0.102]) { g.add(box(0.2, 0.06, 0.012, P.red, 0, 0, z)); g.add(box(0.06, 0.2, 0.012, P.red, 0, 0, z)); }
      g.add(box(0.2, 0.035, 0.05, P.dark, 0, 0.2, 0)); g.add(box(0.03, 0.05, 0.04, P.dark, -0.09, 0.18, 0)); g.add(box(0.03, 0.05, 0.04, P.dark, 0.09, 0.18, 0));
    } else { // two ammo cans
      for (const [x, y, ry] of [[-0.14, 0, 0], [0.16, 0, 0.3]]) {
        const c = new THREE.Group(); c.position.set(x, y, 0); c.rotation.y = ry; g.add(c);
        c.add(box(0.26, 0.3, 0.14, P.olive, 0, 0, 0)); c.add(box(0.28, 0.04, 0.16, P.olive, 0, 0.165, 0));
        c.add(box(0.14, 0.02, 0.03, P.dark, 0, 0.2, 0)); c.add(box(0.2, 0.035, 0.145, P.yellow, 0, 0.05, 0));
      }
      for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 6), P.brass); b.position.set(-0.05 + i * 0.025, 0.21, 0.1); b.rotation.x = 0.3; g.add(b); }
    }
    // merge all the little parts into one mesh (one draw per material), shared by every pickup of this kind
    if (!PK['geo_' + kind]) {
      g.updateMatrixWorld(true); const byMat = new Map();
      g.traverse(c => { if (!c.isMesh) return; const geo = c.geometry.clone().applyMatrix4(c.matrixWorld); const ng = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k); (byMat.get(c.material) || byMat.set(c.material, []).get(c.material)).push(ng); });
      const mats = [...byMat.keys()], parts = mats.map(m => mergeGeometries(byMat.get(m)));
      PK['geo_' + kind] = mergeGeometries(parts, true); PK['mats_' + kind] = mats;
    }
    const merged = new THREE.Mesh(PK['geo_' + kind], PK['mats_' + kind]); merged.castShadow = true;
    const holder = new THREE.Group(); holder.add(merged);
    holder.position.y = 0.45; this.inner = holder;
    this.group = new THREE.Group(); this.group.add(holder);
    const col = health ? 0x60ff80 : 0xffc040;
    this.beamMat = new THREE.MeshBasicMaterial({ map: beamTex(), color: col, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 6, 10, 1, true), this.beamMat); beam.position.y = 3; this.group.add(beam);
    this.ringMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 32), this.ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; this.group.add(ring); this.ring = ring;
  }
  update(dt) {
    this.t += dt; this.life -= dt; this.inner.rotation.y += dt * 1.2; this.inner.position.y = 0.45 + Math.sin(this.t * 2.5) * 0.07;
    const pulse = 0.75 + Math.sin(this.t * 3) * 0.25; this.ringMat.opacity = 0.5 * pulse; this.ring.scale.setScalar(0.9 + pulse * 0.2);
    if (this.life < 5) this.group.visible = Math.floor(this.t * 6) % 2 === 0;
  }
  dispose() { this.beamMat.dispose(); this.ringMat.dispose(); }
}

// ---------- human enemies (armed raiders) ----------
const RAIDER = {
  scout: { H: 1.8, skin: 0xb98d6c, hair: 0x2a2a2a, hairStyle: 'cap', cap: 0x6b6a4a, shirt: 0x9c8a66, pants: 0x8a7a58, shoes: 0x3a3226, noLabel: true },
  hunter: { H: 1.9, skin: 0xa77c5c, hair: 0x1e1e1e, hairStyle: 'cap', cap: 0x22241f, shirt: 0x3c3f36, pants: 0x34362f, shoes: 0x1e1e1e, noLabel: true },
};
const gunMat = new THREE.MeshStandardMaterial({ color: 0x1d1e20, metalness: 0.7, roughness: 0.4 });
const tmpC = new THREE.Vector3();
export class Soldier {
  constructor(type, glow, wave) {
    this.type = type; this.human = true; const heavy = type === 'hunter', def = RAIDER[type];
    Object.assign(this, makePerson(def)); this.H = def.H;
    this.group.rotation.order = 'YXZ';
    this.maxHp = this.hp = heavy ? 170 + wave * 8 : 55 + wave * 3;
    this.radius = 0.5; this.speed = heavy ? 2.6 : 3.9;
    const H = def.H, vestM = new THREE.MeshStandardMaterial({ color: heavy ? 0x23251f : 0x5a5a3c, roughness: 0.9 });
    this.mats.push(vestM);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(H * 0.27, H * 0.22, H * 0.17), vestM); vest.position.y = H * 0.62; vest.castShadow = true; this.group.add(vest);
    if (heavy) { const pad = new THREE.Mesh(new THREE.BoxGeometry(H * 0.36, H * 0.06, H * 0.16), vestM); pad.position.y = H * 0.75; this.group.add(pad); }
    const gun = new THREE.Group(); gun.position.set(0.12, H * 0.6, 0.28); this.group.add(gun);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.62), gunMat); gun.add(body);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.07), gunMat); mag.position.set(0, -0.1, 0.05); gun.add(mag);
    const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6).rotateX(Math.PI / 2), gunMat); brl.position.z = 0.45; gun.add(brl);
    gun.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.muzzleLocal = new THREE.Vector3(0.12, H * 0.6, 0.9);
    this.arms[0].rotation.set(-1.35, 0, 0.35); this.arms[1].rotation.set(-1.2, 0, -0.1);
    this.vel = new THREE.Vector3();
    this.orbit = Math.random() * Math.PI * 2; this.orbitDir = Math.random() < 0.5 ? 1 : -1;
    this.dist = heavy ? 28 + Math.random() * 14 : 14 + Math.random() * 24;
    this.fireT = 1.5 + Math.random() * 2; this.burst = 0; this.hitT = 0; this.t = Math.random() * 10; this.walkT = 0;
    this.dead = false; this.deathT = 0;
  }
  center() { const p = this.group.position; return tmpC.set(p.x, p.y + this.H * 0.6, p.z); }
  hitSpheres() {
    const p = this.group.position, H = this.H;
    return [
      { x: p.x, y: p.y + H * 0.92, z: p.z, r: 0.2, mult: 2.5 },  // head
      { x: p.x, y: p.y + H * 0.62, z: p.z, r: 0.38, mult: 1 },   // torso
      { x: p.x, y: p.y + H * 0.28, z: p.z, r: 0.32, mult: 0.75 }, // legs
    ];
  }
  hit(dmg) { this.hp -= dmg; this.hitT = 0.1; this.flinch = 0.22; }
  update(dt, G, w, target, shoot) {
    this.t += dt; const p = this.group.position;
    if (this.dead) {
      this.deathT += dt;
      this.group.rotation.x = -Math.min(Math.PI / 2, this.deathT * this.deathT * 6);
      if (this.deathT > 4) p.y -= dt * 0.4;
      return this.deathT > 6;
    }
    for (const m of this.mats) { if (m.emissive) { m.emissive.setRGB(1, 0.3, 0.2); m.emissiveIntensity = this.hitT > 0 ? 0.6 : 0; } }
    if (this.hitT > 0) this.hitT -= dt;
    // move around the player on the ground
    this.orbit += dt * this.orbitDir * (this.type === 'hunter' ? 0.08 : 0.16);
    if (Math.random() < dt * 0.2) this.orbitDir *= -1;
    const L = w.nb && w.nb.lane;
    let tx = target.x + Math.cos(this.orbit) * this.dist, tz = target.z + Math.sin(this.orbit) * this.dist;
    if (L) { // stay on the street: spread out along it, keeping the chosen distance from the player along the road
      tx = Math.max(L.x0, Math.min(L.x1, target.x + (Math.cos(this.orbit) >= 0 ? 1 : -1) * Math.max(8, Math.abs(Math.cos(this.orbit)) * this.dist)));
      tz = L.z + Math.sin(this.orbit) * (L.road - 0.6);
    }
    const dx = tx - p.x, dz = tz - p.z, dl = Math.hypot(dx, dz);
    let moving = false;
    if (dl > 0.8) {
      const sp = Math.min(this.speed, dl) * dt; const ox = p.x, oz = p.z;
      p.x += dx / dl * sp; p.z += dz / dl * sp;
      const climb = w.heightAt(p.x, p.z) - w.heightAt(ox, oz);
      if (climb / sp > 1.2) { p.x = ox; p.z = oz; this.orbitDir *= -1; } else moving = true;
    }
    if (w.nb) w.nb.pushOut(p, 0.4);
    w.clampToMap(p);
    if (L) { p.x = Math.max(L.x0, Math.min(L.x1, p.x)); p.z = Math.max(L.z - L.road, Math.min(L.z + L.road, p.z)); }
    p.y = w.heightAt(p.x, p.z);
    const fx = target.x - p.x, fz = target.z - p.z;
    this.group.rotation.y = Math.atan2(fx, fz);
    this.flinch = Math.max(0, (this.flinch || 0) - dt); this.group.rotation.x = -this.flinch * 0.9;
    if (moving) this.walkT += dt * 8; else this.walkT *= 0.8;
    const sw = Math.sin(this.walkT) * (moving ? 0.55 : 0);
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    this.group.position.y += Math.abs(Math.sin(this.walkT)) * 0.04;
    // shoot
    const dist = Math.hypot(fx, target.y - p.y, fz);
    this.fireT -= dt;
    if (this.fireT <= 0 && dist < 90) {
      this.group.updateMatrixWorld();
      const from = this.group.localToWorld(this.muzzleLocal.clone());
      const travel = dist / 75;
      const aim = new THREE.Vector3(target.x + G.vel.x * travel * 0.5, target.y, target.z + G.vel.z * travel * 0.5);
      const spread = 0.03 + dist * 0.0004 + (moving ? 0.02 : 0);
      const dir = aim.sub(from).normalize(); dir.x += (Math.random() - 0.5) * spread; dir.y += (Math.random() - 0.5) * spread; dir.z += (Math.random() - 0.5) * spread; dir.normalize();
      if (this.type === 'hunter') { shoot(from, dir, 11); this.burst++; if (this.burst >= 3) { this.burst = 0; this.fireT = 2.2 + Math.random(); } else this.fireT = 0.14; }
      else { shoot(from, dir, 7); this.fireT = 1.3 + Math.random() * 1.1; }
    }
    return false;
  }
  dispose() { this.mats.forEach(m => m.dispose()); }
}
