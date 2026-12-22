// Clockwork (src/factions/clockwork.js): its trait, the Trojan Horse and its bombers, and its value
// per gold against Proving Grounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, upgrade, armyPop, cellCenter, traitShare } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { unitLine, buildingLine } from '../src/ui/describe.js';
import { armySummary, matchups } from '../src/sim/intel.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, FIELD } from '../src/rules.js';
import { matchup, typeBlind, trainerOf } from '../tools/battle.js';

const C = FACTIONS.clockwork, U = C.units;
// both sides Clockwork unless told otherwise; no towers in the lane
const game = (factions = ['clockwork', 'clockwork']) => {
  const s = newGame({ seed: 3, factions });
  s.buildings = s.buildings.filter((b) => !b.tower);
  return s;
};
// extra: any unit field; `cd: 99` keeps it from attacking
function put(s, team, key, x, y, extra = {}) {
  const u = { id: s.nextId++, team, key, x, y, hp: FACTIONS[s.players[team].faction].units[key].hp, cd: 0, target: 0, think: 0, ...extra };
  s.units.push(u);
  return u;
}
const kill = (u, by) => { u.hp = 0; u.killedBy = by + 1; };
const run = (s, seconds) => { for (let i = 0; i < Math.round(seconds / TICK); i++) step(s); };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a}, expected ${b}`);
const finished = (s, team, key, cx, cy) => {
  s.players[team].gold = 1e6;
  assert.equal(build(s, team, key, cx, cy), null, `build ${key}`);
  const b = s.buildings.at(-1);
  b.progress = 1;
  return b;
};

test('the checker knows spill, self-destruct, the trait and the support building', () => {
  const bad = { id: 'x', name: 'X', trait: { name: 'T', salvage: { share: 0.4, reach: 1 } },
    units: { a: { ...U.horse, spill: { unit: 'nobody', count: 2 } }, b: { ...U.horse, spill: { unit: 'c', count: 5 } }, c: U.bomber, d: { ...U.horse, spill: { unit: 'b', count: 1 } } }, buildings: {} };
  assert.deepEqual(checkFaction(bad), [
    'x: bad value for "trait": {"name":"T","salvage":{"share":0.4,"reach":1}}',
    'x.units.a: spills unknown unit "nobody"', 'x.units.b: spills more pop than its own', 'x.units.d: spills a unit that spills',
  ]);
  assert.deepEqual(checkFaction({ id: 'y', name: 'Y', units: {}, buildings: { s: C.buildings.scrapyard } }), ['y.buildings.s: "salvage" without the trait']);
});

test('Salvage: the nearest wounded machine within 1 cell repairs what it is missing, and leaves the rest', () => {
  const s = game();
  const share = C.trait.salvage.share, worth = U.sentinel.hp * share;
  const dead = put(s, 0, 'sentinel', 4, 10);
  // the farther one comes first in the list, so order cannot pass for distance
  const whole = put(s, 0, 'guard', 4, 10.4), far = put(s, 0, 'sentinel', 3.2, 10, { hp: 100 }), close = put(s, 0, 'guard', 4.6, 10, { hp: U.guard.hp - 60 });
  kill(dead, 1);
  step(s);
  near(close.hp, U.guard.hp, 'the closest wounded one is whole again');
  assert.equal(whole.hp, U.guard.hp, 'an unhurt one, though closer, takes nothing');
  run(s, 0.4);
  assert.equal(far.hp, 100, 'one repair every half second');
  assert.equal(s.scrap.length, 1, 'the rest stays');
  run(s, 0.2);
  near(far.hp, 100 + worth - 60, 'the next one gets what was left');
  assert.equal(s.scrap.length, 0, 'used up');
});

test('Salvage: not beyond 1 cell, not for flyers, not for the enemy, gone after 10 s, and only for factions with it', () => {
  const s = game();
  const wounded = { hp: 50, cd: 99 };
  const out = put(s, 0, 'guard', 5.1, 10, wounded), gyro = put(s, 0, 'gyro', 4.2, 10, wounded), enemy = put(s, 1, 'guard', 3.6, 10, wounded);
  kill(put(s, 0, 'guard', 4, 10), 1);
  step(s);
  assert.deepEqual([out.hp, gyro.hp, enemy.hp], [50, 50, 50]);
  assert.equal(s.scrap.length, 1);
  s.units = []; // nobody left to use it
  run(s, 9.8);
  assert.equal(s.scrap.length, 1, 'still there just before 10 s');
  run(s, 0.3);
  assert.equal(s.scrap.length, 0);

  const g = game();
  kill(put(g, 0, 'gyro', 4, 10), 1);
  step(g);
  assert.equal(g.scrap.length, 0, 'flyers leave none');
  const p = game(['proving', 'proving']);
  kill(put(p, 0, 'soldier', 4, 10), 1);
  step(p);
  assert.equal(p.scrap.length, 0, 'no trait, no scrap');
});

test('a finished Scrapyard raises the share; a second adds nothing', () => {
  const s = game(), base = C.trait.salvage.share, more = base + C.buildings.scrapyard.salvage;
  assert.equal(traitShare(s, 0, 'salvage'), base);
  const a = finished(s, 0, 'scrapyard', 0, 0);
  a.progress = 0.5;
  assert.equal(traitShare(s, 0, 'salvage'), base, 'not while under construction');
  a.progress = 1;
  near(traitShare(s, 0, 'salvage'), more, 'one');
  finished(s, 0, 'scrapyard', 1, 0);
  near(traitShare(s, 0, 'salvage'), more, 'two');
  assert.equal(traitShare(s, 1, 'salvage'), base, 'only your own');
  const w = put(s, 0, 'colossus', 4, 10, { hp: 10 });
  kill(put(s, 0, 'guard', 4, 10.5), 1);
  step(s);
  near(w.hp, 10 + U.guard.hp * more, 'used for the repair');
});

test('Trojan Horse: walks past units, opens at the first building it reaches, and pays the enemy nothing for that', () => {
  const s = game();
  const cell = cellCenter(1, 4, 0);
  const b = finished(s, 1, 'foundry', 4, 0);
  const horse = put(s, 0, 'horse', cell.x, cell.y + 3);
  const guard = put(s, 1, 'guard', cell.x + 1.2, cell.y + 2.5, { cd: 99 });
  const gold = s.players[1].gold, incomeT = s.players[1].incomeT;
  let t = 0;
  while (!s.units.some((u) => u.key === 'bomber') && t < 8) { step(s); t += TICK; assert.notEqual(horse.target, guard.id, 'never targets a unit'); }
  assert.ok(t < 8 && t < incomeT, 'opened');
  assert.ok(!s.units.includes(horse), 'the horse is used up');
  assert.equal(s.units.filter((u) => u.key === 'bomber' && u.team === 0).length, U.horse.spill.count);
  assert.ok(Math.abs(horse.y - b.y) < 1.5, 'next to the building');
  assert.equal(s.players[1].gold, gold, 'no bounty for a horse that opened itself');
  assert.equal(s.scrap.length, 0, 'and no scrap');
});

test('Trojan Horse: shot down in the lane it still lets the bombers out, taking no more of the army cap', () => {
  const s = game();
  const horse = put(s, 0, 'horse', 0.1, 10);
  const pop = armyPop(s, 0), gold = s.players[1].gold;
  kill(horse, 1);
  step(s);
  const out = s.units.filter((u) => u.key === 'bomber');
  assert.equal(out.length, U.horse.spill.count);
  assert.ok(out.every((u) => u.team === 0 && u.x >= 0.1 && u.x < FIELD.w && u.hp === U.bomber.hp));
  assert.equal(armyPop(s, 0), pop);
  assert.ok(s.players[1].gold > gold, 'the killer is paid for the horse');
});

test('a bomber blows up once: hurts enemies around it, not its own side, and dies without a bounty; shot first, it does nothing', () => {
  const s = game();
  const bomber = put(s, 0, 'bomber', 4, 10), friend = put(s, 0, 'guard', 4.3, 10.1, { cd: 99 });
  const a = put(s, 1, 'sentinel', 4, 9.4, { cd: 99 }), b = put(s, 1, 'sentinel', 4.5, 9.4, { cd: 99 }), gyro = put(s, 1, 'gyro', 3.9, 10, { cd: 99 });
  const gold = s.players[1].gold;
  run(s, 0.5);
  assert.ok(!s.units.includes(bomber), 'gone');
  assert.ok(a.hp < U.sentinel.hp && b.hp < U.sentinel.hp, 'both enemies hurt');
  assert.equal(friend.hp, U.guard.hp, 'not its own side');
  assert.equal(gyro.hp, U.gyro.hp, 'a ground blast does not reach flyers');
  assert.equal(s.players[1].gold, gold, 'no bounty');
  assert.equal(s.scrap.length, 0, 'no scrap');

  const s2 = game();
  const c = put(s2, 0, 'bomber', 4, 10), d = put(s2, 1, 'sentinel', 4, 8.5, { cd: 99 });
  kill(c, 1);
  run(s2, 0.5);
  assert.equal(d.hp, U.sentinel.hp);
});

test('Clockwork upgrades twice on the front line, and prices count the whole chain', () => {
  const s = game();
  const b = finished(s, 0, 'foundry', 0, 0);
  for (let i = 1; i < 8; i++) finished(s, 0, 'foundry', i, 0); // tier 3 needs eight unit buildings
  for (const k of ['sentinelworks', 'colossusforge']) {
    assert.equal(upgrade(s, 0, b.id, k), null);
    run(s, 6);
    assert.equal(b.key, k);
  }
  const g = (k) => C.buildings[k].cost.gold;
  assert.equal(trainerOf(C, 'colossus').gold, g('foundry') + g('sentinelworks') + g('colossusforge'));
});

test('cards: the horse, bomber and Scrapyard say what they do; the counter list leaves out units that do not fight or cannot be trained', () => {
  const s = game();
  assert.match(unitLine(U.horse, U), /no attack of its own.*Ignores units.*lets out 4 Bombers \(\d+ HP each, Siege \d+ splash/);
  assert.match(unitLine(U.bomber, U), /blows up/);
  assert.match(buildingLine(s, 0, 'scrapyard'), /60% of a fallen ally's HP from its scrap instead of 40%/);
  put(s, 1, 'guard', 4, 4);
  const names = matchups(s, 0, armySummary(s, 0)).map((m) => m.key);
  assert.ok(names.includes('guard') && !names.includes('horse') && !names.includes('bomber'));
});

test('a Clockwork match saved and restored midway plays on exactly the same, and the computers use the whole roster', () => {
  const play = (s, until) => { while (!s.over && s.t < until) { stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s); } };
  const used = new Set();
  let salvaged = false;
  const s = newGame({ seed: 8, factions: ['clockwork', 'clockwork'], difficulty: 'hard' });
  play(s, 300);
  const copy = JSON.parse(JSON.stringify(s));
  play(copy, 420); play(s, 420);
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(s)));
  const roster = [...Object.keys(U), ...Object.keys(C.buildings)];
  for (let seed = 1; seed <= 40 && !roster.every((k) => used.has(k)); seed++) {
    // mirror matches on Hard; on Normal against Proving Grounds, whose Medium armor gives the front line a target
    const g = newGame({ seed, factions: ['clockwork', seed % 2 ? 'clockwork' : 'proving'], difficulty: seed % 2 ? 'hard' : 'normal' });
    while (!g.over && g.t < 1500) {
      stepOpponent(g, 0, TICK); stepOpponent(g, 1, TICK); step(g);
      for (const u of g.units) used.add(u.key);
      for (const b of g.buildings) used.add(b.key);
      salvaged ||= g.fx.some((f) => f.kind === 'salvage');
    }
    assert.ok(g.over, `seed ${seed} ends`);
  }
  // tier 3 is dear, so rare in a match: see the next test
  assert.deepEqual(roster.filter((k) => !used.has(k) && !['colossus', 'colossusforge'].includes(k)), []);
  assert.ok(salvaged);
});

test('a computer with a full grid and gold to spend upgrades all the way to tier 3', () => {
  const s = game();
  s.difficulty = 'hard';
  for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 8; cx++) finished(s, 0, 'foundry', cx, cy);
  for (let i = 0; i < 60 / TICK && !s.units.some((u) => u.key === 'colossus'); i++) { stepOpponent(s, 0, TICK); step(s); }
  assert.ok(s.units.some((u) => u.key === 'colossus' && u.team === 0));
});

// ---------- value per gold ----------
const vs = { factionA: 'clockwork', factionB: 'proving' };
const score = (a, b, opts = {}) => matchup({ [a]: 1 }, { [b]: 1 }, { ...vs, ...opts });

test('value per gold without the trait: every unit is worth a little less than Proving Grounds units (the trait is paid for), none a lot', () => {
  const trait = C.trait;
  delete C.trait;
  try {
    typeBlind(() => {
      for (const a of ['guard', 'sentinel', 'colossus', 'gunner', 'rifle', 'spark', 'storm']) {
        const foes = ['soldier', 'archer', 'adept'];
        const mean = (ratio) => foes.reduce((n, b) => n + score(a, b, { ratio, seeds: 2 }).score, 0) / foes.length;
        const even = mean(1), more = mean(1.3);
        assert.ok(even < 0.1 && more > 0, `${a}: ${even.toFixed(2)} at equal gold, ${more.toFixed(2)} with 1.3x`);
      }
    });
  } finally { C.trait = trait; }
});

test('the type table still decides against another faction: Line beats Ranged, casters beat Line, Ranged beats flyers', () => {
  for (const [a, b] of [['guard', 'archer'], ['spark', 'soldier'], ['gunner', 'skimmer'], ['gunner', 'archer']]) {
    const r = score(a, b);
    assert.ok(r.score > 0.3, `${a} against ${b}: ${r.score.toFixed(2)}`);
  }
  for (const [a, b] of [['guard', 'adept'], ['gunner', 'soldier'], ['spark', 'archer'], ['gyro', 'archer']]) {
    const r = score(a, b);
    assert.ok(r.score < -0.3, `${a} against ${b}: ${r.score.toFixed(2)}`);
  }
});

test('an all-magic army, Heavy armor\'s counter, does not shut Clockwork out: a mix without the front line holds its own', () => {
  for (const k of ['adept', 'magus']) {
    const r = matchup({ gunner: 1, spark: 1, gyro: 1 }, { [k]: 1 }, vs);
    assert.ok(r.score > -0.1, `against ${k}: ${r.score.toFixed(2)}`);
  }
});
