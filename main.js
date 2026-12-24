// Paintball Park: rounds, players, controls, online play and the HUD.
import * as THREE from 'three';
import { Park, FIELD, TEAM, LAYOUTS } from './park.js';
import { Avatar, tickFlames, puffColor } from './people.js';
import { Bot, eyeY, chestY } from './bots.js';
import { Viewmodel, Paint, BALL, GUNS, gunKind } from './marker.js';
import { Net } from './net.js';
import { Sfx } from './audio.js';
import { Comic } from './comic.js';
import { Puffs } from './fx.js';
import { XP, levelOf, levelPay } from './outfits.js';
import { AWARDS, awardValue, awardProgress, newAwards } from './awards.js';
import { Wallet, ITEMS, PAY, DEFAULT, encode, decode, botOutfit, itemOf, dailyReady, claimDaily, hasNew, markSeen } from './outfits.js';
import { Bursts } from './bursts.js';
import { Account } from './account.js';
import { Challenges } from './challenges.js';
import { Flag, ringOf, enemyOf, RING_R } from './flag.js';
import { Zone, inZone } from './zone.js';
import { RUSH, Shields } from './rush.js';
import { Grenades, NADE } from './grenade.js';
import { Pad, BTN, focusables, step as padStep } from './pad.js';
import { Targets, PRAC } from './practice.js';

TEAM.blue.key = 'blue'; TEAM.red.key = 'red';
const $ = (id) => document.getElementById(id);
let specText = '';
// tagged by: for a couple of seconds after you're out, your view turns to whoever got you, with their name and how far
const kcCam = new THREE.PerspectiveCamera();
const KILL_SECS = 2.6;
const TAKE_BACK = 2.5; // takeover: seconds until a tagged player is back, on the other team
const backMode = () => S.gm === 'rush' || S.gm === 'take'; // the modes where tagged players come back in
const sideOf = (p) => p.flipTo || p.team; // takeover: someone tagged already counts for the team they are joining
function killCamOn() { const KC = S.killCam; return !!KC && KC.t < KC.dur && S.mode === 'game' && S.players.includes(KC.K) && !!S.me && !S.me.alive; }
function startKillCam(K, how) {
  endKillCam(); if (!K || K === S.me) return;
  const d = Math.hypot(K.x - S.me.x, K.z - S.me.z, (K.y || 0) - (S.me.y || 0));
  S.killCam = { K, t: 0, dur: S.gm === 'rush' ? RUSH.back + 1 : S.gm === 'take' ? TAKE_BACK + 1 : KILL_SECS, z: THREE.MathUtils.clamp((d - 9) / 26, 0, 1) * 0.9 }; // tag rush: keep watching them until you are back in // far away: zoom in a little so you can see them
  const c = $('killCard'), b = c.querySelector('b'); b.textContent = K.name; b.className = K.team === 'red' ? 'red' : 'blue';
  c.querySelector('span').textContent = (how === 'g' ? 'Paint grenade, ' : '') + Math.round(d) + ' m away';
  c.classList.remove('hidden'); clearTimeout(c.t); c.t = setTimeout(() => { if (backMode()) c.classList.add('hidden'); else endKillCam(); }, KILL_SECS * 1000); // tag rush: the card goes, the view stays on them until you are back
}
function endKillCam() { if (S.killCam) S.killCam.t = S.killCam.dur; const c = $('killCard'); if (c) { clearTimeout(c.t); c.classList.add('hidden'); } }
function nextSpec() { if (killCamOn()) endKillCam(); else S.spec++; }
function setSpec(t) { if (t === specText) return; specText = t; const e = $('spec'); e.textContent = t; e.classList.toggle('hidden', !t); }
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const settings = {
  quality: localStorage.getItem('pp_quality') || (isTouch ? 'medium' : 'high'),
  sens: +(localStorage.getItem('pp_sens') || 1),
  gyro: ['off', 'zoom', 'on'].includes(localStorage.getItem('pp_gyro')) ? localStorage.getItem('pp_gyro') : 'off', gsens: +(localStorage.getItem('pp_gsens') || 1.25), // aiming by turning the phone
  zsens: +(localStorage.getItem('pp_zsens') || 1), fov: +(localStorage.getItem('pp_fov') || 96), // look speed while zoomed in (times normal), and how wide you see (degrees across)
  invert: localStorage.getItem('pp_invert') === '1', lefty: localStorage.getItem('pp_lefty') === '1', bs: +(localStorage.getItem('pp_bs') || 1), // phone buttons: left handed, and their size
  sound: localStorage.getItem('pp_sound') !== '0', music: localStorage.getItem('pp_music') !== '0', vibe: localStorage.getItem('pp_vibe') !== '0', look: ['day', 'sunset', 'night'].includes(localStorage.getItem('pp_look')) ? localStorage.getItem('pp_look') : localStorage.getItem('pp_sunset') === '1' ? 'sunset' : 'day', // time of day (the old sunset switch carries over)
  bots: ['easy', 'normal', 'hard'].includes(localStorage.getItem('pp_bots')) ? localStorage.getItem('pp_bots') : 'normal',
  name: localStorage.getItem('pp_name') || '',
  gk: gunKind(localStorage.getItem('pp_gun')), // the marker type you carry: standard, rapid or long barrel
  field: ['classic', 'arena', 'lanes', 'sky'].includes(localStorage.getItem('pp_fieldpick')) ? localStorage.getItem('pp_fieldpick') : 'mix', // a field you picked, or mix: they take turns
  size: [3, 4].includes(+localStorage.getItem('pp_size')) ? +localStorage.getItem('pp_size') : 5, // players per team (bots fill the gaps)
  len: ['short', 'long'].includes(localStorage.getItem('pp_len')) ? localStorage.getItem('pp_len') : 'normal', // match length
  gm: ['flag', 'zone', 'rush', 'take'].includes(localStorage.getItem('pp_mode')) ? localStorage.getItem('pp_mode') : 'elim', // game mode: elimination, center flag, hold the zone, tag rush or takeover
};
const BOTNAMES = { blue: ['Justin', 'Meg', 'Judah', 'Cohen', 'Ava', 'Leo'], red: ['Tyler', 'Marcus', 'Drew', 'Riley', 'Sam', 'Kai'] };
const TEAM_SIZE = 5, MAX_HUMANS = 5, ROUND_TIME = 150;
const SLOTS = [0, -3, 3, -6, 6, -1.5, 1.5, -4.5, 4.5, -7.5];

// ---------------- renderer, scene, world ----------------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, settings.quality === 'high' ? 2 : settings.quality === 'medium' ? 1.5 : 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = settings.quality !== 'low'; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;
const scene = new THREE.Scene();
const tagScene = new THREE.Scene(); // player name tags, drawn on top of the finished image but still hidden behind walls
const bursts = new Bursts(tagScene); // tag bursts from the shop: comic words where someone gets tagged
const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 2500); camera.rotation.order = 'YXZ';
const park = new Park(scene, settings.quality); park.build(); park.makeEnvironment(renderer); if (settings.look !== 'day') park.setLook(settings.look);
const paint = new Paint(scene, park);
const targets = new Targets(scene, park, FIELD, paint.splatMat.map);
const sfx = new Sfx(); sfx.night = settings.look === 'night';
const vm = new Viewmodel(TEAM.blue); vm.setKind(settings.gk);
const puffs = new Puffs(scene, settings.quality);
const flag = new Flag(scene, park, settings.quality);
const zone = new Zone(scene);
const shields = new Shields(scene); // tag rush: the bubble you come back in
// match length: rounds to win, and in Tag rush the tag goal and the clock
const LENS = { short: { rounds: 2, goal: 10, time: 120, pay: 0.7, name: 'Short' }, normal: { rounds: 3, goal: RUSH.goal, time: RUSH.time, pay: 1, name: 'Normal' }, long: { rounds: 5, goal: 25, time: 270, pay: 1.5, name: 'Long' } };
const len = () => LENS[S.len] || LENS.normal, winRounds = () => len().rounds, rushGoal = () => len().goal;
const GMS = ['elim', 'flag', 'zone', 'rush', 'take'], roundTime = () => (S.gm === 'practice' ? PRAC.time : S.gm === 'rush' ? len().time : S.gm === 'take' ? 120 : ROUND_TIME); // takeover rounds are a little shorter: nobody sits out
const nades = new Grenades(scene, park, settings.quality);
const ray = new THREE.Raycaster();
// ink outlines and halftone shading, on every setting; only a GPU that can't draw into a half float image goes without
const comic = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? new Comic(renderer, settings.quality) : null;

const view = { baseFov: 60, zoom: 0, jet: 0, kill: 0 };
const zoomDepth = () => (GUNS[settings.gk] || GUNS.std).zoom; // how far right click (or the zoom button) zooms in: your marker type
const applyFov = () => { camera.fov = view.baseFov * (1 + 0.05 * view.jet) / (1 + zoomDepth() * view.zoom + view.kill); camera.updateProjectionMatrix(); }; // a touch wider while the jetpack burns
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h); if (comic) comic.setSize(w, h, renderer.getPixelRatio());
  // keep a steady sideways view on wide phones and on desktop
  const vfov = THREE.MathUtils.clamp(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(settings.fov / 2)) / a) * 180 / Math.PI, 40, 84);
  view.baseFov = vfov; camera.aspect = a; applyFov(); vm.setAspect(a, vfov);
}
addEventListener('resize', resize); resize();

// ---------------- state ----------------
const S = {
  mode: 'menu', online: false, host: true, net: null, myId: 'h',
  players: [], me: null, gm: 'elim', size: 5, len: 'normal', phase: 'idle', phaseT: 0, time: ROUND_TIME, scores: { blue: 0, red: 0 }, round: 0,
  fill: true, paused: false, spec: 0, eye: 1.62, bobT: 0, lastFire: 0, firing: false, sendT: 0, snapT: 0, hudT: 0, pending: null, botN: 1, orbit: 0, ended: false,
};
const game = { get players() { return S.players; }, park, shoot: (P, dir) => shoot(P, dir), get flag() { return S.gm === 'flag' && S.mode === 'game' ? flag : null }, get zone() { return S.gm === 'zone' && S.mode === 'game' ? zone : null }, get rush() { return S.gm === 'rush'; }, nade: (P, x, z) => botNade(P, x, z), get nades() { return nades.list; } };

// ---------------- coins, outfits and the Google account ----------------
const wallet = new Wallet(), account = new Account(wallet);
function showCoins() {
  const c = String(wallet.coins); $('coinsMenu').textContent = c; $('coinsShop').textContent = c; $('coinsEnd').textContent = c; renderLevel();
  const fresh = !shop.open && hasNew(wallet.w); $('shopBtn').classList.toggle('new', fresh); $('endShopBtn').classList.toggle('new', fresh);
  $('dailyNote').classList.toggle('hidden', !dailyReady());
}
wallet.onChange = () => { showCoins(); account.save(); awardsDirty = true; };
// awards: checked whenever the record changes; each pays its coins once, with a note on screen
let awardsDirty = true;
function checkAwards() {
  awardsDirty = false; const got = newAwards(wallet.record, wallet.awards); if (!got.length) return;
  let sum = 0; for (const a of got) if (wallet.claimAward(a.id)) sum += a.pay;
  if (!sum) return; earn(sum); sfx.streak(2);
  if (got.length <= 2) for (const a of got) chToast('Award: ' + a.name + ', +' + a.pay + ' coins'); else chToast(got.length + ' awards earned, +' + sum + ' coins');
  if (carOpen) renderCareer();
}
// daily challenges: three small goals a day that pay extra coins
const ch = new Challenges();
ch.onDone = (c) => { earn(c.pay); chToast('Challenge done: ' + c.text + ', +' + c.pay + ' coins'); gainXp(XP.chal); wallet.addStat('d'); renderChallenges(); };
// experience: every tag, round and win counts toward your level, and each new level pays some coins
const myLevel = () => levelOf(wallet.record.xp).lv;
function gainXp(n) {
  if (!(n > 0)) return; const a = myLevel(); wallet.addXp(n); S.matchXp = (S.matchXp || 0) + n;
  const b = myLevel(); for (let L = a + 1; L <= b; L++) { const c = levelPay(L); earn(c); chToast('Level ' + L + '! +' + c + ' coins'); }
  if (b > a) { sfx.flag(true); if (S.me) S.me.lv = b; }
  renderLevel();
}
function renderLevel() {
  const L = levelOf(wallet.record.xp), p = Math.round(L.into / L.need * 100) + '%', tip = L.into + ' of ' + L.need + ' XP to level ' + (L.lv + 1);
  $('lvTxt').textContent = 'Level ' + L.lv; $('lvChip').style.setProperty('--p', p); $('lvChip').title = tip;
  $('endLv').textContent = 'Level ' + L.lv; $('endXp').style.setProperty('--p', p); $('endXp').title = tip;
}
function renderChallenges() {
  const el = $('chalList'); if (!el) return; el.textContent = '';
  for (const c of ch.list()) {
    const r = document.createElement('div'); r.className = 'chRow' + (c.done ? ' done' : '');
    const t = document.createElement('span'); t.textContent = c.text;
    const n = document.createElement('em'); n.textContent = c.done ? 'Done' : c.prog + '/' + c.goal;
    const pay = document.createElement('b'); pay.className = 'coins'; pay.append(Object.assign(document.createElement('i'), { className: 'coin' }), String(c.pay));
    const bar = document.createElement('i'); bar.className = 'chBar'; bar.style.setProperty('--p', (c.prog / c.goal).toFixed(3));
    r.append(t, n, pay, bar); el.appendChild(r);
  }
}
let coinT = 0, coinAdd = 0;
function earn(n) {
  if (!n) return; wallet.earn(n); S.matchCoins = (S.matchCoins || 0) + n;
  coinAdd += n; const pop = $('coinPop'); pop.querySelector('em').textContent = '+' + coinAdd; pop.classList.add('show');
  clearTimeout(coinT); coinT = setTimeout(() => { pop.classList.remove('show'); coinAdd = 0; }, 1600);
}
const hashSeed = (s) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 997 + 1; };
function makePlayer(id, name, team, isBot) {
  return { id, name, team, isBot, x: 0, z: 0, rx: 0, rz: 0, yaw: 0, ryaw: 0, pitch: 0, crouch: false, alive: true, speed: 0, vx: 0, vz: 0, avatar: null, brain: null, seed: hashSeed(name + id), lastSt: 0,
    y: 0, ry: 0, vy: 0, fuel: 1, fuelT: 0, grounded: true, jet: false, jetWant: false, // y: feet above the grass (jetpack)
    tags: 0, outs: 0, outR: 0, credited: false, // this match's scoreboard
    outfit: { ...DEFAULT }, gk: 'std' };
}
const fitOf = (P) => ({ ...P.outfit, gk: P.gk }); // what an avatar wears, and the marker type it carries
function ensureAvatar(P) {
  if (P === S.me) { if (P.avatar) { P.avatar.dispose(); P.avatar = null; } return; }
  if (P.avatar && P.avatar.team === TEAM[P.team] && P.avatar.name === P.name && P.avatar.outfitKey === encode(P.outfit) + '/' + P.gk) return;
  P.avatar?.dispose();
  P.avatar = new Avatar({ name: P.name, team: TEAM[P.team], seed: P.seed, outfit: fitOf(P) }, settings.quality);
  P.avatar.setOut(!P.alive); if (!P.alive) P.avatar.group.visible = false;
  P.rx = P.x; P.rz = P.z; P.ryaw = P.yaw; scene.add(P.avatar.group); tagScene.add(P.avatar.label);
}
function removePlayer(P) { P.avatar?.dispose(); P.avatar = null; S.players = S.players.filter(o => o !== P); }
const byId = (id) => S.players.find(p => p.id === id);
const aliveOn = (t) => S.players.filter(p => p.team === t && p.alive).length;

// host: keep each team topped up with bots when filling is on
function hostRoster() {
  const humans = S.players.filter(p => !p.isBot);
  for (const team of ['blue', 'red']) {
    const want = S.fill ? Math.max(0, (S.size || TEAM_SIZE) - humans.filter(p => p.team === team).length) : 0;
    const mine = S.players.filter(p => p.isBot && p.team === team);
    while (mine.length > want) removePlayer(mine.pop());
    const used = new Set(S.players.map(p => p.name));
    while (mine.length < want) {
      const nm = BOTNAMES[team].find(n => !used.has(n)) || 'Bot ' + S.botN; used.add(nm);
      const b = makePlayer('b' + S.botN++, nm, team, true); b.outfit = botOutfit(b.seed); b.gk = ['std', 'std', 'rapid', 'std', 'long', 'std', 'rapid', 'long'][(b.seed * 5) % 8]; b.brain = new Bot(b, game, botSkill(b)); S.players.push(b); mine.push(b);
    }
  }
}
// how sharp the bots are: aim wobble and reaction time both scale with this (the host's choice counts online)
const MATCH_PAY = { easy: 0.5, normal: 1, hard: 1.6 };
const BOT_SKILL = { easy: [0.5, 0.12], normal: [0.72, 0.2], hard: [1.0, 0.2] };
function botSkill(b) { const [lo, span] = BOT_SKILL[settings.bots] || BOT_SKILL.normal; return lo + span * ((b.seed * 7919) % 100) / 100; }
function landed(p) { p.y = p.ry = p.vy = 0; p.fuel = 1; p.fuelT = 0; p.grounded = true; p.jet = p.jetWant = false; }
function placeTeams() {
  for (const team of ['blue', 'red']) {
    const list = S.players.filter(p => p.team === team).sort((a, b) => (a.isBot - b.isBot) || (a.id < b.id ? -1 : 1));
    const sz = team === 'blue' ? 1 : -1;
    list.forEach((p, i) => {
      p.x = p.rx = SLOTS[i % SLOTS.length]; p.z = p.rz = sz * (FIELD.hz - 2.5 - Math.floor(i / SLOTS.length) * 1.2);
      p.yaw = p.ryaw = team === 'blue' ? 0 : Math.PI; p.pitch = 0; p.crouch = false; p.vx = p.vz = 0; p.speed = 0; landed(p);
    });
  }
}
const lvOf = (p) => p === S.me ? myLevel() : p.isBot ? 1 + (p.seed % 17) : Math.max(1, Math.min(99, p.lv | 0)); // bots get a made up level
const rosterMsg = () => ({ t: 'roster', list: S.players.map(p => ({ id: p.id, name: p.name, team: p.team, bot: p.isBot ? 1 : 0, seed: p.seed, alive: p.alive ? 1 : 0, o: encode(p.outfit), lv: lvOf(p), gk: p.gk })), fill: S.fill, sc: S.scores, gm: S.gm, fp: settings.field, ts: S.size, ln: S.len });
function sendRoster() { if (S.online && S.host) S.net.broadcast(rosterMsg()); if (S.mode === 'lobby') { renderLobby(); for (const p of S.players) ensureAvatar(p); } }

// ---------------- rounds (the host runs these; everyone shows them) ----------------
// matches take turns on the two fields (the host picks, and everyone gets it with each round)
function nextField() { let last = ''; try { last = localStorage.getItem('pp_field') || ''; } catch (e) { /* private mode */ } const all = Object.keys(LAYOUTS); return all[(all.indexOf(last) + 1) % all.length]; } // the fields take turns
function setField(f) {
  if (!LAYOUTS[f]) return; S.field = f;
  if (park.setLayout(f, S.gm === 'zone')) { paint.clear(); clearNades(); } // hold the zone adds a little cover inside the ring
}
function startMatch() {
  targets.stop(); S.prac = null; homeTeams(); for (const p of S.players) p.home = p.team; // takeover: the teams everyone goes back to each round
  S.scores = { blue: 0, red: 0 }; S.round = 0; S.ended = false;
  const pick = LAYOUTS[settings.field] ? settings.field : '', f = pick || nextField(); setField(f); if (!pick) try { localStorage.setItem('pp_field', f); } catch (e) { /* private mode */ }
  startRound();
}
function startRound() {
  if (S.gm === 'take') for (const p of S.players) { p.team = p.home || p.team; p.home = p.team; p.flipTo = null; } // a fresh round: everyone back on their own team
  S.round++; hostRoster(); placeTeams();
  for (const p of S.players) p.alive = true;
  ['blue', 'red'].forEach(team => S.players.filter(p => p.team === team && p.isBot).forEach((b, i) => { b.brain.skill = botSkill(b); b.brain.reset([-1, 1, 0, -1, 1][i % 5]); }));
  if (S.online) { S.net.broadcast(rosterMsg()); S.net.broadcast({ t: 'round', r: S.round, f: S.field, sc: S.scores, sp: S.players.map(p => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3)]) }); }
  roundStartLocal();
}
function roundStartLocal() {
  slowStop();
  S.phase = 'countdown'; S.phaseT = 3.2; S.time = roundTime(); S.lastCount = 4; S.otShown = false; shields.clear();
  paint.clear(); puffs.clear(); bursts.clear(); S.spec = 0; S.firing = false; S.chain = 0; endKillCam();
  if (S.round <= 1) S.matchCoins = S.matchXp = 0; S.inRound = !!S.me; // coins only for rounds you were in from the start
  if (S.round <= 1) { requestAnimationFrame(showTips); if (!S.online && tipsWanted()) S.phaseT = 5; } else hideTips(); // first matches: a longer countdown to read the controls
  if (S.round <= 1) { S.statsDone = false; S.playT = 0; for (const p of S.players) { p.tags = p.outs = 0; p.outR = 0; } }
  if (S.me) S.me.outs0 = S.me.outs; if (S.me && S.gm === 'take' && S.round > 1) vm.setTeam(TEAM[S.me.team], S.me.outfit.gun); // takeover: your marker back in your own colors
  for (const p of S.players) { p.alive = true; p.backT = null; p.flipTo = null; p.shieldT = 0; p.nades = NADE.perRound; ensureAvatar(p); if (p.avatar) { p.avatar.setOut(false); p.avatar.clearSplats(); } }
  clearNades(); updateNadeHud();
  if (S.me) { S.me.crouch = false; $('crouchBtn').classList.remove('on'); }
  S.aiming = false; $('aimBtn').classList.remove('on');
  flag.reset(); flag.setShown(S.gm === 'flag'); S.flagNote = ''; zone.reset(); zone.setShown(S.gm === 'zone'); S.zoneSeen = null;
  const ft = S.round <= 1 && LAYOUTS[S.field] ? LAYOUTS[S.field].name + ' field' : ''; $('sub').textContent = ft; if (ft) setTimeout(() => { if ($('sub').textContent === ft) $('sub').textContent = ''; }, 3000); // which field, during the countdown
  S.specNote = ''; setSpec(''); banner(S.gm === 'rush' ? 'First to ' + rushGoal() + ' tags' : S.gm === 'take' && S.round <= 1 ? 'Tag them to win them over' : 'Round ' + S.round, S.gm === 'take' && S.round <= 1 ? 2 : 1.4); updateHud(true);
  $('goalTag').textContent = 'First to ' + rushGoal(); $('goalTag').classList.toggle('hidden', S.gm !== 'rush');
}
function onGo() { S.phase = 'play'; banner('Go!', 0.9); sfx.whistle(); if (tipsOn) { clearTimeout(tipsT); tipsT = setTimeout(hideTips, 2600); } }
// a quick guide to the controls for someone's first two matches, shown over the countdown
let tipsOn = false, tipsT = 0;
function tipsWanted() { return +(localStorage.getItem('pp_tips') || 0) < 2; }
function hideTips() { tipsOn = false; $('tips').classList.remove('show'); }
function showTips() {
  const n = +(localStorage.getItem('pp_tips') || 0); if (n >= 2 || !S.me) return;
  localStorage.setItem('pp_tips', String(n + 1));
  const el = $('tips'); el.textContent = '';
  const add = (html, x, y, tx, ty) => { const d = document.createElement('div'); d.className = 'tipL'; d.innerHTML = html; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.transform = 'translate(' + tx + '%,' + ty + '%)'; el.appendChild(d); };
  if (isTouch) {
    const r = (id) => $(id).getBoundingClientRect();
    const st = r('stick'), fi = r('fireBtn'), je = r('jetBtn'), cr = r('crouchBtn'), ai = r('aimBtn');
    const L = isTouch && settings.lefty, beside = (b, gap, html) => add(html, L ? b.right + gap : b.left - gap, b.top + b.height / 2, L ? 0 : -100, -50); // labels go on the open side of each button
    add('<b>Move</b> with your ' + (L ? 'right' : 'left') + ' thumb', st.left + st.width / 2, st.top - 12, L ? -70 : -30, -100);
    const nb = r('nadeBtn'); beside(nb, 26, '<b>Drag</b> on this side to aim'); // beside the top button, clear of the others
    add('<b>Hold</b> to shoot', fi.left + fi.width / 2, fi.top + fi.height / 2, -50, -50); // right on the button: the buttons around it leave no room beside it
    beside(je, 10, '<b>Hold</b> to fly');
    beside(cr, 10, 'Crouch');
    add('Zoom', ai.left + ai.width / 2, ai.top - 10, -50, -100);
    add('Grenade', nb.left + nb.width / 2, nb.top - 10, -50, -100);
  } else {
    const card = document.createElement('div'); card.className = 'tipCard';
    for (const [k, v] of [['WASD', 'move'], ['Shift', 'sprint'], ['Mouse', 'aim'], ['Click', 'shoot'], ['Right click', 'zoom'], ['Space', 'jetpack'], ['C', 'crouch'], ['G', 'paint grenade'], ['Esc', 'pause and scores']]) { const a = document.createElement('b'); a.textContent = k; const b = document.createElement('span'); b.textContent = v; card.append(a, b); }
    el.appendChild(card);
  }
  tipsOn = true; el.classList.add('show'); clearTimeout(tipsT); tipsT = setTimeout(hideTips, 9000);
}
const matchOver = (w) => S.gm === 'rush' || (!!w && S.scores[w] >= winRounds()); // tag rush is one long round
function endRound(w, by, how = '') { // by: whoever hung the flag, in center flag; how: 'zone' when a team filled its zone meter, 'rush' when a team reached the tag goal, 'take' in takeover
  if (w && how !== 'rush') S.scores[w]++;
  if (S.online) S.net.broadcast({ t: 'end', w, sc: S.scores, by: by ? by.id : undefined, z: how === 'zone' ? 1 : undefined, k: how === 'rush' ? 1 : undefined, tk: how === 'take' ? 1 : undefined });
  if (matchOver(w)) setTimeout(() => { for (const t of ['blue', 'red']) { const B = S.players.filter(o => o.isBot && o.team === t); botSay(B[Math.random() * B.length | 0], 5, 0.8, true); } }, 1100 + Math.random() * 500);
  roundEndLocal(w, by, how);
  if (matchOver(w)) S.phaseT = 1.8; // that was the match: on to the celebration
}
function roundEndLocal(w, by, how = '') {
  S.phase = 'roundEnd'; S.phaseT = 4.5; S.firing = false; sfx.whistle(true);
  if (by || T - (S.lastTagT ?? -9) < 0.6) slowMo(); // the tag (or the flag hang) that decided it plays out in slow motion
  const mine = S.me && w === S.me.team;
  if (by && by === S.me) { earn(PAY.flag); gainXp(XP.flag); ch.event('capture'); wallet.addStat('f'); }
  if (how === 'zone') { zone.p[w] = 1; if (mine && inZone(S.me)) { earn(PAY.flag); gainXp(XP.flag); ch.event('zoneWin'); wallet.addStat('z'); } } // standing in it when it filled
  if (S.inRound && mine && S.me) wallet.addStat('r');
  if (S.inRound) { S.inRound = false; earn(PAY.played + (mine ? PAY.round : 0)); gainXp(XP.played + (mine ? XP.round : 0)); if (mine && (S.gm === 'rush' ? !S.me.outs : S.gm === 'take' ? S.me.outs === S.me.outs0 : S.me.alive)) ch.event('cleanRound'); }
  if (by) flag.drop(ringOf(enemyOf(by.team)).x, 0, ringOf(enemyOf(by.team)).z); // planted in the ring
  const all = how === 'take' && w && S.players.every(p => sideOf(p) === w);
  banner(!w ? 'Draw' : how === 'take' ? (all ? (mine ? 'Takeover! Round won' : TEAM[w].name + ' took over') : (mine ? 'Time! Your team is bigger' : 'Time! ' + TEAM[w].name + ' is bigger')) : how === 'rush' ? (mine ? 'Your team got there first!' : TEAM[w].name + ' team got there first') : how === 'zone' ? (mine ? 'Zone held! Round won' : TEAM[w].name + ' held the zone') : by ? (by === S.me ? 'You hung the flag!' : mine ? 'Flag hung! Round won' : TEAM[w].name + ' hung the flag') : mine ? 'Round won' : TEAM[w].name + ' team wins the round', 3.5);
  $('sub').textContent = TEAM.blue.name + ' ' + S.scores.blue + '  :  ' + S.scores.red + ' ' + TEAM.red.name; updateHud(true);
}
// slow motion: the game runs at a quarter speed for a second, then eases back. Only the timing here changes,
// so online everyone simply sees the same moment slowed down on their own screen
const SLOW = { hold: 1.0, ease: 0.7, k: 0.25 };
function slowMo() { S.slowT = SLOW.hold + SLOW.ease; S.slowOut = false; sfx.slowmo(true); }
function slowStop() { if (S.slowT > 0) { S.slowT = 0; S.slowOut = false; sfx.slowmo(false); } }
function slowScale(dt) {
  if (!(S.slowT > 0)) return 1;
  S.slowT -= dt; if (S.slowT <= SLOW.ease + 0.05 && !S.slowOut) { S.slowOut = true; sfx.slowmo(false); }
  if (S.slowT <= 0) { S.slowT = 0; S.slowOut = false; return 1; }
  const u = Math.min(1, S.slowT / SLOW.ease); // 1 at the start of the ease back, 0 at the end
  return SLOW.k + (1 - SLOW.k) * (1 - u * u);
}
function endMatch() {
  const w = S.scores.blue > S.scores.red ? 'blue' : 'red';
  if (S.gm === 'take') { homeTeams(); if (S.online) S.net.broadcast(rosterMsg()); } // takeover: the result is for the team you started on
  if (S.online) S.net.broadcast({ t: 'match', w, sc: S.scores });
  matchEndLocal(w);
}
function matchEndLocal(w) {
  S.phase = 'matchEnd'; S.ended = true; S.firing = false; document.exitPointerLock?.();
  const won = S.me && S.me.team === w;
  if (won) earn(Math.round(PAY.match * len().pay * (S.online ? 1 : MATCH_PAY[settings.bots] || 1))); // harder bots and longer matches pay more
  const bonus = won && claimDaily(); if (bonus) earn(PAY.daily);
  if (S.me && S.matchXp) gainXp(XP.match + (won ? XP.win : 0)); // only for a match you played in
  const best = recordMatch(won); checkAwards(); // before the coin line, so challenge and award coins are counted in it
  $('endTitle').textContent = won ? 'Victory' : 'Defeat';
  $('endCoins').classList.toggle('hidden', !S.matchCoins); $('endCoins').querySelector('em').textContent = '+' + (S.matchCoins || 0) + ' coins' + (bonus ? ', daily bonus' : '');
  $('endXpTxt').textContent = S.matchXp ? '+' + S.matchXp + ' XP' : ''; $('endXp').classList.toggle('hidden', !S.me); renderLevel();
  $('endSub').textContent = 'Blue ' + S.scores.blue + '  :  ' + S.scores.red + ' Red';
  $('againBtn').textContent = S.online ? 'Back to lobby' : 'Play again';
  $('againBtn').classList.toggle('hidden', S.online && !S.host);
  $('menuBtn').textContent = S.online ? 'Leave' : 'Main menu';
  renderBoard($('endBoard')); showRecord(best);
  $('shareBtn').classList.toggle('hidden', !S.me);
  $('endShopBtn').classList.toggle('hidden', S.online); // spend what you just won (solo games; online, the host's lobby comes next)
  $('feed').textContent = ''; $('sub').textContent = ''; setSpec('');
  startCele(w, won);
}
// the end of a match: the camera swings out to circle the winners while they hop on their jetpacks and
// paint fireworks burst in their color, then the results slide in. A tap, click or button skips ahead
const CELE_SECS = 3.4;
function startCele(w, won) {
  endKillCam(); toggleTalk(false);
  const team = S.players.filter(o => o.team === w), live = team.filter(o => o.alive);
  const hero = [...(live.length ? live : team)].sort(rank)[0] || S.me;
  S.cele = { w, t: 0, hero, a0: (hero ? hero.ryaw : 0) + Math.PI * 0.85, fw: 0.25, n: 0, shown: false };
  $('hud').classList.add('cine'); $('touch').classList.add('hidden'); celeAvatar(true);
  banner(S.me ? (won ? 'Victory!' : 'Defeat') : TEAM[w].name + ' team wins!', CELE_SECS - 0.4);
  $('sub').textContent = TEAM.blue.name + ' ' + S.scores.blue + '  :  ' + S.scores.red + ' ' + TEAM.red.name;
}
function celeShow() { const C = S.cele; if (!C || C.shown) return false; C.shown = true; $('sub').textContent = ''; banner('', 0.01); show('end'); return true; }
function celeSkip() { return S.mode === 'game' && S.phase === 'matchEnd' && !!S.cele && !S.cele.shown && celeShow(); }
function endCele() { S.cele = null; $('hud').classList.remove('cine'); celeAvatar(false); }
// you have no body of your own in first person: for the celebration you get one, so the camera can show you too
function celeAvatar(on) {
  const P = S.me; if (!P) return;
  if (on && !P.avatar) {
    P.avatar = new Avatar({ name: P.name, team: TEAM[P.team], seed: P.seed, outfit: fitOf(P) }, settings.quality);
    P.avatar.setOut(!P.alive); P.avatar.group.visible = P.alive;
    P.rx = P.x; P.rz = P.z; P.ry = P.y; P.ryaw = P.yaw; scene.add(P.avatar.group); tagScene.add(P.avatar.label);
  } else if (!on && P.avatar) { P.avatar.dispose(); P.avatar = null; }
}
const celeP = new THREE.Vector3(), celeC = new THREE.Color(), celeW = new THREE.Color(0xffffff);
function updateCele(dt) {
  const C = S.cele; if (!C || S.mode !== 'game' || S.phase !== 'matchEnd') return;
  C.t += dt; if (!C.shown && C.t >= CELE_SECS) celeShow();
  // fireworks: quick at first, then now and then behind the results, for a while
  C.fw -= dt; if (C.fw > 0 || C.t > 14) return;
  C.fw = C.t < CELE_SECS ? 0.38 + Math.random() * 0.22 : 1.1 + Math.random() * 0.8; C.n++;
  // somewhere behind the winners as the camera sees them, up in the sky over the field
  const H = C.hero, hx = H ? H.rx : 0, hz = H ? H.rz : 0; let bx = hx - camera.position.x, bz = hz - camera.position.z; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
  const back = 5 + Math.random() * 8, side = (Math.random() - 0.5) * 12;
  celeP.set(hx + bx * back - bz * side, 4.8 + Math.random() * 3.2, hz + bz * back + bx * side);
  celeC.setHex(TEAM[C.w].paint); const alt = C.n % 3 === 0 ? celeW : celeC;
  for (let i = 0; i < 22; i++) { // a ball of paint clouds flying out
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = 6 + Math.random() * 2.2;
    puffs.emit(celeP, Math.cos(th) * s * sp, u * sp * 0.8, Math.sin(th) * s * sp, 0.5, 1.2, i % 4 === 0 ? alt : celeC);
  }
  puffs.emit(celeP, 0, 0, 0, 0.9, 0.3, celeW); // the flash in the middle
  if (C.t < CELE_SECS + 1) sfx.firework(camera.position.distanceTo(celeP));
}
function celeCamera(dt) {
  const C = S.cele, H = C.hero; if (!H) return false;
  const ang = C.a0 + C.t * 0.24, R = 4.9;
  specA.set(H.rx, H.ry + 1.4, H.rz); tmpV.set(H.rx + Math.sin(ang) * R, H.ry + 1.7, H.rz + Math.cos(ang) * R); // a low camera, looking up a little: a hero shot
  specD.subVectors(tmpV, specA); const len = specD.length(); specD.divideScalar(len); ray.set(specA, specD); ray.far = len + 0.3;
  const hit = ray.intersectObjects(park.hitMeshes, false)[0];
  if (hit) { const k = Math.max(1.2, hit.distance - 0.35); tmpV.copy(specA).addScaledVector(specD, k); tmpV.y += 0.9 * (1 - k / len); } // a bunker in the way: slide in and rise over it
  if (C.t < 0.06) camera.position.copy(tmpV); else camera.position.lerp(tmpV, Math.min(1, dt * 4));
  camera.lookAt(H.rx, H.ry + 2.35, H.rz); // the winner sits low in the frame, with the sky (and the fireworks) above
  return true;
}
// your record across matches: kept with your coins, so it follows your Google account when sign in is on
// counts the match once: your record, then the daily challenges it moved along
function recordMatch(won) {
  if (!S.me || S.statsDone) return false;
  S.statsDone = true; const me = S.me, best = wallet.addMatch(won, me.tags || 0, S.gm, S.playT || 0);
  ch.event('match');
  if (won) ch.event('win');
  if (won && !S.online && settings.bots === 'hard') ch.event('hardWin');
  if (mvpOf() === me) ch.event('mvp');
  if ((me.tags || 0) >= 3) ch.event('bigMatch');
  return best;
}
function showRecord(best) {
  const rec = wallet.record, el = $('endRec'); el.textContent = '';
  if (best) { const b = document.createElement('b'); b.textContent = 'New best: ' + rec.best + ' tags. '; el.appendChild(b); }
  el.append('Record: ' + rec.w + (rec.w === 1 ? ' win' : ' wins') + ' in ' + rec.m + (rec.m === 1 ? ' match' : ' matches') + ', ' + rec.t + (rec.t === 1 ? ' tag' : ' tags') + ' total.');
}
function hostPhases(dt) {
  if (S.gm === 'practice') { pracPhases(dt); return; }
  if (S.phase === 'countdown') { S.phaseT -= dt; countdownTick(); if (S.phaseT <= 0) { if (S.online) S.net.broadcast({ t: 'go' }); onGo(); if (S.gm === 'flag' || S.gm === 'zone') { const B = S.players.filter(o => o.isBot); botSay(B[Math.random() * B.length | 0], 2, 0.45); } } }
  else if (S.phase === 'play') {
    S.time -= dt;
    for (const p of S.players) if (p.brain && p.alive) p.brain.update(dt);
    botWatch(dt);
    if (S.gm === 'flag' && flagTick()) return;
    if (S.gm === 'zone') { const zw = zone.tick(dt, S.players); if (zw) { endRound(zw, null, 'zone'); return; } }
    if (S.gm === 'rush') { rushHost(dt); return; }
    if (S.gm === 'take') { takeHost(dt); return; }
    const b = aliveOn('blue'), r = aliveOn('red');
    if (b === 0 || r === 0 || S.time <= 0) {
      let w = b > r ? 'blue' : r > b ? 'red' : null;
      if (S.gm === 'zone' && b && r && Math.abs(zone.p.blue - zone.p.red) > 0.01) w = zone.p.blue > zone.p.red ? 'blue' : 'red'; // out of time: whoever held the zone longer
      endRound(w);
    }
  } else if (S.phase === 'roundEnd') {
    S.phaseT -= dt;
    if (S.phaseT <= 0) { if (S.gm === 'rush' || S.scores.blue >= winRounds() || S.scores.red >= winRounds()) endMatch(); else startRound(); }
  }
}
// ---------------- tag rush (the host brings people back; everyone shows it) ----------------
function rushHost(dt) {
  for (const p of S.players) if (!p.alive && (p.team === 'blue' || p.team === 'red')) { if (p.backT == null) p.backT = 2; p.backT -= dt; if (p.backT <= 0) respawn(p); } // someone who just joined comes in too
  const sb = S.scores.blue, sr = S.scores.red;
  if (sb >= rushGoal() || sr >= rushGoal() || (S.time <= 0 && sb !== sr)) endRound(sb > sr ? 'blue' : 'red', null, 'rush');
}
// ---------------- takeover (the host brings tagged players back on the team that tagged them) ----------------
function takeHost(dt) {
  for (const p of S.players) if (!p.alive && (p.team === 'blue' || p.team === 'red')) { if (p.backT == null) p.backT = 2; p.backT -= dt; if (p.backT <= 0) respawn(p, p.flipTo); } // someone who just joined comes in too
  const b = S.players.filter(p => sideOf(p) === 'blue').length, r = S.players.filter(p => sideOf(p) === 'red').length;
  if (b === 0 || r === 0 || S.time <= 0) endRound(b > r ? 'blue' : r > b ? 'red' : null, null, 'take');
}
// after a takeover match (or leaving one), everyone goes back to the team they started on
function homeTeams() {
  for (const p of S.players) { if (p.home && p.home !== p.team) { p.team = p.home; if (p === S.me) vm.setTeam(TEAM[p.team], p.outfit.gun); else if (S.mode === 'game') ensureAvatar(p); } p.home = null; p.flipTo = null; }
}
// ---------------- target practice: a minute against pop up targets, on your own ----------------
const pracBest = () => Math.max(wallet.record.pb || 0, +(localStorage.getItem('pp_pbest') || 0) || 0); // kept with your career, and so in your cloud save
function startPractice() {
  sfx.unlock(); goFullscreen(); endCele(); slowStop();
  for (const p of S.players) p.avatar?.dispose();
  S.online = false; S.host = true; S.myId = 'h'; S.players = []; S.fill = false; S.gm = 'practice'; S.size = settings.size; S.len = settings.len;
  S.me = makePlayer('h', myName(), 'blue', false); S.me.outfit = { ...wallet.eq }; S.me.gk = settings.gk; S.players.push(S.me);
  enterGame(); lockPointer();
  S.scores = { blue: 0, red: 0 }; S.round = 1; S.ended = false;
  setField(LAYOUTS[settings.field] ? settings.field : 'classic'); placeTeams();
  S.phase = 'countdown'; S.phaseT = 3.2; S.time = PRAC.time; S.lastCount = 4; shields.clear();
  paint.clear(); puffs.clear(); bursts.clear(); clearNades(); S.spec = 0; S.firing = false; S.chain = 0; endKillCam(); hideTips();
  S.matchCoins = S.matchXp = 0; S.inRound = false; S.statsDone = true; S.playT = 0;
  const P = S.me; P.alive = true; P.backT = null; P.shieldT = 0; P.nades = NADE.perRound; P.tags = P.outs = 0; P.crouch = false; ensureAvatar(P);
  updateNadeHud(); $('crouchBtn').classList.remove('on'); S.aiming = false; $('aimBtn').classList.remove('on');
  flag.reset(); flag.setShown(false); zone.reset(); zone.setShown(false); S.flagNote = ''; S.zoneSeen = null; $('goalTag').classList.add('hidden');
  S.prac = { score: 0, hits: 0, shown: 0, bulls: 0, shots: 0, best: pracBest() };
  targets.start(); S.specNote = ''; setSpec('');
  banner('Target practice', 1.6); const note = 'Hit as many targets as you can in a minute'; $('sub').textContent = note; setTimeout(() => { if ($('sub').textContent === note) $('sub').textContent = ''; }, 3200);
  updateHud(true);
}
function pracPhases(dt) {
  if (S.phase === 'countdown') { S.phaseT -= dt; countdownTick(); if (S.phaseT <= 0) onGo(); return; }
  if (S.phase !== 'play' || !S.me) return;
  S.time -= dt; S.playT = (S.playT || 0) + dt;
  for (const t of targets.update(dt, S.me, { x: S.me.x, y: eyeY(S.me), z: S.me.z })) { S.prac.shown++; sfx.knock(Math.hypot(t.x - S.me.x, t.z - S.me.z)); }
  if (S.time <= 0) pracEnd();
}
function pracHit(r, point) {
  const R = S.prac; R.score += r.pts; R.hits++; if (r.bull) R.bulls++;
  sfx.ding(r.bull); buzz(r.bull ? 25 : 12); comicPop(point, 'blue', r.bull ? 'BULLSEYE!' : '+' + r.pts); updateHud(true);
}
function pracEnd() {
  const R = S.prac; S.phase = 'matchEnd'; S.ended = true; S.firing = false; S.time = 0; document.exitPointerLock?.(); targets.stop(); sfx.whistle(true);
  const best = R.score > R.best; if (best) localStorage.setItem('pp_pbest', String(R.score));
  wallet.addStat('pr'); wallet.addStat('ph', R.hits); wallet.addStat('pu', R.bulls); wallet.maxStat('pb', R.score);
  earn(Math.min(20, Math.floor(R.score / 20))); if (R.hits) gainXp(Math.min(40, R.hits * 2)); // a little for practicing, well under what a match pays
  if (R.bulls) ch.event('pracBull', R.bulls); if (R.score >= 200) ch.event('prac200');
  checkAwards(); // before the coin line, so challenge and award coins are counted in it
  banner('Time!', 1.2); updateHud(true);
  setTimeout(() => { if (S.mode === 'game' && S.gm === 'practice' && S.ended && S.prac === R) pracResults(R, best); }, 1300);
}
function pracResults(R, best) {
  const acc = R.shots ? Math.round(R.hits / R.shots * 100) : 0;
  $('endTitle').textContent = best ? 'New best!' : 'Time!';
  $('endSub').textContent = R.score + ' points';
  const box = document.createElement('div'); box.className = 'pracStats';
  for (const [b, t] of [[R.hits + ' of ' + R.shown, 'Targets'], [String(R.bulls), 'Bullseyes'], [acc + '%', 'Accuracy'], [String(Math.max(R.best, R.score)), 'Best']]) {
    const c = document.createElement('div'); const bb = document.createElement('b'); bb.textContent = b; const sp = document.createElement('span'); sp.textContent = t; c.append(bb, sp); box.appendChild(c);
  }
  $('endBoard').textContent = ''; $('endBoard').appendChild(box);
  $('endRec').textContent = best ? (R.best ? 'Up from ' + R.best + '.' : 'Your first score. Now beat it.') : R.score === R.best && R.best ? 'You matched your best.' : 'Beat ' + R.best + ' for a new best.';
  $('endCoins').classList.toggle('hidden', !S.matchCoins); $('endCoins').querySelector('em').textContent = '+' + (S.matchCoins || 0) + ' coins';
  $('endXpTxt').textContent = S.matchXp ? '+' + S.matchXp + ' XP' : ''; $('endXp').classList.toggle('hidden', !S.matchXp); renderLevel();
  $('againBtn').textContent = 'Go again'; $('againBtn').classList.remove('hidden'); $('menuBtn').textContent = 'Main menu'; $('endShopBtn').classList.remove('hidden');
  $('feed').textContent = ''; $('sub').textContent = ''; setSpec(''); $('touch').classList.add('hidden'); $('shareBtn').classList.remove('hidden');
  show('end');
}
// back at your own end, at the spot furthest from the other team (and never on top of a teammate)
function spawnSpot(P) {
  const sz = P.team === 'blue' ? 1 : -1, z = sz * (FIELD.hz - 2.5), foes = S.players.filter(o => o.alive && o.team !== P.team), mates = S.players.filter(o => o.alive && o !== P && o.team === P.team);
  let bx = 0, bs = -1e9;
  for (const x of SLOTS) {
    let near = 30; for (const o of foes) near = Math.min(near, Math.hypot(o.x - x, o.z - z));
    const sc = near + Math.random() * 2 - (mates.some(o => Math.hypot(o.x - x, o.z - z) < 1.3) ? 40 : 0);
    if (sc > bs) { bs = sc; bx = x; }
  }
  const q = { x: bx, z }; park.collide(q, 0.36);
  return [+q.x.toFixed(2), +q.z.toFixed(2), P.team === 'blue' ? 0 : +Math.PI.toFixed(3)];
}
function respawn(P, team) {
  const was = P.team; if (team) P.team = team; const [x, z, yaw] = spawnSpot(P), life = (P.life || 0) + 1; P.team = was; // takeover: they come in at their new team's end
  if (S.online) S.net.broadcast({ t: 'rs', id: P.id, x, z, yaw, l: life, tm: team && team !== was ? team : undefined });
  respawnLocal(P, x, z, yaw, life, team);
  if (P.brain) { P.brain.skill = botSkill(P); P.brain.reset([-1, 0, 1][Math.random() * 3 | 0]); }
}
function respawnLocal(P, x, z, yaw, life, team) {
  if (!P) return;
  const flip = (team === 'blue' || team === 'red') && team !== P.team; P.flipTo = null;
  if (flip) { P.team = team; if (P === S.me) vm.setTeam(TEAM[team], P.outfit.gun); else ensureAvatar(P); } // takeover: on the other team now, in its colors
  P.life = life; P.alive = true; P.backT = null; P.shieldT = RUSH.shield; P.lastSt = null;
  P.x = P.rx = x; P.z = P.rz = z; P.yaw = P.ryaw = yaw; P.pitch = 0; P.crouch = false; P.vx = P.vz = 0; P.speed = 0; landed(P); P.nades = NADE.perRound;
  if (P.avatar) { P.avatar.setOut(false); P.avatar.clearSplats(); }
  if (P === S.me) { endKillCam(); S.spec = 0; S.specNote = ''; S.eye = 1.62; updateNadeHud(); banner(flip ? "You're on " + TEAM[team].name + ' now!' : 'Back in!', flip ? 1.4 : 0.9); buzz(25); }
  if (flip) for (const o of S.players) if (o.brain && o.brain.enemy === P) o.brain.enemy = null; // bots stop chasing a new teammate
  updateHud(true);
}
// tag rush: a soft glow around the edge of the screen while your own bubble is up
let sfxShown = -1;
let slowShown = 0;
function slowFx() { // a soft dark vignette while the moment plays out in slow motion
  const v = S.slowT > 0 ? Math.round(Math.min(1, S.slowT / SLOW.ease) * 20) / 20 : 0;
  if (v !== slowShown) { slowShown = v; $('slowFx').style.opacity = v; }
}
function shieldFx() {
  const me = S.me, v = S.mode === 'game' && me && me.alive && me.shieldT > 0 ? Math.round(Math.min(1, me.shieldT / 0.6) * 20) / 20 : 0;
  if (v === sfxShown) return; const el = $('shieldFx');
  if (sfxShown <= 0 && v > 0) el.style.setProperty('--sc', me.team === 'red' ? 'rgba(255,110,95,0.5)' : 'rgba(90,155,255,0.55)');
  sfxShown = v; el.style.opacity = v;
}
// tag rush, while you are out: how long until you are back
const backNote = () => { const me = S.me; return backMode() && me && !me.alive && S.phase === 'play' && me.backT != null ? (me.flipTo ? 'On ' + TEAM[me.flipTo].name + ' in ' : 'Back in ') + Math.max(1, Math.ceil(me.backT)) : ''; };
// ---------------- center flag (the host decides who has it; everyone shows it) ----------------
function flagEvent(e, P, x = 0, y = 0, z = 0) {
  if (S.online) S.net.broadcast({ t: 'fl', e, id: P ? P.id : '', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
  flagLocal(e, P, x, y, z);
  if (e === 'take' && P && P.isBot) botSay(P, 1, 0.7); // took the flag: cover me
}
function flagLocal(e, P, x, y, z) {
  if (e === 'take' && P) {
    flag.take(P);
    if (P === S.me) { banner('You have the flag!', 1.6); buzz(40); $('jetBtn').classList.add('off'); }
    sfx.flag(!S.me || P.team === S.me.team); S.flagNote = '';
  } else if (e === 'drop') { if (flag.holder === S.me) $('jetBtn').classList.remove('off'); flag.drop(x, y, z); }
}
// returns true when the round just ended
function flagTick() {
  const H = flag.holder;
  if (H) {
    if (!H.alive || !S.players.includes(H)) { const y = park.floorAt(H.x, H.z, H.y || 0, 0.1); flagEvent('drop', H, H.x, y, H.z); return false; }
    const r = ringOf(enemyOf(H.team));
    if (Math.hypot(H.x - r.x, H.z - r.z) < RING_R + 0.2 && (H.y || 0) < 1.2) { endRound(H.team, H); return true; }
    return false;
  }
  let best = null, bd = flag.reach();
  for (const P of S.players) {
    if (!P.alive || (P.team !== 'blue' && P.team !== 'red') || Math.abs((P.y || 0) - flag.y) > 1.7) continue;
    const d = Math.hypot(P.x - flag.x, P.z - flag.z); if (d < bd) { bd = d; best = P; }
  }
  if (best) flagEvent('take', best);
  return false;
}
function countdownTick() {
  const n = Math.ceil(S.phaseT - 0.2);
  if (n < S.lastCount && n >= 1 && n <= 3) { S.lastCount = n; banner(String(n), 0.8); sfx.beep(false); }
}

// ---------------- paint and hits ----------------
const qa = new THREE.Vector3(), qb = new THREE.Vector3();
function segSeg(p1, q1, p2, q2) { // closest approach between two segments: squared distance and where along the first
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z, d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z, rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz;
  const cl = (v) => Math.max(0, Math.min(1, v)); let s, t;
  if (a < 1e-9) { s = 0; t = cl(f / e); }
  else { const c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b; s = den > 1e-9 ? cl((b * f - c * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); } }
  const cx = p1.x + d1x * s - (p2.x + d2x * t), cy = p1.y + d1y * s - (p2.y + d2y * t), cz = p1.z + d1z * s - (p2.z + d2z * t);
  return { d2: cx * cx + cy * cy + cz * cz, s };
}
function hitPlayer(ball, p0, p1) {
  nearMiss(ball, p0, p1);
  let best = null; const len = p0.distanceTo(p1), R = 0.27 + BALL.radius;
  for (const P of S.players) {
    if (!P.alive || P.id === ball.owner || P.shieldT > 0) continue; // tag rush: just back in, inside the bubble
    const x = ball.auth ? P.x : P.rx, z = ball.auth ? P.z : P.rz, y = ball.auth ? P.y : P.ry;
    // quick reject against the whole step, not just where it ends: on a slow frame one step can be several meters long
    if (x < Math.min(p0.x, p1.x) - 1 || x > Math.max(p0.x, p1.x) + 1 || z < Math.min(p0.z, p1.z) - 1 || z > Math.max(p0.z, p1.z) + 1) continue;
    qa.set(x, y + 0.25, z); qb.set(x, y + (P.crouch ? 1.32 : 1.8) - 0.22, z);
    const r = segSeg(p0, p1, qa, qb);
    if (r.d2 < R * R && (!best || r.s * len < best.dist)) { const pt = p0.clone().lerp(p1, r.s); best = { player: P, dist: r.s * len, point: pt, normal: new THREE.Vector3(pt.x - x, 0, pt.z - z).normalize() }; }
  }
  return best;
}
// paint flying close past you: a whizz, and a red arc around the crosshair that points back at whoever fired it
const whizzes = [];
function nearMiss(ball, p0, p1) {
  const me = S.me; if (!me || !me.alive || ball.whiz || ball.team === me.team || S.mode !== 'game') return;
  qa.set(me.x, (me.y || 0) + 0.3, me.z); qb.set(me.x, eyeY(me) + 0.15, me.z);
  if (segSeg(p0, p1, qa, qb).d2 > 1.25 * 1.25) return;
  ball.whiz = true; const K = byId(ball.owner); if (!K) return;
  sfx.whiz(); let w = whizzes.find(o => o.K === K);
  if (!w) { if (whizzes.length >= 4) { whizzes[0].el.remove(); whizzes.shift(); } const el = document.createElement('div'); el.className = 'whiz'; $('hud').appendChild(el); w = { K, el }; whizzes.push(w); }
  w.t = 1.3; w.x = K.rx ?? K.x; w.z = K.rz ?? K.z;
}
function updateWhiz(dt) {
  const me = S.me;
  for (let i = whizzes.length - 1; i >= 0; i--) {
    const w = whizzes[i]; w.t -= dt;
    if (w.t <= 0 || !me || !me.alive || S.mode !== 'game') { w.el.remove(); whizzes.splice(i, 1); continue; }
    const dx = w.x - me.x, dz = w.z - me.z, a = Math.atan2(dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw), -dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw));
    w.el.style.transform = 'rotate(' + a.toFixed(3) + 'rad)'; w.el.style.opacity = Math.min(1, w.t * 1.6).toFixed(2);
  }
}
function onPaint(kind, ball, hit) {
  const d = camera.position.distanceTo(hit.point);
  if (kind === 'splat') {
    const tg = hit.obj && hit.obj.userData.target;
    if (tg && S.gm === 'practice' && S.prac && ball.owner === S.myId) { const r = targets.hit(tg, hit.point, ball.color); if (r) pracHit(r, hit.point); return; }
    if (d < 30) sfx.splat(d); return;
  }
  const P = hit.player;
  if (ball.auth && P.team !== ball.team) eliminate(P, ball.owner, hit.point);
  else paint.burst(hit.point, hit.normal, ball.color, 6);
}
function eliminate(P, killerId, point, how = '') { // how: 'g' when a paint grenade did it
  if (!P.alive || S.phase !== 'play' || P.shieldT > 0) return;
  if (S.gm === 'rush') { const K = byId(killerId); if (K && K.team !== P.team && S.scores[K.team] !== undefined) S.scores[K.team]++; }
  if (S.online) S.net.broadcast({ t: 'out', id: P.id, by: killerId, sc: S.gm === 'rush' ? S.scores : undefined, p: [+point.x.toFixed(2), +point.y.toFixed(2), +point.z.toFixed(2)], w: how === 'g' ? 1 : undefined });
  outLocal(P, byId(killerId), point, how);
  const K = byId(killerId); if (!K || K.team === P.team) return;
  const now = performance.now(); K.lastTagT = now;
  const saved = S.players.find(o => o.isBot && o.alive && o !== K && o.team === K.team && o.brain && o.brain.enemy === P);
  if (saved) saved.savedT = now;
  setTimeout(() => {
    if (saved && botSay(saved, 4, 0.4)) return; // it was shooting at me: thanks
    if (!K.isBot) { const B = S.players.filter(o => o.isBot && o.alive && o.team === K.team && near2(o, K) < 22)[0]; if (botSay(B, 0, 0.3)) return; }
    if (!K.isBot && P.isBot) botSay(P, 0, 0.12); // a good sport
  }, 500 + Math.random() * 500);
}
function outLocal(P, K, point, how = '') {
  if (!P) return; P.alive = false; P.crouch = false; P.speed = 0; P.jet = P.jetWant = false; P.shieldT = 0; S.lastTagT = T;
  const life = S.round * 1000 + (P.life || 0); if (S.gm === 'rush' && P.backT == null) P.backT = RUSH.back;
  if (S.gm === 'take' && P.backT == null) { P.backT = TAKE_BACK; if (K && K.team !== P.team) P.flipTo = K.team; } // takeover: back in soon, on the tagger's team
  if (P.outR !== life) { P.outR = life; P.outs++; P.credited = false; if (P === S.me) wallet.addStat('o'); } // a late snapshot and the tag itself both land here; count it once
  if (K && K !== P && !P.credited) { P.credited = true; K.tags++; }
  if (S.paused) renderBoard($('pauseBoard'));
  const col = K ? TEAM[K.team].paint : 0xffffff;
  if (point) paint.burst(point, new THREE.Vector3(0, 1, 0), new THREE.Color(col), 10);
  const popped = K && K !== P && K.team !== P.team && point && K.outfit ? bursts.pop(K.outfit.pop, point, TEAM[K.team].paintCss, camera) : null; // the tagger's burst, for everyone to see
  if (P.avatar) { P.avatar.setOut(true); if (point) P.avatar.addSplat(point, col, paint.splatMat); }
  addFeed(K, P);
  if (P === S.me) { S.chain = 0; startKillCam(K, how); updateNadeHud(); sfx.tagged(); buzz([70, 50, 110]); banner(S.gm === 'rush' ? 'Tagged!' : S.gm === 'take' ? (P.flipTo ? 'Tagged! Joining ' + TEAM[P.flipTo].name : 'Tagged!') : "You're out", backMode() ? 1.3 : 2.2); gogglesSplat(K ? TEAM[K.team].paintCss : '#ffffff'); S.aiming = false; $('aimBtn').classList.remove('on'); S.firing = false; $('fireBtn').classList.remove('down'); flashTag(col); }
  else if (K && K === S.me) { earn(PAY.tag); gainXp(XP.tag + (how === 'g' ? XP.nade : 0)); ch.event('tag'); if (S.gm === 'rush') ch.event('rushTag'); if (S.gm === 'take' && P.flipTo) ch.event('takeTag'); if (how === 'g') { ch.event('nadeTag'); wallet.addStat('g'); } if (!K.grounded && K.y > 0.5) { ch.event('airTag'); wallet.addStat('a'); } if (K.crouch) ch.event('crouchTag'); sfx.hitConfirm(); buzz(28); chainTag(); $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 300); if (point && !popped) comicPop(point, K.team); }
  else if (point) sfx.splat(camera.position.distanceTo(point));
  updateHud(true);
}
// tags close together (each within 4 seconds of the last) build a chain: Double tag!, Triple tag! and on up
const CHAIN = ['', '', 'Double tag!', 'Triple tag!', 'Quad tag!', 'Unstoppable!'];
function chainTag() {
  const now = performance.now(); S.chain = now - (S.chainT || 0) < 4000 ? (S.chain || 0) + 1 : 1; S.chainT = now;
  if (S.chain < 2) return;
  wallet.maxStat('c', Math.min(S.chain, CHAIN.length - 1));
  const el = $('streak'), w = document.createElement('b'); w.textContent = CHAIN[Math.min(S.chain, CHAIN.length - 1)]; if (S.chain >= 4) w.className = 'big';
  el.textContent = ''; el.appendChild(w); setTimeout(() => { if (w.parentNode === el) w.remove(); }, 1400);
  setTimeout(() => sfx.streak(S.chain), 60); buzz([20, 40, 30]);
}
const POPS = ['SPLAT!', 'TAGGED!', 'GOTCHA!', 'SPLAT!', 'BAM!'];
function comicPop(point, team, word) {
  const v = point.clone(); v.y += 0.35; v.project(camera); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
  const el = document.createElement('div'); el.className = 'pop'; el.style.color = TEAM[team].paintCss; // the word is your paint color
  el.textContent = word || POPS[Math.random() * POPS.length | 0];
  el.style.left = ((v.x + 1) / 2 * innerWidth).toFixed(1) + 'px'; el.style.top = ((1 - v.y) / 2 * innerHeight).toFixed(1) + 'px';
  el.style.setProperty('--r', (Math.random() * 14 - 10).toFixed(1) + 'deg');
  if (isTouch) el.style.fontSize = '24px';
  el.addEventListener('animationend', () => el.remove()); $('hud').appendChild(el);
}
// tagged: a comic paint splat hits your goggles in their color, then slides off and fades
const splatURL = new Map();
function gogglesSplat(css) {
  if (!splatURL.has(css)) {
    const src = paint.splatMat.map.image, n = src.width, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d');
    c.drawImage(src, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = css; c.fillRect(0, 0, n, n);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(src, 0, 0);
    // a wet shine on the blob, kept inside the paint
    c.globalCompositeOperation = 'source-atop';
    const g = c.createRadialGradient(n * 0.43, n * 0.4, 0, n * 0.43, n * 0.4, n * 0.12);
    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(n * 0.43, n * 0.4, n * 0.12, n * 0.07, -0.6, 0, Math.PI * 2); c.fill();
    splatURL.set(css, cv.toDataURL());
  }
  const el = document.createElement('div'); el.className = 'goggle'; el.style.backgroundImage = `url(${splatURL.get(css)})`;
  el.style.left = (38 + Math.random() * 24).toFixed(1) + '%'; el.style.top = (34 + Math.random() * 20).toFixed(1) + '%';
  el.style.setProperty('--r', (Math.random() * 50 - 25).toFixed(0) + 'deg'); // small tilt only, so the shine stays up top
  el.addEventListener('animationend', () => el.remove()); $('hud').prepend(el);
}
function flashTag(col) {
  const c = new THREE.Color(col), el = $('vignette');
  el.style.transition = 'none'; el.style.background = `radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},0.45) 100%)`;
  setTimeout(() => { el.style.transition = 'background 1.2s'; el.style.background = ''; }, 80);
}
const fwdOf = (yaw) => new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
const MUZ = { std: 0.62, rapid: 0.52, long: 0.8 };
function muzzleOf(P) { const f = fwdOf(P.yaw), r = MUZ[P.gk] || 0.62; return new THREE.Vector3(P.x + f.x * r - f.z * 0.05, eyeY(P) - 0.22, P.z + f.z * r + f.x * 0.05); }
// a bot (on the host) or the host's own marker fires a real ball and tells everyone
function shoot(P, dir, origin, exceptPeer) {
  if (S.phase !== 'play' || !P.alive) return;
  P.shieldT = 0; // shooting pops your bubble
  const o = origin || muzzleOf(P);
  paint.fire(o, dir, TEAM[P.team], P.id, S.host, (GUNS[P.gk] || GUNS.std).speed);
  for (const b of S.players) if (b.brain && b.alive && b.team !== P.team) b.brain.onShot(P, o, dir); // bots notice shots flying past
  if (S.online && S.host) S.net.broadcast({ t: 'f', id: P.id, o: [+o.x.toFixed(3), +o.y.toFixed(3), +o.z.toFixed(3)], d: [+dir.x.toFixed(4), +dir.y.toFixed(4), +dir.z.toFixed(4)] }, exceptPeer);
  if (P !== S.me) sfx.shot(camera.position.distanceTo(o));
}
const fwdV = new THREE.Vector3(), tmpV = new THREE.Vector3(), specA = new THREE.Vector3(), specD = new THREE.Vector3();
function localFire() {
  const P = S.me; if (!P || !P.alive || S.phase !== 'play') return;
  const G = GUNS[P.gk] || GUNS.std, now = performance.now(), gap = G.rate * 1000; if (now - S.lastFire < gap) return;
  S.lastFire = now - S.lastFire < gap * 2 ? S.lastFire + gap : now; P.shieldT = 0; // keep the marker's rhythm on slow frames: the next ball is due a gap after this one was due
  camera.getWorldDirection(fwdV);
  ray.set(camera.position, fwdV); ray.far = 90;
  const h = ray.intersectObjects(park.hitMeshes, false);
  let d = h.length ? Math.max(2.5, h[0].distance) : 70; if (fwdV.y < -0.01) d = Math.min(d, Math.max(2.5, camera.position.y / -fwdV.y));
  const aim = camera.position.clone().addScaledVector(fwdV, d), o = vm.muzzleWorld(camera, new THREE.Vector3());
  const dir = aim.sub(o).normalize(), sp = (P.speed > 1 ? 0.016 : 0.006) * (P.crouch ? 0.8 : 1) * G.spread * (G.spread < 1 && P.speed > 1 ? 2.5 : 1); // the long barrel is only precise when you hold still
  dir.x += (Math.random() - 0.5) * 2 * sp; dir.y += (Math.random() - 0.5) * 2 * sp * 0.6; dir.z += (Math.random() - 0.5) * 2 * sp; dir.normalize();
  paint.fire(o, dir, TEAM[P.team], P.id, S.host, G.speed);
  vm.kick(); sfx.shot(0); if (S.prac && S.gm === 'practice') S.prac.shots++;
  if (S.online) { const m = { t: 'f', id: P.id, o: [+o.x.toFixed(3), +o.y.toFixed(3), +o.z.toFixed(3)], d: [+dir.x.toFixed(4), +dir.y.toFixed(4), +dir.z.toFixed(4)] }; if (S.host) S.net.broadcast(m); else S.net.toHost(m); }
}

// ---------------- paint grenades ----------------
let nadeN = 1;
const v3 = (a) => [+a.x.toFixed(3), +a.y.toFixed(3), +a.z.toFixed(3)];
function nadeStart(P, o, v, fuse, exceptPeer) { // the host's (or solo) copy: the one that tags
  nades.throw({ id: 'g' + (nadeN++), owner: P.id, team: P.team, color: TEAM[P.team].paint, o, v, fuse, auth: S.host });
  if (S.online && S.host) S.net.broadcast({ t: 'gn', id: P.id, o: v3(o), v: v3(v), fu: +fuse.toFixed(2) }, exceptPeer);
  if (P !== S.me) sfx.toss(camera.position.distanceTo(o));
}
function throwNade() {
  const P = S.me; if (!P || !P.alive || S.phase !== 'play' || S.paused || !(P.nades > 0)) return;
  const now = performance.now(); if (now - (S.lastNade || 0) < 400) return; S.lastNade = now;
  // it comes down where the crosshair points: on the grass, or just behind the bunker you are looking at
  camera.getWorldDirection(fwdV);
  const o = camera.position.clone().addScaledVector(fwdV, 0.4); o.y -= 0.15;
  ray.set(camera.position, fwdV); ray.far = 26;
  const h = ray.intersectObjects(park.hitMeshes, false)[0];
  let d = fwdV.y < -0.01 ? camera.position.y / -fwdV.y : 26; if (h && h.distance < d) d = h.distance + 1.2;
  const fx = fwdV.x, fz = fwdV.z, fl = Math.hypot(fx, fz) || 1; d = THREE.MathUtils.clamp(d * fl, 3, 24) - 1.0; // a little short: it hops on
  const tx = camera.position.x + fx / fl * d, tz = camera.position.z + fz / fl * d, ty = park.floorAt(tx, tz, 0.3, 0.05) + 0.1;
  const T = 0.7 + d * 0.05, v = new THREE.Vector3((tx - o.x) / T, (ty - o.y + 0.5 * NADE.gravity * T * T) / T, (tz - o.z) / T);
  const fuse = Math.max(NADE.fuse, T + 0.4);
  P.nades--; updateNadeHud(); sfx.toss(0); vm.kick(); buzz(15);
  if (S.online && !S.host) { S.net.toHost({ t: 'gn', o: v3(o), v: v3(v), fu: +fuse.toFixed(2) }); nades.throw({ id: 'L' + (nadeN++), owner: P.id, team: P.team, color: TEAM[P.team].paint, o, v, fuse, auth: false }); }
  else nadeStart(P, o, v, fuse);
}
// a bot lobs one at a spot: picks an arc that comes down there, and skips it if the first part would hit its own bunker
function botNade(P, tx, tz) {
  if (!(P.nades > 0) || S.phase !== 'play' || !P.alive) return false;
  const f = fwdOf(P.yaw), o = new THREE.Vector3(P.x + f.x * 0.3, (P.y || 0) + 1.5, P.z + f.z * 0.3); // stands up to throw
  const d = Math.hypot(tx - o.x, tz - o.z), T = 0.7 + d * 0.05;
  const v = new THREE.Vector3((tx - o.x) / T, (0.1 - o.y + 0.5 * NADE.gravity * T * T) / T, (tz - o.z) / T);
  if (!Grenades.pathClear(park, o, v, T * 0.45)) return false;
  P.nades--; nadeStart(P, o, v, T + 0.2 + Math.random() * 0.3); return true;
}
const nadeUp = new THREE.Vector3(0, 1, 0), nadeA = new THREE.Vector3(), nadeB = new THREE.Vector3(), nadeD = new THREE.Vector3();
function nadeBurst(g) {
  g.el?.remove(); g.el = null;
  const c = g.p, col = g.color, d = camera.position.distanceTo(c);
  // paint everywhere: a big splat where it burst, a ring of smaller ones on the grass, and any bunker close by gets splashed
  nadeA.copy(c).y += 0.2;
  if (c.y < 0.3) paint.splat(nadeB.set(c.x, 0, c.z), nadeUp, col, 1.4);
  for (let k = 0; k < 10; k++) {
    const a = (k + Math.random() * 0.6) / 10 * Math.PI * 2, r = 0.9 + Math.random() * 1.5;
    nadeB.set(c.x + Math.cos(a) * r, 0.05, c.z + Math.sin(a) * r);
    if (c.y < 1.5 && !park.blocked(nadeA, nadeB)) { nadeB.y = 0; paint.splat(nadeB, nadeUp, col, 0.3 + Math.random() * 0.3); }
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2; ray.set(nadeA, nadeD.set(Math.cos(a), 0.12, Math.sin(a)).normalize()); ray.far = NADE.radius;
    const h = ray.intersectObjects(park.hitMeshes, false)[0];
    if (h) paint.splat(h.point, h.face.normal.clone().transformDirection(h.object.matrixWorld), col, 0.42 + Math.random() * 0.25);
  }
  paint.burst(nadeA, nadeUp, col, 36);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2 + Math.random() * 0.3, s = 3.5 + Math.random() * 2; puffs.emit(nadeA, Math.cos(a) * s, 0.6 + Math.random() * 1.2, Math.sin(a) * s, 0.24, 0.85, col); }
  sfx.boom(d); if (d < 10) buzz(d < 4 ? 70 : 30);
  if (d < 32) comicPop(c, g.team, 'SPLOOSH!');
  if (!g.auth || S.phase !== 'play') return;
  for (const P of S.players) {
    if (!P.alive || P.team === g.team || P.shieldT > 0) continue;
    const py = THREE.MathUtils.clamp(c.y, (P.y || 0) + 0.2, eyeY(P));
    if (Math.hypot(P.x - c.x, py - c.y, P.z - c.z) > NADE.radius) continue;
    // cover works: they are only tagged if the burst can reach some part of them
    nadeB.set(P.x, py, P.z); const chest = new THREE.Vector3(P.x, chestY(P), P.z);
    if (park.blocked(nadeA, nadeB) && park.blocked(nadeA, chest) && park.blocked(nadeA, nadeD.set(P.x, eyeY(P) + 0.1, P.z))) continue;
    eliminate(P, g.owner, chest, 'g');
  }
}
function clearNades() { for (const g of nades.list) { g.el?.remove(); g.el = null; } nades.clear(); }
// an enemy grenade near you: a pulsing warning where it is (or at the screen edge if it is behind you)
const warnV = new THREE.Vector3();
function updateNadeWarn() {
  const me = S.me;
  for (const g of nades.list) {
    const near = S.mode === 'game' && me && me.alive && g.team !== me.team && g.t > 0.15 && Math.hypot(g.p.x - me.x, g.p.z - me.z) < NADE.radius + 3;
    if (near && !g.el) { g.el = document.createElement('div'); g.el.className = 'nadeWarn'; g.el.textContent = '!'; $('hud').appendChild(g.el); }
    if (!g.el) continue;
    g.el.style.opacity = near ? '1' : '0'; if (!near) continue;
    warnV.copy(g.p).project(camera); let x = warnV.x, y = warnV.y;
    if (warnV.z > 1) { x = -x; y = -y; if (Math.abs(x) + Math.abs(y) < 1e-3) y = -1; }
    const m = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.8, warnV.z > 1 ? 1 : 0); if (m > 1) { x /= m; y /= m; }
    g.el.style.transform = 'translate(' + ((x + 1) / 2 * innerWidth).toFixed(1) + 'px,' + ((1 - y) / 2 * innerHeight).toFixed(1) + 'px) translate(-50%,-50%)';
  }
}
function updateNadeHud() {
  const n = S.me && S.me.alive !== false ? (S.me.nades || 0) : 0;
  for (const id of ['nadeBtn', 'nadeKey']) $(id).classList.toggle('off', n <= 0);
  $('nadeN').textContent = $('nadeN2').textContent = String(n);
}

// ---------------- online messages ----------------
function setupNet() {
  const net = S.net = new Net();
  net.onMessage = (from, m) => { seen.set(from, performance.now()); if (m && typeof m === 'object' && m.t !== 'hb') (S.host ? hostMsg : clientMsg)(from, m); };
  net.onJoin = () => {};
  net.onLeave = (id) => { const P = byId(id); if (P) { toast(P.name + ' left'); removePlayer(P); if (S.mode === 'lobby') { hostRoster(); placeTeams(); } sendRoster(); } };
  net.onClosed = (why) => { if (S.mode !== 'menu') { toast(why || 'The host ended the game'); leaveToMenu(); } };
  seen.clear(); lastHb = 0;
  return net;
}
// heartbeat: phones can drop a connection without saying so (screen locked, signal lost), so everyone
// sends a tiny "still here" every 2 seconds, and a link that has been silent for 15 seconds is closed
const seen = new Map(); let lastHb = 0;
function heartbeat() {
  const now = performance.now(), net = S.net;
  if (now - lastHb > 2000) { lastHb = now; if (S.host) net.broadcast({ t: 'hb' }); else net.toHost({ t: 'hb' }); }
  for (const id of [...net.conns.keys()]) {
    if (!seen.has(id)) { seen.set(id, now); continue; }
    if (now - seen.get(id) < 15000) continue;
    seen.delete(id); const c = net.conns.get(id); net.conns.delete(id);
    if (S.host) net.onLeave && net.onLeave(id); else net.onClosed && net.onClosed('Lost the connection to the host');
    try { c.close(); } catch (e) { /* already gone */ }
    if (!S.host) return;
  }
}
// coming back to the app after the screen was off: give everyone a fresh 15 seconds instead of dropping them
document.addEventListener('visibilitychange', () => { if (!document.hidden) { const n = performance.now(); for (const k of seen.keys()) seen.set(k, n); lastHb = 0; } });
function hostMsg(from, m) {
  const P = byId(from);
  switch (m.t) {
    case 'hello': {
      if (P) return;
      const humans = S.players.filter(p => !p.isBot);
      if (humans.length >= MAX_HUMANS * 2) { S.net.send(from, { t: 'full' }); return; }
      const nb = humans.filter(p => p.team === 'blue').length, nr = humans.filter(p => p.team === 'red').length;
      const name = cleanName(m.name);
      // join the team with fewer people (friends usually end up against the host)
      const N = makePlayer(from, name, nr <= nb ? (nr < MAX_HUMANS ? 'red' : 'blue') : (nb < MAX_HUMANS ? 'blue' : 'red'), false);
      N.outfit = decode(m.o); N.gk = gunKind(m.gk); N.lv = Math.max(1, Math.min(99, m.lv | 0)); S.players.push(N);
      if (S.mode === 'game') { N.alive = false; ensureAvatar(N); } else { hostRoster(); placeTeams(); }
      S.net.send(from, { t: 'welcome', id: from, mode: S.mode, ph: S.phase, r: S.round, sc: S.scores, tm: S.time, f: S.field, gm: S.gm });
      sendRoster(); toast(name + ' joined');
      break;
    }
    case 'team': {
      if (!P || S.mode !== 'lobby' || (m.team !== 'blue' && m.team !== 'red')) return;
      if (S.players.filter(p => !p.isBot && p.team === m.team).length >= MAX_HUMANS) return;
      P.team = m.team; hostRoster(); placeTeams(); sendRoster(); break;
    }
    case 'st': {
      if (!P || !P.alive || (backMode() && typeof m.l === 'number' && m.l !== (P.life || 0))) return; // tag rush and takeover: a message from before they came back
      const now = performance.now(), dt = Math.max(0.03, (now - (P.lastSt || now - 50)) / 1000); P.lastSt = now;
      const x = THREE.MathUtils.clamp(+m.x || 0, -FIELD.hx, FIELD.hx), z = THREE.MathUtils.clamp(+m.z || 0, -FIELD.hz, FIELD.hz);
      const y = THREE.MathUtils.clamp(+m.y || 0, 0, 12);
      P.vx = (x - P.x) / dt; P.vz = (z - P.z) / dt; P.vy = (y - P.y) / dt; P.x = x; P.z = z; P.y = y; P.yaw = +m.yaw || 0; P.pitch = +m.pitch || 0; P.crouch = !!m.c; P.jet = !!m.j;
      break;
    }
    case 'q': hostSay(P, m.i); break;
    case 'gn': {
      if (!P || !P.alive || S.phase !== 'play' || !(P.nades > 0) || !Array.isArray(m.o) || !Array.isArray(m.v)) return;
      const o = new THREE.Vector3(+m.o[0], +m.o[1], +m.o[2]), v = new THREE.Vector3(+m.v[0], +m.v[1], +m.v[2]);
      if (!isFinite(o.x + o.y + o.z + v.x + v.y + v.z) || Math.hypot(o.x - P.x, o.z - P.z) > 2 || Math.abs(o.y - eyeY(P)) > 1.5) return;
      if (v.length() > NADE.speed + 5) v.setLength(NADE.speed + 5);
      P.nades--; nadeStart(P, o, v, THREE.MathUtils.clamp(+m.fu || NADE.fuse, NADE.fuse, 2.6), from); break;
    }
    case 'f': {
      if (!P || !P.alive || S.phase !== 'play' || !Array.isArray(m.o) || !Array.isArray(m.d)) return;
      let o = new THREE.Vector3(+m.o[0], +m.o[1], +m.o[2]); const dir = new THREE.Vector3(+m.d[0], +m.d[1], +m.d[2]);
      if (!isFinite(o.x + o.y + o.z + dir.x + dir.y + dir.z) || dir.lengthSq() < 0.5) return;
      { const now = performance.now() / 1000, rate = (GUNS[P.gk] || GUNS.std).rate * 0.85; P.fTok = Math.min(4, (P.fTok ?? 4) + (now - (P.fT ?? now)) / rate); P.fT = now; if (P.fTok < 1) return; P.fTok -= 1; }
      if (Math.hypot(o.x - P.x, o.z - P.z) > 1.6 || o.y - P.y < 0.3 || o.y - P.y > 2.2) o = muzzleOf(P);
      shoot(P, dir.normalize(), o, from); break;
    }
  }
}
function clientMsg(from, m) {
  switch (m.t) {
    case 'welcome': S.myId = m.id; S.scores = m.sc || S.scores; S.round = m.r || 0; S.pending = m; if (GMS.includes(m.gm)) S.gm = m.gm; if (typeof m.f === 'string' && m.mode === 'game') setField(m.f); break;
    case 'roster': applyRoster(m); break;
    case 'start': enterGame(); break;
    case 'round': {
      if (typeof m.f === 'string') setField(m.f);
      S.round = m.r; S.scores = m.sc;
      for (const [id, x, z, yaw] of m.sp) { const P = byId(id); if (P) { P.x = P.rx = x; P.z = P.rz = z; P.yaw = P.ryaw = yaw; P.pitch = 0; P.vx = P.vz = 0; landed(P); } }
      roundStartLocal(); break;
    }
    case 'go': onGo(); break;
    case 's': {
      S.time = m.tm;
      for (const e of m.ps) {
        const P = byId(e[0]); if (!P || P === S.me) continue;
        P.x = e[1]; P.z = e[2]; P.yaw = e[3]; P.pitch = e[4]; P.crouch = !!e[5]; P.y = e[7] || 0; P.jet = !!e[8];
        if (!e[6] && P.alive) outLocal(P, null, null);
        else if (e[6] && !P.alive && backMode() && S.phase === 'play') respawnLocal(P, e[1], e[2], e[3], (P.life || 0) + 1, P.flipTo); // in case we missed them coming back
        if (e[9] === 0 && P.shieldT > 0) P.shieldT = 0; // they shot: bubble gone
      }
      if (Array.isArray(m.fl) && S.gm === 'flag' && S.phase === 'play') {
        const H = m.fl[0] ? byId(m.fl[0]) : null;
        if (H && flag.holder !== H) flagLocal('take', H); else if (!H && flag.holder) flagLocal('drop', null, +m.fl[1] || 0, +m.fl[2] || 0, +m.fl[3] || 0);
      }
      if (Array.isArray(m.zn) && S.gm === 'zone' && S.phase === 'play') { zone.p.blue = Math.min(1, Math.max(0, +m.zn[0] || 0)); zone.p.red = Math.min(1, Math.max(0, +m.zn[1] || 0)); zone.owner = ZOWN[m.zn[2] | 0] ?? null; }
      break;
    }
    case 'f': {
      if (m.id === S.myId) return; const P = byId(m.id);
      const o = new THREE.Vector3(m.o[0], m.o[1], m.o[2]), d = new THREE.Vector3(m.d[0], m.d[1], m.d[2]);
      paint.fire(o, d, TEAM[P ? P.team : 'red'], m.id, false, (GUNS[P?.gk] || GUNS.std).speed); sfx.shot(camera.position.distanceTo(o)); break;
    }
    case 'rs': if (typeof m.id === 'string') respawnLocal(byId(m.id), +m.x || 0, +m.z || 0, +m.yaw || 0, m.l | 0, m.tm); break;
    case 'out': if (m.sc && S.gm === 'rush') S.scores = m.sc; outLocal(byId(m.id), byId(m.by), m.p ? new THREE.Vector3(m.p[0], m.p[1], m.p[2]) : null, m.w ? 'g' : ''); break;
    case 'gn': { // someone else's grenade: fly it here too, for the look (the host decides who it tags)
      const P = byId(m.id); if (!P || P === S.me || !Array.isArray(m.o) || !Array.isArray(m.v)) return;
      const o = new THREE.Vector3(+m.o[0], +m.o[1], +m.o[2]), v = new THREE.Vector3(+m.v[0], +m.v[1], +m.v[2]);
      if (!isFinite(o.x + o.y + o.z + v.x + v.y + v.z)) return;
      nades.throw({ id: 'r' + (nadeN++), owner: P.id, team: P.team, color: TEAM[P.team].paint, o, v, fuse: THREE.MathUtils.clamp(+m.fu || NADE.fuse, 0.4, 3), auth: false });
      sfx.toss(camera.position.distanceTo(o)); break;
    }
    case 'end': S.scores = m.sc; roundEndLocal(m.w, m.by ? byId(m.by) : null, m.z ? 'zone' : m.k ? 'rush' : m.tk ? 'take' : ''); break;
    case 'q': showSay(byId(m.id), m.i); break;
    case 'fl': flagLocal(m.e, byId(m.id), +m.x || 0, +m.y || 0, +m.z || 0); break;
    case 'match': S.scores = m.sc; matchEndLocal(m.w); break;
    case 'lobby': showLobby(); break;
    case 'full': toast('That game is full'); leaveToMenu(); break;
  }
}
const cleanName = (n) => String(n || 'Player').replace(/[^\w .'-]/g, '').slice(0, 14) || 'Player';
function applyRoster(m) {
  if (!Array.isArray(m.list)) return;
  m.list = m.list.filter(e => e && typeof e.id === 'string' && (e.team === 'blue' || e.team === 'red')).slice(0, 24); // only what the game can show
  for (const e of m.list) e.name = cleanName(e.name);
  const ids = new Set(m.list.map(e => e.id));
  for (const P of [...S.players]) if (!ids.has(P.id)) removePlayer(P);
  for (const e of m.list) {
    let P = byId(e.id), fresh = false;
    if (!P) { P = makePlayer(e.id, e.name, e.team, !!e.bot); P.seed = e.seed; S.players.push(P); fresh = true; }
    P.lv = Math.max(1, Math.min(99, e.lv | 0));
    if (e.id === S.myId) S.me = P;
    P.name = e.name; P.outfit = P === S.me ? { ...wallet.eq } : decode(e.o); P.gk = P === S.me ? settings.gk : gunKind(e.gk); if (P.team !== e.team) { P.team = e.team; if (P === S.me) vm.setTeam(TEAM[P.team], P.outfit.gun); }
    if (S.mode !== 'game' || fresh) P.alive = !!e.alive; // someone who joins halfway starts out waiting, not tagged
  }
  S.fill = !!m.fill; if (m.sc) S.scores = m.sc; S.gm = GMS.includes(m.gm) ? m.gm : 'elim'; S.hostField = LAYOUTS[m.fp] ? m.fp : 'mix'; S.size = [3, 4, 5].includes(m.ts) ? m.ts : 5; S.len = LENS[m.ln] ? m.ln : 'normal'; renderModes();
  if (S.pending && S.me) { const p = S.pending; S.pending = null; if (p.mode === 'lobby') showLobby(); else { enterGame(); S.phase = p.ph; S.time = p.tm; S.me.alive = false; S.specNote = backMode() ? 'You will be in it in a moment.' : 'You will join at the start of the next round.'; } }
  if (S.mode === 'lobby') { placeTeams(); renderLobby(); }
  if (S.mode !== 'menu') for (const p of S.players) ensureAvatar(p);
}
function hostSnapshot() { S.net.broadcast({ t: 's', tm: +S.time.toFixed(1), ps: S.players.map(p => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3), +p.pitch.toFixed(3), p.crouch ? 1 : 0, p.alive ? 1 : 0, +p.y.toFixed(2), p.jet ? 1 : 0, ...(S.gm === 'rush' ? [p.shieldT > 0 ? 1 : 0] : [])]), fl: S.gm === 'flag' ? [flag.holder ? flag.holder.id : '', +flag.x.toFixed(2), +flag.y.toFixed(2), +flag.z.toFixed(2)] : undefined, zn: S.gm === 'zone' ? [+zone.p.blue.toFixed(3), +zone.p.red.toFixed(3), ZOWN.indexOf(zone.owner)] : undefined }); }
const ZOWN = [null, 'blue', 'red', 'both'];

// ---------------- screens ----------------
const SCREENS = ['menu', 'shop', 'lobby', 'pause', 'end', 'settings', 'modes', 'career', 'qr', 'layout'];
let setFrom = ''; // which screen the settings were opened from, while they are open
let modeFrom = ''; // which screen the mode list was opened from, while it is open
let carOpen = false; // the Career screen is up (it opens from the main menu)
let qrOpen = false; // the lobby's QR code is up
function show(id) { if (id !== 'layout') endLayout(); if (id !== 'settings') setFrom = ''; if (id !== 'modes') modeFrom = ''; if (id !== 'career') carOpen = false; if (id !== 'qr') qrOpen = false; for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id); }
function hideScreens() { endLayout(); setFrom = ''; modeFrom = ''; carOpen = false; qrOpen = false; for (const s of SCREENS) $(s).classList.add('hidden'); }
let toastT = 0;
// challenge messages wait their turn so two finished at once both get read
const chQ = []; let chBusy = false;
function chToast(msg) { chQ.push(msg); if (!chBusy) nextChToast(); }
function nextChToast() { const m = chQ.shift(); chBusy = !!m; if (m) { toast(m); setTimeout(nextChToast, 3000); } }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); }
let bannerT = 0;
function banner(text, secs) { const b = $('banner'); b.textContent = text; b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), secs * 1000); }
function addFeed(K, P) {
  const f = $('feed'), d = document.createElement('div');
  const nm = (p) => { const b = document.createElement('b'); b.className = p.team === 'red' ? 'red' : 'blue'; b.textContent = p.name; return b; };
  if (K) d.append(nm(K), ' tagged ', nm(P)); else if (P) d.append(nm(P), ' is out');
  f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(() => d.remove(), 5000);
}
// ---------------- quick chat (online games): preset callouts only, so there is nothing to moderate ----------------
const QUICK = ['Nice shot!', 'Cover me!', 'Go for the flag!', 'Behind you!', 'Thanks!', 'Good game!'];
const qText = (i) => (i === 2 && S.gm === 'zone' ? 'Take the zone!' : QUICK[i]); // the plan line fits the mode
const TEAM_ONLY = new Set([1, 2, 3]); // plans stay with your own team; the friendly ones go to everybody
let talkOpen = false, talkIdx = [], lastSay = 0; const bubbles = [];
function toggleTalk(on = !talkOpen) {
  talkOpen = !!on && S.mode === 'game';
  if (talkOpen) {
    const m = $('talkMenu'); m.textContent = ''; talkIdx = QUICK.map((q, i) => i).filter(i => i !== 2 || S.gm === 'flag' || S.gm === 'zone');
    talkIdx.forEach((i, n) => { const b = document.createElement('button'); b.className = 'qBtn glass'; b.dataset.i = i; if (!isTouch) { const k = document.createElement('kbd'); k.textContent = String(n + 1); b.appendChild(k); } b.append(qText(i)); b.onclick = () => say(i); m.appendChild(b); });
  }
  $('talkMenu').classList.toggle('hidden', !talkOpen); $('talkBtn').classList.toggle('on', talkOpen);
  if (!talkOpen) for (const b of $('talkMenu').children) b.classList.remove('padSel');
}
function say(i) {
  toggleTalk(false); if (!S.me || !Number.isInteger(i) || i < 0 || i >= QUICK.length) return;
  const now = performance.now(); if (now - lastSay < 1500) return; lastSay = now;
  if (!S.online) { showSay(S.me, i); botHeard(S.me, i); } else if (S.host) hostSay(S.me, i); else S.net.toHost({ t: 'q', i });
}
function hostSay(P, i) { // the host checks it and passes it on to everyone
  if (!P || !Number.isInteger(i) || i < 0 || i >= QUICK.length) return;
  const now = performance.now(); if (P.sayT && now - P.sayT < 1200) return; P.sayT = now;
  S.net.broadcast({ t: 'q', id: P.id, i }); showSay(P, i);
  if (!P.isBot) botHeard(P, i);
}
// bots use the same quick chat: the host (or your own game, with bots) says a line for them now and then,
// never too often, and team plans only when a real player is on that team to hear them
let botSayT = 0; const botTalk = { t: 0 };
function botSay(B, i, chance = 1, force = false) {
  if (!B || !B.isBot || S.mode !== 'game' || (S.online && !S.host) || Math.random() > chance) return false;
  if (TEAM_ONLY.has(i) && !S.players.some(o => !o.isBot && o.team === B.team)) return false;
  const now = performance.now();
  if (!force && (now - botSayT < 2600 || (B.botSayT && now - B.botSayT < 9000))) return false;
  botSayT = B.botSayT = now;
  if (S.online) hostSay(B, i); else showSay(B, i);
  return true;
}
const near2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// a real player said something: the bots answer the friendly lines, and one of them runs for the flag when asked
function botHeard(P, i) {
  const mates = S.players.filter(o => o.isBot && o.alive && o.team === P.team && o.brain);
  setTimeout(() => {
    if (i === 0) { const B = S.players.filter(o => o.isBot && o.lastTagT && performance.now() - o.lastTagT < 6000).sort((a, b) => b.lastTagT - a.lastTagT)[0]; botSay(B, 4, 0.9, true); }
    else if (i === 4) { const B = S.players.filter(o => o.isBot && o.team === P.team && o.savedT && performance.now() - o.savedT < 6000)[0]; botSay(B, 0, 0.5); }
    else if (i === 5) { const B = S.players.filter(o => o.isBot && o !== P); botSay(B[Math.random() * B.length | 0], 5, 0.9, true); }
  }, 700 + Math.random() * 600);
  if (i === 2 && S.gm === 'flag' && S.phase === 'play' && flag && !flag.holder && mates.length) {
    const B = mates.sort((a, b) => near2(a, flag) - near2(b, flag))[0]; B.brain.calledT = 8;
  }
  if (i === 2 && S.gm === 'zone' && S.phase === 'play' && mates.length) { // "Take the zone!": the closest bot that is not already in it heads in
    const C = { x: 0, z: 0 }, B = mates.filter(o => o.brain.state !== 'zone').sort((a, b) => near2(a, C) - near2(b, C))[0]; if (B) B.brain.calledT = 8;
  }
}
// "Behind you!": a bot that can see an enemy creeping up behind a real teammate warns them
function botWatch(dt) {
  if ((botTalk.t -= dt) > 0) return; botTalk.t = 0.3;
  const now = performance.now();
  for (const H of S.players) {
    if (H.isBot || !H.alive || (H.warnT && now - H.warnT < 12000)) continue;
    const fx = -Math.sin(H.yaw), fz = -Math.cos(H.yaw);
    for (const E of S.players) {
      if (!E.alive || E.team === H.team) continue;
      const dx = E.x - H.x, dz = E.z - H.z, d = Math.hypot(dx, dz);
      if (d > 11 || d < 1.5 || (dx * fx + dz * fz) / d > -0.25) continue; // close, and behind where they are looking
      const B = S.players.find(o => o.isBot && o.alive && o.team === H.team && o.brain && near2(o, H) < 26 && o.brain.canSee(E));
      if (B && botSay(B, 3)) { H.warnT = now; break; }
    }
  }
}
function showSay(P, i) {
  if (!P || !Number.isInteger(i) || i < 0 || i >= QUICK.length) return;
  if (TEAM_ONLY.has(i) && S.me && P.team !== S.me.team) return;
  const f = $('feed'), d = document.createElement('div'), b = document.createElement('b'); d.className = 'say';
  b.className = P.team === 'red' ? 'red' : 'blue'; b.textContent = P.name; d.append(b, ' ' + qText(i));
  f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(() => d.remove(), 5000);
  sfx.click();
  if (P === S.me) return; // a speech bubble over everyone else's head for a moment
  for (const o of bubbles.filter(o => o.P === P)) { o.el.remove(); bubbles.splice(bubbles.indexOf(o), 1); }
  const el = document.createElement('div'); el.className = 'bubble ' + (P.team === 'red' ? 'red' : 'blue'); el.textContent = qText(i); $('hud').appendChild(el);
  bubbles.push({ P, el, t: 2.8 });
}
const bubV = new THREE.Vector3();
function updateBubbles(dt) {
  for (let k = bubbles.length - 1; k >= 0; k--) {
    const o = bubbles[k]; o.t -= dt;
    if (o.t <= 0 || S.mode !== 'game' || !S.players.includes(o.P) || !o.P.avatar) { o.el.remove(); bubbles.splice(k, 1); continue; }
    const G = o.P.avatar.group.position, sc = THREE.MathUtils.clamp(G.distanceTo(camera.position) / 7, 1, 2.4);
    bubV.set(G.x, G.y + 2.02 + 0.26 * sc, G.z).project(camera); // just above the name tag, which grows with distance the same way
    const vis = bubV.z < 1 && Math.abs(bubV.x) < 1.05 && Math.abs(bubV.y) < 1.05 && o.P.seen > 0; // never shows someone hiding
    o.el.style.opacity = vis ? Math.min(1, o.t * 3).toFixed(2) : '0';
    if (vis) o.el.style.transform = 'translate(' + ((bubV.x + 1) / 2 * innerWidth).toFixed(1) + 'px,' + ((1 - bubV.y) / 2 * innerHeight).toFixed(1) + 'px) translate(-50%,-100%)';
  }
}
function goFullscreen() {
  if (!isTouch) return;
  try { const r = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); r && r.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) { /* not supported */ }
}
function lockPointer() { if (!isTouch && S.mode === 'game') try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch (e) { /* ignore */ } }
function enterGame() {
  endCele();
  S.mode = 'game'; S.paused = false; S.ended = false; hideScreens(); $('hud').classList.remove('hidden'); $('hud').classList.toggle('prac', S.gm === 'practice'); $('touch').classList.toggle('hidden', !isTouch); applyLayout();
  $('talkBtn').classList.remove('hidden'); toggleTalk(false); $('nadeKey').classList.toggle('hidden', isTouch); updateNadeHud();
  if (S.me) vm.setTeam(TEAM[S.me.team], S.me.outfit.gun);
  for (const p of S.players) ensureAvatar(p);
  S.phase = 'idle'; updateHud(true);
}
function showLobby() {
  endCele(); homeTeams();
  S.mode = 'lobby'; S.phase = 'idle'; S.paused = false; document.exitPointerLock?.(); targets.stop(); S.prac = null;
  $('hud').classList.add('hidden'); show('lobby'); paint.clear(); clearNades();
  for (const p of S.players) { p.alive = true; ensureAvatar(p); if (p.avatar) { p.avatar.setOut(false); p.avatar.clearSplats(); } }
  if (S.host) { hostRoster(); placeTeams(); sendRoster(); } else placeTeams();
  for (const p of S.players) ensureAvatar(p);
  flag.setShown(false); zone.setShown(false); renderLobby(); renderModes();
}
function renderLobby() {
  renderFields(); if (qrOpen) renderQrWho();
  $('roomCode').textContent = S.net ? S.net.code : '----';
  for (const [team, el] of [['blue', $('listB')], ['red', $('listR')]]) {
    el.innerHTML = '';
    const list = S.players.filter(p => p.team === team).sort((a, b) => (a.isBot - b.isBot));
    for (const p of list) { const li = document.createElement('li'); li.className = (p.isBot ? 'bot' : '') + (p === S.me ? ' me' : ''); const lv = document.createElement('b'); lv.className = 'lv'; lv.textContent = String(p === S.me ? myLevel() : p.lv || lvOf(p)); lv.title = 'Level'; const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = p.name; li.append(lv, nm); const em = document.createElement('em'); em.textContent = p === S.me ? 'you' : p.isBot ? 'bot' : p.id === 'h' ? 'host' : ''; li.appendChild(em); el.appendChild(li); }
  }
  const myTeam = S.me ? S.me.team : null, humans = (t) => S.players.filter(p => !p.isBot && p.team === t).length;
  $('toBlue').disabled = myTeam === 'blue' || humans('blue') >= MAX_HUMANS; $('toRed').disabled = myTeam === 'red' || humans('red') >= MAX_HUMANS;
  $('fill').checked = S.fill; $('fill').disabled = !S.host; $('fillWrap').style.opacity = S.host ? 1 : 0.5;
  $('startBtn').classList.toggle('hidden', !S.host); $('waitHost').classList.toggle('hidden', S.host);
  $('startBtn').disabled = !(S.players.some(p => p.team === 'blue') && S.players.some(p => p.team === 'red'));
}
function leaveToMenu() {
  endCele(); slowStop(); homeTeams();
  if (S.net) { const n = S.net; S.net = null; n.onClosed = n.onLeave = n.onMessage = n.onJoin = null; n.close(); } // quiet close: we chose to leave
  for (const p of S.players) p.avatar?.dispose();
  S.players = []; S.me = null; S.online = false; S.host = true; S.mode = 'menu'; S.phase = 'idle'; S.paused = false; S.pending = null; S.firing = false; targets.stop(); S.prac = null;
  paint.clear(); puffs.clear(); bursts.clear(); clearNades(); document.exitPointerLock?.(); $('hud').classList.add('hidden'); $('sub').textContent = ''; setSpec(''); show('menu'); renderChallenges(); flag.setShown(false); zone.setShown(false); renderModes();
}
function pause() { if (S.mode !== 'game' || S.ended) return; S.paused = true; S.firing = false; toggleTalk(false);
  $('pauseTitle').textContent = S.online ? 'Scores' : 'Paused'; $('resumeBtn').textContent = S.online ? 'Back to the game' : 'Resume'; // online the match keeps going
  renderBoard($('pauseBoard')); show('pause'); }
// the scoreboard: both teams side by side, most tags first, with the match MVP marked
const rank = (a, b) => (b.tags - a.tags) || (a.outs - b.outs) || (a.isBot - b.isBot) || (a.name < b.name ? -1 : 1);
const onTeams = () => S.players.filter(p => p.team === 'blue' || p.team === 'red');
function mvpOf() { const top = [...onTeams()].sort(rank)[0]; return top && top.tags > 0 ? top : null; } // most tags, then fewest outs
function renderBoard(el) {
  el.textContent = '';
  const all = onTeams(), mvp = mvpOf();
  const cell = (tag, txt) => { const c = document.createElement(tag); c.textContent = txt; return c; };
  for (const team of ['blue', 'red']) {
    const col = document.createElement('div'); col.className = 'tm';
    const hd = document.createElement('div'); hd.className = 'row hd'; hd.style.setProperty('--c', TEAM[team].css);
    hd.append(cell('span', TEAM[team].name), cell('b', 'Tags'), cell('i', 'Outs')); col.appendChild(hd);
    for (const p of all.filter(p => p.team === team).sort(rank)) {
      const r = document.createElement('div'); r.className = 'row pl' + (p === S.me ? ' me' : '') + (S.mode === 'game' && !S.ended && !p.alive ? ' out' : '');
      const nm = cell('span', p.name); if (p === mvp) nm.appendChild(cell('em', 'MVP')).className = 'mvp';
      r.append(nm, cell('b', String(p.tags)), cell('i', String(p.outs))); col.appendChild(r);
    }
    el.appendChild(col);
  }
}
function resume() { hideScreens(); S.paused = false; lockPointer(); }

// ---------------- menu wiring ----------------
const nameIn = $('name'); nameIn.value = settings.name;
nameIn.addEventListener('input', () => { settings.name = nameIn.value.trim(); localStorage.setItem('pp_name', settings.name); });
const myName = () => (settings.name || 'Player').slice(0, 14);
for (const b of $('quality').querySelectorAll('button')) {
  b.classList.toggle('on', b.dataset.q === settings.quality);
  b.onclick = () => { if (b.dataset.q === settings.quality) return; localStorage.setItem('pp_quality', b.dataset.q); location.reload(); };
}
for (const b of $('botLevel').querySelectorAll('button')) {
  b.classList.toggle('on', b.dataset.b === settings.bots);
  b.onclick = () => { settings.bots = b.dataset.b; localStorage.setItem('pp_bots', settings.bots); for (const o of $('botLevel').querySelectorAll('button')) o.classList.toggle('on', o === b); };
}
// game mode: on the menu for games with bots, in the lobby for the host of an online game
// a button shows the mode (and its icon); it opens a screen with all four, each with a line on how it plays
function renderModes() {
  const cur = GMS.includes(S.mode === 'lobby' ? S.gm : settings.gm) ? (S.mode === 'lobby' ? S.gm : settings.gm) : 'elim', card = $('mc-' + cur);
  for (const c of document.querySelectorAll('.modeCard')) c.classList.toggle('on', c === card);
  for (const id of ['modeBtn', 'lobbyModeBtn']) {
    const b = $(id), ic = b.querySelector('.mIc'); b.querySelector('b').textContent = card.querySelector('b').textContent; b.title = card.querySelector('span').textContent;
    if (ic.dataset.m !== cur) { ic.dataset.m = cur; ic.innerHTML = card.querySelector('svg').outerHTML; }
  }
  $('lobbyModeBtn').disabled = !S.host;
  const lob = S.mode === 'lobby', sz = lob ? S.size : settings.size, ln = lob ? S.len : settings.len, L = LENS[ln] || LENS.normal;
  for (const b of $('sizeSel').querySelectorAll('button')) b.classList.toggle('on', +b.dataset.s === sz);
  for (const b of $('lenSel').querySelectorAll('button')) b.classList.toggle('on', b.dataset.l === ln);
  $('matchNote').textContent = 'First to ' + L.rounds + ' rounds (' + L.goal + ' tags in Tag rush). ' + (L.pay !== 1 ? (L.pay > 1 ? 'Long matches pay more coins. ' : 'Short matches pay fewer coins. ') : '') + 'Bots fill any empty spots.';
  const tag = sz + 'v' + sz + ', ' + L.name; for (const id of ['modeBtn', 'lobbyModeBtn']) $(id).querySelector('em').textContent = tag;
}
// players per team and match length: picked on the mode screen (online, by the host)
function pickMatch(key, val) {
  if (modeFrom === 'lobby' && !S.host) return;
  settings[key] = val; localStorage.setItem(key === 'size' ? 'pp_size' : 'pp_len', String(val));
  if (S.mode === 'lobby') { S[key] = val; if (key === 'size') { hostRoster(); placeTeams(); } sendRoster(); }
  renderModes();
}
for (const b of $('sizeSel').querySelectorAll('button')) b.onclick = () => pickMatch('size', +b.dataset.s);
for (const b of $('lenSel').querySelectorAll('button')) b.onclick = () => pickMatch('len', b.dataset.l);
function openModes(from) { if (from === 'lobby' && !S.host) return; renderModes(); show('modes'); modeFrom = from; padFirst.modes = (document.querySelector('.modeCard.on') || $('modesDone')).id; }
function closeModes() { const to = modeFrom; modeFrom = ''; if (to === 'lobby' && S.mode === 'lobby') { show('lobby'); renderLobby(); padBackTo('lobbyModeBtn'); } else if (to === 'menu' && S.mode === 'menu') { show('menu'); padBackTo('modeBtn'); } else if (S.mode !== 'game') show(S.mode === 'lobby' ? 'lobby' : 'menu'); else hideScreens(); }
$('modeBtn').onclick = () => openModes('menu');
// ---------- career: your level and lifetime stats ----------
const MODE_NAME = { me: 'Elimination', mf: 'Center flag', mz: 'Hold the zone', mr: 'Tag rush', mt: 'Takeover' };
function playTime(sec) { const m = Math.floor(sec / 60), h = Math.floor(m / 60); return h ? h + ' h ' + (m % 60) + ' min' : m ? m + ' min' : sec > 0 ? 'Under a minute' : '0 min'; }
function renderCareer() {
  const st = wallet.record, L = levelOf(st.xp), n = (v) => (v || 0).toLocaleString('en-US');
  $('carLv').textContent = L.lv; $('carBar').querySelector('i').style.width = Math.round(L.into / L.need * 100) + '%';
  $('carXpTxt').textContent = L.lv >= 99 ? 'Top level reached' : (L.need - L.into).toLocaleString('en-US') + ' XP to level ' + (L.lv + 1);
  $('carXpAll').textContent = n(st.xp) + ' XP in all';
  const pct = st.m ? Math.round(st.w / st.m * 100) + '% won' : 'Play a match', per = st.m ? (st.t / st.m).toFixed(1) + ' a match' : '';
  const kd = st.o ? (st.t / st.o).toFixed(2) + ' tags per out' : st.t ? 'Never tagged' : '';
  const tiles = [
    ['Matches', n(st.m), playTime(st.tp) + ' played'], ['Wins', n(st.w), pct, 'gold'], ['Tags', n(st.t), per], ['Times tagged', n(st.o), kd],
    ['Best match', n(st.best), st.best === 1 ? 'tag in one match' : 'tags in one match', 'gold'], ['Best chain', st.c >= 2 ? CHAIN[st.c].replace('!', '') : 'None yet', 'quick tags in a row'], ['Rounds won', n(st.r), ''], ['Grenade tags', n(st.g), ''],
    ['Tags while flying', n(st.a), ''], ['Flags hung', n(st.f), 'Center flag'], ['Zones held', n(st.z), 'Hold the zone'], ['Challenges done', n(st.d), 'daily challenges'],
  ];
  const g = $('carGrid'); g.textContent = '';
  for (const [label, val, sub, cls] of tiles) {
    const t = document.createElement('div'); t.className = 'carTile' + (cls ? ' ' + cls : '');
    const b = document.createElement('b'), sp = document.createElement('span'), em = document.createElement('em');
    b.textContent = val; sp.textContent = label; em.textContent = sub || '\u00a0'; t.append(b, sp, em); g.appendChild(t);
  }
  const fav = Object.keys(MODE_NAME).sort((a, b) => (st[b] || 0) - (st[a] || 0))[0], f = $('carFav'); f.textContent = '';
  if (st[fav] > 0) { const b = document.createElement('b'); b.textContent = MODE_NAME[fav]; f.append('Favorite mode: ', b, ' (' + st[fav] + (st[fav] === 1 ? ' match)' : ' matches)')); }
  else f.textContent = st.m ? 'Your favorite mode shows here after your next match.' : 'Play a match to start your career.';
  const pr = $('carPrac'); pr.textContent = '';
  if (st.pr > 0) { const b = document.createElement('b'); b.textContent = n(st.pb) + ' points'; pr.append('Practice best: ', b, ' (' + n(st.pr) + (st.pr === 1 ? ' run, ' : ' runs, ') + n(st.pu) + (st.pu === 1 ? ' bullseye)' : ' bullseyes)')); pr.title = n(st.ph) + ' targets hit in all'; }
  else pr.textContent = 'Try Target practice from the main menu.';
  renderAwards();
}
const MEDAL = '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="rib" d="M12.5 2h6.5l4 11h-6.5zM27.5 2H21l-4 11h6.5z"/><circle class="disc" cx="20" cy="24.5" r="11.5"/><path class="star" d="M20 17.6l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z"/></svg>';
function renderAwards() {
  const st = wallet.record, have = wallet.awards, g = $('carAwards'); g.textContent = '';
  $('awCount').textContent = AWARDS.filter(a => have.includes(a.id)).length + '/' + AWARDS.length;
  // the ones still to get first, closest to done at the top; then the ones you have
  const list = [...AWARDS].sort((a, b) => (have.includes(a.id) - have.includes(b.id)) || (have.includes(a.id) ? 0 : awardValue(st, b) / b.goal - awardValue(st, a) / a.goal));
  for (const a of list) {
    const done = have.includes(a.id), t = document.createElement('button'); t.type = 'button'; t.className = 'awTile t' + a.tier + (done ? ' done' : '');
    t.innerHTML = MEDAL; const nm = document.createElement('b'), tx = document.createElement('span'), foot = document.createElement('div'), em = document.createElement('em');
    nm.textContent = a.name; tx.textContent = a.text; foot.className = 'awFoot';
    if (done) em.textContent = 'Earned, +' + a.pay + ' coins';
    else { const bar = document.createElement('i'), fill = document.createElement('i'); bar.className = 'awBar'; fill.style.width = Math.round(Math.min(1, awardValue(st, a) / a.goal) * 100) + '%'; bar.appendChild(fill); foot.appendChild(bar); em.textContent = awardProgress(st, a); }
    foot.appendChild(em); t.append(nm, tx, foot); t.title = a.text + (done ? ' (earned)' : ', pays ' + a.pay + ' coins'); g.appendChild(t);
  }
}
let carTab = 'stats';
function setCarTab(tab) {
  if (tab === 'awards' && carTab !== 'awards') { const h = $('carStats').offsetHeight; $('carAwards').style.height = h > 80 ? h + 'px' : ''; }
  carTab = tab; $('carStats').classList.toggle('hidden', tab !== 'stats'); $('carAwards').classList.toggle('hidden', tab !== 'awards');
  for (const b of $('carTabs').querySelectorAll('button')) b.classList.toggle('on', b.dataset.t === tab);
}
for (const b of $('carTabs').querySelectorAll('button')) b.onclick = () => setCarTab(b.dataset.t);
addEventListener('resize', () => { if (carTab === 'awards') $('carAwards').style.height = ''; });
function openCareer() { renderCareer(); carTab = ''; setCarTab('stats'); show('career'); carOpen = true; }
function closeCareer() { carOpen = false; if (S.mode === 'menu') { show('menu'); padBackTo('carBtn'); } else hideScreens(); }
$('carBtn').onclick = () => openCareer();
$('carDone').onclick = () => closeCareer();
$('lobbyModeBtn').onclick = () => openModes('lobby');
$('modesDone').onclick = () => closeModes();
for (const c of document.querySelectorAll('.modeCard')) c.onclick = () => {
  if (modeFrom === 'lobby' && !S.host) return;
  settings.gm = c.dataset.m; localStorage.setItem('pp_mode', settings.gm);
  if (modeFrom === 'lobby') { S.gm = settings.gm; sendRoster(); }
  renderModes(); closeModes();
};
renderModes();
// which field: Mix takes turns between them all; the host's pick is the one everybody plays
const FIELDS = ['mix', 'classic', 'arena', 'lanes', 'sky'], fieldName = (f) => (LAYOUTS[f] ? LAYOUTS[f].name : 'Mix');
function renderFields() {
  for (const b of $('fieldSel').querySelectorAll('button')) b.classList.toggle('on', b.dataset.f === settings.field);
  const f = S.online && !S.host ? S.hostField || 'mix' : settings.field, c = $('lobbyField');
  c.querySelector('b').textContent = fieldName(f); c.disabled = S.online && !S.host;
  c.title = f === 'mix' ? 'Mix: the fields take turns' : 'Every match on ' + fieldName(f);
}
function pickField(f) { settings.field = FIELDS.includes(f) ? f : 'mix'; localStorage.setItem('pp_fieldpick', settings.field); renderFields(); if (S.mode === 'lobby' && S.host) sendRoster(); }
for (const b of $('fieldSel').querySelectorAll('button')) b.onclick = () => pickField(b.dataset.f);
$('lobbyField').onclick = () => { if (S.online && !S.host) return; pickField(FIELDS[(FIELDS.indexOf(settings.field) + 1) % FIELDS.length]); };
renderFields();
// sound and vibration switches (on the menu and the pause screen); vibration only where the phone supports it
const canBuzz = isTouch && typeof navigator.vibrate === 'function';
function buzz(ms) {
  if (settings.vibe) pad.rumble(Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms);
  if (canBuzz && settings.vibe) try { navigator.vibrate(ms); } catch (e) { /* not allowed here */ }
}
function renderToggles() { for (const b of document.querySelectorAll('.tgl')) { b.classList.toggle('on', !!settings[b.dataset.k]); b.classList.toggle('hidden', b.dataset.k === 'vibe' && !canBuzz); } }
for (const b of document.querySelectorAll('.tgl')) b.onclick = () => {
  const k = b.dataset.k; settings[k] = !settings[k]; localStorage.setItem('pp_' + k, settings[k] ? '1' : '0');
  if (k === 'sound') sfx.setMuted(!settings.sound); else if (k === 'lefty') applyControls(); else if (k === 'vibe') buzz(30);
  renderToggles();
};
sfx.setMuted(!settings.sound); renderToggles();
// time of day: only how it looks, so friends online can each pick their own
for (const b of $('lookSel').querySelectorAll('button')) b.onclick = () => { settings.look = b.dataset.l; localStorage.setItem('pp_look', settings.look); park.setLook(settings.look); sfx.night = settings.look === 'night'; renderSettings(); };
// ---------------- settings screen (from the main menu or the pause screen) ----------------
function openSettings() {
  setFrom = S.mode === 'game' ? 'pause' : 'menu';
  for (const b of $('quality').querySelectorAll('button')) b.disabled = S.mode === 'game'; // it reloads the page, so not in the middle of a match
  $('qNote').textContent = S.mode === 'game' ? 'Graphics can be changed from the main menu.' : 'Low runs best on older phones. Changing it restarts the game.';
  renderSettings(); show('settings');
}
function closeSettings() { if (!setFrom) return; const to = setFrom; setFrom = ''; if (to === 'pause' && S.mode === 'game' && S.paused) { show('pause'); padBackTo('pSetBtn'); } else if (to === 'menu' && S.mode === 'menu') { show('menu'); padBackTo('setBtn'); } else hideScreens(); }
function renderSettings() {
  $('sens').value = settings.sens; $('sensV').textContent = settings.sens.toFixed(2) + 'x';
  $('zsens').value = settings.zsens; $('zsensV').textContent = settings.zsens.toFixed(2) + 'x';
  $('fov').value = settings.fov; $('fovV').textContent = settings.fov + '\u00b0';
  for (const b of $('btnSize').querySelectorAll('button')) b.classList.toggle('on', +b.dataset.s === settings.bs);
  for (const b of $('lookSel').querySelectorAll('button')) b.classList.toggle('on', b.dataset.l === settings.look);
  for (const b of $('gyroSel').querySelectorAll('button')) b.classList.toggle('on', b.dataset.g === settings.gyro);
  $('gsens').value = settings.gsens; $('gsensV').textContent = settings.gsens.toFixed(2) + 'x';
  $('gyroRow').classList.toggle('hidden', !gyro.can); $('gyroSpeed').classList.toggle('hidden', !gyro.can || settings.gyro === 'off');
  $('gyroNote').classList.toggle('hidden', !gyro.note); $('gyroNote').textContent = gyro.note;
  renderToggles();
}
function applyControls() { document.body.classList.toggle('lefty', isTouch && settings.lefty); $('touch').style.setProperty('--bs', settings.bs); applyLayout(); }
// ---------------- moving the phone buttons ----------------
// Each button's spot is kept as a share of the screen's width and height, one set for right handed and one for left handed,
// so it lands in the same place when the phone turns or on a different sized screen.
const LAY_IDS = ['fireBtn', 'aimBtn', 'jetBtn', 'crouchBtn', 'nadeBtn'];
let layOpen = false, layFrom = '', layDrag = null;
const layKey = () => (settings.lefty ? 'l' : 'r');
function layLoad() { try { const o = JSON.parse(localStorage.getItem('pp_layout') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function layPlace(el, x, y) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = el.style.bottom = 'auto'; }
function applyLayout() {
  const L = layLoad()[layKey()], ok = !!L && LAY_IDS.every(id => Array.isArray(L[id]) && L[id].length === 2 && L[id].every(Number.isFinite));
  document.body.classList.toggle('customPad', ok);
  for (const id of LAY_IDS) { const el = $(id); if (ok) layPlace(el, L[id][0] * innerWidth, L[id][1] * innerHeight); else el.style.left = el.style.top = el.style.right = el.style.bottom = ''; }
  if (ok) for (const id of LAY_IDS) layClamp($(id)); // keep every button on a screen that got smaller
}
// where each button's middle is right now, from however it is placed
const layCenters = () => Object.fromEntries(LAY_IDS.map(id => { const r = $(id).getBoundingClientRect(); return [id, [r.left + r.width / 2, r.top + r.height / 2]]; }));
function layFreeze() { // switch the buttons to their own spots, right where they stand, before the first one moves
  if (document.body.classList.contains('customPad')) return;
  const C = layCenters(); document.body.classList.add('customPad'); for (const id of LAY_IDS) layPlace($(id), C[id][0], C[id][1]);
}
function layClamp(el, x, y) { // stay on the screen and clear of the pause button and the score at the top
  const r = el.getBoundingClientRect(), hw = r.width / 2, hh = r.height / 2;
  if (!r.width) return; // hidden right now: it is checked again when the buttons show
  if (x == null) { x = r.left + hw; y = r.top + hh; }
  layPlace(el, Math.max(hw + 6, Math.min(innerWidth - hw - 6, x)), Math.max(hh + 62, Math.min(innerHeight - hh - 6, y)));
}
function openLayout() { layFrom = setFrom; show('layout'); layOpen = true; document.body.classList.add('laying'); $('touch').classList.remove('out'); S.wasOut = false; applyLayout(); }
function endLayout() { if (!layOpen) return; layOpen = false; layDrag = null; document.body.classList.remove('laying'); for (const id of LAY_IDS) $(id).classList.remove('dragging'); }
function saveLayout() {
  if (!document.body.classList.contains('customPad')) return;
  const C = layCenters(), all = layLoad(); all[layKey()] = Object.fromEntries(LAY_IDS.map(id => [id, [+(C[id][0] / innerWidth).toFixed(4), +(C[id][1] / innerHeight).toFixed(4)]]));
  localStorage.setItem('pp_layout', JSON.stringify(all));
}
function closeLayout() { if (!layOpen) return; saveLayout(); endLayout(); setFrom = layFrom; renderSettings(); show('settings'); padBackTo('layBtn'); }
function resetLayout() { const all = layLoad(); delete all[layKey()]; localStorage.setItem('pp_layout', JSON.stringify(all)); applyLayout(); }
for (const id of LAY_IDS) $(id).addEventListener('pointerdown', (e) => {
  if (!layOpen || layDrag) return; e.preventDefault(); e.stopPropagation(); layFreeze();
  const el = $(id), r = el.getBoundingClientRect(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* fine without */ }
  layDrag = { el, pid: e.pointerId, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2) }; el.classList.add('dragging');
});
addEventListener('pointermove', (e) => { if (layDrag && e.pointerId === layDrag.pid) { e.preventDefault(); layClamp(layDrag.el, e.clientX - layDrag.ox, e.clientY - layDrag.oy); } });
const layUp = (e) => { if (layDrag && e.pointerId === layDrag.pid) { layDrag.el.classList.remove('dragging'); layDrag = null; } };
addEventListener('pointerup', layUp); addEventListener('pointercancel', layUp);
addEventListener('resize', () => { if (!layOpen || !layDrag) applyLayout(); });
$('layBtn').onclick = openLayout; $('layDone').onclick = closeLayout; $('layReset').onclick = resetLayout;
for (const [id, key, fix] of [['sens', 'sens', 2], ['zsens', 'zsens', 2], ['fov', 'fov', 0], ['gsens', 'gsens', 2]]) $(id).oninput = (e) => {
  settings[key] = +(+e.target.value).toFixed(fix); localStorage.setItem('pp_' + key, settings[key]); if (key === 'fov') resize(); renderSettings();
};
for (const b of $('btnSize').querySelectorAll('button')) b.onclick = () => { settings.bs = +b.dataset.s; localStorage.setItem('pp_bs', settings.bs); applyControls(); renderSettings(); };
$('pracBtn').onclick = startPractice; $('setBtn').onclick = openSettings; $('pSetBtn').onclick = openSettings; $('setDone').onclick = closeSettings;
document.body.classList.toggle('touchUI', isTouch); applyControls();
$('helpBtn').addEventListener('click', () => { // the controls text and the challenges share one spot so the menu stays short
  const open = $('help').classList.toggle('hidden') === false; $('chal').classList.toggle('hidden', open);
  $('helpBtn').textContent = open ? 'Challenges' : 'Controls'; $('helpBtn').setAttribute('aria-expanded', String(open));
});
renderChallenges();
$('help').textContent = isTouch ? 'Left thumb moves (push all the way to sprint). Right thumb aims. Hold the paint button to shoot and slide it to aim while you fire. Hold the flame button to fly with your jetpack. The scope button zooms, the arrows crouch, and the round button lobs your paint grenade (one each round). The speech button sends quick callouts to your team. Settings has look speed, button size and a left handed layout.' : 'WASD to move, Shift to sprint, Space to fly with your jetpack, mouse to aim, left click to shoot, right click to zoom, C to crouch, G to lob your paint grenade (one each round), Esc to pause. T opens quick callouts and a number key sends one. A game controller works too: left stick moves, right stick aims, right trigger shoots, left trigger zooms, A flies, B crouches, X throws the grenade, Y opens callouts and Start pauses.';
$('code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
$('soloBtn').onclick = () => {
  sfx.unlock(); goFullscreen();
  S.online = false; S.host = true; S.myId = 'h'; S.players = []; S.fill = true; S.gm = settings.gm; S.size = settings.size; S.len = settings.len;
  S.me = makePlayer('h', myName(), 'blue', false); S.me.outfit = { ...wallet.eq }; S.me.gk = settings.gk; S.players.push(S.me);
  hostRoster(); enterGame(); lockPointer(); startMatch();
};
$('hostBtn').onclick = async () => {
  sfx.unlock(); goFullscreen();
  const net = setupNet(); if (!net.available()) { toast('Online play could not load. Check your connection.'); S.net = null; return; }
  $('hostBtn').disabled = true; toast('Opening a room...');
  try {
    await net.host();
    S.online = true; S.host = true; S.myId = 'h'; S.players = []; S.fill = true; S.gm = settings.gm; S.size = settings.size; S.len = settings.len;
    S.me = makePlayer('h', myName(), 'blue', false); S.me.outfit = { ...wallet.eq }; S.me.gk = settings.gk; S.players.push(S.me);
    showLobby(); $('toast').classList.remove('show');
  } catch (e) { toast(e.message); net.close(); S.net = null; }
  $('hostBtn').disabled = false;
};
// invite links: ?join=CODE opens the game with the code typed in, so a friend only has to tap Join
const PUBLIC_URL = 'https://bdoggzz.github.io/sonoran-strike/';
function inviteUrl(code) { const web = /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname); return (web ? location.origin + location.pathname : PUBLIC_URL) + '?join=' + code; }
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* older browsers */ }
  const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* no clipboard */ } ta.remove(); return ok;
}
// a QR code of the invite link, for friends in the same room to scan with their phone camera
async function openQr() {
  if (S.mode !== 'lobby' || !S.net || !S.net.code) return;
  const code = S.net.code.toUpperCase(), url = inviteUrl(code);
  let qrcode; try { qrcode = (await import('./vendor/qrcode.js')).default; } catch (e) { toast('The QR code could not load. Use Invite instead.'); return; }
  if (S.mode !== 'lobby') return;
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(), m = 4, W = n + m * 2; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
  $('qrImg').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + W + '" shape-rendering="crispEdges" role="img" aria-label="QR code to join room ' + code + '"><rect width="' + W + '" height="' + W + '" fill="#fff"/><path d="' + d + '" fill="#10131a"/></svg>';
  $('qrCode').textContent = code; renderQrWho(); show('qr'); qrOpen = true;
}
function renderQrWho() { const names = S.players.filter(p => !p.isBot).map(p => p.name); $('qrWho').textContent = names.length > 1 ? 'In the lobby: ' + names.join(', ') : 'Waiting for friends to join.'; }
function closeQr() { qrOpen = false; if (S.mode === 'lobby') { show('lobby'); renderLobby(); padBackTo('qrBtn'); } }
$('qrBtn').onclick = () => openQr();
$('qrDone').onclick = () => closeQr();
// the phone's own share sheet (in the Android app or a browser that has one); true if it was shown, even if cancelled
async function shareSheet(text, url, dialogTitle) {
  const cap = window.Capacitor; let NativeShare = null;
  try { if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.isPluginAvailable('Share')) NativeShare = cap.registerPlugin('Share'); } catch (e) { /* not in the app */ }
  if (NativeShare) { try { await NativeShare.share({ title: 'Paintball Park', text, url, dialogTitle }); return true; } catch (e) { if (/cancel/i.test(String(e && e.message))) return true; } }
  if (navigator.share) { try { await navigator.share({ title: 'Paintball Park', text, url }); return true; } catch (e) { if (e && e.name === 'AbortError') return true; } }
  return false;
}
$('inviteBtn').onclick = async () => {
  if (!S.net || !S.net.code) return; const code = S.net.code.toUpperCase(), url = inviteUrl(code);
  if (await shareSheet('Play paintball with me in Paintball Park. Room code ' + code + '.', url, 'Invite friends')) return;
  toast(await copyText(url) ? 'Invite link copied. Send it to your friends.' : 'Room code ' + code + ': friends type it and tap Join.');
};
// sharing how it went: your practice score, or the match result and your tags, with a link to the game
function resultText() {
  if (S.gm === 'practice' && S.prac) { const R = S.prac; return 'I scored ' + R.score + ' points in Target practice in Paintball Park' + (R.score > R.best ? ', a new best' : '') + '. Can you beat it?'; }
  const me = S.me; if (!me) return '';
  const w = S.scores.blue > S.scores.red ? 'blue' : 'red', won = me.team === w, tags = me.tags || 0;
  return (won ? 'Won' : 'Played') + ' a paintball match in Paintball Park, Blue ' + S.scores.blue + ' to Red ' + S.scores.red + ', with ' + tags + (tags === 1 ? ' tag' : ' tags') + '. Come play with me.';
}
$('shareBtn').onclick = async () => {
  const text = resultText(), url = PUBLIC_URL; if (!text) return;
  if (await shareSheet(text, url, 'Share your result')) return;
  toast(await copyText(text + ' ' + url) ? 'Copied. Paste it to your friends.' : 'Sharing is not available here.');
};
{
  const q = new URLSearchParams(location.search), jc = (q.get('join') || '').replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
  if (jc.length === 4) {
    $('code').value = jc; $('joinBtn').classList.add('pulse');
    q.delete('join'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    setTimeout(() => toast('Room ' + jc + ' is ready. Tap Join.'), 600);
  }
}
$('joinBtn').onclick = async () => {
  const code = $('code').value.trim(); if (code.length !== 4) { toast('Type the 4 letter room code first'); return; }
  sfx.unlock(); goFullscreen();
  const net = setupNet(); if (!net.available()) { toast('Online play could not load. Check your connection.'); S.net = null; return; }
  $('joinBtn').disabled = true; toast('Joining ' + code.toUpperCase() + '...');
  try { S.online = true; S.host = false; S.players = []; await net.join(code); net.toHost({ t: 'hello', name: myName(), o: encode(wallet.eq), lv: myLevel(), gk: settings.gk }); }
  catch (e) { toast(e.message); net.close(); S.net = null; S.online = false; S.host = true; }
  $('joinBtn').disabled = false;
};
$('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
$('toBlue').onclick = () => switchTeam('blue'); $('toRed').onclick = () => switchTeam('red');
function switchTeam(team) {
  if (!S.me) return;
  if (S.host) { if (S.players.filter(p => !p.isBot && p.team === team).length >= MAX_HUMANS) return; S.me.team = team; vm.setTeam(TEAM[team], S.me.outfit.gun); hostRoster(); placeTeams(); sendRoster(); }
  else S.net.toHost({ t: 'team', team });
}
$('fill').onchange = (e) => { if (!S.host) return; S.fill = e.target.checked; hostRoster(); placeTeams(); sendRoster(); };
$('startBtn').onclick = () => { if (!S.host) return; goFullscreen(); if (S.online) S.net.broadcast({ t: 'start' }); enterGame(); lockPointer(); startMatch(); };
$('leaveBtn').onclick = () => leaveToMenu();
$('pauseBtn').onclick = () => pause();
$('talkBtn').onclick = () => toggleTalk();
$('resumeBtn').onclick = () => resume();
$('quitBtn').onclick = () => leaveToMenu();
$('againBtn').onclick = () => { if (S.gm === 'practice' && !S.online) startPractice(); else if (S.online) { if (S.host) { S.net.broadcast({ t: 'lobby' }); showLobby(); } } else { enterGame(); lockPointer(); startMatch(); } };
$('menuBtn').onclick = () => leaveToMenu();
$('endShopBtn').onclick = () => { leaveToMenu(); openShop(); };
// ---------------- the outfit shop ----------------
// your player stands in the park beside the menu; tap an item to try it on, then wear it or buy it
const SHOP_AT = { x: 24, z: 6, yaw: Math.PI * 0.65 }; // on the lawn beside the field, facing the sun, with trees and hills behind
const shop = { at: SHOP_AT, open: false, slot: 'head', sel: null, team: 'blue', avatar: null, key: '', spin: 0.45, vel: 0, drag: null, t: 0 };
function previewFit() { return { ...wallet.eq, [shop.slot]: shop.sel }; }
function openShop() {
  if (S.mode !== 'menu') return;
  shop.open = true; shop.sel = wallet.eq[shop.slot]; shop.spin = facing(shop.slot); shop.vel = 0; shop.turn = 0;
  markSeen(wallet.w); show('shop'); renderShop();
}
function closeShop() {
  shop.open = false; shop.avatar?.dispose(); shop.avatar = null; shop.key = ''; puffs.clear(); bursts.clear();
  camera.clearViewOffset(); applyFov(); show('menu');
}
function renderShop() {
  for (const b of $('shopTabs').querySelectorAll('button')) b.classList.toggle('on', b.dataset.s === shop.slot);
  // the Marker tab also picks the marker type (free, any time): how it fires, not just how it looks
  $('kindRow').classList.toggle('hidden', shop.slot !== 'gun');
  for (const b of $('gunKind').querySelectorAll('button')) b.classList.toggle('on', b.dataset.k === settings.gk);
  $('kindNote').innerHTML = '<b>' + GUNS[settings.gk].name + ':</b> ' + GUNS[settings.gk].text;
  for (const b of $('shopTeam').querySelectorAll('button')) b.classList.toggle('on', b.dataset.t === shop.team);
  const grid = $('shopGrid'); grid.innerHTML = '';
  for (const it of ITEMS[shop.slot]) {
    const c = document.createElement('button'); c.className = 'card' + (it.id === shop.sel ? ' sel' : '');
    const nm = document.createElement('b'); nm.textContent = it.name; c.appendChild(nm);
    const tag = document.createElement('span');
    if (wallet.eq[shop.slot] === it.id) { tag.className = 'wear'; tag.textContent = 'Wearing'; }
    else if (wallet.owns(shop.slot, it.id)) { tag.className = 'own'; tag.textContent = it.price ? 'Owned' : 'Free'; }
    else { tag.innerHTML = '<i class="coin"></i>'; tag.append(String(it.price)); }
    c.appendChild(tag); c.onclick = () => { shop.sel = it.id; sfx.unlock(); renderShop(); };
    grid.appendChild(c);
  }
  const it = itemOf(shop.slot, shop.sel), act = $('shopAct'), owned = wallet.owns(shop.slot, it.id), need = it.price - wallet.coins;
  act.disabled = false; act.classList.remove('gBuy');
  if (wallet.eq[shop.slot] === it.id) { act.textContent = 'Wearing'; act.disabled = true; }
  else if (owned) act.textContent = 'Wear';
  else if (account.enabled && !account.user) { act.textContent = account.busy ? 'Signing in...' : 'Sign in with Google to buy'; act.classList.add('gBuy'); act.disabled = account.busy; }
  else if (need > 0) { act.textContent = 'Need ' + need + ' more coins'; act.disabled = true; }
  else act.textContent = 'Buy for ' + it.price;
  $('shopNote').textContent = account.enabled && !account.user ? 'Sign in with Google to buy outfits and keep them on every device. Earn coins by playing.'
    : 'Earn coins by playing: ' + PAY.tag + ' a tag, ' + PAY.round + ' a round win, ' + PAY.match + ' a match win (more against Hard bots), plus ' + PAY.daily + ' for your first win each day.';
  showCoins();
}
$('shopBtn').onclick = () => { sfx.unlock(); openShop(); };
$('shopClose').onclick = () => closeShop();
// on the jetpack tab the player turns around so you can see the pack and its flame
const facing = (slot) => slot === 'jet' ? Math.PI - 0.55 : slot === 'gun' ? -Math.PI / 2 + 0.5 : 0.45;
for (const b of $('shopTabs').querySelectorAll('button')) b.onclick = () => {
  if (b.dataset.s === shop.slot) return;
  const was = facing(shop.slot); shop.slot = b.dataset.s; shop.sel = wallet.eq[shop.slot];
  const to = facing(shop.slot); if (to !== was) { const cur = shop.spin % (Math.PI * 2); shop.turn = to - cur + Math.round((cur - to) / (Math.PI * 2)) * Math.PI * 2; shop.vel = 0; }
  renderShop();
};
for (const b of $('shopTeam').querySelectorAll('button')) b.onclick = () => { shop.team = b.dataset.t; renderShop(); };
for (const b of $('gunKind').querySelectorAll('button')) b.onclick = () => {
  if (b.dataset.k === settings.gk) return;
  settings.gk = gunKind(b.dataset.k); try { localStorage.setItem('pp_gun', settings.gk); } catch (e) { /* private mode */ }
  vm.setKind(settings.gk); if (S.me) S.me.gk = settings.gk; sfx.beep(false); renderShop();
};
$('shopAct').onclick = () => {
  const it = itemOf(shop.slot, shop.sel);
  if (wallet.owns(shop.slot, it.id)) { wallet.equip(shop.slot, it.id); sfx.beep(false); }
  else if (account.enabled && !account.user) { account.signIn(); return; }
  else if (wallet.buy(shop.slot, it.id)) { sfx.hitConfirm(); toast(it.name + ' unlocked'); }
  renderShop();
};
// drag the player around to see the outfit from every side
$('shop').addEventListener('pointerdown', (e) => { if (e.target !== $('shop')) return; shop.drag = { x: e.clientX, id: e.pointerId, t: performance.now() }; shop.vel = 0; });
addEventListener('pointermove', (e) => {
  const d = shop.drag; if (!d || e.pointerId !== d.id) return;
  const now = performance.now(), dx = (e.clientX - d.x) * 0.012; shop.spin += dx; shop.vel = dx / Math.max(0.008, (now - d.t) / 1000) * 0.5; d.x = e.clientX; d.t = now;
});
addEventListener('pointerup', (e) => { if (shop.drag && e.pointerId === shop.drag.id) shop.drag = null; });
addEventListener('pointercancel', () => { shop.drag = null; });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && layOpen) closeLayout(); else if (e.code === 'Escape' && shop.open) closeShop(); else if (e.code === 'Escape' && setFrom) closeSettings(); else if (e.code === 'Escape' && modeFrom) closeModes(); else if (e.code === 'Escape' && carOpen) closeCareer(); else if (e.code === 'Escape' && qrOpen) closeQr(); });
function updateShop(dt) {
  if (!shop.open) return;
  const fit = previewFit(), key = encode({ ...fit, pop: 'none' }) + shop.team + settings.gk; // a burst does not change the player
  if (shop.slot === 'pop' && shop.popSel !== shop.sel) { shop.popSel = shop.sel; shop.popT = 0.12; bursts.clear(); } // a new pick shows right away
  if (key !== shop.key) { // dress the preview in what is picked
    shop.avatar?.dispose(); shop.key = key;
    shop.avatar = new Avatar({ name: '', team: TEAM[shop.team], seed: 7, outfit: { ...fit, gk: settings.gk } }, settings.quality);
    scene.add(shop.avatar.group);
  }
  shop.t += dt;
  if (!shop.drag) { shop.vel *= Math.exp(-3 * dt); shop.spin += (shop.vel + 0.25) * dt; }
  if (shop.turn) { const k = shop.turn * Math.min(1, dt * 6); shop.spin += k; shop.turn -= k; if (Math.abs(shop.turn) < 0.002 || shop.drag) shop.turn = 0; } // a quick smooth turn
  const fly = shop.slot === 'jet', A = shop.avatar, gun = shop.slot === 'gun';
  A.group.visible = !gun;
  if (gun) { // the marker on its own, turning on a stand in the open space beside the panel
    vm.setTeam(TEAM[shop.team], shop.sel);
    const W = innerWidth, panel = $('shop').querySelector('.shopPanel').getBoundingClientRect(), cx = (Math.min(W, panel.right) + W) / 2;
    vm.showcase(camera, scene.environment, park.sunDir, cx / W * 2 - 1, shop.spin);
  }
  shop.hover = (shop.hover || 0) + ((fly ? 0.55 + Math.sin(shop.t * 2.2) * 0.06 : 0) - (shop.hover || 0)) * Math.min(1, dt * 4);
  A.update(dt, { x: shop.at.x, y: shop.hover, z: shop.at.z, yaw: shop.at.yaw + shop.spin, pitch: 0, crouch: false, speed: 0, air: shop.hover > 0.08, jet: fly });
  if (shop.slot === 'pop' && (shop.popT -= dt) <= 0) { // the burst pops beside the player's head, again and again
    shop.popT = 1.5; burstAt.set(shop.at.x, 1.02, shop.at.z).addScaledVector(burstSide.setFromMatrixColumn(camera.matrixWorld, 0), 0.82);
    bursts.pop(shop.sel, burstAt, TEAM[shop.team].paintCss, camera, 0.9);
  } else if (shop.slot !== 'pop' && shop.popSel) { shop.popSel = null; bursts.clear(); }
  if (fly && A.group.visible) {
    shop.puffT = (shop.puffT || 0) - dt;
    if (shop.puffT <= 0) { shop.puffT = 1 / 14; const n = A.nozzles(nozA)[(shop.puffN = (shop.puffN || 0) + 1) & 1], r = () => (Math.random() - 0.5) * 0.6; puffs.emit(n, r(), -2.6, r(), 0.1, 0.45, puffColor(fit.jet, puffC, T)); }
  }
}
const burstAt = new THREE.Vector3(), burstSide = new THREE.Vector3();
// the camera looks at the player from the front, shifted so they stand in the open space right of the panel
function shopCamera() {
  const W = innerWidth, H = innerHeight, panel = $('shop').querySelector('.shopPanel').getBoundingClientRect();
  const cx = (Math.min(W, panel.right) + W) / 2, off = Math.round(W / 2 - cx);
  if (shop.off !== off || shop.W !== W || shop.H !== H) { shop.off = off; shop.W = W; shop.H = H; camera.setViewOffset(W, H, off, 0, W, H); }
  const tall = W / H < 1.2; camera.fov = tall ? 44 : 30; camera.updateProjectionMatrix();
  const A = shop.at, f = fwdOf(A.yaw), dist = A.dist || 5.4, ly = 1.0 + (shop.hover || 0) * 0.6;
  camera.position.set(A.x + f.x * dist, ly + 0.3, A.z + f.z * dist); camera.lookAt(A.x, ly, A.z);
}

// ---------------- Google account ----------------
function renderAccount() {
  const on = account.enabled, inn = !!account.user;
  $('gBtn').classList.toggle('hidden', !on || inn); $('gTxt').textContent = account.busy ? 'Signing in...' : 'Sign in with Google'; $('gBtn').disabled = account.busy;
  $('acctIn').classList.toggle('hidden', !inn); $('acctName').textContent = inn ? account.name : '';
  if (inn && !settings.name) { settings.name = account.name.split(' ')[0].replace(/[^\w .'-]/g, '').slice(0, 14); nameIn.value = settings.name; localStorage.setItem('pp_name', settings.name); }
  if (shop.open) renderShop(); showCoins();
}
account.onChange = renderAccount; account.onError = (m) => toast(m);
$('gBtn').onclick = () => account.signIn();
$('outBtn').onclick = async () => { await account.signOut(); wallet.reset(); renderAccount(); toast('Signed out. Your outfits are saved in your Google account.'); };
$('delBtn').onclick = async () => {
  if (!confirm('Delete your coins, outfits and sign in from Paintball Park? This cannot be undone.')) return;
  if (await account.deleteData()) { wallet.reset(); renderAccount(); toast('Your account data was deleted'); }
};
renderAccount(); account.init();
// Android app: the back button steps back through the screens (shop, pause, menu) instead of closing the game,
// and switching to another app pauses a game against bots
{
  const cap = window.Capacitor; let App = null, backAt = -1e9;
  try { if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.isPluginAvailable('App')) App = cap.registerPlugin('App'); } catch (e) { /* not in the app */ }
  if (App) {
    App.addListener('backButton', () => {
      if (layOpen) closeLayout();
      else if (shop.open) closeShop();
      else if (setFrom) closeSettings();
      else if (modeFrom) closeModes();
      else if (carOpen) closeCareer();
      else if (qrOpen) closeQr();
      else if (S.mode === 'game') { if (S.ended) leaveToMenu(); else if (S.paused) resume(); else pause(); }
      else if (S.mode === 'lobby') leaveToMenu();
      else if (performance.now() - backAt < 2200) App.exitApp(); // a second press closes the app
      else { backAt = performance.now(); toast('Press back again to exit'); }
    });
    App.addListener('pause', () => { if (S.mode === 'game' && !S.online) pause(); });
  }
}
// install the web version like an app (Chrome and Edge offer this; the Android app does not need it)
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (!account.native) $('installBtn').classList.remove('hidden'); });
addEventListener('appinstalled', () => { installEvt = null; $('installBtn').classList.add('hidden'); });
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { /* closed */ } installEvt = null; $('installBtn').classList.add('hidden'); };


// ---------------- controls ----------------
const keys = {};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') && celeSkip()) { e.preventDefault(); return; }
  if (e.code === 'Space' && S.mode === 'game') e.preventDefault(); // Space is the jetpack, never a page scroll or a button press
  if (S.mode === 'game' && (e.code === 'KeyC' || e.code === 'ControlLeft') && S.me && S.me.alive) { S.me.crouch = !S.me.crouch; }
  if (S.mode === 'game' && e.code === 'KeyT') toggleTalk();
  if (S.mode === 'game' && (e.code === 'KeyG' || e.code === 'KeyQ') && !e.repeat) throwNade();
  if (talkOpen && /^Digit[1-9]$/.test(e.code)) { const n = +e.code.slice(5) - 1; if (n < talkIdx.length) say(talkIdx[n]); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', (e) => {
  if (S.mode !== 'game' || isTouch || celeSkip()) return;
  if (document.pointerLockElement !== canvas) { if (!S.paused && !S.ended) lockPointer(); return; }
  if (e.button === 0) { if (S.me && !S.me.alive) nextSpec(); else S.firing = true; }
  if (e.button === 2) S.aiming = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) S.firing = false; if (e.button === 2) S.aiming = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || !S.me || S.paused) return;
  const k = 0.0022 * settings.sens * zoomK(); S.me.yaw -= e.movementX * k; S.me.pitch = THREE.MathUtils.clamp(S.me.pitch - e.movementY * k * invK(), -1.4, 1.4); S.lookDX = e.movementX; S.lookDY = e.movementY;
});
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && S.mode === 'game' && !isTouch && !S.ended && !S.paused) pause(); });
// touch: left side moves (a stick appears where you put your thumb), right side aims, buttons shoot and crouch
const touch = { stick: null, sx: 0, sy: 0, mx: 0, my: 0, look: null, lx: 0, ly: 0, fire: null, jet: null };
const stickEl = $('stick'), knob = $('knob');
// zoomed in, the view narrows, so turning slows to match; the Zoomed look setting scales that up or down
const zoomK = () => (1 + (settings.zsens - 1) * view.zoom) / (1 + zoomDepth() * view.zoom), invK = () => (settings.invert ? -1 : 1);
// ---------------- gyro aiming: turn the phone to aim, on its own or only while zoomed in ----------------
// Turning left and right follows the real world's up (from the phone's gravity reading), so turning your body turns you
// in the game however far back you tilt the phone; tilting up and down follows the screen. Tiny shakes are filtered out.
const gyro = { can: isTouch && typeof DeviceMotionEvent !== 'undefined', on: false, last: 0, up: null, sign: 0, seen: false, note: '' };
function gyroAxes() { // the screen's right and up directions in the phone's own axes, for how it is held right now
  let a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
  a = ((Math.round(a / 90) * 90) % 360 + 360) % 360;
  return a === 90 ? [[0, -1], [1, 0]] : a === 180 ? [[-1, 0], [0, -1]] : a === 270 ? [[0, 1], [-1, 0]] : [[1, 0], [0, 1]];
}
function onMotion(e) {
  const rr = e.rotationRate, now = performance.now(), dt = (now - gyro.last) / 1000; gyro.last = now;
  if (!rr || rr.beta == null) return; gyro.seen = true;
  const [r, u] = gyroAxes(), D = Math.PI / 180, bx = rr.beta || 0, gy = rr.gamma || 0, gz = rr.alpha || 0;
  const wr = (bx * r[0] + gy * r[1]) * D, wu = (bx * u[0] + gy * u[1]) * D, wn = gz * D; // turning speed about the screen's right, up and facing directions
  // which way is up, smoothed: from gravity when the phone reports it, flipped if needed so up points out of the top or the face of the screen
  const g = e.accelerationIncludingGravity;
  if (g && g.x != null) {
    const gr = g.x * r[0] + g.y * r[1], gu = g.x * u[0] + g.y * u[1], gn = g.z || 0, m = Math.hypot(gr, gu, gn);
    if (m > 4 && m < 16) {
      gyro.sign = THREE.MathUtils.clamp(gyro.sign + (gu + gn) * 0.02, -3, 3); const sg = gyro.sign >= 0 ? 1 : -1;
      const v = [sg * gr / m, sg * gu / m, sg * gn / m];
      if (!gyro.up) gyro.up = v; else for (let i = 0; i < 3; i++) gyro.up[i] += (v[i] - gyro.up[i]) * 0.12;
    }
  }
  if (!(dt > 0 && dt < 0.1) || !S.me || !S.me.alive || S.mode !== 'game' || S.paused || S.ended || S.cele) return;
  if (settings.gyro === 'zoom' && !(S.aiming || view.zoom > 0.3)) return;
  const up = gyro.up, um = up ? Math.hypot(up[1], up[2]) : 0;
  let yaw = wu; // player space: turning about the world's up, a little relaxed so a tilted phone still turns fully
  if (up && um > 0.2) { const w = (wu * up[1] + wn * up[2]) / um, cap = Math.hypot(wu, wn); yaw = Math.sign(w) * Math.min(Math.abs(w) * 1.41, cap); }
  let pitch = wr;
  const sp = Math.hypot(yaw, pitch), soft = 0.02; if (sp < soft) { yaw *= sp / soft; pitch *= sp / soft; } // about one degree a second: hand shake, not aim
  const k = settings.gsens * zoomK();
  S.me.yaw += yaw * dt * k; S.me.pitch = THREE.MathUtils.clamp(S.me.pitch + pitch * dt * k * invK(), -1.4, 1.4);
}
function setGyro() {
  const want = gyro.can && settings.gyro !== 'off';
  if (want && !gyro.on) { addEventListener('devicemotion', onMotion); gyro.on = true; gyro.last = performance.now(); }
  if (!want && gyro.on) { removeEventListener('devicemotion', onMotion); gyro.on = false; gyro.up = null; }
}
// iPhones ask before a page can read motion; the question has to come from a tap, so it is asked when you pick gyro aim
async function pickGyro(m) {
  gyro.note = '';
  if (m !== 'off' && typeof DeviceMotionEvent.requestPermission === 'function') {
    let res = 'granted'; try { res = await DeviceMotionEvent.requestPermission(); } catch (e) { res = 'unknown'; } // if the question fails, the check below tells whether motion comes through anyway
    if (res === 'denied') { m = 'off'; gyro.note = 'Motion access was turned down. You can allow it in your browser settings.'; }
  }
  settings.gyro = m; localStorage.setItem('pp_gyro', m); setGyro(); renderSettings();
  if (m !== 'off') setTimeout(() => { if (gyro.on && !gyro.seen) { gyro.note = 'No motion has come through yet, so gyro aim may not work here. Your browser may need motion access allowed in its settings.'; renderSettings(); } }, 1500);
}
for (const b of $('gyroSel').querySelectorAll('button')) b.onclick = () => pickGyro(b.dataset.g);
setGyro();
function touchLook(dx, dy) { // small moves stay precise, quick swipes turn further
  const sp = Math.hypot(dx, dy), accel = 1 + Math.min(sp, 40) / 40 * 0.7;
  const k = 0.0042 * settings.sens * (S.assist || 1) * accel * zoomK();
  S.me.yaw -= dx * k; S.me.pitch = THREE.MathUtils.clamp(S.me.pitch - dy * k * invK(), -1.4, 1.4); S.lookDX = dx * 2; S.lookDY = dy * 2;
}
function onTouchStart(e) {
  if (celeSkip()) { e.preventDefault(); return; }
  if (S.mode !== 'game' || S.paused || S.ended) return;
  for (const t of e.changedTouches) {
    const el = document.elementFromPoint(t.clientX, t.clientY);
    if (el && el.closest('#fireBtn')) { touch.fire = t.identifier; touch.fx = t.clientX; touch.fy = t.clientY; if (S.me && !S.me.alive) nextSpec(); else S.firing = true; $('fireBtn').classList.add('down'); continue; }
    if (el && el.closest('#jetBtn')) { if (touch.jet === null) { touch.jet = t.identifier; touch.jx = t.clientX; touch.jy = t.clientY; $('jetBtn').classList.add('down'); } continue; }
    if (el && el.closest('#aimBtn')) { if (S.me && S.me.alive) { S.aiming = !S.aiming; $('aimBtn').classList.toggle('on', S.aiming); } continue; }
    if (el && el.closest('#crouchBtn')) { if (S.me && S.me.alive) { S.me.crouch = !S.me.crouch; $('crouchBtn').classList.toggle('on', S.me.crouch); } continue; }
    if (el && el.closest('#nadeBtn')) { throwNade(); $('nadeBtn').classList.add('down'); setTimeout(() => $('nadeBtn').classList.remove('down'), 160); continue; }
    if (el && el.closest('#pauseBtn')) { pause(); continue; }
    if (el && el.closest('#talkBtn')) { toggleTalk(); continue; }
    if (el && el.closest('.qBtn')) { say(+el.closest('.qBtn').dataset.i); continue; }
    if (talkOpen) toggleTalk(false); // a tap anywhere else closes the list
    if ((settings.lefty ? t.clientX > innerWidth * 0.58 : t.clientX < innerWidth * 0.42) && touch.stick === null) { touch.stick = t.identifier; touch.sx = t.clientX; touch.sy = t.clientY; touch.mx = touch.my = 0; stickEl.style.left = (t.clientX - 64) + 'px'; stickEl.style.top = (t.clientY - 64) + 'px'; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); knob.style.transform = ''; }
    else if (touch.look === null) { touch.look = t.identifier; touch.lx = t.clientX; touch.ly = t.clientY; touch.tapT = performance.now(); touch.moved = 0; }
  }
  e.preventDefault();
}
function onTouchMove(e) {
  if (S.mode !== 'game') return;
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stick) {
      let dx = t.clientX - touch.sx, dy = t.clientY - touch.sy; const d = Math.hypot(dx, dy), m = 52 * settings.bs;
      if (d > m) { dx = dx / d * m; dy = dy / d * m; }
      touch.mx = dx / m; touch.my = dy / m; knob.style.transform = `translate(${dx / settings.bs}px, ${dy / settings.bs}px)`; // the stick is drawn scaled
    } else if (t.identifier === touch.look && S.me) {
      const dx = t.clientX - touch.lx, dy = t.clientY - touch.ly; touch.lx = t.clientX; touch.ly = t.clientY; touch.moved += Math.abs(dx) + Math.abs(dy);
      touchLook(dx, dy);
    } else if (t.identifier === touch.fire && S.me && S.me.alive) { // keep your thumb on fire and slide it to aim while shooting
      const dx = t.clientX - touch.fx, dy = t.clientY - touch.fy; touch.fx = t.clientX; touch.fy = t.clientY;
      touchLook(dx, dy);
    } else if (t.identifier === touch.jet && S.me && S.me.alive) { // the same on the jetpack button: fly and aim with one thumb
      const dx = t.clientX - touch.jx, dy = t.clientY - touch.jy; touch.jx = t.clientX; touch.jy = t.clientY;
      touchLook(dx, dy);
    }
  }
  e.preventDefault();
}
function onTouchEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stick) { touch.stick = null; touch.mx = touch.my = 0; stickEl.classList.remove('on'); stickEl.style.left = stickEl.style.top = stickEl.style.bottom = ''; knob.style.transform = ''; }
    else if (t.identifier === touch.look) { touch.look = null; if (S.me && !S.me.alive && touch.moved < 12 && performance.now() - touch.tapT < 300) nextSpec(); }
    else if (t.identifier === touch.fire) { touch.fire = null; S.firing = false; $('fireBtn').classList.remove('down'); }
    else if (t.identifier === touch.jet) { touch.jet = null; $('jetBtn').classList.remove('down'); }
  }
}
addEventListener('touchstart', onTouchStart, { passive: false });
addEventListener('touchmove', onTouchMove, { passive: false });
addEventListener('touchend', onTouchEnd); addEventListener('touchcancel', onTouchEnd);

// ---------------- game controllers ----------------
// in a match: left stick moves (all the way to sprint, or click it), right stick aims, right trigger shoots,
// left trigger zooms, A flies, B crouches, X or RB throws the grenade, Y opens callouts, Start pauses.
// Everywhere else the D-pad or left stick moves a highlight between the buttons, A presses, B goes back
const pad = new Pad(); let padSel = null, padFire = false, padAim = false, talkSel = 0;
const padFirst = { layout: 'layDone', menu: 'soloBtn', end: 'againBtn', pause: 'resumeBtn', lobby: 'startBtn', shop: 'shopClose', settings: 'setDone', modes: 'modesDone', career: 'carDone', qr: 'qrDone' };
function padMark(el) {
  if (padSel === el) return; padSel?.classList.remove('padSel'); padSel = el;
  const ae = document.activeElement; if (ae && ae.tagName === 'INPUT' && ae !== el) ae.blur(); // done typing a name or code
  if (el) { el.classList.add('padSel'); el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
}
// back from a screen with the controller: the highlight returns to the button that opened it
function padBackTo(id) { const el = $(id); if (pad.active && el && !el.disabled) padMark(el); }
function padOff() { if (!pad.active) return; pad.active = false; padMark(null); document.body.classList.remove('padNav'); $('nadeKey').querySelector('kbd').textContent = 'G'; }
addEventListener('mousemove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) padOff(); });
addEventListener('touchstart', padOff, { passive: true });
function padFrame(dt) {
  if (!pad.poll() || !pad.active) { if (padFire) { S.firing = false; padFire = false; } if (padAim) { S.aiming = false; padAim = false; } return; }
  if (!document.body.classList.contains('padNav')) { document.body.classList.add('padNav'); $('nadeKey').querySelector('kbd').textContent = 'X'; }
  const screen = SCREENS.map(id => $(id)).find(e => !e.classList.contains('hidden'));
  if (screen) { padMenu(screen, dt); return; }
  padMark(null);
  if (S.mode === 'game' && S.phase === 'matchEnd') { if (pad.hit(BTN.A) || pad.hit(BTN.B) || pad.hit(BTN.START)) { pad.eat(BTN.A); celeSkip(); } return; }
  if (S.mode !== 'game' || !S.me) return;
  if (pad.hit(BTN.START) || pad.hit(BTN.BACK)) { pause(); return; }
  const P = S.me;
  if (talkOpen) { // pick a callout: up and down, A sends, B or Y closes
    const d = pad.nav(dt), n = talkIdx.length;
    if (d === 'up' || d === 'left') talkSel = (talkSel + n - 1) % n; else if (d === 'down' || d === 'right') talkSel = (talkSel + 1) % n;
    [...$('talkMenu').children].forEach((b, i) => b.classList.toggle('padSel', i === talkSel));
    if (pad.hit(BTN.A)) { pad.eat(BTN.A); say(talkIdx[talkSel]); } else if (pad.hit(BTN.B) || pad.hit(BTN.Y)) toggleTalk(false);
    return;
  }
  if (pad.hit(BTN.Y)) { toggleTalk(true); talkSel = 0; return; }
  if (!P.alive) { if (pad.hit(BTN.RT) || pad.hit(BTN.A)) { pad.eat(BTN.A); nextSpec(); } return; }
  // aim: a curve so small pushes are fine and a full push turns fast
  const k = settings.sens * (S.assist || 1) * zoomK(), cx = pad.lx * Math.abs(pad.lx), cy = pad.ly * Math.abs(pad.ly);
  P.yaw -= cx * 3.4 * k * dt; P.pitch = THREE.MathUtils.clamp(P.pitch - cy * 2.4 * k * dt * invK(), -1.35, 1.35);
  const fire = pad.rt > 0.35 && !S.paused; if (fire) { S.firing = true; padFire = true; } else if (padFire) { S.firing = false; padFire = false; }
  const aim = pad.lt > 0.35; if (aim !== padAim || aim) { if (aim) { S.aiming = true; padAim = true; } else if (padAim) { S.aiming = false; padAim = false; } $('aimBtn').classList.toggle('on', S.aiming); }
  if (pad.hit(BTN.B) || pad.hit(BTN.R3)) P.crouch = !P.crouch;
  if (pad.hit(BTN.X) || pad.hit(BTN.RB)) throwNade();
}
function padMenu(screen, dt) {
  if (padFire) { S.firing = false; padFire = false; } if (padAim) { S.aiming = false; padAim = false; }
  const list = focusables(screen);
  if (screen.id === 'shop' && pad.lx) shop.spin += pad.lx * 2.6 * dt; // the right stick turns your player around
  if (!padSel || !list.includes(padSel)) { padMark(list.find(e => e.id === padFirst[screen.id]) || list[0] || null); pad.nav(dt); return; } // first just show where you are
  const d = pad.nav(dt);
  if (d && padSel) {
    if (padSel.type === 'range' && (d === 'left' || d === 'right')) { // sliders: left and right change them
      const r = padSel, st = +r.step || 0.05; r.value = Math.min(+r.max, Math.max(+r.min, +r.value + (d === 'right' ? st : -st))); r.dispatchEvent(new Event('input', { bubbles: true }));
    } else { const n = padStep(list, padSel, d); if (n) padMark(n); }
  }
  if (pad.hit(BTN.A) && padSel) { pad.eat(BTN.A); if (padSel.tagName === 'INPUT' && padSel.type !== 'checkbox') padSel.focus(); else padSel.click(); }
  else if (pad.hit(BTN.B) || (pad.hit(BTN.START) && screen.id === 'pause')) {
    if (screen.id === 'shop') closeShop(); else if (screen.id === 'pause') resume(); else if (screen.id === 'settings') closeSettings(); else if (screen.id === 'modes') closeModes(); else if (screen.id === 'career') closeCareer(); else if (screen.id === 'qr') closeQr(); else if (screen.id === 'layout') closeLayout();
  }
}

// ---------------- the local player ----------------
function updateMe(dt) {
  const P = S.me; if (!P) return;
  const pm = !talkOpen; // with the callout list open, the stick picks a line instead
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.mx + (pm ? pad.mx : 0);
  let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.my - (pm ? pad.my : 0);
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const canMove = P.alive && (S.phase === 'play' || S.phase === 'roundEnd') && !S.paused;
  const sprint = !P.crouch && !S.aiming && mz > 0.6 && (keys.ShiftLeft || keys.ShiftRight || Math.hypot(touch.mx, touch.my) > 0.95 || pad.down[BTN.L3] || Math.hypot(pad.mx, pad.my) > 0.97);
  const air = !P.grounded; // in the air you keep your speed and steer more gently
  const spd = air ? (sprint ? 6.4 : 5.4) : P.crouch ? 2.3 : S.aiming ? 3.2 : sprint ? 6.4 : 4.7, f = fwdOf(P.yaw), rx = -f.z, rz = f.x;
  const tvx = canMove ? (f.x * mz + rx * mx) * spd : 0, tvz = canMove ? (f.z * mz + rz * mx) * spd : 0;
  const k = Math.min(1, dt * (air ? 3.2 : 11)); P.vx += (tvx - P.vx) * k; P.vz += (tvz - P.vz) * k;
  P.x += P.vx * dt; P.z += P.vz * dt;
  for (const o of S.players) { if (o === P || !o.alive || Math.abs(P.y - o.y) > 1.5) continue; const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 1e-4) { P.x = o.x + dx / d * 0.62; P.z = o.z + dz / d * 0.62; } }
  park.collide(P, 0.32);
  const hit = flyStep(P, dt, canMove && flag.holder !== P && (keys.Space || touch.jet !== null || (pad.held(BTN.A) && !talkOpen))); // the flag is too heavy to fly with
  if (hit > 4.5) { S.land = Math.min(0.15, hit * 0.01); sfx.land(Math.min(1, hit / 15)); }
  P.speed = Math.hypot(P.vx, P.vz);
  P.rx = P.x; P.rz = P.z; P.ry = P.y; // you are always exactly where you are (paint seen on other screens is traced against these)
  if (S.firing) localFire();
}
// ---------------- jetpacks ----------------
// hold to burn: a kick off the ground, then a steady climb that eases into a hover near the top.
// fuel lasts a few seconds and refills once you are standing on something again
const GRAV = 15, JET = { thrust: 26, kick: 3.6, maxUp: 6.5, drain: 0.27, regen: 0.45, ceil: 10.5 };
function flyStep(P, dt, want) {
  const y0 = P.y, ht = P.crouch ? 1.25 : 1.8, burn = want && P.alive && P.fuel > 0.01;
  if (burn) {
    if (P.grounded && P.vy < JET.kick) P.vy = JET.kick;
    const fade = 1 - THREE.MathUtils.smoothstep(P.y, JET.ceil - 2.5, JET.ceil); // less push up high, so you settle instead of bouncing
    P.vy += (JET.thrust * fade - GRAV) * dt; P.vy *= Math.exp(-0.9 * dt); P.vy = Math.min(P.vy, JET.maxUp);
    P.fuel = Math.max(0, P.fuel - JET.drain * dt); P.fuelT = 0;
  } else P.vy = Math.max(-18, P.vy - GRAV * dt);
  let ny = y0 + P.vy * dt, hit = 0;
  if (ny > y0) { const c = park.ceilAt(P.x, P.z, y0 + ht, 0.32); if (ny + ht > c) { ny = Math.max(y0, c - ht); P.vy = Math.min(P.vy, 0); } } // bump the underside of a floating bunker
  const fl = park.floorAt(P.x, P.z, Math.max(y0, ny), 0.32); // grass, a bunker top or a sky deck
  if (ny <= fl) { if (!P.grounded) hit = -P.vy; ny = fl; P.vy = Math.max(0, P.vy); P.grounded = true; } else P.grounded = false;
  P.y = Math.min(ny, 12);
  if (P.grounded && !burn) { P.fuelT += dt; if (P.fuelT > 0.3) P.fuel = Math.min(1, P.fuel + JET.regen * dt); }
  P.jet = burn;
  return hit;
}
// gentle help on touch screens: aiming slows a little when the crosshair is on an enemy
function aimAssist() {
  if ((!isTouch && !pad.active) || !S.me || !S.me.alive) { S.assist = 1; return; }
  camera.getWorldDirection(fwdV); let best = 1;
  for (const o of S.players) {
    if (!o.alive || o.team === S.me.team) continue;
    tmpV.set(o.rx - camera.position.x, chestY(o) - camera.position.y, o.rz - camera.position.z); const d = tmpV.length(); if (d > 50) continue;
    const ang = Math.acos(Math.min(1, tmpV.dot(fwdV) / d)); if (ang < 0.07) best = 0.55;
  }
  S.assist = best;
}
function updateCamera(dt) {
  const P = S.me;
  if (S.mode === 'game' && S.phase === 'matchEnd' && S.cele && celeCamera(dt)) { S.specT = null; setSpec(''); return; }
  const outNow = S.mode === 'game' && !!P && !P.alive && !layOpen; if (outNow !== S.wasOut) { S.wasOut = outNow; $('touch').classList.toggle('out', outNow); }
  S.specT = null;
  if (S.mode === 'game' && P && P.alive) {
    S.eye += ((P.crouch ? 1.06 : 1.62) - S.eye) * Math.min(1, dt * 12);
    const walk = P.speed > 0.5 && P.grounded;
    if (walk) S.bobT += dt * P.speed * 1.9;
    const bob = walk ? Math.sin(S.bobT) * 0.018 * Math.min(1, P.speed / 5) : 0;
    S.land = (S.land || 0) * Math.exp(-9 * dt); // a soft dip when you touch down from a flight
    camera.position.set(P.x, P.y + S.eye + bob - S.land, P.z); camera.rotation.set(P.pitch, P.yaw, 0);
    setSpec('');
    return;
  }
  if (S.mode === 'game' && P && killCamOn()) { // just tagged: stay put and turn to face whoever did it
    const KC = S.killCam, K = KC.K; KC.t += dt;
    camera.position.set(P.x, P.y + S.eye, P.z);
    kcCam.position.copy(camera.position); kcCam.lookAt(K.rx, chestY(K) + 0.1, K.rz);
    if (KC.t > 0.5) camera.quaternion.slerp(kcCam.quaternion, 1 - Math.exp(-6 * dt));
    setSpec(backNote());
    return;
  }
  if (S.mode === 'game' && P) { // out: follow a teammate (or anyone still in)
    let list = S.players.filter(o => o.alive && o.team === P.team); if (!list.length) list = S.players.filter(o => o.alive);
    if (S.gm === 'flag' && flag.holder && list.includes(flag.holder)) list = [flag.holder, ...list.filter(o => o !== flag.holder)]; // follow the flag first
    if (list.length) {
      const T = list[((S.spec % list.length) + list.length) % list.length], f = fwdOf(T.ryaw); S.specT = T;
      // sit behind and above them, but slide in closer if a bunker is in the way so it never blocks the view
      specA.set(T.rx, T.ry + 1.75, T.rz); tmpV.set(T.rx - f.x * 3.4, T.ry + 2.2, T.rz - f.z * 3.4); specD.subVectors(tmpV, specA);
      const len = specD.length(); specD.divideScalar(len); ray.set(specA, specD); ray.far = len + 0.3;
      const hit = ray.intersectObjects(park.hitMeshes, false)[0];
      if (hit) { const k = Math.max(0.5, hit.distance - 0.35); tmpV.copy(specA).addScaledVector(specD, k); tmpV.y += 0.75 * (1 - k / len); } // pulled in close: rise to look over their head
      camera.position.lerp(tmpV, Math.min(1, dt * (hit ? 12 : 5)));
      camera.lookAt(T.rx + f.x * 4, T.ry + 1.1, T.rz + f.z * 4);
      const bn = backNote(); setSpec((S.specNote ? S.specNote + ' ' : bn ? bn + '. ' : '') + 'Watching ' + T.name + (pad.active ? '. Press A to switch.' : isTouch ? '. Tap to switch.' : '. Click to switch.'));
    } else { camera.position.lerp(tmpV.set(0, 26, 34), Math.min(1, dt * 2)); camera.lookAt(0, 0, 0); }
    return;
  }
  if (S.mode === 'menu' && shop.open) { shopCamera(dt); return; }
  // menu and lobby: a slow drift around the field
  S.orbit += dt * 0.045;
  const R = S.mode === 'lobby' ? 31 : 40, h = S.mode === 'lobby' ? 7.5 : 11;
  camera.position.set(Math.sin(S.orbit) * R, h, Math.cos(S.orbit) * R * 1.05); camera.lookAt(0, S.mode === 'lobby' ? 1.2 : 0.5, 0);
}
function updateAvatars(dt) {
  for (const P of S.players) {
    if (!P.avatar) continue;
    const k = Math.min(1, dt * 14), ox = P.rx, oz = P.rz;
    P.rx += (P.x - P.rx) * k; P.rz += (P.z - P.rz) * k; P.ry += (P.y - P.ry) * k;
    let dy = P.yaw - P.ryaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); P.ryaw += dy * Math.min(1, dt * 12);
    const sp = Math.hypot(P.rx - ox, P.rz - oz) / Math.max(dt, 1e-4);
    let hop = 0, hj = false;
    if (S.cele && S.phase === 'matchEnd' && P.alive && P.team === S.cele.w) { const ph = T * 3.1 + (P.seed % 7); hop = Math.max(0, Math.sin(ph)) * 0.6; hj = hop > 0.03 && Math.cos(ph) > 0; } // celebrating
    const fl = park.floorAt(P.rx, P.rz, P.ry + 0.05, 0.32), jet = (P.jet && P.alive) || hj, air = jet || P.ry + hop - fl > 0.12;
    P.avatar.update(dt, { x: P.rx, y: P.ry + hop, z: P.rz, yaw: P.ryaw, pitch: P.pitch, crouch: P.crouch && !hop, speed: hop ? 0 : sp, air, jet });
    if (jet && P.avatar.group.visible) exhaust(P, dt, P.avatar.nozzles(nozA)[(P.puffN = (P.puffN || 0) + 1) & 1], P.ry + hop - fl);
    placeTag(P);
  }
  declutterTags();
  for (const P of S.players) if (P.avatar) { const L = P.avatar.label, w = P.tagWant; const o = L.material.opacity + (w - L.material.opacity) * Math.min(1, dt * (w ? 8 : 14)); L.material.opacity = o; L.visible = o > 0.02; }
}
// exhaust puffs: about sixteen a second, pushed down out of the nozzle; close to the ground some roll out sideways
const nozA = [new THREE.Vector3(), new THREE.Vector3()], puffP = new THREE.Vector3(), puffC = new THREE.Color();
function exhaust(P, dt, from, height) {
  P.puffT = (P.puffT || 0) - dt; if (P.puffT > 0) return; P.puffT = 1 / 16;
  const r = () => (Math.random() - 0.5) * 0.8, st = P.outfit ? P.outfit.jet : 'classic';
  puffs.emit(from, (P.vx || 0) * 0.15 + r(), -3.4 + Math.min(0, P.vy || 0) * 0.3, (P.vz || 0) * 0.15 + r(), 0.12, 0.55, puffColor(st, puffC, T));
  if (height < 1.3 && Math.random() < 0.6) { const a = Math.random() * Math.PI * 2; puffP.set(P.rx + Math.cos(a) * 0.3, P.ry - height + 0.08, P.rz + Math.sin(a) * 0.3); puffs.emit(puffP, Math.cos(a) * 3, 0.3, Math.sin(a) * 3, 0.15, 0.7, puffColor(st, puffC, T)); }
}
const tagA = new THREE.Vector3(), tagB = new THREE.Vector3();
function placeTag(P) {
  const L = P.avatar.label; L.position.copy(P.avatar.group.position);
  const hero = S.cele && S.phase === 'matchEnd' && P === S.cele.hero; // the winner's name stays big in the celebration shot
  const d = L.position.distanceTo(camera.position), k = THREE.MathUtils.clamp(d / 7, hero ? 1 : 0.3, 2.4); // the same size on screen up close, still readable out to mid range
  const f = THREE.MathUtils.clamp(600 / innerHeight, 1, 1.6); // a short phone screen draws the world smaller, so names get a little bigger there
  L.scale.set(0.95 * k * f, 0.24 * k * f, 1); L.position.y += 1.94 + 0.12 * k * f; P.tagD = d;
  // teammates always show their name; an enemy's name only shows while you can actually see them,
  // so a tag floating over a bunker never gives away someone hiding behind it
  let want = P.alive && P !== S.specT && d > 2.4 ? 1 : 0; // someone right next to you (d runs from your eyes to their feet) needs no name over their head
  if (S.cele && S.phase === 'matchEnd') want = P === S.cele.hero ? 1 : 0; // the celebration: only the winner's name
  const mine = S.me ? S.me.team : null;
  if (want && S.mode === 'game' && mine && P.team !== mine && !(killCamOn() && S.killCam.K === P)) { // whoever just tagged you always shows
    tagA.copy(camera.position); tagB.set(P.rx, eyeY(P), P.rz);
    want = tagA.distanceTo(tagB) < 34 && !park.blocked(tagA, tagB) ? 1 : 0;
  }
  P.tagWant = P.seen = want;
}
// two players standing close together would stack their names into a jumble: the nearer name wins, the other fades
const tagBoxes = [];
function declutterTags() {
  const list = S.players.filter(P => P.avatar && P.tagWant).sort((a, b) => a.tagD - b.tagD);
  const th = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); tagBoxes.length = 0;
  for (const P of list) {
    const L = P.avatar.label; tagB.copy(L.position).project(camera); if (tagB.z > 1) continue;
    const hw = L.scale.x / 2 / (P.tagD * th * camera.aspect), hh = L.scale.y * 0.4 / (P.tagD * th);
    if (tagBoxes.some(b => Math.abs(b[0] - tagB.x) < b[2] + hw && Math.abs(b[1] - tagB.y) < b[3] + hh)) { P.tagWant = 0; continue; }
    tagBoxes.push([tagB.x, tagB.y, hw, hh]);
  }
}
// your own exhaust (seen when you look down), the jetpack sound, and the fuel gauge
let fuelShown = -1, fuelOn = false, jetLevel = -1;
function updateJetFx(dt) {
  const P = S.me, live = S.mode === 'game' && P && P.alive;
  if (live && P.jet) { const f = fwdOf(P.yaw); puffP.set(P.x - f.x * 0.3, P.y + 0.75, P.z - f.z * 0.3); exhaust(P, dt, puffP, P.y - park.floorAt(P.x, P.z, P.y + 0.05, 0.32)); }
  puffs.update(dt); bursts.update(dt);
  let lv = live && P.jet ? 1 : 0;
  for (const o of S.players) if (o !== P && o.jet && o.alive) lv = Math.max(lv, 0.55 * (1 - camera.position.distanceTo(tagA.set(o.rx, o.ry + 1, o.rz)) / 26));
  if (Math.abs(lv - jetLevel) > 0.02) { jetLevel = lv; sfx.jet(lv); }
  const on = live && (P.fuel < 0.995 || P.jet);
  if (on !== fuelOn) { fuelOn = on; $('fuel').classList.toggle('on', on); }
  if (live && Math.abs(P.fuel - fuelShown) > 0.004) { fuelShown = P.fuel; $('fuelFill').style.transform = `scaleX(${P.fuel.toFixed(3)})`; $('fuel').classList.toggle('low', P.fuel < 0.25); }
}
function updateHud(force) {
  S.hudT -= 1; if (!force && S.hudT > 0) return; S.hudT = 6;
  $('sb').textContent = S.gm === 'practice' && S.prac ? S.prac.score : S.scores.blue; $('sr').textContent = S.scores.red; $('goalTag').classList.toggle('hidden', S.gm !== 'rush');
  const t = Math.max(0, Math.ceil(S.phase === 'play' || (S.gm === 'practice' && S.ended) ? S.time : roundTime())); $('timer').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  for (const [team, el] of [['blue', $('dotsB')], ['red', $('dotsR')]]) {
    const list = S.players.filter(p => p.team === team); let html = '';
    for (const p of list) html += `<i class="${p.alive ? '' : 'out'}"></i>`;
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }
  $('cross').style.display = S.me && S.me.alive && !S.paused ? '' : 'none';
}

// ---------------- center flag on screen: a marker that points to the flag (or where to take it) and a short note ----------------
const objV = new THREE.Vector3(); let objKey = '', jetOff = false, zoneBarOn = false; const zbShown = { blue: -1, red: -1, o: '' };
// the zone meters under the score: blue fills from the left, red from the right, and the side holding the zone lights up
function zoneHud() {
  for (const t of ['blue', 'red']) { const v = Math.round(zone.p[t] * 200) / 200; if (v !== zbShown[t]) { zbShown[t] = v; $(t === 'blue' ? 'zbBlue' : 'zbRed').firstChild.style.transform = 'scaleX(' + v + ')'; } }
  const o = zone.owner || ''; if (o !== zbShown.o) { zbShown.o = o; $('zbBlue').classList.toggle('hold', o === 'blue'); $('zbRed').classList.toggle('hold', o === 'red'); $('zoneBar').classList.toggle('both', o === 'both'); }
}
function updateObjective() {
  const on = (S.gm === 'flag' || S.gm === 'zone') && S.mode === 'game' && (S.phase === 'countdown' || S.phase === 'play') && !S.paused;
  const mark = $('objMark'), noteEl = $('flagNote');
  const mineFlag = on && S.gm === 'flag' && S.me && flag.holder === S.me;
  if (mineFlag !== jetOff) { jetOff = mineFlag; $('jetBtn').classList.toggle('off', jetOff); }
  const zb = S.gm === 'zone' && S.mode === 'game' && S.phase !== 'matchEnd' && !S.paused; if (zb !== zoneBarOn) { zoneBarOn = zb; $('zoneBar').classList.toggle('hidden', !zb); }
  if (zb) zoneHud();
  if (!on) { if (objKey !== 'off') { objKey = 'off'; mark.classList.add('hidden'); noteEl.classList.add('hidden'); } return; }
  const H = flag.holder, me = S.me, myTeam = me ? me.team : 'blue';
  let col, note, tx, ty, tz;
  if (S.gm === 'zone') {
    const o = zone.owner, inMe = inZone(me), foe = enemyOf(myTeam);
    if (o !== S.zoneSeen) { S.zoneSeen = o; if (S.phase === 'play' && (o === 'blue' || o === 'red')) sfx.flag(o === myTeam); } // a cue whenever a team takes it over
    tx = 0; ty = 2.2; tz = 0;
    if (S.phase === 'countdown') { col = 'flag'; note = 'Hold the middle zone to fill your meter'; }
    else if (!o) { col = 'flag'; note = 'Take the zone!'; }
    else if (o === 'both') { col = 'flag'; note = inMe ? 'Contested! Clear them out' : 'The zone is contested. Get in there!'; }
    else if (o === myTeam) { col = o; note = inMe ? 'You hold the zone. Stay in it!' : TEAM[o].name + ' holds the zone. Cover them!'; }
    else { col = o; note = zone.p[foe] > 0.75 ? TEAM[o].name + ' has almost won the zone!' : TEAM[o].name + ' is taking the zone. Stop them!'; }
  } else if (H === me && me) { const r = ringOf(enemyOf(myTeam)); tx = r.x; ty = 0.6; tz = r.z; col = enemyOf(myTeam); note = 'Take it to the ' + TEAM[col].name.toLowerCase() + ' ring'; }
  else if (H) { tx = H.rx ?? H.x; ty = (H.ry ?? H.y ?? 0) + 2.5; tz = H.rz ?? H.z; col = H.team; note = H.team === myTeam ? TEAM[H.team].name + ' has the flag. Cover them!' : TEAM[H.team].name + ' has the flag. Stop them!'; if (H.team === myTeam) ty += 0.2; }
  else { tx = flag.x; ty = flag.y + 3.3; tz = flag.z; col = 'flag'; note = flag.home ? 'Grab the flag. Take it to the ' + TEAM[enemyOf(myTeam)].name.toLowerCase() + ' ring' : 'The flag is down. Grab it!'; }
  const key = col + note + S.phase;
  if (key !== objKey) {
    objKey = key; mark.classList.toggle('hidden', S.phase !== 'play'); noteEl.classList.remove('hidden'); // no marker over the countdown
    mark.dataset.c = col; mark.dataset.k = S.gm; noteEl.dataset.c = col; noteEl.textContent = note;
  }
  // put the marker over the target, or on the edge of the screen pointing the way when it is out of view
  objV.set(tx, ty, tz).project(camera);
  const W = innerWidth, Ht = innerHeight, behind = objV.z > 1;
  let x = (objV.x + 1) / 2 * W, y = (1 - objV.y) / 2 * Ht; if (behind) { x = W - x; y = Ht - y; }
  const mx = 56, top = 128, bot = isTouch ? 70 : 40, cx = W / 2, cy = Ht / 2; // top: below the score and the note
  const off = behind || x < mx || x > W - mx || y < top || y > Ht - bot;
  if (off) {
    let dx = x - cx, dy = y - cy; if (behind && Math.abs(dy) < 1) dy = 1; if (Math.hypot(dx, dy) < 1) dx = 1;
    const k = Math.min((dx > 0 ? W - mx - cx : cx - mx) / Math.abs(dx || 1e-6), (dy > 0 ? Ht - bot - cy : cy - top) / Math.abs(dy || 1e-6));
    x = cx + dx * k; y = cy + dy * k;
    mark.style.setProperty('--a', Math.atan2(dy, dx) + 'rad');
  }
  mark.classList.toggle('edge', off);
  const d = me ? Math.hypot(tx - me.x, tz - me.z) : 0;
  mark.classList.toggle('near', !off && d < 6); // right in front of you: the flag or ring speaks for itself
  mark.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%)';
  const dt = Math.round(d) + ' m';
  const em = mark.querySelector('em'); if (em.textContent !== dt) em.textContent = dt;
}

// ---------------- main loop ----------------
let T = 0, lastNow = performance.now(); const DTMAX = new URLSearchParams(location.search).has('fast') ? 0.15 : 0.05;
// automatic resolution: if the phone can't keep up, draw a few less pixels until it can; if that doesn't
// help (a phone on battery saver that caps the frame rate), put the sharpness back and leave it alone
const dyn = { on: !new URLSearchParams(location.search).has('fast'), base: renderer.getPixelRatio(), cur: renderer.getPixelRatio(), acc: 0, n: 0, state: 'watch', good: 0, prevAvg: 0, prevRatio: 0 };
function adaptResolution(raw) {
  if (!dyn.on || S.mode !== 'game' || S.paused || document.hidden || raw > 1) return; // skip pauses like switching apps
  dyn.acc += raw; dyn.n++; if (dyn.acc < 2) return;
  const avg = dyn.acc / dyn.n; dyn.acc = 0; dyn.n = 0;
  let next = dyn.cur;
  if (dyn.state === 'check') {
    if (avg < dyn.prevAvg * 0.93) dyn.state = 'watch'; // it helped: keep it
    else { next = dyn.prevRatio; dyn.state = 'locked'; } // it didn't: not a drawing problem
  } else if (dyn.state === 'watch' && avg > 1 / 45 && dyn.cur > dyn.base * 0.55) {
    dyn.prevAvg = avg; dyn.prevRatio = dyn.cur; next = Math.max(dyn.base * 0.55, dyn.cur * 0.82); dyn.state = 'check';
  } else if (avg < 1 / 57 && dyn.cur < dyn.base) {
    if (++dyn.good >= 3) { dyn.good = 0; next = Math.min(dyn.base, dyn.cur * 1.12); if (dyn.state === 'locked') dyn.state = 'watch'; }
  } else dyn.good = 0;
  if (Math.abs(next - dyn.cur) > 0.01) { dyn.cur = next; renderer.setPixelRatio(next); resize(); }
}
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now(), raw = (now - lastNow) / 1000, dt = Math.min(DTMAX, raw); lastNow = now; T += dt;
  const gdt = S.mode === 'game' ? dt * slowScale(dt) : dt; // game time, slowed for a moment when a round is decided
  adaptResolution(raw);
  padFrame(dt);
  // music on the menus, in the lobby and the shop, and on the results once the celebration is over; never during play
  sfx.music(settings.music && settings.sound && !document.hidden && (S.mode !== 'game' || (S.ended && (!S.cele || S.cele.shown))));
  park.update(T); tickFlames(T);
  if (S.mode === 'game') {
    const live = !(S.paused && !S.online);
    if (live) {
      if (S.host) hostPhases(gdt);
      else if (S.phase === 'countdown') { S.phaseT -= dt; countdownTick(); }
      else if (S.phase === 'play') { S.time -= gdt; if (S.me && !S.me.alive && S.me.backT > 0) S.me.backT -= gdt; }
      if (S.gm === 'rush' && S.phase === 'play' && S.time <= 0 && !S.otShown && S.scores.blue === S.scores.red) { S.otShown = true; banner('Next tag wins!', 2); sfx.whistle(); }
      updateMe(gdt); aimAssist();
      // the host flies the bots, and lets anyone who is out drop gently to the ground
      if (S.host) for (const p of S.players) if (p !== S.me && (p.isBot || !p.alive)) flyStep(p, gdt, p.isBot && p.alive && S.phase === 'play' && p.jetWant && flag.holder !== p);
      paint.update(gdt, hitPlayer, onPaint);
      nades.update(gdt, nadeBurst);
    }
    updateNadeWarn(); updateWhiz(dt);
    if (S.online) {
      S.sendT -= dt; S.snapT -= dt;
      if (S.host && S.snapT <= 0) { S.snapT = 1 / 15; hostSnapshot(); }
      if (!S.host && S.me && S.sendT <= 0) { S.sendT = 1 / 20; S.net.toHost({ t: 'st', x: +S.me.x.toFixed(2), z: +S.me.z.toFixed(2), y: +S.me.y.toFixed(2), yaw: +S.me.yaw.toFixed(3), pitch: +S.me.pitch.toFixed(3), c: S.me.crouch ? 1 : 0, j: S.me.jet ? 1 : 0, l: S.me.life || 0 }); }
    }
    updateHud(false);
    if (S.me && (S.phase === 'play' || S.phase === 'roundEnd' || S.phase === 'countdown') && !S.paused) S.playT = (S.playT || 0) + dt;
  } else if (S.mode === 'lobby' && S.online && S.host) { S.snapT -= dt; }
  if (S.online && S.net && S.mode !== 'menu') heartbeat();
  if (awardsDirty) checkAwards();
  updateAvatars(gdt); updateShop(dt); updateJetFx(gdt); updateCele(dt);
  shields.update(S.mode === 'game' ? gdt : 1, S.mode === 'game' ? S.players : [], (P) => TEAM[P.team].paint); shieldFx(); slowFx();
  { const live = S.mode === 'game' && S.me && S.me.alive, want = live && S.aiming ? 1 : 0, jw = live && S.me.jet ? 1 : 0, z0 = view.zoom, j0 = view.jet, k0 = view.kill;
    const kw = killCamOn() && S.killCam.t > 0.5 ? S.killCam.z : 0;
    view.zoom = z0 + (want - z0) * Math.min(1, dt * 12); view.jet = j0 + (jw - j0) * Math.min(1, dt * 5); view.kill = k0 + (kw - k0) * Math.min(1, dt * 3);
    if (Math.abs(view.zoom - z0) > 1e-4 || Math.abs(view.jet - j0) > 1e-4 || Math.abs(view.kill - k0) > 1e-4) applyFov(); }
  updateCamera(dt);
  flag.update(T, S.me); zone.update(T); if (S.mode === 'game') updateObjective(); updateBubbles(dt);
  const showVM = (S.mode === 'game' && S.me && S.me.alive && S.phase !== 'matchEnd') || (shop.open && shop.slot === 'gun');
  if (showVM && S.mode === 'game') vm.update(dt, camera, scene.environment, park.sunDir, Math.min(1.2, (S.me.grounded ? S.me.speed || 0 : 0) / 5), S.me.crouch ? 1 : 0, S.lookDX || 0, S.lookDY || 0, view.zoom);
  S.lookDX = S.lookDY = 0;
  if (comic) comic.render(scene, camera); else { renderer.clear(); renderer.render(scene, camera); }
  renderer.render(tagScene, camera); // name tags: after the comic pass so ink lines never cut through them
  if (showVM) { renderer.clearDepth(); renderer.render(vm.scene, vm.camera); }
}
updateCamera(0);
shields.warm(true); renderer.compile(scene, camera); shields.warm(false); // the bubble's shader is ready before the first one shows
frame();
requestAnimationFrame(() => $('loading').classList.add('done'));
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.__pp = { dyn, S, sfx, targets, bursts, tagScene, scene, camera, renderer, park, paint, settings, vm, wallet, account, shop, ch, nades, eliminate, endRound, start: () => $('soloBtn').click() };
