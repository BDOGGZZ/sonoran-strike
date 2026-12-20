// Outfits: what you can buy with the coins you earn by playing, and your wallet (kept on this device,
// and in your Google account once you sign in). Everything here is cosmetic: no outfit changes how you play.

export const SLOTS = [
  { key: 'head', name: 'Head' },
  { key: 'body', name: 'Body' },
  { key: 'jet', name: 'Jetpack' },
];
export const ITEMS = {
  head: [
    { id: 'wrap', name: 'Head Wrap', price: 0 },
    { id: 'cap', name: 'Backwards Cap', price: 150 },
    { id: 'beanie', name: 'Pom Beanie', price: 200 },
    { id: 'mohawk', name: 'Spiky Mohawk', price: 250 },
    { id: 'cowboy', name: 'Cowboy Hat', price: 350 },
    { id: 'viking', name: 'Viking Helmet', price: 450 },
    { id: 'astro', name: 'Astro Helmet', price: 600 },
    { id: 'crown', name: 'Crown', price: 900 },
  ],
  body: [
    { id: 'jersey', name: 'Team Jersey', price: 0 },
    { id: 'stripes', name: 'Racing Stripes', price: 200 },
    { id: 'hoodie', name: 'Hoodie', price: 300 },
    { id: 'vest', name: 'Tactical Vest', price: 400 },
    { id: 'tux', name: 'Tuxedo', price: 500 },
    { id: 'armor', name: 'Robot Armor', price: 750 },
  ],
  jet: [
    { id: 'classic', name: 'Classic Flame', price: 0 },
    { id: 'blue', name: 'Blue Flame', price: 150 },
    { id: 'toxic', name: 'Toxic Green', price: 200 },
    { id: 'purple', name: 'Purple Haze', price: 250 },
    { id: 'rainbow', name: 'Rainbow', price: 600 },
  ],
};
export const DEFAULT = { head: 'wrap', body: 'jersey', jet: 'classic' };
export const START_COINS = 150;
// coins for playing: a tag, a round your team wins, the match, and a little just for playing a round
export const PAY = { tag: 10, round: 15, played: 5, match: 50 };

const valid = (slot, id) => ITEMS[slot].some(i => i.id === id);
export const itemOf = (slot, id) => ITEMS[slot].find(i => i.id === id) || ITEMS[slot][0];
// an outfit travels over the network as "head.body.jet"; anything unknown falls back to the default
export function encode(o) { return [o.head, o.body, o.jet].join('.'); }
export function decode(s) {
  const [head, body, jet] = String(s || '').split('.');
  return { head: valid('head', head) ? head : DEFAULT.head, body: valid('body', body) ? body : DEFAULT.body, jet: valid('jet', jet) ? jet : DEFAULT.jet };
}
// bots dress up too (so you can see what is out there), from a fixed pick so the same bot keeps its look
export function botOutfit(seed) {
  const mix = (k) => { let h = Math.imul(seed ^ Math.imul(k, 0x9e3779b9), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
  const pick = (slot, k) => { const list = ITEMS[slot], h = mix(k); return h % 3 === 0 ? list[0].id : list[(h >>> 4) % list.length].id; }; // about a third keep the default
  return { head: pick('head', 1), body: pick('body', 2), jet: pick('jet', 3) };
}

// ---------- the wallet ----------
const KEY = 'pp_wallet';
function fresh() { return { coins: START_COINS, owned: [], eq: { ...DEFAULT }, v: 1 }; }
function clean(w) {
  const out = fresh();
  if (w && typeof w === 'object') {
    out.coins = Math.max(0, Math.min(1e6, Math.floor(+w.coins || 0)));
    if (Array.isArray(w.owned)) out.owned = [...new Set(w.owned.filter(k => typeof k === 'string' && valid(...k.split(':'))))].slice(0, 100);
    if (w.eq) out.eq = decode(encode({ ...DEFAULT, ...w.eq }));
  }
  for (const s of SLOTS) if (!owns(out, s.key, out.eq[s.key])) out.eq[s.key] = DEFAULT[s.key]; // can only wear what you own
  return out;
}
export function owns(w, slot, id) { return itemOf(slot, id).price === 0 || w.owned.includes(slot + ':' + id); }
export class Wallet {
  constructor() {
    let w = null; try { w = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* first time */ }
    this.w = w ? clean(w) : fresh(); this.onChange = null; this.save();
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
    const c = clean(cloud), m = { coins: Math.max(c.coins, this.w.coins), owned: [...new Set([...c.owned, ...this.w.owned])], eq: cloud ? c.eq : this.w.eq, v: 1 };
    this.w = clean(m); this.save(); return this.w;
  }
  data() { return { coins: this.w.coins, owned: [...this.w.owned], eq: { ...this.w.eq } }; }
  // signed out: this device starts fresh, so the next person to sign in here never gets your outfits
  reset() { this.w = fresh(); this.save(); }
}
