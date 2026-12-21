// Difficulty ladder for the README: how often one AI level beats another.
//   node tools/ladder.mjs <levelA> <levelB> [firstSeed=1] [lastSeed=40]
// Each seed is played twice, with levelA in each seat. Matches are capped at 45 minutes.
import { newGame, step } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { TICK } from '../src/rules.js';

const [a = 'hard', b = 'normal'] = process.argv.slice(2, 4);
const [first = 1, last = 40] = process.argv.slice(4, 6).map(Number);
let winsA = 0, games = 0, unfinished = 0;
for (let seed = first; seed <= last; seed++) {
  for (const seatA of [0, 1]) {
    const s = newGame({ seed });
    const level = seatA === 0 ? [a, b] : [b, a];
    // the opponent reads its level from the match state, so set it before each side thinks
    while (!s.over && s.t < 45 * 60) { for (const side of [0, 1]) { s.difficulty = level[side]; stepOpponent(s, side, TICK); } step(s); }
    games++;
    if (!s.over || s.over.winner < 0) unfinished++; else if (s.over.winner === seatA) winsA++;
  }
}
console.log(`${a} beats ${b}: ${winsA} of ${games} (${Math.round((100 * winsA) / games)}%), unfinished or drawn: ${unfinished}`);
