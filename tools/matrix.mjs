// The balance pass's counter matrix: each one-unit-type army against each other at equal gold,
// in the real simulation (tools/battle.js).
//   node tools/matrix.mjs [seeds=4] [budget=72000] [--blind]
// --blind switches the type table off (typeBlind), to check value per gold on raw stats.
// Each cell is the row army's score against the column army: its share of the budget left
// standing minus the other side's, averaged over start layouts with both sides swapped
// (+100 = wins untouched, -100 = wiped out without a kill). Then, for each counter pair, how many
// times the counter's gold the countered army needs to break even.
import { matchup, unitPrice, typeBlind, breakEven, MIXES } from './battle.js';
import { FACTIONS } from '../src/factions/index.js';

const blind = process.argv.includes('--blind');
const [seeds = 4, budget = 72000] = process.argv.slice(2).filter((a) => a !== '--blind').map(Number);
const f = FACTIONS.proving;
const names = Object.keys(f.units);
const army = (k) => ({ [k]: 1 });
const pad = (x, n) => String(x).padStart(n);

function report() {
  console.log(`price (gold x seconds per unit): ${names.map((k) => `${k} ${unitPrice(f, k)}`).join(', ')}`);
  console.log(`budget ${budget}, ${seeds} layouts x 2 sides per cell${blind ? ', type table OFF' : ''}\n`);
  console.log(pad('', 9) + names.map((n) => pad(n.slice(0, 8), 9)).join(''));
  for (const a of names) {
    const row = names.map((b) => (a === b ? pad('-', 9) : pad(Math.round(matchup(army(a), army(b), { seeds, budget }).score * 100), 9)));
    console.log(pad(a.slice(0, 8), 9) + row.join(''));
  }
  const pairs = [['soldier', 'archer'], ['archer', 'adept'], ['adept', 'soldier'], ['veteran', 'marksman'], ['marksman', 'magus'], ['magus', 'veteran'],
    ['archer', 'skimmer'], ['marksman', 'skimmer'], ['soldier', 'veteran'], ['archer', 'marksman'], ['adept', 'magus']];
  const mixes = { line: army('soldier'), ranged: army('archer'), caster: army('adept'), flyer: army('skimmer'), ...MIXES };
  const mn = Object.keys(mixes);
  console.log('\nmixes (shares of the budget are equal within a mix; tier 1 unless named):');
  console.log(pad('', 16) + mn.map((n) => pad(n.slice(0, 9), 10)).join(''));
  for (const a of mn) console.log(pad(a, 16) + mn.map((b) => pad(a === b ? '-' : Math.round(matchup(mixes[a], mixes[b], { seeds, budget }).score * 100), 10)).join(''));
  console.log('\ngold the second army needs to break even against the first (x the first army\'s gold):');
  for (const [a, b] of pairs) console.log(`  ${pad(b, 9)} vs ${a}: ${breakEven(army(a), army(b), { seeds, budget }).toFixed(2)}`);
}
if (blind) typeBlind(report); else report();
