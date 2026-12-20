// Neighborhood map: the blocks around 3301 W Paradise Dr, Phoenix AZ 85029.
// Streets, building footprints, pools, parks and schools come from OpenStreetMap / Overture Maps
// data (maps/home_osm.json, built by tools/build_home_map.py). The family characters are fictional.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { STREET, StreetDetail, streetBounds, inStreet } from './paradise.js';

export const HOME = { lat: 33.5946864, lon: -112.1299348, address: '3301 W Paradise Dr', city: 'Phoenix, AZ 85029' };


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
// Adds world-space (triplanar) grain, procedural bump detail and optional patterns (roof tiles, block courses, grime)
// to a standard material, so stretched boxes still look like real stucco, tile and block.
function surface(mat, { scale = 0.5, strength = 0.35, tiles = false, blocks = false, grass = false, bump = 0.006, grime = 0 } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noiseTex() }; sh.uniforms.uScale = { value: scale }; sh.uniforms.uStr = { value: strength };
    sh.uniforms.uBump = { value: bump }; sh.uniforms.uGrime = { value: grime };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vSpan;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0); vec3 wn = objectNormal;
        vec4 wb4 = vec4(transformed.x, 0.0, transformed.z, 1.0), wt4 = vec4(transformed.x, 1.0, transformed.z, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn = mat3(instanceMatrix) * wn; wb4 = instanceMatrix * wb4; wt4 = instanceMatrix * wt4;
        #endif
        vWP = (modelMatrix * wp4).xyz; vWN = normalize(mat3(modelMatrix) * wn);
        vSpan = vec2((modelMatrix * wb4).y, (modelMatrix * wt4).y);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; varying vec2 vSpan; uniform sampler2D uNoise; uniform float uScale, uStr, uBump, uGrime;
        float sHgt = 0.0;
        float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float triN(float s) { vec3 bw = abs(vWN); bw /= (bw.x + bw.y + bw.z + 1e-4);
          return texture2D(uNoise, vWP.zy * s).r * bw.x + texture2D(uNoise, vWP.xz * s).r * bw.y + texture2D(uNoise, vWP.xy * s).r * bw.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
        float nz = triN(uScale);
        float nz2 = texture2D(uNoise, vWP.xz * uScale * 0.13 + vWP.y * 0.05).r;
        diffuseColor.rgb *= mix(1.0, (nz * 0.7 + nz2 * 0.6) * 1.25, uStr);
        float fine = triN(uScale * 7.0);
        sHgt = (fine * 0.6 + nz * 0.4) * uBump;
        vec2 hz = vWN.xz; float hl = length(hz);
        vec2 tg = hl > 0.15 ? vec2(-hz.y, hz.x) / hl : vec2(1.0, 0.0);
        float u = dot(vWP.xz, tg);
        ${tiles ? `if (hl > 0.12 && vWN.y > 0.05) {
          // asphalt shingles: courses up the slope, staggered tabs, each tab a slightly different shade
          float cy = vWP.y / (0.2 * hl), row = fract(cy), ci = floor(cy);
          float uu = u * 1.1 + ci * 0.5, tab = floor(uu), tu = fract(uu);
          float fw = clamp(fwidth(cy) * 1.6, 0.0, 1.0), fade = 1.0 - smoothstep(0.35, 0.9, fw);
          float tv = sHash(vec2(tab, ci)), gran = texture2D(uNoise, vWP.xz * 3.1 + vWP.y).r;
          float edge = smoothstep(0.0, 0.08, row) * smoothstep(0.0, 0.03, tu) * smoothstep(1.0, 0.97, tu);
          sHgt += ((1.0 - row) * 0.006 + edge * 0.002) * fade;
          diffuseColor.rgb *= mix(1.0, (0.84 + 0.22 * tv) * (0.8 + 0.2 * edge), fade) * (0.88 + 0.24 * gran);
        }` : ''}
        ${blocks ? `{ float by = vWP.y * 5.0, bh = fract(by), bu = fract(u * 2.5 + floor(by) * 0.5);
          float m = smoothstep(0.0, 0.07, bh) * smoothstep(0.0, 0.035, bu) * smoothstep(1.0, 0.965, bu);
          sHgt += m * 0.008; diffuseColor.rgb *= 0.78 + 0.22 * m; diffuseColor.rgb *= 0.92 + 0.16 * sHash(vec2(floor(u * 2.5 + floor(by) * 0.5), floor(by))); }` : ''}
        ${grass ? `{ float g = triN(uScale * 3.0); diffuseColor.rgb *= 0.8 + 0.4 * g; sHgt += g * 0.02; }` : ''}
        if (uGrime > 0.0) {
          float hb = vWP.y - vSpan.x, ht = vSpan.y - vWP.y;
          float streak = texture2D(uNoise, vec2(u * 0.9, vWP.y * 0.04)).r;
          float g = mix(0.7, 1.0, smoothstep(0.0, 0.55, hb)) * mix(0.82, 1.0, smoothstep(0.0, 0.7, ht));
          g *= 1.0 - 0.12 * smoothstep(0.45, 0.8, streak) * smoothstep(1.6, 0.0, ht);
          diffuseColor.rgb *= mix(1.0, g, uGrime);
        }
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float dHx = dFdx(sHgt), dHy = dFdy(sHgt);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dHx * r1 + dHy * r2);
          normal = normalize(abs(det) * normal - grad);
        }`);
  };
  mat.customProgramCacheKey = () => 'surf' + (tiles ? 't' : '') + (blocks ? 'b' : '') + (grass ? 'g' : '');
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
class TiltBatch {
  constructor(geo, mat) { this.geo = geo; this.mat = mat; this.items = []; }
  add(x, y, z, sx, sy, sz, ry = 0, color = 0xffffff, tilt = 0) { this.items.push([x, y, z, sx, sy, sz, ry, color, tilt]); }
  build(scene, { cast = true, receive = true } = {}) {
    if (!this.items.length) return null;
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.items.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX'), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    this.items.forEach((it, i) => { e.set(0, it[6], it[8]); q.setFromEuler(e); p.set(it[0], it[1], it[2]); s.set(it[3], it[4], it[5]); m.compose(p, q, s); im.setMatrixAt(i, m); im.setColorAt(i, c.set(it[7])); });
    im.castShadow = cast; im.receiveShadow = receive; scene.add(im); return im;
  }
}
class Batch {
  constructor(geo, mat) { this.geo = geo; this.mat = mat; this.items = []; }
  add(x, y, z, sx, sy, sz, ry = 0, color = 0xffffff) { this.items.push([x, y, z, sx, sy, sz, ry, color]); }
  // near: { x, z, r } splits the batch so only items near the play area cast shadows
  build(scene, { cast = true, receive = true, near = null } = {}) {
    if (!this.items.length) return null;
    const sets = near && cast ? [this.items.filter(it => Math.hypot(it[0] - near.x, it[2] - near.z) < near.r), this.items.filter(it => Math.hypot(it[0] - near.x, it[2] - near.z) >= near.r)] : [this.items];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    sets.forEach((items, si) => {
      if (!items.length) return;
      const im = new THREE.InstancedMesh(this.geo, this.mat, items.length);
      items.forEach((it, i) => {
        e.set(0, it[6], 0); q.setFromEuler(e); p.set(it[0], it[1], it[2]); s.set(it[3], it[4], it[5]);
        m.compose(p, q, s); im.setMatrixAt(i, m); im.setColorAt(i, c.set(it[7]));
      });
      im.castShadow = cast && si === 0; im.receiveShadow = receive; im.frustumCulled = false;
      scene.add(im);
    });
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

// people: smooth capsule limbs, a shaped torso and a modeled face, merged per body part so each person stays cheap to draw
const EYE_W = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.3 }), EYE_D = new THREE.MeshStandardMaterial({ color: 0x1c1612, roughness: 0.2 });
const LIP = new THREE.MeshStandardMaterial({ color: 0x9a5a50, roughness: 0.6 });
export function makePerson(p) {
  const g = new THREE.Group(), H = p.H;
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = M(p.skin, 0.55), shirt = M(p.shirt, 0.85), pants = M(p.pants, 0.85), shoes = M(p.shoes, 0.5), hair = M(p.hair, 0.9), capM = p.cap ? M(p.cap, 0.8) : null;
  const legH = H * 0.47, headR = H * 0.062, shY = legH + H * 0.27;
  const T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const clean = (geo) => { const n = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; };
  // a body part: a set of shapes, merged into one mesh per material
  const part = () => { const m = new Map(); return { add(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { const gg = clean(geo); T.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); gg.applyMatrix4(T); (m.get(mat) || m.set(mat, []).get(mat)).push(gg); }, build(parent) { for (const [mat, list] of m) { const mesh = new THREE.Mesh(mergeGeometries(list), mat); mesh.castShadow = true; parent.add(mesh); } } }; };
  const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14), sph = (r) => new THREE.SphereGeometry(r, 20, 14);
  // legs: thigh, knee, shin and a shaped shoe
  const legs = [];
  for (const sd of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sd * H * 0.052, legH, 0); g.add(pivot); const L = part();
    if (p.shorts) { L.add(cap(H * 0.05, H * 0.07), pants, 0, -H * 0.06, 0); L.add(cap(H * 0.04, H * 0.13), skin, 0, -H * 0.15, 0); }
    else L.add(cap(H * 0.046, H * 0.17), pants, 0, -H * 0.11, 0, 1, 1, 1.05);
    L.add(cap(H * 0.034, H * 0.18), p.shorts ? skin : pants, 0, -H * 0.33, -H * 0.004);
    L.add(sph(H * 0.04), shoes, 0, -legH + H * 0.03, H * 0.035, 0.95, 0.62, 1.9);
    L.add(new THREE.CylinderGeometry(H * 0.036, H * 0.04, H * 0.016, 16), M(0xe8e4dc, 0.6), 0, -legH + H * 0.008, H * 0.03, 0.95, 1, 1.9);
    L.build(pivot); legs.push(pivot);
  }
  // pelvis, torso (a lathe profile flattened front to back), neck, and a hoodie hood
  const B = part();
  B.add(sph(H * 0.1), pants, 0, legH + H * 0.01, 0, 1.05, 0.62, 0.72);
  const prof = [[H * 0.088, 0], [H * 0.083, H * 0.05], [H * 0.09, H * 0.12], [H * 0.104, H * 0.2], [H * 0.112, H * 0.245], [H * 0.1, H * 0.275], [H * 0.06, H * 0.3], [H * 0.035, H * 0.31], [0, H * 0.312]].map(([r, y]) => new THREE.Vector2(r, y));
  B.add(new THREE.LatheGeometry(prof, 24), shirt, 0, legH, 0, 1, 1, 0.6);
  B.add(new THREE.CylinderGeometry(H * 0.026, H * 0.03, H * 0.05, 16), skin, 0, legH + H * 0.325, 0);
  if (p.hoodie) { B.add(sph(H * 0.07), shirt, 0, legH + H * 0.3, -H * 0.05, 1.2, 0.55, 0.8); B.add(new THREE.TorusGeometry(H * 0.04, H * 0.008, 8, 20), shirt, 0, legH + H * 0.2, H * 0.064, 1, 1, 1, 0.3); }
  B.build(g);
  // arms: shoulder, upper arm, elbow, forearm and a hand with a thumb
  const arms = [];
  for (const sd of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sd * H * 0.112, shY, 0); g.add(pivot); const A = part();
    A.add(sph(H * 0.042), shirt, 0, 0, 0, 1, 0.9, 1);
    if (p.hoodie) { A.add(cap(H * 0.032, H * 0.12), shirt, 0, -H * 0.09, 0); A.add(cap(H * 0.028, H * 0.11), shirt, 0, -H * 0.235, H * 0.004); }
    else { A.add(cap(H * 0.036, H * 0.05), shirt, 0, -H * 0.045, 0); A.add(cap(H * 0.027, H * 0.11), skin, 0, -H * 0.1, 0); A.add(cap(H * 0.024, H * 0.11), skin, 0, -H * 0.235, H * 0.004); }
    A.add(sph(H * 0.026), skin, 0, -H * 0.33, H * 0.004, 0.75, 1.15, 0.5);
    A.add(cap(H * 0.008, H * 0.02), skin, -sd * H * 0.014, -H * 0.318, H * 0.012, 1, 1, 1, 0, 0, sd * 0.5);
    A.build(pivot); arms.push(pivot);
  }
  // head: skull, jaw, ears, nose, eyes with irises, brows and lips
  const headG = new THREE.Group(); headG.position.y = legH + H * 0.35 + headR * 0.95; g.add(headG); const F = part();
  F.add(sph(headR), skin, 0, 0, 0, 0.9, 1.05, 0.98);
  F.add(sph(headR * 0.78), skin, 0, -headR * 0.42, headR * 0.12, 0.92, 0.8, 0.95);
  for (const sd of [-1, 1]) { F.add(sph(headR * 0.22), skin, sd * headR * 0.88, -headR * 0.05, -headR * 0.02, 0.45, 1, 0.8); F.add(sph(headR * 0.15), EYE_W, sd * headR * 0.33, headR * 0.1, headR * 0.82, 1, 0.8, 0.6); F.add(sph(headR * 0.075), EYE_D, sd * headR * 0.33, headR * 0.1, headR * 0.92, 1, 1, 0.5); F.add(cap(headR * 0.04, headR * 0.26), hair, sd * headR * 0.33, headR * 0.3, headR * 0.86, 1, 1, 1, 0, 0, Math.PI / 2 - sd * 0.12); }
  F.add(cap(headR * 0.09, headR * 0.22), skin, 0, -headR * 0.08, headR * 0.95, 1, 1, 1.1, -0.25);
  F.add(cap(headR * 0.045, headR * 0.3), LIP, 0, -headR * 0.42, headR * 0.86, 1, 1, 1, 0, 0, Math.PI / 2);
  if (p.cap) { F.add(new THREE.SphereGeometry(headR * 1.06, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capM, 0, headR * 0.1, -headR * 0.02); F.add(new THREE.CylinderGeometry(headR * 0.85, headR * 0.85, headR * 0.05, 24, 1, false, -Math.PI / 2, Math.PI), capM, 0, headR * 0.36, headR * 0.5, 1, 1, 1.15, 0.12); }
  else F.add(new THREE.SphereGeometry(headR * 1.05, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, headR * 0.12, -headR * 0.04, 1, 1, 1, -0.15);
  if (p.hairStyle === 'long') F.add(cap(headR * 0.7, headR * 1.4), hair, 0, -headR * 0.6, -headR * 0.55, 1.35, 1, 0.55);
  if (p.hairStyle === 'messy') for (let i = 0; i < 8; i++) F.add(sph(headR * 0.3), hair, (i % 4 - 1.5) * headR * 0.42, headR * (0.85 + (i % 3) * 0.05), (Math.floor(i / 4) - 0.6) * headR * 0.6, 1, 0.7, 1);
  if (p.beard) F.add(sph(headR * 0.75), M(0x4a3020, 1), 0, -headR * 0.55, headR * 0.3, 1, 0.75, 0.8);
  F.build(headG);
  let label = null;
  if (!p.noLabel) { label = textSprite(p.name, { size: 44, scale: 0.38 }); label.position.y = H + 0.3; g.add(label); }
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
      if (td < 0.3) { const a = this.yardAxes || { nx: 0, nz: 1, tx: 1, tz: 0 }, u = (Math.random() - 0.5) * 10, v = (Math.random() - 0.5) * 3.5; this.target.set(this.home.x + a.tx * u + a.nx * v, 0, this.home.z + a.tz * u + a.nz * v); }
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
    this.label.visible = d < 30 && d > 3;
    if (this.ball) { this.ball.position.y = 0.15 + Math.abs(Math.sin(this.t * 4)) * 0.75; this.ball.visible = this.talkT <= 0; }
  }
}

// ---------------- the neighborhood ----------------
// Everything below is built from maps/home_osm.json: real streets (with names), real building
// footprints and heights, real swimming pool locations, parks and school grounds from
// OpenStreetMap / Overture Maps. Lot walls, yard plants and parked cars are placed from that data.
const ROAD_W = { m: 30, s: 24, t: 15, r: 9.5, u: 7, l: 8, a: 5, p: 6.5, v: 5, d: 4.5 };
const STUCCO = [0xe8e4dc, 0xd8c4a0, 0xcfb58c, 0xe2d3b5, 0xc9a77e, 0x8a98a4, 0xb8bcbc, 0xd9a597, 0xeeeeea, 0xc8a882, 0x8e9c8c, 0x9a5a44];
const ROOFS = [0x7d7062, 0x6b6e70, 0x8a8478, 0x5e6062, 0xa4a29c, 0x7a6a5a, 0x8c7864, 0x6c6e6a, 0x9a9a96];
const WIN_TINT = [0xffffff, 0xf0e2c8, 0xa8b0ba, 0xffffff, 0xe0d0b8, 0x8a929c];
const CAR_COLS = [0xf2f2f2, 0x1a1a1c, 0x8a8d92, 0xb8bcc2, 0x7a1418, 0x1d3a6e, 0x3a4a3a, 0xc9b48a, 0x2b2b2e, 0xe5e5e0, 0x5a1e1e, 0x335577];
const shortName = (n) => n.replace(/^West /, 'W ').replace(/^North /, 'N ').replace(/^East /, 'E ').replace(/^South /, 'S ')
  .replace(/ Avenue$/, ' Ave').replace(/ Drive$/, ' Dr').replace(/ Road$/, ' Rd').replace(/ Street$/, ' St').replace(/ Lane$/, ' Ln').replace(/ Highway$/, ' Hwy').replace(/ Freeway$/, ' Fwy');

function canvasTex(size, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
}
// a window seen from the street: sky reflection over a dark room, mini blinds or curtains behind the glass, and a glare streak
let WINDOW = null;
function windowTex() {
  if (WINDOW) return WINDOW;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#8a98a6'); g.addColorStop(0.45, '#3c4650'); g.addColorStop(1, '#1e2328'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  // mini blinds, raised a little: soft rounded slats so they don't shimmer at a distance
  for (let y = 8; y < 184; y += 8) { const sg = c.createLinearGradient(0, y, 0, y + 7); sg.addColorStop(0, 'rgba(236,230,216,.34)'); sg.addColorStop(0.6, 'rgba(214,208,194,.3)'); sg.addColorStop(1, 'rgba(60,58,54,.12)'); c.fillStyle = sg; c.fillRect(0, y, S, 7); }
  c.fillStyle = 'rgba(240,236,226,.5)'; c.fillRect(0, 0, S, 8);
  for (const x of [60, 196]) { c.fillStyle = 'rgba(200,196,186,.45)'; c.fillRect(x, 0, 2, 184); } // blind cords
  // a soft broad sky reflection across the top, no hard streaks
  const r = c.createLinearGradient(0, 0, S, S); r.addColorStop(0, 'rgba(255,255,255,.10)'); r.addColorStop(0.5, 'rgba(255,255,255,.03)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, S, S);
  WINDOW = new THREE.CanvasTexture(cv); WINDOW.colorSpace = THREE.SRGBColorSpace; WINDOW.anisotropy = 8; return WINDOW;
}
// window glass: the room behind it glows on its own instead of taking sunlight and shadow like a wall, so awning shadows don't paint jagged edges on it
function glassMat(m) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.56; diffuseColor.rgb *= 0.18;'); };
  m.customProgramCacheKey = () => 'glassMat'; return m;
}
function netTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; for (let i = 0; i <= 64; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(64, i); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); return t;
}
function hullGeo() {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 4); g.translate(0, 0.5, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); const k = z > 0.1 ? 1 - (z - 0.1) * 1.9 : 1; p.setX(i, p.getX(i) * Math.max(0.05, k) * (0.75 + 0.25 * y)); }
  g.computeVertexNormals(); return g;
}
function speckle(ctx, s, n, base, spread, sz = 1.5) {
  for (let i = 0; i < n; i++) { const g = base + (Math.random() - 0.5) * spread; ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(Math.random() * s, Math.random() * s, sz, sz); }
}

export class Neighborhood {
  constructor(world, scene, quality) {
    this.world = world; this.scene = scene; this.q = quality;
    this.boxes = []; this.npcs = []; this.movers = []; this.grid = new Map(); this.stamp = 0; this.hitN = new THREE.Vector3(0, 1, 0);
    const h = world.latLonToWorld(HOME.lat, HOME.lon); this.hx = h.x; this.hz = h.z;
    this.play = streetBounds(this.hx, this.hz);
    // Paradise Dr itself (road plus sidewalks): raiders spawn and move only inside this strip
    this.lane = { z: this.hz - 21.6, x0: this.hx - 372, x1: this.hx + 22, half: 6, road: 4.4 }; // road is 9.5 m curb to curb
  }
  y(x, z) { return this.world.heightAt(x, z); }

  async build() {
    const res = await fetch('maps/home_osm.json'); const D = this.data = await res.json();
    const r = rnd(85029), q = this.q;
    this.detailR = q === 'low' ? 150 : q === 'medium' ? 260 : 380;
    this.bldR = q === 'low' ? 520 : q === 'medium' ? 750 : 950;
    const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
    const garageTex = canvasTex(128, (c, s) => { c.fillStyle = '#fff'; c.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { c.fillStyle = '#d6d3cc'; c.fillRect(0, i * s / 4, s, 3); c.fillStyle = '#ecebe6'; c.fillRect(0, i * s / 4 + 3, s, 2); } for (let j = 1; j < 8; j++) { c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(j * s / 8, 0, 2, s); } }, false);
    const B = {
      wall: new Batch(unit, surface(std({}), { scale: 0.6, strength: 0.26, bump: 0.01, grime: 0.8 })),
      trim: new Batch(unit, std({ roughness: 0.6 })),
      frame: new Batch(unit, std({ roughness: 0.5 })),
      glass: new Batch(unit, glassMat(std({ map: windowTex(), roughness: 0.08, metalness: 0.3, envMapIntensity: 1.25 }))),
      garage: new Batch(unit, std({ map: garageTex, roughness: 0.55 })),
      block: new Batch(unit, surface(std({ roughness: 1 }), { scale: 1.4, strength: 0.4, blocks: true, bump: 0.006, grime: 0.7 })),
      ac: new Batch(unit, std({ color: 0xb9bcbf, roughness: 0.45, metalness: 0.5 })),
      water: new Batch(unit, new THREE.MeshStandardMaterial({ color: 0x3ab8dc, roughness: 0.05, metalness: 0.1, emissive: 0x0b4058, emissiveIntensity: 0.5, envMapIntensity: 1.6 })),
      coping: new Batch(unit, surface(std({ color: 0xd8d0c0, roughness: 0.9 }), { scale: 1, strength: 0.3 })),
      gravel: new Batch(unit, surface(std({ roughness: 1 }), { scale: 1.6, strength: 0.55, bump: 0.03 })),
      lawn: new Batch(unit, surface(std({ roughness: 1 }), { scale: 2.6, strength: 0.6, grass: true })),
      pole: new Batch(new THREE.CylinderGeometry(0.09, 0.13, 1, 8).translate(0, 0.5, 0), std({ color: 0x8d9094, metalness: 0.6, roughness: 0.4 })),
      lamp: new Batch(unit, std({ color: 0xfff4d8, emissive: 0xffe7b0, emissiveIntensity: 0.6 })),
      hedge: new Batch(unit, surface(std({ roughness: 1 }), { scale: 3, strength: 0.7, grass: true, bump: 0.06 })),
      net: new Batch(unit, std({ map: netTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 })),
      hull: new Batch(hullGeo(), std({ roughness: 0.35 })),
      rock: new Batch(new THREE.IcosahedronGeometry(1, 1), std({ roughness: 0.95, flatShading: true })),
      lump: new Batch(new THREE.IcosahedronGeometry(1, 1), std({ roughness: 0.4, metalness: 0.3 })),
      gutter: new Batch(new THREE.CylinderGeometry(0.075, 0.075, 1, 14, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), std({ roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide })),
      rake: new TiltBatch(unit, std({ roughness: 0.6 })),
      vent: new Batch(mergeGeometries([new THREE.CylinderGeometry(0.12, 0.12, 0.25, 16).translate(0, 0.125, 0), new THREE.SphereGeometry(0.26, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.25, 0)]), std({ roughness: 0.35, metalness: 0.8 })),
    };
    this.detail = new StreetDetail(this); this.streetPlants = [];
    this.B = B;
    // roofs, cars and plants use merged custom geometry with vertex colors
    this.roofPos = []; this.roofCol = []; this.roofPosFar = []; this.roofColFar = [];
    this.buildRoads(D);
    this.buildAreas(D);
    this.buildBuildings(D, r);
    this.detail.build(this.houses, this.streetPlants);
    this.buildPools(D);
    this.buildWalls(D);
    this.buildPlants(D, r);
    this.buildCars(D, r);
    this.streetLights(D);
    this.paradiseUtilities();
    this.homeExtras(D);
    this.cityFill(r);
    this.traffic(D, r);
    const roofMat = surface(std({ vertexColors: true, roughness: 0.78, flatShading: true }), { scale: 0.8, strength: 0.3, tiles: true, bump: 0.004 });
    for (const [pos, col, cast] of [[this.roofPos, this.roofCol, q !== 'low'], [this.roofPosFar, this.roofColFar, false]]) {
      if (!pos.length) continue;
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); rg.computeVertexNormals();
      const roofs = new THREE.Mesh(rg, roofMat); roofs.castShadow = cast; roofs.receiveShadow = true; roofs.frustumCulled = false; this.scene.add(roofs);
    }
    const noCast = new Set(['water', 'coping', 'gravel', 'lawn', 'garage', 'glass', 'frame', 'lamp', 'rock', 'lump']), near = { x: this.hx, z: this.hz, r: 300 };
    for (const k in B) B[k].build(this.scene, { cast: q !== 'low' && !noCast.has(k), receive: true, near });
    this.buildMap(D);
  }

  // ---------- ribbons draped on the terrain ----------
  ribbon(pts, width, lift, out, { dash = 0, gap = 0, offset = 0, uvScale = 0.16 } = {}) {
    // pts: flat [x,z,...]. Subdivide so the strip follows the ground.
    const P = [];
    for (let i = 0; i < pts.length - 2; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 6));
      for (let k = 0; k < n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
    }
    P.push([pts[pts.length - 2], pts[pts.length - 1]]);
    if (P.length < 2) return;
    const hw = width / 2, L = [], R = [];
    let dist = 0; const ds = [0];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = -dz, nz = dx, cx = P[i][0] + nx * offset, cz = P[i][1] + nz * offset;
      L.push([cx + nx * hw, cz + nz * hw]); R.push([cx - nx * hw, cz - nz * hw]);
      if (i) { dist += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); ds.push(dist); }
    }
    for (let i = 0; i < P.length - 1; i++) {
      if (dash) { const m = (ds[i] + ds[i + 1]) / 2 % (dash + gap); if (m > dash) continue; }
      const q = [L[i], R[i], L[i + 1], R[i + 1]].map(([x, z]) => [x, this.y(x, z) + lift, z]);
      for (const k of [0, 2, 1, 2, 3, 1]) { out.pos.push(...q[k]); out.uv.push(q[k][0] * uvScale, q[k][2] * uvScale); }
    }
  }
  meshFrom(out, mat, receive = true) {
    if (!out.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = receive; this.scene.add(m); return m;
  }

  buildRoads(D) {
    // old Phoenix asphalt: pale gray, fine aggregate, soft blotches, a web of thin cracks and dark tar-sealed lines (drawn wrapped so it tiles)
    const asphaltTex = canvasTex(512, (c, s) => {
      const wrap = (fn) => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { c.save(); c.translate(ox, oy); fn(); c.restore(); } };
      c.fillStyle = '#7d7974'; c.fillRect(0, 0, s, s);
      for (let i = 0; i < 26; i++) { const x = Math.random() * s, y = Math.random() * s, r = 30 + Math.random() * 90, l = Math.random() < 0.5 ? '60,58,55' : '160,156,150'; wrap(() => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${l},.16)`); g.addColorStop(1, `rgba(${l},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }); }
      speckle(c, s, 40000, 120, 24, 1.3); speckle(c, s, 4000, 146, 22, 2.0); speckle(c, s, 3000, 92, 18, 1.7);
      const crack = (x, y, a, len, w, col, depth) => {
        const pts = [[x, y]]; for (let k = 0; k < len; k++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; pts.push([x, y]); }
        wrap(() => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const [px, py] of pts) c.lineTo(px, py); c.stroke(); });
        if (depth > 0) for (let i = 0; i < 2; i++) { const q = pts[1 + Math.floor(Math.random() * (pts.length - 1))]; crack(q[0], q[1], a + (Math.random() < 0.5 ? 1.3 : -1.3), Math.floor(len * 0.5), w * 0.75, col, depth - 1); }
      };
      for (let i = 0; i < 10; i++) crack(Math.random() * s, Math.random() * s, Math.random() * 6.3, 10 + Math.floor(Math.random() * 14), 1.1, 'rgba(36,34,32,.55)', 2);
      for (let i = 0; i < 4; i++) crack(Math.random() * s, Math.random() * s, Math.random() * 6.3, 14, 4.5, 'rgba(28,28,30,.32)', 1); // tar snakes
      for (let i = 0; i < 3; i++) { const x = Math.random() * s, y = Math.random() * s, w = 40 + Math.random() * 70, h = 30 + Math.random() * 50; wrap(() => { c.fillStyle = 'rgba(50,50,50,.18)'; c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(30,30,30,.3)'; c.lineWidth = 1.5; c.strokeRect(x, y, w, h); }); }
    });
    const concreteTex = canvasTex(256, (c, s) => {
      c.fillStyle = '#c4beb2'; c.fillRect(0, 0, s, s); speckle(c, s, 7000, 190, 20, 1.3);
      for (let i = 0; i < 14; i++) { const x = Math.random() * s, y = Math.random() * s, r = 12 + Math.random() * 40, l = Math.random() < 0.6 ? '120,112,100' : '230,226,218'; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${l},.18)`); g.addColorStop(1, `rgba(${l},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
      c.fillStyle = 'rgba(90,85,78,.55)'; c.fillRect(0, 0, s, 2); c.fillRect(0, s / 2, s, 2); c.fillRect(0, 0, 2, s); c.fillRect(s / 2, 0, 2, s);
    });
    const off = (u) => ({ polygonOffset: true, polygonOffsetFactor: -u, polygonOffsetUnits: -u * 2 });
    const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, ...off(3) });
    const concrete = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.95, ...off(2) });
    const drive = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.9, color: 0xf0ece4, ...off(4) });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xe0b52a, roughness: 0.6, ...off(5) });
    const white = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.6, ...off(5) });
    const A = { pos: [], uv: [] }, C = { pos: [], uv: [] }, Dv = { pos: [], uv: [] }, Y = { pos: [], uv: [] }, Wl = { pos: [], uv: [] };
    const near = (pts, R) => { for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i] - this.hx, pts[i + 1] - this.hz) < R) return true; return false; };
    for (const [code, , pts] of D.roads) {
      if (!near(pts, 1500)) continue;
      const w = ROAD_W[code];
      if (code === 'd') { this.ribbon(pts, w, 0.1, Dv, { uvScale: 0.25 }); continue; }
      this.ribbon(pts, w, code === 's' || code === 'm' ? 0.13 : 0.12, A, { uvScale: 0.12 });
      if ('strul'.includes(code) && near(pts, 900)) this.ribbon(pts, w + 3.6, 0.08, C, { uvScale: 0.33 }); // sidewalk + curb band
      if ((code === 's' || code === 't' || code === 'm') && near(pts, 800)) {
        for (const o of [-0.14, 0.14]) this.ribbon(pts, 0.11, 0.15, Y, { offset: o });
        if (code !== 't') for (const o of [-w / 4 - 0.5, w / 4 + 0.5]) this.ribbon(pts, 0.12, 0.15, Wl, { offset: o, dash: 3, gap: 9 });
      }
    }
    for (const d of D.drives) if (Math.hypot(d[0] - this.hx, d[1] - this.hz) < this.bldR) this.ribbon(d, 4.8, 0.1, Dv, { uvScale: 0.25 });
    this.meshFrom(A, asphalt); this.meshFrom(C, concrete); this.meshFrom(Dv, drive); this.meshFrom(Y, yellow); this.meshFrom(Wl, white);
  }

  buildAreas(D) {
    const grassTex = canvasTex(256, (c, s) => { c.fillStyle = '#6d8a3e'; c.fillRect(0, 0, s, s); for (let i = 0; i < 12000; i++) { const g = Math.random(); c.fillStyle = `rgb(${80 + g * 50},${110 + g * 50},${45 + g * 25})`; c.fillRect(Math.random() * s, Math.random() * s, 1, 2.5); } });
    const mats = {
      g: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      k: new THREE.MeshStandardMaterial({ color: 0xbfae8e, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      t: new THREE.MeshStandardMaterial({ color: 0xa8553a, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }),
      c: new THREE.MeshStandardMaterial({ color: 0x6a6a6c, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    };
    mats.y = mats.g;
    const outs = {};
    for (const [code, pts] of D.areas) {
      const v2 = []; for (let i = 0; i < pts.length - 2; i += 2) v2.push(new THREE.Vector2(pts[i], pts[i + 1]));
      if (v2.length < 3) continue;
      const tris = THREE.ShapeUtils.triangulateShape(v2, []);
      const o = outs[code] || (outs[code] = { pos: [], uv: [] }); const lift = code === 't' ? 0.07 : code === 'g' || code === 'y' ? 0.06 : 0.05;
      for (const t of tris) {
        const [a, b, c] = t.map(k => v2[k]);
        const ord = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0 ? [a, b, c] : [a, c, b]; // keep faces pointing up
        for (const p of ord) { o.pos.push(p.x, this.y(p.x, p.y) + lift, p.y); o.uv.push(p.x * 0.08, p.y * 0.08); }
      }
    }
    for (const k in outs) this.meshFrom(outs[k], mats[k]);
  }

  // ---------- buildings ----------
  hipRoof(cx, cz, ang, L, Dp, baseY, color, pitch = 0.36) {
    // ridge along the longer side; roof extends 0.55 m past the walls
    let l = L + 1.1, d = Dp + 1.1, rot = ang;
    if (d > l) { [l, d] = [d, l]; rot += Math.PI / 2; }
    const rise = d / 2 * pitch, rl = (l - d) / 2;
    const c = Math.cos(rot), s = Math.sin(rot);
    const P = (u, v, h) => [cx + u * c - v * s, baseY + h, cz + u * s + v * c];
    const a = P(-l / 2, -d / 2, 0), b = P(l / 2, -d / 2, 0), e = P(l / 2, d / 2, 0), f = P(-l / 2, d / 2, 0), r1 = P(-rl, 0, rise), r2 = P(rl, 0, rise);
    const tris = [[a, r1, r2], [a, r2, b], [b, r2, e], [e, r2, r1], [e, r1, f], [f, r1, a]];
    const col = new THREE.Color(color), far = Math.hypot(cx - this.hx, cz - this.hz) > 300;
    const PO = far ? this.roofPosFar : this.roofPos, CO = far ? this.roofColFar : this.roofCol;
    for (const t of tris) for (const p of t) { PO.push(...p); CO.push(col.r, col.g, col.b); }
    // dark underside (soffit) so the overhang reads from below
    if (!far) { const u = [[a, b, e], [a, e, f]], sc = col.clone().multiplyScalar(0.35); for (const t of u) for (const p of t) { PO.push(p[0], p[1] - 0.02, p[2]); CO.push(sc.r, sc.g, sc.b); } }
    return rise;
  }

  // gable roof: ridge along local u of a frame rotated by rot; vertical gable triangles at both ends in gableC
  gableRoof(cx, cz, rot, l0, d0, baseY, color, pitch, gableC) {
    const l = l0 + 1.1, d = d0 + 1.1, rise = d / 2 * pitch, c = Math.cos(rot), s = Math.sin(rot);
    const P = (u, v, h) => [cx + u * c - v * s, baseY + h, cz + u * s + v * c];
    const a = P(-l / 2, -d / 2, 0), b = P(l / 2, -d / 2, 0), e = P(l / 2, d / 2, 0), f = P(-l / 2, d / 2, 0), r1 = P(-l / 2, 0, rise), r2 = P(l / 2, 0, rise);
    const col = new THREE.Color(color), gc = new THREE.Color(gableC), far = Math.hypot(cx - this.hx, cz - this.hz) > 300;
    const PO = far ? this.roofPosFar : this.roofPos, CO = far ? this.roofColFar : this.roofCol;
    const push = (tris, cc) => { for (const t of tris) for (const p of t) { PO.push(...p); CO.push(cc.r, cc.g, cc.b); } };
    push([[a, r1, r2], [a, r2, b], [e, r2, r1], [e, r1, f]], col);
    // gable ends sit at the wall plane, both windings so they show from either side
    const lw = l0 / 2, g1 = P(-lw, -d / 2, 0), g2 = P(-lw, d / 2, 0), g3 = P(-lw, 0, rise - 0.03), g4 = P(lw, -d / 2, 0), g5 = P(lw, d / 2, 0), g6 = P(lw, 0, rise - 0.03);
    push([[g1, g2, g3], [g1, g3, g2], [g4, g6, g5], [g4, g5, g6]], gc);
    if (!far) { const sc = col.clone().multiplyScalar(0.35); push([[a, b, e], [a, e, f]].map(t => t.map(p => [p[0], p[1] - 0.02, p[2]])), sc); }
    if (Math.hypot(cx - this.hx, cz - this.hz) < 260 && this.B) {
      const B = this.B, ry = -rot, fasc = 0xf2efe8;
      for (const sv of [-1, 1]) { // fascia board and gutter along each eave, downspouts at the corners
        const q = P(0, sv * (d / 2 + 0.02), 0); B.trim.add(q[0], q[1] - 0.2, q[2], l + 0.04, 0.22, 0.05, ry, fasc);
        const gq = P(0, sv * (d / 2 + 0.1), 0); B.gutter.add(gq[0], gq[1] - 0.17, gq[2], l, 1, 1, ry, 0xe6e2da);
        for (const su of [-1, 1]) { const dq = P(su * (l / 2 - 0.25), sv * (d / 2 - 0.45), 0); B.trim.add(dq[0], dq[1] - (baseY - this.y(dq[0], dq[2])) + 0.02, dq[2], 0.09, baseY - this.y(dq[0], dq[2]) - 0.2, 0.07, ry, 0xe6e2da); }
      }
      for (const su of [-1, 1]) { // rake boards up the gable ends
        for (const sv of [-1, 1]) { const m0 = P(su * (l / 2 + 0.02), sv * d / 4, rise / 2); const len = Math.hypot(d / 2, rise); B.rake.add(m0[0], m0[1] - 0.1, m0[2], len, 0.2, 0.05, ry + Math.PI / 2, 0xf2efe8, sv * Math.atan2(rise, d / 2)); }
      }
      const vq = P(-l * 0.22, -d * 0.22, rise * 0.56); B.pole.add(vq[0], vq[1] - 0.1, vq[2], 0.55, 0.55, 0.55, 0, 0x5a5a5a); // plumbing vent
      const vq2 = P(l * 0.18, -d * 0.18, rise * 0.64); B.vent.add(vq2[0], vq2[1] - 0.05, vq2[2], 0.5, 0.5, 0.5, 0, 0x9a9a9a); // turbine vent
    }
    return rise;
  }

  buildBuildings(D, r) {
    const B = this.B;
    this.houses = [];
    D.buildings.forEach((b, bi) => {
      const [code, h, ang, front, rr, side] = b;
      const cx0 = rr[0], cz0 = rr[1], dHome = Math.hypot(cx0 - this.hx, cz0 - this.hz);
      if (dHome > this.bldR) return;
      const st = STREET[bi] || null;
      const rects = []; for (let i = 0; i < rr.length; i += 4) rects.push(rr.slice(i, i + 4));
      const ry = -ang, wallC = st ? st.wall : pick(r, STUCCO), roofC = st ? st.roof : pick(r, ROOFS), detail = dHome < this.detailR || !!st;
      const base = Math.min(...rects.map(([x, z]) => this.y(x, z))) - 0.25;
      const isHouse = code === 'h' || code === 'g';
      const flat = !isHouse && code !== 'c';
      const wallH = code === 'h' ? (h > 6.6 && !st ? 5.7 : 3.0) : code === 'g' ? 2.8 : code === 's' ? 2.3 : code === 'c' ? 2.5 : Math.max(3.5, Math.min(h, 14));
      const col = flat ? pick(r, [0xc9bfae, 0xd8d2c4, 0xb8ad9c, 0xa9a49a, 0xcab79a]) : wallC;
      const gable = st ? st.roofType === 'gable' : r() < 0.6, pitch = st ? 0.3 : 0.28 + r() * 0.08;
      const f = front >= 0 ? front : 3, frontOnU = f < 2; // front wall faces along local u
      let rise = 0;
      for (const [x, z, L, Dp] of rects) {
        if (code === 'c') { // carport: posts and a thin flat roof
          const c = Math.cos(ang), s = Math.sin(ang);
          for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + (u * L / 2 - 0.2 * u) * c - (v * Dp / 2 - 0.2 * v) * s, pz = z + (u * L / 2 - 0.2 * u) * s + (v * Dp / 2 - 0.2 * v) * c; B.trim.add(px, base, pz, 0.15, wallH, 0.15, ry, 0x8a8a88); }
          B.trim.add(x, base + wallH, z, L, 0.15, Dp, ry, 0xb5b0a6);
          continue;
        }
        B.wall.add(x, base, z, L, wallH + 0.25, Dp, ry, col);
        if (flat) {
          B.trim.add(x, base + wallH + 0.25, z, L + 0.2, 0.5, Dp + 0.2, ry, 0xe0dbd0); // parapet cap
          if (L * Dp > 200) for (let k = 0; k < Math.min(6, Math.floor(L * Dp / 250)); k++) { const u = (r() - 0.5) * L * 0.6, v = (r() - 0.5) * Dp * 0.6; B.ac.add(x + u * Math.cos(ang) - v * Math.sin(ang), base + wallH + 0.5, z + u * Math.sin(ang) + v * Math.cos(ang), 2.2, 1.2, 1.6, ry, 0xffffff); }
        } else {
          B.trim.add(x, base + wallH + 0.05, z, L + 1.1, 0.24, Dp + 1.1, ry, st ? st.trim : 0xece6da); // fascia
          const roofCol = code === 's' ? 0x8a8070 : roofC;
          if (code === 'h' && gable) {
            // ridge parallel to the street, like the 1950s and 60s ranch houses on Paradise Dr
            const ridgeU = !frontOnU;
            rise = this.gableRoof(x, z, ridgeU ? ang : ang + Math.PI / 2, ridgeU ? L : Dp, ridgeU ? Dp : L, base + wallH + 0.27, roofCol, pitch, wallC);
          } else rise = this.hipRoof(x, z, ang, L, Dp, base + wallH + 0.27, roofCol, code === 's' ? 0.2 : pitch);
          if (code === 'h' && detail && L * Dp > 90 && !st && r() < 0.5) { // rooftop AC / evaporative cooler, very common in Phoenix
            const u = (r() - 0.5) * L * 0.3, v = Dp * 0.18 * (r() < 0.5 ? 1 : -1);
            B.ac.add(x + u * Math.cos(ang) - v * Math.sin(ang), base + wallH + rise * 0.45, z + u * Math.sin(ang) + v * Math.cos(ang), 1.3, 0.9, 1.1, ry, 0xffffff);
          }
        }
        if (dHome < 460) this.addBox(x, z, L / 2, Dp / 2, ang, base, wallH + 2);
      }
      const main = rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
      if (code === 'h' && st && st.fg) this.frontGable(main, ang, f, side ?? 1, base, wallH, st.roof, st.fg, pitch, st.trim);
      if (code === 'h' && front >= 0 && dHome < this.bldR * 0.75) this.yards(rects, ang, front, base, r, st);
      if (code === 'h' && front >= 0 && detail) this.facade(rects, ang, front, side ?? (r() < 0.5 ? 1 : -1), base, wallH, r, dHome < 30, st);
      if (code === 'h') this.houses.push({ x: cx0, z: cz0, ang, front, rects, base, wallH, side, style: st, pitch });
    });
  }

  // a front-facing gable over part of the front (away from the garage), with its siding triangle facing the street
  frontGable(main, ang, f, side, base, wallH, roofC, sidingC, pitch, trimC) {
    const [x, z, L, Dp] = main, nu = [1, -1, 0, 0][f], nv = [0, 0, 1, -1][f], c = Math.cos(ang), s = Math.sin(ang);
    const nx = nu * c - nv * s, nz = nu * s + nv * c, tx = -nv * c - nu * s, tz = -nv * s + nu * c;
    const halfN = nu ? L / 2 : Dp / 2, halfT = nu ? Dp / 2 : L / 2, w = Math.min(halfT * 0.9, 7.5), t = -side * (halfT - w / 2 - 0.4);
    const len = halfN + 1.0, mid = len / 2; // from the house center out past the front wall
    const cx = x + nx * mid + tx * t, cz = z + nz * mid + tz * t;
    // a little wall bump under it so it reads as a projecting wing
    this.B.wall.add(x + nx * (halfN + 0.3) + tx * t, base, z + nz * (halfN + 0.3) + tz * t, w, wallH + 0.25, 0.6, Math.atan2(nx, nz), sidingC);
    this.B.trim.add(x + nx * (halfN + 0.62) + tx * t, base + wallH + 0.05, z + nz * (halfN + 0.62) + tz * t, w + 1.1, 0.24, 0.1, Math.atan2(nx, nz), trimC);
    this.gableRoof(cx, cz, Math.atan2(nz, nx), len, w, base + wallH + 0.27, roofC, pitch * 1.25, sidingC);
  }

  // front and back yards sized to the house: gravel, dirt, red rock or lawn, matching the street
  yards(rects, ang, front, base, r, st) {
    const B = this.B, [x, z, L, Dp] = rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
    const nu = [1, -1, 0, 0][front], nv = [0, 0, 1, -1][front], c = Math.cos(ang), s = Math.sin(ang);
    const nx = nu * c - nv * s, nz = nu * s + nv * c, halfN = nu ? L / 2 : Dp / 2, halfT = nu ? Dp / 2 : L / 2, fry = Math.atan2(nx, nz);
    const kind = st ? st.yard : pick(r, ['dirt', 'dirt', 'gravel', 'lawn', 'red']);
    const colOf = { dirt: pick(r, [0xb59a7a, 0xa88e70, 0xbca282]), gravel: pick(r, [0xb2a89a, 0xa89e90, 0xbcb2a2]), red: 0xa86a52, lawn: pick(r, [0x6f8f3c, 0x7a9442, 0x86944c]) };
    const fx = x + nx * (halfN + 4.0), fz = z + nz * (halfN + 4.0);
    (kind === 'lawn' ? B.lawn : B.gravel).add(fx, this.y(fx, fz) - 0.25, fz, halfT * 2 + 3.2, 0.3, 7.2, fry, colOf[kind]);
    if (kind === 'lawn' && r() < 0.6) { const ex = x + nx * (halfN + 4.0), ez = z + nz * (halfN + 4.0); B.gravel.add(ex, this.y(ex, ez) - 0.26, ez, halfT * 2 + 4, 0.3, 7.6, fry, 0xb59a7a); }
    const bx = x - nx * (halfN + 4.6), bz = z - nz * (halfN + 4.6);
    if (r() < 0.4) B.lawn.add(bx, this.y(bx, bz) - 0.25, bz, halfT * 2 + 0.6, 0.3, 9, fry, pick(r, [0x6f8f3c, 0x7a9442, 0x86944c, 0x9a9a56]));
    else B.gravel.add(bx, this.y(bx, bz) - 0.25, bz, halfT * 2 + 0.6, 0.3, 9, fry, colOf.dirt);
  }

  // garage or carport, front door and windows on every wall of a detailed house
  facade(rects, ang, front, side, base, wallH, r, isHome, st) {
    const B = this.B, main = rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
    const stories = wallH > 4 ? 2 : 1, frameC = st ? 0xf4f1ea : pick(r, [0xf4f1ea, 0xf4f1ea, 0xf4f1ea, 0x4a3f36]);
    const doorC = isHome ? 0x5a2e1a : pick(r, [0x5a2e1a, 0x2e3a4a, 0x6a5a48, 0x7a1e1e, 0x2f4a3a, 0xf0ece4]);
    const gar = st ? st.gar : pick(r, ['garage', 'garage', 'carport', 'carport']);
    rects.forEach((rc) => {
      const [x, z, L, Dp] = rc, isMain = rc === main;
      for (let f = 0; f < 4; f++) {
        const nu = [1, -1, 0, 0][f], nv = [0, 0, 1, -1][f];
        const halfN = nu ? L / 2 : Dp / 2, halfT = nu ? Dp / 2 : L / 2;
        const c = Math.cos(ang), s = Math.sin(ang);
        const nx = nu * c - nv * s, nz = nu * s + nv * c, tx = -nv * c - nu * s, tz = -nv * s + nu * c;
        const fry = Math.atan2(nx, nz); // box local +z faces outward
        const at = (t, h, depth = 0.04) => [x + nx * (halfN + depth) + tx * t, base + 0.25 + h, z + nz * (halfN + depth) + tz * t];
        const used = [];
        if (isMain && f === front) {
          const gt = side * (halfT - 3.0);
          if (halfT > 4.5) {
            const p = at(gt, 0, 0.05), fp = at(gt, 0, 0.02);
            if (gar === 'garage') { B.garage.add(p[0], p[1] - 0.25, p[2], 4.9, 2.35, 0.1, fry, st && st.door ? st.door : 0xffffff); B.frame.add(fp[0], fp[1] - 0.25, fp[2], 5.3, 2.6, 0.1, fry, frameC); const hd = at(gt, 0.35, 0.12); B.trim.add(hd[0], hd[1] - 0.25, hd[2], 0.3, 0.05, 0.04, fry, 0x3a3a3a); const lt = at(gt + 3.0, 2.05, 0.1); B.lamp.add(lt[0], lt[1] - 0.25, lt[2], 0.14, 0.24, 0.12, fry, 0xffffff); }
            else if (gar === 'converted') { B.trim.add(p[0], p[1] - 0.25, p[2], 4.9, 2.35, 0.08, fry, st ? st.wall : 0xd8c8b0); const dd = at(gt, 0, 0.09); B.trim.add(dd[0], dd[1] - 0.25, dd[2], 1.7, 2.1, 0.06, fry, 0xf6f6f2); }
            else { // carport or open garage: a dark open bay with posts at the front corners
              B.trim.add(p[0], p[1] - 0.25, p[2], 5.4, 2.45, 0.06, fry, gar === 'open' ? 0x5e5850 : 0x2e2a26);
              if (gar === 'open') { const cb = at(gt, 0.2, 0.09); B.trim.add(cb[0], cb[1] - 0.25, cb[2], 3.6, 1.0, 0.05, fry, 0xe8e4dc); }
              const pc = st && st.carportC ? st.carportC : (st ? st.trim : 0xf0ece4);
              for (const o of [-2.75, 2.75]) { const q = at(gt + o, 0, 0.12); B.trim.add(q[0], q[1] - 0.25, q[2], 0.2, wallH + 0.2, 0.2, fry, pc); }
            }
            used.push([gt - 2.8, gt + 2.8]);
          }
          const dt = halfT > 4.5 ? gt - side * 4.4 : 0;
          const dp = at(dt, 0, 0.05); B.trim.add(dp[0], dp[1] - 0.25, dp[2], 1.0, 2.15, 0.1, fry, doorC);
          const df = at(dt, 0, 0.02); B.frame.add(df[0], df[1] - 0.25, df[2], 1.3, 2.35, 0.1, fry, frameC);
          { // door detail: raised panels, brass knob and deadbolt, porch light, house number, and a concrete step
            const pc = new THREE.Color(doorC).multiplyScalar(0.82).getHex();
            for (const [pu, ph, pw, phh] of [[-0.2, 1.25, 0.32, 0.62], [0.2, 1.25, 0.32, 0.62], [-0.2, 0.25, 0.32, 0.78], [0.2, 0.25, 0.32, 0.78]]) { const q = at(dt + pu, ph, 0.11); B.trim.add(q[0], q[1] - 0.25, q[2], pw, phh, 0.03, fry, pc); }
            const kn = at(dt - side * 0.38, 0.98, 0.14); B.lump.add(kn[0], kn[1] - 0.25, kn[2], 0.035, 0.035, 0.035, 0, 0xc8a050);
            const db = at(dt - side * 0.38, 1.14, 0.13); B.lump.add(db[0], db[1] - 0.25, db[2], 0.025, 0.025, 0.02, 0, 0xc8a050);
            const lp = at(dt + side * 0.85, 1.75, 0.1); B.trim.add(lp[0], lp[1] - 0.25, lp[2], 0.16, 0.3, 0.14, fry, 0x1e1e1e); B.lamp.add(lp[0], lp[1] - 0.2, lp[2], 0.1, 0.2, 0.15, fry, 0xffffff);
            const hn = at(dt + side * 0.85, 1.35, 0.08); B.trim.add(hn[0], hn[1] - 0.25, hn[2], 0.32, 0.12, 0.03, fry, 0x2a2a2a);
            const stp = at(dt, -0.25, 0.45); B.coping.add(stp[0], stp[1] - 0.25, stp[2], 1.6, 0.17, 0.8, fry, 0xd8d0c0);
          }
          used.push([dt - 1.1, dt + 1.1]);
        }
        for (let st2 = 0; st2 < stories; st2++) {
          const n = Math.floor((halfT * 2 - 1.5) / 3.6);
          for (let k = 0; k < n; k++) {
            const t = -halfT + 1.5 + (k + 0.5) * ((halfT * 2 - 3) / n);
            if (used.some(([a, b]) => t > a - 1 && t < b + 1)) continue;
            if (r() < (st && f === front ? 0.1 : 0.25)) continue;
            const wide = f === front && r() < 0.45 ? 2.2 : 1.5;
            const h = 0.95 + st2 * 2.7;
            const fp = at(t, h, 0.03); B.frame.add(fp[0], fp[1], fp[2], wide + 0.2, 1.35, 0.12, fry, frameC);
            const gp = at(t, h + 0.08, 0.075); B.glass.add(gp[0], gp[1], gp[2], wide - 0.05, 1.18, 0.06, fry, WIN_TINT[Math.floor(Math.abs(gp[0] * 7.3 + gp[2] * 3.1)) % WIN_TINT.length]);
            const mp = at(t, h + 0.08, 0.1); B.frame.add(mp[0], mp[1], mp[2], 0.05, 1.18, 0.03, fry, frameC); // slider split
            const sp = at(t, h - 0.08, 0.08); B.frame.add(sp[0], sp[1], sp[2], wide + 0.35, 0.08, 0.16, fry, 0xe8e2d6); // sill
            if (st && f === front) {
              if (st.awn) { const ap = at(t, h + 1.55, 0.45); this.detail.awn.push({ x: ap[0], y: ap[1], z: ap[2], w: wide + 0.5, d: 0.95, fry, tilt: 0.55 }); }
              if (st.grille) { for (let gx = -wide / 2 + 0.25; gx < wide / 2; gx += 0.35) { const gq = at(t + gx, h + 0.08, 0.12); B.trim.add(gq[0], gq[1], gq[2], 0.03, 1.18, 0.03, fry, st.grille); } const gh = at(t, h + 0.65, 0.12); B.trim.add(gh[0], gh[1], gh[2], wide, 0.03, 0.03, fry, st.grille); }
              if (st.shutters) for (const o of [-1, 1]) { const sq = at(t + o * (wide / 2 + 0.35), h, 0.06); B.trim.add(sq[0], sq[1], sq[2], 0.45, 1.35, 0.05, fry, st.shutters); }
            }
          }
        }
      }
    });
  }

  buildPools(D) {
    const B = this.B;
    for (const [x, z, L, W, ang] of D.pools) {
      if (Math.hypot(x - this.hx, z - this.hz) > this.bldR) continue;
      const y = this.y(x, z);
      B.coping.add(x, y - 0.2, z, L + 1.4, 0.32, W + 1.4, -ang, 0xffffff);
      B.water.add(x, y - 0.2, z, L, 0.36, W, -ang, 0xffffff);
      if (Math.hypot(x - this.hx, z - this.hz) < this.detailR) B.coping.add(x + Math.cos(ang) * (L / 2 + 2.4), y - 0.2, z + Math.sin(ang) * (L / 2 + 2.4), 3.2, 0.3, W + 3, -ang, 0xffffff); // deck
    }
  }

  buildWalls(D) {
    const B = this.B, R = this.q === 'low' ? 260 : 560;
    for (const [x0, z0, x1, z1] of D.walls) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (Math.hypot(cx - this.hx, cz - this.hz) > R) continue;
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0), y = Math.min(this.y(x0, z0), this.y(x1, z1)) - 0.2;
      const tone = [0xc9b79a, 0xbfae92, 0xd2c3a8, 0xb5a487][Math.floor(Math.abs(cx * 0.13 + cz * 0.07)) % 4];
      B.block.add(cx, y, cz, L + 0.2, 2.0, 0.2, -ang, tone);
      B.trim.add(cx, y + 2.0, cz, L + 0.24, 0.07, 0.26, -ang, 0xd9d0c0);
      this.addBox(cx, cz, L / 2 + 0.1, 0.12, ang, y, 2.05);
    }
  }

  // ---------- plants ----------
  // leaf textures drawn once: a cluster of small desert-tree leaves, and a palm frond (rib with leaflets)
  leafTextures() {
    if (this._leafTex) return this._leafTex;
    const mk = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const cluster = mk(256, 256, (c, w) => {
      c.strokeStyle = 'rgba(90,70,50,.9)'; c.lineWidth = 2;
      for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + Math.cos(a) * w * 0.42, w / 2 + Math.sin(a) * w * 0.42); c.stroke(); }
      for (let i = 0; i < 900; i++) {
        const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * w * 0.46, x = w / 2 + Math.cos(a) * rr, y = w / 2 + Math.sin(a) * rr;
        const l = 150 + Math.random() * 105, g = Math.floor(l), rC = Math.floor(l * (0.78 + Math.random() * 0.12)), bC = Math.floor(l * (0.55 + Math.random() * 0.1));
        c.fillStyle = `rgb(${rC},${g},${bC})`; c.beginPath(); c.ellipse(x, y, 3.5 + Math.random() * 4.5, 2 + Math.random() * 1.8, Math.random() * 3.14, 0, 6.28); c.fill();
      }
    });
    const frond = mk(64, 256, (c, w, h) => {
      for (let y = 6; y < h - 4; y += 3) {
        const t = y / h, len = (w / 2 - 2) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7);
        const l = 150 + Math.random() * 70; c.strokeStyle = `rgb(${Math.floor(l * 0.8)},${Math.floor(l)},${Math.floor(l * 0.5)})`; c.lineWidth = 2.2;
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w / 2 + s * len, y - 10 - len * 0.5); c.stroke(); }
      }
      c.strokeStyle = 'rgb(170,160,110)'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
    });
    return (this._leafTex = { cluster, frond });
  }
  plantGeos() {
    const merge = (parts) => {
      const pos = [], nor = [], uv = [];
      for (const g0 of parts) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); if (g.attributes.uv) uv.push(...g.attributes.uv.array); else for (let i = 0; i < g.attributes.position.count; i++) uv.push(0.5, 0.5); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
    };
    // palm crown: creased fronds with leaflet texture, drooping out from the top
    const crownOf = (nF, su, sv) => { const fronds = [];
      for (let i = 0; i < nF; i++) {
        const a = i / nF * Math.PI * 2 + (i % 2) * 0.12, up = i % 3 === 0 ? 0.6 : i % 3 === 1 ? 0.2 : -0.15, L = 2.8 + (i % 5) * 0.2;
        const g = new THREE.PlaneGeometry(1, 1, su, sv); const p = g.attributes.position, uvA = g.attributes.uv;
        for (let k = 0; k < p.count; k++) {
          const u = uvA.getX(k), v = uvA.getY(k), x = v * L, side = (u - 0.5) * 2;
          const wdt = 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.05 + 0.04)), 0.6);
          p.setXYZ(k, x, up * x - 0.13 * x * x + Math.abs(side) * wdt * 0.35, side * wdt);
        }
        g.rotateY(a); g.computeVertexNormals(); fronds.push(g);
      }
      return merge(fronds); };
    const crown = this.q === 'high' ? crownOf(26, 4, 16) : crownOf(18, 2, 10), crownLo = crownOf(10, 2, 6);
    const trunk = new THREE.CylinderGeometry(0.2, 0.3, 1, this.q === 'high' ? 18 : 12, this.q === 'high' ? 40 : 20).translate(0, 0.5, 0), trunkLo = new THREE.CylinderGeometry(0.2, 0.3, 1, 8, 6).translate(0, 0.5, 0);
    { const p = trunk.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), ring = 1 + 0.08 * Math.abs(Math.sin(y * 40)) + (y > 0.93 ? 0.5 : 0); p.setX(k, p.getX(k) * ring); p.setZ(k, p.getZ(k) * ring); } trunk.computeVertexNormals(); }
    // broadleaf / mesquite canopy: leaf-cluster cards spread through an ellipsoid, with normals pointing out so it shades like a round crown
    const cards = (n, seed) => {
      const rr = rnd(seed), parts = [];
      for (let i = 0; i < n; i++) {
        const th = rr() * 6.28, ph = Math.acos(rr() * 1.6 - 0.6), rad = 0.55 + rr() * 0.45;
        const cx = Math.sin(ph) * Math.cos(th) * rad * 1.15, cy = Math.cos(ph) * rad * 0.75, cz = Math.sin(ph) * Math.sin(th) * rad * 1.15;
        const g = new THREE.PlaneGeometry(1.25, 1.25); g.rotateX(-Math.PI / 2 + (rr() - 0.5) * 1.6); g.rotateY(rr() * 6.28); g.translate(cx, cy, cz);
        const p = g.attributes.position, nr = g.attributes.normal;
        for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3(p.getX(k), p.getY(k) + 0.25, p.getZ(k)).normalize(); nr.setXYZ(k, v.x, v.y, v.z); }
        parts.push(g);
      }
      return merge(parts);
    };
    const canopy = cards(this.q === 'high' ? 70 : this.q === 'medium' ? 40 : 24, 7), bush = cards(this.q === 'high' ? 18 : 10, 11);
    const sag = merge([new THREE.CylinderGeometry(0.32, 0.36, 5, 12, 1, true).translate(0, 2.5, 0), new THREE.SphereGeometry(0.32, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 5, 0),
      new THREE.CylinderGeometry(0.22, 0.22, 1.2, 8, 1, true).rotateZ(Math.PI / 2).translate(0.75, 2.2, 0), new THREE.CylinderGeometry(0.22, 0.22, 1.8, 8, 1, true).translate(1.3, 3.0, 0), new THREE.SphereGeometry(0.22, 8, 2, 0, Math.PI * 2, 0, Math.PI / 2).translate(1.3, 3.9, 0),
      new THREE.CylinderGeometry(0.2, 0.2, 1.0, 8, 1, true).rotateZ(Math.PI / 2).translate(-0.65, 2.8, 0), new THREE.CylinderGeometry(0.2, 0.2, 1.4, 8, 1, true).translate(-1.1, 3.4, 0), new THREE.SphereGeometry(0.2, 8, 2, 0, Math.PI * 2, 0, Math.PI / 2).translate(-1.1, 4.1, 0)]);
    // fan palm skirt: the shag of dead fronds hanging under the crown
    const skirt = new THREE.CylinderGeometry(0.55, 0.34, 1, 28, 8, true).translate(0, -0.5, 0);
    { const p = skirt.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 + (Math.random() - 0.5) * 0.35 + 0.12 * Math.sin(Math.atan2(p.getZ(k), p.getX(k)) * 14); p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); } skirt.computeVertexNormals(); }
    // bare dead tree: a few forking limbs
    const limbs = [], rr = rnd(33);
    const limb = (x, y, z, dx, dy, dz, len, rad, depth) => {
      const g = new THREE.CylinderGeometry(rad * 0.65, rad, len, 5, 1, true); g.translate(0, len / 2, 0);
      const dir = new THREE.Vector3(dx, dy, dz).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); g.translate(x, y, z); limbs.push(g);
      if (depth <= 0) return;
      const ex = x + dir.x * len, ey = y + dir.y * len, ez = z + dir.z * len;
      for (let i = 0; i < 3; i++) { const a = rr() * 6.28; limb(ex, ey, ez, dir.x + Math.cos(a) * 0.8, dir.y + 0.3, dir.z + Math.sin(a) * 0.8, len * (0.6 + rr() * 0.15), rad * 0.6, depth - 1); }
    };
    limb(0, 0, 0, 0.05, 1, 0.02, 2.4, 0.22, 3);
    const dead = merge(limbs);
    // organ pipe cactus: a clump of ribbed stems from one base
    const stems = [];
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + rr(), r0 = i ? 0.35 : 0, hgt = 2.2 + rr() * 1.6; const g = new THREE.CylinderGeometry(0.11, 0.13, hgt, 8, 1); g.translate(0, hgt / 2, 0); g.rotateZ((rr() - 0.5) * 0.2); g.rotateX((rr() - 0.5) * 0.2); g.translate(Math.cos(a) * r0, 0, Math.sin(a) * r0); stems.push(g); }
    const organ = merge(stems);
    // shade tree trunk that forks into limbs reaching up into the crown
    const sparts = [new THREE.CylinderGeometry(0.12, 0.2, 0.75, 14, 6).translate(0, 0.375, 0)];
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + 0.4, g = new THREE.CylinderGeometry(0.045, 0.09, 0.6, 10, 3); g.translate(0, 0.3, 0); g.rotateZ(0.55 + (i % 2) * 0.2); g.rotateY(a); g.translate(0, 0.68, 0); sparts.push(g); }
    const stem = mergeGeometries(sparts.map(g => g.toNonIndexed()));
    const lparts = [new THREE.CylinderGeometry(0.12, 0.2, 0.75, 6, 1).translate(0, 0.375, 0)];
    for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(0.05, 0.09, 0.6, 4, 1); g.translate(0, 0.3, 0); g.rotateZ(0.6); g.rotateY(i / 3 * 6.28 + 0.4); g.translate(0, 0.68, 0); lparts.push(g); }
    const stemLo = mergeGeometries(lparts.map(g => g.toNonIndexed())), canopyLo = cards(this.q === 'high' ? 34 : 18, 7);
    return { stemLo, canopyLo, crown, crownLo, trunk, trunkLo, canopy, bush, sag, skirt, dead, organ, stem, blob: new THREE.IcosahedronGeometry(1, 2) };
  }
  buildPlants(D, r) {
    const G = this.plantGeos(), T = this.leafTextures(), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
    const a2c = this.q !== 'low';
    const dark = (hex) => new THREE.Color(hex).multiplyScalar(0.55).getHex();
    const leaf = std({ map: T.frond, side: THREE.DoubleSide, roughness: 0.75, alphaTest: 0.45, alphaToCoverage: a2c });
    const foliage = std({ map: T.cluster, side: THREE.DoubleSide, roughness: 0.85, alphaTest: 0.35, alphaToCoverage: a2c });
    // saguaro ribs: vertical grooves from a bump pattern around the stem
    const sagMat = surface(std({ color: 0x5d7a3e, roughness: 0.7 }), { scale: 3, strength: 0.15, bump: 0.004 });
    const P = {
      trunk: new Batch(G.trunk, surface(std({ color: 0x8a7458 }), { scale: 2, strength: 0.4, bump: 0.02 })), crown: new Batch(G.crown, leaf), crownLo: new Batch(G.crownLo, leaf), trunkLo: new Batch(G.trunkLo, std({ color: 0x8a7458 })),
      stem: new Batch(G.stem, surface(std({ color: 0x5a4632 }), { scale: 3, strength: 0.4, bump: 0.02 })),
      stemLo: new Batch(G.stemLo, std({ color: 0x5a4632 })), canopyLo: new Batch(G.canopyLo, foliage),
      core: new Batch(G.blob, std({ flatShading: true, roughness: 1 })), canopy: new Batch(G.canopy, foliage),
      sag: new Batch(G.sag, sagMat), shrub: new Batch(G.bush, foliage), shrubCore: new Batch(G.blob, std({ flatShading: true, roughness: 1 })),
      skirt: new Batch(G.skirt, std({ color: 0x8a7050, roughness: 1, side: THREE.DoubleSide })), dead: new Batch(G.dead, std({ color: 0x6a5a4a, roughness: 1 })),
      organ: new Batch(G.organ, surface(std({ color: 0x5a7a44, roughness: 0.75 }), { scale: 4, strength: 0.2, bump: 0.004 })),
    };
    // the trees and cactus seen in each yard on Paradise Dr (from the street video)
    for (const [kind, x, z, s] of this.streetPlants) {
      const y = this.y(x, z), rot = r() * 6.28;
      if (kind === 'fan') { const h = 13 + r() * 4; P.trunk.add(x, y, z, 0.8, h, 0.8, 0, 0xffffff); P.skirt.add(x, y + h - 0.6, z, 1.4, 3.2, 1.4, rot, 0xffffff); P.crown.add(x, y + h - 0.3, z, 0.95, 0.95, 0.95, rot, 0x8fae5a); this.addBox(x, z, 0.3, 0.3, 0, y, h, true); }
      else if (kind === 'dead') { P.dead.add(x, y, z, s, s * 1.15, s, rot, 0xffffff); this.addBox(x, z, 0.25, 0.25, 0, y, 3, true); }
      else if (kind === 'organ') { P.organ.add(x, y, z, s, s, s, rot, 0xffffff); this.addBox(x, z, 0.5, 0.5, 0, y, 2.5, true); }
      else {
        const big = kind === 'mesq' ? 0.8 : 1.6, sz = s * big, h = (kind === 'mesq' ? 1.6 : 2.6) * sz;
        const col = kind === 'rust' ? 0xb07a44 : kind === 'mesq' ? 0x9aae62 : pick(r, [0x7aa24a, 0x84aa52, 0x6e9a44]);
        P.stem.add(x, y, z, 0.65 * sz, h, 0.65 * sz, 0, 0xffffff);
        P.canopy.add(x, y + h + 0.8 * sz, z, 2.0 * sz, 1.6 * sz, 2.0 * sz, rot, col);
        this.addBox(x, z, 0.3, 0.3, 0, y, h, true);
      }
    }
    const R = this.q === 'low' ? 220 : this.q === 'medium' ? 420 : 650;
    for (const [x, z, kind, s] of D.trees) {
      const d = Math.hypot(x - this.hx, z - this.hz); if (d > R || inStreet(this, x, z, -6)) continue; // the street itself uses the video's yards
      const y = this.y(x, z), rot = r() * 6.28;
      if (kind === 'p') { const h = (7 + r() * 6) * s, near = d < 140; (near ? P.trunk : P.trunkLo).add(x, y, z, 1, h, 1, 0, 0xffffff); (near ? P.crown : P.crownLo).add(x, y + h - 0.2, z, s, s, s, rot, pick(r, [0x8fae5a, 0x9ab862, 0xa4bc68])); if (inStreet(this, x, z, 20)) this.addBox(x, z, 0.3, 0.3, 0, y, h, true); }
      else if (kind === 't' || kind === 'o') {
        const big = kind === 't' ? 1.5 : 1.05, h = 2.2 * s * big, col = kind === 't' ? pick(r, [0x8fae5a, 0x9cb560, 0x86a452]) : pick(r, [0xa6b088, 0xb0b890]);
        const nr = d < 160; (nr ? P.stem : P.stemLo).add(x, y, z, s * big, h, s * big, 0, 0xffffff);
        (nr ? P.canopy : P.canopyLo).add(x, y + h + 0.6 * s * big, z, 1.7 * s * big, 1.5 * s * big, 1.7 * s * big, rot, col);
        if (inStreet(this, x, z, 20)) this.addBox(x, z, 0.25, 0.25, 0, y, h, true);
      }
      else if (kind === 's') { P.sag.add(x, y, z, s, s * (0.9 + r() * 0.5), s, rot, 0xffffff); }
      else { const col = pick(r, [0x9aa858, 0xa8b468, 0x8a9a50, 0xb0a070, 0xc08aa0]); P.shrub.add(x, y + 0.45 * s, z, 0.9 * s, 0.6 * s, 0.9 * s, rot, col); P.shrubCore.add(x, y + 0.3 * s, z, 0.6 * s, 0.4 * s, 0.6 * s, rot, dark(col)); }
    }
    for (const k in P) if (P[k] instanceof Batch) P[k].build(this.scene, { cast: this.q !== 'low' && k !== 'shrub' && k !== 'shrubCore', receive: true, near: { x: this.hx, z: this.hz, r: 280 } });
  }

  // ---------- cars ----------
  carGeos(lod = 'hi') {
    this._carGeoL = this._carGeoL || {}; if (this._carGeoL[lod]) return this._carGeoL[lod];
    const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const se = (c, n) => Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    // a smooth body lofted along the car: rounded-square sections whose width and height follow the car's lines
    const loft = (xs, ring, section, uvFn, capEnds) => {
      const pos = [], uv = [], idx = [], R = ring;
      xs.forEach((x, i) => { const pts = section(x); pts.forEach(([y, z], j) => { pos.push(x, y, z); uv.push(uvFn ? uvFn(i / (xs.length - 1), j / (R - 1))[0] : i / (xs.length - 1), uvFn ? uvFn(i / (xs.length - 1), j / (R - 1))[1] : j / (R - 1)); }); });
      for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = a + R; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      if (capEnds) for (const [i, flip] of [[0, true], [xs.length - 1, false]]) { // close the nose and tail
        const c = pos.length / 3, base = i * R; let cy = 0; for (let j = 0; j < R; j++) cy += pos[(base + j) * 3 + 1]; pos.push(xs[i], cy / R, 0); uv.push(0.5, 0.5);
        for (let j = 0; j < R - 1; j++) flip ? idx.push(c, base + j, base + j + 1) : idx.push(c, base + j + 1, base + j);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      return g.toNonIndexed();
    };
    const bx = (sx, sy, sz, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
    const mk = (S) => {
      const { L, W, yb, belt, roof, gx, wr, kind } = S, hl = L / 2;
      const endK = (x) => { const d = hl - Math.abs(x); return d > 0.4 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(1 - d / 0.4, 2))); };
      const RES = lod === 'lo' ? 0.3 : this.q === 'high' ? 1 : this.q === 'medium' ? 0.6 : 0.4, NB = Math.round(34 * RES) | 1, NS = Math.round(46 * RES), xsB = Array.from({ length: NS }, (_, i) => -hl + L * i / (NS - 1));
      const body = loft(xsB, NB, (x) => {
        const k = endK(x), hw = W / 2 * (0.6 + 0.4 * k), top = belt(x), bot = yb + (1 - k) * 0.12, yc = (top + bot) / 2, hh = (top - bot) / 2;
        return Array.from({ length: NB }, (_, j) => { const a = -Math.PI / 2 + (j / (NB - 1)) * Math.PI * 2, cy = se(Math.sin(a), 5), cz = se(Math.cos(a), 5); return [yc + hh * cy, hw * cz * (1 + 0.035 * (1 - cy * cy))]; });
      }, null, true);
      // greenhouse: glass and pillars in one shell, painted through a mask so the pillars and roof take the car's color
      const NG = Math.round(24 * RES), NGS = Math.round(30 * RES), [xr, xf] = gx, xsG = Array.from({ length: NGS }, (_, i) => xr + (xf - xr) * i / (NGS - 1));
      const cab = loft(xsG, NG, (x) => {
        const bot = belt(x) - 0.06, top = Math.max(bot + 0.001, roof(x)), hw = W / 2 * (0.6 + 0.4 * endK(x)) - 0.05;
        return Array.from({ length: NG }, (_, j) => { const a = Math.PI - (j / (NG - 1)) * Math.PI, cz = se(Math.cos(a), 3), cy = se(Math.sin(a), 3); const t = cy; return [bot + (top - bot) * cy, hw * cz * (1 - 0.2 * t)]; });
      }, (u, v) => [u, v], false);
      // dark parts: wheel arches, grille, bumper strips, side skirts, mirrors' glass, truck bed; and the lights
      const dark = [], head = [], tail = [], paintBits = [];
      for (const wx of [S.wb[0], -S.wb[1]]) for (const sd of [-1, 1]) { const t = new THREE.TorusGeometry(wr + 0.07, 0.055, lod === 'lo' ? 3 : this.q === 'high' ? 8 : 5, lod === 'lo' ? 6 : this.q === 'high' ? 24 : 12, Math.PI).toNonIndexed(); t.translate(wx, wr, sd * (W / 2 - 0.02)); dark.push(t); }
      dark.push(bx(0.08, 0.2, W * 0.46, hl - 0.05, yb + 0.34, 0), bx(0.1, 0.09, W * 0.9, hl - 0.06, yb + 0.07, 0), bx(0.1, 0.09, W * 0.9, -hl + 0.06, yb + 0.07, 0));
      for (const sd of [-1, 1]) dark.push(bx(L * 0.42, 0.06, 0.04, 0, yb + 0.03, sd * (W / 2 - 0.01)));
      if (kind === 'truck') dark.push(bx(1.95, 0.03, W - 0.36, -hl + 1.15, belt(-hl + 1.15) + 0.005, 0));
      for (const sd of [-1, 1]) {
        head.push(bx(0.08, 0.12, 0.38, hl - 0.1, yb + 0.5, sd * (W / 2 - 0.3))); tail.push(bx(0.08, 0.15, 0.36, -hl + 0.08, yb + 0.52, sd * (W / 2 - 0.27)));
        { const mg = new THREE.SphereGeometry(1, lod === 'lo' ? 6 : 10, lod === 'lo' ? 4 : 7).toNonIndexed(); mg.scale(0.07, 0.07, 0.12); mg.translate(xf - 0.22, belt(xf - 0.2) + 0.12, sd * (W / 2 + 0.12)); paintBits.push(mg); paintBits.push(bx(0.06, 0.04, 0.12, xf - 0.18, belt(xf - 0.2) + 0.05, sd * (W / 2 + 0.03))); } // mirrors on short stalks
        dark.push(bx(0.02, 0.012, 0.16, 0.15, belt(0.15) - 0.12, sd * (W / 2 + 0.005)), bx(0.02, 0.012, 0.16, -0.85, belt(-0.85) - 0.12, sd * (W / 2 + 0.005))); // door handles
      }
      return { body: mergeGeometries([body, ...paintBits]), cab, trim: mergeGeometries([mergeGeometries(dark), mergeGeometries(head), mergeGeometries(tail)], true), wb: S.wb, mask: S.mask };
    };
    const sedan = mk({ kind: 'sedan', L: 4.75, W: 1.84, yb: 0.3, wr: 0.33, wb: [1.42, 1.45], gx: [-1.65, 1.0],
      belt: (x) => 0.66 + 0.2 * sstep(2.4, 0.9, x), roof: (x) => 0.86 + 0.56 * sstep(1.0, 0.1, x) * sstep(-1.65, -0.85, x), mask: [0.3, 0.49, 0.64] });
    const suv = mk({ kind: 'suv', L: 4.7, W: 1.92, yb: 0.42, wr: 0.38, wb: [1.48, 1.5], gx: [-2.3, 1.2],
      belt: (x) => 0.96 + 0.12 * sstep(2.35, 1.3, x), roof: (x) => 1.08 + 0.66 * sstep(1.2, 0.45, x) * sstep(-2.32, -2.12, x), mask: [0.06, 0.54, 0.79] });
    const truck = mk({ kind: 'truck', L: 5.6, W: 1.98, yb: 0.46, wr: 0.4, wb: [1.9, 1.75], gx: [-0.8, 1.55],
      belt: (x) => 1.02 + 0.16 * sstep(2.8, 1.6, x), roof: (x) => 1.18 + 0.68 * sstep(1.55, 0.85, x) * sstep(-0.8, -0.7, x), mask: [0.04, 0.38, 0.7] });
    // wheel: tire with sidewall bulge, a spoked silver rim and hub (two material groups)
    const hiQ = this.q === 'high' && lod !== 'lo', tire = new THREE.TorusGeometry(0.78, 0.24, hiQ ? 12 : 6, hiQ ? 28 : 16).toNonIndexed(); tire.scale(1, 1, 0.45);
    const lo = lod === 'lo'; if (lo) { tire.dispose(); }
    const tireG = lo ? new THREE.TorusGeometry(0.78, 0.24, 4, 10).toNonIndexed().scale(1, 1, 0.45) : tire;
    const rim = [new THREE.CylinderGeometry(0.6, 0.6, 0.2, hiQ ? 28 : lo ? 8 : 14).rotateX(Math.PI / 2).toNonIndexed()];
    if (!lo) for (let i = 0; i < 6; i++) { const sp = new THREE.BoxGeometry(0.1, 0.5, 0.06).toNonIndexed(); sp.translate(0, 0.32, 0.11); sp.rotateZ(i * Math.PI / 3); rim.push(sp); }
    rim.push(new THREE.CylinderGeometry(0.16, 0.16, 0.08, lo ? 6 : 16).rotateX(Math.PI / 2).translate(0, 0, 0.14).toNonIndexed());
    const wheel = mergeGeometries([tireG, mergeGeometries(rim)], true);
    const out = { sedan, suv, truck, wheel };
    for (const k of ['sedan', 'suv', 'truck']) out[k].wb = [...out[k].wb, { sedan: 0.33, suv: 0.38, truck: 0.4 }[k]];
    return (this._carGeoL[lod] = out);
  }
  // window mask for a greenhouse: white where the car's paint shows (roof, pillars), dark glass elsewhere
  glassMask(kind, [ur, ub, uf]) {
    this._masks = this._masks || {}; if (this._masks[kind]) return this._masks[kind];
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), S = 256;
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S);
    const glass = (u0, u1, v0, v1) => { const g = c.createLinearGradient(0, v0 * S, 0, v1 * S); g.addColorStop(0, '#0b0e12'); g.addColorStop(0.5, '#1c232b'); g.addColorStop(1, '#0b0e12'); c.fillStyle = g; c.fillRect(u0 * S, v0 * S, (u1 - u0) * S, (v1 - v0) * S); };
    glass(0.0, 1.0, 0.06, 0.31); glass(0.0, 1.0, 0.69, 0.94); // side windows
    glass(uf, 1.0, 0.25, 0.75); if (ur > 0.03) glass(0.0, ur, 0.25, 0.75); // windshield, back glass
    c.fillStyle = '#ffffff';
    for (const [u, w] of [[uf, 0.035], [ur, kind === 'sedan' ? 0.09 : 0.03], [ub, 0.03]]) for (const [v0, v1] of [[0.04, 0.33], [0.67, 0.96]]) c.fillRect((u - w / 2) * S, v0 * S, w * S, (v1 - v0) * S);
    if (kind === 'suv') for (const [v0, v1] of [[0.04, 0.33], [0.67, 0.96]]) c.fillRect((ur + 0.23) * S, v0 * S, 0.025 * S, (v1 - v0) * S);
    c.fillRect(0, 0, S, 0.05 * S); c.fillRect(0, 0.95 * S, S, 0.05 * S);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (this._masks[kind] = t);
  }
  carMats() {
    if (this._carMats) return this._carMats;
    const hi = this.q === 'high';
    const paintOf = (o = {}) => hi ? new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.2, ...o })
      : new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.28, envMapIntensity: 1.25, ...o });
    const G = this.carGeos();
    this._carMats = {
      paint: paintOf(),
      cab: { sedan: paintOf({ map: this.glassMask('sedan', G.sedan.mask), roughness: 0.12 }), suv: paintOf({ map: this.glassMask('suv', G.suv.mask), roughness: 0.12 }), truck: paintOf({ map: this.glassMask('truck', G.truck.mask), roughness: 0.12 }) },
      tire: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 }),
      rim: new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.3 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.6 }),
      head: new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.1, metalness: 0.4, emissive: 0x605a50, envMapIntensity: 1.5 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x9a0c0c, roughness: 0.2, emissive: 0x3a0404 }),
    };
    return this._carMats;
  }
  buildCars(D, r) {
    const M = this.carMats(), kinds = ['sedan', 'suv', 'truck'];
    const near = { sedan: [], suv: [], truck: [] }, far = { sedan: [], suv: [], truck: [] };
    const R = this.q === 'low' ? 180 : this.q === 'medium' ? 320 : 420;
    for (const [x, z, ang, seed] of D.cars) {
      const d = Math.hypot(x - this.hx, z - this.hz); if (d > R || d < 12 || inStreet(this, x, z, 4)) continue; // Paradise Dr gets the cars seen in the video
      const kind = kinds[seed % 3], col = CAR_COLS[seed % CAR_COLS.length];
      (d < 110 ? near : far)[kind].push([x, z, ang, col]);
      if (inStreet(this, x, z, 40)) this.addBox(x, z, 0.95, kind === 'truck' ? 2.8 : 2.35, -ang, this.y(x, z), 1.7);
    }
    // the driveway and curb cars on Paradise Dr, from the street video
    for (const [kind, x, z, ang, col] of this.detail.cars) {
      near[kind].push([x, z, ang, col]);
      this.addBox(x, z, 0.98, kind === 'truck' ? 2.85 : 2.4, -ang, this.y(x, z), kind === 'sedan' ? 1.45 : 1.85);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color(), ws = new THREE.Vector3();
    for (const [lod, items] of [['hi', near], ['lo', far]]) for (const kind of kinds) {
      const list = items[kind]; if (!list.length) continue;
      const G = this.carGeos(lod), g = G[kind], n = list.length;
      const body = new THREE.InstancedMesh(g.body, M.paint, n), cab = new THREE.InstancedMesh(g.cab, M.cab[kind], n), trim = new THREE.InstancedMesh(g.trim, [M.dark, M.head, M.tail], n);
      const wheels = new THREE.InstancedMesh(G.wheel, [M.tire, M.rim], n * 4);
      const [wx, wz, wr] = g.wb; ws.set(wr, wr, 1);
      list.forEach(([x, z, ang, col], i) => {
        const y = this.y(x, z); e.set(0, ang - Math.PI / 2, 0); q.setFromEuler(e); p.set(x, y, z); m.compose(p, q, s);
        body.setMatrixAt(i, m); body.setColorAt(i, c.set(col)); cab.setMatrixAt(i, m); cab.setColorAt(i, c); trim.setMatrixAt(i, m);
        [[wx, 1], [wx, -1], [-wz, 1], [-wz, -1]].forEach(([ox, sd], k) => {
          const lz = sd * 0.82, cs = Math.cos(ang - Math.PI / 2), sn = Math.sin(ang - Math.PI / 2);
          p.set(x + ox * cs + lz * sn, y + wr, z - ox * sn + lz * cs); m.compose(p, q, ws); wheels.setMatrixAt(i * 4 + k, m);
        });
      });
      for (const im of [body, cab, trim, wheels]) { im.castShadow = this.q !== 'low' && im !== trim; im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im); }
    }
  }
  carMesh(kind, color) {
    const G = this.carGeos(), M = this.carMats(), g = new THREE.Group(), w = G[kind];
    const paint = M.paint.clone(); paint.color.set(color);
    const cabM = M.cab[kind].clone(); cabM.color.set(color);
    g.add(new THREE.Mesh(w.body, paint), new THREE.Mesh(w.cab, cabM), new THREE.Mesh(w.trim, [M.dark, M.head, M.tail]));
    const [wx, wz, wr] = w.wb;
    for (const [ox, sd] of [[wx, 1], [wx, -1], [-wz, 1], [-wz, -1]]) { const t = new THREE.Mesh(G.wheel, [M.tire, M.rim]); t.position.set(ox, wr, sd * 0.82); t.scale.set(wr, wr, 1); g.add(t); }
    g.traverse(o => { if (o.isMesh) o.castShadow = this.q !== 'low'; });
    g.userData.paint = paint;
    return g;
  }

  streetLights(D) {
    const B = this.B;
    for (const [code, , pts] of D.roads) {
      if (code !== 's' && code !== 't') continue;
      let acc = 0;
      for (let i = 0; i < pts.length - 2; i += 2) {
        const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3], L = Math.hypot(bx - ax, bz - az); if (!L) continue;
        const dx = (bx - ax) / L, dz = (bz - az) / L, off = ROAD_W[code] / 2 + 1.2;
        for (let t = (45 - acc % 45); t < L; t += 45) {
          const x = ax + dx * t - dz * off, z = az + dz * t + dx * off;
          if (Math.hypot(x - this.hx, z - this.hz) > 600) continue;
          const y = this.y(x, z), ry = Math.atan2(-dz, dx);
          B.pole.add(x, y, z, 1, 8.5, 1, 0, 0xffffff);
          B.trim.add(x + dz * 1.2, y + 8.4, z - dx * 1.2, 0.12, 0.12, 2.6, Math.atan2(dz, -dx) + Math.PI / 2, 0x8d9094);
          B.lamp.add(x + dz * 2.4, y + 8.2, z - dx * 2.4, 0.7, 0.18, 0.35, ry, 0xffffff);
          if (Math.hypot(x - this.hx, z - this.hz) < 300) this.addBox(x, z, 0.15, 0.15, 0, y, 8, true);
        }
        acc += L;
      }
    }
  }

  // Paradise Dr: curved-arm street lights on the south curb, wood power poles along the back lot lines, and their wires
  paradiseUtilities() {
    const B = this.B, rz = this.hz - 22, pos = [];
    for (const dx of [-15, -100, -190, -280, -360]) { // street lights
      const x = this.hx + dx, z = rz + 5.6, y = this.y(x, z);
      B.pole.add(x, y, z, 1, 8.2, 1, 0, 0xffffff);
      B.trim.add(x, y + 8.1, z - 1.1, 0.1, 0.1, 2.3, 0, 0x8d9094);
      B.lamp.add(x, y + 7.95, z - 2.3, 0.35, 0.16, 0.75, 0, 0xffffff);
      this.addBox(x, z, 0.15, 0.15, 0, y, 8, true);
    }
    const wood = 0x5a4632, lines = [];
    for (const lz of [rz - 47, rz + 46]) {
      let prev = null;
      for (let dx = 30; dx >= -395; dx -= 43) {
        const x = this.hx + dx, z = lz, y = this.y(x, z), h = 10.5;
        B.trim.add(x, y, z, 0.3, h, 0.3, 0, wood);
        B.trim.add(x, y + h - 0.5, z, 0.12, 0.12, 2.2, 0, wood); // cross arm
        B.ac.add(x + 0.35, y + h - 1.8, z, 0.5, 0.8, 0.5, 0, 0xffffff); // transformer can
        this.addBox(x, z, 0.2, 0.2, 0, y, h, true);
        const top = [[x, y + h - 0.4, z - 0.9], [x, y + h - 0.4, z], [x, y + h - 0.4, z + 0.9]];
        if (prev) for (let k = 0; k < 3; k++) { // three sagging wires per span
          const a = prev[k], b = top[k];
          for (let i = 0; i < 8; i++) { const t0 = i / 8, t1 = (i + 1) / 8, sag = (t) => 0.9 * 4 * t * (1 - t);
            lines.push(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0 - sag(t0), a[2] + (b[2] - a[2]) * t0, a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1 - sag(t1), a[2] + (b[2] - a[2]) * t1); }
        }
        pos.push(top[1]); prev = top;
      }
    }
    // a service drop from the nearest pole to each house on the street, and a couple of lines crossing it
    for (const h of this.houses || []) {
      if (!inStreet(this, h.x, h.z, -4)) continue;
      let best = pos[0]; for (const p of pos) if (Math.hypot(p[0] - h.x, p[2] - h.z) < Math.hypot(best[0] - h.x, best[2] - h.z)) best = p;
      const ex = h.x, ey = h.base + h.wallH + 0.8, ez = h.z + Math.sign(best[2] - h.z) * 5;
      for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, sag = (t) => 0.5 * 4 * t * (1 - t);
        lines.push(best[0] + (ex - best[0]) * t0, best[1] + (ey - best[1]) * t0 - sag(t0), best[2] + (ez - best[2]) * t0, best[0] + (ex - best[0]) * t1, best[1] + (ey - best[1]) * t1 - sag(t1), best[2] + (ez - best[2]) * t1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    this.scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.75 })));
  }

  homeExtras(D) {
    const B = this.B, home = this.houses.reduce((a, h) => (Math.hypot(h.x - this.hx, h.z - this.hz) < Math.hypot(a.x - this.hx, a.z - this.hz) ? h : a));
    this.home = home;
    const main = home.rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
    const [cx, cz, L, Dp] = main, ang = home.ang, f = home.front >= 0 ? home.front : 3;
    const nu = [1, -1, 0, 0][f], nv = [0, 0, 1, -1][f], c = Math.cos(ang), s = Math.sin(ang);
    const nx = nu * c - nv * s, nz = nu * s + nv * c, tx = -nv * c - nu * s, tz = -nv * s + nu * c;
    const halfN = nu ? L / 2 : Dp / 2, halfT = nu ? Dp / 2 : L / 2, side = home.side ?? 1;
    const P = (t, n) => new THREE.Vector3(cx + nx * (halfN + n) + tx * t, 0, cz + nz * (halfN + n) + tz * t);
    const fry = Math.atan2(nx, nz);
    const sign = textSprite(HOME.address, { size: 46, bg: 'rgba(30,20,10,.7)', color: '#ffe2b0', scale: 1.6 });
    sign.position.set(cx, this.y(cx, cz) + 7.5, cz); this.scene.add(sign); this.homeSign = sign;
    const np = P(side * -1.5, 0.15), num = textSprite('3301', { size: 40, bg: 'rgba(20,20,20,.85)', color: '#fff', scale: 0.6 });
    num.position.set(np.x, this.y(np.x, np.z) + 2.5, np.z); this.scene.add(num);
    // garage end of the front, driveway out to the street
    const gt = side * (halfT - 3.0), curb = 8.0;
    const mb = P(gt - side * 4.2, curb - 0.6);
    B.trim.add(mb.x, this.y(mb.x, mb.z), mb.z, 0.12, 1.1, 0.12, fry, 0x333333);
    B.trim.add(mb.x, this.y(mb.x, mb.z) + 1.1, mb.z, 0.6, 0.35, 0.35, fry, 0x22303a);
    const hp = P(gt + side * 2.9, curb - 1.0); const hy = this.y(hp.x, hp.z);
    B.pole.add(hp.x, hy, hp.z, 1, 3.05, 1, 0, 0x3a3a3a);
    const bb = P(gt + side * 2.9, curb - 1.15);
    B.trim.add(bb.x, hy + 2.95, bb.z, 1.8, 1.05, 0.06, fry, 0xffffff);
    const rim = P(gt + side * 2.9, curb - 1.5); B.trim.add(rim.x, hy + 3.05, rim.z, 0.46, 0.03, 0.46, fry, 0xff5a1f);
    // a couple of family cars in the driveway
    // as in the street video: a silver sedan and a dark gray SUV on the gravel pad, a red SUV at the curb
    const car1 = P(gt + 1.3 * side, 4.5), car2 = P(gt - 1.3 * side, 3.6);
    for (const [pt, kind, col] of [[car1, 'sedan', 0xb4b8bc], [car2, 'suv', 0x4a5258]]) {
      const m = this.carMesh(kind, col); m.position.set(pt.x, this.y(pt.x, pt.z), pt.z); m.rotation.y = Math.atan2(-nz, nx); this.scene.add(m);
      this.addBox(pt.x, pt.z, 1, kind === 'truck' ? 2.8 : 2.4, Math.atan2(-nx, nz), this.y(pt.x, pt.z), 1.8);
    }
    { const cp = P(gt - side * 7, curb + 1.3), m = this.carMesh('suv', 0x8a1c22); m.position.set(cp.x, this.y(cp.x, cp.z), cp.z); m.rotation.y = Math.atan2(-tz, tx); this.scene.add(m); this.addBox(cp.x, cp.z, 1, 2.4, Math.atan2(-tx, tz), this.y(cp.x, cp.z), 1.8); }
    const spots = { garage: P(gt + side * 0.2, 1.6), porch: P(gt - side * 4.4, 1.3), hoop: P(gt + side * 2.9, curb - 4.4), yard: P(-gt * 0.4, 4.5) };
    for (const def of PEOPLE) {
      const npc = new NPC(def, spots[def.spot]); npc.group.rotation.y = fry;
      if (def.spot === 'yard') npc.yardAxes = { nx, nz, tx, tz };
      if (def.spot === 'hoop') {
        npc.ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd8641e, roughness: 0.7 }));
        npc.ball.position.set(-0.35, 0.5, 0.35); npc.group.add(npc.ball);
      }
      this.scene.add(npc.group); this.npcs.push(npc);
    }
    const sp = P(0, 6.5); this.spawn = { x: sp.x, z: sp.z, yaw: Math.atan2(nx, nz) };
    // front-yard points used for ground pickups
    this.yardPts = [P(-gt, 3), P(gt, curb + 9), P(0, -halfN * 2 - 6)];
  }

  // generic houses past the real data so the horizon reads as the Phoenix grid
  cityFill(r) {
    if (this.q === 'low') return;
    const B = this.B, R0 = this.bldR, R1 = this.q === 'medium' ? 1300 : 1700, w = this.world, cell = 8;
    const N = Math.ceil(R1 * 2 / cell), occ = new Uint8Array(N * N);
    const mark = (x, z, rad) => { const i0 = Math.floor((x - this.hx + R1 - rad) / cell), i1 = Math.floor((x - this.hx + R1 + rad) / cell), j0 = Math.floor((z - this.hz + R1 - rad) / cell), j1 = Math.floor((z - this.hz + R1 + rad) / cell); for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) occ[j * N + i] = 1; };
    for (const [code, , pts] of this.data.roads) for (let i = 0; i < pts.length - 2; i += 2) { const L = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]), n = Math.ceil(L / 4); for (let k = 0; k <= n; k++) mark(pts[i] + (pts[i + 2] - pts[i]) * k / n, pts[i + 1] + (pts[i + 3] - pts[i + 1]) * k / n, ROAD_W[code] / 2 + 6); }
    for (let x = this.hx - R1; x < this.hx + R1; x += 21) for (let z = this.hz - R1; z < this.hz + R1; z += 33) {
      const d = Math.hypot(x - this.hx, z - this.hz); if (d < R0 + 10 || d > R1 || Math.abs(x) > w.half - 40 || Math.abs(z) > w.half - 40) continue;
      const i = Math.floor((x - this.hx + R1) / cell), j = Math.floor((z - this.hz + R1) / cell); if (occ[j * N + i] || r() < 0.12) continue;
      const hw = 12 + r() * 4, hd = 11 + r() * 3, y = this.y(x, z) - 0.3;
      B.wall.add(x, y, z, hw, 3.3, hd, 0, pick(r, STUCCO));
      this.hipRoof(x, z, 0, hw, hd, y + 3.3, pick(r, ROOFS));
    }
  }

  traffic(D, r) {
    // cars driving along the real arterial roads (Cactus Rd, 35th Ave)
    const lines = D.roads.filter(([c, , p]) => c === 's').map(([, n, p]) => ({ name: D.names[n], p }));
    const byName = {}; for (const l of lines) (byName[l.name] = byName[l.name] || []).push(l.p);
    const routes = [];
    for (const name in byName) {
      // chain the pieces of each arterial into one long polyline (they come as many short segments)
      const segs = byName[name].map(p => { const out = []; for (let i = 0; i < p.length; i += 2) out.push([p[i], p[i + 1]]); return out; });
      const all = segs.flat(); if (all.length < 2) continue;
      let ax = 0, az = 0; for (const [x, z] of all) { ax += x; az += z; } ax /= all.length; az /= all.length;
      let vx = 0, vz = 0; for (const [x, z] of all) { const dx = x - ax, dz = z - az; vx += dx * dx; vz += dz * dz; }
      const axisX = vx > vz, bins = new Map();
      // average into 12 m bins along the road so divided carriageways become one center line
      for (const [x, z] of all) { if (Math.hypot(x - this.hx, z - this.hz) > 900) continue; const k = Math.round((axisX ? x : z) / 12); const b = bins.get(k) || [0, 0, 0]; b[0] += x; b[1] += z; b[2]++; bins.set(k, b); }
      const dedup = [...bins.entries()].sort((a, b) => a[0] - b[0]).map(([, b]) => [b[0] / b[2], b[1] / b[2]]);
      if (dedup.length > 3) routes.push(dedup);
    }
    const n = this.q === 'low' ? 6 : 14;
    for (let i = 0; i < n && routes.length; i++) {
      const route = routes[i % routes.length]; const cum = [0];
      for (let k = 1; k < route.length; k++) cum.push(cum[k - 1] + Math.hypot(route[k][0] - route[k - 1][0], route[k][1] - route[k - 1][1]));
      const m = this.carMesh(['sedan', 'suv', 'truck'][i % 3], pick(r, CAR_COLS));
      m.userData = { route, cum, total: cum[cum.length - 1], s: r() * cum[cum.length - 1], dir: i % 2 ? 1 : -1, lane: (i % 4 < 2 ? 2.2 : 5.6), speed: 12 + r() * 6 };
      this.scene.add(m); this.movers.push(m);
    }
  }

  update(dt, G) {
    for (const m of this.movers) {
      const u = m.userData; u.s += u.dir * u.speed * dt;
      if (u.s > u.total) u.s -= u.total; if (u.s < 0) u.s += u.total;
      let k = 1; while (k < u.cum.length - 1 && u.cum[k] < u.s) k++;
      const a = u.route[k - 1], b = u.route[k], t = (u.s - u.cum[k - 1]) / Math.max(0.01, u.cum[k] - u.cum[k - 1]);
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const x = a[0] + (b[0] - a[0]) * t - dz * u.lane * u.dir, z = a[1] + (b[1] - a[1]) * t + dx * u.lane * u.dir;
      m.position.set(x, this.y(x, z) + 0.12, z); m.rotation.y = Math.atan2(-dz * u.dir, dx * u.dir);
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
      if (def.reward === 'ammo') { G.addAmmo(1.5); reward = 'AMMO RESTOCKED'; }
      if (def.reward === 'health' && G.hp < 100) { G.hp = 100; reward = 'HEALTH FULL'; }
      if (def.reward === 'points') { G.score += 50; reward = '+50 POINTS'; }
      if (reward) npc.rewardWave = G.wave;
    }
    return { name: npc.name, text, reward };
  }

  // ---------- collision: oriented boxes in a spatial grid ----------
  addBox(cx, cz, hx, hz, ang, y0, h, thin = false) {
    const c = Math.cos(ang), s = Math.sin(ang), b = { cx, cz, hx, hz, c, s, y0, h, thin, st: 0 };
    const ex = Math.abs(c) * hx + Math.abs(s) * hz + 1, ez = Math.abs(s) * hx + Math.abs(c) * hz + 1;
    for (let i = Math.floor((cx - ex) / 16); i <= Math.floor((cx + ex) / 16); i++) for (let j = Math.floor((cz - ez) / 16); j <= Math.floor((cz + ez) / 16); j++) {
      const k = i * 100003 + j; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
    }
    this.boxes.push(b);
  }
  cell(x, z) { return this.grid.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)) || []; }
  rayBoxes(o, d, maxT) {
    let best = maxT; const st = ++this.stamp, lim = Math.min(maxT, 500);
    const hl = Math.hypot(d.x, d.z) || 1e-6;
    for (let t = 0; t <= lim + 16; t += 4) {
      if (t > best + 16) break;
      for (const b of this.cell(o.x + d.x * t, o.z + d.z * t)) {
        if (b.st === st || b.thin) continue; b.st = st;
        // ray in box-local coordinates (u along the box's x axis, v along its z axis)
        const ox = o.x - b.cx, oz = o.z - b.cz;
        const ou = ox * b.c + oz * b.s, ov = -ox * b.s + oz * b.c, du = d.x * b.c + d.z * b.s, dv = -d.x * b.s + d.z * b.c;
        let t0 = 0, t1 = best, ax = 1, sg = 1;
        const slabs = [[ou, du, -b.hx, b.hx], [o.y, d.y, b.y0 - 0.3, b.y0 + b.h], [ov, dv, -b.hz, b.hz]];
        for (let k = 0; k < 3; k++) {
          const [o1, d1, mn, mx] = slabs[k];
          if (Math.abs(d1) < 1e-9) { if (o1 < mn || o1 > mx) { t0 = Infinity; break; } continue; }
          let a = (mn - o1) / d1, c = (mx - o1) / d1; if (a > c) [a, c] = [c, a];
          if (a > t0) { t0 = a; ax = k; sg = -Math.sign(d1); }
          t1 = Math.min(t1, c); if (t0 > t1) break;
        }
        if (t0 <= t1 && t0 < best && t0 > 0.05) {
          best = t0;
          if (ax === 1) this.hitN.set(0, sg, 0); else if (ax === 0) this.hitN.set(b.c * sg, 0, b.s * sg); else this.hitN.set(-b.s * sg, 0, b.c * sg);
        }
      }
    }
    return best;
  }
  local(b, x, z) { const ox = x - b.cx, oz = z - b.cz; return [ox * b.c + oz * b.s, -ox * b.s + oz * b.c]; }
  pointInBox(p) {
    for (const b of this.cell(p.x, p.z)) {
      if (p.y > b.y0 + b.h || p.y < b.y0 - 0.5) continue;
      const [u, v] = this.local(b, p.x, p.z); if (Math.abs(u) < b.hx && Math.abs(v) < b.hz) return true;
    }
    return false;
  }
  pushOut(pos, r = 0.35) {
    for (const b of this.cell(pos.x, pos.z)) {
      if (pos.y > b.y0 + b.h - 0.2) continue; // standing on top: low walls can be jumped
      const [u, v] = this.local(b, pos.x, pos.z), hx = b.hx + r, hz = b.hz + r;
      if (Math.abs(u) < hx && Math.abs(v) < hz) {
        let nu = u, nv = v;
        if (hx - Math.abs(u) < hz - Math.abs(v)) nu = Math.sign(u || 1) * hx; else nv = Math.sign(v || 1) * hz;
        pos.x = b.cx + nu * b.c - nv * b.s; pos.z = b.cz + nu * b.s + nv * b.c;
      }
    }
  }
  // random open ground spot near (x, z), used for pickups
  openSpot(x, z, rad, rand = Math.random) {
    const t = new THREE.Vector3();
    for (let i = 0; i < 30; i++) {
      const a = rand() * 6.283, d = rand() * rad, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      t.set(px, this.y(px, pz) + 0.8, pz); let ok = !this.pointInBox(t);
      for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (ok) { t.set(px + dx, this.y(px, pz) + 0.8, pz + dz); ok = !this.pointInBox(t); }
      if (ok && px > this.play.minx + 5 && px < this.play.maxx - 5 && pz > this.play.minz + 5 && pz < this.play.maxz - 5) return { x: px, z: pz };
    }
    return { x, z };
  }

  // ---------- detailed map image (from the real data) ----------
  buildMap(D) {
    const size = 560, S = 1024, k = S / size, x0 = this.hx - size / 2, z0 = this.hz - size / 2;
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const ctx = cv.getContext('2d');
    const X = (x) => (x - x0) * k, Z = (z) => (z - z0) * k;
    ctx.fillStyle = '#cdb994'; ctx.fillRect(0, 0, S, S);
    const poly = (pts, fill) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](X(pts[i]), Z(pts[i + 1])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    for (const [code, pts] of D.areas) poly(pts, { g: '#8fae62', y: '#8fae62', k: '#c4b596', t: '#b0644a', c: '#9a958c' }[code]);
    const line = (pts, w, col) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](X(pts[i]), Z(pts[i + 1])); ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); };
    for (const [code, , pts] of D.roads) if ('strul'.includes(code)) line(pts, ROAD_W[code] + 3.6, '#d8d2c6');
    for (const d of D.drives) line(d, 4.8, '#e2ddd2');
    for (const [code, , pts] of D.roads) if (code !== 'd') line(pts, ROAD_W[code], code === 's' || code === 'm' ? '#55565a' : '#6a6b6f'); else line(pts, 4.5, '#e2ddd2');
    for (const [code, , ang, , rr] of D.buildings) {
      const c = Math.cos(ang), s = Math.sin(ang);
      for (let i = 0; i < rr.length; i += 4) {
        const [x, z, L, Dp] = rr.slice(i, i + 4);
        if (x < x0 - 30 || x > x0 + size + 30 || z < z0 - 30 || z > z0 + size + 30) continue;
        const pts = []; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(x + u * L / 2 * c - v * Dp / 2 * s, z + u * L / 2 * s + v * Dp / 2 * c);
        poly(pts, code === 'h' || code === 'g' ? '#9c6a50' : code === 'c' || code === 's' ? '#a89c8a' : '#8a8a92');
      }
    }
    for (const [x, z, L, W, ang] of D.pools) { const c = Math.cos(ang), s = Math.sin(ang), pts = []; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(x + u * L / 2 * c - v * W / 2 * s, z + u * L / 2 * s + v * W / 2 * c); poly(pts, '#45b8dc'); }
    if (this.home) { const h = this.home; for (const [x, z, L, Dp] of h.rects) { const c = Math.cos(h.ang), s = Math.sin(h.ang), pts = []; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(x + u * L / 2 * c - v * Dp / 2 * s, z + u * L / 2 * s + v * Dp / 2 * c); poly(pts, '#d0602e'); ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 4; ctx.stroke(); } }
    // street names along the longest visible piece of each street
    const best = {};
    for (const [code, n, pts] of D.roads) {
      if (!D.names[n] || code === 'd' || code === 'p' || code === 'v') continue;
      for (let i = 0; i < pts.length - 2; i += 2) {
        const mx = (pts[i] + pts[i + 2]) / 2, mz = (pts[i + 1] + pts[i + 3]) / 2; if (mx < x0 + 40 || mx > x0 + size - 40 || mz < z0 + 25 || mz > z0 + size - 25) continue;
        const L = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]); if (!best[n] || L > best[n].L) best[n] = { L, mx, mz, a: Math.atan2(pts[i + 3] - pts[i + 1], pts[i + 2] - pts[i]) };
      }
    }
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const n in best) {
      const b = best[n]; if (b.L < 35) continue; let a = b.a; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      ctx.save(); ctx.translate(X(b.mx), Z(b.mz)); ctx.rotate(a); ctx.font = 'bold 17px system-ui';
      ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineWidth = 4; ctx.strokeText(shortName(D.names[n]), 0, 6); ctx.fillStyle = '#fff'; ctx.fillText(shortName(D.names[n]), 0, 6); ctx.restore();
    }
    ctx.font = '13px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText('Map data: OpenStreetMap contributors, Overture Maps (ODbL)', S - 8, S - 8);
    this.mapImage = cv; this.mapRect = { x: x0, z: z0, size };
  }
}
