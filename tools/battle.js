// Army-vs-army battles in the real simulation, for the balance pass (tools/matrix.mjs and
// tests/balance.test.js). No buildings: two armies start in their own build grids and fight in
// the middle until one side has no units left.
//
// Armies are bought at equal gold: a unit's price is the gold in the building that trains it
// (an upgrade adds the building it upgrades from) times its spawn time, divided by how many units
// a spawn gives. Two sides with the same budget have the same gold in buildings running for the
// same time. Not in the price: build-grid space, the army cap, and the income that a
// building pays back (a share of its cost, so the same per gold for every trainer). Flyers and hidden
// units cost EVASION_PRICE times more for the same stats (src/rules.js).

import { newGame, step, udef } from '../src/sim/game.js';
import { FACTIONS } from '../src/factions/index.js';
import { FIELD, MIDDLE, TICK, DAMAGE, EVASION_PRICE } from '../src/rules.js';

// the building that trains `key`, with the gold of its whole upgrade chain
export function trainerOf(f, key) {
  for (const [bk, b] of Object.entries(f.buildings)) {
    if (b.unit !== key) continue;
    let gold = 0;
    for (let k = bk; k; k = Object.keys(f.buildings).find((x) => f.buildings[x].upgrades?.includes(k))) gold += f.buildings[k].cost.gold || 0;
    return { key: bk, def: b, gold };
  }
  throw new Error(`nothing trains ${key}`);
}

export function unitPrice(f, key) {
  const t = trainerOf(f, key);
  return (t.gold * t.def.every) / (t.def.count || 1);
}

// What a unit counts toward the army cap (`pop` in its faction file; a test holds them to this): its
// price over CAP_GOLD, a quarter more if it has an ability, to the nearest half. A full army of
// anything without an ability is then worth about UNIT_CAP x CAP_GOLD.
export const CAP_GOLD = 6000;
export const hasAbility = (d) => d.role === 'caster' || !!(d.fly || d.hide || d.leap || d.shove || d.raise || d.spill || d.brood);
export const popFor = (f, key) => Math.max(0.5, Math.round((2 * unitPrice(f, key) * (hasAbility(f.units[key]) ? 1.25 : 1)) / CAP_GOLD) / 2);

// What an open battle does not show: in a match units arrive a few at a time and towers shoot, which
// favours those that fight from behind. At even prices, opening with Ranged alone beat every other
// opening (README, Tuning notes). So these factors go on top of a unit's even price. Siege gets
// damage only: part of what the type table takes from it (half damage to units, 1 to buildings).
export const MATCH_SHIFT = { melee: { hp: 1.15, dmg: 1.15 }, ranged: { hp: 0.9, dmg: 0.9 }, siege: { hp: 1, dmg: 1.45 } };
export const shiftOf = (d) => MATCH_SHIFT[d.role] ?? { hp: 1, dmg: 1 };
export const evasionOf = (d) => (d.fly || d.hide ? EVASION_PRICE : 1);

// Runs fn with every damage-table multiplier at 1, no armor amounts or magic resist and the match
// shift divided out, then puts them back: the "type-blind" check that units are worth their price
// on raw stats alone.
export function typeBlind(fn) {
  const table = JSON.parse(JSON.stringify(DAMAGE));
  const saved = [];
  for (const f of Object.values(FACTIONS)) {
    for (const d of Object.values(f.units)) {
      saved.push([d, d.armorAmt, d.resist, d.hp, d.dmg]);
      d.hp /= shiftOf(d).hp; d.dmg /= shiftOf(d).dmg;
      delete d.armorAmt; delete d.resist;
    }
  }
  for (const row of Object.values(DAMAGE)) for (const k of Object.keys(row)) row[k] = 1;
  try { return fn(); } finally {
    for (const [a, row] of Object.entries(table)) Object.assign(DAMAGE[a], row);
    for (const [d, amt, res, hp, dmg] of saved) {
      d.hp = hp; d.dmg = dmg;
      if (amt !== undefined) d.armorAmt = amt;
      if (res !== undefined) d.resist = res;
    }
  }
}

// a small deterministic generator for start positions (the simulation has its own)
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The units a budget buys for a mix ({ unitKey: share of the budget }). Counts are rounded, and
// every unit of that type gets its HP scaled by (exact count / rounded count), so rounding does
// not hand one side free value.
function buyArmy(f, mix, budget) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  const out = [];
  for (const [key, share] of Object.entries(mix)) {
    const exact = (budget * share) / total / unitPrice(f, key);
    const n = Math.max(1, Math.round(exact));
    out.push({ key, n, hpScale: exact / n });
  }
  return out;
}

// One battle. Returns { winner: 0 | 1 | -1 (time out), t, left: [share of each side's budget
// still standing, by remaining HP] }.
export function battle(armies, { seed = 1, budget, maxT = 180, factions = ['proving', 'proving'] } = {}) {
  const s = newGame({ seed, factions });
  // castles stay out of it: an army that cannot hit the other (melee against flyers) walks on to
  // the castle, and a destroyed castle would end the match
  for (const b of s.buildings) if (b.castle) b.hp = b.max = 1e12;
  s.buildings = s.buildings.filter((b) => !b.tower); // army against army, no towers in the way
  const r = prng(seed * 7919 + 13);
  const front = [FIELD.h / 2 + MIDDLE / 2, FIELD.h / 2 - MIDDLE / 2];
  const worth = new Map(); // unit id -> its share of the price at full HP (after HP scaling)
  for (const team of [0, 1]) {
    const f = FACTIONS[factions[team]];
    for (const { key, n, hpScale } of armies[team]) {
      for (let i = 0; i < n; i++) {
        const hp = f.units[key].hp * hpScale;
        // anywhere in the side's first two grid rows
        const y = team === 0 ? front[0] + 0.3 + r() * 1.7 : front[1] - 0.3 - r() * 1.7;
        worth.set(s.nextId, unitPrice(f, key) * hpScale);
        s.units.push({ id: s.nextId++, team, key, x: 0.4 + r() * (FIELD.w - 0.8), y, hp, max: hp, cd: r() * 0.5, target: 0, think: r() * 0.3 });
      }
    }
  }
  // copies (Division) and raised units were not bought: a copy is worth its share of the original
  const value = (u) => worth.get(u.id) ?? unitPrice(FACTIONS[u.from ?? factions[u.team]], u.key) * (u.copy ?? 1);
  const alive = (team) => s.units.some((u) => u.team === team);
  while (s.t < maxT && !s.over && alive(0) && alive(1)) step(s, TICK);
  const left = [0, 1].map((team) => s.units.filter((u) => u.team === team)
    .reduce((v, u) => v + value(u) * (u.hp / (u.max ?? udef(s, u).hp)), 0) / budget);
  const winner = alive(0) && alive(1) ? -1 : alive(0) ? 0 : alive(1) ? 1 : -1;
  return { winner, t: s.t, left };
}

// Mix A against mix B at budgets budgetA and budgetB, over `seeds` start layouts, each played
// with A on both sides. factionA and factionB name each mix's faction (default: `faction` for
// both). score: mean over battles of (A's share left - B's share left), from -1
// (B wins untouched) to 1. wins: A's share of battles won.
export function matchup(mixA, mixB, { seeds = 4, budget = 72000, ratio = 1, faction = 'proving', factionA = faction, factionB = faction } = {}) {
  const a = buyArmy(FACTIONS[factionA], mixA, budget * ratio), b = buyArmy(FACTIONS[factionB], mixB, budget);
  let score = 0, wins = 0, n = 0, t = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    for (const sideA of [0, 1]) {
      const armies = sideA === 0 ? [a, b] : [b, a];
      const factions = sideA === 0 ? [factionA, factionB] : [factionB, factionA];
      const res = battle(armies, { seed, budget, factions });
      score += res.left[sideA] - res.left[1 - sideA];
      if (res.winner === sideA) wins++;
      t += res.t;
      n++;
    }
  }
  return { score: score / n, wins: wins / n, t: t / n };
}

// The gold B needs, as a multiple of A's, to break even against A (score 0), to about 2%.
export function breakEven(mixA, mixB, opts = {}) {
  let lo = 1 / 4, hi = 4;
  for (let i = 0; i < 9; i++) {
    const mid = Math.sqrt(lo * hi);
    if (matchup(mixB, mixA, { ...opts, factionA: opts.factionB ?? opts.faction, factionB: opts.factionA ?? opts.faction, ratio: mid }).score > 0) hi = mid; else lo = mid;
  }
  return Math.sqrt(lo * hi);
}

// Army mixes for the matrix and the balance test (placeholder faction: tier 1 by role)
export const MIXES = {
  'line+ranged': { soldier: 1, archer: 1 },
  'line+caster': { soldier: 1, adept: 1 },
  'ranged+caster': { archer: 1, adept: 1 },
  allround: { soldier: 1, archer: 1, adept: 1 },
  'allround+flyer': { soldier: 1, archer: 1, adept: 1, skimmer: 1 },
  'tier-2 allround': { veteran: 1, marksman: 1, magus: 1 },
};
