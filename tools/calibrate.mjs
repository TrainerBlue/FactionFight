// Finds, for each unit, the factor on its HP and damage (both, so its shape stays) at which it is
// worth its price with the type table switched off (tools/battle.js, typeBlind): its mean score
// against every other unit that can fight it, at equal gold, is 0. Prints suggested HP and damage.
// Several rounds, because each unit's value depends on the others'. Nothing is written to files.
//   node tools/calibrate.mjs [rounds=3] [seeds=4]
import { matchup, typeBlind } from './battle.js';
import { FACTIONS } from '../src/factions/index.js';
import { canHitType } from '../src/sim/game.js';

const [rounds = 3, seeds = 4] = process.argv.slice(2).map(Number);
const units = FACTIONS.proving.units;
const keys = Object.keys(units);
const base = Object.fromEntries(keys.map((k) => [k, { hp: units[k].hp, dmg: units[k].dmg }]));
const m = Object.fromEntries(keys.map((k) => [k, 1]));
const set = (k, x) => { units[k].hp = base[k].hp * x; units[k].dmg = base[k].dmg * x; };
// pairs where both sides can hurt each other (melee against flyers is the flyer's edge, not price)
const rivals = (k) => keys.filter((o) => o !== k && canHitType(units[k], !!units[o].fly) && canHitType(units[o], !!units[k].fly));
const meanScore = (k) => { const r = rivals(k); return r.reduce((s, o) => s + matchup({ [k]: 1 }, { [o]: 1 }, { seeds }).score, 0) / r.length; };

typeBlind(() => {
  for (let round = 1; round <= rounds; round++) {
    for (const k of keys) {
      let lo = m[k] / 3, hi = m[k] * 3;
      for (let i = 0; i < 10; i++) {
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
console.log('\nsuggested at the current overall scale:');
for (const k of keys) console.log(`  ${k}: hp ${base[k].hp} -> ${Math.round(base[k].hp * m[k])}, dmg ${base[k].dmg} -> ${Math.round(base[k].dmg * m[k])}`);
