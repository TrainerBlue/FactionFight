// The balance pass's checks (docs/factions.md, "Keeping it balanced"): armies fight in the real
// simulation at equal gold (tools/battle.js explains the price). The rules:
//  1. Value per gold: with the type table switched off (and the match shift divided out, see
//     MATCH_SHIFT in tools/battle.js), no unit type is worth much more than another for
//     its price. Splash against unit size is the planned exception, in a wider band.
//  2. The type table decides: each counter beats what it counters at equal gold, and still wins
//     when the other side has 1.25 times the gold (1.1 for Ranged against flyers), but not at 3.
//  3. No single unit type beats every other one.
//  4. Mixes: an all-round army is not beaten clearly by any one-type army, and each two-role mix
//     has an answer (another army) that beats it at equal gold.
// The full tables are printed by `node tools/matrix.mjs` (and `--blind`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchup, typeBlind, MIXES } from '../tools/battle.js';
import { FACTIONS } from '../src/factions/index.js';
import { canHitType } from '../src/sim/game.js';

// not the legendary: one at a time and worth more than its price on purpose (tests/sim.test.js)
const f = FACTIONS.proving, u = f.units, keys = Object.keys(u).filter((k) => k !== 'champion');
const army = (k) => ({ [k]: 1 });
// B's score against A with `ratio` times A's gold
const scoreAt = (a, b, ratio) => matchup(army(b), army(a), { ratio }).score;
// break-even (the gold B needs, as a multiple of A's) lies inside [lo, hi]
function breaksEvenWithin(a, b, lo, hi) {
  const below = scoreAt(a, b, lo), above = scoreAt(a, b, hi);
  assert.ok(below < 0 && above > 0, `${b} against ${a}: breaks even outside ${lo}x-${hi}x (score at ${lo}x ${below.toFixed(2)}, at ${hi}x ${above.toFixed(2)})`);
}

test('value per gold: with the type table off, every unit type is worth its price', () => {
  typeBlind(() => {
    for (const a of keys) for (const b of keys) {
      if (keys.indexOf(a) >= keys.indexOf(b)) continue;
      // melee against flyers: the flyer's edge, paid for by Ranged being its counter (below)
      if (!canHitType(u[a], !!u[b].fly) || !canHitType(u[b], !!u[a].fly)) continue;
      // splash is worth more against many cheap units and less against a few big ones
      if (u[a].spread?.shape === 'splash' || u[b].spread?.shape === 'splash') breaksEvenWithin(a, b, 0.5, 1.6);
      else breaksEvenWithin(a, b, 0.85, 1.25);
    }
  });
});

// [counter, countered]
const COUNTERS = [
  ['soldier', 'archer'], ['archer', 'adept'], ['adept', 'soldier'], // Line > Ranged > Caster > Line
  ['veteran', 'marksman'], ['marksman', 'magus'], ['magus', 'veteran'], // the same at tier 2
];
const AIR_COUNTERS = [['archer', 'skimmer'], ['marksman', 'skimmer']];

test('the type table decides: each counter wins at equal gold and against 1.25x the gold, not 3x', () => {
  for (const [c, x] of COUNTERS) {
    const even = matchup(army(c), army(x));
    assert.ok(even.wins === 1 && even.score > 0.5, `${c} against ${x} at equal gold: won ${even.wins * 100}%, score ${even.score.toFixed(2)}`);
    breaksEvenWithin(c, x, 1.25, 3);
  }
  for (const [c, x] of AIR_COUNTERS) {
    const even = matchup(army(c), army(x));
    assert.ok(even.wins === 1 && even.score > 0.4, `${c} against ${x} at equal gold: won ${even.wins * 100}%, score ${even.score.toFixed(2)}`);
    breaksEvenWithin(c, x, 1.1, 3);
  }
});

test('tiers: an upgraded unit is worth about as much per gold as the one it replaces', () => {
  for (const [t1, t2] of [['soldier', 'veteran'], ['archer', 'marksman'], ['adept', 'magus']]) breaksEvenWithin(t1, t2, 0.85, 1.2);
});

test('a legendary unit is clearly worth more than its price: only one can be alive at a time', () => {
  typeBlind(() => {
    for (const [id, hero] of [['proving', 'champion'], ['clockwork', 'engine'], ['sporadia', 'elder']]) {
      for (const k of ['soldier', 'archer', 'adept']) {
        const { score } = matchup(army(hero), army(k), { factionA: id, factionB: 'proving' });
        assert.ok(score > 0.3, `${hero} against ${k}: ${score.toFixed(2)}`);
      }
    }
  });
});

test('no single unit type beats every other one at equal gold', () => {
  for (const a of keys) {
    const beaten = keys.some((b) => b !== a && matchup(army(b), army(a)).score > 0.3);
    assert.ok(beaten, `nothing beats ${a} clearly at equal gold`);
  }
});

test('mixes: an all-round army holds against every one-type army; each two-role mix has an answer', () => {
  for (const k of ['soldier', 'archer', 'adept', 'skimmer', 'veteran', 'marksman', 'magus']) {
    const r = matchup(MIXES.allround, army(k));
    assert.ok(r.score > -0.35, `all-round army against ${k}: score ${r.score.toFixed(2)}`);
  }
  for (const [ans, mix] of [['line+caster', 'line+ranged'], ['adept', 'line+caster'], ['line+ranged', 'ranged+caster']]) {
    const r = matchup(MIXES[ans] ?? army(ans), MIXES[mix]);
    assert.ok(r.wins >= 0.75 && r.score > 0.2, `${ans} against ${mix}: won ${r.wins * 100}%, score ${r.score.toFixed(2)}`);
  }
});
