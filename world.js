// World: real Arizona terrain, sky, lighting, vegetation.
import * as THREE from 'three';
import { Sky } from 'three/addons/Sky.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { Neighborhood, HOME } from './neighborhood.js';

// Points of interest with real coordinates (approximate to within ~100 m).
export const POIS = {
  home: [
    { name: '3301 W Paradise Dr', lat: 33.5946864, lon: -112.1299348 },
    { name: 'N 35th Ave & W Cactus Rd', lat: 33.5963803, lon: -112.1339765 },
  ],
  sedona: [
    { name: 'Cathedral Rock', lat: 34.8202, lon: -111.7929 },
    { name: 'Red Rock Crossing', lat: 34.8290, lon: -111.8045 },
    { name: 'Oak Creek', lat: 34.8262, lon: -111.7990 },
    { name: 'Courthouse Butte', lat: 34.8090, lon: -111.7660 },
  ],
  grandcanyon: [
    { name: 'Mather Point', lat: 36.0617, lon: -112.1078 },
    { name: 'Yavapai Point', lat: 36.0656, lon: -112.1171 },
    { name: 'Visitor Center', lat: 36.0590, lon: -112.1090 },
    { name: 'Grand Canyon Village', lat: 36.0560, lon: -112.1390 },
  ],
  phoenix: [
    { name: 'Camelback Summit', lat: 33.5151, lon: -111.9619 },
    { name: 'Echo Canyon Trailhead', lat: 33.5207, lon: -111.9748 },
    { name: 'Cholla Trailhead', lat: 33.5099, lon: -111.9459 },
    { name: 'Praying Monk', lat: 33.5184, lon: -111.9707 },
  ],
  monument: [
    { name: 'West Mitten Butte', lat: 36.9905, lon: -110.1063 },
    { name: 'East Mitten Butte', lat: 36.9937, lon: -110.0977 },
    { name: 'Merrick Butte', lat: 36.9802, lon: -110.0923 },
    { name: 'Visitor Center', lat: 36.9830, lon: -110.1115 },
  ],
};
// Where the player starts (real coordinates), snapped to flat ground nearby.
const SPAWNS = {
  home: { lat: 33.5946864, lon: -112.1299348 },
  sedona: { lat: 34.8255, lon: -111.7990 },
  grandcanyon: { lat: 36.0585, lon: -112.1100 },
  phoenix: { lat: 33.5207, lon: -111.9748 },
  monument: { lat: 36.9830, lon: -110.1115 },
};
const LOOK = {
  home: { sunElev: 54, sunAz: 340, turbidity: 2.0, fog: 0xc9d5e2, fogDensity: 0.00034, ground: [0.70, 0.60, 0.46], clouds: [0.36, 0.75], rayleigh: 2.4, mie: 0.0016, skyGain: 0.38, hemi: 0.78, env: 0.9, sun: 3.6 }, // a bright March midday, like the street video
  sedona: { sunElev: 14, sunAz: 250, turbidity: 6, fog: 0xd9a582, fogDensity: 0.00022, ground: [0.62, 0.30, 0.17] },
  grandcanyon: { sunElev: 22, sunAz: 225, turbidity: 4, fog: 0xbcc8d8, fogDensity: 0.00016, ground: [0.55, 0.45, 0.35] },
  phoenix: { sunElev: 30, sunAz: 200, turbidity: 8, fog: 0xd8c3a5, fogDensity: 0.00020, ground: [0.70, 0.60, 0.46] },
  monument: { sunElev: 10, sunAz: 260, turbidity: 7, fog: 0xe0a27a, fogDensity: 0.00018, ground: [0.76, 0.42, 0.22] },
};

// ---------- noise ----------
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
const NI = g => g.index ? g.toNonIndexed() : g;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export async function loadMapList() {
  const r = await fetch('maps/maps.json');
  return r.json();
}

export class World {
  constructor(scene, renderer, meta, quality) {
    this.scene = scene; this.renderer = renderer; this.meta = meta; this.quality = quality;
    this.look = LOOK[meta.id];
    this.size = meta.sizeMeters; this.half = this.size / 2;
    this.pois = (POIS[meta.id] || []).map(p => ({ ...p, ...this.latLonToWorld(p.lat, p.lon) }))
      .filter(p => Math.abs(p.x) < this.half && Math.abs(p.z) < this.half);
    this.objects = [];
  }

  latLonToWorld(lat, lon) {
    const b = this.meta.bounds;
    return { x: ((lon - b.west) / (b.east - b.west) - 0.5) * this.size, z: ((b.north - lat) / (b.north - b.south) - 0.5) * this.size };
  }
  worldToLatLon(x, z) {
    const b = this.meta.bounds;
    return { lon: b.west + (x / this.size + 0.5) * (b.east - b.west), lat: b.north - (z / this.size + 0.5) * (b.north - b.south) };
  }

  async load() {
    const buf = await (await fetch('maps/' + this.meta.file)).arrayBuffer();
    const raw = new Uint16Array(buf), S = this.meta.size;
    // Resample to a grid for this quality level (shared by mesh and physics).
    const R = this.quality === 'low' ? 224 : this.quality === 'medium' ? 300 : 384;
    this.res = R; this.cell = this.size / (R - 1);
    const h = new Float32Array(R * R);
    for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
      const fx = x / (R - 1) * (S - 1), fy = y / (R - 1) * (S - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(S - 1, x0 + 1), y1 = Math.min(S - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      const v = (raw[y0 * S + x0] * (1 - tx) + raw[y0 * S + x1] * tx) * (1 - ty) + (raw[y1 * S + x0] * (1 - tx) + raw[y1 * S + x1] * tx) * ty;
      h[y * R + x] = v / this.meta.scale; // meters above map minimum
    }
    // add fine rocky detail on steep ground (below the 16 m resolution of the source data)
    for (let y = 1; y < R - 1; y++) for (let x = 1; x < R - 1; x++) {
      const i = y * R + x, gx = h[i + 1] - h[i - 1], gz = h[i + R] - h[i - R];
      const slope = Math.hypot(gx, gz) / (2 * this.cell);
      const k = Math.min(1, Math.max(0, (slope - 0.35) * 1.5));
      if (k > 0) h[i] += (fbm(x * 0.9, y * 0.9, 3) - 0.5) * 7 * k * (this.cell / 16);
    }
    this.h = h;
    this.base = this.meta.minElev; // real elevation offset
    this.buildSky();
    this.buildTerrain();
    this.mapRect = { x: -this.half, z: -this.half, size: this.size };
    this.buildMapImage();
    if (this.meta.neighborhood) {
      this.nb = new Neighborhood(this, this.scene, this.quality);
      await this.nb.build();
      this.colliders = [];
      this.minClear = 7;
      this.mapImage = this.nb.mapImage; this.mapRect = this.nb.mapRect;
    } else this.buildVegetation();
  }

  heightAt(x, z) {
    const R = this.res;
    let fx = (x + this.half) / this.cell, fz = (z + this.half) / this.cell;
    fx = Math.max(0, Math.min(R - 1.001, fx)); fz = Math.max(0, Math.min(R - 1.001, fz));
    const x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0, h = this.h;
    // match the triangulation of PlaneGeometry (diagonal from (x0,z0+1) to (x0+1,z0))
    const a = h[z0 * R + x0], b = h[z0 * R + x0 + 1], c = h[(z0 + 1) * R + x0], d = h[(z0 + 1) * R + x0 + 1];
    if (tx + tz <= 1) return a + (b - a) * tx + (c - a) * tz;
    return d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  }
  normalAt(x, z, out = new THREE.Vector3()) {
    const e = this.cell;
    return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
  }
  elevationFeet(x, z) { return (this.heightAt(x, z) + this.base) * 3.28084; }
  clampToMap(v, margin = 40) {
    if (this.nb && margin < 50) { const p = this.nb.play; v.x = Math.max(p.minx, Math.min(p.maxx, v.x)); v.z = Math.max(p.minz, Math.min(p.maxz, v.z)); return v; } const m = this.half - margin; v.x = Math.max(-m, Math.min(m, v.x)); v.z = Math.max(-m, Math.min(m, v.z)); return v; }

  spawnPoint() {
    if (this.nb && this.nb.spawn) return this.nb.spawn;
    const s = SPAWNS[this.meta.id], p = this.latLonToWorld(s.lat, s.lon);
    let best = null, bestScore = Infinity; const n = new THREE.Vector3();
    for (let i = 0; i < 300; i++) {
      const a = i * 2.39996, r = Math.sqrt(i) * 9;
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      this.normalAt(x, z, n); const score = (1 - n.y) * 1000 + r * 0.05;
      if (score < bestScore) { bestScore = score; best = { x, z }; }
    }
    return best;
  }

  // ---------- sky & light ----------
  buildSky() {
    const L = this.look, scene = this.scene;
    const sky = new Sky(); sky.scale.setScalar(45000);
    const u = sky.material.uniforms;
    u.turbidity.value = L.turbidity; u.rayleigh.value = L.rayleigh || 1.6; u.mieCoefficient.value = L.mie || 0.0035; u.mieDirectionalG.value = 0.8;
    const phi = THREE.MathUtils.degToRad(90 - L.sunElev), theta = THREE.MathUtils.degToRad(L.sunAz);
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    u.sunPosition.value.copy(this.sunDir);
    if (L.skyGain && u.skyGain) u.skyGain.value = L.skyGain;
    if (L.clouds && u.cloudCoverage) { u.cloudCoverage.value = L.clouds[0]; u.cloudDensity.value = L.clouds[1]; }
    scene.add(sky); this.sky = sky;
    // Environment lighting from the sky
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    // soft gradient dome for ambient light (no sun hotspot, so nothing blows out)
    const envScene = new THREE.Scene();
    const fogC = new THREE.Color(L.fog), gC = new THREE.Color(...L.ground);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color(0x4f86c6) }, hor: { value: fogC }, bot: { value: gC.multiplyScalar(0.6) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top, hor, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, bot, pow(-h, 0.4)); gl_FragColor = vec4(c, 1.0); }',
    }));
    envScene.add(dome);
    this.envRT = pmrem.fromScene(envScene, 0.02, 0.1, 500);
    dome.geometry.dispose(); dome.material.dispose();
    scene.environment = this.envRT.texture; scene.environmentIntensity = L.env || 0.7;
    pmrem.dispose();

    scene.fog = new THREE.FogExp2(L.fog, L.fogDensity);
    const warm = new THREE.Color().setHSL(0.08, 0.6, L.sunElev < 18 ? 0.72 : 0.9);
    const sun = new THREE.DirectionalLight(warm, L.sun || (L.sunElev < 18 ? 2.6 : 3.0));
    sun.position.copy(this.sunDir).multiplyScalar(400);
    if (this.quality !== 'low') {
      sun.castShadow = true;
      const ms = this.quality === 'high' ? 2048 : 1024;
      sun.shadow.mapSize.set(ms, ms);
      const c = sun.shadow.camera; c.left = c.bottom = -90; c.right = c.top = 90; c.near = 10; c.far = 1200;
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
    }
    scene.add(sun); scene.add(sun.target); this.sun = sun;
    scene.add(new THREE.HemisphereLight(0xbfd6ff, new THREE.Color(...L.ground), L.hemi || 0.55));
  }
  updateSun(playerPos) {
    // keep the shadow box centered on the player, snapped to texels to avoid shimmering
    const snap = 2;
    const cx = Math.round(playerPos.x / snap) * snap, cz = Math.round(playerPos.z / snap) * snap;
    this.sun.target.position.set(cx, playerPos.y, cz);
    this.sun.position.set(cx, playerPos.y, cz).addScaledVector(this.sunDir, 500);
  }

  // ---------- terrain ----------
  terrainColor(id, x, z, hgt, ny, out) {
    const elev = hgt + this.base;
    const n1 = fbm(x * 0.004, z * 0.004, 4), n2 = fbm(x * 0.03 + 7, z * 0.03, 3);
    const steep = THREE.MathUtils.smoothstep(ny, 0.93, 0.72); // 0 flat, 1 cliff
    let r, g, b;
    const mix = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
    let c;
    if (id === 'grandcanyon') {
      const e = elev + (n1 - 0.5) * 30 + Math.sin(x * 0.01 + z * 0.006) * 6;
      const bands = [[2140, [0.80, 0.73, 0.60]], [2080, [0.74, 0.60, 0.46]], [1990, [0.87, 0.79, 0.64]], [1850, [0.63, 0.33, 0.22]],
        [1680, [0.70, 0.40, 0.27]], [1480, [0.60, 0.41, 0.33]], [1250, [0.55, 0.52, 0.42]], [-1e9, [0.48, 0.45, 0.36]]];
      c = bands[bands.length - 1][1];
      for (let i = 0; i < bands.length; i++) if (e > bands[i][0]) { c = bands[i][1]; break; }
      const strat = 0.88 + 0.12 * Math.sin(e * 0.9);
      c = c.map(v => v * strat);
      const forest = elev > 2090 ? (1 - steep) * THREE.MathUtils.smoothstep(n2, 0.3, 0.6) : 0;
      c = mix(c, [0.28, 0.31, 0.19], forest * 0.85);
      if (elev > 2090) c = mix(c, [0.62, 0.49, 0.35], (1 - steep) * (1 - forest) * 0.6);
    } else if (id === 'sedona') {
      const rock = [0.66, 0.28, 0.15], buff = [0.80, 0.62, 0.45], soil = [0.58, 0.32, 0.19], veg = [0.30, 0.34, 0.20];
      c = mix(soil, rock, steep);
      const band = 0.5 + 0.5 * Math.sin(elev * 0.35 + n1 * 4);
      c = mix(c, buff, steep * THREE.MathUtils.smoothstep(elev, 1480, 1620) * band * 0.7);
      c = mix(c, veg, (1 - steep) * THREE.MathUtils.smoothstep(n2, 0.35, 0.7) * 0.75);
    } else if (id === 'phoenix' || id === 'home') {
      const sand = [0.74, 0.64, 0.50], rock = [0.50, 0.36, 0.28], red = [0.62, 0.38, 0.27], veg = [0.42, 0.43, 0.30];
      c = mix(sand, rock, steep);
      c = mix(c, red, THREE.MathUtils.smoothstep(elev, 450, 600) * steep * n1);
      c = mix(c, veg, (1 - steep) * THREE.MathUtils.smoothstep(n2, 0.4, 0.75) * 0.6);
    } else {
      const sand = [0.80, 0.44, 0.23], butte = [0.56, 0.25, 0.14], pale = [0.78, 0.60, 0.46], veg = [0.50, 0.45, 0.30];
      c = mix(sand, butte, steep);
      c = mix(c, pale, steep * THREE.MathUtils.smoothstep(elev, 1850, 1950) * 0.5);
      c = mix(c, veg, (1 - steep) * THREE.MathUtils.smoothstep(n2, 0.5, 0.8) * 0.4);
    }
    const shade = 0.82 + 0.3 * n1;
    out[0] = c[0] * shade; out[1] = c[1] * shade; out[2] = c[2] * shade;
    return out;
  }

  makeDetailTexture() {
    const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      // tileable noise via wrapped sampling
      const v = 0.55 * this.tileNoise(x, y, s, 16) + 0.3 * this.tileNoise(x, y, s, 48) + 0.15 * Math.random();
      const g = Math.floor(110 + v * 145);
      const i = (y * s + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = g; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  makeNormalTexture() {
    const s = 256, hgt = new Float32Array(s * s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) hgt[y * s + x] = 0.5 * this.tileNoise(x, y, s, 24) + 0.3 * this.tileNoise(x, y, s, 64) + 0.2 * this.tileNoise(x, y, s, 128);
    // scatter pebbles
    for (let i = 0; i < 900; i++) { const cx = Math.random() * s, cy = Math.random() * s, r = 1 + Math.random() * 2.5;
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y); if (d < r) { const xx = ((Math.floor(cx) + x) % s + s) % s, yy = ((Math.floor(cy) + y) % s + s) % s; hgt[yy * s + xx] += 0.25 * Math.sqrt(1 - d / r); } } }
    const cv = document.createElement('canvas'); cv.width = cv.height = s; const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const l = hgt[y * s + (x + s - 1) % s], r = hgt[y * s + (x + 1) % s], u = hgt[((y + s - 1) % s) * s + x], d = hgt[((y + 1) % s) * s + x];
      const nx = (l - r) * 3, ny = (u - d) * 3, nz = 1, len = Math.hypot(nx, ny, nz), i = (y * s + x) * 4;
      img.data[i] = (nx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  tileNoise(x, y, s, f) {
    const fx = x / s * f, fy = y / s * f, xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi;
    const h = (a, b) => hash(((a % f) + f) % f, ((b % f) + f) % f);
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const A = h(xi, yi), B = h(xi + 1, yi), C = h(xi, yi + 1), D = h(xi + 1, yi + 1);
    return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v;
  }

  buildTerrain() {
    const R = this.res, geo = new THREE.PlaneGeometry(this.size, this.size, R - 1, R - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.h[i]);
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal, cols = new Float32Array(pos.count * 3), c = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      this.terrainColor(this.meta.id, pos.getX(i), pos.getZ(i), pos.getY(i), nrm.getY(i), c);
      cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2];
    }
    // cavity shading: darken gullies and canyon floors, brighten ridges (baked ambient occlusion)
    const R2 = this.res, hh = this.h, rad = 3;
    for (let y = 0; y < R2; y++) for (let x = 0; x < R2; x++) {
      let s = 0, n = 0;
      for (let j = -rad; j <= rad; j += rad) for (let i = -rad; i <= rad; i += rad) {
        const xx = Math.min(R2 - 1, Math.max(0, x + i)), yy = Math.min(R2 - 1, Math.max(0, y + j)); s += hh[yy * R2 + xx]; n++;
      }
      const d = (s / n - hh[y * R2 + x]) / (this.cell * rad); // >0 = concave
      const ao = Math.min(1.12, Math.max(0.55, 1 - d * 1.6));
      const k = (y * R2 + x) * 3; cols[k] *= ao; cols[k + 1] *= ao; cols[k + 2] *= ao;
    }
    // convert sRGB-ish authored colors to linear
    for (let i = 0; i < cols.length; i++) cols[i] = Math.pow(cols[i], 2.2);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const detail = this.makeDetailTexture(); detail.repeat.set(this.size / 9, this.size / 9);
    const nmap = this.makeNormalTexture(); nmap.repeat.set(this.size / 5, this.size / 5);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, normalMap: nmap, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.96, metalness: 0 });
    // second, larger scale of detail to break up tiling
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 texelColor = texture2D( map, vMapUv );
          vec4 texel2 = texture2D( map, vMapUv * 0.137 + 0.31 );
          diffuseColor *= mix(texelColor, texel2, 0.45) * 1.25;
        #endif`);
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = this.quality !== 'low';
    this.scene.add(mesh); this.terrain = mesh;
    // distant desert floor beyond the map so the horizon is not empty
    const g2 = new THREE.RingGeometry(this.half * 0.98, 40000, 64, 1); g2.rotateX(-Math.PI / 2);
    let edge = 0, cnt = 0;
    for (let i = 0; i < R; i++) { edge += this.h[i] + this.h[(R - 1) * R + i] + this.h[i * R] + this.h[i * R + R - 1]; cnt += 4; }
    const floorCol = new THREE.Color(...this.look.ground).multiplyScalar(0.8);
    const ring = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: floorCol, roughness: 1 }));
    ring.position.y = edge / cnt - 8; this.scene.add(ring);
  }

  // ---------- vegetation ----------
  buildVegetation() {
    const id = this.meta.id, q = this.quality;
    const count = q === 'low' ? 1400 : q === 'medium' ? 3200 : 6000;
    const radius = q === 'low' ? 900 : 1400;
    const center = this.spawnPoint();
    const kinds = this.vegKinds();
    const lists = kinds.map(() => []);
    const rand = rng(1234 + id.length * 99), n = new THREE.Vector3();
    let tries = 0;
    while (tries++ < count * 4 && lists.reduce((s, l) => s + l.length, 0) < count) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * radius;
      const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
      if (Math.abs(x) > this.half - 20 || Math.abs(z) > this.half - 20) continue;
      this.normalAt(x, z, n); const y = this.heightAt(x, z), elev = y + this.base;
      const roll = rand();
      let acc = 0;
      for (let k = 0; k < kinds.length; k++) {
        const K = kinds[k]; acc += K.weight;
        if (roll < acc) {
          if (n.y < K.minNy) break;
          if (K.minElev && elev < K.minElev) break;
          if (K.dense && fbm(x * 0.01, z * 0.01, 2) < K.dense) break;
          lists[k].push({ x, y, z, s: K.scale[0] + rand() * (K.scale[1] - K.scale[0]), ry: rand() * 6.28, tilt: K.tilt ? (rand() - 0.5) * 0.25 : 0 });
          break;
        }
      }
    }
    const m = new THREE.Matrix4(), qt = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    this.colliders = [];
    kinds.forEach((K, k) => {
      const L = lists[k]; if (!L.length) return;
      const im = new THREE.InstancedMesh(K.geo, K.mat, L.length);
      L.forEach((o, i) => {
        e.set(o.tilt, o.ry, o.tilt * 0.7); qt.setFromEuler(e); sc.setScalar(o.s); p.set(o.x, o.y - 0.15 * o.s, o.z);
        m.compose(p, qt, sc); im.setMatrixAt(i, m);
        if (K.collide) this.colliders.push({ x: o.x, z: o.z, r: K.collide * o.s, y: o.y, h: K.height * o.s });
      });
      im.castShadow = q !== 'low'; im.receiveShadow = q === 'high';
      im.frustumCulled = false; // instances span a wide area
      this.scene.add(im);
    });
  }

  vegKinds() {
    const id = this.meta.id;
    const std = (hex, rough = 0.9) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, flatShading: true, vertexColors: false });
    const saguaro = () => {
      const parts = [];
      const trunk = new THREE.CylinderGeometry(0.32, 0.38, 6, 10, 1); trunk.translate(0, 3, 0); parts.push(trunk);
      const top = new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); top.translate(0, 6, 0); parts.push(top);
      const arm = (side, hgt, up) => {
        const h1 = new THREE.CylinderGeometry(0.22, 0.22, 1.0, 8); h1.rotateZ(Math.PI / 2); h1.translate(side * 0.75, hgt, 0); parts.push(h1);
        const v = new THREE.CylinderGeometry(0.22, 0.24, up, 8); v.translate(side * 1.2, hgt + up / 2, 0); parts.push(v);
        const t = new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2); t.translate(side * 1.2, hgt + up, 0); parts.push(t);
      };
      arm(1, 3.0, 1.8); arm(-1, 3.8, 1.4);
      const g = mergeGeometries(parts.map(p => NI(p))); return g;
    };
    const pine = () => {
      const t = new THREE.CylinderGeometry(0.18, 0.28, 3, 6); t.translate(0, 1.5, 0);
      const c1 = new THREE.ConeGeometry(2.0, 4.2, 7); c1.translate(0, 4.2, 0);
      const c2 = new THREE.ConeGeometry(1.5, 3.4, 7); c2.translate(0, 6.2, 0);
      const c3 = new THREE.ConeGeometry(0.9, 2.6, 7); c3.translate(0, 8.0, 0);
      return { trunk: t, crown: mergeGeometries([c1, c2, c3].map(g => NI(g))) };
    };
    const blob = (r, d) => { const g = new THREE.IcosahedronGeometry(r, d); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const s = 0.8 + 0.35 * hash(Math.round(p.getX(i) * 50), Math.round(p.getZ(i) * 50 + p.getY(i) * 13)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.85, p.getZ(i) * s); }
      g.computeVertexNormals(); return g; };
    const juniper = () => { const b = blob(1.6, 1); b.translate(0, 1.6, 0); const t = new THREE.CylinderGeometry(0.15, 0.25, 1.2, 5); t.translate(0, 0.5, 0);
      return { trunk: t, crown: b }; };
    const shrub = () => { const b = blob(0.7, 1); b.translate(0, 0.45, 0); return b; };
    const rock = () => { const b = blob(1, 1); b.translate(0, 0.35, 0); return b; };

    const out = [];
    const add = (o) => out.push(o);
    const rockCol = { sedona: 0x8a4428, grandcanyon: 0xa88a6c, phoenix: 0x7a6252, monument: 0x8c4426 }[id];
    const shrubCol = { sedona: 0x46522a, grandcanyon: 0x565a36, phoenix: 0x666a3c, monument: 0x76703f }[id];
    if (id === 'phoenix') {
      add({ geo: saguaro(), mat: std(0x4f6b3a, 0.8), weight: 0.22, minNy: 0.8, scale: [0.7, 1.5], collide: 0.45, height: 6, tilt: true });
      // palo verde style: green trunk tree
      const pv = juniper(); add({ geo: pv.crown, mat: std(0x6a7a3a), weight: 0.12, minNy: 0.85, scale: [0.9, 1.6], collide: 0, height: 3 });
    }
    if (id === 'sedona' || id === 'grandcanyon') {
      const jn = juniper();
      add({ geo: jn.crown, mat: std(0x2a3a1c), weight: id === 'sedona' ? 0.42 : 0.2, minNy: 0.78, scale: [0.8, 1.7], collide: 0.5, height: 3, tilt: true });
      add({ geo: jn.trunk, mat: std(0x4a3626), weight: 0, minNy: 2, scale: [1, 1] });
    }
    if (id === 'grandcanyon') {
      const pn = pine();
      add({ geo: pn.crown, mat: std(0x1f3319), weight: 0.35, minNy: 0.85, minElev: 2080, scale: [1.0, 2.1], collide: 0.5, height: 10, dense: 0.35, _trunk: pn.trunk });
    }
    add({ geo: shrub(), mat: std(shrubCol), weight: 0.3, minNy: 0.7, scale: [0.6, 1.6] });
    add({ geo: rock(), mat: std(rockCol, 1), weight: 0.2, minNy: 0.5, scale: [0.5, 3.0], collide: 0.9, height: 1.2, tilt: true });
    // pine trunks: duplicate kind sharing placement is complex; give crowns a trunk by merging
    for (const k of out) if (k._trunk) { k.geo = mergeGeometries([k.geo, NI(k._trunk)]); }
    // juniper trunk merged too
    for (let i = 0; i < out.length; i++) if (out[i].weight === 0) { const prev = out[i - 1]; prev.geo = mergeGeometries([NI(prev.geo), NI(out[i].geo)]); out.splice(i, 1); i--; }
    // normalize weights
    const tot = out.reduce((s, k) => s + k.weight, 0); out.forEach(k => k.weight /= tot);
    return out;
  }

  // ---------- 2D map image (hillshade) ----------
  buildMapImage() {
    const R = this.res, cv = document.createElement('canvas'); cv.width = cv.height = R;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(R, R), c = [0, 0, 0];
    let mn = Infinity, mx = -Infinity; for (const v of this.h) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
      const i = y * R + x, hx = this.h[i + (x < R - 1 ? 1 : 0)] - this.h[i - (x > 0 ? 1 : 0)], hz = this.h[i + (y < R - 1 ? R : 0)] - this.h[i - (y > 0 ? R : 0)];
      const shade = Math.max(0.25, Math.min(1.3, 0.85 + (-hx - hz) * 0.03));
      const wx = x * this.cell - this.half, wz = y * this.cell - this.half;
      const ny = 2 * this.cell / Math.hypot(hx, 2 * this.cell, hz);
      this.terrainColor(this.meta.id, wx, wz, this.h[i], ny, c);
      const t = (this.h[i] - mn) / (mx - mn + 1e-6);
      const contour = (Math.floor((this.h[i]) / 20) !== Math.floor((this.h[i + (x < R - 1 ? 1 : 0)]) / 20)) ? 0.8 : 1;
      const p = i * 4;
      img.data[p] = Math.min(255, c[0] * 255 * shade * contour * (0.85 + t * 0.3));
      img.data[p + 1] = Math.min(255, c[1] * 255 * shade * contour * (0.85 + t * 0.3));
      img.data[p + 2] = Math.min(255, c[2] * 255 * shade * contour * (0.85 + t * 0.3));
      img.data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this.mapImage = cv;
  }
}

// Small preview for the menu cards: hillshade from the raw file.
export async function mapPreview(meta, canvas) {
  const buf = await (await fetch('maps/' + meta.file)).arrayBuffer();
  const raw = new Uint16Array(buf), S = meta.size;
  const W = canvas.width = 240, H = canvas.height = 120, ctx = canvas.getContext('2d'), img = ctx.createImageData(W, H);
  const L = LOOK[meta.id].ground;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = Math.floor(x / W * (S - 2)), sy = Math.floor((y / H * 0.5 + 0.25) * (S - 2));
    const i = sy * S + sx, d = (raw[i] - raw[i + 1 + S]) / meta.scale;
    const sh = Math.max(0.3, Math.min(1.4, 0.9 + d * 0.06));
    const p = (y * W + x) * 4;
    img.data[p] = L[0] * 255 * sh; img.data[p + 1] = L[1] * 255 * sh; img.data[p + 2] = L[2] * 255 * sh; img.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
