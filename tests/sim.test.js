import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, upgrade, cancel, strike, cellCenter, armyPop, faction, sell, sellLock, strikesLeft, strikeBackIn, locked, spawnEvery, spawnProgress, unitRadius } from '../src/sim/game.js';
import { ECON, BURN, CASTLE, TOWER, FIELD, GRID, UNIT_CAP, ATTACK_TYPES, ARMOR_TYPES, DAMAGE, counters, TICK, STRIKE, COLLAPSE } from '../src/rules.js';
import { FACTIONS } from '../src/factions/index.js';
import { stepOpponent } from '../src/sim/opponent.js';

// an empty lane, for tests of units on their own
function noTowers(s) { s.buildings = s.buildings.filter((b) => !b.tower); return s; }

// finished unit buildings that cost nothing, in the last row from the right: a Treasure Box needs 3
function unlockBox(s, team = 0, n = 3) {
  for (let cx = 8 - n; cx < 8; cx++) s.buildings.push({ id: s.nextId++, team, key: 'barracks', cx, cy: 3, ...cellCenter(team, cx, 3), hp: 1200, max: 1200, progress: 1, spawnT: 999, invested: { gold: 100 } });
}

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

test('the two sides mirror each other: build grids, castles and towers', () => {
  const s = newGame({ seed: 1 }), own = (t) => s.buildings.filter((b) => b.team === t).sort((a, b) => (t ? b.y - a.y : a.y - b.y));
  assert.equal(own(0).length, 3);
  own(0).forEach((b, i) => {
    const o = own(1)[i];
    assert.ok(o.key === b.key && o.x === b.x && Math.abs(o.y - (FIELD.h - b.y)) < 1e-9 && o.hp === b.hp, b.key);
    assert.equal(b.x, FIELD.w / 2);
  });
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

test('finished trainer adds income, then spawns', () => {
  const s = newGame({ seed: 2 });
  build(s, 0, 'barracks', 3, 1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  assert.equal(s.players[0].baseIncome, 12);
  assert.ok(!s.units.some((u) => u.key === 'soldier'), 'first unit waits one full timer');
  for (let i = 0; i < 20 / TICK; i++) step(s);
  assert.ok(s.units.some((u) => u.key === 'soldier'));
});

test('a tower can shoot anything that can shoot it', () => {
  const s = newGame({ seed: 9 });
  const t = s.buildings.find((b) => b.tower && b.team === 1);
  s.units.push({ id: 5000, team: 0, key: 'marksman', x: t.x, y: t.y + 5, hp: 420, cd: 0, target: 0, think: 0 });
  for (let i = 0; i < 600; i++) step(s);
  const u = s.units.find((x) => x.id === 5000);
  assert.ok(!u || u.hp < 420, 'the marksman took tower fire');
});

test('a destroyed building takes its income and box bonus with it', () => {
  const s = newGame({ seed: 10 });
  s.players[0].gold = 1000;
  unlockBox(s);
  build(s, 0, 'barracks', 0, 0); assert.equal(build(s, 0, 'box', 1, 0), null);
  for (let i = 0; i < 6 / TICK; i++) step(s);
  assert.equal(s.players[0].boxes, 1);
  const before = s.players[0].baseIncome;
  for (const b of s.buildings) if (b.team === 0 && !b.castle) { b.hp = 0; b.killedBy = 2; }
  step(s);
  assert.equal(s.players[0].boxes, 0);
  assert.ok(Math.abs(s.players[0].baseIncome - 10) < 1e-9, `income back to base, was ${before}`);
});

test('the first player to finish a building gets 20 gold, the other 15, and later buildings nothing', () => {
  const s = newGame({ seed: 6 }), gold = () => s.players.map((p) => p.gold);
  build(s, 0, 'barracks', 0, 1); step(s); build(s, 1, 'barracks', 0, 1);
  while (s.buildings.some((b) => b.progress < 1)) step(s);
  assert.deepEqual(gold(), [250 + 20, 250 + 15]);
  build(s, 0, 'barracks', 1, 1); build(s, 1, 'barracks', 1, 1);
  while (s.buildings.some((b) => b.progress < 1)) step(s);
  assert.ok(s.t < 10, 'before the first payday');
  assert.deepEqual(gold(), [170, 165]);
});

test('every 10 seconds a player is paid their income, with the box bonus, after tax', () => {
  const s = newGame({ seed: 6 }), p = s.players[0];
  Object.assign(p, { baseIncome: 20, boxes: 1, gold: 0 });
  for (let i = 0; i < 9.9 / TICK; i++) step(s);
  assert.equal(p.gold, 0);
  for (let i = 0; i < 0.2 / TICK; i++) step(s);
  assert.equal(p.gold, 25 + 15 * 0.9);
  assert.equal(s.players[1].gold, 350 + 10);
});

test('a unit gives up a target only beyond 5.2 cells, and takes new ones within 3.2', () => {
  const at = (gap, target) => {
    const s = noTowers(newGame({ seed: 7 }));
    const u = { id: 9000, team: 0, key: 'soldier', x: 4, y: 16, hp: 100, cd: 9, target: target ? 9001 : 0, think: 0 };
    s.units.push(u, { id: 9001, team: 1, key: 'soldier', x: 4, y: 16 - gap, hp: 100, cd: 9, target: 0, think: 9 });
    step(s);
    return u.target === 9001;
  };
  // edge to edge is about half a cell less than centre to centre
  assert.deepEqual([3.2, 4.5].map((g) => at(g, false)), [true, false]);
  assert.deepEqual([5.2, 6.5].map((g) => at(g, true)), [true, false]);
});

test('kill bounty is taxed at the killer\'s rate', () => {
  const s = newGame({ seed: 11 });
  s.players[1].baseIncome = 75; // 67.5 net of 75 gross: 90% kept
  s.units.push({ id: 7000, team: 0, key: 'champion', x: 4, y: 8, hp: 0, cd: 0, target: 0, think: 0, killedBy: 2 });
  const g = s.players[1].gold;
  step(s);
  assert.equal(s.players[1].gold - g, Math.floor(FACTIONS.proving.units.champion.bounty * 0.9));
});

test('an upgrade keeps the training under way, at the same share of the new time', () => {
  const s = noTowers(newGame({ seed: 5 }));
  s.players[0].gold = 1e4;
  build(s, 0, 'barracks', 0, 0);
  const b = s.buildings.at(-1), d = FACTIONS.proving.buildings;
  while (b.progress < 1) step(s);
  for (let i = 0; i < 15 / TICK; i++) step(s);
  const share = spawnProgress(b, d.barracks);
  assert.ok(share > 0.7 && share < 0.8, `${share}`);
  upgrade(s, 0, b.id, 'hall');
  while (b.key !== 'hall') step(s);
  assert.ok(Math.abs(spawnProgress(b, d.hall) - share) < 1e-9);
});

test('strike only on own half, once', () => {
  const s = newGame({ seed: 3 });
  assert.equal(strike(s, 0, 4, 3), 'strike must land on your half');
  assert.equal(strike(s, 0, 4, 12), null);
  assert.equal(strike(s, 0, 4, 12), 'no strike left');
});

test('cancelling an undamaged building refunds in full at every moment of construction', () => {
  for (const key of ['barracks', 'workshop', 'box', 'arena']) {
    for (let ticks = 0; ticks < 120; ticks += 1) {
      const s = newGame({ seed: 12 });
      const p = s.players[0];
      p.gold = 2000;
      unlockBox(s);
      assert.equal(build(s, 0, key, 3, 1), null);
      const b = s.buildings.at(-1);
      for (let i = 0; i < ticks && b.progress < 1; i++) step(s);
      if (b.progress >= 1) break;
      const gold0 = 2000 - (b.invested.gold || 0);
      const incomeSoFar = p.gold - gold0; // only income can have arrived since the build
      assert.equal(cancel(s, 0, b.id), null);
      assert.equal(p.gold, gold0 + incomeSoFar + (b.invested.gold || 0), `${key} after ${ticks} ticks`);
    }
  }
});

test('a destroyed legendary gives its food back; strike rejects bad input', () => {
  const s = newGame({ seed: 14 });
  const p = s.players[0];
  p.gold = 1000;
  build(s, 0, 'arena', 2, 2);
  assert.equal(p.cheese, 0);
  const arena = s.buildings.at(-1);
  for (let i = 0; i < 10 / TICK && arena.progress < 1; i++) step(s);
  assert.equal(arena.progress, 1);
  arena.hp = 0; arena.killedBy = 2;
  step(s);
  assert.equal(p.cheese, 1);

  assert.equal(strike(s, 0, NaN, 12), 'strike must land on your half');
  assert.equal(strike(s, 2, 4, 12), 'bad team');
  assert.equal(p.strikes, 1);
});

test('Strike Beacon: one extra Strike per match, fired after your own; it burns out, and an unused one lost can be rebuilt', () => {
  for (const id of ['proving', 'clockwork', 'sporadia']) {
    const s = noTowers(newGame({ seed: 3, factions: [id, id] })), p = s.players[0];
    p.gold = 5000;
    const cost = FACTIONS[id].buildings.beacon.cost.gold;
    assert.equal(build(s, 0, 'beacon', 2, 2), null);
    assert.equal(build(s, 0, 'beacon', 3, 2), 'you already have one');
    assert.equal(p.gold, 5000 - cost);
    const finish = () => { for (let i = 0; i < 12 / TICK && !(s.buildings.at(-1).progress >= 1); i++) step(s); };
    assert.equal(strikesLeft(s, 0), 1, 'nothing before it is finished');
    finish();
    assert.equal(strikesLeft(s, 0), 2);
    // destroyed unused: the Strike is lost, another can be built
    s.buildings.at(-1).hp = 0;
    step(s);
    assert.equal(strikesLeft(s, 0), 1);
    assert.equal(locked(s, 0, 'beacon'), null);
    const base = p.baseIncome;
    assert.equal(build(s, 0, 'beacon', 2, 2), null);
    finish();
    assert.ok(p.baseIncome > base);
    // the own Strike first, the beacon stays
    assert.equal(strike(s, 0, 4, FIELD.h - 4), null);
    assert.deepEqual([p.strikes, strikesLeft(s, 0), s.buildings.some((b) => b.key === 'beacon')], [0, 1, true]);
    // then the beacon's: it works like the first, and the beacon is gone with its income
    s.units.push({ id: 7300, team: 1, key: Object.keys(FACTIONS[id].units)[0], x: 4, y: FIELD.h - 4, hp: 100, cd: 0, target: 0, think: 0 });
    const enemyGold = s.players[1].gold;
    assert.equal(strike(s, 0, 4, FIELD.h - 4), null);
    assert.equal(s.units.find((u) => u.id === 7300 && u.hp > 0), undefined);
    assert.deepEqual([strikesLeft(s, 0), s.buildings.some((b) => b.key === 'beacon'), p.baseIncome], [0, false, base]);
    assert.equal(s.players[1].gold, enemyGold, 'no bounty for the enemy');
    assert.equal(strike(s, 0, 4, FIELD.h - 4), 'no strike left');
    assert.equal(build(s, 0, 'beacon', 2, 2), 'only one extra Strike per match');
  }
});

test('a legendary destroyed while still being built also gives its food back', () => {
  const s = newGame({ seed: 14 });
  const p = s.players[0];
  p.gold = 1000;
  build(s, 0, 'arena', 2, 2);
  assert.equal(p.cheese, 0);
  const arena = s.buildings.at(-1);
  step(s);
  assert.ok(arena.progress > 0 && arena.progress < 1);
  arena.hp = 0; arena.killedBy = 2;
  step(s);
  assert.equal(p.cheese, 1);
});

test('the simulation uses no Math function that engines may round differently', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../src/sim/', import.meta.url);
  // implementation-approximated in the ECMAScript spec: results can differ between engines
  const inexact = /Math\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log1p|log2|log10|pow|cbrt|hypot|random)\b|\*\*/;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const code = fs.readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(code, inexact, f);
  }
});

test('same seed, same match: the simulation is deterministic', () => {
  const a = run(21, 'hard', 15), b = run(21, 'hard', 15);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('cancelling a damaged building: the free starting 10% does not count toward the refund', () => {
  const s = newGame({ seed: 30 });
  const p = s.players[0];
  build(s, 0, 'workshop', 3, 1); // 300 gold, 4 s
  const b = s.buildings.at(-1);
  for (let i = 0; i < 2 / TICK; i++) step(s); // half built: 10% + 45% of max HP
  b.hp -= b.max * 0.1; // 2/9 of the 45% added so far
  const g = p.gold;
  assert.equal(cancel(s, 0, b.id), null);
  assert.equal(p.gold - g, Math.floor(300 * 7 / 9)); // 233; counting the free 10% would give 245
  // damage beyond what construction added refunds nothing (never a negative refund)
  const s2 = newGame({ seed: 30 });
  build(s2, 0, 'workshop', 3, 1);
  const b2 = s2.buildings.at(-1);
  step(s2);
  b2.hp = 1;
  const g2 = s2.players[0].gold;
  cancel(s2, 0, b2.id);
  assert.equal(s2.players[0].gold, g2);
});

test('the first unit comes one full timer after the building is finished, to the step', () => {
  const s = newGame({ seed: 30 });
  build(s, 0, 'barracks', 3, 1);
  const b = s.buildings.at(-1);
  while (b.progress < 1) step(s);
  let steps = 0;
  while (!s.units.length) { step(s); steps++; }
  assert.ok(Math.abs(steps * TICK - FACTIONS.proving.buildings.barracks.every) <= 2 * TICK, `${steps * TICK} s`);
});

test('spawn timers grow by 1 s per 125 s of match time', () => {
  const s = newGame({ seed: 31 });
  build(s, 0, 'barracks', 3, 1);
  const b = s.buildings.at(-1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  s.t = 600; // as if 10 minutes in
  b.spawnT = 0;
  step(s);
  assert.ok(Math.abs(b.spawnT - (20 + 4)) < 1e-9, `timer ${b.spawnT}`);
});

test('two units that kill each other in the same step both die, whichever acts first', () => {
  for (const order of [[0, 1], [1, 0]]) {
    const s = noTowers(newGame({ seed: 32 }));
    const mk = (id, team, y) => ({ id, team, key: 'soldier', x: 4, y, hp: 1, cd: 0, target: 0, think: 0 });
    const us = [mk(900, 0, 8.2), mk(901, 1, 7.8)];
    s.units.push(us[order[0]], us[order[1]]);
    step(s);
    assert.equal(s.units.length, 0, `order ${order}`);
  }
});

test('an upgrade counts all of its cost as invested, and cancelling it takes that back out', () => {
  const s = newGame({ seed: 33 });
  const p = s.players[0];
  p.gold = 3000;
  build(s, 0, 'barracks', 3, 1);
  const b = s.buildings.at(-1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  assert.equal(b.invested.gold, 100);
  assert.equal(upgrade(s, 0, b.id, 'hall'), null);
  assert.equal(b.invested.gold, 300);
  assert.equal(cancel(s, 0, b.id), null);
  assert.equal(b.invested.gold, 100);
});

// a finished building for team 0 whose timer has just run out, with `fill` soldiers (each takes 0.5 of
// the army cap) already on the field
function readyTo(fill, key = 'barracks') {
  const s = newGame({ seed: 3 });
  build(s, 0, 'barracks', 3, 1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  const b = s.buildings.find((x) => x.key === 'barracks');
  b.key = key;
  for (let i = 0; i < fill; i++) s.units.push({ id: 5000 + i, team: 0, key: 'soldier', x: 0.5 + (i % 7), y: FIELD.h - 2, hp: 50, cd: 9, target: 0, think: 9 });
  b.spawnT = 0;
  return { s, b };
}

test('at the army cap a building waits, and spawns once there is room', () => {
  assert.equal(UNIT_CAP, 50);
  assert.equal(FACTIONS.proving.units.soldier.pop, 0.5);
  const { s, b } = readyTo(2 * UNIT_CAP);
  step(s);
  assert.equal(armyPop(s, 0), UNIT_CAP, 'no unit over the cap');
  assert.ok(b.spawnT <= 0, 'the timer stays run out while waiting');
  s.units.splice(s.units.findIndex((u) => u.team === 0), 1);
  step(s);
  assert.equal(armyPop(s, 0), UNIT_CAP, 'spawned as soon as one left');
});

test('a unit takes its own share of the cap: a big one waits where a small one still fits; a spawn of several stops at the cap', () => {
  const count = (s, key) => s.units.filter((u) => u.team === 0 && u.key === key).length;
  assert.equal(FACTIONS.proving.units.veteran.pop, 1.5);
  const big = readyTo(98, 'hall').s, room = readyTo(97, 'hall').s, small = readyTo(98).s;
  for (const s of [big, room, small]) step(s);
  assert.equal(count(big, 'veteran'), 0, 'room for 1, needs 1.5');
  assert.equal(count(room, 'veteran'), 1);
  assert.equal(count(small, 'soldier'), 99);
  const { barracks } = FACTIONS.proving.buildings;
  barracks.count = 3;
  try {
    for (const fill of [97, 99]) { const { s } = readyTo(fill); step(s); assert.equal(count(s, 'soldier'), 100, `from ${fill}`); }
  } finally { delete barracks.count; }
});

// steps until `b` is finished (construction and any upgrade), at most `max` seconds
function finish(s, b, max = 30) {
  for (let i = 0; i < max / TICK && (b.progress < 1 || b.upgrading); i++) step(s);
  assert.ok(b.progress >= 1 && !b.upgrading, 'finished');
}

test('selling: half the gold put in, upgrades included, income goes, enemy gets nothing', () => {
  const s = newGame({ seed: 21 });
  const p = s.players[0], enemy = s.players[1];
  p.gold = 1000;
  build(s, 0, 'barracks', 2, 1);
  const b = s.buildings.at(-1);
  assert.equal(sell(s, 0, b.id), 'still being built: cancel it instead');
  finish(s, b);
  assert.equal(upgrade(s, 0, b.id, 'hall'), null);
  assert.equal(sell(s, 0, b.id), 'cancel the upgrade first');
  finish(s, b);
  const gold = p.gold, enemyGold = enemy.gold;
  assert.equal(sell(s, 0, b.id), null);
  assert.equal(p.gold - gold, (100 + 200) / 2);
  assert.equal(enemy.gold, enemyGold, 'no bounty to the enemy');
  assert.ok(!s.buildings.includes(b), 'gone');
  assert.ok(Math.abs(p.baseIncome - 10) < 1e-9, `income back to base, was ${p.baseIncome}`);
  assert.equal(sell(s, 0, b.id), 'nothing to sell', 'cannot be sold twice');
});

test('a building cannot be sold for 5 s after enemy damage', () => {
  const s = noTowers(newGame({ seed: 22 }));
  s.players[0].gold = 1000;
  build(s, 0, 'barracks', 2, 1);
  const b = s.buildings.at(-1);
  finish(s, b);
  // an enemy soldier right next to it, which will hit it
  s.units.push({ id: 7100, team: 1, key: 'soldier', x: b.x, y: b.y - 0.7, hp: 9999, cd: 0, target: 0, think: 0 });
  for (let i = 0; i < 3 / TICK && !b.hitAt; i++) step(s);
  assert.ok(b.hitAt, 'it was hit');
  assert.equal(sell(s, 0, b.id), 'under attack: wait a moment');
  s.units = s.units.filter((u) => u.id !== 7100); // attacker gone; the lock still runs out by time
  for (let i = 0; i < 4.9 / TICK; i++) step(s);
  assert.ok(sellLock(s, b) > 0 && sellLock(s, b) <= 0.2, `about 0.1 s left, was ${sellLock(s, b)}`);
  for (let i = 0; i < 0.2 / TICK; i++) step(s);
  assert.equal(sellLock(s, b), 0);
  assert.equal(sell(s, 0, b.id), null);
});

test('selling a Treasure Box removes its bonus; selling a legendary gives its food back', () => {
  const s = newGame({ seed: 23 });
  const p = s.players[0];
  p.gold = 2000;
  unlockBox(s);
  assert.equal(build(s, 0, 'box', 1, 0), null); const box = s.buildings.at(-1);
  build(s, 0, 'arena', 3, 0); const arena = s.buildings.at(-1);
  finish(s, box); finish(s, arena);
  assert.equal(p.boxes, 1); assert.equal(p.cheese, 0);
  assert.equal(sell(s, 0, box.id), null);
  assert.equal(p.boxes, 0);
  assert.equal(sell(s, 0, arena.id), null);
  assert.equal(p.cheese, 1);
  assert.ok(Math.abs(p.baseIncome - 10) < 1e-9);
});

// the first hit an `atk` unit lands on a `def` unit that does not strike back
function firstHit(atk, def) {
  const s = noTowers(newGame({ seed: 40 }));
  const t = { id: 901, team: 1, key: def, x: 4, y: 8.0, hp: 5000, cd: 99, target: 0, think: 99 };
  s.units.push({ id: 900, team: 0, key: atk, x: 4, y: 8.4, hp: 9999, cd: 0, target: 0, think: 0 }, t);
  for (let i = 0; i < 200 && t.hp === 5000; i++) step(s);
  return 5000 - t.hp;
}

test('armor amounts cut every attack type but Magic; magic resist cuts only Magic', () => {
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, expected ${b}`);
  const u = FACTIONS.proving.units;
  // the armor and resist these cases rely on (if the faction file changes them, pick other units)
  assert.ok(u.veteran.armor === 'heavy' && u.veteran.armorAmt === 3 && !u.veteran.resist);
  assert.ok(u.adept.armor === 'light' && !u.adept.armorAmt && u.adept.resist === 0.15);
  assert.ok(u.magus.armor === 'light' && !u.magus.armorAmt && u.magus.resist === 0.25);
  near(firstHit('soldier', 'veteran'), u.soldier.dmg * 1.0 / (1 + 0.06 * 3), 'Normal on Heavy armor 3');
  near(firstHit('champion', 'veteran'), u.champion.dmg * 1.0 / (1 + 0.06 * 3), 'Chaos on Heavy armor 3');
  near(firstHit('soldier', 'adept'), u.soldier.dmg * 0.7, 'Normal on Light, resist does not apply');
  near(firstHit('adept', 'veteran'), u.adept.dmg * 1.75, 'Magic on Heavy armor 3, armor does not apply');
  near(firstHit('adept', 'magus'), u.adept.dmg * 1.0 * 0.75, 'Magic on Light with 25% resist');
});

test('a unit can target a unit spawned this step, and holds instead of walking', () => {
  const s = noTowers(newGame({ seed: 3 }));
  const c = cellCenter(1, 3, 0);
  s.buildings.push({ id: s.nextId++, team: 1, key: 'barracks', cx: 3, cy: 0, x: c.x, y: c.y, hp: 1200, max: 1200, progress: 1, spawnT: 0.01, invested: { gold: 100 } });
  const a = { id: s.nextId++, team: 0, key: 'archer', x: c.x, y: c.y + 2.6, hp: 207, cd: 9, target: 0, think: 0 };
  s.units.push(a);
  step(s);
  const sp = s.units.find((u) => u.key === 'soldier');
  assert.ok(sp && a.target === sp.id, 'targets the new Soldier');
  assert.equal(a.y, c.y + 2.6, 'in range, so it does not move');
});

test('spawn progress runs 0 to 1 over the current timer, also once timers have slowed down', () => {
  const s = newGame({ seed: 3 });
  s.t = 700; // timers are 5 s longer by now
  const c = cellCenter(0, 3, 1);
  const b = { id: s.nextId++, team: 0, key: 'barracks', cx: 3, cy: 1, x: c.x, y: c.y, hp: 1200, max: 1200, progress: 1, spawnT: 0.01, invested: { gold: 100 } };
  s.buildings.push(b);
  const d = faction(s, 0).buildings.barracks;
  step(s);
  assert.equal(b.spawnLen, spawnEvery(s, d));
  assert.ok(b.spawnLen > d.every);
  assert.ok(spawnProgress(b, d) < 0.01, 'just after a spawn: empty');
  while (b.spawnT > b.spawnLen / 2) step(s);
  assert.ok(Math.abs(spawnProgress(b, d) - 0.5) < 0.01, `halfway: ${spawnProgress(b, d)}`);
  // a match saved before spawnLen existed still draws something sensible
  assert.ok(spawnProgress({ spawnT: 25 }, d) === 0 && spawnProgress({ spawnT: -1 }, d) === 1);
});

test('fixed towers: two per side, mirrored, not anybody\'s to build, sell or upgrade, and no bounty', () => {
  const s = newGame({ seed: 50 });
  const at = (team) => s.buildings.filter((b) => b.tower && b.team === team).map((b) => [b.x, b.y]);
  // field 8 x 23: the grids' fronts are at 17.5 and 5.5. The outer tower is half a cell in front of the
  // first row, the inner one in the third row
  assert.deepEqual(at(0), [[4, 17], [4, 20]]);
  assert.deepEqual(at(1), [[4, 6], [4, 3]]);
  const t = s.buildings.find((b) => b.tower && b.team === 0);
  assert.equal(build(s, 0, 'tower', 0, 0), 'unknown building');
  assert.equal(sell(s, 0, t.id), 'nothing to sell');
  assert.equal(cancel(s, 0, t.id), 'nothing to cancel');
  assert.equal(upgrade(s, 0, t.id, 'hall'), 'not ready');
  const gold = s.players[1].gold, kills = s.players[1].kills;
  t.hp = 0; t.killedBy = 2;
  step(s);
  assert.ok(!s.buildings.includes(t));
  assert.equal(s.players[1].gold, gold);
  assert.equal(s.players[1].kills, kills, 'a tower is not a unit kill');
});

test('a melee unit walks up to the edge of the castle, from any side, and hits it', () => {
  for (const team of [0, 1]) for (const x of [0.5, 4, 7.5]) {
    const s = noTowers(newGame({ seed: 50 })), castle = s.buildings.find((b) => b.castle && b.team !== team);
    const u = { id: 7000, team, key: 'soldier', x, y: castle.y + (team ? -5 : 5), hp: 100, cd: 0, target: 0, think: 0 };
    s.units.push(u);
    for (let i = 0; i < 15 / TICK && castle.hp === castle.max; i++) step(s);
    assert.ok(castle.hp < castle.max, `team ${team} from ${x}`);
    const gap = Math.hypot(Math.max(0, Math.abs(u.x - castle.x) - CASTLE.w / 2), Math.max(0, Math.abs(u.y - castle.y) - CASTLE.h / 2));
    const d = FACTIONS.proving.units.soldier; // range is measured edge to edge
    assert.ok(gap <= d.range + unitRadius(d) + 0.05, `from ${gap} away`);
  }
});

test('an army without siege can break through both towers and win', () => {
  const s = newGame({ seed: 51 });
  for (let i = 0; i < 24; i++) s.units.push({ id: 6000 + i, team: 0, key: i % 2 ? 'soldier' : 'archer', x: 1 + (i % 8) * 0.8, y: 14 + Math.floor(i / 8) * 0.5, hp: i % 2 ? 155 : 207, cd: 0, target: 0, think: 0 });
  while (!s.over && s.t < 6 * 60) step(s);
  assert.ok(s.over && s.over.winner === 0, `not over after ${s.t} s`);
});

test('burning: from minute 8 buildings and towers fall to 10% health and stop there; the castle does not burn', () => {
  assert.equal(BURN.start, 8 * 60); // decided: minute 8, down to 10%
  assert.equal(BURN.floor, 0.1);
  const s = newGame({ seed: 52 });
  s.players[0].gold = 1000;
  build(s, 0, 'barracks', 0, 3); const b = s.buildings.at(-1);
  finish(s, b);
  const castle = s.buildings.find((x) => x.castle && x.team === 0), tower = s.buildings.find((x) => x.tower && x.team === 0);
  const low = s.buildings.find((x) => x.tower && x.team === 1);
  s.t = BURN.start - 10; castle.hp -= 1000;
  for (let i = 0; i < 9 / TICK; i++) step(s);
  assert.equal(b.hp, b.max, 'not before');
  assert.ok(Math.abs(castle.hp - (CASTLE.hp - 1000 + 9 * CASTLE.regen)) < 1e-6, 'the castle still regenerates');
  low.hp = TOWER.hp * 0.05;
  s.units = [];
  for (let i = 0; i < (1 + BURN.time / 2) / TICK; i++) { step(s); s.units = []; }
  for (const x of [b, tower]) assert.ok(Math.abs(x.hp / x.max - 0.55) < 0.001, `${x.key} halfway: ${x.hp / x.max}`);
  assert.equal(BURN.castle, false); // decided
  assert.ok(castle.hp > CASTLE.hp - 1000, 'the castle does not burn, and regenerates');
  for (let i = 0; i < BURN.time / TICK; i++) { step(s); s.units = []; }
  assert.ok(castle.hp >= CASTLE.hp - 1000 && castle.hp <= CASTLE.hp);
  for (const x of [b, tower]) assert.ok(Math.abs(x.hp / x.max - 0.1) < 1e-9, `${x.key} at the floor: ${x.hp / x.max}`);
  assert.equal(low.hp, TOWER.hp * 0.05, 'already lower: left alone');
  assert.equal(sellLock(s, b), 0, 'burning is not an attack, so it can be sold');
});

test('the inner tower holds the two middle squares of the third row until it falls', () => {
  for (const team of [0, 1]) {
    const s = newGame({ seed: 53 });
    s.players[team].gold = 5000;
    let open = 0;
    for (let cx = 0; cx < 8; cx++) for (let cy = 0; cy < 4; cy++) {
      const err = build(s, team, 'barracks', cx, cy);
      if (err) { assert.equal(err, 'cell taken'); assert.ok(cy === 2 && (cx === 3 || cx === 4), `${cx},${cy}`); } else open++;
    }
    assert.equal(open, 30);
    s.buildings.filter((b) => b.tower && b.team === team).forEach((b) => { b.hp = 0; });
    step(s);
    assert.equal(build(s, team, 'barracks', 3, 2), null, 'free once the tower is gone');
  }
});

test('a Treasure Box needs 3 finished unit buildings standing', () => {
  assert.equal(ECON.box.needs, 3); // decided
  const s = newGame({ seed: 54 });
  s.players[0].gold = 5000;
  const no = 'needs 3 finished unit buildings first';
  assert.equal(build(s, 0, 'box', 0, 0), no);
  for (const cx of [1, 2, 3]) build(s, 0, 'barracks', cx, 0);
  const three = s.buildings.slice(-3);
  assert.equal(build(s, 0, 'box', 0, 0), no, 'unfinished ones do not count');
  finish(s, three[0]); finish(s, three[1]); finish(s, three[2]);
  const g = s.players[0].gold;
  three[0].progress = 0.5;
  assert.equal(build(s, 0, 'box', 0, 0), no, 'two are not enough');
  assert.equal(s.players[0].gold, g, 'a refusal costs nothing');
  three[0].progress = 1;
  assert.equal(build(s, 0, 'box', 0, 0), null);
  assert.equal(build(s, 1, 'box', 0, 0), no, 'the other side does not benefit');
});

test('siege does half damage to every unit type and full damage to buildings, towers and castles', () => {
  for (const a of ['unarmored', 'light', 'medium', 'heavy']) assert.equal(DAMAGE.siege[a], 0.5, a);
  assert.equal(DAMAGE.siege.fortified, 1);
  for (const a of ['normal', 'pierce', 'magic']) assert.ok(DAMAGE[a].fortified <= 0.5, `${a} against buildings`);
  // what the buttons and cards call a counter
  const pairs = ATTACK_TYPES.flatMap((a) => ARMOR_TYPES.filter((r) => counters(a, r)).map((r) => `${a} ${r}`));
  assert.deepEqual(pairs, ['normal medium', 'pierce light', 'magic heavy', 'siege fortified']);
});


test('the own Strike comes back 6 minutes after it is fired, twice at most; a beacon Strike does not; from minute 15 buildings take double damage', () => {
  assert.equal(STRIKE.recharge, 360);
  assert.equal(STRIKE.returns, 2); // decided
  assert.deepEqual(COLLAPSE, { start: 15 * 60, damage: 2 }); // decided
  const s = newGame({ seed: 61 });
  s.buildings = s.buildings.filter((b) => !b.tower);
  assert.equal(strikeBackIn(s, 0), 0);
  assert.equal(strike(s, 0, 4, 15), null);
  assert.equal(strikesLeft(s, 0), 0);
  assert.equal(strikeBackIn(s, 0), 360);
  assert.equal(strike(s, 0, 4, 15), 'no strike left');
  for (let i = 0; i < 359 / TICK; i++) step(s);
  assert.equal(strikesLeft(s, 0), 0, 'not yet');
  for (let i = 0; i < 2 / TICK; i++) step(s);
  assert.equal(strikesLeft(s, 0), 1, 'back');
  assert.equal(strikeBackIn(s, 0), 0);
  assert.equal(strikesLeft(s, 1), 1, 'the other side never had more than one');
  // the second return is the last: three own Strikes in all
  assert.equal(strike(s, 0, 4, 15), null);
  for (let i = 0; i < 361 / TICK; i++) step(s);
  assert.equal(strikesLeft(s, 0), 1, 'back a second time');
  assert.equal(strike(s, 0, 4, 15), null);
  assert.equal(strikeBackIn(s, 0), Infinity);
  for (let i = 0; i < 400 / TICK; i++) step(s);
  assert.equal(strikesLeft(s, 0), 0, 'no third return');
  assert.equal(strike(s, 0, 4, 15), 'no strike left');
  // double damage to buildings and the castle from minute 15, not to units
  const hitFor = (t) => {
    const g = newGame({ seed: 62 });
    g.buildings = g.buildings.filter((b) => !b.tower);
    g.t = t;
    const castle = g.buildings.find((b) => b.castle && b.team === 1), before = castle.hp;
    g.units.push({ id: g.nextId++, team: 0, key: 'soldier', x: castle.x, y: castle.y + 0.9, hp: 186, cd: 0, target: 0, think: 0 });
    const foe = { id: g.nextId++, team: 1, key: 'soldier', x: 1, y: 12, hp: 186, cd: 99, target: 0, think: 0 };
    g.units.push(foe, { id: g.nextId++, team: 0, key: 'soldier', x: 1, y: 12.5, hp: 186, cd: 0, target: 0, think: 0 });
    for (let i = 0; i < 1 / TICK; i++) step(g);
    return [before - castle.hp, 186 - foe.hp];
  };
  const [early, unitEarly] = hitFor(60), [late, unitLate] = hitFor(COLLAPSE.start + 1);
  assert.ok(early > 0 && unitEarly > 0);
  assert.ok(Math.abs(late - 2 * early) <= CASTLE.regen * 1.01, `castle: ${early} then ${late} (it regenerates ${CASTLE.regen} a second meanwhile)`);
  assert.equal(unitLate, unitEarly, 'units take the same');
});
