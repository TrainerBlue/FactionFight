// How often a side that falls behind still wins, from computer-vs-computer matches.
//   node tools/comeback.mjs [firstSeed=1] [lastSeed=60] [difficulty=hard]
// At each checkpoint minute, the side whose units have more total HP on the field is "ahead";
// "far ahead" means at least 1.5 times the other side's. Reports how often the side ahead (and far
// ahead) at that minute went on to lose, plus match lengths. Limits: the computer only answers
// what the enemy's buildings train and does not plan ahead, so this measures the rules' snowball, not a person's ability to turn a match.
import { newGame, step } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { TICK, FIELD } from '../src/rules.js';

const [first = 1, last = 60] = process.argv.slice(2, 4).map(Number);
const difficulty = process.argv[4] || 'hard';
const CHECK = [3, 5, 7, 9, 12];
const CAP_MIN = 45;

const at = Object.fromEntries(CHECK.map((m) => [m, { ahead: 0, aheadLost: 0, far: 0, farLost: 0 }]));
const mins = [];
let unfinished = 0;
for (let seed = first; seed <= last; seed++) {
  const s = newGame({ seed, difficulty });
  const leads = {};
  while (!s.over && s.t < CAP_MIN * 60) {
    stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s);
    const m = Math.round(s.t / TICK) * TICK / 60;
    if (CHECK.includes(m)) {
      const hp = [0, 0];
      for (const u of s.units) hp[u.team] += u.hp;
      if (hp[0] !== hp[1]) {
        const lead = hp[0] > hp[1] ? 0 : 1;
        leads[m] = { lead, far: hp[lead] >= 1.5 * hp[1 - lead] };
      }
    }
  }
  if (!s.over) { unfinished++; continue; } // undecided matches say nothing about comebacks
  mins.push(s.t / 60);
  for (const [m, l] of Object.entries(leads)) {
    const r = at[m], lost = s.over.winner === 1 - l.lead;
    r.ahead++; if (lost) r.aheadLost++;
    if (l.far) { r.far++; if (lost) r.farLost++; }
  }
}
mins.sort((a, b) => a - b);
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}% of ${b}` : 'n/a');
console.log(JSON.stringify({
  field: `${FIELD.w}x${FIELD.h}`, seeds: `${first}-${last}`, difficulty,
  medianMin: +mins[mins.length >> 1]?.toFixed(1), unfinished,
  comeback: Object.fromEntries(CHECK.map((m) => [`min${m}`, { aheadLost: pct(at[m].aheadLost, at[m].ahead), farAheadLost: pct(at[m].farLost, at[m].far) }])),
}));
