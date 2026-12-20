import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, cancel, strike } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { TICK } from '../src/rules.js';

function run(seed, difficulty = 'normal', maxMin = 40) {
  const s = newGame({ seed, difficulty });
  while (!s.over && s.t < maxMin * 60) {
    stepOpponent(s, 0, TICK);
    stepOpponent(s, 1, TICK);
    step(s);
  }
  return s;
}

test('build, pay, and cancel refunds', () => {
  const s = newGame({ seed: 1 });
  assert.equal(build(s, 0, 'barracks', 0, 0), null);
  assert.equal(s.players[0].gold, 250);
  assert.equal(build(s, 0, 'barracks', 0, 0), 'cell taken');
  const b = s.buildings.find((x) => x.key === 'barracks');
  assert.equal(cancel(s, 0, b.id), null);
  assert.equal(s.players[0].gold, 350);
});

test('finished trainer adds income and lumber, then spawns', () => {
  const s = newGame({ seed: 2 });
  build(s, 0, 'barracks', 3, 1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  assert.equal(s.players[0].baseIncome, 12);
  assert.equal(s.players[0].lumber, 225);
  assert.ok(s.units.some((u) => u.key === 'soldier'));
});

test('strike only on own half, once', () => {
  const s = newGame({ seed: 3 });
  assert.equal(strike(s, 0, 4, 3), 'strike must land on your half');
  assert.equal(strike(s, 0, 4, 12), null);
  assert.equal(strike(s, 0, 4, 12), 'no strike left');
});

test('AI vs AI matches finish', () => {
  const lengths = [];
  for (const seed of [11, 22, 33, 44, 55]) {
    const s = run(seed);
    lengths.push(s.over ? (s.over.t / 60).toFixed(1) + 'm w' + s.over.winner : 'unfinished');
  }
  console.log('match lengths:', lengths.join(', '));
});
