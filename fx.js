// Visual effects: particles, tracers, glow texture.
import * as THREE from 'three';

export function makeGlowTexture() {
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(0.6, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

class Pool {
  constructor(scene, tex, max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.grow = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.baseA = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uScale: { value: innerHeight * 0.6 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); if(gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 3 : 2;
    scene.add(this.points); this.geo = g;
  }
  emit(p, vx, vy, vz, color, a, size, life, grow = 0, grav = 0, drag = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 4] = color.r; this.col[i * 4 + 1] = color.g; this.col[i * 4 + 2] = color.b; this.col[i * 4 + 3] = a; this.baseA[i] = a;
    this.size[i] = size; this.life[i] = this.maxLife[i] = life; this.grow[i] = grow; this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { // swap with last
        const j = --this.n;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.vel[i * 3 + k] = this.vel[j * 3 + k]; }
          for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[j * 4 + k];
          this.size[i] = this.size[j]; this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.grow[i] = this.grow[j];
          this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j]; this.baseA[i] = this.baseA[j];
        }
        continue;
      }
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] += this.grow[i] * dt;
      const t = this.life[i] / this.maxLife[i];
      this.col[i * 4 + 3] = this.baseA[i] * Math.min(1, t * 2.5);
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.geo.attributes.size.needsUpdate = true;
  }
}

const C = new THREE.Color();
export class Particles {
  constructor(scene, tex, quality) {
    const m = quality === 'low' ? 0.5 : 1;
    this.glow = new Pool(scene, tex, Math.floor(1200 * m), true);
    this.soft = new Pool(scene, tex, Math.floor(1500 * m), false);
    this.q = m;
  }
  update(dt) { this.glow.update(dt); this.soft.update(dt); }
  r(s) { return (Math.random() - 0.5) * 2 * s; }
  sparks(p, n, color = 0xffc070) {
    C.set(color);
    for (let i = 0; i < n * this.q; i++) this.glow.emit(p, this.r(6), this.r(6) + 2, this.r(6), C, 1, 0.08 + Math.random() * 0.06, 0.25 + Math.random() * 0.3, -0.1, 12, 1);
  }
  dust(p, n, count, color) {
    C.set(color);
    for (let i = 0; i < count * this.q; i++) {
      const s = 1.5 + Math.random() * 2;
      this.soft.emit(p, n.x * s + this.r(1), n.y * s + Math.random() * 1.5, n.z * s + this.r(1), C, 0.7, 0.25 + Math.random() * 0.3, 0.6 + Math.random() * 0.6, 1.2, 2, 2.5);
    }
    this.glow.emit(p, 0, 0, 0, C.set(0xffd0a0), 0.8, 0.25, 0.06);
  }
  explosion(p, scale = 1) {
    const q = this.q;
    for (let i = 0; i < 50 * q * scale; i++) { // fireball
      C.setHSL(0.06 + Math.random() * 0.05, 1, 0.5 + Math.random() * 0.2);
      const s = 4 + Math.random() * 8;
      const th = Math.random() * 6.28, ph = Math.acos(2 * Math.random() - 1);
      this.glow.emit(p, Math.sin(ph) * Math.cos(th) * s * scale, Math.cos(ph) * s * scale, Math.sin(ph) * Math.sin(th) * s * scale, C, 1, (0.8 + Math.random()) * scale, 0.35 + Math.random() * 0.4, 2.5 * scale, -1, 3);
    }
    for (let i = 0; i < 40 * q * scale; i++) this.glow.emit(p, this.r(18), this.r(14) + 6, this.r(18), C.set(0xffe0a0), 1, 0.1, 0.6 + Math.random() * 0.6, 0, 14, 0.5);
    for (let i = 0; i < 26 * q * scale; i++) { // smoke
      const g = 0.12 + Math.random() * 0.12; C.setRGB(g, g * 0.95, g * 0.9);
      this.soft.emit(p, this.r(3), Math.random() * 3 + 1, this.r(3), C, 0.75, (1.2 + Math.random()) * scale, 1.8 + Math.random() * 1.5, 2.2 * scale, -0.6, 1);
    }
  }
  smoke(p) { const g = 0.15; C.setRGB(g, g, g); this.soft.emit(p, this.r(0.5), 1.5, this.r(0.5), C, 0.6, 0.5, 1.2, 1.5, -0.5, 0.5); }
}

export class Tracers {
  constructor(scene) {
    this.scene = scene; this.list = [];
    this.geo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true); this.geo.rotateX(Math.PI / 2); this.geo.translate(0, 0, 0.5);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffd090, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  }
  add(a, b) {
    const m = new THREE.Mesh(this.geo, this.mat.clone());
    m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b));
    m.userData.life = 0.06; this.scene.add(m); this.list.push(m);
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i]; m.userData.life -= dt; m.material.opacity = Math.max(0, m.userData.life / 0.06) * 0.9;
      if (m.userData.life <= 0) { this.scene.remove(m); m.material.dispose(); this.list.splice(i, 1); }
    }
  }
}
