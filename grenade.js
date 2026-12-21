// Paint grenades: a small round shell in your team color that arcs, bounces off bunkers and the grass,
// blinks faster as the fuse runs down, then bursts into a ring of paint. Cover blocks the burst.
import * as THREE from 'three';
import { FIELD } from './park.js';

export const NADE = { speed: 14, gravity: 13, fuse: 1.7, radius: 2.6, size: 0.075, perRound: 1 };
const up = new THREE.Vector3(0, 1, 0);

export class Grenades {
  constructor(scene, park, quality) {
    this.scene = scene; this.park = park; this.list = []; this.pool = [];
    this.ray = new THREE.Raycaster();
    const hi = quality !== 'low';
    this.geo = new THREE.SphereGeometry(NADE.size, hi ? 40 : 28, hi ? 26 : 18); // plenty of segments: it reads as a ball, not a gem
    this.bandGeo = new THREE.TorusGeometry(NADE.size * 1.0, NADE.size * 0.17, 12, hi ? 56 : 40);
    this.bandMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.4, metalness: 0 });
    this.tA = new THREE.Vector3(); this.tB = new THREE.Vector3(); this.axis = new THREE.Vector3();
  }
  mesh() {
    let m = this.pool.pop();
    if (!m) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 });
      m = new THREE.Group(); const ball = new THREE.Mesh(this.geo, mat), band = new THREE.Mesh(this.bandGeo, this.bandMat);
      ball.castShadow = band.castShadow = true; band.rotation.x = Math.PI / 2; m.add(ball, band); m.userData.mat = mat;
    }
    m.visible = true; this.scene.add(m); return m;
  }
  // o, v: where it leaves the hand and how fast. auth: this copy decides who the burst tags (the host's, or solo)
  throw({ id, owner, team, color, o, v, fuse = NADE.fuse, auth }) {
    const m = this.mesh(); m.userData.mat.color.set(color); m.userData.mat.emissive.set(color); m.position.copy(o);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    const g = { id, owner, team, color: new THREE.Color(color), p: o.clone(), v: v.clone(), t: 0, fuse, auth, m, rest: false };
    this.list.push(g); return g;
  }
  // the same arc the update follows, without bouncing: used to check that a throw is not straight into a wall
  static pathClear(park, o, v, secs, a = new THREE.Vector3(), b = new THREE.Vector3()) {
    a.copy(o);
    for (let t = 0.06; t <= secs + 1e-6; t += 0.06) {
      b.set(o.x + v.x * t, o.y + v.y * t - 0.5 * NADE.gravity * t * t, o.z + v.z * t);
      if (park.blocked(a, b)) return false; a.copy(b);
    }
    return true;
  }
  update(dt, onBurst) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i]; g.t += dt;
      let left = dt;
      while (left > 1e-5) { const h = Math.min(left, 1 / 90); this.step(g, h); left -= h; }
      // spin along the way it rolls, and blink faster as the fuse runs down
      const sp = Math.hypot(g.v.x, g.v.z);
      if (sp > 0.05) { this.axis.set(g.v.z, 0, -g.v.x).normalize(); g.m.rotateOnWorldAxis(this.axis, sp * dt / NADE.size * 0.6); }
      g.m.position.copy(g.p);
      const rem = g.fuse - g.t, rate = rem < 0.5 ? 16 : rem < 1 ? 9 : 4;
      g.m.userData.mat.emissiveIntensity = 0.12 + 0.5 * Math.max(0, Math.sin(g.t * rate * Math.PI));
      if (g.t >= g.fuse) { this.list.splice(i, 1); this.free(g); onBurst && onBurst(g); }
    }
  }
  step(g, h) {
    const p = g.p, v = g.v, r = NADE.size;
    v.y -= NADE.gravity * h;
    const len = v.length() * h;
    if (len > 1e-6) {
      this.ray.set(p, this.tA.copy(v).normalize()); this.ray.far = len + r;
      const hit = this.ray.intersectObjects(this.park.hitMeshes, false)[0];
      if (hit) {
        const n = this.tB.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (n.dot(v) > 0) n.negate();
        const vn = v.dot(n); v.addScaledVector(n, -(1 + 0.38) * vn); // bounce off, losing most of the push
        v.multiplyScalar(0.82); // and a little to the scrape
        p.copy(hit.point).addScaledVector(n, r * 1.05);
        if (n.y > 0.7 && Math.abs(v.y) < 1.1) { v.y = 0; v.x *= Math.exp(-3 * h); v.z *= Math.exp(-3 * h); } // resting on a bunker top
        return;
      }
    }
    p.addScaledVector(v, h);
    if (p.y < r) { // the grass: a soft bounce, then it rolls to a stop
      p.y = r;
      if (v.y < 0) { v.y = -v.y * 0.26; v.x *= 0.45; v.z *= 0.45; if (v.y < 0.9) v.y = 0; }
      v.x *= Math.exp(-4.5 * h); v.z *= Math.exp(-4.5 * h);
    }
    const X = FIELD.hx + 0.4, Z = FIELD.hz + 0.4; // the net
    if (Math.abs(p.x) > X) { p.x = Math.sign(p.x) * X; v.x *= -0.3; }
    if (Math.abs(p.z) > Z) { p.z = Math.sign(p.z) * Z; v.z *= -0.3; }
  }
  free(g) { g.m.visible = false; this.scene.remove(g.m); this.pool.push(g.m); }
  clear() { for (const g of this.list) this.free(g); this.list.length = 0; }
}
