// Jetpack exhaust: round comic puffs that pop out of the nozzles, drift, swell a little and shrink away.
// They are plain solid shapes (the ink pass outlines them), not see-through smoke, so they stay clean and cheap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

// one puff is a little cartoon cloud: three soft balls pressed together, turned a different way each time
function cloudGeo(w, h) {
  const parts = [[0, 0, 0, 1], [0.62, 0.18, 0.12, 0.72], [-0.55, 0.12, -0.18, 0.78], [0.05, 0.5, -0.1, 0.62]].map(([x, y, z, r]) => {
    const g = new THREE.SphereGeometry(r, w, h); g.deleteAttribute('uv'); return g.translate(x, y, z);
  });
  const g = mergeGeometries(parts); g.translate(0, -0.15, 0); return g;
}

const WHITE = new THREE.Color(1, 1, 1);
export class Puffs {
  constructor(scene, quality) {
    this.max = quality === 'low' ? 90 : 220; this.list = [];
    const seg = quality === 'high' ? [20, 14] : [14, 10];
    this.mesh = new THREE.InstancedMesh(cloudGeo(seg[0], seg[1]), new THREE.MeshStandardMaterial({ color: 0xeceef1, roughness: 1, metalness: 0 }), this.max);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.s = new THREE.Vector3();
  }
  emit(p, vx, vy, vz, size = 0.16, life = 0.7, color = null) {
    if (this.list.length >= this.max) this.list.shift();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28));
    this.list.push({ p: p.clone(), v: new THREE.Vector3(vx, vy, vz), q, c: color ? color.clone() : WHITE, age: 0, life: life * (0.8 + Math.random() * 0.4), s: size * 0.75 * (0.8 + Math.random() * 0.4) });
  }
  clear() { this.list.length = 0; this.mesh.count = 0; }
  update(dt) {
    let n = 0; const drag = Math.exp(-3.2 * dt);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i]; f.age += dt; if (f.age >= f.life) { this.list.splice(i, 1); continue; }
      f.v.multiplyScalar(drag); f.v.y += 0.9 * dt; f.p.addScaledVector(f.v, dt);
      if (f.p.y < f.s * 0.5) { f.p.y = f.s * 0.5; f.v.y = Math.abs(f.v.y) * 0.2; } // roll along the grass, never sink into it
    }
    for (const f of this.list) {
      const t = f.age / f.life, k = f.s * (0.45 + 0.9 * t) * (1 - t * t); // swell, then shrink smoothly to nothing
      this.s.set(k, k, k); this.m.compose(f.p, f.q, this.s); this.mesh.setColorAt(n, f.c); this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
