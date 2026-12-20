// Bot players: break out to a bunker, hide, peek, shoot in short bursts, and push up when it looks safe.
import * as THREE from 'three';
import { BALL } from './marker.js';

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
export const eyeY = (p) => (p.crouch ? 1.02 : 1.58);
export const chestY = (p) => (p.crouch ? 0.82 : 1.2);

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
        score = -d * 0.4 - Math.abs(s.x - P.x) * 0.25 + (cur - own) * 0.3 + Math.random() * 2;
      }
      if (score > bs) { bs = score; best = s; }
    }
    if (best) { this.spot = best; this.target = this.coverPos(best); this.state = breakout ? 'breakout' : 'move'; }
    return !!best;
  }
  coverPos(s) { return { x: s.x + (Math.random() - 0.5) * 0.3, z: s.z - this.fwd * (s.r + 0.55) }; }
  peekPos(s) {
    if (s.h < 1.45) return this.coverPos(s); // short bunker: just stand up
    return { x: s.x + this.peekSide * (s.r + 0.42), z: s.z - this.fwd * (s.r * 0.35 + 0.25) };
  }
  canSee(o) {
    const P = this.P; tmpA.set(P.x, eyeY(P), P.z); tmpB.set(o.x, chestY(o), o.z);
    if (tmpA.distanceTo(tmpB) > 38) return false;
    return !this.g.park.blocked(tmpA, tmpB);
  }
  findEnemy() {
    let best = null, bd = 1e9;
    for (const o of this.g.players) { if (!o.alive || o.team === this.P.team) continue; const d = Math.hypot(o.x - this.P.x, o.z - this.P.z); if (d < bd && this.canSee(o)) { bd = d; best = o; } }
    return best;
  }
  faceTo(x, z) { this.P.yaw = Math.atan2(-(x - this.P.x), -(z - this.P.z)); }
  moveTo(dt, tx, tz, speed) {
    const P = this.P; let dx = tx - P.x, dz = tz - P.z; const d = Math.hypot(dx, dz);
    if (d < 0.15) { P.speed = 0; return true; }
    // if we stop making progress, sidestep around whatever is in the way
    if (d > this.lastD - 0.02) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
    this.lastD = Math.min(this.lastD, d);
    if (this.stuckT > 0.8 && !this.detour) { const s = Math.random() < 0.5 ? -1 : 1; this.detour = { x: P.x - dz / d * 2.2 * s, z: P.z + dx / d * 2.2 * s, t: 1.0 }; this.stuckT = 0; }
    if (this.detour) { dx = this.detour.x - P.x; dz = this.detour.z - P.z; this.detour.t -= dt; if (this.detour.t <= 0 || Math.hypot(dx, dz) < 0.3) { this.detour = null; this.lastD = 1e9; } }
    const dd = Math.hypot(dx, dz) || 1, step = Math.min(speed * dt, d);
    P.x += dx / dd * step; P.z += dz / dd * step; P.speed = speed;
    return false;
  }
  shootAt(dt, o, moving) {
    const P = this.P;
    this.fireT -= dt; if (this.fireT > 0) return;
    if (this.burst <= 0) { this.burst = 2 + Math.floor(Math.random() * 3); this.fireT = 0.8 + Math.random() * 0.8; return; }
    this.burst--; this.fireT = 0.17 + Math.random() * 0.1;
    // aim with some lead and arc, plus a human-sized wobble
    const from = tmpA.set(P.x, eyeY(P) - 0.12, P.z), d = Math.hypot(o.x - P.x, o.z - P.z), t = d / BALL.speed;
    const lead = 0.25 * Math.random();
    const aim = tmpB.set(o.x + (o.vx || 0) * t * lead, chestY(o) + 0.5 * BALL.gravity * t * t, o.z + (o.vz || 0) * t * lead);
    const dir = aim.sub(from).normalize();
    // fair, beatable aim: wide wobble, worse on the move, while you are moving, and in the first seconds after spotting you
    const spread = (0.034 + 0.0016 * d) * (moving ? 1.9 : 1) * (this.seeT < 1.5 ? 1.5 : 1) * ((o.speed || 0) > 1 ? 1.35 : 1) * (o.isBot ? 1 : 1.25) / this.skill;
    dir.x += (Math.random() - 0.5) * 2 * spread; dir.y += (Math.random() - 0.5) * 2 * spread * 0.7; dir.z += (Math.random() - 0.5) * 2 * spread; dir.normalize();
    P.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    this.g.shoot(P, dir);
  }
  update(dt) {
    const P = this.P; if (!P.alive) return;
    const ox = P.x, oz = P.z;
    this.t += dt;
    // keep an eye out (a few times a second, not every frame)
    this.scanT = (this.scanT || 0) - dt;
    if (this.scanT <= 0) { this.scanT = 0.2 + Math.random() * 0.1; const e = this.findEnemy(); if (e !== this.enemy) { this.enemy = e; this.seeT = 0; } }
    if (this.enemy && !this.enemy.alive) this.enemy = null;
    if (this.enemy) this.seeT += dt;
    const react = (0.8 / this.skill + 0.45) * (this.enemy && !this.enemy.isBot ? 1.3 : 1); // time to notice and aim before the first shot
    switch (this.state) {
      case 'breakout': case 'move': {
        P.crouch = false;
        const arrived = this.moveTo(dt, this.target.x, this.target.z, this.state === 'breakout' ? 5.3 : 4.4);
        if (this.enemy && this.seeT > react && Math.hypot(this.enemy.x - P.x, this.enemy.z - P.z) < 16) { this.faceTo(this.enemy.x, this.enemy.z); this.shootAt(dt, this.enemy, true); }
        else this.faceTo(P.x + (this.target.x - P.x), P.z + (this.target.z - P.z) + this.fwd * 3);
        if (arrived) { this.state = 'hide'; this.hideT = 0.6 + Math.random() * 1.2; P.crouch = true; }
        break;
      }
      case 'hide': {
        P.crouch = true; P.speed = 0;
        this.moveTo(dt, this.target.x, this.target.z, 2.2);
        this.faceTo(this.spot.x, this.spot.z);
        this.hideT -= dt; this.advanceT -= dt;
        if (this.advanceT <= 0) {
          this.advanceT = 6 + Math.random() * 8;
          const mine = this.g.players.filter(o => o.alive && o.team === P.team).length, theirs = this.g.players.filter(o => o.alive && o.team !== P.team).length;
          if ((mine >= theirs && Math.random() < 0.6) || Math.random() < 0.2) { if (this.pickSpot(false)) { P.crouch = false; break; } }
        }
        if (this.hideT <= 0) { this.state = 'peek'; this.peekT = 1.2 + Math.random() * 1.6; this.peek = this.peekPos(this.spot); if (Math.random() < 0.4) this.peekSide *= -1; }
        break;
      }
      case 'peek': {
        P.crouch = this.spot.h >= 1.45 ? Math.random() < 0.002 : false;
        this.moveTo(dt, this.peek.x, this.peek.z, 2.6);
        if (this.enemy) { this.faceTo(this.enemy.x, this.enemy.z); if (this.seeT > react) this.shootAt(dt, this.enemy, false); }
        else this.faceTo(P.x, P.z + this.fwd * 10);
        this.peekT -= dt;
        if (this.peekT <= 0) { this.state = 'hide'; this.hideT = 0.8 + Math.random() * 1.6; }
        break;
      }
    }
    this.g.park.collide(P, 0.32);
    P.vx = (P.x - ox) / Math.max(dt, 1e-4); P.vz = (P.z - oz) / Math.max(dt, 1e-4);
  }
}
