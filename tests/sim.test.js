import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, cancel, strike, cellCenter } from '../src/sim/game.js';
import { FIELD, GRID } from '../src/rules.js';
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

test('a cancelled building is gone and cannot pay out again', () => {
  const s = newGame({ seed: 4 });
  s.players[0].gold = 1000;
  assert.equal(build(s, 0, 'arena', 2, 2), null);
  const b = s.buildings.at(-1);
  step(s);
  assert.equal(cancel(s, 0, b.id), null);
  assert.equal(cancel(s, 0, b.id), 'nothing to cancel');
  for (let i = 0; i < 200; i++) step(s);
  assert.ok(!s.buildings.some((x) => x.key === 'arena'));
  assert.equal(s.players[0].cheese, 1);
  assert.ok(s.players[0].gold <= 1000 + 10, 'only income since the cancel');
  assert.equal(s.players[0].baseIncome, 10);
});

test('the two build grids mirror each other', () => {
  for (let cy = 0; cy < GRID.rows; cy++) for (let cx = 0; cx < GRID.cols; cx++) {
    const a = cellCenter(0, cx, cy), b = cellCenter(1, cx, cy);
    assert.equal(a.y, FIELD.h - b.y);
  }
});

test('units killed by a strike do not act afterwards', () => {
  const s = newGame({ seed: 5 });
  s.units.push({ id: 999, team: 1, key: 'champion', x: 4, y: 14, hp: 1900, cd: 0, target: 0, think: 0 });
  strike(s, 0, 4, 14);
  const hp = s.buildings[0].hp;
  step(s);
  assert.equal(s.units.length, 0);
  assert.ok(s.buildings[0].hp >= hp);
});

test('finished trainer adds income and lumber, then spawns', () => {
  const s = newGame({ seed: 2 });
  build(s, 0, 'barracks', 3, 1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  assert.equal(s.players[0].baseIncome, 12);
  assert.equal(s.players[0].lumber, 225);
  assert.ok(!s.units.some((u) => u.key === 'soldier'), 'first unit waits one full timer');
  for (let i = 0; i < 20 / TICK; i++) step(s);
  assert.ok(s.units.some((u) => u.key === 'soldier'));
});

test('a tower can shoot anything that can shoot it', () => {
  const s = newGame({ seed: 9 });
  s.players[1].lumber = 1000;
  build(s, 1, 'tower', 3, 0);
  for (let i = 0; i < 100; i++) step(s);
  const t = s.buildings.find((b) => b.key === 'tower');
  s.units.push({ id: 5000, team: 0, key: 'marksman', x: t.x, y: t.y + 6, hp: 420, cd: 0, target: 0, think: 0 });
  for (let i = 0; i < 600; i++) step(s);
  const u = s.units.find((x) => x.id === 5000);
  assert.ok(!u || u.hp < 420, 'the marksman took tower fire');
});

test('a destroyed building takes its income and box bonus with it', () => {
  const s = newGame({ seed: 10 });
  s.players[0].gold = 1000; s.players[0].lumber = 1000;
  build(s, 0, 'barracks', 0, 0); build(s, 0, 'box', 1, 0);
  for (let i = 0; i < 6 / TICK; i++) step(s);
  assert.equal(s.players[0].boxes, 1);
  const before = s.players[0].baseIncome;
  for (const b of s.buildings) if (b.team === 0 && !b.castle) { b.hp = 0; b.killedBy = 2; }
  step(s);
  assert.equal(s.players[0].boxes, 0);
  assert.ok(Math.abs(s.players[0].baseIncome - 10) < 1e-9, `income back to base, was ${before}`);
});

test('kill bounty is taxed at the killer\'s rate', () => {
  const s = newGame({ seed: 11 });
  s.players[1].baseIncome = 75; // 67.5 net of 75 gross: 90% kept
  s.units.push({ id: 7000, team: 0, key: 'champion', x: 4, y: 8, hp: 0, cd: 0, target: 0, think: 0, killedBy: 2 });
  const g = s.players[1].gold;
  step(s);
  assert.equal(s.players[1].gold - g, Math.floor(30 * 0.9));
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
    assert.ok(s.over, `seed ${seed} did not finish within 40 minutes`);
    lengths.push((s.over.t / 60).toFixed(1) + 'm w' + s.over.winner);
  }
  console.log('match lengths:', lengths.join(', '));
});
