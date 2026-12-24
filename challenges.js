// Daily challenges: three small goals a day that pay extra coins. Everyone gets the same three on the same day,
// progress is kept on this device, and a new set starts at midnight.

const POOL = [
  { id: 'tag5', ev: 'tag', goal: 5, pay: 40, text: 'Tag 5 players' },
  { id: 'tag12', ev: 'tag', goal: 12, pay: 80, text: 'Tag 12 players' },
  { id: 'air2', ev: 'airTag', goal: 2, pay: 60, text: 'Tag 2 players while flying' },
  { id: 'crouch3', ev: 'crouchTag', goal: 3, pay: 50, text: 'Tag 3 players while crouched' },
  { id: 'win1', ev: 'win', goal: 1, pay: 40, text: 'Win a match' },
  { id: 'win3', ev: 'win', goal: 3, pay: 100, text: 'Win 3 matches' },
  { id: 'play3', ev: 'match', goal: 3, pay: 40, text: 'Play 3 matches' },
  { id: 'clean', ev: 'cleanRound', goal: 1, pay: 50, text: 'Win a round untouched' },
  { id: 'clean3', ev: 'cleanRound', goal: 3, pay: 90, text: 'Win 3 rounds untouched' },
  { id: 'hard', ev: 'hardWin', goal: 1, pay: 100, text: 'Beat the Hard bots' },
  { id: 'mvp', ev: 'mvp', goal: 1, pay: 60, text: 'Be the MVP of a match' },
  { id: 'big', ev: 'bigMatch', goal: 1, pay: 50, text: 'Get 3 tags in one match' },
  { id: 'cap', ev: 'capture', goal: 1, pay: 70, text: 'Hang the flag (Center flag)' },
  { id: 'zone', ev: 'zoneWin', goal: 1, pay: 70, text: 'Be in the zone when your team fills it (Zone)' },
  { id: 'nade', ev: 'nadeTag', goal: 1, pay: 50, text: 'Tag someone with a paint grenade' },
  { id: 'nade2', ev: 'nadeTag', goal: 3, pay: 100, text: 'Tag 3 players with paint grenades' },
  { id: 'rush8', ev: 'rushTag', goal: 8, pay: 70, text: 'Tag 8 players in Tag rush' },
  { id: 'take5', ev: 'takeTag', goal: 5, pay: 70, text: 'Win 5 players over in Takeover' },
  { id: 'prac200', ev: 'prac200', goal: 1, pay: 50, text: 'Score 200 in one Target practice' },
  { id: 'bull5', ev: 'pracBull', goal: 5, pay: 50, text: 'Hit 5 bullseyes in Target practice' },
];
const KEY = 'pp_ch';
const dayOf = (d = new Date()) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }

// the same three for everyone on a given day, never two of the same kind
export function pickFor(day) {
  const out = [], kinds = new Set(); let h = hash('pp' + day);
  for (let tries = 0; out.length < 3 && tries < 60; tries++) {
    const c = POOL[h % POOL.length]; h = hash(String(h));
    if (!kinds.has(c.ev)) { kinds.add(c.ev); out.push(c); }
  }
  return out;
}

export class Challenges {
  constructor() { this.onDone = null; this.load(); }
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* first time */ }
    this.day = dayOf();
    this.s = s && s.day === this.day && s.p && typeof s.p === 'object' ? { day: s.day, p: s.p, paid: Array.isArray(s.paid) ? s.paid : [] } : { day: this.day, p: {}, paid: [] };
    this.today = pickFor(this.day);
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (e) { /* private mode */ } }
  fresh() { if (dayOf() !== this.day) this.load(); } // past midnight: a new set
  // something happened in a match; returns the challenges it finished
  event(ev, n = 1) {
    this.fresh(); const done = [];
    for (const c of this.today) {
      if (c.ev !== ev || this.s.paid.includes(c.id)) continue;
      const v = Math.min(c.goal, (Math.max(0, Math.floor(+this.s.p[c.id] || 0))) + n); this.s.p[c.id] = v;
      if (v >= c.goal) { this.s.paid.push(c.id); done.push(c); }
    }
    this.save(); for (const c of done) this.onDone && this.onDone(c);
    return done;
  }
  list() { this.fresh(); return this.today.map(c => ({ ...c, prog: Math.min(c.goal, Math.floor(+this.s.p[c.id] || 0)), done: this.s.paid.includes(c.id) })); }
}
