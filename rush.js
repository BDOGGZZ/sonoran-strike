// Tag rush: nobody sits out. Get tagged and you are back at your own end a few seconds later, inside a
// clear bubble that paint bounces off for a moment (it pops early if you shoot). Every tag scores a point
// for your team, and the first team to the goal wins. If time runs out on a tie, the next tag wins.
import * as THREE from 'three';

export const RUSH = { goal: 15, time: 180, back: 4, shield: 2.5 };

// the spawn bubble: a smooth see-through shell, brighter at its edges, in the team's color
const VERT = `
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform vec3 uC; uniform float uA;
varying vec3 vN; varying vec3 vV;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float a = (0.05 + 0.6 * pow(f, 2.6)) * uA;
  gl_FragColor = vec4(mix(uC, vec3(1.0), 0.25 * pow(f, 4.0)), a);
}`;

export class Shields {
  constructor(scene) {
    this.scene = scene; this.on = new Map();
    this.geo = new THREE.SphereGeometry(1, 64, 40);
  }
  // keeps every bubble where its player is, fades it out as the protection runs down, and counts the time
  update(dt, players, colorOf) {
    for (const P of players) {
      if (P.shieldT > 0) P.shieldT = Math.max(0, P.shieldT - dt);
      let m = this.on.get(P);
      const want = P.alive && P.shieldT > 0 && P.avatar && P.avatar.group.visible ? Math.min(1, P.shieldT / 0.6) : 0;
      if (!m && want > 0) {
        const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uC: { value: new THREE.Color(colorOf(P)) }, uA: { value: 0 } }, transparent: true, depthWrite: false });
        m = new THREE.Mesh(this.geo, mat); m.renderOrder = 5; m.k = 0; this.scene.add(m); this.on.set(P, m);
      }
      if (!m) continue;
      m.k += (want - m.k) * Math.min(1, dt * (want > m.k ? 10 : 14));
      if (m.k < 0.02 && want === 0) { this.drop(P); continue; }
      const crouch = P.crouch ? 0.8 : 1;
      m.position.set(P.rx ?? P.x, (P.ry ?? P.y ?? 0) + 0.9 * crouch + 0.02, P.rz ?? P.z);
      m.scale.set(0.66, 1.02 * crouch, 0.66).multiplyScalar(0.94 + 0.06 * m.k);
      m.material.uniforms.uA.value = m.k;
    }
    for (const P of [...this.on.keys()]) if (!players.includes(P)) this.drop(P);
  }
  // build the bubble's shader while the game loads, so the first one never stutters
  warm(on) {
    if (on) { this.w = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 } }, transparent: true, depthWrite: false })); this.w.position.y = -50; this.scene.add(this.w); }
    else if (this.w) { this.scene.remove(this.w); this.w = null; } // its material is kept (never disposed), which keeps the compiled shader around for every bubble after
  }
  drop(P) { const m = this.on.get(P); if (!m) return; this.scene.remove(m); m.material.dispose(); this.on.delete(P); }
  clear() { for (const P of [...this.on.keys()]) this.drop(P); }
}
