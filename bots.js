// Bot players: break out to a bunker, hide, peek, shoot in short bursts, and push up when it looks safe.
import * as THREE from 'three';
import { BALL, GUNS } from './marker.js';
import { ringOf, enemyOf } from './flag.js';
import { NADE } from './grenade.js';
import { inZone, ZONE } from './zone.js';

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
export const eyeY = (p) => (p.y || 0) + (p.crouch ? 1.02 : 1.58); // y: how high their feet are (jetpacks, or standing on a bunker)
export const chestY = (p) => (p.y || 0) + (p.crouch ? 0.82 : 1.2);

export class Bot {
  constructor(P, game, skill = 1) {
    this.P = P; this.g = game; this.skill = skill;
    this.reset(0);
  }
  get fwd() { return this.P.team === 'blue' ? -1 : 1; } // which way the enemy is along z
  reset(lane) {
    this.lane = lane; this.state = 'breakout'; this.spot = null; this.target = null; this.t = 0;
    this.peekT = 0; this.hideT = 0; this.advanceT = 7 + Math.random() * 7; this.enemy = null; this.seeT = 0; this.fireT = 0; this.burst = 0;
    this.stuckT = 0; this.lastD = 1e9; this.detour = null; this.peekSide = Math.random() < 0.5 ? -1 : 1;
    this.mem = null; this.underFire = 0; this.recoverT = 0; this.boredT = 0;
    this.hopT = 0; this.hopCD = 3 + Math.random() * 5; this.P.jetWant = false;
    this.flagT = 0.3 + Math.random() * 0.4; this.chase = null; this.waitDrop = 3 + Math.random() * 4;
    this.nadeCD = 6 + Math.random() * 10; this.dodge = null; this.calledT = 0; this.zoneT = 0.3 + Math.random() * 0.5; this.zoneSpot = null;
    this.pickSpot(true);
  }
  // choose a bunker to run to: at breakout one in our lane on our half, later one further forward
  pickSpot(breakout) {
    const P = this.P, f = this.fwd, spots = this.g.park.coverSpots, taken = new Set(this.g.players.filter(o => o !== P && o.team === P.team && o.brain && o.brain.spot).map(o => o.brain.spot));
    const laneX = this.lane * 9;
    let best = null, bs = -1e9;
    for (const s of spots) {
      if (taken.has(s)) continue;
      const own = -s.z * f; // positive on our half
      let score;
      if (breakout) { if (own < 2 || own > 21) continue; score = -Math.abs(s.x - laneX) * 1.2 - Math.abs(own - 11) * 0.5 + Math.random() * 3; }
      else {
        const cur = this.spot ? -this.spot.z * f : -P.z * f, d = Math.hypot(s.x - P.x, s.z - P.z);
        if (own > cur - 2 || d > 13 || own < -18) continue;
        score = -d * 0.4 - Math.abs(s.x - P.x) * 0.25 + (cur - own) * 0.3 + Math.random() * 2 - (this.g.zone ? Math.hypot(s.x, s.z) * 0.25 : 0); // hold the zone: cover around the middle
      }
      if (score > bs) { bs = score; best = s; }
    }
    if (best) { this.spot = best; this.target = this.coverPos(best); this.state = breakout ? 'breakout' : 'move'; this.moveT = 0; }
    return !!best;
  }
  // where trouble is coming from: the last place we saw or heard an enemy, else the far end of the field
  threat() { const m = this.mem; return m && this.t - m.t < 6 ? m : { x: this.P.x * 0.5, z: this.fwd * 22 }; }
  awayFrom(s) { const th = this.threat(); let dx = s.x - th.x, dz = s.z - th.z; const d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; }
  // a spot we can actually stand on: pushed out of any bunker it overlaps (long bunkers like the snake are many pieces)
  reach(x, z) { const q = { x, z }; for (let i = 0; i < 3; i++) this.g.park.collide(q, 0.36); return q; }
  coverPos(s) { const [dx, dz] = this.awayFrom(s); return this.reach(s.x + dx * (s.r + 0.55), s.z + dz * (s.r + 0.55)); } // the side of the bunker facing away from the threat
  peekPos(s) {
    if (s.h < 1.45) return this.coverPos(s); // short bunker: just stand up
    const [dx, dz] = this.awayFrom(s), px = -dz * this.peekSide, pz = dx * this.peekSide;
    return this.reach(s.x + dx * (s.r * 0.35 + 0.25) + px * (s.r + 0.42), s.z + dz * (s.r * 0.35 + 0.25) + pz * (s.r + 0.42));
  }
  nearestEnemy() { let best = null, bd = 1e9; for (const o of this.g.players) { if (!o.alive || o.team === this.P.team) continue; const d = Math.hypot(o.x - this.P.x, o.z - this.P.z); if (d < bd) { bd = d; best = o; } } return best; }
  // nearest free bunker around us, for when we run into someone in the open
  pickNear() {
    const P = this.P, taken = new Set(this.g.players.filter(o => o !== P && o.team === P.team && o.brain && o.brain.spot).map(o => o.brain.spot));
    let best = null, bd = 8;
    for (const s of this.g.park.coverSpots) { if (taken.has(s)) continue; const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < bd) { bd = d; best = s; } }
    if (!best) return false;
    this.spot = best; this.target = this.coverPos(best); this.state = 'move'; this.moveT = 0; return true;
  }
  // a short burst on the jetpack: pop up over cover for a look and a shot, or hop over whatever is in the way
  hop(secs) { if (this.P.fuel > 0.45) { this.hopT = secs; this.hopCD = 4 + Math.random() * 6; } }
  // go looking for a fight: move up on the nearest enemy, coming in a little from the side
  startHunt() { this.state = 'hunt'; this.retargetT = 0; this.huntT = 0; this.peekSide = Math.random() < 0.5 ? -1 : 1; }
  // a ball just flew by: duck, remember where it came from, and shoot back sooner
  onShot(src, o, dir) {
    const P = this.P; if (!P.alive) return;
    const rx = P.x - o.x, rz = P.z - o.z, along = rx * dir.x + rz * dir.z; if (along < 0 || along > 45) return;
    if (Math.hypot(P.x - (o.x + dir.x * along), P.z - (o.z + dir.z * along)) > 2.5) return;
    this.underFire = 1.4; this.mem = { x: src.x, z: src.z, t: this.t };
    if (this.state === 'peek' && Math.random() < 0.55) { this.state = 'hide'; this.hideT = 0.7 + Math.random() * 0.9; this.peekSide *= -1; }
    if (!this.enemy && src.alive && this.canSee(src)) { this.enemy = src; this.seeT = 0.3; }
  }
  // a spot beside the flag, on our side of it (it often sits on the middle bunker)
  flagSpot(F) { const P = this.P, dx = P.x - F.x, dz = P.z - F.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, F.home ? 1.0 : 0.3); return this.reach(F.x + dx / d * k, F.z + dz / d * k); }
  flagThink(F) {
    const P = this.P, H = F.holder, mates = this.g.players.filter(o => o.alive && o.team === P.team);
    if (H === P) { if (this.state !== 'carry') { const r = ringOf(enemyOf(P.team)); this.ringSpot = this.reach(r.x, r.z); this.state = 'carry'; this.huntT = 0; this.detour = null; this.lastD = 1e9; this.spot = null; } return; }
    if (this.state === 'carry') { this.state = 'hide'; if (!this.pickNear()) this.startHunt(); return; }
    if (!H) {
      // one runner per team: the closest bot, unless a teammate is already right there. After a drop the
      // flag is usually in someone's sights, so wait a few seconds before running out for it (unless it is close)
      const near = (o) => Math.hypot(o.x - F.x, o.z - F.z), mine = near(P);
      if (mates.some(o => !o.brain && near(o) < 4)) return;
      if (!F.home && F.clock - F.dropT < this.waitDrop && mine > 5 && this.calledT <= 0) return;
      // a teammate called "Go for the flag!": the bot they picked goes, whoever is closer
      const runner = mates.filter(o => o.brain).sort((a, b) => near(a) - (a.brain.calledT > 0 ? 60 : 0) - near(b) + (b.brain.calledT > 0 ? 60 : 0))[0];
      if (runner === P && this.state !== 'getflag' && (this.underFire <= 0 || mine < 6 || this.calledT > 0)) { this.state = 'getflag'; this.huntT = 0; this.detour = null; this.lastD = 1e9; this.spot = null; }
      else if (runner !== P && this.state === 'getflag' && mine > near(runner) + 3) { this.state = 'hide'; if (!this.pickNear()) this.startHunt(); }
      return;
    }
    if (this.state === 'getflag') { this.state = 'hide'; if (!this.pickNear()) this.startHunt(); }
    if (H.team !== P.team) {
      // they have it: the closest of us goes after the carrier; everyone else shoots at them from cover
      if (this.chase === H) return;
      const chasers = mates.filter(o => o.brain).sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z)).slice(0, 1);
      if (chasers.includes(P)) { this.chase = H; this.startHunt(); this.retargetT = 0; }
    }
  }
  // hold the zone: one bot goes in to start with, more when the other team has it. Whenever one goes down the team waits
  // a few seconds before sending the next, so they don't run in one at a time to be tagged. The rest fight from cover around it
  zoneThink(Z) {
    const P = this.P, mates = this.g.players.filter(o => o.alive && o.team === P.team && o.brain), foe = P.team === 'blue' ? 'red' : 'blue';
    const behind = Z.p[foe] > Z.p[P.team] + 0.1, theirs = Z.owner === foe || Z.owner === 'both';
    const n = Math.min(mates.length, behind && Z.p[foe] > 0.55 ? 3 : behind || theirs ? 2 : 1), called = this.calledT > 0;
    const crew = mates.filter(o => o.brain.state === 'zone');
    if (this.state !== 'zone') {
      if (crew.length >= n + (called ? 1 : 0) || (Z.clock < (Z.sendT[P.team] || 0) && !called)) return;
      const d = (o) => Math.hypot(o.x, o.z) - (o.brain.calledT > 0 ? 60 : 0);
      if (mates.filter(o => o.brain.state !== 'zone').sort((a, b) => d(a) - d(b))[0] !== P) return; // the closest one goes
      Z.sendT[P.team] = Z.clock + 4 + Math.random() * 3;
      this.state = 'zone'; this.huntT = 0; this.detour = null; this.lastD = 1e9; this.spot = null; this.chase = null; this.zoneSpot = null;
    } else if (crew.length > n + 1 && crew.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0] === P && !called) { this.state = 'hide'; if (!this.pickNear()) this.startHunt(); return; }
    // a place behind one of the bunkers in the ring, on the side away from trouble and not where a teammate already is;
    // with all of those taken, somewhere else around the middle bunker
    const others = crew.filter(o => o !== P && o.brain.zoneSpot).map(o => o.brain.zoneSpot);
    let q = null, qd = 1e9;
    for (const s of this.g.park.coverSpots) {
      if (Math.hypot(s.x, s.z) > ZONE.r - 0.6) continue;
      const c = this.coverPos(s); if (Math.hypot(c.x, c.z) > ZONE.r - 0.35 || others.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 1.1)) continue;
      const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < qd) { qd = d; q = c; }
    }
    if (!q) {
      const th = this.threat(), tl = Math.hypot(th.x, th.z) || 1, i = Math.max(0, crew.indexOf(P)), k = Math.max(crew.length, 1);
      const a = Math.atan2(-th.z / tl, -th.x / tl) + (i - (k - 1) / 2) * 0.8; q = this.reach(Math.cos(a) * 2.45, Math.sin(a) * 2.45);
    }
    if (!this.zoneSpot || Math.hypot(q.x - this.zoneSpot.x, q.z - this.zoneSpot.z) > 1.2) { this.zoneSpot = q; this.lastD = 1e9; }
  }
  canSee(o) {
    const P = this.P; tmpA.set(P.x, eyeY(P), P.z); tmpB.set(o.x, chestY(o), o.z);
    if (tmpA.distanceTo(tmpB) > 44) return false;
    return !this.g.park.blocked(tmpA, tmpB);
  }
  findEnemy() {
    let best = null, bd = 1e9; const H = this.g.flag && this.g.flag.holder, Z = this.g.zone;
    for (const o of this.g.players) { if (!o.alive || o.team === this.P.team || o.shieldT > 0) continue; const d = Math.hypot(o.x - this.P.x, o.z - this.P.z) * (o === H || (Z && inZone(o)) ? 0.7 : 1); if (d < bd && this.canSee(o)) { bd = d; best = o; } } // a flag carrier comes first
    return best;
  }
  faceTo(x, z) { this.P.yaw = Math.atan2(-(x - this.P.x), -(z - this.P.z)); }
  moveTo(dt, tx, tz, speed) {
    const P = this.P; let dx = tx - P.x, dz = tz - P.z; const d = Math.hypot(dx, dz);
    if (d < 0.15) { P.speed = 0; return true; }
    // if we stop making progress, sidestep around whatever is in the way
    if (d > this.lastD - 0.02) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
    this.lastD = Math.min(this.lastD, d);
    if (this.stuckT > 0.8 && !this.detour) {
      this.stuckT = 0;
      if (Math.random() < 0.5 && this.hopT <= 0 && P.fuel > 0.5) this.hop(0.55); // fly over it
      else { const s = Math.random() < 0.5 ? -1 : 1; this.detour = { x: P.x - dz / d * 2.2 * s, z: P.z + dx / d * 2.2 * s, t: 1.0 }; }
    }
    if (this.detour) { dx = this.detour.x - P.x; dz = this.detour.z - P.z; this.detour.t -= dt; if (this.detour.t <= 0 || Math.hypot(dx, dz) < 0.3) { this.detour = null; this.lastD = 1e9; } }
    const dd = Math.hypot(dx, dz) || 1, step = Math.min(speed * dt, d);
    P.x += dx / dd * step; P.z += dz / dd * step; P.speed = speed;
    return false;
  }
  shootAt(dt, o, moving) {
    const P = this.P;
    this.fireT -= dt; if (this.fireT > 0) return;
    // the marker type sets the rhythm: rapid ones spray longer bursts, long barrels take a shot or two
    const G = GUNS[P.gk] || GUNS.std, [b0, bn] = P.gk === 'rapid' ? [4, 3] : P.gk === 'long' ? [1, 2] : [3, 3];
    if (this.burst <= 0) { this.burst = b0 + Math.floor(Math.random() * bn); this.fireT = 0.55 + Math.random() * 0.5; return; }
    this.burst--; this.fireT = G.rate * (1.25 + Math.random() * 0.75);
    // aim with some lead and arc, plus a human-sized wobble
    const from = tmpA.set(P.x, eyeY(P) - 0.12, P.z), d = Math.hypot(o.x - P.x, o.z - P.z), t = d / G.speed;
    const lead = 0.3 + 0.4 * Math.random();
    const aim = tmpB.set(o.x + (o.vx || 0) * t * lead, chestY(o) + (o.vy || 0) * t * lead * 0.6 + 0.5 * BALL.gravity * t * t, o.z + (o.vz || 0) * t * lead);
    const dir = aim.sub(from).normalize();
    // fair, beatable aim: wide wobble, worse on the move, while you are moving, and in the first seconds after spotting you
    const spread = (0.025 + 0.0011 * d) * (moving ? 1.7 : 1) * (this.seeT < 1.0 ? 1.35 : 1) * ((o.speed || 0) > 1 ? 1.25 : 1) * (o.jet ? 1.25 : 1) * (P.jet ? 1.3 : 1) * (o.isBot ? 1 : 1.1) * (P.gk === 'rapid' ? 1.75 : P.gk === 'long' ? (moving ? 1.35 : 0.8) : 1) / this.skill;
    dir.x += (Math.random() - 0.5) * 2 * spread; dir.y += (Math.random() - 0.5) * 2 * spread * 0.7; dir.z += (Math.random() - 0.5) * 2 * spread; dir.normalize();
    P.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    this.g.shoot(P, dir);
  }
  update(dt) {
    const P = this.P; if (!P.alive) return;
    const ox = P.x, oz = P.z;
    this.t += dt;
    this.hopCD -= dt; if (this.hopT > 0) this.hopT -= dt;
    P.jetWant = this.hopT > 0 && P.fuel > 0.08;
    // keep an eye out (a few times a second, not every frame)
    this.scanT = (this.scanT || 0) - dt;
    this.underFire = Math.max(0, this.underFire - dt);
    if (this.enemy && (!this.enemy.alive || this.enemy.shieldT > 0 || this.enemy.team === this.P.team)) { this.enemy = null; this.scanT = 0; } // takeover: a foe can switch sides
    if (this.scanT <= 0) {
      this.scanT = 0.18 + Math.random() * 0.1; const e = this.findEnemy();
      if (e !== this.enemy) {
        // someone showing up where we were already watching gets shot at sooner
        const m = this.mem, preAimed = e && m && this.t - m.t < 6 && Math.hypot(e.x - m.x, e.z - m.z) < 4;
        this.enemy = e; this.seeT = preAimed ? 0.45 : 0;
      }
      if (this.enemy) { this.mem = { x: this.enemy.x, z: this.enemy.z, t: this.t }; this.boredT = 0; }
    }
    if (this.enemy) this.seeT += dt; else this.boredT += dt;
    // an enemy grenade close by: get away from it (after a moment to notice it)
    // not every bot spots every grenade, and the ones that do take a moment
    if (!this.dodge) for (const g of this.g.nades || []) {
      if (g.team === P.team || g.fuse - g.t < 0.15) continue;
      const dx = P.x - g.p.x, dz = P.z - g.p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d > NADE.radius + 0.7) continue;
      const seen = g.seen || (g.seen = new Map());
      if (!seen.has(P.id)) seen.set(P.id, Math.random() < 0.45 + 0.25 * this.skill ? g.t + (0.35 + Math.random() * 0.35) / this.skill : 1e9);
      if (g.t < seen.get(P.id)) continue;
      const q = this.reach(P.x + dx / d * 3.4, P.z + dz / d * 3.4); this.dodge = { x: q.x, z: q.z, t: 1.0 }; this.lastD = 1e9; break;
    }
    if (this.dodge) {
      P.crouch = false; this.dodge.t -= dt;
      const done = this.moveTo(dt, this.dodge.x, this.dodge.z, 5.6);
      if (this.enemy && this.seeT > 0.6) { this.faceTo(this.enemy.x, this.enemy.z); this.shootAt(dt, this.enemy, true); } else this.faceTo(this.dodge.x, this.dodge.z);
      if (done || this.dodge.t <= 0) { this.dodge = null; this.lastD = 1e9; if (this.spot) this.target = this.coverPos(this.spot); }
      this.g.park.collide(P, 0.32); P.vx = (P.x - ox) / Math.max(dt, 1e-4); P.vz = (P.z - oz) / Math.max(dt, 1e-4);
      return;
    }
    // someone we just lost sight of, hiding behind a bunker in range: lob a paint grenade at them
    this.nadeCD -= dt;
    if (this.nadeCD <= 0 && P.nades > 0 && (this.state === 'hide' || this.state === 'peek' || this.state === 'hunt' || this.state === 'move' || this.state === 'zone')) {
      this.nadeCD = 1.4 + Math.random() * 1.4;
      // the target: someone who just ducked out of sight, or someone dug in behind cover in a long standoff
      const m = this.mem, E = this.enemy;
      const hiding = m && this.t - m.t > 0.5 && this.t - m.t < 5 && !E;
      const dug = E && this.seeT > 2.5 && (E.speed || 0) < 0.6;
      if ((hiding || dug) && Math.random() < 0.45 + 0.2 * this.skill) {
        const ax = dug ? E.x : m.x, az = dug ? E.z : m.z;
        const dx = ax - P.x, dz = az - P.z, d = Math.hypot(dx, dz), err = 1.2 / this.skill;
        if (d > 5 && d < 24) {
          const tx = ax - dx / d * 0.9 + (Math.random() - 0.5) * 2 * err, tz = az - dz / d * 0.9 + (Math.random() - 0.5) * 2 * err; // a little short: it hops on
          this.faceTo(tx, tz); if (this.g.nade(P, tx, tz)) { this.nadeCD = 8; P.crouch = false; this.hideT = Math.max(this.hideT, 0.5); }
        }
      }
    }
    const react = (0.55 / this.skill + 0.3) * (this.enemy && !this.enemy.isBot ? 1.15 : 1); // time to notice and aim before the first shot
    switch (this.state) {
      case 'breakout': case 'move': {
        P.crouch = false;
        let arrived = this.moveTo(dt, this.target.x, this.target.z, (this.state === 'breakout' ? 5.3 : 4.6) + (this.underFire > 0 ? 0.8 : 0));
        if (this.underFire > 0 && this.hopCD <= 0 && this.state === 'move') { if (Math.random() < 0.35) this.hop(0.35); else this.hopCD = 2; }
        // never get stuck running at a spot we can't quite reach: close enough counts, and after a while take cover nearby
        this.moveT = (this.moveT || 0) + dt;
        if (!arrived && this.moveT > 7 && Math.hypot(this.target.x - P.x, this.target.z - P.z) < 2.5) arrived = true;
        if (!arrived && this.moveT > 13) { if (!this.pickNear()) this.startHunt(); break; }
        if (this.enemy && this.seeT > react && Math.hypot(this.enemy.x - P.x, this.enemy.z - P.z) < 22) { this.faceTo(this.enemy.x, this.enemy.z); this.shootAt(dt, this.enemy, true); }
        else this.faceTo(P.x + (this.target.x - P.x), P.z + (this.target.z - P.z) + this.fwd * 3);
        if (arrived) { this.state = 'hide'; this.hideT = 0.6 + Math.random() * 1.2; P.crouch = true; }
        break;
      }
      case 'hide': {
        P.crouch = true; P.speed = 0;
        this.recoverT -= dt; if (this.recoverT <= 0) { this.recoverT = 0.8; this.target = this.coverPos(this.spot); }
        this.moveTo(dt, this.target.x, this.target.z, 2.4);
        { const th = this.threat(); this.faceTo(th.x, th.z); }
        this.hideT -= dt; this.advanceT -= dt * (this.boredT > 8 ? 2 : 1);
        if (this.underFire > 0) this.hideT = Math.max(this.hideT, 0.35);
        if (this.advanceT <= 0) {
          this.advanceT = 6 + Math.random() * 8;
          const mine = this.g.players.filter(o => o.alive && o.team === P.team).length, theirs = this.g.players.filter(o => o.alive && o.team !== P.team).length;
          let push = mine >= theirs + 2 ? 0.85 : mine >= theirs ? 0.6 : mine === 1 ? 0.1 : 0.25;
          if (this.g.rush) push = Math.max(push, 0.55); // tag rush: you come back, so keep the pressure on
          if (this.underFire <= 0 && Math.random() < push) { P.crouch = false; if (this.pickSpot(false)) break; if (Math.random() < 0.7) { this.startHunt(); break; } P.crouch = true; }
        }
        // nobody around for a while, or the round is winding down: go find them
        const alive = this.g.players.filter(o => o.alive).length;
        if (this.underFire <= 0 && (this.boredT > 12 || (alive <= 5 && this.boredT > 6))) { P.crouch = false; this.boredT = 0; this.startHunt(); break; }
        if (this.hideT <= 0) {
          this.state = 'peek'; this.peekT = 1.2 + Math.random() * 1.6; this.peek = this.peekPos(this.spot); if (Math.random() < 0.4) this.peekSide *= -1;
          if (this.hopCD <= 0 && Math.random() < 0.3) this.hop(0.3 + Math.random() * 0.3); // now and then pop up over the bunker instead
        }
        break;
      }
      case 'peek': {
        P.crouch = this.spot.h >= 1.45 ? Math.random() < 0.002 : false;
        this.moveTo(dt, this.peek.x, this.peek.z, 2.6);
        if (this.enemy) { this.faceTo(this.enemy.x, this.enemy.z); if (this.seeT > react) this.shootAt(dt, this.enemy, false); }
        else { const th = this.threat(); this.faceTo(th.x, th.z); } // pre-aim where we last saw them
        this.peekT -= dt;
        if (this.peekT <= 0) { this.state = 'hide'; this.hideT = 0.8 + Math.random() * 1.6; }
        break;
      }
    }
    if (this.state === 'hunt') {
      P.crouch = false; this.huntT += dt; this.retargetT -= dt;
      if (this.retargetT <= 0) {
        this.retargetT = this.chase ? 0.6 : 1.5; const e = this.chase && this.chase.alive ? this.chase : this.nearestEnemy();
        if (e) {
          const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, sd = this.peekSide * 0.45, R = Math.min(this.chase ? 5 : 13, d);
          this.target = this.reach(Math.max(-15.5, Math.min(15.5, e.x + (ux - uz * sd) * R)), Math.max(-24.5, Math.min(24.5, e.z + (uz + ux * sd) * R)));
        }
      }
      const arrived = this.target ? this.moveTo(dt, this.target.x, this.target.z, 4.5) : true;
      if (this.hopCD <= 0) { if (Math.random() < 0.5) this.hop(0.5 + Math.random() * 0.5); else this.hopCD = 3; }
      if (this.enemy && this.seeT > react) { this.faceTo(this.enemy.x, this.enemy.z); this.shootAt(dt, this.enemy, true); }
      else if (this.target) this.faceTo(this.target.x, this.target.z);
      // found someone (or got there): take the closest cover and fight from it
      if (!this.chase && ((this.enemy && this.seeT > react + 0.9) || this.underFire > 0 || arrived || this.huntT > 9)) { if (!this.pickNear()) { this.retargetT = 0; this.huntT = 0; } }
      if (this.chase && (!this.chase.alive || this.huntT > 20)) { this.chase = null; if (!this.pickNear()) this.huntT = 0; }
    }
    // center flag: run for it, run it home, or run down whoever has it
    const F = this.g.flag;
    if (F) {
      this.flagT -= dt; if (this.calledT > 0) this.calledT -= dt;
      if (this.flagT <= 0) { this.flagT = 0.45 + Math.random() * 0.2; this.flagThink(F); }
      if (this.state === 'getflag' || this.state === 'carry') {
        P.crouch = false;
        const tgt = this.state === 'carry' ? this.ringSpot : this.flagSpot(F);
        const arrived = this.moveTo(dt, tgt.x, tgt.z, this.state === 'carry' ? 5.8 : 5.2); // a carrier sprints for it
        if (this.enemy && this.seeT > react && Math.hypot(this.enemy.x - P.x, this.enemy.z - P.z) < 24) { this.faceTo(this.enemy.x, this.enemy.z); this.shootAt(dt, this.enemy, true); }
        else this.faceTo(tgt.x, tgt.z);
        this.huntT = (this.huntT || 0) + dt;
        const far = Math.hypot(F.x - P.x, F.z - P.z) > 8;
        if (this.state === 'getflag' && (this.huntT > 18 || (arrived && F.holder !== P && this.huntT > 4) || (this.underFire > 1.2 && far && Math.random() < 0.5))) { this.state = 'hide'; if (!this.pickNear()) this.startHunt(); }
      }
    }
    const Z = this.g.zone;
    if (Z) {
      this.zoneT -= dt; if (this.calledT > 0) this.calledT -= dt;
      if (this.zoneT <= 0) { this.zoneT = 0.5 + Math.random() * 0.3; this.zoneThink(Z); }
      if (this.state === 'zone' && this.zoneSpot) {
        const far = Math.hypot(this.zoneSpot.x - P.x, this.zoneSpot.z - P.z), arrived = this.moveTo(dt, this.zoneSpot.x, this.zoneSpot.z, far > 5 ? 5.2 : far > 1 ? 3.6 : 2.2);
        const shooting = this.enemy && this.seeT > react && Math.hypot(this.enemy.x - P.x, this.enemy.z - P.z) < 26;
        if (shooting) { this.faceTo(this.enemy.x, this.enemy.z); this.shootAt(dt, this.enemy, !arrived); }
        else { const th = this.threat(); this.faceTo(th.x, th.z); }
        // tucked in behind the middle bunker once there; up for a moment every so often to look over it
        this.peekT = (this.peekT || 0) - dt; if (this.peekT < -2.2) this.peekT = 0.9 + Math.random() * 0.8;
        P.crouch = arrived && (this.underFire > 0 || (!shooting && this.peekT <= 0));
      }
    }
    this.g.park.collide(P, 0.32);
    P.vx = (P.x - ox) / Math.max(dt, 1e-4); P.vz = (P.z - oz) / Math.max(dt, 1e-4);
  }
}
