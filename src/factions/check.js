// Checks a faction file: every field is one the game reads, with a value it understands. A typo
// such as `hunts: 'backrow'` would otherwise do nothing, silently. Returns a list of problems
// (empty when the faction is fine). Used by the tests; the game does not run it.

import { ATTACK_TYPES, ARMOR_TYPES } from '../rules.js';

const num = (min, max = Infinity) => (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const bool = (v) => typeof v === 'boolean';
const str = (v) => typeof v === 'string' && v.length > 0;
const oneOf = (...xs) => (v) => xs.includes(v);

// unit fields: what each means is in docs/factions.md and src/rules.js
const UNIT = {
  name: str, role: str, art: str,
  hp: pos, dmg: num(0), cd: pos, range: pos, speed: num(0), bounty: num(0), size: pos, pop: pos,
  atk: oneOf(...ATTACK_TYPES), armor: oneOf(...ARMOR_TYPES), armorAmt: num(0), resist: num(0, 0.99),
  air: bool, ground: bool, fly: bool, groundShare: num(0.01, 1),
  // general mechanics (src/sim/game.js; docs/factions.md, "Mechanics")
  spread: (v) => !!SPREAD_SHAPES[v?.shape] && shaped(v, SPREAD_SHAPES[v.shape], Object.keys(SPREAD_SHAPES[v.shape]).filter((k) => k !== 'share')), shove: (v) => typeof v === 'number' && Number.isFinite(v) && v !== 0,
  hide: (v) => shaped(v, { reveal: oneOf('attack', 'surface', 'first'), passUnder: bool, areaSafe: bool, ambush: pos }, ['reveal']),
  hunt: oneOf('backrow', 'backrow-only', 'buildings'), pick: oneOf('nearest', 'farthest', 'weakest'),
  minRange: pos, detect: pos, leap: pos,
  cloud: (v) => shaped(v, { radius: pos, lasts: pos, share: pos }),
  brood: (v) => shaped(v, { unit: str, every: pos, within: pos }), standoff: pos,
  selfDestruct: bool, burst: oneOf('air'), leaves: str, spill: (v) => shaped(v, { unit: str, count: (n) => Number.isInteger(n) && n >= 1 }),
  raise: (v) => shaped(v, { within: pos, share: num(0.01, 1), cooldown: num(0) }),
};
// an object with exactly these keys (`need` of them required), each valid
function shaped(v, spec, need = Object.keys(spec)) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  return need.every((k) => Object.hasOwn(v, k)) && Object.entries(v).every(([k, x]) => Object.hasOwn(spec, k) && spec[k](x));
}
// each shape of `spread` and its settings
const SPREAD_SHAPES = {
  splash: { shape: oneOf('splash'), radius: pos },
  chain: { shape: oneOf('chain'), jumps: (v) => Number.isInteger(v) && v >= 1, range: pos, falloff: num(0.01, 1) },
  line: { shape: oneOf('line'), length: pos, share: num(0.01, 1) },
};
const BUILDING = {
  name: str, art: str, kind: oneOf('trainer', 'siege', 'support', 'econ'),
  cost: (v) => !!v && typeof v === 'object' && Object.entries(v).every(([k, x]) => ['gold', 'cheese'].includes(k) && num(0)(x)),
  hp: pos, build: pos, unit: str, every: pos, count: (v) => Number.isInteger(v) && v >= 1,
  upgrades: (v) => Array.isArray(v), upgradeOnly: bool, legendary: bool, box: bool, bounty: num(0),
  detect: pos, salvage: num(0, 1), division: num(0, 1), evolution: (x) => shaped(x, { every: pos }), strike: bool,
  market: (v) => shaped(v, { markup: pos, cooldown: pos, min: num(0), needs: (n) => Number.isInteger(n) && n >= 0 }),
};
const FACTION = {
  id: str, name: str, blurb: str, quirk: (v) => typeof v === 'string' && v.length > 0 && v.length <= 34, look: str, placeholder: bool, units: (v) => !!v, buildings: (v) => !!v, buildOrder: Array.isArray,
  trait: (v) => shaped(v, { name: str, salvage: (x) => shaped(x, { share: num(0, 1), reach: pos, lasts: pos }), division: (x) => shaped(x, { share: num(0.01, 1) }), evolution: (x) => shaped(x, { every: pos }), plunder: (x) => shaped(x, { bounty: pos, income: num(0.01, 1), crew: bool }) }, ['name']),
};
const REQUIRED_UNIT = ['name', 'hp', 'atk', 'armor', 'dmg', 'cd', 'range', 'speed'];
// what a building needs, by what it is (a missing one breaks it in play, e.g. NaN HP)
const requiredBuilding = (d) => [
  'name', 'kind', 'cost', 'hp',
  ...(d.upgradeOnly ? [] : ['build']),
  ...(d.kind === 'trainer' || d.kind === 'siege' ? ['unit', 'every'] : []),
];

export function checkFaction(f) {
  const problems = [];
  const fields = (where, d, spec) => {
    for (const [k, v] of Object.entries(d)) {
      if (!Object.hasOwn(spec, k)) problems.push(`${where}: unknown field "${k}"`);
      else if (!spec[k](v)) problems.push(`${where}: bad value for "${k}": ${JSON.stringify(v)}`);
    }
  };
  fields(f.id, f, FACTION);
  for (const [key, d] of Object.entries(f.units)) {
    fields(`${f.id}.units.${key}`, d, UNIT);
    for (const k of REQUIRED_UNIT) if (!Object.hasOwn(d, k)) problems.push(`${f.id}.units.${key}: missing "${k}"`);
    if (d.minRange && d.minRange >= d.range) problems.push(`${f.id}.units.${key}: minRange must be below range`);
    if (d.leaves && !Object.hasOwn(f.units, d.leaves)) problems.push(`${f.id}.units.${key}: leaves unknown unit "${d.leaves}"`);
    if (d.burst && !d.selfDestruct) problems.push(`${f.id}.units.${key}: burst needs selfDestruct`);
    if (d.brood && !Object.hasOwn(f.units, d.brood.unit)) problems.push(`${f.id}.units.${key}: lets out unknown unit "${d.brood.unit}"`);
    if (d.spill) { // what comes out must exist and fit in the army cap room the unit frees
      const o = Object.hasOwn(f.units, d.spill.unit) ? f.units[d.spill.unit] : null;
      if (!o) problems.push(`${f.id}.units.${key}: spills unknown unit "${d.spill.unit}"`);
      else if ((o.pop ?? 1) * d.spill.count > (d.pop ?? 1)) problems.push(`${f.id}.units.${key}: spills more pop than its own`);
      else if (o.spill) problems.push(`${f.id}.units.${key}: spills a unit that spills`);
    }
  }
  for (const [key, d] of Object.entries(f.buildings)) {
    fields(`${f.id}.buildings.${key}`, d, BUILDING);
    if (d.unit && !Object.hasOwn(f.units, d.unit)) problems.push(`${f.id}.buildings.${key}: trains unknown unit "${d.unit}"`);
    for (const t of ['salvage', 'division', 'evolution']) if (d[t] && !f.trait?.[t]) problems.push(`${f.id}.buildings.${key}: "${t}" without the trait`);
    for (const k of requiredBuilding(d)) if (!Object.hasOwn(d, k)) problems.push(`${f.id}.buildings.${key}: missing "${k}"`);
    for (const u of d.upgrades || []) if (!Object.hasOwn(f.buildings, u)) problems.push(`${f.id}.buildings.${key}: upgrades to unknown "${u}"`);
  }
  for (const k of f.buildOrder || []) {
    const d = Object.hasOwn(f.buildings, k) ? f.buildings[k] : null;
    if (!d) problems.push(`${f.id}.buildOrder: unknown building "${k}"`);
    else if (d.upgradeOnly) problems.push(`${f.id}.buildOrder: "${k}" is upgrade-only`);
  }
  return problems;
}
