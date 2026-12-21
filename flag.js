// Center flag: one flag waits on the middle bunker. Grab it and carry it to the ring behind the other
// team's start line to win the round. Get tagged while carrying it and it drops where you fell.
// This file draws the flag and the two rings; main.js runs the rules (the host decides, everyone shows it).
import * as THREE from 'three';
import { FIELD, TEAM } from './park.js';

export const HOME = { x: 0, z: 0 };
const RING_Z = FIELD.hz - 1.1;
export const ringOf = (team) => ({ x: 0, z: team === 'blue' ? RING_Z : -RING_Z }); // each team's own end: the other team scores here
export const enemyOf = (t) => (t === 'blue' ? 'red' : 'blue');
export const RING_R = 1.55;

function clothTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 170; const c = cv.getContext('2d');
  c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 256, 170);
  c.beginPath(); // a bold white star, inked like everything else in the park
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 25 : 58; c.lineTo(132 + Math.cos(a) * r, 90 + Math.sin(a) * r); }
  c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = '#0b0d14'; c.stroke();
  c.lineWidth = 12; c.strokeRect(6, 6, 244, 158);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Flag {
  constructor(scene, park, quality) {
    this.park = park; this.uT = { value: 0 };
    const seg = quality === 'low' ? 16 : 28;
    this.clock = 0; this.dropT = 0; // seconds, for the bots: how long the flag has been lying there
    this.holder = null; this.x = HOME.x; this.z = HOME.z; this.homeY = park.floorAt(HOME.x, HOME.z, 1.2, 0.05); // on the middle bunker, not the sky deck floating above it this.y = this.homeY; this.home = true;

    // the flag: a dark pole with a gold knob, and a cloth that ripples in the wind (pinned at the pole)
    const g = this.model = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: 0.5, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 2.3, seg).translate(0, 1.15, 0), metal);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, seg, seg / 2).translate(0, 2.33, 0), new THREE.MeshStandardMaterial({ color: 0xffd21f, metalness: 0.3, roughness: 0.35 }));
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.06, seg).translate(0, 0.03, 0), metal);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.66, 24, 6).translate(0.5, 0, 0), new THREE.MeshStandardMaterial({ map: clothTexture(), side: THREE.DoubleSide, roughness: 0.85 }));
    cloth.position.set(0.03, 1.93, 0);
    cloth.material.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.uT;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float fk = position.x, fw = position.x * 6.0 - uT * 5.0;
          float fdz = 0.07 * (sin(fw) + fk * 6.0 * cos(fw)); // the slope of the ripple, so the light follows it
          objectNormal = normalize(vec3(-fdz, 0.0, 1.0));`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.z += sin(fw) * 0.07 * fk;
          transformed.y += sin(fw * 0.7 + 1.0) * 0.02 * fk - 0.05 * fk * fk;`);
    };
    for (const m of [pole, knob, cloth]) m.castShadow = true;
    g.add(pole, knob, foot, cloth); this.foot = foot;
    scene.add(g);

    // a painted ring with a soft column of light at each end: where the other team has to bring the flag
    this.rings = new THREE.Group();
    const col = (t) => new THREE.Color(TEAM[t].css);
    const fade = document.createElement('canvas'); fade.width = 4; fade.height = 128; { const c = fade.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); }
    const fadeTex = new THREE.CanvasTexture(fade);
    for (const t of ['blue', 'red']) {
      const p = ringOf(t), grp = new THREE.Group(); grp.position.set(p.x, 0, p.z);
      const paint = new THREE.MeshStandardMaterial({ color: col(t), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(RING_R - 0.16, RING_R, 96).rotateX(-Math.PI / 2), paint); ring.position.y = 0.012; ring.receiveShadow = true;
      const fill = new THREE.Mesh(new THREE.CircleGeometry(RING_R - 0.16, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col(t), transparent: true, opacity: 0.18, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      fill.position.y = 0.01;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(RING_R - 0.1, RING_R - 0.1, 3.2, 64, 1, true).translate(0, 1.6, 0),
        new THREE.MeshBasicMaterial({ color: col(t), alphaMap: fadeTex, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      beam.renderOrder = 4;
      grp.add(ring, fill, beam); this.rings.add(grp);
    }
    scene.add(this.rings);
    this.setShown(false);
  }
  setShown(on) { this.shown = on; this.model.visible = on; this.rings.visible = on; }
  reset() { this.homeY = this.park.floorAt(HOME.x, HOME.z, 1.2, 0.05); this.holder = null; this.x = HOME.x; this.z = HOME.z; this.y = this.homeY; this.home = true; } // the field may have been laid out again
  take(P) { this.holder = P; this.home = false; }
  drop(x, y, z) { this.holder = null; this.home = false; this.x = x; this.y = y; this.z = z; this.dropT = this.clock; }
  // how close you have to be to grab it: from beside the middle bunker, or right next to it on the grass
  reach() { return this.home ? 2.1 : 1.2; }
  update(T, me) {
    this.uT.value = T; this.clock = T;
    if (!this.shown) return;
    const g = this.model, H = this.holder;
    if (H) {
      // worn on the carrier's back, leaning a little, the cloth trailing behind them
      g.visible = H !== me; this.foot.visible = false;
      const yaw = H.ryaw ?? H.yaw, bx = Math.sin(yaw), bz = Math.cos(yaw);
      g.position.set((H.rx ?? H.x) + bx * 0.26, (H.ry ?? H.y ?? 0) + (H.crouch ? 0.32 : 0.55), (H.rz ?? H.z) + bz * 0.26);
      g.rotation.set(0, yaw - Math.PI / 2 + 0.8, -0.12); g.scale.setScalar(0.72); // angled off to one side so you see it from behind too
      this.x = H.x; this.z = H.z;
    } else {
      g.visible = true; this.foot.visible = true;
      g.position.set(this.x, this.y, this.z); g.rotation.set(0, 0.6, 0); g.scale.setScalar(1);
    }
  }
}
