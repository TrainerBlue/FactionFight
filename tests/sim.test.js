import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, upgrade, cancel, strike, cellCenter, armyPop, faction, sell, sellLock, strikesLeft, locked, spawnEvery, spawnProgress } from '../src/sim/game.js';
import { ECON, BURN, CASTLE, TOWER, FIELD, GRID, UNIT_CAP, ATTACK_TYPES, ARMOR_TYPES, DAMAGE, counters, TICK } from '../src/rules.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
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

test('kill bounty is taxed at the killer\'s rate', () => {
  const s = newGame({ seed: 11 });
  s.players[1].baseIncome = 75; // 67.5 net of 75 gross: 90% kept
  s.units.push({ id: 7000, team: 0, key: 'champion', x: 4, y: 8, hp: 0, cd: 0, target: 0, think: 0, killedBy: 2 });
  const g = s.players[1].gold;
  step(s);
  assert.equal(s.players[1].gold - g, Math.floor(FACTIONS.proving.units.champion.bounty * 0.9));
});

test('upgrades need finished unit buildings: 5 for tier 2, 8 for tier 3; one still being built does not count', () => {
  const s = newGame({ seed: 5, factions: ['clockwork', 'proving'] });
  s.players[0].gold = 1e4;
  const add = (cx, cy) => { build(s, 0, 'foundry', cx, cy); return s.buildings.at(-1); };
  const ready = (b) => { b.progress = 1; };
  const b = add(0, 0); ready(b);
  for (let i = 1; i < 4; i++) ready(add(i, 0));
  const last = add(4, 0);
  const gold = s.players[0].gold;
  assert.equal(upgrade(s, 0, b.id, 'sentinelworks'), 'needs 5 finished unit buildings first');
  assert.equal(s.players[0].gold, gold);
  ready(last);
  assert.equal(upgrade(s, 0, b.id, 'sentinelworks'), null);
  b.key = 'sentinelworks'; b.upgrading = null;
  for (let i = 5; i < 7; i++) ready(add(i, 0));
  assert.equal(upgrade(s, 0, b.id, 'colossusforge'), 'needs 8 finished unit buildings first');
  ready(add(7, 0));
  assert.equal(upgrade(s, 0, b.id, 'colossusforge'), null);
});

test('prices: the first upgrade costs twice its building, the second four times', () => {
  for (const f of Object.values(FACTIONS)) for (const k of f.buildOrder) {
    let d = f.buildings[k];
    const base = d.cost.gold;
    for (let by = 2; d.upgrades; by *= 2) { d = f.buildings[d.upgrades[0]]; assert.equal(d.cost.gold, by * base, `${f.id} ${d.name}`); }
  }
});

test('an upgrade keeps the training under way, at the same share of the new time', () => {
  const s = noTowers(newGame({ seed: 5 }));
  s.players[0].gold = 1e4;
  build(s, 0, 'barracks', 0, 0);
  const b = s.buildings.at(-1), d = FACTIONS.proving.buildings;
  unlockBox(s, 0, 4);
  while (b.progress < 1) step(s);
  for (let i = 0; i < 15 / TICK; i++) step(s);
  const share = spawnProgress(b, d.barracks);
  assert.ok(share > 0.7 && share < 0.8, `${share}`);
  upgrade(s, 0, b.id, 'hall');
  while (b.key !== 'hall') step(s);
  assert.ok(Math.abs(spawnProgress(b, d.hall) - share) < 1e-9);
});

test('a legendary trains one unit at a time: its timer starts again, in full, when that one dies', () => {
  for (const [id, hall, hero] of [['proving', 'arena', 'champion'], ['clockwork', 'enginehall', 'engine'], ['sporadia', 'eldergrove', 'elder']]) {
    const s = noTowers(newGame({ seed: 5, factions: [id, id] })), every = FACTIONS[id].buildings[hall].every;
    s.players[0].gold = 1e4;
    build(s, 0, hall, 0, 3);
    const b = s.buildings.at(-1), mine = () => s.units.filter((u) => u.key === hero && u.team === 0);
    const wait = (t) => { for (let i = 0; i < Math.round(t / TICK); i++) { for (const u of mine()) { u.hp = 1e6; u.x = 4; u.y = 20; } step(s); } };
    b.progress = 1; b.spawnT = b.spawnLen = every;
    wait(every + 1);
    assert.equal(mine().length, 1, id);
    wait(3 * every);
    assert.equal(mine().length, 1, `${id}: no second one while it lives`);
    assert.equal(b.spawnT, spawnEvery(s, FACTIONS[id].buildings[hall]));
    mine()[0].hp = 0;
    step(s);
    wait(every - 1);
    assert.equal(mine().length, 0, `${id}: a full timer after its death`);
    wait(5); // the timer grows by a second now and then
    assert.equal(mine().length, 1, `${id}: the next one`);
  }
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

test('income stays exact (whole hundredths) through real matches', () => {
  // float drift once left income at 9.999999999999996, shown as +9
  for (const seed of [8, 9, 15]) {
    const s = newGame({ seed });
    while (!s.over && s.t < 12 * 60) {
      stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s);
      for (const p of s.players) assert.equal(p.baseIncome, Math.round(p.baseIncome * 100) / 100, `seed ${seed} t ${s.t}`);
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
  unlockBox(s, 0, 4);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  assert.equal(b.invested.gold, 100);
  assert.equal(upgrade(s, 0, b.id, 'hall'), null);
  assert.equal(b.invested.gold, 300);
  assert.equal(cancel(s, 0, b.id), null);
  assert.equal(b.invested.gold, 100);
});

// a finished barracks for team 0 whose timer has just run out, with `fill` soldiers already on the field
function readyBarracks(fill) {
  const s = newGame({ seed: 3 });
  build(s, 0, 'barracks', 3, 1);
  for (let i = 0; i < 4 / TICK; i++) step(s);
  const b = s.buildings.find((x) => x.key === 'barracks');
  for (let i = 0; i < fill; i++) s.units.push({ id: 5000 + i, team: 0, key: 'soldier', x: 0.5 + (i % 7), y: FIELD.h - 2, hp: 50, cd: 9, target: 0, think: 9 });
  b.spawnT = 0;
  return { s, b };
}

test('at the army cap a building waits, and spawns once there is room', () => {
  assert.equal(UNIT_CAP, 50);
  const { s, b } = readyBarracks(UNIT_CAP);
  step(s);
  assert.equal(armyPop(s, 0), UNIT_CAP, 'no unit over the cap');
  assert.ok(b.spawnT <= 0, 'the timer stays run out while waiting');
  s.units.splice(s.units.findIndex((u) => u.team === 0), 1);
  step(s);
  assert.equal(armyPop(s, 0), UNIT_CAP, 'spawned as soon as one left');
});

test('units with pop 0.5 count half; a multi-unit spawn stops at the cap', () => {
  const soldier = faction(newGame({ seed: 1 }), 0).units.soldier;
  const barracks = faction(newGame({ seed: 1 }), 0).buildings.barracks;
  soldier.pop = 0.5; barracks.count = 3;
  try {
    const { s } = readyBarracks(97); // 48.5 pop: room for 3 halves, so all 3 come
    step(s);
    assert.equal(s.units.filter((u) => u.team === 0).length, 100);
    assert.equal(armyPop(s, 0), 50);
    const next = readyBarracks(99); // 49.5 pop: room for one more half only
    step(next.s);
    assert.equal(next.s.units.filter((u) => u.team === 0).length, 100);
    assert.equal(armyPop(next.s, 0), 50);
  } finally {
    delete soldier.pop; delete barracks.count;
  }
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
  unlockBox(s, 0, 4);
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

test('faction files: every field is one the game reads, with a value it understands', () => {
  for (const f of Object.values(FACTIONS)) assert.deepEqual(checkFaction(f), [], f.id);
  // and the checker does catch mistakes
  const bad = { id: 'bad', units: { a: { name: 'A', hp: 1, atk: 'normal', armor: 'heavy', dmg: 1, cd: 1, range: 2, speed: 1, hunts: 'backrow', pick: 'closest', minRange: 3, constructor: 'x' } },
    buildings: {
      b: { name: 'B', kind: 'trainer', cost: { gold: 1 }, hp: 1, unit: 'zz', armorAmt: 2 },
      t: { name: 'T', kind: 'tower', cost: { gold: 1 }, hp: 1, build: 1 },
      u: { name: 'U', kind: 'trainer', upgradeOnly: true, cost: { gold: 1 }, hp: 1, unit: 'a', every: 9 },
    },
    buildOrder: ['b', 'u', 'nope'] };
  assert.deepEqual(checkFaction(bad), [
    'bad.units.a: unknown field "hunts"', 'bad.units.a: bad value for "pick": "closest"', 'bad.units.a: unknown field "constructor"',
    'bad.units.a: minRange must be below range',
    'bad.buildings.b: unknown field "armorAmt"', 'bad.buildings.b: trains unknown unit "zz"',
    'bad.buildings.b: missing "build"', 'bad.buildings.b: missing "every"',
    'bad.buildings.t: bad value for "kind": "tower"',
    'bad.buildOrder: "u" is upgrade-only', 'bad.buildOrder: unknown building "nope"',
  ]);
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

test('a computer that buys Treasure Boxes (Normal) does so after 3 other buildings; one cannot be an opening', () => {
  assert.ok(ECON.startGold < FACTIONS.proving.buildings.box.cost.gold, 'not affordable at the start');
  const seen = new Set();
  let bought = 0, fewestBefore = Infinity;
  for (const seed of [5, 7, 8]) {
    const s = newGame({ seed, difficulty: 'normal' });
    while (!s.over && s.t < 20 * 60) {
      for (const team of [0, 1]) {
        const own = () => s.buildings.filter((b) => b.team === team && b.cx !== undefined);
        const before = own().length;
        stepOpponent(s, team, TICK);
        const boxes = own().filter((b) => b.key === 'box');
        for (const b of boxes) if (!seen.has(`${seed}:${b.id}`)) { seen.add(`${seed}:${b.id}`); fewestBefore = Math.min(fewestBefore, before); }
        bought = Math.max(bought, boxes.length);
      }
      step(s);
    }
  }
  assert.ok(bought >= 1);
  assert.ok(fewestBefore >= 3, `one was bought with ${fewestBefore} other buildings`);
});

test('fixed towers: two per side, mirrored, not anybody\'s to build, sell or upgrade, and no bounty', () => {
  const s = newGame({ seed: 50 });
  const at = (team) => s.buildings.filter((b) => b.tower && b.team === team).map((b) => [b.x, b.y]);
  // field 8 x 20: middle line at 10, the castle's front is at 18.55; the inner tower is in the third row
  assert.deepEqual(at(0), [[4, 12], [4, 17]]);
  assert.deepEqual(at(1), [[4, 8], [4, 3]]);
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

test('an army without siege can break through both towers and win', () => {
  const s = newGame({ seed: 51 });
  for (let i = 0; i < 24; i++) s.units.push({ id: 6000 + i, team: 0, key: i % 2 ? 'soldier' : 'archer', x: 1 + (i % 8) * 0.8, y: 14 + Math.floor(i / 8) * 0.5, hp: i % 2 ? 155 : 207, cd: 0, target: 0, think: 0 });
  while (!s.over && s.t < 6 * 60) step(s);
  assert.ok(s.over && s.over.winner === 0, `not over after ${s.t} s`);
});

test('burning: from minute 8 buildings, towers and castles fall to 10% health and stop there', () => {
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
  assert.ok(castle.hp < castle.max * 0.55, 'the castle burns and does not regenerate');
  for (let i = 0; i < BURN.time / TICK; i++) { step(s); s.units = []; }
  for (const x of [b, tower, castle]) assert.ok(Math.abs(x.hp / x.max - 0.1) < 1e-9, `${x.key} at the floor: ${x.hp / x.max}`);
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

test('no unit outranges the towers: siege has to come under fire', () => {
  for (const f of Object.values(FACTIONS)) for (const [k, u] of Object.entries(f.units)) assert.ok(u.range < TOWER.range, `${f.id} ${k}: range ${u.range}`);
});

test('the computer spends: every level fields a mixed army, and Hard does not sit on its gold', () => {
  for (const level of ['easy', 'normal', 'hard']) {
    for (const id of ['proving', 'clockwork', 'sporadia']) {
      const trained = {};
      let gold = 0, n = 0;
      for (const seed of [1, 2]) {
        const s = newGame({ seed, difficulty: level, factions: [id, id] });
        while (!s.over && s.t < 480) {
          stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s);
          if (s.t > 60) for (const p of s.players) { gold += p.gold; n++; }
        }
        for (const b of s.buildings) { const u = FACTIONS[id].buildings[b.key]?.unit; if (u) trained[u] = (trained[u] || 0) + 1; }
      }
      const counts = Object.values(trained), all = counts.reduce((a, b) => a + b, 0);
      assert.ok(counts.length >= 4 && Math.max(...counts) < (level === 'easy' ? 0.4 : 0.65) * all, `${level} ${id}: ${JSON.stringify(trained)}`);
      if (level === 'hard') assert.ok(gold / n < 200, // it saves for its legendary and for upgrades
         `${id}: ${Math.round(gold / n)} gold on average`);
    }
  }
});
