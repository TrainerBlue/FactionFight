// Finds, for each unit, the factor on its HP and damage (both, so its shape stays) at which it is
// worth its price with the type table and faction traits switched off (tools/battle.js, typeBlind):
// its mean score at equal gold is 0 against the units it is measured against (flyers and hidden units,
// which pay for not being hit, with EVASION_PRICE times the gold). Prints suggested HP and damage, and
// the room each unit takes under the army cap. Nothing is written to files.
//   node tools/calibrate.mjs [faction=proving] [rounds=3] [seeds=4] [unit,unit...]
// Proving Grounds is measured against itself, over several rounds because each unit's value depends
// on the others'. Every other faction is measured against Proving Grounds, which stays fixed, so
// one round is enough and its units can be run in parallel (name them).
import { matchup, typeBlind, shiftOf, evasionOf, popFor } from './battle.js';
import { FACTIONS } from '../src/factions/index.js';
import { canHitType } from '../src/sim/game.js';

const [faction = 'proving', r = 3, sd = 4, only] = process.argv.slice(2);
const own = faction === 'proving', rounds = own ? +r : 1, seeds = +sd;
const units = FACTIONS[faction].units, others = FACTIONS.proving.units;
// units you train that fight for themselves (not a carrier, or what it lets out)
const trained = new Set(Object.values(FACTIONS[faction].buildings).map((b) => b.unit));
const keys = (only ? only.split(',') : Object.keys(units)).filter((k) => trained.has(k) && units[k].dmg > 0);
const base = Object.fromEntries(keys.map((k) => [k, { hp: units[k].hp, dmg: units[k].dmg }]));
const m = Object.fromEntries(keys.map((k) => [k, 1]));
const set = (k, x) => { const by = shiftOf(units[k]); units[k].hp = base[k].hp * x / by.hp; units[k].dmg = base[k].dmg * x / by.dmg; }; // typeBlind divides the match shift out
// pairs where both sides can hurt each other (melee against flyers is the flyer's edge, not price)
const legends = Object.entries(FACTIONS.proving.buildings).filter(([, b]) => b.legendary).map(([, b]) => b.unit); // worth more than their price on purpose
const rivals = (k) => Object.keys(others).filter((o) => !legends.includes(o) && !(own && o === k) && canHitType(units[k], !!others[o].fly) && canHitType(others[o], !!units[k].fly));
const meanScore = (k) => { const l = rivals(k); return l.reduce((s, o) => s + matchup({ [k]: 1 }, { [o]: 1 }, { seeds, ratio: evasionOf(units[k]) / evasionOf(others[o]), factionA: faction, factionB: 'proving' }).score, 0) / l.length; };

const trait = FACTIONS[faction].trait;
delete FACTIONS[faction].trait;
typeBlind(() => {
  for (let round = 1; round <= rounds; round++) {
    for (const k of keys) {
      let lo = m[k] / 3, hi = m[k] * 3;
      for (let i = 0; i < 9; i++) {
        const mid = Math.sqrt(lo * hi);
        set(k, mid);
        if (meanScore(k) > 0) hi = mid; else lo = mid;
      }
      m[k] = Math.sqrt(lo * hi);
      set(k, m[k]);
    }
    console.log(`round ${round}: ` + keys.map((k) => `${k} x${m[k].toFixed(2)} (${meanScore(k) >= 0 ? '+' : ''}${(meanScore(k) * 100).toFixed(0)})`).join(', '));
  }
});
FACTIONS[faction].trait = trait;
for (const k of keys) console.log(`  ${k}: hp ${base[k].hp} -> ${Math.round(base[k].hp * m[k])}, dmg ${base[k].dmg} -> ${Math.round(base[k].dmg * m[k])}, pop ${popFor(FACTIONS[faction], k)}`);
