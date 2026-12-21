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
  air: bool, ground: bool, fly: bool, splash: pos,
  // reaching the back row
  hunt: oneOf('backrow', 'backrow-only'), pick: oneOf('nearest', 'farthest', 'weakest'),
  minRange: pos, stealth: bool, detect: pos, burrow: bool,
  leap: pos, pull: pos, knock: pos, line: pos,
  chain: (v) => !!v && typeof v === 'object' && Number.isInteger(v.jumps) && v.jumps >= 1 && pos(v.range) && num(0.01, 1)(v.falloff)
    && Object.keys(v).every((k) => ['jumps', 'range', 'falloff'].includes(k)),
};
const BUILDING = {
  name: str, art: str, kind: oneOf('trainer', 'siege', 'support', 'tower', 'econ'),
  cost: (v) => !!v && typeof v === 'object' && Object.entries(v).every(([k, x]) => ['gold', 'lumber', 'cheese'].includes(k) && num(0)(x)),
  hp: pos, build: pos, unit: str, every: pos, count: (v) => Number.isInteger(v) && v >= 1,
  upgrades: (v) => Array.isArray(v), upgradeOnly: bool, legendary: bool, box: bool, bounty: num(0),
  atk: oneOf(...ATTACK_TYPES), dmg: num(0), cd: pos, range: pos, air: bool, ground: bool, detect: pos,
};
const REQUIRED_UNIT = ['name', 'hp', 'atk', 'armor', 'dmg', 'cd', 'range', 'speed'];

export function checkFaction(f) {
  const problems = [];
  const fields = (where, d, spec) => {
    for (const [k, v] of Object.entries(d)) {
      if (!(k in spec)) problems.push(`${where}: unknown field "${k}"`);
      else if (!spec[k](v)) problems.push(`${where}: bad value for "${k}": ${JSON.stringify(v)}`);
    }
  };
  for (const [key, d] of Object.entries(f.units)) {
    fields(`${f.id}.units.${key}`, d, UNIT);
    for (const k of REQUIRED_UNIT) if (!(k in d)) problems.push(`${f.id}.units.${key}: missing "${k}"`);
    if (d.minRange && d.minRange >= d.range) problems.push(`${f.id}.units.${key}: minRange must be below range`);
    if (d.pull && d.knock) problems.push(`${f.id}.units.${key}: pull or knock, not both`);
    if (d.splash && (d.chain || d.line)) problems.push(`${f.id}.units.${key}: chain and line do not combine with splash`);
  }
  for (const [key, d] of Object.entries(f.buildings)) {
    fields(`${f.id}.buildings.${key}`, d, BUILDING);
    if (d.unit && !f.units[d.unit]) problems.push(`${f.id}.buildings.${key}: trains unknown unit "${d.unit}"`);
    for (const u of d.upgrades || []) if (!f.buildings[u]) problems.push(`${f.id}.buildings.${key}: upgrades to unknown "${u}"`);
  }
  return problems;
}
