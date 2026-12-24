// Target practice: round paddle targets flip up around the field for a minute. Some slide from side to side and,
// later on, some hover up high where the jetpack helps. Hit one for points, and the middle ring for a bonus.
import * as THREE from 'three';

export const PRAC = { time: 60, radius: 0.45, bull: 0.24, post: 0.95, pool: 6 };

// the face: white and red rings with ink lines between them and a yellow middle, drawn once
function faceTexture() {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), m = n / 2;
  const rings = [[1, '#161a22'], [0.955, '#f6f3ec'], [0.8, '#e5473b'], [0.62, '#f6f3ec'], [0.44, '#e5473b'], [PRAC.bull, '#ffd21f']];
  for (const [r, col] of rings) {
    c.beginPath(); c.arc(m, m, r * m, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    if (r < 1) { c.lineWidth = n * 0.008; c.strokeStyle = '#161a22'; c.stroke(); }
  }
  c.beginPath(); c.arc(m, m, n * 0.018, 0, Math.PI * 2); c.fillStyle = '#161a22'; c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Targets {
  constructor(scene, park, field, splatTex) {
    this.scene = scene; this.park = park; this.F = field; this.list = []; this.on = false;
    this.ray = new THREE.Raycaster(); this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
    const face = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.55 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.5 });
    const back = new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.6 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.35, metalness: 0.6 });
    const discG = new THREE.CylinderGeometry(PRAC.radius, PRAC.radius, 0.05, 72, 1); // groups: 0 the rim, 1 the face, 2 the back
    const postG = new THREE.CylinderGeometry(0.022, 0.026, PRAC.post, 20); postG.translate(0, PRAC.post / 2, 0);
    const baseG = new THREE.CylinderGeometry(0.16, 0.19, 0.05, 40); baseG.translate(0, 0.025, 0);
    const hingeG = new THREE.TorusGeometry(0.07, 0.022, 14, 40);
    const decalG = new THREE.CircleGeometry(0.19, 40);
    for (let i = 0; i < PRAC.pool; i++) {
      const root = new THREE.Group(), flip = new THREE.Group(); root.add(flip); root.visible = false;
      const base = new THREE.Mesh(baseG, metal); base.castShadow = true; root.add(base);
      const post = new THREE.Mesh(postG, metal); post.castShadow = true; flip.add(post);
      const disc = new THREE.Mesh(discG, [rim, face, back]); disc.castShadow = true;
      disc.rotation.x = Math.PI / 2; disc.position.y = PRAC.post + PRAC.radius - 0.04; flip.add(disc); // the face looks along +z
      const ring = new THREE.Mesh(hingeG, metal); ring.position.y = PRAC.post + PRAC.radius * 2 + 0.03; ring.castShadow = true; flip.add(ring); // a hanging loop: on the hovering ones it reads as where it hangs from
      const dm = new THREE.MeshStandardMaterial({ map: splatTex, transparent: true, depthWrite: false, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const decal = new THREE.Mesh(decalG, dm); decal.visible = false; disc.add(decal);
      const t = { root, flip, base, post, disc, ring, decal, state: 'idle', k: 0, life: 0, moving: false, high: false, x: 0, y: 0, z: 0, ax: 0, az: 0, amp: 0, w: 0, ph: 0, t: 0 };
      disc.userData.target = t; disc.userData.noSplat = true;
      this.list.push(t); scene.add(root);
    }
  }
  start() { this.on = true; this.elapsed = 0; this.next = 0.6; for (const t of this.list) this.hide(t); }
  stop() { this.on = false; for (const t of this.list) this.hide(t); }
  hide(t) { t.state = 'idle'; t.root.visible = false; t.decal.visible = false; this.setHittable(t, false); }
  setHittable(t, on) {
    const H = this.park.hitMeshes, i = H.indexOf(t.disc);
    if (on && i < 0) H.push(t.disc); else if (!on && i >= 0) H.splice(i, 1);
  }
  active() { return this.list.filter(t => t.state === 'up' || t.state === 'rising').length; }
  // a spot ahead of you that you can see, out of the bunkers and not on top of another target
  pick(me, eye, high) {
    const F = this.F; let fall = null;
    for (let i = 0; i < 14; i++) {
      const a = me.yaw + (Math.random() - 0.5) * 2.0, d = 7 + Math.random() * (this.elapsed < 15 ? 9 : 16); // close at first, further out later
      const x = THREE.MathUtils.clamp(me.x - Math.sin(a) * d, -F.hx + 1.4, F.hx - 1.4), z = THREE.MathUtils.clamp(me.z - Math.cos(a) * d, -F.hz + 1.4, F.hz - 1.4);
      if (Math.hypot(x - me.x, z - me.z) < 6) continue;
      const q = { x, z }; this.park.collide(q, 0.5); if (Math.hypot(q.x - x, q.z - z) > 0.9) continue;
      if (this.list.some(o => o.state !== 'idle' && Math.hypot(o.x - q.x, o.z - q.z) < 2.6)) continue;
      const y = high ? 3.2 + Math.random() * 2.4 : 0, cy = y + (high ? 0 : PRAC.post) + PRAC.radius; // the hovering ones have no post
      const s = { x: q.x, z: q.z, y }; if (!fall) fall = s;
      this.v.set(eye.x, eye.y, eye.z); this.w.set(q.x, cy, q.z).sub(this.v); const len = this.w.length();
      this.ray.set(this.v, this.w.divideScalar(len)); this.ray.far = len - 0.4;
      if (!this.ray.intersectObjects(this.park.hitMeshes, false).length) return s;
    }
    return fall;
  }
  spawn(me, eye) {
    const t = this.list.find(o => o.state === 'idle'); if (!t) return null;
    const e = this.elapsed, high = e > 15 && Math.random() < 0.2, s = this.pick(me, eye, high); if (!s) return null;
    t.x = s.x; t.y = s.y; t.z = s.z; t.high = high; t.t = 0; t.ph = Math.random() * Math.PI * 2;
    t.root.position.set(t.x, t.y, t.z); t.root.rotation.y = Math.atan2(me.x - t.x, me.z - t.z); // facing you
    t.base.visible = t.post.visible = !high; t.ring.visible = high;
    // some slide side to side, if there is room on both sides
    t.moving = e > 8 && Math.random() < 0.3; t.amp = 0;
    if (t.moving) {
      t.ax = Math.cos(t.root.rotation.y); t.az = -Math.sin(t.root.rotation.y); t.w = 1.3 + Math.random() * 0.7;
      const A = 1.5 + Math.random() * 1.1, ok = (sg) => { if (high) return true; const q = { x: t.x + t.ax * A * sg, z: t.z + t.az * A * sg }; const q0 = { ...q }; this.park.collide(q, 0.5); return Math.hypot(q.x - q0.x, q.z - q0.z) < 0.05 && Math.abs(q.x) < this.F.hx - 1 && Math.abs(q.z) < this.F.hz - 1; };
      if (ok(1) && ok(-1)) t.amp = A; else t.moving = false;
    }
    t.life = Math.max(2.1, 3.4 - e * 0.02) + (t.moving ? 0.5 : 0) + (high ? 0.6 : 0);
    t.state = 'rising'; t.k = 0; t.decal.visible = false; t.root.visible = true; this.setHittable(t, true);
    this.pose(t); return t;
  }
  pose(t) {
    const u = t.k; // 0 lying flat, 1 standing up
    if (t.high) { const s = Math.max(0.001, u < 1 ? 1 - Math.pow(1 - u, 3) : 1); t.flip.rotation.x = 0; t.flip.scale.setScalar(s); t.flip.position.y = -PRAC.post + Math.sin(t.t * 2.1 + t.ph) * 0.12; }
    else { t.flip.scale.setScalar(1); t.flip.position.y = 0; t.flip.rotation.x = -(1 - (u < 1 ? 1 - Math.pow(1 - u, 3) : 1)) * Math.PI / 2; } // it falls back away from you
    const off = t.moving ? Math.sin(t.t * t.w + t.ph) * t.amp : 0;
    t.root.position.set(t.x + t.ax * off, t.y, t.z + t.az * off);
  }
  // returns the targets that popped up this frame, so the game can play a sound for each
  update(dt, me, eye) {
    const ups = [];
    if (!this.on) return ups;
    this.elapsed += dt;
    for (const t of this.list) {
      if (t.state === 'idle') continue;
      t.t += dt;
      if (t.state === 'rising') { t.k = Math.min(1, t.k + dt / 0.22); if (t.k >= 1) t.state = 'up'; }
      else if (t.state === 'up') { t.life -= dt; if (t.life <= 0) { t.state = 'falling'; this.setHittable(t, false); } }
      else if (t.state === 'falling') { t.k = Math.max(0, t.k - dt / (t.hitT ? 0.16 : 0.3)); if (t.k <= 0) { this.hide(t); t.hitT = 0; } }
      if (t.state !== 'idle') this.pose(t);
    }
    const e = this.elapsed, want = e < 18 ? 2 : e < 38 ? 3 : 4;
    this.next -= dt;
    if (this.next <= 0 && this.active() < want) { const t = this.spawn(me, eye); if (t) ups.push(t); this.next = 0.3 + Math.random() * 0.45; }
    return ups;
  }
  // a ball hit this target at a point in the world: how many points, and whether it was the middle
  hit(t, point, color) {
    if (t.state !== 'up' && t.state !== 'rising') return null;
    const l = t.disc.worldToLocal(point.clone()), r = Math.hypot(l.x, l.z) / PRAC.radius, bull = r < PRAC.bull;
    t.decal.material.color.copy(color); t.decal.visible = true; t.decal.position.set(THREE.MathUtils.clamp(l.x, -0.27, 0.27), 0.03, THREE.MathUtils.clamp(l.z, -0.27, 0.27)); t.decal.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    t.state = 'falling'; t.hitT = 1; this.setHittable(t, false);
    return { pts: 10 + (t.moving ? 5 : 0) + (t.high ? 5 : 0) + (bull ? 10 : 0), bull, moving: t.moving, high: t.high };
  }
}
