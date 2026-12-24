// Awards: milestones from your career stats. Each one pays coins once, the moment you reach it.
// tier: 0 bronze, 1 silver, 2 gold. key is a stat in the wallet's record ('lv' is your level, worked out from XP)
import { levelOf } from './outfits.js';

export const AWARDS = [
  { id: 'win1', name: 'First win', text: 'Win a match', key: 'w', goal: 1, pay: 50, tier: 0 },
  { id: 'tag10', name: 'Paint slinger', text: 'Tag 10 players', key: 't', goal: 10, pay: 50, tier: 0 },
  { id: 'm10', name: 'Regular', text: 'Play 10 matches', key: 'm', goal: 10, pay: 80, tier: 0 },
  { id: 'best5', name: 'Five star', text: '5 tags in one match', key: 'best', goal: 5, pay: 100, tier: 0 },
  { id: 'chain3', name: 'Triple threat', text: 'Get a Triple tag', key: 'c', goal: 3, pay: 100, tier: 0 },
  { id: 'lv10', name: 'Rising star', text: 'Reach level 10', key: 'lv', goal: 10, pay: 150, tier: 0 },
  { id: 'prac300', name: 'Sharp eye', text: 'Score 300 in practice', key: 'pb', goal: 300, pay: 80, tier: 0 },
  { id: 'win10', name: 'Winner', text: 'Win 10 matches', key: 'w', goal: 10, pay: 150, tier: 1 },
  { id: 'tag100', name: 'Marksman', text: 'Tag 100 players', key: 't', goal: 100, pay: 200, tier: 1 },
  { id: 'air10', name: 'Top gun', text: '10 tags while flying', key: 'a', goal: 10, pay: 150, tier: 1 },
  { id: 'nade10', name: 'Splash zone', text: '10 grenade tags', key: 'g', goal: 10, pay: 150, tier: 1 },
  { id: 'flag5', name: 'Flag runner', text: 'Hang the flag 5 times', key: 'f', goal: 5, pay: 150, tier: 1 },
  { id: 'zone5', name: 'Zone keeper', text: 'Hold the zone 5 times', key: 'z', goal: 5, pay: 150, tier: 1 },
  { id: 'rnd50', name: 'Round after round', text: 'Win 50 rounds', key: 'r', goal: 50, pay: 150, tier: 1 },
  { id: 'chal10', name: 'Daily grinder', text: '10 daily challenges done', key: 'd', goal: 10, pay: 150, tier: 1 },
  { id: 'hour', name: 'Hour of paint', text: 'Play for an hour', key: 'tp', goal: 3600, pay: 150, tier: 1 },
  { id: 'bull100', name: 'Bullseye master', text: '100 practice bullseyes', key: 'pu', goal: 100, pay: 150, tier: 1 },
  { id: 'win50', name: 'Champion', text: 'Win 50 matches', key: 'w', goal: 50, pay: 400, tier: 2 },
  { id: 'tag500', name: 'Paint legend', text: 'Tag 500 players', key: 't', goal: 500, pay: 500, tier: 2 },
  { id: 'm100', name: 'Park veteran', text: 'Play 100 matches', key: 'm', goal: 100, pay: 300, tier: 2 },
  { id: 'best10', name: 'Paint storm', text: '10 tags in one match', key: 'best', goal: 10, pay: 300, tier: 2 },
  { id: 'chain5', name: 'Unstoppable', text: '5 quick tags in a row', key: 'c', goal: 5, pay: 300, tier: 2 },
  { id: 'lv25', name: 'Big shot', text: 'Reach level 25', key: 'lv', goal: 25, pay: 400, tier: 2 },
];

export const awardValue = (st, a) => (a.key === 'lv' ? levelOf(st.xp).lv : st[a.key] || 0);
// how far along an award is, as shown on its card: hours for play time, plain counts for the rest
export function awardProgress(st, a) {
  const v = Math.min(awardValue(st, a), a.goal);
  return a.key === 'tp' ? Math.floor(v / 60) + ' of 60 min' : v.toLocaleString('en-US') + ' of ' + a.goal.toLocaleString('en-US');
}
// the awards reached but not yet paid out
export const newAwards = (st, have) => AWARDS.filter(a => !have.includes(a.id) && awardValue(st, a) >= a.goal);
