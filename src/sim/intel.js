// What a player knows about the enemy army, for the dock's summary. Everything here goes through
// visible(): for now everything except hidden units (`hide`) outside detection (isHidden
// in game.js). When fog of war comes, it decides what each side can see, so scouting matters
// without changing the summary. No DOM here; the text is
// in src/ui/describe.js.

import { DAMAGE } from '../rules.js';
import { faction, udef, bdef, canHitType, mitigation, isHidden, isFixed, evolved } from './game.js';

export const visible = (s, viewer, e) => !isHidden(s, viewer, e);

const byCount = (m) => [...m.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));

// The enemy army as `viewer` can see it: unit count and HP, the share of that HP by attack type,
// by armor type and flying, the unit types, and the finished buildings that train units.
export function armySummary(s, viewer) {
  const enemy = 1 - viewer;
  const units = s.units.filter((u) => u.team === enemy && u.hp > 0 && visible(s, viewer, u));
  const hp = units.reduce((n, u) => n + u.hp, 0);
  const attack = {}, armor = {}, types = new Map(), trainers = new Map();
  let flying = 0;
  for (const u of units) {
    const d = udef(s, u), w = u.hp / hp;
    attack[d.atk] = (attack[d.atk] || 0) + w;
    armor[d.armor] = (armor[d.armor] || 0) + w;
    if (d.fly) flying += w;
    types.set(d.name, (types.get(d.name) || 0) + 1);
  }
  for (const b of s.buildings) {
    if (b.team !== enemy || isFixed(b) || b.progress < 1 || !visible(s, viewer, b)) continue;
    const d = bdef(s, b);
    if (d.unit) trainers.set(d.name, (trainers.get(d.name) || 0) + 1);
  }
  return { units: units.length, hp, attack, armor, flying, types: byCount(types), trainers: byCount(trainers), list: units, evolved: evolved(s, enemy) };
}

// Armor matchup of each of `team`'s unit types against the enemy army in `sum`: the damage table
// times armor amounts and magic resist, not HP, damage or cost. offence: HP-weighted average share
// of its attack that lands on them, 0 against units it cannot hit (flyers). defence: the same for
// their attacks on it (lower is better). Sorted by offence, best first.
export function matchups(s, team, sum) {
  if (!sum.hp) return [];
  const f = faction(s, team);
  // the types you can train and that fight (not a unit whose use is what it lets out, or the bombs)
  const own = new Set(Object.values(f.buildings).map((b) => b.unit));
  return Object.entries(f.units).filter(([key, d]) => own.has(key) && d.dmg > 0).map(([key, d]) => {
    let offence = 0, defence = 0;
    for (const u of sum.list) {
      const e = udef(s, u), w = u.hp / sum.hp;
      if (canHitType(d, !!e.fly)) offence += w * (DAMAGE[d.atk]?.[e.armor] ?? 1) * mitigation(e, d.atk);
      if (canHitType(e, !!d.fly)) defence += w * (DAMAGE[e.atk]?.[d.armor] ?? 1) * mitigation(d, e.atk);
    }
    return { key, name: d.name, offence, defence };
  }).sort((a, b) => b.offence - a.offence || a.defence - b.defence);
}
