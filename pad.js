// Game controllers (Xbox, PlayStation and most Bluetooth pads, in the standard layout): read the first one
// each frame, and let it drive the menus by moving a highlight between the buttons on screen.
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.17, N = 16;
const dz = (v) => Math.abs(v) < DEAD ? 0 : Math.sign(v) * (Math.abs(v) - DEAD) / (1 - DEAD); // a little slack in the middle so a worn stick never drifts

export class Pad {
  constructor() {
    this.g = null; this.active = false; this.lastUse = 0;
    this.mx = this.my = this.lx = this.ly = this.lt = this.rt = 0;
    this.down = new Array(N).fill(false); this.prev = new Array(N).fill(false); this.eaten = new Array(N).fill(false);
    this.navDir = ''; this.navT = 0;
  }
  poll() {
    let g = null;
    try { for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.connected && p.buttons.length >= 12 && p.axes.length >= 4) { g = p; break; } } catch (e) { /* not allowed here */ }
    this.g = g; this.prev = this.down.slice();
    if (!g) { this.down.fill(false); this.mx = this.my = this.lx = this.ly = this.lt = this.rt = 0; return false; }
    let mx = dz(g.axes[0]), my = dz(g.axes[1]); const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    this.mx = mx; this.my = my; this.lx = dz(g.axes[2]); this.ly = dz(g.axes[3]);
    for (let i = 0; i < N; i++) { const b = g.buttons[i]; this.down[i] = !!b && (b.pressed || b.value > 0.5); if (!this.down[i]) this.eaten[i] = false; }
    this.lt = g.buttons[6] ? g.buttons[6].value : 0; this.rt = g.buttons[7] ? g.buttons[7].value : 0;
    if (this.down.some(Boolean) || this.mx || this.my || this.lx || this.ly) { this.active = true; this.lastUse = performance.now(); }
    return true;
  }
  hit(i) { return this.down[i] && !this.prev[i]; } // pressed this frame
  eat(i) { this.eaten[i] = true; } // used up by a menu: it does nothing else until it is let go
  held(i) { return this.down[i] && !this.eaten[i]; }
  // a direction for menus, from the D-pad or the left stick: once on press, then repeating while held
  nav(dt) {
    const d = this.down[12] || this.my < -0.6 ? 'up' : this.down[13] || this.my > 0.6 ? 'down' : this.down[14] || this.mx < -0.6 ? 'left' : this.down[15] || this.mx > 0.6 ? 'right' : '';
    if (!d) { this.navDir = ''; return ''; }
    if (d !== this.navDir) { this.navDir = d; this.navT = 0.4; return d; }
    this.navT -= dt; if (this.navT <= 0) { this.navT = 0.12; return d; }
    return '';
  }
  rumble(ms, strong = 0.6) {
    const a = this.g && this.g.vibrationActuator; if (!a || !this.active) return;
    try { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }); } catch (e) { /* no rumble here */ }
  }
}

// everything you can press on a screen, in reading order
export function focusables(root) {
  return [...root.querySelectorAll('button, input, a[href], [data-pad]')].filter(e => {
    if (e.disabled || e.offsetParent === null) return false;
    const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden';
  });
}
// the closest thing in a direction: only things past the current one's edge, nearest first, and ones in the
// same row (or column) before ones off to the side. Nothing there: stay put
export function step(list, cur, dir) {
  if (!list.length) return null;
  if (!cur || !list.includes(cur)) return list[0];
  const a = cur.getBoundingClientRect(), side = dir === 'left' || dir === 'right';
  let best = null, bs = Infinity;
  for (const e of list) {
    if (e === cur) continue;
    const r = e.getBoundingClientRect();
    const gap = dir === 'right' ? r.left - a.right : dir === 'left' ? a.left - r.right : dir === 'down' ? r.top - a.bottom : a.top - r.bottom;
    if (gap < -4) continue;
    const off = side ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
    const mid = side ? Math.abs(r.top + r.bottom - a.top - a.bottom) / 2 : Math.abs(r.left + r.right - a.left - a.right) / 2;
    const sc = Math.max(0, gap) + off * 4 + mid * 0.1; if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
