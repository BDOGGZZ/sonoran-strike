// The park: sky, lawn, the paintball field with its inflatable bunkers and netting, trees, tents and paths.
// Everything curved is built with plenty of segments and smooth normals so round things read as round.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/BufferGeometryUtils.js';

// three looks for the park: a clear afternoon, a warm sunset with the sun low off to the side (so neither team stares into
// it), and a night game under the floodlights, with a moon low in the sky
export const LOOKS = {
  day: { sun: [-0.45, 0.78, 0.42], sunC: 0xfff1dc, sunI: 2.7, hemiS: 0xcfe3ff, hemiG: 0x5c7a3a, hemiI: 1.05, zen: [0.25, 0.52, 0.88], hor: [0.76, 0.86, 0.96], glow: [1.0, 0.9, 0.75], glowP: 8, glowK: 0.12,
    cloud: [1, 1, 1], ground: [0.62, 0.72, 0.62], envZen: [0.32, 0.55, 0.92], envHor: [0.80, 0.88, 0.97], sunSpot: [1.0, 0.92, 0.8], fog: 0xc2d9f0, env: 0.85, lamp: 0x3a3428 },
  sunset: { sun: [-0.9, 0.3, 0.3], sunC: 0xffb27a, sunI: 2.8, hemiS: 0xffd2bc, hemiG: 0x627042, hemiI: 1.25, zen: [0.24, 0.33, 0.62], hor: [1.0, 0.68, 0.46], glow: [1.0, 0.56, 0.28], glowP: 3, glowK: 0.42,
    cloud: [1.0, 0.8, 0.7], ground: [0.74, 0.62, 0.5], envZen: [0.36, 0.42, 0.68], envHor: [1.0, 0.74, 0.55], sunSpot: [1.0, 0.7, 0.42], fog: 0xe6b9a0, env: 0.75, lamp: 0xffcf8a },
  // night: the key light is the floodlights, high overhead; the sky's glow is the moon instead of the sun
  night: { sun: [0.28, 0.9, 0.34], sunC: 0xe8eeff, sunI: 2.25, hemiS: 0x40507c, hemiG: 0x26331c, hemiI: 0.95, zen: [0.02, 0.035, 0.09], hor: [0.11, 0.15, 0.27], glow: [0.62, 0.7, 0.9], glowP: 30, glowK: 0.1,
    cloud: [0.17, 0.2, 0.3], ground: [0.05, 0.07, 0.06], envZen: [0.1, 0.13, 0.24], envHor: [0.2, 0.24, 0.36], sunSpot: [0.9, 0.93, 1.0], fog: 0x172036, fogNear: 38, fogFar: 340, env: 0.5, lamp: 0xffe6b4, moon: [0.62, 0.3, -0.72], flood: 1 },
};
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
// bunker layouts: one half of the field (the blue side, +z), each mirrored through the middle to the red side.
// [shape, x, z, turn, color, single]. Both keep a low bunker in the very middle for the center flag to sit on.
export const LAYOUTS = {
  classic: { name: 'Classic', half: [
    ['cake', 0, 0, 0, 'teal', true],
    ['snake', -13.2, 8, 0, 'black'],
    ['dorito', 13.5, 4.5, 0.3, 'yellow'], ['dorito', 9.5, 12, -0.2, 'yellow'],
    ['can', -4.2, 7.5, 0, 'yellow'], ['can', 5.0, 19.5, 0, 'black'], ['can', -9.2, 18.5, 0, 'black'],
    ['pin', 4.0, 5.0, 0, 'white'], ['pin', -7.5, 2.5, 0, 'white'],
    ['brick', 0, 13.0, 0, 'black'], ['brick', 9.8, 1.2, Math.PI / 2, 'black'],
    ['tomb', -4.0, 15.0, 0, 'yellow'], ['tomb', 14.0, 17.5, 0, 'white'],
    ['brick', -2.8, 21.8, 0, 'yellow'], ['brick', 2.8, 21.8, 0, 'yellow'],
    ['can', -11.8, 1.0, 0, 'yellow'],
  ], zone: [['brick', 3.3, 0, 0, 'white']] }, // zone: extra cover inside the ring, only for Hold the zone
  // arena: a busier middle and an open snake lane on the far side, so fights happen in new places
  arena: { name: 'Arena', half: [
    ['cake', 0, 0, 0, 'yellow', true],
    ['brick', -4.9, 1.9, 0.5, 'white'], ['brick', 6.2, 2.6, -0.4, 'teal'],
    ['pin', 0, 7.6, 0, 'black'], ['pin', 9.6, 8.6, 0, 'white'], ['pin', -12.2, 11.2, 0, 'white'],
    ['tomb', -9.4, 3.8, 0.2, 'black'], ['dorito', 10.6, 5.2, -0.3, 'yellow'],
    ['snake', 15.0, 12.8, 0, 'black'],
    ['can', -3.6, 12.6, 0, 'yellow'], ['can', 4.1, 13.6, 0, 'white'],
    ['brick', -8.6, 15.6, 0, 'yellow'], ['tomb', 7.8, 18.6, 0, 'yellow'], ['dorito', -14.0, 19.2, 0.4, 'white'],
    ['brick', -1.2, 18.8, 0, 'teal'],
    ['can', -4.6, 21.6, 0, 'black'], ['can', 4.6, 21.6, 0, 'black'],
  ], zone: [['can', 2.9, 0.6, 0, 'teal']] },
  // lanes: two long snakes on each half split the field into three lanes, with a gap to cross in the middle
  lanes: { name: 'Lanes', half: [
    ['cake', 0, 0, 0, 'white', true],
    ['snake', 5.5, 7.0, 0, 'yellow'], ['snake', -5.5, 9.0, 0, 'black'],
    ['pin', 2.0, 5.5, 0, 'white'], ['can', -2.0, 11.5, 0, 'yellow'], ['brick', -0.5, 15.0, 0, 'black'],
    ['dorito', 11.0, 4.0, 0.3, 'white'], ['can', 9.0, 10.0, 0, 'black'], ['brick', 12.5, 15.0, 0.3, 'black'], ['tomb', 8.0, 18.5, 0, 'yellow'],
    ['tomb', -10.5, 3.0, 0.2, 'yellow'], ['can', -9.0, 9.0, 0, 'white'], ['dorito', -12.0, 13.5, -0.3, 'black'], ['can', -8.5, 18.5, 0, 'black'], ['pin', -13.5, 19.5, 0, 'white'],
    ['can', 12.5, 0.8, 0, 'yellow'],
    ['brick', -2.8, 20.6, 0, 'yellow'], ['brick', 2.8, 20.6, 0, 'yellow'],
  ], zone: [['can', 3.0, -0.5, 0, 'teal']] },
  // sky: light cover on the grass and a skyway of floating decks from each base to a big deck over the middle,
  // so the fight goes up: hop deck to deck (standing on one fills the jetpack) or stay low and pick fliers off
  sky: { name: 'Sky', half: [
    ['cake', 0, 0, 0, 'teal', true],
    ['brick', -2.8, 21.0, 0, 'yellow'], ['brick', 2.8, 21.0, 0, 'yellow'],
    ['can', -11.8, 20.6, 0, 'black'], ['can', 10.8, 17.2, 0, 'white'],
    ['pin', -4.0, 13.4, 0, 'white'], ['pin', 3.6, 16.0, 0, 'black'],
    ['dorito', 5.6, 9.6, 0.2, 'yellow'], ['brick', -5.6, 3.2, 0.4, 'white'],
    ['tomb', -12.8, 5.2, 0.2, 'black'], ['can', 13.2, 1.8, 0, 'yellow'],
  ], zone: [['brick', 3.3, 0, 0, 'white']], sky: [
    // [type, x, z, bottom, radius, color, single]
    ['deck', 0, 0, 5.0, 3.0, 'teal', true],
    ['mini', 0, 1.55, 5.9, 0.45, 'yellow'],
    ['deck', -8.6, 17.6, 2.3, 1.8, 'white'],
    ['deck', 9.4, 12.4, 3.0, 2.0, 'yellow'],
    ['deck', -12.2, 9.8, 3.7, 2.1, 'teal'], ['mini', -11.6, 8.5, 4.6, 0.45, 'white'],
    ['deck', 7.0, 5.2, 4.3, 1.8, 'white'],
    ['can', -4.6, 8.8, 3.1, 0.55, 'black'], ['can', 1.6, 12.6, 2.5, 0.55, 'black'], ['can', 13.6, 5.6, 4.5, 0.55, 'white'],
  ] },
};
// the floating bunkers over every other field: [type, x, z, bottom, radius, color, single], one half, mirrored
const SKY_BASE = [
  ['deck', 0, 0, 4.6, 2.6, 'teal', true],
  ['mini', 0, 1.35, 5.5, 0.45, 'yellow'], // cover on top of the center deck, one for each side
  ['deck', -10, 9, 3.8, 2.0, 'white'],
  ['deck', 11.5, 14.5, 3.2, 1.7, 'yellow'],
  ['can', -5.5, 4.5, 2.9, 0.55, 'black'],
  ['can', 6.5, 10, 3.4, 0.55, 'white'],
  ['can', 1.5, 17, 2.7, 0.55, 'black'],
];
export const FIELD = { hx: 17, hz: 26 }; // half size of the playing field inside the net (meters)
export const TEAM = {
  blue: { name: 'Blue', color: 0x2f7cf6, css: '#2f7cf6', paint: 0xffd21f, paintCss: '#ffd21f' },
  red: { name: 'Red', color: 0xe8443a, css: '#e8443a', paint: 0xff3fb4, paintCss: '#ff3fb4' },
};

// small deterministic random, so the park looks the same every time
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// smooth 3D value noise (for gentle shape variation, never for surface grain)
function hash3(x, y, z) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

// a profile with rounded corners, spun around the y axis: cans, cakes and pins
function roundedLathe(r, h, cr, seg, taper = 1) {
  const pts = [new THREE.Vector2(0, 0)];
  const rt = r * taper, steps = 10;
  for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 + (i / steps) * Math.PI / 2; pts.push(new THREE.Vector2(r - cr + Math.cos(a) * cr, cr + Math.sin(a) * cr)); }
  for (let i = 0; i <= steps; i++) { const a = (i / steps) * Math.PI / 2; pts.push(new THREE.Vector2(rt - cr + Math.cos(a) * cr, h - cr + Math.sin(a) * cr)); }
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, seg);
}
// a side profile with rounded corners, pushed through with soft bevels: doritos and tombstones
function roundedExtrude(shape, depth, bevel, curveSeg) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: curveSeg });
  g.translate(0, 0, -(depth - bevel * 2) / 2); g.computeVertexNormals(); return g;
}
function roundedPoly(pts, r, seg = 10) { // polygon with every corner rounded
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const da = new THREE.Vector2(a.x - p.x, a.y - p.y).normalize(), db = new THREE.Vector2(b.x - p.x, b.y - p.y).normalize();
    const ang = Math.acos(Math.max(-1, Math.min(1, da.dot(db)))), d = r / Math.tan(ang / 2);
    const p1 = new THREE.Vector2(p.x + da.x * d, p.y + da.y * d), p2 = new THREE.Vector2(p.x + db.x * d, p.y + db.y * d);
    if (i === 0) s.moveTo(p1.x, p1.y); else s.lineTo(p1.x, p1.y);
    s.quadraticCurveTo(p.x, p.y, p2.x, p2.y);
  }
  s.closePath(); return s;
}

export class Park {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality;
    this.colliders = [];   // for walking and line of sight: circles and boxes with a height
    this.hitMeshes = [];   // simpler copies of each bunker that paintballs are traced against
    this.coverSpots = [];  // bunkers the bots use
    this.seg = quality === 'high' ? 1 : quality === 'medium' ? 0.75 : 0.55;
  }
  S(n) { return Math.max(12, Math.round(n * this.seg)); }

  build() {
    this.buildLights();
    this.buildSky();
    this.buildGround();
    this.buildNet();
    this.buildBunkers();
    this.buildSkyBunkers();
    this.buildTrees();
    this.buildStaging();
    this.buildFloods();
    this.buildHills();
    this.mergeStatic();
  }

  // ---------- fewer draw calls: small props that share a material (posts, legs, benches, bushes) become one mesh ----------
  mergeStatic() {
    const groups = new Map();
    this.scene.updateMatrixWorld(true);
    for (const o of this.scene.children) {
      if (!o.isMesh || o.isInstancedMesh || o.children.length || o === this.ground || o === this.sky || (this.skyObjs || []).includes(o)) continue;
      const m = o.material; if (Array.isArray(m) || !m.isMeshStandardMaterial || !m.depthWrite || m.userData.objectSpace) continue;
      const g = o.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3; if (tris > 4000) continue; // (face groups don't matter: one material draws the whole thing)
      const key = [m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!g.index, Object.keys(g.attributes).sort().join()].join('|');
      if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
    }
    let removed = 0;
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const merged = mergeGeometries(list.map(o => o.geometry.clone().applyMatrix4(o.matrixWorld)), false); if (!merged) continue;
      merged.computeBoundingSphere();
      const a = list[0], mesh = new THREE.Mesh(merged, a.material); mesh.castShadow = a.castShadow; mesh.receiveShadow = a.receiveShadow; mesh.renderOrder = a.renderOrder;
      for (const o of list) this.scene.remove(o);
      this.scene.add(mesh); removed += list.length - 1;
    }
    // bunkers keep their own shape space (the printed stripes and dots are laid out in it), so the same
    // bunker shape in the same color is drawn as one instanced batch instead of being merged
    const inst = new Map();
    for (const o of this.scene.children) {
      if (!o.isMesh || o.isInstancedMesh || o.children.length || !o.material.userData || !o.material.userData.objectSpace || (this.bunkers || []).includes(o)) continue; // the field's own bunkers batch themselves
      const key = o.geometry.uuid + '|' + o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow;
      if (!inst.has(key)) inst.set(key, []); inst.get(key).push(o);
    }
    for (const list of inst.values()) {
      if (list.length < 2) continue;
      const a = list[0], im = new THREE.InstancedMesh(a.geometry, a.material, list.length);
      list.forEach((o, i) => { im.setMatrixAt(i, o.matrixWorld); this.scene.remove(o); });
      im.castShadow = a.castShadow; im.receiveShadow = a.receiveShadow; im.computeBoundingSphere();
      this.scene.add(im); removed += list.length - 1;
    }
    this.merged = removed;
  }

  // ---------- light ----------
  buildLights() {
    const s = this.scene;
    this.sunDir = new THREE.Vector3(-0.45, 0.78, 0.42).normalize(); this.moonDir = new THREE.Vector3(0, 1, 0);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.7);
    sun.position.copy(this.sunDir).multiplyScalar(80);
    if (this.q !== 'low') {
      sun.castShadow = true; const ms = this.q === 'high' ? 4096 : 2048; sun.shadow.mapSize.set(ms, ms);
      const c = sun.shadow.camera; c.left = -48; c.right = 48; c.top = 48; c.bottom = -48; c.near = 1; c.far = 220;
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
    }
    s.add(sun, sun.target); this.sun = sun;
    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5c7a3a, 1.05); s.add(this.hemi);
    // soft image based light from a clean sky gradient, for gentle reflections on the inflatables and goggles
    const envScene = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform vec3 uSun, uZen, uHor, uSpot; void main(){ float h = vP.y; vec3 sky = mix(uHor, uZen, smoothstep(0.0, 0.7, h));
        vec3 gr = mix(vec3(0.42,0.55,0.30), vec3(0.30,0.40,0.22), smoothstep(0.0, -0.5, h)); vec3 c = h > 0.0 ? sky : gr;
        c = pow(c, vec3(2.2)); c += uSpot * pow(max(dot(vP, uSun), 0.0), 64.0) * 6.0; gl_FragColor = vec4(c, 1.0); }`,
      uniforms: { uSun: { value: this.sunDir }, uZen: { value: v3(LOOKS.day.envZen) }, uHor: { value: v3(LOOKS.day.envHor) }, uSpot: { value: v3(LOOKS.day.sunSpot) } },
    }));
    envScene.add(dome);
    this._envScene = envScene; this._envDome = dome;
  }
  // called by the game once the renderer exists
  makeEnvironment(renderer) {
    this.renderer = renderer;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(this._envScene, 0.03);
    if (this._envRT) this._envRT.dispose(); this._envRT = rt; // the dome stays around so a new look can relight it
    this.scene.environment = rt.texture; this.scene.environmentIntensity = (LOOKS[this.look] || LOOKS.day).env;
    pmrem.dispose();
    return rt;
  }
  // switch between the afternoon and the sunset: sun, sky, fog, the soft fill light, reflections and the lamp globes
  setLook(name) {
    const L = LOOKS[name] || LOOKS.day; this.look = LOOKS[name] ? name : 'day';
    this.sunDir.set(...L.sun).normalize(); this.sun.position.copy(this.sunDir).multiplyScalar(80);
    this.sun.color.set(L.sunC); this.sun.intensity = L.sunI;
    this.hemi.color.set(L.hemiS); this.hemi.groundColor.set(L.hemiG); this.hemi.intensity = L.hemiI;
    const u = this.sky.material.uniforms;
    u.uSun.value = L.moon ? this.moonDir.set(...L.moon).normalize() : this.sunDir;
    u.uZen.value.set(...L.zen); u.uHor.value.set(...L.hor); u.uGlow.value.set(...L.glow); u.uGlowP.value = L.glowP; u.uGlowK.value = L.glowK; u.uCloud.value.set(...L.cloud); u.uGround.value.set(...L.ground);
    this.scene.fog.color.set(L.fog); this.scene.fog.near = L.fogNear || 140; this.scene.fog.far = L.fogFar || 950; // at night the dark closes in
    if (this.uNight) this.uNight.value = L.flood ? 1 : 0;
    if (this.hillMat) this.hillMat.color.set(L.flood ? 0x3d5248 : 0x6f8f62);
    const e = this._envDome.material.uniforms; e.uZen.value.set(...L.envZen); e.uHor.value.set(...L.envHor); e.uSpot.value.set(...L.sunSpot);
    if (this.lampMat) this.lampMat.emissive.set(L.lamp);
    if (this.floodMat) { this.floodMat.emissive.set(L.flood ? 0xffffff : 0x26282c); this.floodMat.emissiveIntensity = L.flood ? 2.2 : 1; }
    for (const g of this.glows || []) g.visible = !!L.flood;
    if (this.renderer) this.makeEnvironment(this.renderer);
  }

  // ---------- sky: smooth gradient, sun glow and soft drifting clouds ----------
  buildSky() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: this.sunDir }, uTime: { value: 0 }, uZen: { value: v3(LOOKS.day.zen) }, uHor: { value: v3(LOOKS.day.hor) }, uGlow: { value: v3(LOOKS.day.glow) }, uGlowP: { value: 8 }, uGlowK: { value: 0.12 }, uCloud: { value: v3(LOOKS.day.cloud) }, uGround: { value: v3(LOOKS.day.ground) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `
        varying vec3 vP; uniform vec3 uSun, uZen, uHor, uGlow, uCloud, uGround; uniform float uTime, uGlowP, uGlowK;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vP); float h = max(d.y, 0.0);
          vec3 zen = uZen, hor = uHor;
          vec3 c = mix(hor, zen, pow(smoothstep(0.0, 0.75, h), 0.8));
          float sd = max(dot(d, uSun), 0.0);
          c += uGlow * (pow(sd, uGlowP) * uGlowK + pow(sd, 400.0) * 1.2);
          if (d.y > 0.0) {
            vec2 uv = d.xz / (d.y + 0.12) * 0.55 + vec2(uTime * 0.004, uTime * 0.0015);
            float n = fbm(uv);
            float cl = smoothstep(0.52, 0.78, n) * smoothstep(0.0, 0.18, d.y);
            float shade = 0.82 + 0.18 * smoothstep(0.5, 0.85, fbm(uv + vec2(0.07, 0.05)));
            c = mix(c, uCloud * shade, cl * 0.9);
          } else c = mix(hor, uGround, smoothstep(0.0, -0.2, d.y));
          c = pow(c, vec3(2.2)); // authored as sRGB colors
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32), mat);
    sky.renderOrder = -1; sky.frustumCulled = false; this.scene.add(sky); this.sky = sky;
    this.scene.fog = new THREE.Fog(0xc2d9f0, 140, 950);
  }

  // ---------- ground: lawn with mowing stripes, the turf field and its lines, paths and pads, all drawn smooth in the shader ----------
  buildGround() {
    const g = new THREE.PlaneGeometry(1600, 1600, 1, 1); g.rotateX(-Math.PI / 2); this.uNight = this.uNight || { value: 0 };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
    const F = FIELD;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uField = { value: new THREE.Vector2(F.hx, F.hz) };
      sh.uniforms.uNight = this.uNight; // night: the lawn falls off into the dark away from the floodlit field
      sh.uniforms.uDots = { value: 0 }; // off: the screen pass in comic.js prints the one dot pattern, two at once looked blotchy
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform vec2 uField; uniform float uDots, uNight;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.1 + 9.7; a *= 0.5; } return s; }
        float sdRect(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        float aa(float d){ float w = fwidth(d) * 1.2; return 1.0 - smoothstep(-w, w, d); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vW.xz;
          float big = fbm(p * 0.012), mid = fbm(p * 0.06 + 3.0);
          vec3 grass = mix(vec3(0.33, 0.47, 0.20), vec3(0.45, 0.53, 0.25), big);
          grass = mix(grass, vec3(0.52, 0.52, 0.30), smoothstep(0.62, 0.8, fbm(p * 0.03 + 7.0)) * 0.35); // drier, sun-bleached patches
          grass *= 0.9 + 0.14 * mid;
          // fine blade detail up close, faded out before it can shimmer in the distance
          float fade = 1.0 - smoothstep(0.08, 0.35, length(fwidth(p * 7.0)));
          float blades = vn(p * 7.0) * 0.6 + vn(p * 17.0 + 4.0) * 0.4;
          grass *= 1.0 + (blades - 0.5) * 0.22 * fade;
          // mowing stripes on the lawn
          float stripe = smoothstep(-0.25, 0.25, sin(p.x * 0.42));
          grass *= 0.95 + 0.07 * stripe;
          // the field: artificial turf, a touch deeper and more even, with its own stripes
          float inF = aa(sdRect(p, uField + 1.0, 0.0));
          vec3 turf = vec3(0.25, 0.47, 0.22) * (0.95 + 0.08 * smoothstep(-0.2, 0.2, sin(p.y * 0.55))) * (0.95 + 0.08 * mid);
          turf *= 1.0 + (vn(p * 11.0) - 0.5) * 0.12 * fade; // a hint of turf texture up close
          turf = mix(turf, turf * 0.84, smoothstep(0.55, 0.75, fbm(p * 0.25 + 2.0)) * 0.6); // worn, scuffed lanes
          vec3 col = mix(grass, turf, inF);
          // painted lines: boundary, center line, and the two start boxes
          float line = aa(abs(sdRect(p, uField, 0.0)) - 0.06);
          line = max(line, aa(abs(p.y) - 0.06) * aa(abs(p.x) - uField.x));
          line = max(line, aa(abs(sdRect(p - vec2(0.0, uField.y - 2.0), vec2(4.0, 2.0), 0.0)) - 0.05));
          line = max(line, aa(abs(sdRect(p + vec2(0.0, uField.y - 2.0), vec2(4.0, 2.0), 0.0)) - 0.05));
          line = max(line, aa(abs(length(p) - 3.0) - 0.05));
          col = mix(col, vec3(0.92, 0.93, 0.90), line * 0.9);
          // a walking path looping around the field, and the concrete staging pads at each end
          float path = aa(abs(sdRect(p, uField + vec2(13.0, 13.0), 9.0)) - 1.3);
          vec3 conc = vec3(0.80, 0.78, 0.72) * (0.96 + 0.06 * mid);
          col = mix(col, conc, path);
          float pads = max(aa(sdRect(p - vec2(0.0, uField.y + 6.5), vec2(8.0, 3.2), 0.6)), aa(sdRect(p + vec2(0.0, uField.y + 6.5), vec2(8.0, 3.2), 0.6)));
          col = mix(col, conc * 1.02, pads);
          float lit = 1.0 - smoothstep(0.0, 26.0, sdRect(p, uField + 3.0, 5.0)); // under the lights: the field and a little around it
          col *= mix(1.0, mix(0.3, 1.0, lit * lit), uNight);
          diffuseColor.rgb = pow(col, vec3(2.2)); // authored as sRGB colors
        }`)
        .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if (uDots > 0.0) {
          // comic print: cast shadows on the grass get a fine dot screen, fixed to the ground so it never swims
          vec2 hp = mat2(0.7071, -0.7071, 0.7071, 0.7071) * vW.xz / 0.17;
          float dd = length(fract(hp) - 0.5);
          float fw = fwidth(dd) * 1.2 + 0.001;
          float cpp = length(fwidth(hp)); // dot cells per pixel
          float fadeD = smoothstep(0.035, 0.07, cpp) * (1.0 - smoothstep(0.22, 0.45, cpp)); // only where a dot is a few pixels wide
          if (fadeD > 0.0) { // skip the extra shadow lookup everywhere the dots are faded out
            float k = smoothstep(0.95, 0.45, getShadowMask());
            float r = 0.34 * sqrt(k); // like real print: the dots grow as the shadow deepens
            float dotm = (1.0 - smoothstep(r - fw, r + fw, dd)) * fadeD * step(0.02, k);
            gl_FragColor.rgb *= 1.0 - uDots * dotm;
          }
        }
        #endif`);
    };
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.scene.add(m); this.ground = m;
  }

  // ---------- netting: smooth round poles and a fine dark net that fades evenly with distance ----------
  buildNet() {
    const F = FIELD, ox = F.hx + 1, oz = F.hz + 1, H = 6;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    c.clearRect(0, 0, 64, 64); c.strokeStyle = 'rgba(20,24,28,0.95)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 1.5); c.lineTo(64, 1.5); c.moveTo(1.5, 0); c.lineTo(1.5, 64); c.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
    const netMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1, color: 0xffffff });
    const walls = [[0, -oz, ox * 2, 0], [0, oz, ox * 2, Math.PI], [-ox, 0, oz * 2, Math.PI / 2], [ox, 0, oz * 2, -Math.PI / 2]];
    for (const [x, z, w, ry] of walls) {
      const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / 0.12, H / 0.12);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), netMat.clone()); m.material.map = t;
      m.position.set(x, H / 2, z); m.rotation.y = ry; m.renderOrder = 2; this.scene.add(m);
    }
    // poles every few meters, with a rope along the top
    const poleG = new THREE.CylinderGeometry(0.05, 0.065, H + 0.3, this.S(32), 1).translate(0, (H + 0.3) / 2, 0);
    const pts = [];
    for (let x = -ox; x <= ox + 0.01; x += ox / 3) pts.push([x, -oz], [x, oz]);
    for (let z = -oz + oz / 4; z < oz - 0.01; z += oz / 4) pts.push([-ox, z], [ox, z]);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.6, roughness: 0.35 });
    const im = new THREE.InstancedMesh(poleG, poleMat, pts.length); const mm = new THREE.Matrix4();
    pts.forEach(([x, z], i) => { mm.makeTranslation(x, 0, z); im.setMatrixAt(i, mm); });
    im.castShadow = true; this.scene.add(im);
    const rope = new THREE.MeshStandardMaterial({ color: 0x222628, roughness: 0.8 });
    // a thin line traced along the rope keeps it one unbroken line far away, where the rope itself is thinner than a pixel
    const ropeLine = new THREE.LineBasicMaterial({ color: 0x1c2024, transparent: true, depthWrite: false });
    for (const [x, z, w, ry] of walls) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, w, 8).rotateZ(Math.PI / 2), rope); r.position.set(x, H, z); r.rotation.y = ry; this.scene.add(r);
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2, 0, 0), new THREE.Vector3(w / 2, 0, 0)]), ropeLine);
      l.position.copy(r.position); l.rotation.y = ry; l.renderOrder = 3; this.scene.add(l);
    }
  }

  // ---------- bunkers: inflatable shapes laid out the same for both teams (mirrored through the middle) ----------
  buildBunkers() {
    const S = (n) => this.S(n);
    const G = {
      can: roundedLathe(0.55, 1.5, 0.14, S(64)),
      pin: roundedLathe(0.42, 2.1, 0.16, S(64), 0.85),
      cake: roundedLathe(1.35, 1.0, 0.22, S(72)),
      brick: new RoundedBoxGeometry(1.9, 1.25, 1.05, 8, 0.24),
      dorito: roundedExtrude(roundedPoly([new THREE.Vector2(-0.8, 0), new THREE.Vector2(0.8, 0), new THREE.Vector2(0, 1.3)], 0.14), 0.95, 0.08, 16),
      tomb: roundedExtrude((() => { const s = new THREE.Shape(); s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(0.62, 1.15); s.absarc(0, 1.15, 0.62, 0, Math.PI, false); s.lineTo(-0.62, 0); return s; })(), 0.75, 0.09, 32),
    };
    // trace copies: the same shapes, lighter, only used to find where paint lands
    const H = {
      can: roundedLathe(0.55, 1.5, 0.14, 20), pin: roundedLathe(0.42, 2.1, 0.16, 20, 0.85), cake: roundedLathe(1.35, 1.0, 0.22, 24),
      brick: new RoundedBoxGeometry(1.9, 1.25, 1.05, 2, 0.24), dorito: roundedExtrude(roundedPoly([new THREE.Vector2(-0.8, 0), new THREE.Vector2(0.8, 0), new THREE.Vector2(0, 1.3)], 0.14), 0.95, 0.08, 4),
      tomb: roundedExtrude((() => { const s = new THREE.Shape(); s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(0.62, 1.15); s.absarc(0, 1.15, 0.62, 0, Math.PI, false); s.lineTo(-0.62, 0); return s; })(), 0.75, 0.09, 8),
    };
    G.brick.translate(0, 0.625, 0); H.brick.translate(0, 0.625, 0);
    const shapeInfo = { can: ['c', 0.55, 1.5], pin: ['c', 0.42, 2.1], cake: ['c', 1.35, 1.0], brick: ['b', 0.95, 0.53, 1.25], dorito: ['b', 0.82, 0.48, 1.3, 'tri'], tomb: ['b', 0.64, 0.38, 1.77, 'arch'] };
    const cols = { yellow: 0xe9bb36, black: 0x2a2e35, white: 0xe2e5e8, teal: 0x2a9c93 };
    // inflatable nylon with comic print: stitched seams, a bold double racing stripe, and halftone dots fading up from the ground
    const stripeOf = { yellow: 0x16181c, black: 0xe9bb36, white: 0x2f7cf6, teal: 0xf3f4f1 };
    const seams = (m, stripe, dots = 1) => { m.userData.objectSpace = true; m.onBeforeCompile = (sh) => {
      sh.uniforms.uStripe = { value: new THREE.Color(stripe) }; sh.uniforms.uDotK = { value: dots };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position; vNo = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec3 vNo; uniform vec3 uStripe; uniform float uDotK;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        { float y = vLoc.y;
          float aw = fwidth(y) * 1.2 + 0.0005;
          float band = smoothstep(0.52 - aw, 0.52 + aw, y) * (1.0 - smoothstep(0.64 - aw, 0.64 + aw, y));
          band = max(band, smoothstep(0.69 - aw, 0.69 + aw, y) * (1.0 - smoothstep(0.725 - aw, 0.725 + aw, y)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, band);
          // halftone print: pick the flattest projection for this surface, dots grow toward the ground
          vec3 an = abs(normalize(vNo));
          vec2 uv = an.y > max(an.x, an.z) ? vLoc.xz : (an.x > an.z ? vLoc.zy : vLoc.xy);
          vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * uv * 14.0;
          float d = length(fract(g) - 0.5);
          float rr = (1.0 - smoothstep(0.0, 0.45, y)) * 0.42;
          float fa = fwidth(d) * 1.2 + 0.001;
          float fade = 1.0 - smoothstep(0.25, 0.6, length(fwidth(g)));
          float dots = (1.0 - smoothstep(rr - fa, rr + fa, d)) * fade * step(0.01, rr);
          diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, dots * 0.85 * uDotK);
          float v = y * 2.2 + 0.5; float sv = 1.0 - smoothstep(0.0, 0.04 + fwidth(v) * 1.5, abs(fract(v) - 0.5)); diffuseColor.rgb *= 1.0 - 0.12 * sv; }`);
    }; return m; };
    this.seams = seams; this.bunkerCols = { cols, stripeOf };
    const mats = {}; for (const k in cols) mats[k] = seams(new THREE.MeshStandardMaterial({ color: cols[k], roughness: k === 'black' ? 0.45 : 0.52, metalness: 0.0, envMapIntensity: 0.9 }), stripeOf[k]);
    this.mats = mats; this.G = G; this.H = H; this.shapeInfo = shapeInfo;
    this.bunkers = []; this.bunkerHits = []; this.layout = null;
    this.setLayout('classic');
  }
  // lay out the ground bunkers (again): the old set comes off the field, with everything walking, paint and bots use
  setLayout(name, zone = false) {
    if (!LAYOUTS[name]) name = 'classic';
    const key = name + (zone ? '+zone' : ''); if (this.layout === key) return false;
    this.layoutName = name; if (this.sk) this.setSky(LAYOUTS[name].sky || SKY_BASE);
    for (const m of this.bunkers) { this.scene.remove(m); if (m.userData.own) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }
    const gone = new Set(this.bunkerHits);
    for (let i = this.hitMeshes.length - 1; i >= 0; i--) if (gone.has(this.hitMeshes[i])) { if (this.hitMeshes[i].userData.own) this.hitMeshes[i].geometry.dispose(); this.hitMeshes.splice(i, 1); }
    for (let i = this.colliders.length - 1; i >= 0; i--) if (this.colliders[i].bunker) this.colliders.splice(i, 1);
    this.coverSpots.length = 0; this.bunkers = []; this.bunkerHits = [];
    const { G, H, mats, shapeInfo } = this, list = [], batch = [];
    for (const [type, x, z, ry, col, single] of [...LAYOUTS[name].half, ...(zone ? LAYOUTS[name].zone || [] : [])]) { list.push([type, x, z, ry, col]); if (!single) list.push([type, -x, -z, ry + Math.PI, col]); }
    for (const [type, x, z, ry, col] of list) {
      if (type === 'snake') { this.addSnake(x, z, ry, mats[col]); continue; }
      const m = new THREE.Mesh(G[type], mats[col]); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(true); batch.push(m);
      const hm = new THREE.Mesh(H[type]); hm.position.copy(m.position); hm.rotation.y = ry; hm.updateMatrixWorld(true); this.hitMeshes.push(hm); this.bunkerHits.push(hm);
      const info = shapeInfo[type];
      const col2 = info[0] === 'c' ? { kind: 'c', x, z, r: info[1], h: info[2], bunker: true } : { kind: 'b', x, z, hx: info[1], hz: info[2], h: info[3], c: Math.cos(ry), s: Math.sin(ry), top: info[4], bunker: true };
      this.colliders.push(col2);
      const rad = info[0] === 'c' ? info[1] : Math.hypot(info[1], info[2]);
      this.coverSpots.push({ x, z, r: rad, h: col2.h, type });
    }
    // the same shape in the same color is drawn as one instanced batch (fewer draw calls); these belong to this
    // field and come off with it when the field changes
    const groups = new Map();
    for (const m of batch) { const k = m.geometry.uuid + '|' + m.material.uuid; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
    for (const list of groups.values()) {
      if (list.length === 1) { this.scene.add(list[0]); this.bunkers.push(list[0]); continue; }
      const im = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m.matrixWorld)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere();
      this.scene.add(im); this.bunkers.push(im);
    }
    this.layout = key; return true;
  }
  // ---------- sky bunkers: tethered inflatables floating over the field, to fly around, hide behind and land on ----------
  buildSkyBunkers() {
    const S = (n) => this.S(n), { cols, stripeOf } = this.bunkerCols, mats = {};
    // the same printed nylon, minus the ground grime dots (these never touch the grass), and lifted a little so the
    // undersides you look up at read as their own color in the shade rather than the green bounced off the lawn
    for (const k of ['teal', 'white', 'yellow', 'black']) mats[k] = this.seams(new THREE.MeshStandardMaterial({ color: cols[k], roughness: k === 'black' ? 0.45 : 0.52, metalness: 0, envMapIntensity: 0.9, emissive: cols[k], emissiveIntensity: k === 'black' ? 0.05 : 0.13 }), stripeOf[k], 0);
    const deck = {}, deckH = {}; // puffy floating decks (a few sizes), thick enough that the printed stripes sit on the rim
    this.sk = {
      mats, deck: (r) => deck[r] || (deck[r] = roundedLathe(r, 0.9, 0.34, S(80))), deckHit: (r) => deckH[r] || (deckH[r] = roundedLathe(r, 0.9, 0.34, 24)),
      mini: roundedLathe(0.45, 1.0, 0.14, S(56)), miniH: roundedLathe(0.45, 1.0, 0.14, 18),
      ropeMat: new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.8 }),
      lineMat: new THREE.LineBasicMaterial({ color: 0x1c2024, transparent: true, depthWrite: false }),
    };
    this.skyObjs = []; this.skyHits = new Set(); this.skyList = null;
    this.setSky(LAYOUTS[this.layoutName] && LAYOUTS[this.layoutName].sky || SKY_BASE);
  }
  // put up a field's floating bunkers (the old set comes down first, with its colliders and paint targets)
  setSky(half) {
    if (this.skyList === half) return; this.skyList = half;
    for (const o of this.skyObjs) { this.scene.remove(o); if (o.userData.own) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }
    this.skyObjs = [];
    for (let i = this.hitMeshes.length - 1; i >= 0; i--) if (this.skyHits.has(this.hitMeshes[i])) this.hitMeshes.splice(i, 1);
    this.skyHits.clear();
    for (let i = this.colliders.length - 1; i >= 0; i--) if (this.colliders[i].sky) this.colliders.splice(i, 1);
    const { mats, ropeMat, lineMat } = this.sk, list = [];
    for (const [type, x, z, y0, r, col, single] of half) { list.push([type, x, z, y0, r, col]); if (!single) list.push([type, -x, -z, y0, r, col]); }
    const ropes = [], pegs = [], line = [], groups = new Map();
    const tether = (ax, ay, az, bx, bz) => { // a thin rope from under the inflatable down to a stake in the grass
      const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, 0.04, bz), d = new THREE.Vector3().subVectors(a, b), len = d.length();
      const g = new THREE.CylinderGeometry(0.011, 0.011, len, 8, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); ropes.push(g);
      pegs.push(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 12).translate(bx, 0.04, bz)); line.push(a, b); // the stake is tiny: a few faces is plenty
    };
    for (const [type, x, z, y0, r, col] of list) {
      const geo = type === 'deck' ? this.sk.deck(r) : type === 'mini' ? this.sk.mini : this.G.can, hit = type === 'deck' ? this.sk.deckHit(r) : type === 'mini' ? this.sk.miniH : this.H.can;
      const h = type === 'deck' ? 0.9 : type === 'mini' ? 1.0 : 1.5;
      const k = geo.uuid + '|' + col; if (!groups.has(k)) groups.set(k, { geo, mat: mats[col], at: [] }); groups.get(k).at.push([x, y0, z]);
      const hm = new THREE.Mesh(hit); hm.position.set(x, y0, z); hm.updateMatrixWorld(true); this.hitMeshes.push(hm); this.skyHits.add(hm);
      this.colliders.push({ kind: 'c', x, z, r, y0, h: y0 + h, sky: true });
      if (type === 'deck') { for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5 + x * 0.1; tether(x + Math.cos(a) * r * 0.62, y0 + 0.05, z + Math.sin(a) * r * 0.62, x + Math.cos(a) * (r + 1.1), z + Math.sin(a) * (r + 1.1)); } }
      else if (type === 'can') tether(x, y0 + 0.03, z, x + 0.35, z + 0.25);
    }
    // the same shape in the same color is one instanced batch (fewer draw calls)
    const m4 = new THREE.Matrix4();
    for (const { geo, mat, at } of groups.values()) {
      const im = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y, z], i) => im.setMatrixAt(i, m4.makeTranslation(x, y, z)));
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.scene.add(im); this.skyObjs.push(im);
    }
    const rope = new THREE.Mesh(mergeGeometries([...ropes, ...pegs].map(g => g.index ? g.toNonIndexed() : g)), ropeMat); rope.userData.own = true; this.scene.add(rope); this.skyObjs.push(rope);
    // the same thin-line trick as the net rope: one unbroken line when the rope is thinner than a pixel
    const ls = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(line), lineMat); ls.userData.own = true;
    ls.renderOrder = 3; this.scene.add(ls); this.skyObjs.push(ls);
  }
  // the snake: a long segmented air tube lying along the side line, with round ends
  addSnake(x, z, ry, mat) {
    const L = 11, R = 0.42, curve = new THREE.CatmullRomCurve3([-0.5, -0.25, 0, 0.25, 0.5].map((t, i) => new THREE.Vector3(Math.sin(i * 1.3) * 0.5, R, t * L)));
    const make = (tub, rad) => {
      const g = new THREE.TubeGeometry(curve, tub, R, rad, false), p = g.attributes.position;
      // a gentle bulge between the seams, like the real thing
      for (let i = 0; i <= tub; i++) {
        const t = i / tub, c0 = curve.getPointAt(t), k = 1 + 0.06 * Math.pow(Math.abs(Math.sin(t * Math.PI * 7)), 0.6) - 0.03;
        for (let j = 0; j <= rad; j++) { const idx = i * (rad + 1) + j; p.setXYZ(idx, c0.x + (p.getX(idx) - c0.x) * k, c0.y + (p.getY(idx) - c0.y) * k, c0.z + (p.getZ(idx) - c0.z) * k); }
      }
      g.computeVertexNormals();
      const e0 = curve.getPointAt(0), e1 = curve.getPointAt(1);
      const cap0 = new THREE.SphereGeometry(R * 0.97, rad, Math.max(8, rad / 2)).translate(e0.x, e0.y, e0.z), cap1 = new THREE.SphereGeometry(R * 0.97, rad, Math.max(8, rad / 2)).translate(e1.x, e1.y, e1.z);
      for (const gg of [cap0, cap1]) gg.deleteAttribute('uv');
      g.deleteAttribute('uv');
      return mergeGeometries([g.index ? g.toNonIndexed() : g, cap0.toNonIndexed(), cap1.toNonIndexed()]);
    };
    const m = new THREE.Mesh(make(this.S(160), this.S(40)), mat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; m.userData.own = true; this.scene.add(m);
    const hm = new THREE.Mesh(make(44, 12)); hm.position.copy(m.position); hm.rotation.y = ry; hm.updateMatrixWorld(true); hm.userData.own = true; this.hitMeshes.push(hm); this.bunkerHits.push(hm);
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let t = 0; t <= 1.001; t += 1 / 14) { const p = curve.getPointAt(Math.min(1, t)); const wx = x + p.x * c + p.z * s, wz = z - p.x * s + p.z * c; this.colliders.push({ kind: 'c', x: wx, z: wz, r: R, h: R * 2, bunker: true }); }
    for (const t of [0.12, 0.38, 0.62, 0.88]) { const p = curve.getPointAt(t); this.coverSpots.push({ x: x + p.x * c + p.z * s, z: z - p.x * s + p.z * c, r: R, h: R * 2, type: 'snake' }); }
    this.bunkers.push(m);
  }

  // ---------- trees: smooth rounded canopies and clean trunks, instanced ----------
  buildTrees() {
    const r = rng(7), q = this.q, det = q === 'high' ? 5 : q === 'medium' ? 4 : 3;
    const canopyGeo = (seed, kind, det) => {
      const rr = rng(seed), parts = [];
      const n = kind === 'round' ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = rr() * Math.PI * 2, d = i === 0 ? 0 : 0.8 + rr() * 0.7, rad = i === 0 ? 1.9 : 1.1 + rr() * 0.7;
        const g = new THREE.IcosahedronGeometry(rad, det); g.deleteAttribute('uv'); g.deleteAttribute('normal');
        const mg = mergeVertices(g); mg.translate(Math.cos(a) * d, (i === 0 ? 0 : (rr() - 0.3) * 1.0), Math.sin(a) * d); parts.push(mg);
      }
      let g = mergeGeometries(parts.map(p => p.toNonIndexed()));
      g = mergeVertices(g, 1e-4);
      const p = g.attributes.position, col = [];
      let minY = Infinity, maxY = -Infinity; for (let i = 0; i < p.count; i++) { minY = Math.min(minY, p.getY(i)); maxY = Math.max(maxY, p.getY(i)); }
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = vnoise(x * 0.9 + seed, y * 0.9, z * 0.9) - 0.5;
        const len = Math.hypot(x, y * 0.9, z) || 1; p.setXYZ(i, x + x / len * n * 0.35, y + y / len * n * 0.3, z + z / len * n * 0.35);
        const t = (y - minY) / (maxY - minY); const v = 0.62 + 0.38 * Math.pow(t, 0.8); col.push(v, v, v);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      g.translate(0, 3.6, 0); return g;
    };
    const trunkGeo = new THREE.CylinderGeometry(0.17, 0.3, 4.0, this.S(28), 4).translate(0, 2.0, 0);
    { const p = trunkGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 0.8) * 0.06); } trunkGeo.computeVertexNormals(); }
    const pineGeo = (() => {
      const parts = []; for (let i = 0; i < 4; i++) { const rad = 2.0 - i * 0.42, h = 2.6 - i * 0.3; const g = new THREE.ConeGeometry(rad, h, this.S(56), 3); g.translate(0, 2.2 + i * 1.35 + h / 2, 0); g.deleteAttribute('uv'); parts.push(g.toNonIndexed()); }
      const g = mergeGeometries(parts); const p = g.attributes.position, col = [];
      for (let i = 0; i < p.count; i++) { const v = 0.68 + 0.32 * Math.min(1, (p.getY(i) - 2.2) / 6); col.push(v, v, v); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
    })();
    const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
    // leafy clumps: soft light and dark clusters across each crown so it reads as foliage, not a smooth ball
    leafMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vLeaf;
        float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { float c1 = vn3(vLeaf * 1.6), c2 = vn3(vLeaf * 4.2 + 7.0);
          float fade = 1.0 - smoothstep(0.25, 0.9, length(fwidth(vLeaf * 4.2)));
          float clump = smoothstep(0.3, 0.75, c1 * 0.65 + c2 * 0.35 * fade);
          diffuseColor.rgb *= mix(0.72, 1.12, clump);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.06, 0.82), smoothstep(0.7, 0.95, c2) * 0.4 * fade); }`);
    };
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x6e5440, roughness: 0.9 });
    const kinds = [canopyGeo(11, 'round', det), canopyGeo(23, 'round', det), canopyGeo(37, 'oval', det), pineGeo];
    // trees far from the field: lighter crowns and no shadows (their shadows would fall outside the shadow area anyway)
    const kindsFar = [canopyGeo(11, 'round', Math.max(2, det - 2)), canopyGeo(23, 'round', Math.max(2, det - 2)), canopyGeo(37, 'oval', Math.max(2, det - 2)), pineGeo];
    const spots = [];
    const F = FIELD, clear = (x, z) => Math.abs(x) < F.hx + 16 && Math.abs(z) < F.hz + 16; // keep the field, net, path and pads open
    const count = q === 'high' ? 110 : q === 'medium' ? 80 : 50;
    let tries = 0;
    while (spots.length < count && tries++ < 4000) {
      const a = r() * Math.PI * 2, d = 32 + Math.pow(r(), 0.8) * 120, x = Math.cos(a) * d * 0.85, z = Math.sin(a) * d * 1.1;
      if (clear(x, z)) continue; if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 5.5)) continue;
      spots.push([x, z, r()]);
    }
    // a few trees right by the path for shade, framing the field
    for (const [x, z] of [[-F.hx - 7, -10], [-F.hx - 7, 12], [F.hx + 7, -4], [F.hx + 7, 15], [-8, F.hz + 12], [9, -F.hz - 12]]) spots.push([x, z, r()]);
    const byKind = kinds.map(() => []);
    for (const [x, z, k] of spots) byKind[Math.floor(k * kinds.length) % kinds.length].push([x, z]);
    const mm = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), cc = new THREE.Color();
    const greens = [0x557f36, 0x5e8a3c, 0x48732f, 0x67893f, 0x4f7a34];
    kinds.forEach((geo, ki) => {
      const all = byKind[ki]; if (!all.length) return;
      for (const far of [false, true]) {
        const list = all.filter(([x, z]) => (Math.hypot(x, z * 0.75) > 46) === far); if (!list.length) continue;
        const crown = new THREE.InstancedMesh(far ? kindsFar[ki] : geo, leafMat, list.length), trunk = new THREE.InstancedMesh(trunkGeo, barkMat, list.length);
        list.forEach(([x, z], i) => {
          const s = 0.85 + r() * 0.5; e.set(0, r() * 6.28, 0); q4.setFromEuler(e); sv.set(s, s * (0.9 + r() * 0.25), s); pv.set(x, 0, z); mm.compose(pv, q4, sv);
          crown.setMatrixAt(i, mm); trunk.setMatrixAt(i, mm);
          cc.set(ki === 3 ? 0x36623a : greens[Math.floor(r() * greens.length)]); crown.setColorAt(i, cc);
          this.colliders.push({ kind: 'c', x, z, r: 0.35 * s, h: 4, tree: true });
        });
        for (const im of [crown, trunk]) { im.castShadow = !far; im.receiveShadow = true; this.scene.add(im); }
      }
    });
  }

  // ---------- staging: team tents, tables with pods, benches and lamp posts along the path ----------
  buildStaging() {
    const F = FIELD, S = (n) => this.S(n);
    const metal = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 0.8, roughness: 0.3 });
    const tableTop = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.5 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: 0.7 });
    const podMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.55 });
    const legG = new THREE.CylinderGeometry(0.035, 0.035, 2.6, S(20)).translate(0, 1.3, 0);
    for (const [team, sz] of [['blue', 1], ['red', -1]]) {
      const cz = sz * (F.hz + 6.5);
      for (const tx of [-4.2, 4.2]) {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.8, 4, 1).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: TEAM[team].color, roughness: 0.6, side: THREE.DoubleSide }));
        roof.scale.set(1, 1, 1); roof.position.set(tx, 3.0, cz); roof.castShadow = true; this.scene.add(roof);
        const val = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.22, 0.01), roof.material); val.position.set(tx, 2.52, cz + 1.49); this.scene.add(val);
        const val2 = val.clone(); val2.position.z = cz - 1.49; this.scene.add(val2);
        for (const [lx, lz] of [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]]) { const l = new THREE.Mesh(legG, metal); l.position.set(tx + lx, 0, cz + lz); l.castShadow = true; this.scene.add(l); }
        const top = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.05, 0.75, 4, 0.02), tableTop); top.position.set(tx, 0.76, cz); top.castShadow = true; this.scene.add(top);
        for (const [lx, lz] of [[-0.8, -0.3], [0.8, -0.3], [-0.8, 0.3], [0.8, 0.3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.74, 12).translate(0, 0.37, 0), metal); l.position.set(tx + lx, 0, cz + lz); this.scene.add(l); }
        for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, S(24)), podMat); p.position.set(tx - 0.6 + i * 0.24, 0.89, cz + (i % 2 ? 0.1 : -0.12)); this.scene.add(p); }
        this.colliders.push({ kind: 'b', x: tx, z: cz, hx: 0.95, hz: 0.42, h: 0.8, c: 1, s: 0 });
      }
    }
    // benches and lamp posts along the path
    const benchG = mergeGeometries([new RoundedBoxGeometry(1.8, 0.07, 0.42, 3, 0.03).translate(0, 0.45, 0), new RoundedBoxGeometry(1.8, 0.32, 0.06, 3, 0.03).translate(0, 0.72, -0.2)]);
    const benchLeg = new RoundedBoxGeometry(0.06, 0.45, 0.4, 2, 0.02).translate(0, 0.225, 0);
    const lampPole = new THREE.CylinderGeometry(0.06, 0.08, 4.2, S(24)).translate(0, 2.1, 0), lampHead = new THREE.SphereGeometry(0.22, S(32), S(16)).translate(0, 4.35, 0);
    const lampMat = this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0x3a3428, roughness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.4, metalness: 0.5 });
    const ox = F.hx + 15.6, oz = F.hz + 15.6;
    for (const [x, z, ry] of [[-ox, -8, Math.PI / 2], [-ox, 8, Math.PI / 2], [ox, -8, -Math.PI / 2], [ox, 8, -Math.PI / 2], [-6, oz, Math.PI], [6, -oz, 0]]) {
      const b = new THREE.Mesh(benchG, wood); b.position.set(x, 0, z); b.rotation.y = ry; b.castShadow = true; this.scene.add(b);
      for (const o of [-0.75, 0.75]) { const l = new THREE.Mesh(benchLeg, dark); l.position.set(x + Math.cos(ry) * o, 0, z - Math.sin(ry) * o); l.rotation.y = ry; this.scene.add(l); }
    }
    for (const [x, z] of [[-ox + 1.6, -20], [-ox + 1.6, 20], [ox - 1.6, -20], [ox - 1.6, 20], [-ox + 1.6, 0], [ox - 1.6, 0]]) {
      const p = new THREE.Mesh(lampPole, dark); p.position.set(x, 0, z); p.castShadow = true; this.scene.add(p);
      const h = new THREE.Mesh(lampHead, lampMat); h.position.set(x, 0, z); this.scene.add(h);
      (this.lampSpots = this.lampSpots || []).push(new THREE.Vector3(x, 4.35, z));
    }
  }

  // ---------- floodlights: four towers just outside the net, dark by day and blazing at night ----------
  buildFloods() {
    const F = FIELD, S = (n) => this.S(n), dark = new THREE.MeshStandardMaterial({ color: 0x30343b, roughness: 0.45, metalness: 0.55 });
    const floodMat = this.floodMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, emissive: 0x26282c, roughness: 0.25 });
    // the head is built facing +z, then turned toward the field and tipped down
    const frame = [new RoundedBoxGeometry(2.7, 1.42, 0.22, 3, 0.06)];
    const lights = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const x = -1.0 + c * 0.667, y = -0.34 + r * 0.68;
      frame.push(new THREE.CylinderGeometry(0.28, 0.28, 0.08, S(40)).rotateX(Math.PI / 2).translate(x, y, 0.13).toNonIndexed()); // a short round hood around each lamp (the rounded box has no index, so neither do these)
      lights.push(new THREE.CircleGeometry(0.235, S(48)).translate(x, y, 0.175));
    }
    const headG = mergeGeometries(frame), lightG = mergeGeometries(lights);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x41464f, roughness: 0.6, metalness: 0.2 }); // satin, so it never mirrors the dark sky in black patches
    const glowMap = this.glowTexture();
    this.glows = [];
    const glow = (pos, size, color, opacity) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      sp.position.copy(pos); sp.scale.set(size, size, 1); sp.visible = false; sp.renderOrder = 3; this.scene.add(sp); this.glows.push(sp); return sp;
    };
    const H = 11;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (F.hx + 4.6), z = sz * 13;
      const pole = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.13, 0.2, H, S(28)).translate(0, H / 2, 0), new THREE.CylinderGeometry(0.32, 0.36, 0.4, S(28)).translate(0, 0.2, 0)]), dark);
      pole.position.set(x, 0, z); pole.castShadow = true; this.scene.add(pole);
      const head = new THREE.Group(); head.position.set(x, H + 0.55, z); head.rotation.order = 'YXZ'; head.rotation.set(0.62, Math.atan2(-x, -z * 0.35), 0);
      const hm = new THREE.Mesh(headG, headMat); hm.castShadow = true; head.add(hm); head.add(new THREE.Mesh(lightG, floodMat));
      this.scene.add(head);
      head.updateMatrixWorld(true);
      glow(new THREE.Vector3(0, 0, 1.5).applyMatrix4(head.matrixWorld), 7.5, 0xdfe8ff, 0.8); // well out in front, so the tilted frame never pokes through the glow
    }
    for (const L of this.lampSpots || []) glow(L, 2.2, 0xffd9a0, 0.7); // the lamp posts by the path glow too
  }
  // a soft round glow, brightest in the middle and fading smoothly to nothing at the edge
  glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.04)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // ---------- soft hills on the horizon ----------
  buildHills() {
    const mat = this.hillMat = new THREE.MeshStandardMaterial({ color: 0x6f8f62, roughness: 1 });
    const r = rng(99);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 520 + r() * 160, rad = 120 + r() * 120;
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      m.scale.set(rad * 1.6, rad * (0.25 + r() * 0.2), rad); m.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); m.rotation.y = r() * 6; this.scene.add(m);
    }
  }

  update(t) { this.sky.material.uniforms.uTime.value = t; }

  // ---------- queries ----------
  // push a walker (circle at x,z with radius r) out of everything solid, and keep it inside the net
  // (height aware: someone flying over a bunker, standing on one, or passing under a floating one isn't pushed)
  collide(p, r, inField = true) {
    const y = p.y || 0, top = y + (p.crouch ? 1.25 : 1.8);
    for (const c of this.colliders) {
      if (y >= c.h - 0.3 || top <= (c.y0 || 0)) continue;
      if (c.kind === 'c') {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
        if (d < m && d > 1e-5) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
      } else {
        const dx = p.x - c.x, dz = p.z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
        if (d < r) {
          if (d < 1e-5) { // inside: push out along the shallow side
            const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
            if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; } else { ex = 0; ez = Math.sign(lz) || 1; }
            const nlx = ex ? Math.sign(lx || 1) * (c.hx + r) : lx, nlz = ez ? Math.sign(lz || 1) * (c.hz + r) : lz;
            p.x = c.x + nlx * c.c + nlz * c.s; p.z = c.z - nlx * c.s + nlz * c.c;
          } else {
            const k = r / d, nlx = qx + ex * k, nlz = qz + ez * k;
            p.x = c.x + nlx * c.c + nlz * c.s; p.z = c.z - nlx * c.s + nlz * c.c;
          }
        }
      }
    }
    if (inField) { const F = FIELD; p.x = Math.max(-F.hx + r, Math.min(F.hx - r, p.x)); p.z = Math.max(-F.hz + r, Math.min(F.hz - r, p.z)); }
  }
  // where a box collider's top is at a point along its length: flat, a dorito's ridge, or a tombstone's arch
  topOf(c, lx) {
    if (c.top === 'tri') return c.h * Math.max(0, 1 - Math.abs(lx) / c.hx);
    if (c.top === 'arch') { const R = c.hx; return c.h - R + Math.sqrt(Math.max(0, R * R - lx * lx)); }
    return c.h;
  }
  // the highest thing under (x, z) that someone whose feet are at y can stand on; 0 is the grass
  floorAt(x, z, y, r) {
    let f = 0; const e = r * 0.6;
    for (const c of this.colliders) {
      if (c.h > y + 0.35 || c.h <= f) continue;
      const dx = x - c.x, dz = z - c.z;
      if (c.kind === 'c') { if (dx * dx + dz * dz < (c.r + e) * (c.r + e)) f = c.h; continue; }
      const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
      if (Math.abs(lx) > c.hx + e || Math.abs(lz) > c.hz + e) continue;
      const t = this.topOf(c, Math.min(c.hx, Math.abs(lx))); if (t <= y + 0.35 && t > f) f = t;
    }
    return f;
  }
  // the underside of the lowest floating bunker above a head at height top (for bumping into it from below)
  ceilAt(x, z, top, r) {
    let cy = Infinity; const e = r * 0.6;
    for (const c of this.colliders) {
      if (!c.y0 || c.y0 < top - 0.05 || c.y0 >= cy) continue;
      const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + e) * (c.r + e)) cy = c.y0;
    }
    return cy;
  }
  // is the straight line from a to b blocked by cover? (used for bots seeing each other)
  blocked(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y;
    for (const c of this.colliders) {
      if (c.tree) continue;
      let t = -1;
      if (c.kind === 'c') {
        const fx = a.x - c.x, fz = a.z - c.z, A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - c.r * c.r, disc = B * B - 4 * A * C;
        if (disc < 0 || A < 1e-9) continue; const s = Math.sqrt(disc), t0 = (-B - s) / (2 * A), t1 = (-B + s) / (2 * A);
        if (t1 < 0 || t0 > 1) continue; t = Math.max(0, t0);
        const y0 = a.y + dy * t, y1 = a.y + dy * Math.min(1, t1); if (Math.min(y0, y1) > c.h || Math.max(y0, y1) < (c.y0 || 0)) continue;
        return true;
      } else {
        const ax = a.x - c.x, az = a.z - c.z, lx = ax * c.c - az * c.s, lz = ax * c.s + az * c.c, ldx = dx * c.c - dz * c.s, ldz = dx * c.s + dz * c.c;
        let t0 = 0, t1 = 1;
        for (const [o, d, h] of [[lx, ldx, c.hx], [lz, ldz, c.hz]]) {
          if (Math.abs(d) < 1e-9) { if (o < -h || o > h) { t0 = 2; break; } continue; }
          let u0 = (-h - o) / d, u1 = (h - o) / d; if (u0 > u1) [u0, u1] = [u1, u0]; t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 > t1) break;
        }
        if (t0 > t1 || t0 > 1) continue;
        const y0 = a.y + dy * t0, y1 = a.y + dy * t1; if (Math.min(y0, y1) > c.h || Math.max(y0, y1) < (c.y0 || 0)) continue;
        return true;
      }
    }
    return false;
  }
}
