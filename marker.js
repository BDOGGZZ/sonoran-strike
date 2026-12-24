// The paintball marker you hold, the paintballs in flight, paint splats and the little bursts when a ball breaks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { FIELD } from './park.js';
import { MARKER_LOOKS } from './outfits.js';

export const BALL = { speed: 70, gravity: 5.5, drag: 0.12, radius: 0.022 };
// the three marker types (a free pick, not bought): how fast it fires (seconds between balls), how wide the
// balls spray (times the standard spread), how fast they leave the barrel, and how far the view zooms in
export const GUNS = {
  std: { name: 'Standard', rate: 0.12, spread: 1, speed: 70, zoom: 0.45, barrel: 0.25, hopper: 1, text: 'All round: steady fire and good aim at any range.' },
  rapid: { name: 'Rapid', rate: 0.075, spread: 1.9, speed: 62, zoom: 0.35, barrel: 0.15, hopper: 1.14, text: 'Sprays paint fast up close, with a wider spread.' },
  long: { name: 'Long barrel', rate: 0.34, spread: 0.28, speed: 88, zoom: 0.95, barrel: 0.42, hopper: 0.88, text: 'Slow, precise long range shots and a deeper zoom.' },
};
export const gunKind = (k) => (GUNS[k] ? k : 'std');

// ---------- helpers ----------
function roundedPoly(pts, r) { // closed outline with every corner rounded
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const da = new THREE.Vector2(a[0] - p[0], a[1] - p[1]).normalize(), db = new THREE.Vector2(b[0] - p[0], b[1] - p[1]).normalize();
    const ang = Math.acos(Math.max(-1, Math.min(1, da.dot(db)))), d = Math.min(r / Math.tan(ang / 2), 0.45 * Math.hypot(a[0] - p[0], a[1] - p[1]), 0.45 * Math.hypot(b[0] - p[0], b[1] - p[1]));
    const p1 = [p[0] + da.x * d, p[1] + da.y * d], p2 = [p[0] + db.x * d, p[1] + db.y * d];
    if (i === 0) s.moveTo(p1[0], p1[1]); else s.lineTo(p1[0], p1[1]);
    s.quadraticCurveTo(p[0], p[1], p2[0], p2[1]);
  }
  s.closePath(); return s;
}
// a side profile (forward, up) pushed sideways with soft bevels; forward ends up pointing down -z
function sideProfile(pts, width, r, bevel) {
  const g = new THREE.ExtrudeGeometry(roundedPoly(pts, r), { depth: Math.max(0.001, width - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 5, curveSegments: 10 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
}
const alongZ = (g) => g.rotateX(-Math.PI / 2); // turn a y-axis part so its +y end points forward (-z)
function capsuleBetween(a, b, r, seg = 20) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.0001, len), 6, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
const V = (x, y, f) => new THREE.Vector3(x, y, -f); // marker space: x right, y up, f forward
const clean = (g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };
const merge = (list) => mergeGeometries(list.map(clean));

// ---------- the marker in your hands ----------
export class Viewmodel {
  constructor(team) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5c7a3a, 1.0); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.4); this.scene.add(this.sun, this.sun.target);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.gun = new THREE.Group(); this.root.add(this.gun);
    this.kickZ = 0; this.kickR = 0; this.bobT = 0; this.swayX = 0; this.swayY = 0;
    this.setTeam(team);
  }
  setKind(kind) { this.setTeam(this.team, this.skin, gunKind(kind)); }
  setTeam(team, gun = 'team', kind = this.kind || 'std') {
    if (this.team === team && this.skin === gun && this.kind === kind) return;
    this.team = team; this.skin = gun; this.kind = kind; const K = GUNS[kind];
    while (this.gun.children.length) { const c = this.gun.children.pop(); c.geometry?.dispose(); c.material?.dispose(); }
    // monochrome: everything you hold is a shade of your team's color (paint stays paint colored);
    // the marker's own parts follow its skin (stealth, pearl, chrome, gold)
    const hue = (() => { const h = {}; new THREE.Color(team.color).getHSL(h); return h.h; })();
    const tone = (l, sat = 0.55) => new THREE.Color().setHSL(hue, sat, l, THREE.SRGBColorSpace);
    const look = MARKER_LOOKS[gun] || MARKER_LOOKS.team;
    const finish = (p, env = 1.2) => {
      const o = { color: new THREE.Color().setHSL(p[4] ?? hue, p[1], p[0], THREE.SRGBColorSpace), metalness: p[2], roughness: p[3], envMapIntensity: env };
      return p[5] ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial(o);
    };
    const body = finish(look.body), accent = finish(look.accent);
    const black = finish(look.barrel, 1);
    const rubber = new THREE.MeshStandardMaterial({ color: tone(0.13, 0.3), metalness: 0, roughness: 0.85 });
    const silver = new THREE.MeshStandardMaterial({ color: tone(0.78, 0.35), metalness: 0.85, roughness: 0.22 });
    const tankM = finish(look.tank, 1);
    const smoke = new THREE.MeshPhysicalMaterial({ color: tone(0.62, 0.3), metalness: 0, roughness: 0.06, transparent: true, opacity: 0.3, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
    const lid = new THREE.MeshStandardMaterial({ color: tone(0.14, 0.35), metalness: 0.2, roughness: 0.4 });
    const paint = new THREE.MeshStandardMaterial({ color: team.paint, roughness: 0.18, emissive: team.paint, emissiveIntensity: 0.12 });
    const glove = new THREE.MeshStandardMaterial({ color: tone(0.16, 0.4), roughness: 0.9 });
    const sleeve = new THREE.MeshStandardMaterial({ color: tone(0.36, 0.55), roughness: 0.9 });
    const cuff = new THREE.MeshStandardMaterial({ color: tone(0.09, 0.35), roughness: 0.8 });
    const add = (g, m) => { const mesh = new THREE.Mesh(g, m); this.gun.add(mesh); return mesh; };

    // body and frame
    add(sideProfile([[-0.06, 0], [0.165, 0], [0.165, 0.04], [0.125, 0.05], [-0.04, 0.05], [-0.06, 0.034]], 0.032, 0.012, 0.004), body);
    add(sideProfile([[0.03, 0.002], [-0.035, 0.002], [-0.072, -0.112], [-0.03, -0.118], [-0.008, -0.05], [0.025, -0.012]], 0.027, 0.01, 0.004), rubber);
    { const tg = new THREE.TorusGeometry(0.024, 0.0035, 12, 40, Math.PI * 1.05); tg.rotateZ(Math.PI * 0.98); tg.rotateY(Math.PI / 2); tg.translate(0, -0.016, -0.05); add(tg, black); }
    add(sideProfile([[0.047, -0.003], [0.039, -0.003], [0.031, -0.03], [0.037, -0.033]], 0.006, 0.002, 0.0015), silver);
    for (const f of [0.0, 0.1]) { const sc = alongZ(new THREE.CylinderGeometry(0.004, 0.004, 0.034, 16)).rotateY(Math.PI / 2).translate(0, 0.026, -f); add(sc, silver); } // pins
    // feed neck and hopper with paint inside
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.04, 48).translate(0, 0.07, -0.02), black);
    const hs = K.hopper; // a bigger hopper on the rapid one, a smaller one on the long barrel
    const hop = new THREE.SphereGeometry(1, 64, 40); hop.scale(0.058 * hs, 0.062 * hs, 0.105 * hs); hop.translate(0, 0.148, -0.005);
    const shell = add(hop, smoke); shell.renderOrder = 3;
    const lidG = new THREE.SphereGeometry(1, 64, 20, 0, Math.PI * 2, 0, Math.PI * 0.36); lidG.scale(0.0595 * hs, 0.0635 * hs, 0.1065 * hs); lidG.translate(0, 0.148, -0.005); add(lidG, lid);
    const balls = []; let seed = 3; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * 0.035, y = 0.105 + (i % 4) * 0.012; balls.push(new THREE.SphereGeometry(0.0115, 16, 10).translate(Math.cos(a) * d * 0.9, y, -0.005 + Math.sin(a) * d * 1.6)); }
    add(merge(balls), paint);
    // barrel: wider back, then a front (short and stout, standard, or long and slim) with porting and a crowned tip
    const L = K.barrel, tip = 0.245 + L, rf = kind === 'rapid' ? 1.12 : kind === 'long' ? 0.92 : 1;
    add(alongZ(new THREE.CylinderGeometry(0.0148, 0.0148, 0.085, 48)).translate(0, 0.024, -0.205), black);
    add(alongZ(new THREE.CylinderGeometry(0.0118 * rf, 0.0124 * rf, L, 48)).translate(0, 0.024, -(0.245 + L / 2)), black);
    const [rings, from, span] = kind === 'long' ? [10, 0.16, 0.12] : kind === 'rapid' ? [4, 0.07, 0.04] : [6, 0.085, 0.055]; // porting rings near the tip
    for (let i = 0; i < rings; i++) add(new THREE.TorusGeometry(0.0121 * rf, 0.0012, 8, 40).translate(0, 0.024, -(tip - from + i * span / (rings - 1))), accent);
    add(new THREE.TorusGeometry(0.0108 * rf, 0.0022, 10, 40).translate(0, 0.024, -tip), black);
    if (kind === 'rapid') { // a chunky vented shroud in the body's color over the short barrel
      add(alongZ(new THREE.CylinderGeometry(0.0195, 0.0195, L * 0.72, 48)).translate(0, 0.024, -(0.245 + L * 0.36)), body);
      for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.0197, 0.0018, 10, 48).translate(0, 0.024, -(0.27 + i * L * 0.2)), black);
    }
    if (kind === 'long') { // a slim sight rail and a post on top of the long barrel
      add(alongZ(new THREE.CapsuleGeometry(0.0035, 0.2, 4, 16)).translate(0, 0.0395, -(tip - 0.14)), black);
      add(new THREE.CapsuleGeometry(0.0028, 0.012, 4, 12).translate(0, 0.047, -(tip - 0.025)), accent);
    }
    add(new THREE.TorusGeometry(0.0152, 0.0016, 8, 40).translate(0, 0.024, -0.163), silver);
    // air: regulator and a carbon tank running back under your arm
    add(alongZ(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 40)).translate(0, -0.1, 0.06), silver);
    add(alongZ(new THREE.CapsuleGeometry(0.034, 0.17, 10, 48)).translate(0, -0.1, 0.2), tankM);
    add(alongZ(new THREE.CylinderGeometry(0.0345, 0.0345, 0.03, 48)).translate(0, -0.1, 0.14), accent);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 24).translate(0, -0.086, 0.035), silver);

    // right hand around the grip, index finger on the trigger
    const gl = [], sl = [], cf = [];
    { const palm = new THREE.SphereGeometry(1, 32, 20); palm.scale(0.02, 0.046, 0.04); palm.translate(0.024, -0.055, 0.05); gl.push(palm); }
    for (let i = 0; i < 3; i++) { const y = -0.04 - i * 0.022; gl.push(capsuleBetween(V(0.024, y, -0.03), V(0.006, y - 0.004, -0.012), 0.0088), capsuleBetween(V(0.006, y - 0.004, -0.012), V(-0.018, y - 0.008, -0.022), 0.0084)); }
    gl.push(capsuleBetween(V(0.024, -0.012, -0.02), V(0.014, -0.012, 0.018), 0.0085), capsuleBetween(V(0.014, -0.012, 0.018), V(0.004, -0.022, 0.034), 0.008));
    gl.push(capsuleBetween(V(0.006, -0.02, -0.07), V(-0.019, -0.012, -0.04), 0.0095), capsuleBetween(V(-0.019, -0.012, -0.04), V(-0.02, -0.008, -0.012), 0.0088));
    sl.push(capsuleBetween(V(0.034, -0.085, -0.085), V(0.17, -0.28, -0.47), 0.042, 32));
    cf.push(capsuleBetween(V(0.032, -0.082, -0.082), V(0.05, -0.108, -0.13), 0.037, 32));
    // left hand under the front of the body, fingers up the right side, thumb up the left
    { const palm = new THREE.SphereGeometry(1, 32, 20); palm.scale(0.036, 0.017, 0.046); palm.translate(0, -0.016, -0.1); gl.push(palm); }
    for (let i = 0; i < 4; i++) { const f = 0.075 + i * 0.019; gl.push(capsuleBetween(V(0.02, -0.018, f), V(0.024, 0.012, f + 0.004), 0.0085), capsuleBetween(V(0.024, 0.012, f + 0.004), V(0.013, 0.036, f + 0.006), 0.008)); }
    gl.push(capsuleBetween(V(-0.024, -0.016, 0.085), V(-0.026, 0.018, 0.11), 0.0095), capsuleBetween(V(-0.026, 0.018, 0.11), V(-0.018, 0.04, 0.125), 0.009));
    sl.push(capsuleBetween(V(-0.012, -0.03, 0.058), V(-0.26, -0.28, -0.41), 0.042, 32));
    cf.push(capsuleBetween(V(-0.01, -0.028, 0.06), V(-0.04, -0.06, 0.0), 0.037, 32));
    add(merge(gl), glove); add(merge(sl), sleeve); add(merge(cf), cuff);
    // the parts never move against each other, so every part of one material becomes one mesh: far fewer draw calls
    { const groups = new Map();
      for (const m of [...this.gun.children]) { const k = m.material.uuid + '|' + m.renderOrder; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
      for (const list of groups.values()) {
        if (list.length < 2) continue;
        const g = merge(list.map(m => m.geometry)); if (!g) continue;
        for (const m of list) this.gun.remove(m);
        const mesh = add(g, list[0].material); mesh.renderOrder = list[0].renderOrder;
      } }
    // comic ink outline: a slightly larger black copy of each part, drawn from the inside
    const ink = new THREE.MeshBasicMaterial({ color: 0x020305, side: THREE.BackSide });
    ink.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.0014;'); };
    for (const m of [...this.gun.children]) { if (m.material === smoke || m.material === paint) continue; const o = new THREE.Mesh(m.geometry, ink); o.renderOrder = m.renderOrder - 1; this.gun.add(o); }
    // the hands and sleeves (and their outlines), hidden when the marker is shown on its own in the shop
    this.hands = this.gun.children.filter(m => m.material === glove || m.material === sleeve || m.material === cuff || (m.material === ink && [glove, sleeve, cuff].some(h => this.gun.children.some(o => o.material === h && o.geometry === m.geometry))));
    this.gun.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    this.muzzleLocal = new THREE.Vector3(0, 0.024, -(tip + 0.005));
  }
  setAspect(a, fov) { this.camera.aspect = a; this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  kick() { this.kickZ = Math.min(0.03, this.kickZ + 0.012); this.kickR = Math.min(0.06, this.kickR + 0.025); }
  update(dt, mainCam, env, sunDir, moving, crouch, lookDX, lookDY, zoom = 0) {
    this.kickZ *= Math.exp(-dt * 18); this.kickR *= Math.exp(-dt * 14);
    if (moving > 0.1) this.bobT += dt * (crouch ? 6 : 9) * moving; else this.bobT += dt * 1.2;
    const amp = moving > 0.1 ? 0.006 * moving : 0.0012;
    this.swayX += (Math.max(-0.02, Math.min(0.02, -lookDX * 0.0006)) - this.swayX) * Math.min(1, dt * 8);
    this.swayY += (Math.max(-0.02, Math.min(0.02, lookDY * 0.0006)) - this.swayY) * Math.min(1, dt * 8);
    this.gun.position.set(0.19 - 0.1 * zoom + (Math.sin(this.bobT) * amp + this.swayX) * (1 - 0.6 * zoom), -0.235 + 0.03 * zoom - Math.abs(Math.cos(this.bobT)) * amp * 0.8 + this.swayY - crouch * 0.008, -0.5 + this.kickZ);
    this.gun.rotation.set(0.04 + this.kickR, -0.05 + this.swayX * 0.6, Math.sin(this.bobT) * amp * 1.5);
    for (const h of this.hands) h.visible = true;
    this.light(mainCam, env, sunDir);
  }
  // the shop: the marker on its own, turning on a stand; sx is where on screen (-1 left edge, 1 right edge)
  showcase(mainCam, env, sunDir, sx, spin) {
    for (const h of this.hands) h.visible = false;
    this.gun.rotation.set(0.2, spin, 0);
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2), d = 0.64 / t; // the same size on any screen shape
    const c = new THREE.Vector3(0, 0.02, -0.13).applyEuler(this.gun.rotation); // the middle of the marker stays on the axis
    this.gun.position.set(sx * d * t * this.camera.aspect - c.x, -0.05 * d - c.y, -d - c.z);
    this.light(mainCam, env, sunDir);
  }
  light(mainCam, env, sunDir) {
    // light and reflections follow the world as you turn
    const inv = mainCam.quaternion.clone().invert();
    this.sun.position.copy(sunDir).applyQuaternion(inv).multiplyScalar(5); this.sun.target.position.set(0, 0, 0);
    this.hemi.position.set(0, 1, 0).applyQuaternion(inv);
    this.scene.environment = env; this.scene.environmentIntensity = 0.85;
    this.scene.environmentRotation.setFromQuaternion(inv);
  }
  muzzleWorld(mainCam, out) { // where paint leaves the barrel, in the world
    out.copy(this.muzzleLocal).applyEuler(this.gun.rotation).add(this.gun.position);
    // the viewmodel camera matches the main camera's view, so map from view space to world
    return out.applyMatrix4(mainCam.matrixWorld);
  }
}

// ---------- paint: balls, splats, bursts ----------
function splatTexture() {
  // a smooth comic splat: a round body with rounded drips and loose drops, ringed with dark ink so it shows on any color
  const S = 256, mask = document.createElement('canvas'); mask.width = mask.height = S; const m = mask.getContext('2d');
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  m.fillStyle = '#fff'; m.strokeStyle = '#fff'; m.lineCap = 'round'; m.translate(S / 2, S / 2);
  m.beginPath(); m.arc(0, 0, 48, 0, Math.PI * 2); m.fill();
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + (r() - 0.5) * 0.6, L = 62 + r() * 34, e = 8 + r() * 6;
    m.lineWidth = 26; m.beginPath(); m.moveTo(0, 0); m.lineTo(Math.cos(a) * L * 0.6, Math.sin(a) * L * 0.6); m.stroke();
    m.lineWidth = e * 1.4; m.beginPath(); m.moveTo(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.5); m.lineTo(Math.cos(a) * L, Math.sin(a) * L); m.stroke();
    m.beginPath(); m.arc(Math.cos(a) * L, Math.sin(a) * L, e, 0, Math.PI * 2); m.fill();
  }
  for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = 98 + r() * 18; m.beginPath(); m.arc(Math.cos(a) * d, Math.sin(a) * d, 3 + r() * 5, 0, Math.PI * 2); m.fill(); }
  // ink: the same shape grown a few pixels in every direction, in near black
  const ink = document.createElement('canvas'); ink.width = ink.height = S; const k = ink.getContext('2d');
  k.drawImage(mask, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#0b0d14'; k.fillRect(0, 0, S, S);
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; c.drawImage(ink, Math.cos(a) * 4.5, Math.sin(a) * 4.5); }
  c.drawImage(mask, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Paint {
  constructor(scene, park) {
    this.scene = scene; this.park = park;
    this.balls = [];
    const MAXB = 400;
    this.ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL.radius, 20, 14), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0, emissive: 0x222222, transparent: true, depthWrite: false }), MAXB); // no depth: the ink pass would turn a far ball into a black speck
    this.ballMesh.count = 0; this.ballMesh.frustumCulled = false; this.ballMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ballMesh.setColorAt(0, new THREE.Color()); scene.add(this.ballMesh);
    const tex = splatTexture();
    this.splatMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.22, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.MAXS = 700; this.splatMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.splatMat, this.MAXS);
    this.splatMesh.count = 0; this.splatMesh.frustumCulled = false; this.splatMesh.setColorAt(0, new THREE.Color()); this.splatMesh.renderOrder = 1; this.splatMesh.receiveShadow = true;
    scene.add(this.splatMesh); this.splatN = 0;
    this.drops = []; this.MAXD = 360;
    this.dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshStandardMaterial({ roughness: 0.25, transparent: true, depthWrite: false }), this.MAXD); // likewise for the droplets
    this.dropMesh.count = 0; this.dropMesh.frustumCulled = false; this.dropMesh.setColorAt(0, new THREE.Color()); scene.add(this.dropMesh);
    this.ray = new THREE.Raycaster(); this.tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), c: new THREE.Color(), up: new THREE.Vector3(0, 0, 1), d: new THREE.Vector3() };
    this.nextId = 1;
  }
  // a ball leaves a barrel. auth: this copy decides hits (the host's copy)
  fire(origin, dir, team, owner, auth, speed = BALL.speed) {
    const b = { p: origin.clone(), v: dir.clone().normalize().multiplyScalar(speed), color: new THREE.Color(team.paint), team: team.key, owner, auth, life: 0, id: this.nextId++ };
    this.balls.push(b); if (this.balls.length > 380) this.balls.shift(); return b;
  }
  // move every ball; hitPlayer(ball, p0, p1) returns a hit {point, normal, player} or null
  update(dt, hitPlayer, onEvent) {
    const p0 = new THREE.Vector3(), seg = new THREE.Vector3(), F = FIELD;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i]; b.life += dt; p0.copy(b.p);
      b.v.y -= BALL.gravity * dt; b.v.multiplyScalar(Math.exp(-BALL.drag * dt));
      b.p.addScaledVector(b.v, dt);
      seg.subVectors(b.p, p0); const len = seg.length(); let done = false;
      // players first (closest along the path wins)
      let best = null;
      const ph = hitPlayer(b, p0, b.p); if (ph) best = ph;
      // bunkers
      this.ray.set(p0, seg.clone().divideScalar(len || 1)); this.ray.far = len;
      const hits = this.ray.intersectObjects(this.park.hitMeshes, false);
      if (hits.length && (!best || hits[0].distance < best.dist)) {
        const h = hits[0], n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        best = { point: h.point, normal: n, dist: h.distance, bunker: true, obj: h.object };
      }
      if (!best && b.p.y <= 0) { const t = p0.y / (p0.y - b.p.y); best = { point: p0.clone().lerp(b.p, t), normal: new THREE.Vector3(0, 1, 0), dist: len * t, ground: true }; best.point.y = 0; }
      if (best) {
        if (best.player) onEvent && onEvent('hitPlayer', b, best);
        else { if (!(best.obj && best.obj.userData.noSplat)) this.splat(best.point, best.normal, b.color, best.ground ? 0.34 : 0.26); this.burst(best.point, best.normal, b.color); onEvent && onEvent('splat', b, best); } // a moving target paints itself
        done = true;
      }
      if (!done && (Math.abs(b.p.x) > F.hx + 1 || Math.abs(b.p.z) > F.hz + 1 || b.life > 3)) { if (b.life < 3) this.burst(b.p, seg.clone().negate().normalize(), b.color, 4); done = true; }
      if (done) this.balls.splice(i, 1);
    }
    // draw balls
    const T = this.tmp; let n = 0;
    // each ball is stretched a little along its flight, trailing behind it: a comic motion streak that makes shots easy to follow
    const bp = this.bp || (this.bp = new THREE.Vector3());
    for (const b of this.balls) {
      const sp = b.v.length(), st = 1 + Math.min(2.2, sp * 0.032);
      T.d.copy(b.v).divideScalar(sp || 1); T.q.setFromUnitVectors(T.up, T.d); T.s.set(1, 1, st);
      bp.copy(b.p).addScaledVector(T.d, -(st - 1) * BALL.radius);
      T.m.compose(bp, T.q, T.s); this.ballMesh.setMatrixAt(n, T.m); this.ballMesh.setColorAt(n, b.color); n++;
    }
    this.ballMesh.count = n; this.ballMesh.instanceMatrix.needsUpdate = true; if (this.ballMesh.instanceColor) this.ballMesh.instanceColor.needsUpdate = true;
    // droplets
    let k = 0;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.life -= dt; if (d.life <= 0) { this.drops.splice(i, 1); continue; }
      d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0.01) { d.p.y = 0.01; d.v.set(0, 0, 0); }
    }
    for (const d of this.drops) { const s = Math.min(1, d.life / 0.25) * d.s; T.s.set(s, s, s); T.q.identity(); T.m.compose(d.p, T.q, T.s); this.dropMesh.setMatrixAt(k, T.m); this.dropMesh.setColorAt(k, d.c); k++; }
    this.dropMesh.count = k; this.dropMesh.instanceMatrix.needsUpdate = true; if (this.dropMesh.instanceColor) this.dropMesh.instanceColor.needsUpdate = true;
  }
  splat(point, normal, color, size) {
    const T = this.tmp, i = this.splatN % this.MAXS; this.splatN++;
    T.q.setFromUnitVectors(T.up, normal); const spin = new THREE.Quaternion().setFromAxisAngle(T.up, Math.random() * Math.PI * 2); T.q.multiply(spin);
    const s = size * (0.8 + Math.random() * 0.45); T.s.set(s, s, s);
    T.d.copy(point).addScaledVector(normal, 0.006);
    T.m.compose(T.d, T.q, T.s); this.splatMesh.setMatrixAt(i, T.m); this.splatMesh.setColorAt(i, color);
    this.splatMesh.count = Math.min(this.MAXS, this.splatN); this.splatMesh.instanceMatrix.needsUpdate = true; this.splatMesh.instanceColor.needsUpdate = true;
  }
  burst(point, normal, color, n = 9) {
    for (let i = 0; i < n; i++) {
      if (this.drops.length >= this.MAXD) this.drops.shift();
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().addScaledVector(normal, 1.2).normalize().multiplyScalar(1.2 + Math.random() * 2.2);
      this.drops.push({ p: point.clone().addScaledVector(normal, 0.02), v, life: 0.35 + Math.random() * 0.3, s: 0.6 + Math.random() * 0.8, c: color });
    }
  }
  clear() { this.balls.length = 0; this.drops.length = 0; this.splatN = 0; this.splatMesh.count = 0; this.ballMesh.count = 0; this.dropMesh.count = 0; }
}
