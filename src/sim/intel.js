// What a player knows about the enemy army, for the dock's summary and for the computer opponent. It
// is read off the enemy's unit buildings, not the units on the field: that changes only when
// something is built, and says what is coming. Everything goes through visible(): for now every
// building can be seen. When fog of war comes, it decides what each side can see, so scouting matters
// without changing the summary. No DOM here; the text is in src/ui/describe.js.

import { DAMAGE } from '../rules.js';
import { faction, bdef, canHitType, mitigation, isHidden, isFixed, evolved } from './game.js';

export const visible = (s, viewer, e) => !isHidden(s, viewer, e);

// What the enemy trains, as [unit type, share, building]: each of its unit buildings, weighted by the
// gold put into it. One being built counts already, and one being upgraded as what it becomes.
// Evolved animals (Animal Kingdom) are listed with the armor the new ones wear.
export function production(s, viewer) {
  const list = [], f = faction(s, 1 - viewer);
  const evo = f.trait?.evolution ? evolved(s, 1 - viewer) : null; // what its buildings train from now on wears this
  let total = 0;
  for (const b of s.buildings) {
    if (b.team === viewer || isFixed(b) || !visible(s, viewer, b)) continue;
    const d = b.upgrading ? f.buildings[b.upgrading.key] : bdef(s, b);
    if (!d.unit) continue;
    const gold = b.invested.gold || 0;
    const u = f.units[d.unit];
    list.push([evo && !(u.fly && evo.armor === 'heavy') ? { ...u, armor: evo.armor } : u, gold, d]); // as evolvedFor() in game.js
    total += gold;
  }
  return list.map(([d, g, b]) => [d, g / total, b]);
}

// The enemy army as `viewer` can tell it from those buildings: how many, the share of their gold by
// attack type, by armor type and flying, and the unit types with how many buildings train each.
export function armySummary(s, viewer) {
  const list = production(s, viewer), attack = {}, armor = {}, types = new Map();
  let flying = 0;
  for (const [d, w] of list) {
    attack[d.atk] = (attack[d.atk] || 0) + w;
    armor[d.armor] = (armor[d.armor] || 0) + w;
    if (d.fly) flying += w;
    types.set(d.name, (types.get(d.name) || 0) + 1);
  }
  const trains = [...types.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
  return { buildings: list.length, attack, armor, flying, trains, list, evolved: evolved(s, 1 - viewer) };
}

// Armor matchup of each of `team`'s unit types against the enemy army in `sum`: the damage table
// times armor amounts and magic resist, not HP, damage or cost. offence: the average share, by gold,
// of its attack that lands on them, 0 against units it cannot hit (flyers). defence: the same for
// their attacks on it (lower is better). Sorted by offence, best first.
export function matchups(s, team, sum) {
  if (!sum.buildings) return [];
  const f = faction(s, team);
  // the types you can train and that fight (not a unit whose use is what it lets out, or the bombs)
  const own = new Set(Object.values(f.buildings).map((b) => b.unit));
  return Object.entries(f.units).filter(([key, d]) => own.has(key) && d.dmg > 0).map(([key, d]) => {
    let offence = 0, defence = 0;
    for (const [e, w] of sum.list) {
      if (canHitType(d, !!e.fly)) offence += w * (DAMAGE[d.atk]?.[e.armor] ?? 1) * mitigation(e, d.atk);
      if (canHitType(e, !!d.fly)) defence += w * (DAMAGE[e.atk]?.[d.armor] ?? 1) * mitigation(d, e.atk);
    }
    return { key, name: d.name, offence, defence };
  }).sort((a, b) => b.offence - a.offence || a.defence - b.defence);
}
