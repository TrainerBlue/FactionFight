// AI-vs-AI batch used for the README's tuning notes.
//   node tools/batch.mjs [firstSeed=1] [lastSeed=40] [difficulty=normal] [faction0=proving] [faction1=faction0]
// Prints each match's length, then a summary (atCap: share of each side's time spent at the army
// cap). Matches are capped at 45 minutes.
import { newGame, step, armyPop } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { TICK, UNIT_CAP } from '../src/rules.js';

const [first = 1, last = 40] = process.argv.slice(2, 4).map(Number);
const difficulty = process.argv[4] || 'normal';
const factions = [process.argv[5] || 'proving', process.argv[6] || process.argv[5] || 'proving'];
const CAP_MIN = 45;

const res = [];
let sideSteps = 0, capSteps = 0;
for (let seed = first; seed <= last; seed++) {
  const s = newGame({ seed, difficulty, factions });
  while (!s.over && s.t < CAP_MIN * 60) {
    stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s);
    for (const t of [0, 1]) { sideSteps++; if (armyPop(s, t) >= UNIT_CAP) capSteps++; }
  }
  res.push({ seed, min: s.t / 60, done: !!s.over, winner: s.over ? s.over.winner : null });
}
const m = res.map((r) => r.min).sort((a, b) => a - b);
// linear-interpolated quantile (for an even count, the median is the mean of the two middle values)
const q = (p) => { const i = (m.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return m[lo] + (m[hi] - m[lo]) * (i - lo); };
console.log(res.map((r) => `${r.seed}:${r.min.toFixed(1)}${r.done ? '' : '*'}`).join(' '));
console.log(JSON.stringify({
  seeds: `${first}-${last}`, difficulty, factions: factions.join(' vs '),
  median: +q(0.5).toFixed(1), p10: +q(0.1).toFixed(1), p90: +q(0.9).toFixed(1),
  in8to12: res.filter((r) => r.done && r.min >= 8 && r.min <= 12).length,
  unfinished: res.filter((r) => !r.done).length,
  atCap: `${(100 * capSteps / sideSteps).toFixed(1)}%`,
  wins: { side0: res.filter((r) => r.winner === 0).length, side1: res.filter((r) => r.winner === 1).length, draws: res.filter((r) => r.winner === -1).length },
}));
