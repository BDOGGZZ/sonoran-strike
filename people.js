// Paintball players: smooth rounded bodies in team jerseys, padded, with full masks and glossy goggles.
// Each body is merged into a few meshes (colors baked into the vertices) so ten players stay cheap to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MARKER_LOOKS, DEFAULT, encode } from './outfits.js';

const HIP = 0.93;
const mainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }); // fabric: soft and matte, not plastic
const plasticMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, envMapIntensity: 1.1 }); // mask shell and pods
const shinyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.6, envMapIntensity: 1.1 });
// jetpack flame: a smooth teardrop that glows white hot at the nozzle and fades to orange at the tip (no texture, no noise)
// each jetpack style is the same flame in other colors (core at the nozzle, middle, and the tip)
export const FLAMES = {
  classic: [[1.0, 0.96, 0.82], [1.0, 0.62, 0.16], [0.95, 0.3, 0.06]],
  blue: [[0.9, 0.97, 1.0], [0.35, 0.68, 1.0], [0.12, 0.26, 0.95]],
  toxic: [[0.95, 1.0, 0.85], [0.55, 1.0, 0.25], [0.12, 0.7, 0.1]],
  purple: [[1.0, 0.9, 1.0], [0.82, 0.45, 1.0], [0.5, 0.15, 0.9]],
  rainbow: [[1.0, 1.0, 1.0], [1.0, 0.4, 0.4], [0.4, 0.4, 1.0]],
  pink: [[1.0, 0.93, 0.97], [1.0, 0.45, 0.76], [0.86, 0.14, 0.52]],
  golden: [[1.0, 1.0, 0.86], [1.0, 0.84, 0.3], [0.86, 0.52, 0.04]],
};
const flameMats = {};
function flameFor(style) {
  if (flameMats[style]) return flameMats[style];
  const [a, b, c] = FLAMES[style] || FLAMES.classic, m = flameMat.clone();
  m.uniforms = { uCore: { value: new THREE.Color(...a) }, uMid: { value: new THREE.Color(...b) }, uEdge: { value: new THREE.Color(...c) } };
  return (flameMats[style] = m);
}
// the rainbow jetpack's colors slowly cycle (called once a frame by the game)
export function tickFlames(t) {
  const m = flameMats.rainbow; if (!m) return;
  m.uniforms.uMid.value.setHSL((t * 0.25) % 1, 1, 0.6); m.uniforms.uEdge.value.setHSL((t * 0.25 + 0.33) % 1, 1, 0.5);
}
// exhaust smoke: white, with a light tint of the flame color for the colored jetpacks
export function puffColor(style, out, t) {
  if (style === 'rainbow') return out.setHSL((t * 0.6 + Math.random() * 0.15) % 1, 0.85, 0.66);
  const f = FLAMES[style]; if (!f || style === 'classic') return out.setRGB(1, 1, 1);
  return out.setRGB(0.55 + 0.45 * f[1][0], 0.55 + 0.45 * f[1][1], 0.55 + 0.45 * f[1][2]);
}
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
  uniforms: { uCore: { value: new THREE.Color(1, 0.96, 0.82) }, uMid: { value: new THREE.Color(1, 0.62, 0.16) }, uEdge: { value: new THREE.Color(0.95, 0.3, 0.06) } },
  fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform vec3 uCore; uniform vec3 uMid; uniform vec3 uEdge;
    void main(){ float t = vUv.y; vec3 c = mix(uCore, uMid, smoothstep(0.02, 0.26, t)); c = mix(c, uEdge, smoothstep(0.36, 0.85, t));
      float f = abs(dot(normalize(vN), normalize(vV))); float a = (1.0 - smoothstep(0.5, 1.0, t)) * mix(0.25, 1.0, f);
      gl_FragColor = vec4(c * a * mix(1.7, 0.95, smoothstep(0.0, 0.3, t)), a); }`,
});
const flameGeo = (() => {
  const prof = [[0.034, 0], [0.044, -0.03], [0.046, -0.07], [0.038, -0.15], [0.024, -0.25], [0.01, -0.33], [0.0, -0.37]].map(([r, y]) => new THREE.Vector2(r, y));
  const parts = [-1, 1].map(sd => new THREE.LatheGeometry(prof, 20).translate(sd * 0.07, 0, 0));
  const g = mergeGeometries(parts); g.translate(0, 0.095, -0.19); return g;
})();
const lensMats = {}; // tinted mirror goggles, one per team color
function lensFor(team) {
  return lensMats[team.color] || (lensMats[team.color] = new THREE.MeshStandardMaterial({ color: new THREE.Color(team.color).lerp(new THREE.Color(0xffffff), 0.25), roughness: 0.06, metalness: 1.0, envMapIntensity: 1.8, emissive: team.color, emissiveIntensity: 0.35 }));
}

// monochrome: every color becomes a shade of one hue (keeping how light or dark it was)
const _c = new THREE.Color();
export function monoShade(color, hue) {
  _c.set(color); const L = 0.2126 * _c.r + 0.7152 * _c.g + 0.0722 * _c.b; // linear luminance
  const l = 0.07 + 0.66 * Math.pow(L, 0.42), sat = 0.62 - 0.3 * Math.abs(l - 0.4);
  return _c.setHSL(hue, sat, l, THREE.SRGBColorSpace).getHex();
}
class Builder {
  constructor(seg, hue = null) { this.parts = []; this.seg = seg; this.hue = hue; }
  add(geo, color, m, raw = false) { // raw: keep the color as it is (a gold marker stays gold)
    if (this.hue !== null && !raw) color = monoShade(color, this.hue);
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  build() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g; }
}
const T = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
function capsule(a, b, r, seg) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 8, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// marker parts in their own space: barrel along +z, origin at the top of the grip
const BARREL = { std: [0.32, 1, 1], rapid: [0.22, 1.12, 1.15], long: [0.5, 0.9, 0.88] }; // barrel length, its thickness, hopper size
function markerParts(B, M, team, seg, gun = 'team', kind = 'std') {
  const [bl, bt, hs] = BARREL[kind] || BARREL.std;
  const S = (n) => Math.max(12, Math.round(n * seg)), look = MARKER_LOOKS[gun] || MARKER_LOOKS.team;
  const th = (() => { const h = {}; new THREE.Color(team.color).getHSL(h); return h.h; })();
  // each part's color from the marker's look; a fixed hue (gold) keeps its real color instead of the team shade
  const col = (p) => [new THREE.Color().setHSL(p[4] ?? th, p[1], p[0], THREE.SRGBColorSpace).getHex(), p[4] != null];
  const body = new THREE.CapsuleGeometry(0.022, 0.2, 6, S(24)); body.rotateX(Math.PI / 2); body.scale(0.75, 1.15, 1);
  const [bc, braw] = gun === 'team' ? [team.color, false] : col(look.body), [rc, rraw] = col(look.barrel), [tc, traw] = col(look.tank);
  B.add(body, bc, new THREE.Matrix4().multiplyMatrices(M, T(0, 0.02, 0.06)), braw);
  B.add(new THREE.CapsuleGeometry(0.016, 0.07, 4, S(16)), 0x1b1c1e, new THREE.Matrix4().multiplyMatrices(M, T(0, -0.045, -0.01, -0.3)));
  B.add(new THREE.CylinderGeometry(0.0125 * bt, 0.0125 * bt, bl, S(24)).rotateX(Math.PI / 2), gun === 'team' ? 0x16181b : rc, new THREE.Matrix4().multiplyMatrices(M, T(0, 0.025, 0.17 + bl / 2)), rraw);
  B.add(new THREE.CylinderGeometry(0.014, 0.014, 0.04, S(20)), 0x16181b, new THREE.Matrix4().multiplyMatrices(M, T(0, 0.06, 0.04)));
  if (kind === 'rapid') B.add(new THREE.CylinderGeometry(0.019, 0.019, 0.15, S(24)).rotateX(Math.PI / 2), bc, new THREE.Matrix4().multiplyMatrices(M, T(0, 0.025, 0.25)), braw); // the vented shroud
  B.add(new THREE.SphereGeometry(1, S(32), S(20)), 0x3a4148, new THREE.Matrix4().multiplyMatrices(M, T(0, 0.13 + (hs - 1) * 0.05, 0.035, 0, 0, 0, 0.058 * hs, 0.062 * hs, 0.1 * hs)));
  B.add(new THREE.CapsuleGeometry(0.032, 0.15, 6, S(24)).rotateX(Math.PI / 2), gun === 'team' ? 0x2b2e33 : tc, new THREE.Matrix4().multiplyMatrices(M, T(0, -0.085, -0.15)), traw);
}

export function makeLabel(text, css) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d');
  c.font = '600 58px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  const w = Math.min(480, c.measureText(text).width + 64), x = (512 - w) / 2;
  c.fillStyle = 'rgba(12,16,22,0.55)'; c.beginPath(); c.roundRect(x, 22, w, 84, 42); c.fill();
  c.fillStyle = css; c.beginPath(); c.arc(x + 36, 64, 12, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, x + 58, 66, w - 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
  s.scale.set(0.95, 0.24, 1); s.renderOrder = 6; return s;
}

// ---------- outfits: hats and helmets (built around the head at y 0.69), then body styles ----------
const top = (r, part) => new THREE.SphereGeometry(r, 40, 16, 0, Math.PI * 2, 0, Math.PI * part); // a dome
function tapered(points, r0, tub, rad) { // a tube along a curve that narrows to a point (horns)
  const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, tub, r0, rad, false), p = g.attributes.position;
  for (let i = 0; i <= tub; i++) { const c = curve.getPointAt(i / tub), k = 1 - 0.92 * (i / tub); for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; p.setXYZ(n, c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k); } }
  g.computeVertexNormals(); return g;
}
function headwear(id, B, SH, PL, L, S) {
  const HY = 0.69;
  if (id === 'cap') { // a baseball cap worn backwards
    B.add(new THREE.SphereGeometry(0.117, S(40), S(14), 0, Math.PI * 2, 0, Math.PI * 0.46), 0x5a5a5a, T(0, HY + 0.012, -0.004, 0, 0, 0, 1, 1, 1.06));
    B.add(new THREE.CylinderGeometry(0.088, 0.088, 0.012, S(32), 1, false, Math.PI / 2, Math.PI), 0x2b2e33, T(0, HY + 0.05, -0.098, -0.18, 0, 0, 1, 1, 1.05));
    B.add(new THREE.SphereGeometry(0.013, 12, 8), 0x2b2e33, T(0, HY + 0.128, -0.004));
  } else if (id === 'beanie') {
    B.add(new THREE.SphereGeometry(0.12, S(40), S(16), 0, Math.PI * 2, 0, Math.PI * 0.5), 0x6a6a6a, T(0, HY + 0.012, -0.004, 0, 0, 0, 1, 1.22, 1.06));
    B.add(new THREE.TorusGeometry(0.118, 0.022, 10, S(48)).rotateX(Math.PI / 2), 0x3a3a3a, T(0, HY + 0.022, -0.004, 0, 0, 0, 1, 1, 1.06));
    B.add(new THREE.SphereGeometry(0.042, S(20), S(14)), 0xd9d9d6, T(0, HY + 0.172, -0.01));
  } else if (id === 'mohawk') { // a row of spikes over the top, front to back
    for (let i = 0; i < 7; i++) {
      const a = -0.25 + i * 0.3, n = new THREE.Vector3(0, Math.cos(a), -Math.sin(a)), h = 0.13 - Math.abs(i - 2.5) * 0.014;
      const g = new THREE.ConeGeometry(0.03, h, S(16)).translate(0, h / 2 - 0.01, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      B.add(g, 0x23272d, T(0, HY + n.y * 0.112, n.z * 0.112));
    }
  } else if (id === 'cowboy') {
    const crown = [[0.0, 0.13], [0.06, 0.142], [0.1, 0.128], [0.116, 0.08], [0.119, 0.0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
    B.add(new THREE.LatheGeometry(crown, S(48)), 0x6b5a4a, T(0, HY + 0.035, 0, 0, 0, 0, 1, 1, 1.1));
    const brim = [[0.105, 0.012], [0.17, 0.0], [0.21, 0.012], [0.226, 0.032], [0.222, 0.04], [0.205, 0.025], [0.165, 0.014], [0.105, 0.024]].map(([r, y]) => new THREE.Vector2(r, y));
    B.add(new THREE.LatheGeometry(brim, S(64)), 0x6b5a4a, T(0, HY + 0.03, 0, 0, 0, 0, 1, 1, 1.15));
    B.add(new THREE.TorusGeometry(0.118, 0.011, 8, S(48)).rotateX(Math.PI / 2), 0x22201e, T(0, HY + 0.05, 0, 0, 0, 0, 1, 1, 1.1));
  } else if (id === 'viking') {
    SH.add(top(0.123, 0.5), 0x9a9a9a, T(0, HY + 0.012, -0.002, 0, 0, 0, 1, 1.06, 1.06));
    SH.add(new THREE.TorusGeometry(0.122, 0.012, 8, S(48)).rotateX(Math.PI / 2), 0x5a5a5a, T(0, HY + 0.014, -0.002, 0, 0, 0, 1, 1, 1.06));
    for (const sd of [-1, 1]) B.add(tapered([new THREE.Vector3(sd * 0.1, HY + 0.06, 0), new THREE.Vector3(sd * 0.17, HY + 0.1, 0.01), new THREE.Vector3(sd * 0.205, HY + 0.17, 0.02), new THREE.Vector3(sd * 0.2, HY + 0.24, 0.03)], 0.03, 20, S(16)), 0xe8e2d4);
  } else if (id === 'astro') { // a round space helmet with a big mirrored visor
    PL.add(new THREE.SphereGeometry(0.165, S(48), S(32)), 0xe2e2e0, T(0, HY + 0.005, -0.008));
    L.add(new THREE.SphereGeometry(0.1675, S(48), S(16), Math.PI / 2 - 0.95, 1.9, Math.PI * 0.3, Math.PI * 0.3), 0xffffff, T(0, HY + 0.005, -0.008));
    SH.add(new THREE.TorusGeometry(0.098, 0.026, 12, S(40)).rotateX(Math.PI / 2), 0x8a8a8a, T(0, HY - 0.135, 0));
  } else if (id === 'party') { // a striped party cone at a jaunty angle, with a pom on the tip
    const M = T(0.035, HY + 0.08, -0.01, -0.12, 0, -0.24), at = (g) => g.applyMatrix4(M);
    B.add(at(new THREE.ConeGeometry(0.074, 0.21, S(40)).translate(0, 0.105, 0)), 0xdcdcdc);
    for (const y of [0.045, 0.1, 0.152]) { const r = 0.074 * (1 - y / 0.21) + 0.004; B.add(at(new THREE.TorusGeometry(r, 0.0085, 8, S(32)).rotateX(Math.PI / 2).translate(0, y, 0)), 0x2a2a2a); }
    B.add(at(new THREE.SphereGeometry(0.03, S(20), S(14)).translate(0, 0.215, 0)), 0xf0f0f0);
  } else if (id === 'headphones') { // big studio headphones: a padded band over the top and a cup on each ear
    B.add(new THREE.TorusGeometry(0.128, 0.014, 10, S(48), Math.PI), 0x2a2a2a, T(0, HY + 0.004, -0.006, 0, 0, 0, 1, 1.06, 1));
    for (const sd of [-1, 1]) {
      SH.add(new THREE.CylinderGeometry(0.052, 0.052, 0.042, S(32)).rotateZ(Math.PI / 2), 0x3a3a3a, T(sd * 0.12, HY - 0.008, -0.006));
      PL.add(new THREE.CylinderGeometry(0.04, 0.04, 0.012, S(28)).rotateZ(Math.PI / 2), 0xe2e2e2, T(sd * 0.145, HY - 0.008, -0.006));
    }
  } else if (id === 'tophat') { // a tall dark top hat with a light band, tipped back a touch
    const M = T(0, HY + 0.075, -0.004, -0.1, 0, 0, 1, 1, 1.08);
    const crown = [[0.098, 0], [0.093, 0.06], [0.092, 0.15], [0.097, 0.2], [0.09, 0.21], [0.0, 0.21]].map(([r, y]) => new THREE.Vector2(r, y));
    B.add(new THREE.LatheGeometry(crown, S(48)), 0x2b2b2b, M);
    const brim = [[0.094, 0.004], [0.15, 0.0], [0.166, 0.008], [0.168, 0.018], [0.152, 0.016], [0.094, 0.018]].map(([r, y]) => new THREE.Vector2(r, y));
    B.add(new THREE.LatheGeometry(brim, S(56)), 0x2b2b2b, M);
    B.add(new THREE.TorusGeometry(0.0965, 0.011, 8, S(48)).rotateX(Math.PI / 2).translate(0, 0.032, 0), 0xd4d4d4, M);
  } else if (id === 'halo') { // a bright ring floating over the head
    SH.add(new THREE.TorusGeometry(0.088, 0.015, 12, S(48)).rotateX(Math.PI / 2), 0xf4f4f4, T(0, HY + 0.22, -0.01, 0.2, 0, 0));
  } else if (id === 'crown') {
    const band = [[0.106, 0], [0.12, 0], [0.122, 0.05], [0.106, 0.05], [0.106, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    SH.add(new THREE.LatheGeometry(band, S(48)), 0xc0c0c0, T(0, HY + 0.07, 0, 0, 0, 0, 1, 1, 1.06));
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, x = Math.sin(a) * 0.114, z = Math.cos(a) * 0.114 * 1.06;
      SH.add(new THREE.ConeGeometry(0.02, 0.06, S(12)), 0xc0c0c0, T(x, HY + 0.145, z));
      SH.add(new THREE.SphereGeometry(0.012, 12, 8), 0xe0e0e0, T(x, HY + 0.18, z));
    }
  }
}
function bodywear(id, B, SH, PL, S, prof) {
  const torso = (pts, phi0, phiL, color, sx = 1.012, sz = 0.668, b = B) => b.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), S(10), phi0, phiL), color, T(0, 0, 0, 0, 0, 0, sx, 1, sz));
  const chest = [[0.156, 0.14], [0.163, 0.2], [0.168, 0.28], [0.18, 0.34], [0.194, 0.4], [0.198, 0.43], [0.18, 0.48], [0.14, 0.515]];
  if (id === 'stripes') { // two bold stripes down the front and the back
    for (const c of [0, Math.PI]) for (const o of [-0.25, 0.07]) torso(chest, c + o, 0.18, 0xdedede);
    for (const sd of [-1, 1]) B.add(new THREE.TorusGeometry(0.061, 0.012, 8, S(24)).rotateX(Math.PI / 2), 0xdedede, T(sd * 0.198, 0.37, 0.018, 0, 0, sd * 0.12)); // a band round each upper arm
  } else if (id === 'hoodie') {
    B.add(new THREE.SphereGeometry(0.12, S(32), S(18)), 0x5e5e5e, T(0, 0.585, -0.095, -0.25, 0, 0, 1.2, 0.85, 0.8)); // the hood, down
    B.add(new THREE.TorusGeometry(0.075, 0.024, 10, S(32)).rotateX(Math.PI / 2), 0x5e5e5e, T(0, 0.535, -0.005, 0.25, 0, 0, 1.05, 1, 0.95)); // its rim around the neck
    B.add(new RoundedBoxGeometry(0.2, 0.085, 0.03, 3, 0.012), 0x5a5a5a, T(0, 0.2, 0.112, -0.08)); // front pocket
    for (const sd of [-1, 1]) B.add(capsule(v3(sd * 0.03, 0.52, 0.088), v3(sd * 0.036, 0.42, 0.133), 0.006, 10), 0xdedede); // drawstrings
  } else if (id === 'vest') {
    torso([[0.172, 0.19], [0.183, 0.28], [0.2, 0.36], [0.212, 0.42], [0.2, 0.47], [0.165, 0.505]], 0, Math.PI * 2, 0x34372f, 1.04, 0.7);
    for (const x of [-0.085, 0, 0.085]) B.add(new RoundedBoxGeometry(0.066, 0.075, 0.04, 3, 0.012), 0x2a2c26, T(x, 0.25, 0.128));
  } else if (id === 'tux') {
    torso(chest.slice(3), -0.32, 0.64, 0xeeeeee, 1.014, 0.672); // white shirt front
    for (const sd of [-1, 1]) B.add(new THREE.ConeGeometry(0.024, 0.045, S(14)).rotateZ(sd * Math.PI / 2), 0x151515, T(sd * 0.024, 0.522, 0.09));
    B.add(new THREE.SphereGeometry(0.013, 12, 8), 0x151515, T(0, 0.522, 0.094));
  } else if (id === 'scarf') { // a thick knit scarf around the neck, one end hanging down the front
    B.add(new THREE.TorusGeometry(0.074, 0.03, 12, S(40)).rotateX(Math.PI / 2), 0xd2d2d2, T(0, 0.535, -0.004, 0.22, 0, 0, 1.18, 1, 1.02));
    B.add(new RoundedBoxGeometry(0.066, 0.17, 0.024, 3, 0.011), 0xd2d2d2, T(0.062, 0.445, 0.128, -0.3, 0, 0.1));
    for (const y of [0.395, 0.415]) B.add(new RoundedBoxGeometry(0.068, 0.009, 0.026, 2, 0.004), 0x2a2a2a, T(0.067, y, 0.143, -0.3, 0, 0.1));
  } else if (id === 'sash') { // a champion's sash from one shoulder across to the other hip, with a medal on the front
    B.add(new THREE.TorusGeometry(0.204, 0.025, 10, S(56)).rotateX(Math.PI / 2), 0xdadada, T(0, 0.33, 0, 0, 0, 0.62, 1, 1, 0.7));
    SH.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, S(28)).rotateX(Math.PI / 2), 0xbdbdbd, T(0.0, 0.33, 0.148));
    SH.add(new THREE.TorusGeometry(0.03, 0.006, 8, S(28)), 0x8a8a8a, T(0.0, 0.33, 0.152));
  } else if (id === 'armor') {
    for (const sd of [-1, 1]) SH.add(top(0.098, 0.55), 0xa8a8a8, T(sd * 0.2, 0.455, 0, 0, 0, -sd * 0.35, 1, 0.8, 1));
    SH.add(new RoundedBoxGeometry(0.26, 0.2, 0.05, 4, 0.02), 0xa0a0a0, T(0, 0.36, 0.118));
    SH.add(new THREE.TorusGeometry(0.163, 0.018, 10, S(48)).rotateX(Math.PI / 2), 0x6a6a6a, T(0, 0.12, 0, 0, 0, 0, 1, 1, 0.7));
  }
}

const SKINS = [0xe7b996, 0xc68e6a, 0x8d5a3b, 0xf1c9a8, 0xa86f4c, 0x6b4430];
const WRAPS = [0x1d1f22, 0x2b3440, 0x4a4f55, 0x3d4a33, 0x5a2a2a, 0xd9d9d6, 0x23272d];
const PANTS = [0x1f2226, 0x2a2e34, 0x34383d, 0x26303a, 0x33352f];

export class Avatar {
  constructor(opts, quality = 'high') {
    const { name, team, seed = 1 } = opts, fit = { ...DEFAULT, ...(opts.outfit || {}) };
    this.team = team; this.name = name; this.fit = fit; this.outfitKey = encode(fit) + '/' + (fit.gk || 'std'); this.jetStyle = fit.jet;
    const seg = quality === 'high' ? 1 : quality === 'medium' ? 0.62 : 0.45, S = (n) => Math.max(10, Math.round(n * seg));
    const pick = (arr, k) => arr[(seed * 7 + k * 13) % arr.length];
    const skin = pick(SKINS, 1), wrap = pick(WRAPS, 2), pants = pick(PANTS, 3), maskC = seed % 2 ? 0x1a1c1f : 0xf1f2f4;
    // real jersey colors: a deeper team color with charcoal side panels and pads, not a bright toy color
    const hue = (() => { const h = {}; new THREE.Color(team.color).getHSL(h); return h.h; })();
    const jersey = fit.body === 'hoodie' ? 0x6c6c6c : fit.body === 'tux' ? 0x2c2c2c : 0x8a8a8a, accent = 0x2a2a2a, pad = 0x161616; // shades only: the whole body is drawn in the team's hue
    this.group = new THREE.Group();
    // ----- upper body, in two poses: holding the marker, and hands up (out) -----
    const upper = (handsUp) => {
      const B = new Builder(seg, hue), SH = new Builder(seg, hue), L = new Builder(seg), PL = new Builder(seg, hue);
      B.add(new THREE.SphereGeometry(1, S(36), S(18)), pants, T(0, 0.0, 0, 0, 0, 0, 0.165, 0.13, 0.118));
      B.add(new THREE.TorusGeometry(0.162, 0.024, 12, S(48)).rotateX(Math.PI / 2), pad, T(0, 0.07, 0, 0, 0, 0, 1, 1, 0.72));
      const prof = [[0.0, 0.03], [0.15, 0.05], [0.163, 0.12], [0.16, 0.2], [0.172, 0.3], [0.19, 0.38], [0.198, 0.43], [0.18, 0.48], [0.13, 0.52], [0.06, 0.545], [0.0, 0.552]].map(([r, y]) => new THREE.Vector2(r, y));
      B.add(new THREE.LatheGeometry(prof, S(48)), jersey, T(0, 0, 0, 0, 0, 0, 1, 1, 0.66));
      const band = [[0.1735, 0.31], [0.1915, 0.38], [0.1995, 0.43], [0.192, 0.455]].map(([r, y]) => new THREE.Vector2(r, y));
      B.add(new THREE.LatheGeometry(band, S(48)), accent, T(0, 0, 0, 0, 0, 0, 1.01, 1, 0.668));
      // harness pack on the hips, and the jetpack on the back: a padded back plate, two glossy tanks and their nozzles
      B.add(new THREE.CapsuleGeometry(0.05, 0.12, 6, S(20)).rotateZ(Math.PI / 2), pad, T(0, 0.1, -0.105, 0, 0, 0, 1, 1, 0.7));
      B.add(new RoundedBoxGeometry(0.24, 0.34, 0.06, 4, 0.025), pad, T(0, 0.33, -0.145));
      for (const sd of [-1, 1]) {
        SH.add(new THREE.CapsuleGeometry(0.056, 0.24, 8, S(28)), 0x9a9a9a, T(sd * 0.07, 0.34, -0.19));
        SH.add(new THREE.TorusGeometry(0.057, 0.008, 8, S(28)).rotateX(Math.PI / 2), 0x202020, T(sd * 0.07, 0.42, -0.19)); // a band around each tank
        SH.add(new THREE.CylinderGeometry(0.03, 0.042, 0.07, S(24), 1, true), 0x1a1c1f, T(sd * 0.07, 0.13, -0.19));
        PL.add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, S(20)), 0x0c0d0f, T(sd * 0.07, 0.098, -0.19)); // inside of the nozzle
      }
      PL.add(new THREE.CapsuleGeometry(0.012, 0.05, 4, 10).rotateZ(Math.PI / 2), 0xd9dde2, T(0, 0.48, -0.17)); // valve between the tanks
      // neck, head, head wrap
      B.add(new THREE.CylinderGeometry(0.048, 0.056, 0.09, S(24)), skin, T(0, 0.585, 0));
      B.add(new THREE.SphereGeometry(0.105, S(40), S(28)), skin, T(0, 0.69, 0, 0, 0, 0, 1, 1.08, 1.05));
      if (['wrap', 'crown', 'party', 'headphones', 'tophat', 'halo'].includes(fit.head)) {
        B.add(new THREE.SphereGeometry(0.1115, S(40), S(16), 0, Math.PI * 2, 0, Math.PI * 0.42), wrap, T(0, 0.697, -0.003, 0, 0, 0, 1, 1.08, 1.05));
        B.add(new THREE.CapsuleGeometry(0.014, 0.06, 4, 12), wrap, T(0.02, 0.69, -0.115, 0.5, 0, 0.3));
      }
      headwear(fit.head, B, SH, PL, L, S);
      bodywear(fit.body, B, SH, PL, S, prof);
      // mask: lower shell, goggle frame, visor and strap; the lens is its own glossy mesh
      const front = (r, t0, t1, half) => new THREE.SphereGeometry(r, S(48), S(14), Math.PI / 2 - half, half * 2, Math.PI * t0, Math.PI * (t1 - t0));
      PL.add(front(0.12, 0.45, 0.8, 1.3), maskC, T(0, 0.69, 0.012, 0, 0, 0, 1, 1.08, 1.08));
      PL.add(front(0.1215, 0.325, 0.46, 1.25), maskC, T(0, 0.69, 0.012, 0, 0, 0, 1, 1.08, 1.08));
      L.add(front(0.1238, 0.355, 0.435, 1.05), 0xffffff, T(0, 0.69, 0.012, 0, 0, 0, 1, 1.08, 1.08));
      PL.add(front(0.132, 0.29, 0.33, 1.15), maskC, T(0, 0.69, 0.012, 0, 0, 0, 1, 1.08, 1.08));
      B.add(new THREE.TorusGeometry(0.113, 0.011, 8, S(48)).rotateX(Math.PI / 2), pad, T(0, 0.705, -0.004, 0, 0, 0, 1, 1.05, 1.03));
      for (let i = -2; i <= 2; i++) PL.add(new THREE.CapsuleGeometry(0.004, 0.022, 3, 8), 0x0c0d0f, T(i * 0.016, 0.618, 0.126, 0.15));
      // arms
      const arm = (sh, el, ha, r1 = 0.058, r2 = 0.05) => {
        B.add(new THREE.SphereGeometry(0.06, S(28), S(18)), jersey, T(sh.x, sh.y, sh.z));
        B.add(capsule(sh, el, r1, S(24)), jersey); B.add(capsule(el, ha, r2, S(24)), 0x25282d);
        B.add(new THREE.SphereGeometry(0.06, S(24), S(16)), pad, T(el.x, el.y, el.z, 0, 0, 0, 1, 1, 1)); // elbow pad
        B.add(new THREE.SphereGeometry(0.046, S(24), S(16)), 0x2a2c30, T(ha.x, ha.y, ha.z, 0, 0, 0, 1, 0.9, 1.2)); // glove
      };
      if (!handsUp) {
        arm(v3(0.19, 0.45, 0), v3(0.21, 0.27, 0.05), v3(0.06, 0.29, 0.25));
        arm(v3(-0.19, 0.45, 0), v3(-0.17, 0.29, 0.19), v3(-0.0, 0.34, 0.42));
        markerParts(SH, T(0.045, 0.31, 0.27), team, seg, fit.gun, fit.gk);
      } else {
        arm(v3(0.19, 0.45, 0), v3(0.25, 0.72, 0.03), v3(0.23, 0.98, 0.05));
        arm(v3(-0.19, 0.45, 0), v3(-0.23, 0.21, 0.03), v3(-0.21, -0.01, 0.06));
        markerParts(SH, T(0.23, 1.02, 0.05, -Math.PI / 2), team, seg, fit.gun, fit.gk);
      }
      return { main: B.build(), shiny: SH.build(), lens: L.build(), plastic: PL.build() };
    };
    this.poseHold = upper(false); this.poseUp = upper(true);
    this.upper = new THREE.Group(); this.upper.position.y = HIP; this.group.add(this.upper);
    this.mMain = new THREE.Mesh(this.poseHold.main, mainMat); this.mShiny = new THREE.Mesh(this.poseHold.shiny, shinyMat); this.mLens = new THREE.Mesh(this.poseHold.lens, lensFor(team)); this.mPlastic = new THREE.Mesh(this.poseHold.plastic, plasticMat);
    for (const m of [this.mMain, this.mShiny, this.mLens, this.mPlastic]) { m.castShadow = true; m.receiveShadow = true; this.upper.add(m); }
    this.mLens.castShadow = false;
    this.flame = new THREE.Mesh(flameGeo, flameFor(fit.jet)); this.flame.visible = false; this.flame.renderOrder = 4; this.upper.add(this.flame);
    this.jetK = 0; this.airK = 0; this.flick = Math.random() * 10;
    // ----- legs: thigh under the hip, shin with knee pad and cleat under the knee -----
    this.legs = [];
    for (const sd of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(sd * 0.09, HIP, 0); this.group.add(hip);
      const thighB = new Builder(seg, hue); thighB.add(capsule(v3(0, 0, 0), v3(0, -0.42, 0), 0.082, S(24)), pants);
      const thigh = new THREE.Mesh(thighB.build(), mainMat); thigh.castShadow = true; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
      const shinB = new Builder(seg, hue);
      shinB.add(new THREE.SphereGeometry(0.072, S(28), S(18)), pad, T(0, 0, 0.035, 0, 0, 0, 1, 1.15, 0.8));
      shinB.add(capsule(v3(0, 0, 0), v3(0, -0.4, 0), 0.066, S(24)), pants);
      shinB.add(new THREE.CapsuleGeometry(0.05, 0.14, 6, S(20)).rotateX(Math.PI / 2), 0x1c1d20, T(0, -0.452, 0.045, 0, 0, 0, 1.05, 0.85, 1));
      shinB.add(new THREE.CapsuleGeometry(0.052, 0.13, 6, S(20)).rotateX(Math.PI / 2), 0xf0f0f0, T(0, -0.475, 0.045, 0, 0, 0, 1.08, 0.3, 1.02)); // sole
      const shin = new THREE.Mesh(shinB.build(), mainMat); shin.castShadow = true; knee.add(shin);
      this.legs.push({ hip, knee, side: sd });
    }
    this.label = makeLabel(name, team.css); // added to the name tag scene by the game, drawn after the comic pass
    this.phase = Math.random() * 6; this.c = 0; this.splats = []; this.outT = -1; this.lastX = null;
    this.muzzleLocal = new THREE.Vector3(0.045, 0.335, 0.6).add(new THREE.Vector3(0, HIP, 0));
  }
  setOut(out) {
    const pose = out ? this.poseUp : this.poseHold;
    this.mMain.geometry = pose.main; this.mShiny.geometry = pose.shiny; this.mLens.geometry = pose.lens; this.mPlastic.geometry = pose.plastic;
    this.outT = out ? 0 : -1; this.group.visible = true;
  }
  // s: { x, y, z, yaw, pitch, crouch, speed, air, jet }
  update(dt, s) {
    this.group.position.set(s.x, s.y || 0, s.z); this.group.rotation.y = s.yaw + Math.PI;
    this.c += ((s.crouch ? 1 : 0) - this.c) * Math.min(1, dt * 10);
    this.airK += ((s.air ? 1 : 0) - this.airK) * Math.min(1, dt * 8);
    const ak = this.airK, sp = Math.min(1, (s.speed || 0) / 4.5) * (1 - ak); this.phase += dt * (2.5 + 6 * sp) * (sp > 0.05 ? 1 : 0);
    const a = 0.95 * this.c, amp = 0.55 * sp * (1 - this.c * 0.5);
    for (const L of this.legs) {
      const w = Math.sin(this.phase + (L.side > 0 ? 0 : Math.PI));
      // in the air the legs hang a little back with soft knees, one slightly ahead of the other
      const hx = -a + w * amp, kx = 2 * a + Math.max(0, w) * amp * 1.3 + 0.05;
      L.hip.rotation.x = hx + (0.12 + 0.1 * L.side - hx) * ak * (1 - this.c); L.knee.rotation.x = kx + (0.5 - 0.12 * L.side - kx) * ak * (1 - this.c);
    }
    // the jetpack flame: grows in fast, shrinks away fast, and flickers gently while it burns
    this.jetK += ((s.jet ? 1 : 0) - this.jetK) * Math.min(1, dt * 16); this.flick += dt;
    this.flame.visible = this.jetK > 0.03;
    if (this.flame.visible) { const f = 1 + 0.1 * Math.sin(this.flick * 37) * Math.sin(this.flick * 23 + 1); this.flame.scale.set(0.6 + 0.4 * this.jetK, (0.3 + 0.7 * this.jetK) * f, 0.6 + 0.4 * this.jetK); }
    const drop = 0.86 * (1 - Math.cos(a)), bob = Math.abs(Math.cos(this.phase)) * 0.025 * sp;
    for (const L of this.legs) L.hip.position.y = HIP - drop + bob;
    this.upper.position.y = HIP - drop + bob;
    this.upper.rotation.x = (this.outT >= 0 ? 0 : -(s.pitch || 0) * 0.6) + 0.22 * this.c;
    if (this.outT >= 0) { this.outT += dt; if (this.outT > 3) this.group.visible = false; }
  }
  // where the two nozzles are in the world (for exhaust puffs)
  nozzles(out) { this.upper.updateWorldMatrix(true, false); out[0].set(-0.07, 0.05, -0.19); out[1].set(0.07, 0.05, -0.19); this.upper.localToWorld(out[0]); this.upper.localToWorld(out[1]); return out; }
  // paint left on this player where the ball broke
  addSplat(worldPoint, color, splatMat) {
    const local = this.upper.worldToLocal(worldPoint.clone());
    const n = new THREE.Vector3(local.x, 0, local.z); if (n.lengthSq() < 1e-6) n.set(0, 0, 1); n.normalize();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), splatMat.clone()); m.material.color = new THREE.Color(color);
    m.position.copy(local).addScaledVector(n, 0.05); m.lookAt(m.position.clone().add(n)); m.rotateZ(Math.random() * 6.28);
    this.upper.add(m); this.splats.push(m);
  }
  clearSplats() { for (const m of this.splats) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); } this.splats.length = 0; }
  dispose() {
    this.clearSplats(); this.flame.parent?.remove(this.flame); // the flame's shape is shared by everyone: keep it
    for (const p of [this.poseHold, this.poseUp]) for (const k in p) p[k].dispose();
    this.group.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    this.label.parent?.remove(this.label); this.label.material.map.dispose(); this.label.material.dispose();
    this.group.parent?.remove(this.group);
  }
}
