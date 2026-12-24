// Outfits: what you can buy with the coins you earn by playing, and your wallet (kept on this device,
// and in your Google account once you sign in). Everything here is cosmetic: no outfit changes how you play.

export const SLOTS = [
  { key: 'head', name: 'Head' },
  { key: 'body', name: 'Body' },
  { key: 'jet', name: 'Jetpack' },
  { key: 'gun', name: 'Marker' },
  { key: 'pop', name: 'Tag burst' }, // the comic word that pops where you tag someone (bursts.js)
];
export const ITEMS = {
  head: [
    { id: 'wrap', name: 'Head Wrap', price: 0 },
    { id: 'cap', name: 'Backwards Cap', price: 150 },
    { id: 'party', name: 'Party Hat', price: 180 },
    { id: 'beanie', name: 'Pom Beanie', price: 200 },
    { id: 'mohawk', name: 'Spiky Mohawk', price: 250 },
    { id: 'headphones', name: 'Headphones', price: 300 },
    { id: 'cowboy', name: 'Cowboy Hat', price: 350 },
    { id: 'viking', name: 'Viking Helmet', price: 450 },
    { id: 'tophat', name: 'Top Hat', price: 550 },
    { id: 'astro', name: 'Astro Helmet', price: 600 },
    { id: 'halo', name: 'Halo', price: 800 },
    { id: 'crown', name: 'Crown', price: 900 },
  ],
  body: [
    { id: 'jersey', name: 'Team Jersey', price: 0 },
    { id: 'stripes', name: 'Racing Stripes', price: 200 },
    { id: 'scarf', name: 'Scarf', price: 250 },
    { id: 'hoodie', name: 'Hoodie', price: 300 },
    { id: 'vest', name: 'Tactical Vest', price: 400 },
    { id: 'sash', name: 'Champion Sash', price: 450 },
    { id: 'tux', name: 'Tuxedo', price: 500 },
    { id: 'armor', name: 'Robot Armor', price: 750 },
  ],
  jet: [
    { id: 'classic', name: 'Classic Flame', price: 0 },
    { id: 'blue', name: 'Blue Flame', price: 150 },
    { id: 'toxic', name: 'Toxic Green', price: 200 },
    { id: 'purple', name: 'Purple Haze', price: 250 },
    { id: 'pink', name: 'Bubblegum', price: 250 },
    { id: 'golden', name: 'Golden', price: 450 },
    { id: 'rainbow', name: 'Rainbow', price: 600 },
  ],
  gun: [
    { id: 'team', name: 'Team Colors', price: 0 },
    { id: 'stealth', name: 'Stealth', price: 250 },
    { id: 'pearl', name: 'Pearl', price: 350 },
    { id: 'neon', name: 'Neon', price: 400 },
    { id: 'chrome', name: 'Chrome', price: 500 },
    { id: 'copper', name: 'Copper', price: 650 },
    { id: 'gold', name: 'Gold', price: 900 },
  ],
  pop: [
    { id: 'none', name: 'Classic', price: 0 },
    { id: 'splat', name: 'Splat!', price: 200 },
    { id: 'pow', name: 'Pow!', price: 250 },
    { id: 'bam', name: 'Bam!', price: 300 },
    { id: 'boom', name: 'Boom!', price: 400 },
    { id: 'zap', name: 'Zap!', price: 500 },
    { id: 'wham', name: 'Wham!', price: 650 },
    { id: 'kapow', name: 'Gold Kapow!', price: 900 },
  ],
};
// how each marker looks: for the body, barrel, air tank and the accent rings, a lightness and saturation of the
// team's color (or of a fixed hue, for gold), and how metal and how rough the finish is: [l, s, metal, rough, hue]
export const MARKER_LOOKS = {
  team: { body: [0.5, 0.7, 0.6, 0.3], barrel: [0.1, 0.35, 0.5, 0.32], tank: [0.2, 0.4, 0.3, 0.38], accent: [0.5, 0.7, 0.6, 0.3] },
  stealth: { body: [0.075, 0.1, 0.3, 0.6], barrel: [0.05, 0.08, 0.35, 0.5], tank: [0.07, 0.08, 0.2, 0.62], accent: [0.56, 0.9, 0.3, 0.3] },
  pearl: { body: [0.9, 0.12, 0.05, 0.2, null, 1], barrel: [0.12, 0.3, 0.5, 0.32], tank: [0.84, 0.1, 0.05, 0.25, null, 1], accent: [0.5, 0.75, 0.5, 0.3] },
  chrome: { body: [0.93, 0.05, 0.78, 0.14], barrel: [0.8, 0.04, 0.8, 0.16], tank: [0.88, 0.05, 0.78, 0.14], accent: [0.5, 0.75, 0.5, 0.3] },
  neon: { body: [0.55, 1, 0.05, 0.24, 0.24, 1], barrel: [0.06, 0.05, 0.4, 0.35, 0.24], tank: [0.07, 0.05, 0.3, 0.4, 0.24], accent: [0.6, 1, 0.05, 0.2, 0.24] }, // lime green with black parts, on either team
  copper: { body: [0.48, 0.62, 1, 0.24, 0.055], barrel: [0.08, 0.1, 0.5, 0.3], tank: [0.42, 0.58, 1, 0.26, 0.05], accent: [0.62, 0.7, 1, 0.18, 0.065] },
  gold: { body: [0.62, 0.9, 1, 0.2, 0.118], barrel: [0.08, 0.1, 0.5, 0.3], tank: [0.5, 0.85, 1, 0.24, 0.11], accent: [0.74, 0.95, 1, 0.16, 0.13] },
};
export const DEFAULT = { head: 'wrap', body: 'jersey', jet: 'classic', gun: 'team', pop: 'none' };
export const START_COINS = 150;
// coins for playing: a tag, a round your team wins, the match, and a little just for playing a round
export const PAY = { tag: 10, round: 15, played: 5, match: 50, daily: 100, flag: 25 }; // flag: for hanging the flag in center flag; // daily: extra for your first match win each day

const valid = (slot, id) => !!ITEMS[slot] && ITEMS[slot].some(i => i.id === id);
export const itemOf = (slot, id) => ITEMS[slot].find(i => i.id === id) || ITEMS[slot][0];
// an outfit travels over the network as "head.body.jet.gun"; anything missing or unknown falls back to the default
export function encode(o) { return SLOTS.map(s => o[s.key] || DEFAULT[s.key]).join('.'); }
export function decode(s) {
  const parts = String(s || '').split('.'), o = {};
  SLOTS.forEach((sl, i) => { o[sl.key] = valid(sl.key, parts[i]) ? parts[i] : DEFAULT[sl.key]; });
  return o;
}
// bots dress up too (so you can see what is out there), from a fixed pick so the same bot keeps its look
export function botOutfit(seed) {
  const mix = (k) => { let h = Math.imul(seed ^ Math.imul(k, 0x9e3779b9), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
  const pick = (slot, k) => { const list = ITEMS[slot], h = mix(k); return h % 3 === 0 ? list[0].id : list[(h >>> 4) % list.length].id; }; // about a third keep the default
  const pop = mix(5) % 5 < 3 ? 'none' : ITEMS.pop[1 + (mix(6) >>> 4) % (ITEMS.pop.length - 1)].id; // most bots keep it plain, so the field is not all words
  return { head: pick('head', 1), body: pick('body', 2), jet: pick('jet', 3), gun: pick('gun', 4), pop };
}

// first match win of the day pays a bonus; the day is kept on this device (it is only for cosmetics)
const DAY_KEY = 'pp_daily';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
export function dailyReady() { try { return localStorage.getItem(DAY_KEY) !== today(); } catch (e) { return false; } }
export function claimDaily() { if (!dailyReady()) return false; try { localStorage.setItem(DAY_KEY, today()); } catch (e) { return false; } return true; }
// items you can afford now and have not seen in the shop yet light a dot on the Outfits button
const SEEN_KEY = 'pp_seen';
export function affordable(w) { const out = []; for (const s of SLOTS) for (const it of ITEMS[s.key]) if (it.price > 0 && it.price <= w.coins && !owns(w, s.key, it.id)) out.push(s.key + ':' + it.id); return out; }
function seenList() { try { const a = JSON.parse(localStorage.getItem(SEEN_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
export function hasNew(w) { const seen = seenList(); return affordable(w).some(k => !seen.includes(k)); }
export function markSeen(w) { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenList(), ...affordable(w)])].slice(-200))); } catch (e) { /* private mode */ } }

// ---------- the wallet ----------
const KEY = 'pp_wallet';
// your record: matches, wins, total tags, most tags in one match and experience; then for the Career screen: times tagged,
// grenade tags, tags while flying, flags hung, zones held, best chain of quick tags, rounds won, seconds played, matches in each mode and daily challenges done;
// and from target practice: best score, runs, targets hit and bullseyes
const ZERO_ST = { m: 0, w: 0, t: 0, best: 0, xp: 0, o: 0, g: 0, a: 0, f: 0, z: 0, c: 0, r: 0, tp: 0, me: 0, mf: 0, mz: 0, mr: 0, d: 0, pb: 0, pr: 0, ph: 0, pu: 0, mt: 0 };
export const ST_KEYS = Object.keys(ZERO_ST);
// levels: each one takes a little more experience than the last (300, 400, 500 ...), up to level 99
export const XP = { tag: 100, nade: 50, played: 20, round: 60, match: 50, win: 200, flag: 150, chal: 100 };
export function levelOf(xp) {
  let lv = 1, left = Math.max(0, xp || 0), need = 300;
  while (left >= need && lv < 99) { left -= need; lv++; need += 100; }
  return { lv, into: lv >= 99 ? need : left, need };
}
export const levelPay = (lv) => Math.min(200, 20 + lv * 10); // coins for reaching a level
function cleanSt(st) { const o = { ...ZERO_ST }; if (st && typeof st === 'object') for (const k in o) o[k] = Math.max(0, Math.min(1e7, Math.floor(+st[k] || 0))); return o; }
function fresh() { return { coins: START_COINS, owned: [], eq: { ...DEFAULT }, st: { ...ZERO_ST }, aw: [], v: 1 }; }
const cleanAw = (aw) => (Array.isArray(aw) ? [...new Set(aw.filter(k => typeof k === 'string' && /^[a-z0-9]{1,16}$/.test(k)))].slice(0, 64) : []); // awards earned (see awards.js)
function clean(w) {
  const out = fresh();
  if (w && typeof w === 'object') {
    out.coins = Math.max(0, Math.min(1e6, Math.floor(+w.coins || 0)));
    if (Array.isArray(w.owned)) out.owned = [...new Set(w.owned.filter(k => typeof k === 'string' && valid(...k.split(':'))))].slice(0, 100);
    if (w.eq) out.eq = decode(encode({ ...DEFAULT, ...w.eq }));
    out.st = cleanSt(w.st || w.stats);
    out.aw = cleanAw(w.aw);
  }
  for (const s of SLOTS) if (!owns(out, s.key, out.eq[s.key])) out.eq[s.key] = DEFAULT[s.key]; // can only wear what you own
  return out;
}
function maxSt(a, b) { const o = {}; for (const k in ZERO_ST) o[k] = Math.max(a[k] || 0, b[k] || 0); return o; }
export function owns(w, slot, id) { return itemOf(slot, id).price === 0 || w.owned.includes(slot + ':' + id); }
export class Wallet {
  constructor() {
    let w = null; try { w = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* first time */ }
    this.w = w ? clean(w) : fresh(); this.onChange = null;
    try { const old = JSON.parse(localStorage.getItem('pp_stats')); if (old) { this.w.st = maxSt(this.w.st, cleanSt(old)); localStorage.removeItem('pp_stats'); } } catch (e) { /* none */ } // from before the record lived here
    this.save();
  }
  get coins() { return this.w.coins; }
  get eq() { return this.w.eq; }
  owns(slot, id) { return owns(this.w, slot, id); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.w)); } catch (e) { /* private mode */ } this.onChange && this.onChange(this.w); }
  earn(n) { if (n > 0) { this.w.coins = Math.min(1e6, this.w.coins + n); this.save(); } }
  buy(slot, id) {
    const it = itemOf(slot, id); if (this.owns(slot, id) || this.w.coins < it.price) return false;
    this.w.coins -= it.price; this.w.owned.push(slot + ':' + id); this.w.eq[slot] = id; this.save(); return true;
  }
  equip(slot, id) { if (!this.owns(slot, id)) return false; this.w.eq[slot] = id; this.save(); return true; }
  // signing in: what you own here and in your account are combined, and you keep the bigger coin balance
  merge(cloud) {
    const c = clean(cloud), m = { coins: Math.max(c.coins, this.w.coins), owned: [...new Set([...c.owned, ...this.w.owned])], eq: cloud ? c.eq : this.w.eq, st: maxSt(c.st, this.w.st), aw: [...new Set([...c.aw, ...this.w.aw])], v: 1 };
    this.w = clean(m); this.save(); return this.w;
  }
  data() { return { coins: this.w.coins, owned: [...this.w.owned], eq: { ...this.w.eq }, st: { ...this.w.st }, aw: [...this.w.aw] }; }
  get record() { return this.w.st; }
  get awards() { return this.w.aw; }
  claimAward(id) { if (this.w.aw.includes(id) || this.w.aw.length >= 64) return false; this.w.aw.push(id); this.save(); return true; }
  addXp(n) { if (n > 0) { this.w.st.xp = Math.min(1e7, this.w.st.xp + Math.floor(n)); this.save(); } }
  addStat(k, n = 1) { if (k in ZERO_ST && n > 0) { this.w.st[k] = Math.min(1e7, (this.w.st[k] || 0) + Math.floor(n)); this.save(); } }
  maxStat(k, v) { if (k in ZERO_ST && v > (this.w.st[k] || 0)) { this.w.st[k] = Math.min(1e7, Math.floor(v)); this.save(); } }
  // a match finished: count it, and say whether it set a new best for tags
  addMatch(won, tags, gm = '', secs = 0) {
    const st = this.w.st; st.m++; if (won) st.w++; st.t += tags;
    const mk = { elim: 'me', flag: 'mf', zone: 'mz', rush: 'mr', take: 'mt' }[gm]; if (mk) st[mk]++;
    st.tp = Math.min(1e7, st.tp + Math.max(0, Math.round(secs)));
    const best = tags > st.best && (st.m > 1 || tags >= 2); if (tags > st.best) st.best = tags;
    this.save(); return best;
  }
  // signed out: this device starts fresh, so the next person to sign in here never gets your outfits
  reset() { this.w = fresh(); this.save(); }
}
