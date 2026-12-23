// Clockwork (src/factions/clockwork.js): its trait, the Trojan Horse and its bombers, and its value
// per gold against Proving Grounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, upgrade, armyPop, cellCenter, traitShare } from '../src/sim/game.js';
import { unitLine, buildingLine } from '../src/ui/describe.js';
import { armySummary, matchups } from '../src/sim/intel.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, FIELD } from '../src/rules.js';
import { matchup, trainerOf } from '../tools/battle.js';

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

test('the checker knows spill, brood, standoff, the trait and the support building', () => {
  const { brood, standoff, ...plain } = U.horse;
  const bad = { id: 'x', name: 'X', trait: { name: 'T', salvage: { share: 0.4, reach: 1 } },
    units: { a: { ...plain, spill: { unit: 'nobody', count: 2 } }, b: { ...plain, spill: { unit: 'c', count: 5 } }, c: U.bomber, d: { ...plain, spill: { unit: 'b', count: 1 } }, e: { ...plain, brood: { unit: 'nobody', every: 6, within: 3 } }, f: { ...plain, brood: { unit: 'c', every: 0, within: 3 }, standoff: -1 } }, buildings: {} };
  assert.deepEqual(checkFaction(bad), [
    'x: bad value for "trait": {"name":"T","salvage":{"share":0.4,"reach":1}}',
    'x.units.a: spills unknown unit "nobody"', 'x.units.b: spills more pop than its own', 'x.units.d: spills a unit that spills',
    'x.units.e: lets out unknown unit "nobody"', 'x.units.f: bad value for "brood": {"unit":"c","every":0,"within":3}', 'x.units.f: bad value for "standoff": -1',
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

// bombers a side has let out so far, by id
const bombers = (s, seen) => { for (const u of s.units) if (u.key === 'bomber') seen.add(u.id); return seen.size; };

test('Trojan Horse: ignores units, stops 2 cells short of them, and lets out a Bomber every 6 s while enemies are near', () => {
  const s = game();
  const horse = put(s, 0, 'horse', 4, 12), guard = put(s, 1, 'guard', 4, 7, { cd: 99, hp: 1e6 });
  const seen = new Set(), gap = () => Math.abs(horse.y - guard.y) - 0.2 * (U.horse.size + 1);
  let first = 0, t = 0;
  for (; t < 20; t += TICK) {
    step(s);
    guard.y = 7; // held in place
    assert.notEqual(horse.target, guard.id, 'never targets a unit');
    if (bombers(s, seen) && !first) first = t;
  }
  near(Math.round(gap() * 10) / 10, U.horse.standoff, 'stopped at its distance');
  const arrive = (5 - 0.2 * (U.horse.size + 1) - U.horse.brood.within) / (U.horse.speed * 0.75);
  assert.ok(Math.abs(first - (arrive + U.horse.brood.every)) < 0.2, `first Bomber one timer after enemies came near (${first.toFixed(2)})`);
  assert.equal(seen.size, Math.floor((20 - arrive) / U.horse.brood.every), 'one per timer');
  assert.ok(guard.hp < 1e6, 'they blew up on the enemy');
  assert.ok(s.units.includes(horse) && horse.hp === U.horse.hp, 'the horse itself is not used up');
});

test('Trojan Horse: lets out nothing with no enemy near, nothing when destroyed, and nothing without room under the cap', () => {
  const s = game();
  const horse = put(s, 0, 'horse', 0.5, 12), seen = new Set();
  run(s, 8);
  assert.equal(bombers(s, seen), 0, 'nobody near');
  const gold = s.players[1].gold;
  kill(horse, 1);
  step(s);
  assert.equal(bombers(s, seen), 0, 'destroyed: none');
  assert.ok(s.players[1].gold > gold, 'the killer is paid for the horse');
  assert.equal(s.scrap.length, 1, 'and it leaves scrap like any machine');

  const s2 = game();
  put(s2, 0, 'horse', 4, 9.5);
  put(s2, 1, 'guard', 4, 7, { cd: 99, hp: 1e6 });
  for (let i = 0; i < 8; i++) put(s2, 0, 'colossus', 0.5 + i * 0.9, 21, { cd: 99 }); // 52 of 50
  run(s2, 7);
  assert.equal(bombers(s2, new Set()), 0, 'army cap full');
});

test('Trojan Horse: stands at an enemy building, does it no harm itself, and keeps letting out Bombers there', () => {
  const s = game();
  const cell = cellCenter(1, 4, 0);
  const b = finished(s, 1, 'foundry', 4, 0);
  const horse = put(s, 0, 'horse', cell.x, cell.y + 1.5), seen = new Set(), full = b.hp = C.buildings.foundry.hp;
  b.spawnT = 99; // trains nothing during the test
  let hurtBefore = false;
  for (let t = 0; t < 13; t += TICK) { step(s); if (!bombers(s, seen) && b.hp < full) hurtBefore = true; }
  assert.ok(!hurtBefore, 'the horse has no attack');
  assert.equal(seen.size, 2);
  near(b.hp, full - 2 * U.bomber.dmg, 'each Bomber does its full Siege damage to the building');
  assert.ok(Math.abs(horse.y - b.y) < 1.4 && s.units.includes(horse), 'still standing next to it');
});

test('spill (general mechanic, no unit uses it now): what dies lets its units out, taking no more of the army cap', () => {
  const s = game(), { brood } = U.horse;
  U.horse.spill = { unit: 'bomber', count: 4 };
  delete U.horse.brood;
  try {
    const horse = put(s, 0, 'horse', 0.1, 10), pop = armyPop(s, 0);
    kill(horse, 1);
    step(s);
    const out = s.units.filter((u) => u.key === 'bomber');
    assert.equal(out.length, 4);
    assert.ok(out.every((u) => u.team === 0 && u.x >= 0.1 && u.x < FIELD.w && u.hp === U.bomber.hp));
    assert.equal(armyPop(s, 0), pop);
  } finally { delete U.horse.spill; U.horse.brood = brood; }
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
  assert.match(unitLine(U.horse, U), /no attack of its own.*Ignores units.*Stops 2 cells short.*lets out a Bomber every 6 s \(1 HP each, Siege \d+ splash.*Destroyed, it lets out none/);
  assert.match(unitLine(U.bomber, U), /blows up/);
  assert.match(buildingLine(s, 0, 'scrapyard'), /60% of a fallen ally's HP from its scrap instead of 40%/);
  s.players[1].gold = 1000; build(s, 1, Object.keys(FACTIONS[s.players[1].faction].buildings)[0], 0, 0);
  const names = matchups(s, 0, armySummary(s, 0)).map((m) => m.key);
  assert.ok(names.includes('guard') && !names.includes('horse') && !names.includes('bomber'));
});

// ---------- value per gold ----------
const vs = { factionA: 'clockwork', factionB: 'proving' };
const score = (a, b, opts = {}) => matchup({ [a]: 1 }, { [b]: 1 }, { ...vs, ...opts });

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

test('an all-magic army, Heavy armor\'s counter, beats Clockwork only narrowly when it leaves its front line out', () => {
  for (const k of ['adept', 'magus']) {
    const r = matchup({ gunner: 1, spark: 1 }, { [k]: 1 }, vs);
    assert.ok(r.score > -0.25, `against ${k}: ${r.score.toFixed(2)}`);
  }
});

test('the Sniper outranges everything, goes for the back row, and cannot hit flyers; the Rail Gun shoots through', () => {
  // Sniper: an Archer behind a Soldier, both in reach: it shoots the Archer
  let s = game(['clockwork', 'proving']);
  const sn = put(s, 0, 'sniper', 4, 13);
  const front = put(s, 1, 'soldier', 4, 11.2, { cd: 99, speed: 0 }), back = put(s, 1, 'archer', 4, 10.4, { cd: 99 });
  for (let i = 0; i < 1 / TICK; i++) step(s);
  assert.equal(sn.target, back.id);
  assert.ok(back.hp < FACTIONS.proving.units.archer.hp && front.hp === FACTIONS.proving.units.soldier.hp);
  assert.ok(U.sniper.range > 2.6 && !U.sniper.air && U.sniper.cd >= 3);
  s = game(['clockwork', 'proving']);
  const sn2 = put(s, 0, 'sniper', 4, 13), fly = put(s, 1, 'skimmer', 4, 11.5, { cd: 99 });
  for (let i = 0; i < 1 / TICK; i++) step(s);
  assert.ok(sn2.target !== fly.id && fly.hp === FACTIONS.proving.units.skimmer.hp, 'flyers are safe from it');

  // Rail Gun: the shot goes on through the first unit and hits those up to 2 cells behind it, in the air too
  s = game(['clockwork', 'proving']);
  put(s, 0, 'railgun', 4, 13);
  const first = put(s, 1, 'soldier', 4, 11.5, { cd: 99 }), second = put(s, 1, 'archer', 4, 10, { cd: 99 }), far = put(s, 1, 'archer', 4, 8.5, { cd: 99 }), side = put(s, 1, 'archer', 5.5, 10.5, { cd: 99 });
  for (let i = 0; i < 1 / TICK; i++) step(s);
  const full = (u, k) => u.hp === FACTIONS.proving.units[k].hp;
  assert.ok(!full(first, 'soldier') && !full(second, 'archer'), 'the unit behind is hit too');
  assert.ok(full(far, 'archer') && full(side, 'archer'), 'not one farther than 2 cells behind, nor one beside the line');
  assert.equal(C.buildings.mortarpit.upgrades, undefined);
  assert.equal(C.buildOrder.includes('snipernest'), true);
});
