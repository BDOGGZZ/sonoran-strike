// Neighborhood map: the blocks around 3301 W Paradise Dr, Phoenix AZ 85029.
// House and arterial road positions come from geocoded coordinates; local streets follow the
// Phoenix address grid; individual neighbor houses are generated to match typical lots there.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const HOME = { lat: 33.5946864, lon: -112.1299348, address: '3301 W Paradise Dr', city: 'Phoenix, AZ 85029' };

// Real arterial roads (from geocoded intersections)
const ARTERIALS = [
  { name: 'W Cactus Rd', axis: 'x', lat: 33.59638 },
  { name: 'W Thunderbird Rd', axis: 'x', lat: 33.6111 },
  { name: 'W Peoria Ave', axis: 'x', lat: 33.58191 },
  { name: 'N 35th Ave', axis: 'z', lon: -112.13398 },
  { name: 'N 27th Ave', axis: 'z', lon: -112.1170 },
  { name: 'N 43rd Ave', axis: 'z', lon: -112.15153 },
];
const PARADISE_LAT = 33.59453; // street centerline just south of the house

function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }

let NOISE = null;
function noiseTex() {
  if (NOISE) return NOISE;
  const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s; const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  const h = (x, y) => { let k = (x % s) * 374761393 + (y % s) * 668265263; k = (k ^ (k >>> 13)) * 1274126177; return ((k ^ (k >>> 16)) >>> 0) / 4294967295; };
  const vn = (x, y, f) => { const fx = x / s * f, fy = y / s * f, xi = Math.floor(fx), yi = Math.floor(fy), u = fx - xi, v = fy - yi;
    const H = (a, b) => h(((a % f) + f) % f * 7, ((b % f) + f) % f * 13); const a = H(xi, yi), b = H(xi + 1, yi), c = H(xi, yi + 1), d = H(xi + 1, yi + 1);
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const v = 0.45 * vn(x, y, 8) + 0.3 * vn(x, y, 32) + 0.25 * Math.random();
    const i = (y * s + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.floor(v * 255); img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  NOISE = new THREE.CanvasTexture(cv); NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping;
  return NOISE;
}
// Adds world-space (triplanar) grain and optional roof tile rows to a material, so stretched boxes still look textured.
function surface(mat, { scale = 0.5, strength = 0.35, tiles = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noiseTex() }; sh.uniforms.uScale = { value: scale }; sh.uniforms.uStr = { value: strength };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn = mat3(instanceMatrix) * wn;
        #endif
        vWP = (modelMatrix * wp4).xyz; vWN = normalize(mat3(modelMatrix) * wn);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise; uniform float uScale, uStr;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw = abs(vWN); bw /= (bw.x + bw.y + bw.z + 1e-4);
        float nz = texture2D(uNoise, vWP.zy * uScale).r * bw.x + texture2D(uNoise, vWP.xz * uScale).r * bw.y + texture2D(uNoise, vWP.xy * uScale).r * bw.z;
        float nz2 = texture2D(uNoise, vWP.xz * uScale * 0.13 + vWP.y * 0.05).r;
        diffuseColor.rgb *= mix(1.0, (nz * 0.7 + nz2 * 0.6) * 1.25, uStr);
        ${tiles ? 'float row = fract(vWP.y * 3.2 + floor(vWP.x * 0.9 + vWP.z * 0.9) * 0.0); diffuseColor.rgb *= 0.78 + 0.22 * smoothstep(0.0, 0.18, row); float col2 = fract((vWP.x + vWP.z) * 2.2 + floor(vWP.y * 3.2) * 0.5); diffuseColor.rgb *= 0.92 + 0.08 * smoothstep(0.0, 0.1, col2);' : ''}
      `);
  };
  return mat;
}

export function textSprite(text, { size = 48, color = '#fff', bg = 'rgba(0,0,0,.55)', scale = 1 } = {}) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + size, h = Math.ceil(size * 1.5);
  cv.width = w; cv.height = h;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.fillStyle = bg; const r = h / 2.5;
  ctx.beginPath(); ctx.roundRect(0, 0, w, h, r); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  s.scale.set(w / h * 0.5 * scale, 0.5 * scale, 1); s.renderOrder = 5;
  return s;
}

// Batches many boxes / shapes into instanced meshes with per-instance colors.
class Batch {
  constructor(geo, mat) { this.geo = geo; this.mat = mat; this.items = []; }
  add(x, y, z, sx, sy, sz, ry = 0, color = 0xffffff) { this.items.push([x, y, z, sx, sy, sz, ry, color]); }
  build(scene, { cast = true, receive = true } = {}) {
    if (!this.items.length) return null;
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.items.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    this.items.forEach((it, i) => {
      e.set(0, it[6], 0); q.setFromEuler(e); p.set(it[0], it[1], it[2]); s.set(it[3], it[4], it[5]);
      m.compose(p, q, s); im.setMatrixAt(i, m); im.setColorAt(i, c.set(it[7]));
    });
    im.castShadow = cast; im.receiveShadow = receive; im.frustumCulled = false;
    scene.add(im); return im;
  }
}

// ---------------- people ----------------
const PEOPLE = [
  { name: 'Justin', H: 1.82, skin: 0xe6b494, hair: 0x5b3b22, hairStyle: 'short', beard: true, shirt: 0x2c3e66, pants: 0xb39a6c, shoes: 0x55585c, shorts: true, spot: 'garage',
    lines: ['Hey! Glad you made it. Raiders have been creeping around the whole block.', 'Stay off Cactus Road when a wave hits, it is wide open out there.', 'Here, grab some ammo from the garage. Go get them.'], reward: 'ammo' },
  { name: 'Meg', H: 1.67, skin: 0xeec2a2, hair: 0x8a5a2e, hairStyle: 'long', shirt: 0x3a8f8a, pants: 0x3b4f75, shoes: 0xe8e8e8, spot: 'porch',
    lines: ['Oh good, you are okay! Come here, let me patch you up.', 'Remember to drink water out there, it is Phoenix.', 'Dinner is at six. Try not to get shot before then.'], reward: 'health' },
  { name: 'Judah', H: 1.76, skin: 0xe9bb9a, hair: 0x4a3220, hairStyle: 'messy', shirt: 0x8c2a2a, pants: 0x1e1e22, shoes: 0xf2f2f2, hoodie: true, spot: 'hoop',
    lines: ['Yo. Want to play HORSE after this wave?', 'Tip: the heavies in the dark armor fire in bursts of three. Duck behind a house.', 'Walls and houses stop their bullets. Use the block walls for cover. Aim for the head.'], reward: 'tip' },
  { name: 'Cohen', H: 1.40, skin: 0xefc6a6, hair: 0x8a6236, hairStyle: 'cap', cap: 0x2b6cc4, shirt: 0xe07b2a, pants: 0x6f737a, shoes: 0x2a2a2a, shorts: true, spot: 'yard',
    lines: ['Did you see that? You got him from like a mile away!', 'I found a secret: if you sprint and jump you go way farther.', 'When I grow up I am going to be a park ranger at the Grand Canyon.'], reward: 'points' },
];

export function makePerson(p) {
  const g = new THREE.Group(), H = p.H;
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = M(p.skin, 0.6), shirt = M(p.shirt), pants = M(p.pants), shoes = M(p.shoes, 0.6), hair = M(p.hair, 0.9);
  const legH = H * 0.46, torsoH = H * 0.3, headR = H * 0.068, w = H * 0.24;
  const box = (sx, sy, sz, mat) => { const m = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 3, Math.min(sx, sy, sz) * 0.42), mat); m.castShadow = true; return m; };
  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * w * 0.24, legH, 0); g.add(pivot);
    const upper = box(w * 0.4, legH * (p.shorts ? 0.42 : 0.95), w * 0.42, pants); upper.position.y = -legH * (p.shorts ? 0.21 : 0.475); pivot.add(upper);
    if (p.shorts) { const shin = box(w * 0.3, legH * 0.53, w * 0.3, skin); shin.position.y = -legH * 0.7; pivot.add(shin); }
    const shoe = box(w * 0.38, H * 0.04, w * 0.62, shoes); shoe.position.set(0, -legH + H * 0.02, w * 0.1); pivot.add(shoe);
    legs.push(pivot);
  }
  const torso = box(w, torsoH, w * 0.55, shirt); torso.position.y = legH + torsoH / 2; g.add(torso);
  if (p.hoodie) { const hood = box(w * 0.8, torsoH * 0.25, w * 0.35, shirt); hood.position.set(0, legH + torsoH * 0.95, -w * 0.3); g.add(hood); }
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * (w / 2 + w * 0.13), legH + torsoH * 0.92, 0); g.add(pivot);
    const sleeve = box(w * 0.26, torsoH * (p.hoodie ? 0.9 : 0.4), w * 0.28, shirt); sleeve.position.y = -torsoH * (p.hoodie ? 0.45 : 0.2); pivot.add(sleeve);
    if (!p.hoodie) { const fore = box(w * 0.22, torsoH * 0.55, w * 0.24, skin); fore.position.y = -torsoH * 0.66; pivot.add(fore); }
    const hand = box(w * 0.22, w * 0.22, w * 0.22, skin); hand.position.y = -torsoH * 1.0; pivot.add(hand);
    arms.push(pivot);
  }
  const neck = box(w * 0.25, H * 0.03, w * 0.25, skin); neck.position.y = legH + torsoH + H * 0.015; g.add(neck);
  const headG = new THREE.Group(); headG.position.y = legH + torsoH + H * 0.03 + headR; g.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 16, 12), skin); head.scale.set(0.9, 1.08, 0.95); head.castShadow = true; headG.add(head);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.11, 6, 4), eyeM); eye.position.set(s * headR * 0.33, headR * 0.12, headR * 0.86); headG.add(eye); }
  const nose = box(headR * 0.18, headR * 0.3, headR * 0.2, skin); nose.position.set(0, -headR * 0.05, headR * 0.92); headG.add(nose);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.06, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), p.cap ? M(p.cap) : hair);
  cap.position.y = headR * 0.12; cap.castShadow = true; headG.add(cap);
  if (p.cap) { const brim = box(headR * 1.5, headR * 0.06, headR * 0.9, M(p.cap)); brim.position.set(0, headR * 0.35, headR * 0.9); headG.add(brim); }
  if (p.hairStyle === 'long') { const back = box(headR * 1.9, headR * 2.4, headR * 0.6, hair); back.position.set(0, -headR * 0.6, -headR * 0.7); headG.add(back); }
  if (p.hairStyle === 'messy') { for (let i = 0; i < 6; i++) { const tuft = box(headR * 0.5, headR * 0.35, headR * 0.5, hair); tuft.position.set((i % 3 - 1) * headR * 0.5, headR * 0.95, (Math.floor(i / 3) - 0.5) * headR * 0.6); tuft.rotation.set(Math.random() * 0.5, Math.random(), 0); headG.add(tuft); } }
  if (p.beard) { const beard = box(headR * 1.5, headR * 0.7, headR * 0.5, M(0x4a3020, 1)); beard.position.set(0, -headR * 0.62, headR * 0.6); headG.add(beard); }
  let label = null;
  if (!p.noLabel) { label = textSprite(p.name, { size: 44, scale: 0.55 }); label.position.y = H + 0.3; g.add(label); }
  const mats = [skin, shirt, pants, shoes, hair];
  return { group: g, legs, arms, headG, label, mats };
}

class NPC {
  constructor(def, home) {
    Object.assign(this, makePerson(def)); this.def = def; this.name = def.name;
    this.home = home.clone(); this.target = home.clone(); this.walkT = 0; this.line = 0; this.rewardWave = -1; this.talkT = 0; this.t = Math.random() * 10;
    this.group.position.copy(home); this.group.rotation.order = 'YXZ';
    this.hp = 100; this.down = false; this.downT = 0;
  }
  hitSpheres() {
    const p = this.group.position, H = this.def.H;
    return [
      { x: p.x, y: p.y + H * 0.92, z: p.z, r: 0.18, mult: 2.5 },
      { x: p.x, y: p.y + H * 0.62, z: p.z, r: 0.34, mult: 1 },
      { x: p.x, y: p.y + H * 0.28, z: p.z, r: 0.28, mult: 0.75 },
    ];
  }
  hurt(dmg) { if (this.down) return false; this.hp -= dmg; this.talkT = 0; if (this.hp <= 0) { this.down = true; this.downT = 0; this.hp = 0; return true; } return false; }
  update(dt, world, player) {
    this.t += dt; const p = this.group.position;
    if (this.down) {
      this.downT += dt;
      this.group.rotation.x = -Math.min(Math.PI / 2, this.downT * this.downT * 6);
      if (this.label) this.label.visible = false; if (this.ball) this.ball.visible = false;
      if (this.downT > 20) { this.down = false; this.hp = 100; this.group.rotation.x = 0; this.group.position.copy(this.home); }
      return;
    }
    const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
    this.talkT = Math.max(0, this.talkT - dt);
    let moving = false;
    if (this.def.spot === 'yard' && d > 4 && this.talkT <= 0) { // Cohen runs around the front yard
      const tx = this.target.x - p.x, tz = this.target.z - p.z, td = Math.hypot(tx, tz);
      if (td < 0.3) { this.target.set(this.home.x + (Math.random() - 0.5) * 12, 0, this.home.z + (Math.random() - 0.5) * 6); }
      else { const sp = 2.2 * dt; p.x += tx / td * sp; p.z += tz / td * sp; this.group.rotation.y = Math.atan2(tx, tz); moving = true; }
    }
    p.y = world.heightAt(p.x, p.z);
    if (d < 8 && !moving) { // turn to face the player
      const want = Math.atan2(dx, dz); let diff = want - this.group.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.group.rotation.y += diff * Math.min(1, dt * 4);
    }
    // animation
    if (moving) { this.walkT += dt * 9; } else this.walkT *= 0.85;
    const sw = Math.sin(this.walkT) * (moving ? 0.6 : 0);
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    this.arms[0].rotation.x = -sw * 0.8; this.arms[1].rotation.x = sw * 0.8;
    if (this.def.spot === 'hoop' && !moving && this.talkT <= 0) this.arms[1].rotation.x = -1.2 + Math.abs(Math.sin(this.t * 4)) * 0.6; // dribbling
    if (this.talkT > 0) this.arms[0].rotation.x = -0.4 + Math.sin(this.t * 6) * 0.25; // gesturing
    this.headG.rotation.y = Math.sin(this.t * 0.7) * 0.15;
    this.group.position.y += Math.sin(this.t * 2) * 0.004;
    this.label.visible = d < 30;
    if (this.ball) { this.ball.position.y = 0.15 + Math.abs(Math.sin(this.t * 4)) * 0.75; this.ball.visible = this.talkT <= 0; }
  }
}

// ---------------- the neighborhood ----------------
export class Neighborhood {
  constructor(world, scene, quality) {
    this.world = world; this.scene = scene; this.q = quality;
    this.boxes = []; this.npcs = []; this.movers = [];
    const h = world.latLonToWorld(HOME.lat, HOME.lon); this.hx = h.x; this.hz = h.z;
    this.play = { minx: this.hx - 210, maxx: this.hx + 210, minz: this.hz - 210, maxz: this.hz + 210 };
  }
  L(x, z) { return { x: this.hx + x, z: this.hz + z }; } // local meters -> world
  y(x, z) { return this.world.heightAt(x, z); }

  build() {
    const w = this.world, r = rnd(85029);
    const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
    const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.5, 0);
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
    const B = {
      wall: new Batch(unit, surface(std({}), { scale: 0.6, strength: 0.4 })), roof: new Batch(roofGeo, surface(std({ roughness: 0.75, flatShading: true }), { scale: 0.8, strength: 0.3, tiles: true })),
      trim: new Batch(unit, std({ roughness: 0.6 })), glass: new Batch(unit, std({ color: 0x223040, roughness: 0.35, metalness: 0.2 })),
      concrete: new Batch(unit, surface(std({ roughness: 0.95 }), { scale: 0.7, strength: 0.35 })), block: new Batch(unit, surface(std({ roughness: 1 }), { scale: 1.6, strength: 0.5 })),
      yard: new Batch(unit, surface(std({ roughness: 1 }), { scale: 1.2, strength: 0.6 })),
      water: new Batch(unit, new THREE.MeshStandardMaterial({ color: 0x3fb6d8, roughness: 0.08, metalness: 0.1, emissive: 0x0a3a50, emissiveIntensity: 0.4 })),
      trunk: new Batch(new THREE.CylinderGeometry(0.22, 0.32, 1, 6).translate(0, 0.5, 0), std({ color: 0x7a644a })),
      frond: new Batch(new THREE.ConeGeometry(1, 1, 7, 1, true).rotateX(Math.PI).translate(0, 0.5, 0), std({ side: THREE.DoubleSide, flatShading: true })),
      blob: new Batch(new THREE.IcosahedronGeometry(1, 1), std({ flatShading: true })),
      car: new Batch(unit, new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.45 })),
    };
    this.B = B;
    const asphalt = this.asphaltMat();
    const add = (b, x, z, sx, sy, sz, ry, c, yOff = 0) => b.add(x, this.y(x, z) + yOff, z, sx, sy, sz, ry, c);

    // ---- arterial roads across the whole map ----
    const half = w.half;
    this.roadRects = [];
    for (const a of ARTERIALS) {
      const p = a.axis === 'x' ? w.latLonToWorld(a.lat, HOME.lon) : w.latLonToWorld(HOME.lat, a.lon);
      if (a.axis === 'x' && Math.abs(p.z) > half) continue; if (a.axis === 'z' && Math.abs(p.x) > half) continue;
      this.road(a.axis, a.axis === 'x' ? p.z : p.x, -half, half, 30, asphalt, true);
      if (a.name === 'W Cactus Rd' || a.name === 'N 35th Ave') a.local = true;
      a.pos = a.axis === 'x' ? p.z : p.x;
    }
    // ---- local streets (Phoenix address grid around the house) ----
    const par = w.latLonToWorld(PARADISE_LAT, HOME.lon).z;
    const cactus = ARTERIALS[0].pos, ave35 = ARTERIALS[3].pos;
    const ew = [par, par - 102, par + 108];                   // W Paradise Dr and its neighbor streets
    const ns = [-112.13182, -112.12966, -112.12750].map(lon => w.latLonToWorld(HOME.lat, lon).x); // ~34th, 33rd, 32nd Ave grid lines
    const ext = 260;
    for (const z of ew) this.road('x', z, this.hx - ext, this.hx + ext, 10, asphalt, false);
    for (const x of ns) this.road('z', x, cactus + 14, this.hz + ext, 10, asphalt, false);
    this.ew = ew; this.ns = ns; this.par = par;

    // ---- subdivision wall along Cactus Rd ----
    for (let x = this.hx - ext; x < this.hx + ext; x += 6) {
      if (ns.some(n => Math.abs(n - x - 3) < 8)) continue;
      add(B.block, x + 3, cactus + 16.5, 6, 1.9, 0.25, 0, 0xc9b9a0);
    }

    // ---- houses on local streets ----
    const stucco = [0xd8c4a4, 0xcdb593, 0xe3d3b8, 0xc8b08c, 0xd9cbb5, 0xbfa684, 0xe0cfa8, 0xcfc2ad];
    const roofs = [0x9a4a2c, 0x7d3f28, 0x6b5a4c, 0x8a7a66, 0x5a5550, 0xa0583a];
    const carCols = [0xf2f2f2, 0x1c1c1e, 0x8a8d91, 0x9a1f1f, 0x1f3f7a, 0xc9c9c9, 0x3a4a3a];
    this.lots = [];
    for (const zs of ew) for (const side of [-1, 1]) {
      for (let x = this.hx - ext + 10; x < this.hx + ext - 10; x += 21) {
        if (ns.some(n => Math.abs(n - x) < 15)) continue;
        if (Math.abs(x - ave35) < 25) continue;
        const front = zs + side * 5;
        if (side < 0 && front - 48 < cactus + 17) continue; // keep clear of the Cactus wall
        const isHome = zs === par && side < 0 && Math.abs(x - this.hx) < 10.5;
        const hw = isHome ? 15 : 12 + r() * 3.5, hd = isHome ? 13 : 11 + r() * 2.5;
        const cx = isHome ? this.hx : x, cz = isHome ? this.hz : front + side * (6 + hd / 2);
        const face = side < 0 ? 0 : Math.PI; // rotation so the front faces the street
        this.house(cx, cz, hw, hd, side, isHome ? 0xd6bf98 : pick(r, stucco), isHome ? 0x9a4a2c : pick(r, roofs), r, isHome);
        // driveway & car
        const gx = cx + (isHome ? -hw / 2 + 3.2 : (r() < 0.5 ? -1 : 1) * (hw / 2 - 3.2));
        const dz0 = cz - side * hd / 2, dz1 = front;
        add(B.concrete, gx, (dz0 + dz1) / 2, 5.6, 0.12, Math.abs(dz1 - dz0), 0, 0xbab3a6, -0.02);
        if (isHome || r() < 0.55) this.carAt(gx, (dz0 + dz1) / 2 + side * 0.5, face, isHome ? 0xf2f2f2 : pick(r, carCols), isHome);
        // back yard: block wall and maybe a pool
        const back = front + side * 46, lx0 = x - 10.5, lx1 = x + 10.5;
        add(B.block, x, back, 21, 1.8, 0.2, 0, 0xb8ab97);
        for (const sx of [lx0, lx1]) add(B.block, sx, (cz + side * hd / 2 + back) / 2, 0.2, 1.8, Math.abs(back - (cz + side * hd / 2)), 0, 0xb8ab97);
        this.boxes.push({ minx: x - 10.5, maxx: x + 10.5, minz: Math.min(back, back) - 0.15, maxz: back + 0.15, h: 1.8 });
        for (const sx of [lx0, lx1]) { const z0 = cz + side * hd / 2; this.boxes.push({ minx: sx - 0.15, maxx: sx + 0.15, minz: Math.min(z0, back), maxz: Math.max(z0, back), h: 1.8 }); }
        if (isHome || r() < 0.4) { const pz = (cz + side * hd / 2 + back) / 2; add(B.concrete, x, pz, 9, 0.1, 6.5, 0, 0xd8d2c4, -0.02); add(B.water, x, pz, 7, 0.12, 4.5, 0, 0xffffff, 0); }
        { const yz0 = front, yz1 = cz - side * hd / 2, yc = isHome ? 0x7a9a3e : (r() < 0.3 ? pick(r, [0x6f8f3a, 0x7a9a42]) : pick(r, [0xb9a57f, 0xa8946e, 0xc2ae88, 0x9c8a6a]));
          add(B.yard, x, (yz0 + yz1) / 2, 21, 0.06, Math.abs(yz1 - yz0), 0, yc, 0.02);
          const by0 = cz + side * hd / 2, by1 = back; add(B.yard, x, (by0 + by1) / 2, 20.6, 0.05, Math.abs(by1 - by0), 0, pick(r, [0xb9a57f, 0x7a9a42, 0xa8946e]), 0.02); }
        // front yard plants
        if (r() < 0.6) this.palm(x + (r() - 0.5) * 12, front - side * 2.5, 7 + r() * 6, r);
        for (let k = 0; k < 3; k++) add(B.blob, x + (r() - 0.5) * 16, front - side * (1 + r() * 3), 0.6 + r() * 0.5, 0.5 + r() * 0.4, 0.6 + r() * 0.5, r() * 6, pick(r, [0x6c7a3a, 0x5a6a30, 0x8a8a4a]), 0.3);
        if (r() < 0.35) { const tx = x + (r() - 0.5) * 14, tz = back - side * 6; add(B.trunk, tx, tz, 1, 2.2, 1, 0, 0xffffff); add(B.blob, tx, tz, 3, 2.2, 3, r() * 6, pick(r, [0x7a8a3c, 0x6a7a34]), 3.4); }
        this.lots.push({ x, front, back, cx, cz, hw, hd, side, isHome, gx });
      }
    }
    // street lights along Cactus
    for (let x = this.hx - ext; x < this.hx + ext; x += 45) { add(B.trim, x, cactus + 15, 0.18, 8, 0.18, 0, 0x6b6e72); add(B.trim, x, cactus + 13.8, 0.25, 0.2, 2.5, 0, 0x6b6e72, 8); }

    // ---- the family house extras ----
    this.homeExtras(asphalt);
    // ---- city beyond the play area ----
    this.city(r, stucco, roofs);
    // ---- moving traffic on Cactus Rd ----
    this.traffic(cactus, carCols, r);

    // build all batches
    for (const k in B) B[k].build(this.scene, { cast: this.q !== 'low' && k !== 'water' && k !== 'concrete', receive: true });
    this.buildMap();
  }

  asphaltMat() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const ctx = cv.getContext('2d');
    ctx.fillStyle = '#3a3b3d'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2500; i++) { const g = 40 + Math.random() * 40; ctx.fillStyle = `rgb(${g},${g},${g + 2})`; ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }

  road(axis, pos, from, to, width, mat, arterial) {
    const len = to - from, segs = Math.max(2, Math.ceil(len / 8));
    const geo = new THREE.PlaneGeometry(axis === 'x' ? len : width, axis === 'x' ? width : len, axis === 'x' ? segs : 1, axis === 'x' ? 1 : segs);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i);
      if (axis === 'x') { x += (from + to) / 2; z += pos; } else { x += pos; z += (from + to) / 2; }
      p.setXYZ(i, x, this.y(x, z) + (arterial ? 0.08 : 0.1), z);
      uv.setXY(i, x / 6, z / 6);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.scene.add(m);
    this.roadRects.push({ axis, pos, from, to, width, arterial });
    // curbs/sidewalks and lane lines
    const B = this.B, step = 10;
    for (let s = from; s < to; s += step) {
      const c = s + step / 2;
      for (const side of [-1, 1]) {
        const off = pos + side * (width / 2 + 1);
        const [x, z] = axis === 'x' ? [c, off] : [off, c];
        B.concrete.add(x, this.y(x, z) - 0.05, z, axis === 'x' ? step : 2, 0.2, axis === 'x' ? 2 : step, 0, 0xc9c3b6);
      }
      if (arterial && Math.floor(s / step) % 2 === 0) {
        for (const lo of [-0.15, 0.15]) {
          const [x, z] = axis === 'x' ? [c, pos + lo] : [pos + lo, c];
          B.trim.add(x, this.y(x, z) + 0.1, z, axis === 'x' ? 5 : 0.12, 0.02, axis === 'x' ? 0.12 : 5, 0, 0xe8c22a);
        }
      }
    }
  }

  house(cx, cz, hw, hd, side, wallC, roofC, r, isHome) {
    const B = this.B, y = this.y(cx, cz) - 0.3, H = 3.1;
    B.wall.add(cx, y, cz, hw, H + 0.3, hd, 0, wallC);
    B.roof.add(cx, y + H + 0.3, cz, hw * 1.12, 1.9, hd * 1.15, 0, roofC);
    B.trim.add(cx, y + H + 0.15, cz, hw + 0.5, 0.25, hd + 0.5, 0, 0xe9e4da); // fascia
    const fz = cz - side * (hd / 2 + 0.03);
    // garage door, front door, windows on the street side
    const gx = isHome ? cx - hw / 2 + 3.2 : cx + (r() < 0.5 ? -1 : 1) * (hw / 2 - 3.2);
    B.trim.add(gx, y + 0.3, fz, 4.8, 2.3, 0.12, 0, 0xf2efe8);
    const dx = gx < cx ? cx + 1.2 : cx - 1.2;
    B.trim.add(dx, y + 0.3, fz, 1.0, 2.1, 0.12, 0, isHome ? 0x5a2e1a : pick(r, [0x5a2e1a, 0x2e3a4a, 0x6a5a48]));
    for (const wx of [dx + (gx < cx ? 2.2 : -2.2), dx + (gx < cx ? 4.2 : -4.2)]) {
      if (Math.abs(wx - cx) > hw / 2 - 0.8) continue;
      B.glass.add(wx, y + 1.3, fz, 1.4, 1.2, 0.1, 0, 0xffffff);
    }
    for (const s of [-1, 1]) B.glass.add(cx + s * hw * 0.25, y + 1.3, cz + side * (hd / 2 + 0.03), 1.6, 1.2, 0.1, 0, 0xffffff);
    this.boxes.push({ minx: cx - hw / 2, maxx: cx + hw / 2, minz: cz - hd / 2, maxz: cz + hd / 2, h: H + 1.8 });
  }

  palm(x, z, h, r) {
    const B = this.B, y = this.y(x, z);
    B.trunk.add(x, y, z, 1, h, 1, 0, 0xffffff);
    for (let i = 0; i < 2; i++) B.frond.add(x, y + h - 0.6 - i * 0.5, z, 3.2 - i * 0.5, 1.6, 3.2 - i * 0.5, r() * 6, i ? 0x5f7a32 : 0x4f6a2a);
    this.boxes.push({ minx: x - 0.35, maxx: x + 0.35, minz: z - 0.35, maxz: z + 0.35, h: h, thin: true });
  }

  carAt(x, z, ry, color, truck) {
    const B = this.B, y = this.y(x, z), L = truck ? 5.6 : 4.6, W = 1.9;
    const sx = ry === 0 || Math.abs(ry - Math.PI) < 0.01 ? W : L, sz = sx === W ? L : W;
    B.car.add(x, y + 0.35, z, sx, 0.75, sz, 0, color);
    B.glass.add(x, y + 1.1, z + (truck ? (ry === 0 ? 0.9 : -0.9) : 0), sx * 0.9, 0.6, (truck ? 2.2 : sz * 0.55), 0, 0xffffff);
    B.car.add(x, y + 1.05, z + (truck ? (ry === 0 ? 0.9 : -0.9) : 0), sx * 0.92, 0.65, (truck ? 2.3 : sz * 0.5), 0, color);
    for (const wx of [-1, 1]) for (const wz of [-1, 1]) B.trim.add(x + wx * sx * 0.42, y, z + wz * sz * 0.32, sx === W ? 0.3 : 0.7, 0.7, sx === W ? 0.7 : 0.3, 0, 0x151515);
    this.boxes.push({ minx: x - sx / 2, maxx: x + sx / 2, minz: z - sz / 2, maxz: z + sz / 2, h: 1.6 });
  }

  homeExtras() {
    const home = this.lots.find(l => l.isHome); if (!home) return;
    const { cx, cz, hw, hd, front, gx } = home, B = this.B;
    const sign = textSprite(HOME.address, { size: 46, bg: 'rgba(30,20,10,.7)', color: '#ffe2b0', scale: 1.6 });
    sign.position.set(cx, this.y(cx, cz) + 7, cz); this.scene.add(sign); this.homeSign = sign;
    // house number plaque and mailbox at the curb
    const num = textSprite('3301', { size: 40, bg: 'rgba(20,20,20,.85)', color: '#fff', scale: 0.7 });
    num.position.set(cx + 3.6, this.y(cx, cz) + 2.4, cz + hd / 2 + 0.2); this.scene.add(num);
    const mx = cx + 5, mz = front - 0.8;
    B.trim.add(mx, this.y(mx, mz), mz, 0.12, 1.1, 0.12, 0, 0x333333);
    B.trim.add(mx, this.y(mx, mz) + 1.1, mz, 0.35, 0.35, 0.6, 0, 0x22303a);
    // basketball hoop at the end of the driveway
    const hx = gx + 2.5, hz = front - 1.2;
    B.trim.add(hx, this.y(hx, hz), hz, 0.15, 3.05, 0.15, 0, 0x3a3a3a);
    B.trim.add(hx, this.y(hx, hz) + 3.0, hz - 0.1, 1.8, 1.05, 0.06, 0, 0xffffff);
    B.trim.add(hx, this.y(hx, hz) + 3.05, hz - 0.45, 0.46, 0.03, 0.46, 0, 0xff5a1f);
    // the family
    const spots = {
      garage: new THREE.Vector3(gx + 2.8, 0, cz + hd / 2 + 4.0),
      porch: new THREE.Vector3(cx + 1.6, 0, cz + hd / 2 + 1.6),
      hoop: new THREE.Vector3(hx - 0.4, 0, hz - 3.2),
      yard: new THREE.Vector3(cx + 4.5, 0, front - 4.2),
    };
    for (const def of PEOPLE) {
      const npc = new NPC(def, spots[def.spot]);
      npc.group.rotation.y = 0; // facing the street (south, +z)
      if (def.spot === 'hoop') {
        npc.ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd8641e, roughness: 0.7 }));
        npc.ball.position.set(-0.35, 0.5, 0.35); npc.group.add(npc.ball);
      }
      this.scene.add(npc.group); this.npcs.push(npc);
    }
    this.spawn = { x: cx + 1, z: front + 3 }; // on Paradise Dr in front of the house
  }

  city(r, stucco, roofs) {
    // Low detail houses filling the rest of the map so the horizon reads as Phoenix suburbs.
    const B = this.B, R = this.q === 'low' ? 700 : this.q === 'medium' ? 1000 : 1400, w = this.world;
    for (let z = this.par - Math.ceil(R / 102) * 102; z < this.par + R; z += 102) {
      for (const side of [-1, 1]) for (let x = this.hx - R; x < this.hx + R; x += 21) {
        const cz = z + side * 18;
        const lx = x - this.hx, lz = cz - this.hz;
        if (Math.abs(lx) < 270 && Math.abs(lz) < 270) continue;
        if (Math.hypot(lx, lz) > R) continue;
        if (this.roadRects.some(rr => rr.arterial && Math.abs((rr.axis === 'x' ? cz : x) - rr.pos) < 24)) continue;
        if (Math.abs(x) > w.half - 30 || Math.abs(cz) > w.half - 30) continue;
        if (r() < 0.08) continue;
        const hw = 12 + r() * 3, hd = 11 + r() * 2, y = this.y(x, cz) - 0.3;
        B.wall.add(x, y, cz, hw, 3.4, hd, 0, pick(r, stucco));
        B.roof.add(x, y + 3.4, cz, hw * 1.12, 1.9, hd * 1.15, 0, pick(r, roofs));
        if (r() < 0.3) { const tx = x + (r() - 0.5) * 16, tz = cz + side * 14; B.trunk.add(tx, this.y(tx, tz), tz, 1, 8 + r() * 5, 1, 0, 0xffffff); B.frond.add(tx, this.y(tx, tz) + 8 + r() * 4, tz, 3, 1.5, 3, r() * 6, 0x4f6a2a); }
        else if (r() < 0.3) { const tx = x + (r() - 0.5) * 16, tz = cz + side * 14; B.blob.add(tx, this.y(tx, tz) + 3, tz, 3, 2.4, 3, r() * 6, 0x6a7a34); }
      }
    }
  }

  traffic(cactus, cols, r) {
    const geo = new THREE.BoxGeometry(1.9, 1.3, 4.5); geo.translate(0, 0.75, 0);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: pick(r, cols), roughness: 0.3, metalness: 0.6 });
      const m = new THREE.Mesh(geo, mat); m.castShadow = true;
      const dir = i % 2 ? 1 : -1, lane = cactus + dir * (3 + (i % 4 < 2 ? 0 : 3.4));
      m.userData = { dir, lane, x: this.hx - 600 + r() * 1200, speed: 13 + r() * 6 };
      m.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(m); this.movers.push(m);
    }
  }

  update(dt, G) {
    for (const m of this.movers) {
      const u = m.userData; u.x += u.dir * u.speed * dt;
      if (u.x > this.hx + 700) u.x = this.hx - 700; if (u.x < this.hx - 700) u.x = this.hx + 700;
      m.position.set(u.x, this.y(u.x, u.lane), u.lane);
    }
    for (const n of this.npcs) n.update(dt, this.world, G.pos);
  }
  nearestNPC(pos, maxD = 3.2) {
    let best = null, bd = maxD;
    for (const n of this.npcs) { if (n.down) continue; const d = Math.hypot(n.group.position.x - pos.x, n.group.position.z - pos.z); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  // returns { name, text, reward } and applies the reward once per wave
  talk(npc, G) {
    const def = npc.def, text = def.lines[npc.line % def.lines.length]; npc.line++; npc.talkT = 3;
    let reward = null;
    if (npc.rewardWave !== G.wave) {
      if (def.reward === 'ammo') { G.reserve += 90; reward = '+90 AMMO'; }
      if (def.reward === 'health' && G.hp < 100) { G.hp = 100; reward = 'HEALTH FULL'; }
      if (def.reward === 'points') { G.score += 50; reward = '+50 POINTS'; }
      if (reward) npc.rewardWave = G.wave;
    }
    return { name: npc.name, text, reward };
  }

  // ---------- collision helpers ----------
  rayBoxes(o, d, maxT) {
    let best = maxT;
    for (const b of this.boxes) {
      if (b.thin) continue;
      const y0 = this.y((b.minx + b.maxx) / 2, (b.minz + b.maxz) / 2) - 0.5, y1 = y0 + b.h + 0.5;
      let t0 = 0, t1 = best;
      for (const [o1, d1, mn, mx] of [[o.x, d.x, b.minx, b.maxx], [o.y, d.y, y0, y1], [o.z, d.z, b.minz, b.maxz]]) {
        if (Math.abs(d1) < 1e-8) { if (o1 < mn || o1 > mx) { t0 = Infinity; break; } continue; }
        let a = (mn - o1) / d1, c = (mx - o1) / d1; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < best && t0 > 0.05) best = t0;
    }
    return best;
  }
  pointInBox(p) {
    for (const b of this.boxes) {
      if (p.x > b.minx && p.x < b.maxx && p.z > b.minz && p.z < b.maxz) { const y0 = this.y(p.x, p.z); if (p.y < y0 + b.h) return true; }
    }
    return false;
  }
  pushOut(pos, r = 0.35) {
    for (const b of this.boxes) {
      if (pos.y > this.y(pos.x, pos.z) + b.h - 0.2) continue; // standing on top (low walls can be jumped)
      const minx = b.minx - r, maxx = b.maxx + r, minz = b.minz - r, maxz = b.maxz + r;
      if (pos.x > minx && pos.x < maxx && pos.z > minz && pos.z < maxz) {
        const dl = pos.x - minx, dr = maxx - pos.x, dn = pos.z - minz, ds = maxz - pos.z, m = Math.min(dl, dr, dn, ds);
        if (m === dl) pos.x = minx; else if (m === dr) pos.x = maxx; else if (m === dn) pos.z = minz; else pos.z = maxz;
      }
    }
  }

  // ---------- detailed map image ----------
  buildMap() {
    const S = 1024, size = 520, x0 = this.hx - size / 2, z0 = this.hz - size / 2, k = S / size;
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const ctx = cv.getContext('2d');
    ctx.fillStyle = '#c9b48f'; ctx.fillRect(0, 0, S, S);
    const R = (x, z, w, h, c) => { ctx.fillStyle = c; ctx.fillRect((x - x0) * k, (z - z0) * k, w * k, h * k); };
    for (const l of this.lots) {
      const z1 = Math.min(l.front, l.back), z2 = Math.max(l.front, l.back);
      R(l.x - 10.5, z1, 21, z2 - z1, l.isHome ? '#d9c08f' : '#cbb995');
      ctx.strokeStyle = '#a89a80'; ctx.lineWidth = 1; ctx.strokeRect((l.x - 10.5 - x0) * k, (z1 - z0) * k, 21 * k, (z2 - z1) * k);
    }
    for (const rr of this.roadRects) {
      const c = rr.arterial ? '#55565a' : '#6a6b6f';
      if (rr.axis === 'x') R(rr.from, rr.pos - rr.width / 2, rr.to - rr.from, rr.width, c); else R(rr.pos - rr.width / 2, rr.from, rr.width, rr.to - rr.from, c);
    }
    for (const l of this.lots) {
      R(l.cx - l.hw / 2, l.cz - l.hd / 2, l.hw, l.hd, l.isHome ? '#b5532f' : '#8d6a52');
      if (l.isHome) { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 4; ctx.strokeRect((l.cx - l.hw / 2 - x0) * k, (l.cz - l.hd / 2 - z0) * k, l.hw * k, l.hd * k); }
    }
    for (const it of this.B.water.items) R(it[0] - it[3] / 2, it[2] - it[5] / 2, it[3], it[5], '#45b8dc');
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
    const lab = (t, x, z, rot = 0) => { ctx.save(); ctx.translate((x - x0) * k, (z - z0) * k); ctx.rotate(rot); ctx.strokeText(t, 0, 7); ctx.fillText(t, 0, 7); ctx.restore(); };
    lab('W Paradise Dr', this.hx - 120, this.par);
    lab('W Cactus Rd', this.hx, ARTERIALS[0].pos);
    this.mapImage = cv; this.mapRect = { x: x0, z: z0, size };
  }
}
