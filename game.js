// Sonoran Strike: main game.
import * as THREE from 'three';
import { World, loadMapList, mapPreview } from './world.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Sfx } from './audio.js';
import { Particles, Tracers, makeGlowTexture } from './fx.js';
import { Drone, Soldier, Pickup, Bolt } from './entities.js';
import { WEAPONS, ORDER, Viewmodel, Casings, Decals } from './weapons.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

// ---------------- settings ----------------
const settings = {
  quality: localStorage.getItem('ss_quality') || (isTouch ? 'medium' : 'high'),
  sens: parseFloat(localStorage.getItem('ss_sens') || '1'),
  map: localStorage.getItem('ss_map') || 'sedona',
};
$('quality').value = settings.quality; $('sens').value = settings.sens;
$('quality').onchange = (e) => { settings.quality = e.target.value; localStorage.setItem('ss_quality', settings.quality); };
$('sens').oninput = (e) => { settings.sens = parseFloat(e.target.value); localStorage.setItem('ss_sens', settings.sens); };

// ---------------- renderer ----------------
const canvas = $('game');
let renderer = null;
function makeRenderer() {
  if (renderer) { renderer.dispose(); }
  const q = settings.quality;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance' });
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = q !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}
addEventListener('resize', () => {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
  if (G) { G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix(); }
  checkOrientation();
});

// ---------------- post-processing (color grade, vignette, antialiasing) ----------------
let composer = null;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVignette: { value: 0.3 }, uSat: { value: 1.14 }, uContrast: { value: 1.11 }, uWarm: { value: 0.02 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVignette, uSat, uContrast, uWarm; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      col += vec3(uWarm, uWarm * 0.4, -uWarm);
      vec2 d = vUv - 0.5; col *= 1.0 - uVignette * dot(d, d) * 2.2;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }`,
};
function makeComposer(scene, camera) {
  composer?.dispose?.(); composer = null;
  if (settings.quality === 'low') return;
  const high = settings.quality === 'high', pr = renderer.getPixelRatio();
  // HDR target with a depth texture, so ambient occlusion can reuse the main depth instead of drawing the scene twice
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: high ? 4 : 2, depthTexture: new THREE.DepthTexture() });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  // screen-space ambient occlusion: contact shadows under eaves, in corners and around plants
  const ao = new GTAOPass(scene, camera, innerWidth * pr, innerHeight * pr);
  ao.setGBuffer(rt.depthTexture);
  ao.updateGtaoMaterial({ radius: 1.5, distanceExponent: 1.0, thickness: 1.5, scale: 1.2, samples: high ? 16 : 8, distanceFallOff: 0.5 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 10, rings: 2, samples: 16 });
  ao.blendIntensity = 0.8;
  const aoSize = ao.setSize.bind(ao), div = high ? 1 : 2;
  ao.setSize = (w, h) => aoSize(Math.ceil(w / div), Math.ceil(h / div));
  ao.setSize(innerWidth * pr, innerHeight * pr);
  const aoRender = ao.render.bind(ao);
  ao.render = (r, wb, rb, dt, m) => { const d = rb.depthTexture; if (d) { ao.gtaoMaterial.uniforms.tDepth.value = d; ao.pdMaterial.uniforms.tDepth.value = d; } aoRender(r, wb, rb, dt, m); };
  composer.addPass(ao); window.__ao = ao;
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(GradeShader));
  if (high) composer.addPass(new SMAAPass());
}

// ---------------- menu ----------------
let MAPS = [];
const sfx = new Sfx();
async function initMenu() {
  MAPS = await loadMapList();
  const list = $('map-list'); list.innerHTML = '';
  for (const m of MAPS) {
    const b = document.createElement('button'); b.className = 'map-card' + (m.id === settings.map ? ' sel' : '');
    const cv = document.createElement('canvas'); b.appendChild(cv);
    const lat = ((m.bounds.north + m.bounds.south) / 2).toFixed(3), lon = ((m.bounds.west + m.bounds.east) / 2).toFixed(3);
    b.insertAdjacentHTML('beforeend', `<div class="info"><b>${m.name}</b><small>${lat}N ${Math.abs(lon)}W, ${Math.round(m.minElev * 3.281).toLocaleString()} to ${Math.round(m.maxElev * 3.281).toLocaleString()} ft</small></div>`);
    b.onclick = () => { settings.map = m.id; localStorage.setItem('ss_map', m.id); list.querySelectorAll('.map-card').forEach(c => c.classList.remove('sel')); b.classList.add('sel'); };
    list.appendChild(b); mapPreview(m, cv);
  }
}
initMenu();

$('play').onclick = () => startGame();
$('retry').onclick = () => startGame();
$('resume').onclick = () => resume();
$('quit').onclick = $('quit2').onclick = () => quitToMenu();
$('pause-btn').onclick = () => pause();

function showScreen(id) { ['menu', 'pause', 'gameover', 'loading'].forEach(s => $(s).classList.toggle('hidden', s !== id)); }

// ---------------- game ----------------
let G = null;      // current game state
let running = false, paused = false;
const clock = new THREE.Clock();

async function startGame() {
  sfx.unlock();
  if (isTouch) { try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch (e) { /* not supported */ } }
  showScreen('loading'); $('loading-text').textContent = 'Loading real terrain...';
  await new Promise(r => setTimeout(r, 30));
  if (G) disposeGame();
  makeRenderer();
  const meta = MAPS.find(m => m.id === settings.map) || MAPS[0];
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 50000);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const world = new World(scene, renderer, meta, settings.quality);
  await world.load();
  $('loading-text').textContent = 'Placing supplies...';
  await new Promise(r => setTimeout(r, 10));

  const sp = world.spawnPoint();
  const glow = makeGlowTexture();
  G = {
    scene, camera, world, meta, glow,
    pos: new THREE.Vector3(sp.x, world.heightAt(sp.x, sp.z), sp.z), vel: new THREE.Vector3(),
    yaw: 0, pitch: 0, onGround: true, hp: 100, score: 0, wave: 0, kills: 0,
    wid: 'rifle', lastWid: 'pistol', ammo: Object.fromEntries(ORDER.map(k => [k, { mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve }])),
    reloading: 0, reloadDur: 1, reloadEmpty: false, reloadEvents: [], fireCd: 0, ads: 0, adsE: 0, climb: 0, punch: 0, punchY: 0, bloom: 0,
    sinceShot: 9, shots: 0, pumpT: 1, swapT: 0, triggerHeld: false, bobT: 0, shake: 0, sprintAmt: 0, spots: [],
    drones: [], bolts: [], pickups: [], toSpawn: [], spawnTimer: 0, waveTimer: 2.5, waveActive: false,
    particles: new Particles(scene, glow, settings.quality), tracers: new Tracers(scene),
    time: 0, dead: false,
  };
  // face the nearest landmark at start
  const poi = world.pois[0];
  if (sp.yaw !== undefined) G.yaw = sp.yaw; else if (poi) G.yaw = Math.atan2(-(poi.x - sp.x), -(poi.z - sp.z));
  G.addAmmo = (mult) => { for (const k of ORDER) { const w = WEAPONS[k], a = G.ammo[k]; a.reserve = Math.min(w.reserveMax, a.reserve + Math.max(1, Math.round(w.mag * mult))); } };
  G.vm = new Viewmodel(camera); G.casings = new Casings(scene); G.decals = new Decals(scene);
  placeStaticPickups();
  makeComposer(scene, camera);
  G.flashLight = new THREE.PointLight(0xffb060, 0, 12, 2); scene.add(G.flashLight);
  buildColliderGrid();
  buildCompass();
  $('loc-name').textContent = meta.name;
  showScreen(null); $('hud').classList.remove('hidden'); $('touch').classList.toggle('hidden', !isTouch);
  running = true; paused = false; clock.getDelta();
  if (!isTouch) canvas.requestPointerLock?.();
  checkOrientation();
  banner(meta.name.toUpperCase(), world.nb ? 'Protect the house. Talk to the family for supplies.' : 'Real terrain. Hold the ground.');
  $('talk').classList.add('hidden'); $('dialog').classList.add('hidden'); $('btn-talk').classList.add('hidden');
  sfx.startHum();
  updateHud(true);
}

function disposeGame() {
  running = false;
  G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose(); m.dispose(); }); } });
  G.world.envRT?.dispose();
  G = null;
}
function pause() { if (!running || G.dead) return; paused = true; showScreen('pause'); sfx.setHum(0); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { paused = false; showScreen(null); clock.getDelta(); if (!isTouch) canvas.requestPointerLock?.(); }
function quitToMenu() { if (G) disposeGame(); sfx.setHum(0); $('hud').classList.add('hidden'); showScreen('menu'); if (document.fullscreenElement) document.exitFullscreen?.(); }

function checkOrientation() {
  const portrait = isTouch && innerHeight > innerWidth && running;
  $('rotate').classList.toggle('hidden', !portrait || sessionStorage.getItem('ss_rot') === '1');
}
$('rotate').onclick = () => { sessionStorage.setItem('ss_rot', '1'); checkOrientation(); };

// ---------------- colliders (trees, rocks) ----------------
let colGrid = new Map();
function buildColliderGrid() {
  colGrid = new Map();
  for (const c of G.world.colliders) {
    const k = Math.floor(c.x / 20) + ',' + Math.floor(c.z / 20);
    if (!colGrid.has(k)) colGrid.set(k, []); colGrid.get(k).push(c);
  }
}
function nearColliders(x, z) {
  const out = [], cx = Math.floor(x / 20), cz = Math.floor(z / 20);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = colGrid.get((cx + i) + ',' + (cz + j)); if (a) out.push(...a); }
  return out;
}

// ---------------- input ----------------
const keys = {};
const input = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, ads: false, jump: false, sprint: false };
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!running) return;
  if (e.code === 'KeyR') reload();
  if (e.code === 'Digit1') switchWeapon('rifle'); if (e.code === 'Digit2') switchWeapon('pistol'); if (e.code === 'Digit3') switchWeapon('shotgun');
  if (e.code === 'KeyQ' && G) switchWeapon(G.lastWid);
  if (e.code === 'KeyM') toggleBigMap();
  if (e.code === 'KeyE') talk();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (paused) resume(); else pause(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('click', () => { if (running && !paused && !isTouch && !document.pointerLockElement) canvas.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && running && !paused && !G?.dead && !isTouch) pause(); });
addEventListener('mousemove', (e) => { if (document.pointerLockElement) { input.lookX += e.movementX; input.lookY += e.movementY; } });
addEventListener('mousedown', (e) => { if (!document.pointerLockElement) return; if (e.button === 0) input.fire = true; if (e.button === 2) input.ads = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) input.fire = false; if (e.button === 2) input.ads = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
let wheelT = 0;
addEventListener('wheel', (e) => { if (!running || !G || performance.now() - wheelT < 150) return; wheelT = performance.now(); const i = ORDER.indexOf(G.wid); switchWeapon(ORDER[(i + (e.deltaY > 0 ? 1 : ORDER.length - 1)) % ORDER.length]); }, { passive: true });

// touch
const touch = { stickId: null, sx: 0, sy: 0, lookId: null, lx: 0, ly: 0, fireId: null, fx: 0, fy: 0 };
const stickBase = $('stick-base'), stickKnob = $('stick-knob');
function onTouchStart(e) {
  if (!running || paused) return;
  for (const t of e.changedTouches) {
    const el = t.target;
    if (el.id === 'btn-fire') { touch.fireId = t.identifier; touch.fx = t.clientX; touch.fy = t.clientY; input.fire = true; el.classList.add('active'); e.preventDefault(); continue; }
    if (el.id === 'btn-jump') { input.jump = true; e.preventDefault(); continue; }
    if (el.id === 'btn-reload') { reload(); e.preventDefault(); continue; }
    if (el.id === 'btn-swap') { if (G) switchWeapon(ORDER[(ORDER.indexOf(G.wid) + 1) % ORDER.length]); e.preventDefault(); continue; }
    if (el.id === 'btn-talk') { talk(); e.preventDefault(); continue; }
    if (el.id === 'btn-scope') { input.ads = !input.ads; el.classList.toggle('active', input.ads); e.preventDefault(); continue; }
    if (el.id === 'minimap') { toggleBigMap(); e.preventDefault(); continue; }
    if (el.id === 'pause-btn') continue;
    e.preventDefault();
    if (t.clientX < innerWidth * 0.42 && touch.stickId === null) {
      touch.stickId = t.identifier; touch.sx = t.clientX; touch.sy = t.clientY;
      stickBase.style.left = t.clientX + 'px'; stickBase.style.top = t.clientY + 'px'; stickBase.style.bottom = 'auto'; stickBase.style.opacity = 1;
    } else if (touch.lookId === null) { touch.lookId = t.identifier; touch.lx = t.clientX; touch.ly = t.clientY; }
  }
}
function onTouchMove(e) {
  if (!running) return;
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stickId) {
      let dx = t.clientX - touch.sx, dy = t.clientY - touch.sy; const d = Math.hypot(dx, dy), max = 60;
      if (d > max) { dx *= max / d; dy *= max / d; }
      stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.mx = dx / max; input.my = dy / max; input.sprint = d > max * 1.15;
    } else if (t.identifier === touch.lookId) {
      input.lookX += (t.clientX - touch.lx) * 2.2; input.lookY += (t.clientY - touch.ly) * 2.2; touch.lx = t.clientX; touch.ly = t.clientY;
    } else if (t.identifier === touch.fireId) {
      input.lookX += (t.clientX - touch.fx) * 2.2; input.lookY += (t.clientY - touch.fy) * 2.2; touch.fx = t.clientX; touch.fy = t.clientY;
    }
  }
  e.preventDefault();
}
function onTouchEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stickId) { touch.stickId = null; input.mx = input.my = 0; input.sprint = false; stickKnob.style.transform = ''; stickBase.style.opacity = 0.55; stickBase.style.left = '120px'; stickBase.style.top = 'auto'; stickBase.style.bottom = '60px'; }
    if (t.identifier === touch.lookId) touch.lookId = null;
    if (t.identifier === touch.fireId) { touch.fireId = null; input.fire = false; $('btn-fire').classList.remove('active'); }
  }
}
addEventListener('touchstart', onTouchStart, { passive: false });
addEventListener('touchmove', onTouchMove, { passive: false });
addEventListener('touchend', onTouchEnd); addEventListener('touchcancel', onTouchEnd);
$('minimap').addEventListener('click', () => { if (!isTouch) toggleBigMap(); });
$('bigmap').addEventListener('click', () => toggleBigMap(false));
$('bigmap').addEventListener('touchstart', (e) => { e.stopPropagation(); e.preventDefault(); toggleBigMap(false); }, { passive: false });

// ---------------- player ----------------
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), fwd = new THREE.Vector3();
function updatePlayer(dt) {
  const w = G.world;
  // look
  const sens = 0.0022 * settings.sens * (1 - G.adsE * 0.42);
  const lookDX = input.lookX, lookDY = input.lookY;
  G.yaw -= input.lookX * sens; G.pitch -= input.lookY * sens; input.lookX = input.lookY = 0;
  if (input.lookY > 0 || lookDY > 0) G.climb = Math.max(0, G.climb - lookDY * sens); // pulling down counts against recoil climb
  G.pitch = Math.max(-1.5, Math.min(1.5, G.pitch));
  // move intent
  let mx = input.mx, mz = input.my;
  if (keys.KeyW || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
  const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
  const wpn = WEAPONS[G.wid];
  const sprint = (keys.ShiftLeft || input.sprint) && mz < -0.3 && G.ads < 0.3 && !input.fire;
  const speed = (sprint ? 10.5 : 6.2) * (1 - G.adsE * 0.4) * wpn.moveMult;
  const sy = Math.sin(G.yaw), cy = Math.cos(G.yaw);
  const wx = (mx * cy + mz * sy) * speed, wz = (-mx * sy + mz * cy) * speed;
  const accel = G.onGround ? 12 : 2.5;
  G.vel.x += (wx - G.vel.x) * Math.min(1, accel * dt);
  G.vel.z += (wz - G.vel.z) * Math.min(1, accel * dt);
  if ((keys.Space || input.jump) && G.onGround) { G.vel.y = 7.5; G.onGround = false; sfx.jump(); }
  input.jump = false;
  G.vel.y -= 22 * dt;
  // horizontal move with slope limit
  const gy0 = w.heightAt(G.pos.x, G.pos.z);
  const nx = G.pos.x + G.vel.x * dt, nz = G.pos.z + G.vel.z * dt;
  const gy1 = w.heightAt(nx, nz), run = Math.hypot(nx - G.pos.x, nz - G.pos.z);
  const tooSteep = run > 1e-4 && (gy1 - gy0) / run > 1.25 && G.pos.y < gy1 + 0.3;
  if (!tooSteep) { G.pos.x = nx; G.pos.z = nz; } else { G.vel.x *= 0.2; G.vel.z *= 0.2; }
  // tree / rock colliders
  for (const c of nearColliders(G.pos.x, G.pos.z)) {
    if (G.pos.y > c.y + c.h) continue;
    const dx = G.pos.x - c.x, dz = G.pos.z - c.z, d = Math.hypot(dx, dz), r = c.r + 0.35;
    if (d < r && d > 1e-4) { G.pos.x = c.x + dx / d * r; G.pos.z = c.z + dz / d * r; }
  }
  if (w.nb) w.nb.pushOut(G.pos);
  w.clampToMap(G.pos);
  G.pos.y += G.vel.y * dt;
  const gy = w.heightAt(G.pos.x, G.pos.z);
  if (G.pos.y <= gy) {
    if (G.vel.y < -16) { damagePlayer((-G.vel.y - 16) * 4, null); }
    G.pos.y = gy; G.vel.y = 0; G.onGround = true;
  } else if (G.pos.y > gy + 0.25) G.onGround = false;
  else if (G.vel.y <= 0) { G.pos.y = gy; G.onGround = true; }
  // camera
  const hspeed = Math.hypot(G.vel.x, G.vel.z);
  if (G.onGround) G.bobT += dt * hspeed * 1.25;
  const bob = Math.sin(G.bobT) * 0.035 * Math.min(1, hspeed / 6) * (1 - G.adsE * 0.8);
  G.camera.position.set(G.pos.x, G.pos.y + 1.65 + bob, G.pos.z);
  G.shake = Math.max(0, G.shake - dt * 3);
  // recoil: the view punch springs back fast; most of the aim climb recovers once you stop shooting
  G.punch *= Math.pow(0.0003, dt); G.punchY *= Math.pow(0.0003, dt);
  G.sinceShot += dt; if (G.sinceShot > 0.3) G.shots = 0;
  if (G.sinceShot > 0.1 && G.climb > 0) { const rec = Math.min(G.climb, dt * (0.08 + G.climb * 7)); G.pitch -= rec * 0.8; G.climb -= rec; }
  G.pitch = Math.max(-1.5, Math.min(1.5, G.pitch));
  G.camera.rotation.set(G.pitch + G.punch + (Math.random() - 0.5) * G.shake * 0.04, G.yaw + G.punchY + (Math.random() - 0.5) * G.shake * 0.04, G.punchY * 0.6);
  // aim down sights and weapon pose
  const adsTarget = input.ads && !(G.reloading && !wpn.perShell) && !sprint && G.swapT <= 0 ? 1 : 0;
  const step = dt / wpn.adsTime; G.ads += Math.max(-step, Math.min(step, adsTarget - G.ads));
  G.adsE = G.ads * G.ads * (3 - 2 * G.ads);
  const fov = 75 + (wpn.adsFov - 75) * G.adsE;
  if (Math.abs(G.camera.fov - fov) > 0.05) { G.camera.fov = fov; G.camera.updateProjectionMatrix(); }
  G.sprintAmt += ((sprint ? 1 : 0) - G.sprintAmt) * Math.min(1, dt * 8);
  if (G.swapT > 0) G.swapT -= dt;
  if (G.pumpT < 1) G.pumpT = Math.min(1, G.pumpT + dt / 0.42);
  const relT = G.reloading > 0 ? 1 - G.reloading / G.reloadDur : -1;
  G.vm.update({ w: wpn, dt, ads: G.adsE, bob: G.bobT, bobAmt: Math.min(1, hspeed / 6) * (G.onGround ? 1 : 0.3), sprintAmt: G.sprintAmt, time: G.time,
    reloadT: relT, empty: G.reloadEmpty, pumpT: G.pumpT, lookX: lookDX, lookY: lookDY, shellPhase: wpn.perShell && relT >= 0 ? ((G.reloadDur - G.reloading - 0.3) / wpn.reload) % 1 : 0 });
  $('crosshair').style.opacity = 1 - G.adsE;
  $('crosshair').style.transform = `scale(${0.6 + spreadNow(wpn) * 32})`;
}

// ---------------- shooting ----------------
function spreadNow(w) {
  const hs = Math.min(1, Math.hypot(G.vel.x, G.vel.z) / 6);
  return w.spread + (w.adsSpread - w.spread) * G.adsE + w.moveSpread * hs * (1 - G.adsE * 0.6) + (G.onGround ? 0 : w.airSpread) + G.bloom;
}
function reload() {
  if (!G || G.dead) return;
  const w = WEAPONS[G.wid], a = G.ammo[G.wid];
  if (G.reloading || G.swapT > 0 || a.mag >= w.mag || a.reserve <= 0) return;
  G.reloadEmpty = a.mag === 0; const ev = [];
  if (w.perShell) {
    const n = Math.min(w.mag - a.mag, a.reserve);
    for (let i = 0; i < n; i++) ev.push({ t: 0.3 + (i + 1) * w.reload - 0.1, fn: () => { const b = G.ammo.shotgun; if (b.reserve > 0 && b.mag < w.mag) { b.mag++; b.reserve--; sfx.mech('shell'); } } });
    G.reloadDur = 0.3 + n * w.reload + (G.reloadEmpty ? 0.45 : 0.1);
    if (G.reloadEmpty) ev.push({ t: G.reloadDur - 0.4, fn: () => { G.pumpT = 0; sfx.mech('pump'); } });
  } else {
    G.reloadDur = G.reloadEmpty ? w.emptyReload : w.reload; const d = G.reloadDur, id = G.wid;
    ev.push({ t: d * 0.22, fn: () => sfx.mech('magout') }, { t: d * 0.62, fn: () => sfx.mech('magin') });
    ev.push({ t: d * 0.68, fn: () => { const b = G.ammo[id], take = Math.min(WEAPONS[id].mag - b.mag, b.reserve); b.mag += take; b.reserve -= take; } });
    if (G.reloadEmpty) ev.push({ t: d * 0.84, fn: () => sfx.mech(id === 'pistol' ? 'slide' : 'bolt') });
  }
  G.reloading = G.reloadDur; G.reloadEvents = ev; G.ads = Math.min(G.ads, w.perShell ? 1 : 0.3);
  $('reload-msg').textContent = 'RELOADING';
}
function switchWeapon(id) {
  if (!G || G.dead || !WEAPONS[id] || id === G.wid) return;
  G.lastWid = G.wid; G.wid = id; G.reloading = 0; G.reloadEvents = []; G.swapT = 0.34; G.ads = 0; G.climb = 0; G.bloom = 0; G.pumpT = 1;
  $('reload-msg').textContent = ''; G.vm.show(id); sfx.mech('swap'); updateHud(true);
}
const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };
function terrainHit(o, d, maxT) {
  const w = G.world; let prev = 0, step = 1.5;
  for (let t = step; t < maxT; t += step) {
    const y = o.y + d.y * t, gy = w.heightAt(o.x + d.x * t, o.z + d.z * t);
    if (y < gy) { // refine
      let a = prev, b = t; for (let i = 0; i < 10; i++) { const m = (a + b) / 2; if (o.y + d.y * m < w.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return b;
    }
    prev = t; if (t > 60) step = 3; if (t > 300) step = 6;
  }
  return Infinity;
}
const camFwd = new THREE.Vector3(), camRight = new THREE.Vector3(), camUp = new THREE.Vector3(), hitN = new THREE.Vector3();
function fire(dt) {
  const w = WEAPONS[G.wid], a = G.ammo[G.wid];
  G.fireCd -= dt; G.bloom = Math.max(0, G.bloom - dt * w.spread * 3);
  const fresh = input.fire && !G.triggerHeld;
  if (!input.fire) G.triggerHeld = false;
  if (G.reloading > 0) {
    G.reloading -= dt; const el = G.reloadDur - G.reloading;
    for (const ev of G.reloadEvents) if (!ev.done && el >= ev.t) { ev.done = true; ev.fn(); }
    if (w.perShell && fresh && a.mag > 0) { G.reloading = 0; G.reloadEvents = []; $('reload-msg').textContent = ''; } // a shotgun reload can be interrupted to shoot
    else if (G.reloading <= 0) { for (const ev of G.reloadEvents) if (!ev.done) { ev.done = true; ev.fn(); } G.reloading = 0; $('reload-msg').textContent = ''; }
    return;
  }
  if (!input.fire || G.fireCd > 0 || G.swapT > 0 || G.sprintAmt > 0.5) return;
  if (!w.auto && G.triggerHeld && !(isTouch && w.id === 'pistol' && G.sinceShot > 0.22)) return;
  if (w.perShell && G.pumpT < 1) return;
  G.triggerHeld = true;
  if (a.mag <= 0) { sfx.mech('dry'); G.fireCd = 0.3; if (a.reserve > 0) reload(); else banner('', 'OUT OF AMMO. Switch weapons or find an ammo box.', 1.5); return; }
  G.fireCd = 60 / w.rpm; a.mag--; G.sinceShot = 0; G.shots++;
  const cam = G.camera;
  cam.updateMatrixWorld(); cam.getWorldPosition(ray.o); cam.getWorldDirection(camFwd);
  camRight.setFromMatrixColumn(cam.matrixWorld, 0); camUp.setFromMatrixColumn(cam.matrixWorld, 1);
  const spread = spreadNow(w), assist = (isTouch ? 0.9 : 0.35) * (w.pellets > 1 ? 0.3 : 1);
  const muzzle = G.vm.muzzle.getWorldPosition(tmpV2).clone();
  const dmgTo = new Map(); let hitNPC = null, npcDmg = 0, head = false;
  for (let pl = 0; pl < w.pellets; pl++) {
    const rr = spread * Math.sqrt(Math.random()) * (w.pellets > 1 ? 1 : 0.7), th = Math.random() * Math.PI * 2;
    ray.d.copy(camFwd).addScaledVector(camRight, Math.cos(th) * rr).addScaledVector(camUp, Math.sin(th) * rr).normalize();
    let tHit = terrainHit(ray.o, ray.d, w.range), surf = tHit < w.range ? 'ground' : null;
    if (G.world.nb) { const tb = G.world.nb.rayBoxes(ray.o, ray.d, tHit); if (tb < tHit) { tHit = tb; surf = 'box'; hitN.copy(G.world.nb.hitN); } }
    let hitDrone = null, hitMult = 1;
    for (const dr of G.drones) {
      if (dr.dead) continue;
      const spheres = dr.hitSpheres ? dr.hitSpheres() : [{ x: dr.group.position.x, y: dr.group.position.y, z: dr.group.position.z, r: dr.radius, mult: 1 }];
      for (const s of spheres) {
        tmpV.set(s.x - ray.o.x, s.y - ray.o.y, s.z - ray.o.z); const t = tmpV.dot(ray.d); if (t < 0 || t > tHit) continue;
        const d2 = tmpV.lengthSq() - t * t, r = s.r + assist * 0.5 * Math.min(1, t / 40) * (s.mult > 2 ? 0.3 : 1);
        if (d2 < r * r) { tHit = t; hitDrone = dr; hitMult = s.mult; surf = null; }
      }
    }
    let npc = null;
    if (G.world.nb) for (const n of G.world.nb.npcs) {
      if (n.down) continue;
      for (const s of n.hitSpheres()) {
        tmpV.set(s.x - ray.o.x, s.y - ray.o.y, s.z - ray.o.z); const t = tmpV.dot(ray.d); if (t < 0 || t > tHit) continue;
        if (tmpV.lengthSq() - t * t < s.r * s.r) { tHit = t; npc = n; hitDrone = null; hitMult = s.mult; surf = null; }
      }
    }
    const end = tmpV.copy(ray.o).addScaledVector(ray.d, Math.min(tHit, w.range));
    if (pl < 3 && (w.pellets === 1 || pl % 3 === 0) && (G.shots % (w.auto ? 2 : 1) === 0 || pl > 0)) G.tracers.add(muzzle, end);
    const fall = w.falloff ? Math.max(0.2, Math.min(1, 1 - (tHit - w.falloff) / (w.falloff * 2.5))) : 1;
    const dmg = w.dmg * hitMult * fall;
    if (npc) { hitNPC = npc; npcDmg += dmg; G.particles.dust(end, tmpV2.copy(ray.d).negate(), 4, 0xb0a080); }
    else if (hitDrone) {
      dmgTo.set(hitDrone, (dmgTo.get(hitDrone) || 0) + dmg); if (hitMult > 2) head = true;
      G.particles.dust(end, tmpV2.copy(ray.d).negate(), w.pellets > 1 ? 2 : 5, 0x7a2a1e);
    } else if (surf === 'ground') {
      const n = G.world.normalAt(end.x, end.z); G.particles.dust(end, n, w.pellets > 1 ? 3 : 7, 0xb07050); G.decals.add(end, tmpV2.copy(n), 0.1);
    } else if (surf === 'box') {
      G.particles.dust(end, hitN, w.pellets > 1 ? 2 : 5, 0xd8cdb8); G.particles.sparks(end, 2, 0xffd8a0); G.decals.add(end, hitN, w.pellets > 1 ? 0.07 : 0.1);
    }
  }
  // effects and recoil
  G.vm.fire(w); G.flashLight.position.copy(muzzle); G.flashLight.intensity = w.id === 'shotgun' ? 45 : 25;
  sfx.shot(w.id);
  const adsK = (1 - G.adsE * 0.35) * (isTouch ? 0.65 : 1), ramp = w.auto ? Math.min(1.35, 0.75 + G.shots * 0.05) : 1;
  const v = w.recoilV * adsK * ramp * (0.85 + Math.random() * 0.3);
  G.pitch += v; G.climb += v;
  G.yaw -= (Math.random() - 0.4) * w.recoilH * adsK * 2;
  G.punch += w.punch * (1 - G.adsE * 0.5); G.punchY += (Math.random() - 0.5) * w.punch * 0.5;
  G.bloom = Math.min(w.spread * 1.5, G.bloom + w.spread * 0.22);
  const ej = () => { const p = G.vm.eject.getWorldPosition(tmpV2); G.casings.emit(w.casing, p, tmpV.copy(camRight).multiplyScalar(2.2 + Math.random()).addScaledVector(camUp, 1.6 + Math.random()).addScaledVector(camFwd, -0.4).add(G.vel)); sfx.casing(); };
  if (w.perShell) { G.pumpT = -0.25; setTimeout(() => { if (G && !G.dead) { sfx.mech('pump'); ej(); } }, 280); } else ej();
  // damage
  if (hitNPC) {
    const downed = hitNPC.hurt(npcDmg);
    if (downed) { banner('', `You took down ${hitNPC.name}. -40 HEALTH`, 2.5); damagePlayer(40, null); }
    else { banner('', `You hit ${hitNPC.name}! -10 HEALTH`, 1.5); damagePlayer(10, null); }
  }
  let anyKill = false;
  for (const [d, dmg] of dmgTo) { d.hit(dmg); if (d.hp <= 0 && !d.dead) { killDrone(d); anyKill = true; } }
  if (dmgTo.size) { hitmarker(anyKill, head); if (head) sfx.headshot(); else sfx.hit(); if (anyKill) sfx.kill(); }
}
let hmTimer = 0;
function hitmarker(kill, head) { const h = $('hitmarker'); h.style.opacity = 1; h.classList.toggle('kill', kill); h.classList.toggle('head', !!head && !kill); hmTimer = kill ? 0.4 : head ? 0.25 : 0.15; }

// ---------------- enemies ----------------
function startWave() {
  G.wave++; G.waveActive = true;
  const n = Math.min(4 + G.wave * 2, 24), hunters = Math.floor((G.wave - 1) / 2);
  G.toSpawn = [];
  for (let i = 0; i < n; i++) G.toSpawn.push(i < hunters ? 'hunter' : 'scout');
  G.toSpawn.sort(() => Math.random() - 0.5);
  G.spawnTimer = 0.5;
  banner('WAVE ' + G.wave, `${n} raiders incoming`);
  sfx.alarm();
}
function spawnDrone(type) {
  const w = G.world;
  let p = new THREE.Vector3();
  const L = w.nb && w.nb.lane;
  for (let tries = 0; tries < 12; tries++) {
    if (L) { // raiders walk in on Paradise Dr itself, 50 to 90 m up or down the street, mostly from behind the player
      const px = Math.max(L.x0, Math.min(L.x1, G.pos.x)), behind = Math.sin(G.yaw) > 0 ? 1 : -1; // facing -x means +x is behind
      let side = Math.random() < 0.7 ? behind : -behind;
      const room = (sd) => (sd > 0 ? L.x1 - px : px - L.x0);
      if (room(side) < 35) side = -side; // near one end of the street: come from the other way
      const x = Math.max(L.x0, Math.min(L.x1, px + side * Math.min(room(side), 50 + Math.random() * 40)));
      p.set(x, 0, L.z + (Math.random() - 0.5) * 2 * L.road * 0.75); p.y = w.heightAt(p.x, p.z);
      if (!w.nb.pointInBox(tmpV.set(p.x, p.y + 1, p.z))) break; else continue;
    }
    const a = Math.random() * Math.PI * 2, r = w.nb ? 45 + Math.random() * 45 : 60 + Math.random() * 60;
    p.set(G.pos.x + Math.cos(a) * r, 0, G.pos.z + Math.sin(a) * r); w.clampToMap(p, w.nb ? 0 : 60);
    p.y = w.heightAt(p.x, p.z);
    if (!(w.nb && w.nb.pointInBox(tmpV.set(p.x, p.y + 1, p.z)))) break;
  }
  const d = new Soldier(type, G.glow, G.wave); d.group.position.copy(p);
  G.scene.add(d.group); G.drones.push(d);
}
function killDrone(d) {
  d.dead = true; d.deathT = 0; G.kills++;
  G.score += d.type === 'hunter' ? 300 : 100;
  if (d.human) { G.particles.dust(d.group.position, tmpV.set(0, 1, 0), 10, 0xa08a6a); sfx.thud(); }
  else { G.particles.explosion(d.group.position, d.type === 'hunter' ? 1.6 : 1); sfx.explode(G.camera.position.distanceTo(d.group.position)); }
  if (Math.random() < (d.type === 'hunter' ? 0.8 : 0.3)) {
    const kind = G.hp < 60 && Math.random() < 0.6 ? 'health' : (Math.random() < 0.5 ? 'ammo' : 'health');
    const pk = new Pickup(kind); const gp = d.group.position;
    pk.group.position.set(gp.x, G.world.heightAt(gp.x, gp.z), gp.z); G.scene.add(pk.group); G.pickups.push(pk);
  }
}
function hasLOS(a, b) {
  const d = tmpV.subVectors(b, a); const len = d.length(); d.divideScalar(len);
  if (G.world.nb && G.world.nb.rayBoxes(a, d, len) < len) return false;
  return terrainHit(a, d, len) === Infinity;
}
const playerCenter = new THREE.Vector3();
function updateEnemies(dt) {
  const w = G.world;
  playerCenter.set(G.pos.x, G.pos.y + 1.2, G.pos.z);
  // spawning & waves
  if (!G.waveActive) { G.waveTimer -= dt; if (G.waveTimer <= 0) startWave(); }
  else if (G.toSpawn.length) { G.spawnTimer -= dt; if (G.spawnTimer <= 0 && G.drones.filter(d => !d.dead).length < 12) { spawnDrone(G.toSpawn.pop()); G.spawnTimer = 1.1; } }
  else if (!G.drones.some(d => !d.dead)) {
    G.waveActive = false; G.waveTimer = 7; G.hp = Math.min(100, G.hp + 25); G.addAmmo(1);
    banner('WAVE CLEARED', '+25 health, ammo restocked'); sfx.clear();
  }
  let hum = 0;
  for (let i = G.drones.length - 1; i >= 0; i--) {
    const d = G.drones[i];
    const remove = d.update(dt, G, w, playerCenter, (from, dir, dmg) => {
      if (!hasLOS(from, playerCenter)) return;
      const b = d.human ? new Bolt(G.glow, from, dir, dmg, 0xffd27a, 75) : new Bolt(G.glow, from, dir, dmg); G.scene.add(b.mesh); G.bolts.push(b);
      if (d.human) sfx.enemyShot(from.distanceTo(playerCenter)); else sfx.laser(from.distanceTo(playerCenter));
    });
    if (remove) { G.scene.remove(d.group); d.dispose(); G.drones.splice(i, 1); continue; }
    if (d.dead && !d.human && Math.random() < 0.6) G.particles.smoke(d.group.position);
    if (!d.dead && !d.human) hum += 1 / Math.max(8, d.group.position.distanceTo(playerCenter));
  }
  sfx.setHum(Math.min(0.12, hum * 1.2));
  // bolts
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i]; let res = b.update(dt, playerCenter, w);
    if (!res && w.nb && w.nb.pointInBox(b.mesh.position)) res = 'ground';
    if (res === 'player') { damagePlayer(b.dmg, b.mesh.position); }
    if (res === 'ground') G.particles.sparks(b.mesh.position, 6, 0xff4030);
    if (res) { G.scene.remove(b.mesh); b.dispose(); G.bolts.splice(i, 1); }
  }
  // pickups: walk over them. Health packs are left alone at full health, ammo when every gun is full.
  const ammoFull = ORDER.every(k => G.ammo[k].reserve >= WEAPONS[k].reserveMax);
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const p = G.pickups[i]; p.update(dt);
    const near = !G.dead && Math.hypot(p.group.position.x - G.pos.x, p.group.position.z - G.pos.z) < 1.8 && Math.abs(p.group.position.y - G.pos.y) < 2.5;
    const want = p.kind === 'health' ? G.hp < 100 : !ammoFull;
    const take = near && want;
    if (take) {
      if (p.kind === 'health') { G.hp = Math.min(100, G.hp + 40); banner('', '+40 HEALTH', 1.2); } else { G.addAmmo(1); banner('', 'AMMO: +1 MAGAZINE FOR EVERY GUN', 1.4); }
      sfx.pickup();
    } else if (near && !p.warned) { p.warned = true; banner('', p.kind === 'health' ? 'Health is full' : 'Ammo is full', 0.9); }
    if (!near) p.warned = false;
    if (take || p.life <= 0) {
      if (p.spot) { p.spot.pk = null; p.spot.t = 35; }
      G.scene.remove(p.group); p.dispose(); G.pickups.splice(i, 1);
    }
  }
  for (const s of G.spots) if (!s.pk) { s.t -= dt; if (s.t <= 0) spawnSpot(s); }
}
// ammo boxes and health packs lying around the map; each one comes back 35 s after you take it
function placeStaticPickups() {
  const w = G.world, sp = w.spawnPoint(), out = [];
  const ok = (x, z) => out.every(o => Math.hypot(o.x - x, o.z - z) > (out.length < 2 ? 5 : w.nb ? 30 : 40));
  if (w.nb) {
    const nb = w.nb, pr = nb.play;
    for (const [i, yp] of nb.yardPts.entries()) { const q = nb.openSpot(yp.x, yp.z, 3); out.push({ x: q.x, z: q.z, kind: i === 1 ? 'health' : 'ammo' }); }
    for (let tries = 0; tries < 400 && out.length < 16; tries++) {
      const x = pr.minx + 15 + Math.random() * (pr.maxx - pr.minx - 30), z = pr.minz + 15 + Math.random() * (pr.maxz - pr.minz - 30);
      const q = nb.openSpot(x, z, 6); if (ok(q.x, q.z)) out.push({ x: q.x, z: q.z, kind: out.length % 5 < 2 ? 'health' : 'ammo' });
    }
  } else {
    for (let tries = 0; tries < 600 && out.length < 14; tries++) {
      const first = out.length < 2, a = Math.random() * Math.PI * 2, r = first ? 7 + Math.random() * 6 : 25 + Math.random() * 150;
      const x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r, m = w.half - 80;
      if (Math.abs(x) > m || Math.abs(z) > m || w.normalAt(x, z).y < 0.88) continue;
      if (nearColliders(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) continue;
      if (ok(x, z)) out.push({ x, z, kind: out.length === 1 || out.length % 5 === 3 || (out.length > 0 && out.length % 5 === 0) ? 'health' : 'ammo' });
    }
  }
  G.spots = out.map(o => ({ ...o, pk: null, t: 0 }));
  for (const s of G.spots) spawnSpot(s);
}
function spawnSpot(s) {
  const pk = new Pickup(s.kind, true); pk.group.position.set(s.x, G.world.heightAt(s.x, s.z), s.z);
  G.scene.add(pk.group); G.pickups.push(pk); s.pk = pk; pk.spot = s;
}
let dmgFlash = 0, dirFlash = 0;
function damagePlayer(dmg, from) {
  if (G.dead) return;
  G.hp -= dmg; dmgFlash = Math.min(1, dmgFlash + dmg / 25); G.shake = Math.min(1, G.shake + dmg / 20); sfx.hurt();
  if (from) { G.dmgFrom = from.clone(); dirFlash = 1.2; }
  if (G.hp <= 0) { G.hp = 0; gameOver(); }
}
function gameOver() {
  G.dead = true; sfx.setHum(0);
  if (document.pointerLockElement) document.exitPointerLock();
  const best = Math.max(G.score, parseInt(localStorage.getItem('ss_best_' + G.meta.id) || '0'));
  localStorage.setItem('ss_best_' + G.meta.id, best);
  setTimeout(() => {
    $('final').innerHTML = `Score <b>${G.score}</b>, wave ${G.wave}, ${G.kills} raiders down.<br>Best on ${G.meta.name}: ${best}`;
    showScreen('gameover');
  }, 1200);
}

// ---------------- talking to people ----------------
let dialogTimer = 0, nearNPC = null;
function talk() {
  if (!G || !G.world.nb || !nearNPC || G.dead) return;
  const res = G.world.nb.talk(nearNPC, G);
  $('dialog').innerHTML = `<b>${res.name}</b>${res.text}${res.reward ? `<em>${res.reward}</em>` : ''}`;
  $('dialog').classList.remove('hidden'); dialogTimer = 5;
  if (res.reward) sfx.pickup(); else sfx.click();
}
function updateTalk(dt) {
  const nb = G.world.nb; if (!nb) return;
  nb.update(dt, G);
  nearNPC = G.dead ? null : nb.nearestNPC(G.pos);
  $('talk').classList.toggle('hidden', !nearNPC);
  $('btn-talk').classList.toggle('hidden', !nearNPC || !isTouch);
  if (nearNPC) $('talk').textContent = isTouch ? `Talk to ${nearNPC.name}` : `Press E to talk to ${nearNPC.name}`;
  if (dialogTimer > 0) { dialogTimer -= dt; if (dialogTimer <= 0 || !nearNPC) { $('dialog').classList.add('hidden'); dialogTimer = 0; } }
}

// ---------------- HUD ----------------
let bannerTimer = 0;
function banner(title, sub, time = 3) { $('banner').innerHTML = `${title}<small>${sub}</small>`; $('banner').style.opacity = 1; bannerTimer = time; }
function buildCompass() {
  const strip = $('compass-strip'); strip.innerHTML = '';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -360; d <= 720; d += 15) {
    const n = ((d % 360) + 360) % 360, s = document.createElement('span');
    s.textContent = names[n] || (n % 45 ? '|' : n); if (names[n]) s.className = 'c';
    s.style.left = (d * 3) + 'px'; strip.appendChild(s);
  }
}
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
let hudT = 0;
function updateHud(force) {
  const heading = ((-G.yaw * 180 / Math.PI) % 360 + 360) % 360;
  $('compass-strip').style.transform = `translateX(${-heading * 3}px)`;
  hudT -= 1 / 60;
  if (hudT <= 0 || force) {
    hudT = 0.25;
    const ll = G.world.worldToLatLon(G.pos.x, G.pos.z);
    $('loc-coords').textContent = `${ll.lat.toFixed(5)}N ${Math.abs(ll.lon).toFixed(5)}W  ${Math.round(G.world.elevationFeet(G.pos.x, G.pos.z)).toLocaleString()} ft`;
    let best = null, bd = Infinity;
    for (const p of G.world.pois) { const d = Math.hypot(p.x - G.pos.x, p.z - G.pos.z); if (d < bd) { bd = d; best = p; } }
    if (best) { const brg = (Math.atan2(best.x - G.pos.x, -(best.z - G.pos.z)) * 180 / Math.PI + 360) % 360; $('loc-near').textContent = `${best.name}: ${bd < 1000 ? Math.round(bd) + ' m' : (bd / 1000).toFixed(1) + ' km'} ${DIRS[Math.round(brg / 45) % 8]}`; }
    $('wave').textContent = 'WAVE ' + Math.max(1, G.wave);
    $('score').textContent = G.score.toLocaleString();
    $('enemies').textContent = 'ENEMIES ' + (G.drones.filter(d => !d.dead).length + G.toSpawn.length);
    drawMinimap();
  }
  $('hp-fill').style.width = G.hp + '%';
  const am = G.ammo[G.wid], wp = WEAPONS[G.wid];
  $('ammo-mag').textContent = am.mag; $('ammo-res').textContent = am.reserve; $('ammo-mag').classList.toggle('low', am.mag <= Math.ceil(wp.mag * 0.25));
  if ($('weapon-name').textContent !== wp.name) { $('weapon-name').textContent = wp.name; document.querySelectorAll('#slots span').forEach((el, i) => el.classList.toggle('on', ORDER[i] === G.wid)); }
}
function drawMinimap() {
  const cv = $('minimap'), ctx = cv.getContext('2d'), W = cv.width, w = G.world, img = w.mapImage;
  const rect = w.mapRect, viewR = w.nb ? 120 : 450, scale = (W / 2) / viewR, ppm = img.width / rect.size;
  ctx.save(); ctx.clearRect(0, 0, W, W);
  ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, 0, W, W);
  const sx = (G.pos.x - rect.x - viewR) * ppm, sz = (G.pos.z - rect.z - viewR) * ppm;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, sx, sz, viewR * 2 * ppm, viewR * 2 * ppm, 0, 0, W, W);
  const toMM = (x, z) => [W / 2 + (x - G.pos.x) * scale, W / 2 + (z - G.pos.z) * scale];
  ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
  for (const p of w.pois) { const [x, y] = toMM(p.x, p.z); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeText(p.name, x, y - 10); ctx.fillText(p.name, x, y - 10); }
  for (const p of G.pickups) { const [x, y] = toMM(p.group.position.x, p.group.position.z); ctx.fillStyle = p.kind === 'health' ? '#5f5' : '#fd4'; ctx.fillRect(x - 5, y - 5, 10, 10); }
  for (const d of G.drones) { if (d.dead) continue; let [x, y] = toMM(d.group.position.x, d.group.position.z); const dx = x - W / 2, dy = y - W / 2, dd = Math.hypot(dx, dy); if (dd > W / 2 - 8) { x = W / 2 + dx / dd * (W / 2 - 8); y = W / 2 + dy / dd * (W / 2 - 8); } ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(x, y, d.type === 'hunter' ? 9 : 6, 0, 7); ctx.fill(); }
  ctx.translate(W / 2, W / 2); ctx.rotate(-G.yaw); ctx.fillStyle = '#ffd27a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(11, 12); ctx.lineTo(0, 6); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center'; ctx.fillText('N', W / 2, 24);
}
function toggleBigMap(force) {
  const el = $('bigmap'); const show = force ?? el.classList.contains('hidden');
  el.classList.toggle('hidden', !show);
  if (!show || !G) return;
  const cv = $('bigmap-canvas'), ctx = cv.getContext('2d'), W = cv.width, w = G.world;
  ctx.imageSmoothingEnabled = true; ctx.drawImage(w.mapImage, 0, 0, W, W);
  const rect = w.mapRect, k = W / rect.size, toB = (x, z) => [(x - rect.x) * k, (z - rect.z) * k];
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
  const gridStep = w.nb ? 100 : 1000;
  for (let m = 0; m <= rect.size; m += gridStep) { ctx.beginPath(); ctx.moveTo(m * k, 0); ctx.lineTo(m * k, W); ctx.moveTo(0, m * k); ctx.lineTo(W, m * k); ctx.stroke(); }
  ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
  for (const p of w.pois) { const [x, y] = toB(p.x, p.z); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeText(p.name, x, y - 12); ctx.fillText(p.name, x, y - 12); }
  for (const d of G.drones) if (!d.dead) { const [x, y] = toB(d.group.position.x, d.group.position.z); ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
  const [px, py] = toB(G.pos.x, G.pos.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(-G.yaw); ctx.fillStyle = '#ffd27a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(12, 13); ctx.lineTo(0, 7); ctx.lineTo(-12, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  const b = G.meta.bounds; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, W - 34, W, 34); ctx.fillStyle = '#fff'; ctx.font = '16px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(`${G.meta.name}   N ${b.north.toFixed(4)}  S ${b.south.toFixed(4)}  W ${b.west.toFixed(4)}  E ${b.east.toFixed(4)}   grid: ${w.nb ? '100 m' : '1 km'}`, 10, W - 11);
}

// ---------------- loop ----------------
function frame() {
  requestAnimationFrame(frame);
  if (!running || !G) return;
  let dt = Math.min(0.05, clock.getDelta());
  if (paused) return;
  G.time += dt;
  if (!G.dead) { updatePlayer(dt); fire(dt); }
  else { G.camera.position.y += (G.pos.y + 0.4 - G.camera.position.y) * dt * 2; G.camera.rotation.z += dt * 0.3 * (0.6 - G.camera.rotation.z); }
  updateEnemies(dt);
  updateTalk(dt);
  G.particles.update(dt); G.tracers.update(dt); G.casings.update(dt, (x, z) => G.world.heightAt(x, z));
  G.flashLight.intensity *= Math.pow(0.00001, dt);
  G.world.updateSun(G.pos);
  dmgFlash = Math.max(0, dmgFlash - dt * 1.5); $('damage').style.opacity = dmgFlash;
  if (dirFlash > 0) { // arc on a ring pointing at whoever shot you, kept up to date as you turn
    dirFlash -= dt; const a = Math.atan2(G.dmgFrom.x - G.pos.x, G.dmgFrom.z - G.pos.z), rel = a - Math.atan2(-Math.sin(G.yaw), -Math.cos(G.yaw));
    const el = $('dmgdir'); el.style.opacity = Math.min(1, dirFlash); el.style.transform = `rotate(${-rel}rad)`;
  }
  if (hmTimer > 0) { hmTimer -= dt; if (hmTimer <= 0) $('hitmarker').style.opacity = 0; }
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) $('banner').style.opacity = 0; }
  updateHud();
  if (composer && !window.__nopost) composer.render(); else renderer.render(G.scene, G.camera);
}
frame();

// ---------------- PWA ----------------
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
let deferredPrompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; $('install-row').classList.remove('hidden'); });
$('install').onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('install-row').classList.add('hidden'); };

// debug hook for automated testing
window.__ss = { get G() { return G; }, get renderer() { return renderer; }, startGame, settings, input, switchWeapon, reload };
