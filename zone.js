// Hold the zone: a painted ring around the middle bunker. While only one team has players standing in it,
// that team's meter fills; fill it all the way to win the round (tagging everyone still works too).
// This file draws the ring and keeps the meters; main.js runs the rules (the host decides, everyone shows it).
import * as THREE from 'three';
import { TEAM } from './park.js';

export const ZONE = { r: 4.2, hold: 13, maxY: 2.3 }; // radius (m), seconds of holding it alone to win, highest you can stand and still count
const C_RED = new THREE.Color(TEAM.red.css);
export const inZone = (P) => !!P && P.alive && (P.team === 'blue' || P.team === 'red') && Math.hypot(P.x, P.z) < ZONE.r && (P.y || 0) < ZONE.maxY;

export class Zone {
  constructor(scene) {
    this.p = { blue: 0, red: 0 }; this.owner = null; this.clock = 0; this.sendT = { blue: 0, red: 0 }; // owner: null, 'blue', 'red' or 'both' (contested)
    this.uPB = { value: 0 }; this.uPR = { value: 0 }; this.ownCol = new THREE.Color(0xf3f4f1);
    const g = this.group = new THREE.Group();
    const deco = (m, k) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k, depthWrite: false });
    const R = ZONE.r;

    // the boundary: a bold band in the holder's color with a thin ink line on each side, like the rest of the comic park
    const ink = new THREE.Mesh(new THREE.RingGeometry(R - 0.34, R + 0.04, 160).rotateX(-Math.PI / 2), deco(new THREE.MeshBasicMaterial({ color: 0x0b0d14, transparent: true, opacity: 0.85 }), 2));
    this.bandMat = deco(new THREE.MeshBasicMaterial({ color: 0xf3f4f1, transparent: true, opacity: 0.95 }), 4);
    const band = new THREE.Mesh(new THREE.RingGeometry(R - 0.3, R, 160).rotateX(-Math.PI / 2), this.bandMat);

    // just inside it, the two meters: each team fills its own half of the circle (blue on the blue end), out from the middle
    const meterMat = deco(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }), 4);
    const cB = new THREE.Color(TEAM.blue.css), cR = new THREE.Color(TEAM.red.css);
    meterMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uPB: this.uPB, uPR: this.uPR, uCB: { value: cB }, uCR: { value: cR } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ; uniform float uPB, uPR; uniform vec3 uCB, uCR;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float f = abs(atan(vXZ.x, vXZ.y)) / 1.5707963; // 0 at the blue end, 1 at the sides, 2 at the red end
          bool isB = f < 1.0; float u = isB ? f : 2.0 - f, p = isB ? uPB : uPR, e = fwidth(f) * 1.2;
          float on = 1.0 - smoothstep(p - e, p + e, u);
          float gap = smoothstep(0.0, e * 2.5, abs(f - 1.0)); // a hairline between the two halves
          diffuseColor.rgb = mix(vec3(1.0), isB ? uCB : uCR, on);
          diffuseColor.a = mix(0.3, 0.95, on) * gap;`);
    };
    const meter = new THREE.Mesh(new THREE.RingGeometry(R - 0.62, R - 0.42, 160).rotateX(-Math.PI / 2), meterMat);

    // a faint tint over the whole zone in the holder's color, and a low glow around the edge so you can see it from far off
    this.fillMat = deco(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 }), 2);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(R - 0.34, 128).rotateX(-Math.PI / 2), this.fillMat);
    const fade = document.createElement('canvas'); fade.width = 4; fade.height = 128;
    { const c = fade.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); }
    this.wallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: new THREE.CanvasTexture(fade), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.15, R - 0.15, 1.1, 128, 1, true).translate(0, 0.55, 0), this.wallMat);
    wall.renderOrder = 4;
    ink.position.y = 0.011; band.position.y = 0.013; meter.position.y = 0.013; fill.position.y = 0.009;
    g.add(fill, ink, band, meter, wall); scene.add(g);
    this.setShown(false);
  }
  setShown(on) { this.shown = on; this.group.visible = on; }
  reset() { this.p.blue = this.p.red = 0; this.owner = null; this.clock = 0; this.sendT.blue = 2 + Math.random() * 2; this.sendT.red = 2 + Math.random() * 2; } // sendT: for the bots, when each team sends its next player in
  // who is standing in it right now (host only): returns the team that just filled its meter, if any
  tick(dt, players) {
    this.clock += dt; let nb = 0, nr = 0;
    for (const P of players) if (inZone(P)) { if (P.team === 'blue') nb++; else nr++; }
    this.owner = nb && nr ? 'both' : nb ? 'blue' : nr ? 'red' : null;
    if (this.owner === 'blue' || this.owner === 'red') {
      const n = this.owner === 'blue' ? nb : nr; // a second player in it helps a little, more do not
      this.p[this.owner] = Math.min(1, this.p[this.owner] + dt / ZONE.hold * (n > 1 ? 1.25 : 1));
      if (this.p[this.owner] >= 1) return this.owner;
    }
    return null;
  }
  update(T) {
    if (!this.shown) return;
    this.uPB.value += (this.p.blue - this.uPB.value) * 0.25; this.uPR.value += (this.p.red - this.uPR.value) * 0.25; // glide between snapshots
    const o = this.owner, c = this.ownCol;
    if (o === 'blue' || o === 'red') c.set(TEAM[o].css);
    else if (o === 'both') c.set(TEAM.blue.css).lerp(C_RED, 0.5 + 0.5 * Math.sin(T * 7)); // contested: flicks between the two
    else c.set(0xf3f4f1);
    this.bandMat.color.copy(c); this.wallMat.color.copy(c);
    this.fillMat.color.copy(c); this.fillMat.opacity = o ? 0.1 : 0.0;
    this.wallMat.opacity = o ? 0.24 + 0.06 * Math.sin(T * 4) : 0.14;
  }
}
