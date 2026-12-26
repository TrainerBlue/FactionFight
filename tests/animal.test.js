// Animal Kingdom (src/factions/animal-kingdom.js): the skunk's cloud, Evolution and the Panther.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, strike, evolved, evoEvery, armorAgainst, mitigation, cloudDamage } from '../src/sim/game.js';
import { unitLine, buildingLine, buildingCard, armyLine, evolvedText } from '../src/ui/describe.js';
import { armySummary } from '../src/sim/intel.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, DAMAGE } from '../src/rules.js';

const A = FACTIONS.animal, U = A.units, P = FACTIONS.proving.units, EVO = A.trait.evolution;
const game = (factions = ['animal', 'proving']) => {
  const s = newGame({ seed: 3, factions });
  s.buildings = s.buildings.filter((b) => !b.tower);
  return s;
};
// `cd: 99` keeps a unit from attacking; mid-field, far from the castles
function put(s, team, key, x, y, extra = {}) {
  const u = { id: s.nextId++, team, key, x, y, hp: FACTIONS[s.players[team].faction].units[key].hp, cd: 99, target: 0, think: 0, ...extra };
  s.units.push(u);
  return u;
}
const run = (s, seconds) => { for (let i = 0; i < Math.round(seconds / TICK); i++) step(s); };
const near = (a, b, msg, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg}: ${a}, expected ${b}`);
const add = (s, team, key, cx, cy) => {
  s.players[team].gold = 1e6;
  assert.equal(build(s, team, key, cx, cy), null, `build ${key}`);
  const b = s.buildings.at(-1);
  b.progress = 1; b.hp = b.max;
  return b;
};
// what one of `by`'s hits for `dmg` takes off `d`
const taken = (by, d, dmg) => dmg * DAMAGE[by.atk][d.armor] * mitigation(d, by.atk);
// holds a unit where it is, doing nothing
const pin = (s, u) => { const { x, y } = u; return () => { u.x = x; u.y = y; u.cd = 99; }; };

// ---------- the cloud ----------
test('a Skunk\'s hit also leaves a cloud, which over 3 s deals one and a half times the hit to every enemy in it, in the air too, and to no friend', () => {
  const s = game();
  const skunk = put(s, 0, 'skunk', 4, 10.3, { cd: 0 });
  const foe = put(s, 1, 'soldier', 4, 10), beside = put(s, 1, 'archer', 4.4, 10), above = put(s, 1, 'skimmer', 3.7, 10), far = put(s, 1, 'soldier', 6, 10);
  const cloud = cloudDamage(U.skunk);
  assert.equal(cloud, U.skunk.dmg * 1.5);
  const friend = put(s, 0, 'tapir', 4.2, 9.9);
  const hold = [foe, beside, above, far, friend].map((u) => pin(s, u));
  step(s);
  assert.equal(s.clouds.length, 1);
  skunk.cd = 99;
  for (let i = 0; i < 3.2 / TICK; i++) { hold.forEach((h) => h()); skunk.cd = 99; step(s); }
  assert.equal(s.clouds.length, 0, 'gone after 3 s');
  near(P.soldier.hp - foe.hp, taken(U.skunk, P.soldier, U.skunk.dmg + cloud), 'the target: the hit and the cloud', 0.01);
  near(P.archer.hp - beside.hp, taken(U.skunk, P.archer, cloud), 'one beside it: the cloud', 0.01);
  near(P.skimmer.hp - above.hp, taken(U.skunk, P.skimmer, cloud), 'a flyer over it', 0.01);
  assert.equal(far.hp, P.soldier.hp, 'outside it');
  assert.equal(friend.hp, U.tapir.hp, 'its own side');
});

test('clouds do not add up: in several a unit takes the strongest one only; the cloud outlives its Skunk and pays the bounty', () => {
  const s = game(), p = s.players[0];
  const foe = put(s, 1, 'soldier', 4, 10), hold = pin(s, foe);
  const cloud = (dps) => s.clouds.push({ x: 4, y: 10, r: 0.7, team: 0, atk: 'magic', dps, t: 3, life: 3, ground: true, air: true });
  cloud(10); cloud(20); cloud(20);
  for (let i = 0; i < 1 / TICK; i++) { hold(); step(s); }
  near(P.soldier.hp - foe.hp, taken(U.skunk, P.soldier, 20), 'one second in three clouds', 0.01);
  foe.hp = 0.5;
  const gold = p.gold;
  step(s);
  assert.equal(s.units.length, 0);
  assert.ok(p.gold >= gold + P.soldier.bounty, 'bounty');
  assert.equal(p.kills, 1);
});

test('a Skunk is far bulkier than the casters that stand back, and has to walk up to its target', () => {
  assert.ok(U.skunk.hp / A.buildings.burrow.cost.gold > 2 * P.adept.hp / FACTIONS.proving.buildings.sanctum.cost.gold);
  assert.ok(U.skunk.range < 1 && U.badger.range < 1);
  assert.equal(U.skunk.cloud.lasts, 3); assert.equal(U.badger.cloud.lasts, 3);
});

// ---------- Evolution ----------
const die = (s, key, atk) => put(s, 0, key, 4, 10, { hp: 0, killedBy: 2, lastAtk: atk });
const born = (s, b) => { const n = s.units.length; b.spawnT = 0; step(s); assert.equal(s.units.length, n + 1, 'trained one'); return s.units.at(-1); };

test('Evolution: once a minute, new animals wear the armor that the attack type which killed the most of them is worst against; those already out do not', () => {
  const s = game(), den = add(s, 0, 'wallow', 3, 1);
  den.spawnT = 1e6;
  const old = born(s, den); den.spawnT = 1e6;
  assert.equal(old.evo, undefined);
  die(s, 'tapir', 'pierce'); die(s, 'tapir', 'pierce'); die(s, 'tapir', 'magic');
  run(s, EVO.every - 2);
  assert.equal(evolved(s, 0), null, 'not before the minute is up');
  run(s, 2.1);
  assert.deepEqual(evolved(s, 0), { atk: 'pierce', armor: 'heavy' });
  assert.equal(evolved(s, 1), null, 'only the faction with the trait');
  const young = born(s, den); den.spawnT = 1e6;
  assert.deepEqual(young.evo, { atk: 'pierce', armor: 'heavy' });
  assert.equal(old.evo, undefined, 'for life: the old one stays as it was');
  assert.deepEqual(['normal', 'pierce', 'magic', 'siege', 'chaos'].map(armorAgainst), ['light', 'heavy', 'medium', null, null]);
  // a change of armor and nothing else: an Archer (Pierce) does less to a Skunk grown Heavy, an Adept (Magic) more
  for (const key of ['archer', 'adept']) {
    const s2 = game();
    const plain = put(s2, 0, 'skunk', 4, 10, { cd: 99 }), evo = put(s2, 0, 'skunk', 6, 10, { cd: 99, evo: { atk: 'pierce', armor: 'heavy' } });
    put(s2, 1, key, 4, 9, { cd: 0 }); put(s2, 1, key, 6, 9, { cd: 0 });
    for (let i = 0; i < 20 && (plain.hp === U.skunk.hp || evo.hp === U.skunk.hp); i++) step(s2);
    near(U.skunk.hp - plain.hp, taken(P[key], U.skunk, P[key].dmg), `${key} on a plain Skunk`);
    near(U.skunk.hp - evo.hp, taken(P[key], { ...U.skunk, armor: 'heavy' }, P[key].dmg), `${key} on an evolved one`);
    assert.ok(key === 'archer' ? evo.hp > plain.hp : evo.hp < plain.hp, `${key}: the new armor has its own weakness`);
  }
});

test('Evolution follows the enemy: the next minute counts afresh; a minute without deaths changes nothing; a Strike\'s kills do not count', () => {
  const s = game();
  die(s, 'tapir', 'pierce');
  run(s, EVO.every + 0.1);
  assert.equal(evolved(s, 0).atk, 'pierce');
  die(s, 'hawk', 'magic'); die(s, 'hawk', 'magic'); die(s, 'tapir', 'pierce');
  run(s, EVO.every);
  assert.equal(evolved(s, 0).atk, 'magic', 'what killed most in the last minute, not over the match');
  run(s, EVO.every);
  assert.equal(evolved(s, 0).atk, 'magic', 'nobody died: as it was');
  for (let i = 0; i < 3; i++) put(s, 0, 'tapir', 4 + i * 0.2, 10, { lastAtk: 'normal' });
  put(s, 0, 'tapir', 9.5, 15, { hp: 0, killedBy: 2, lastAtk: 'pierce' });
  assert.equal(strike(s, 1, 4.2, 10), null);
  run(s, EVO.every);
  assert.equal(evolved(s, 0).atk, 'pierce', 'the three under the Strike were not counted');
  die(s, 'tapir', 'siege'); die(s, 'tapir', 'chaos');
  run(s, EVO.every);
  assert.equal(evolved(s, 0).atk, 'pierce', 'Siege and Chaos are the same against every armor: nothing changes');
});

test('the Watering Hole makes the herd look every 40 s; a second adds nothing; what an animal was born with it keeps', () => {
  const s = game(), den = add(s, 0, 'wallow', 3, 1);
  den.spawnT = 1e6;
  add(s, 0, 'hole', 0, 3); add(s, 0, 'hole', 1, 3);
  assert.equal(evoEvery(s, 0), A.buildings.hole.evolution.every);
  assert.ok(A.buildings.hole.evolution.every < EVO.every);
  die(s, 'tapir', 'normal');
  run(s, A.buildings.hole.evolution.every + 0.1);
  assert.deepEqual(evolved(s, 0), { atk: 'normal', armor: 'light' });
  const u = born(s, den); den.spawnT = 1e6;
  s.buildings = s.buildings.filter((b) => b.key !== 'hole');
  assert.equal(evoEvery(s, 0), EVO.every, 'back to the trait\'s pace without it');
  die(s, 'tapir', 'magic');
  run(s, EVO.every + 0.1);
  assert.equal(evolved(s, 0).armor, 'medium');
  assert.equal(u.evo.armor, 'light', 'kept for life');
});

// ---------- the Panther ----------
test('a Panther leaps over the front line onto the back row', () => {
  const s = game();
  const cat = put(s, 0, 'panther', 4, 11, { cd: 0 });
  const front = put(s, 1, 'soldier', 4, 10.2), back = put(s, 1, 'archer', 4, 9);
  const hold = [pin(s, front), pin(s, back)];
  for (let i = 0; i < 4 / TICK && back.hp === P.archer.hp; i++) { hold.forEach((h) => h()); front.cd = back.cd = 99; step(s); }
  assert.ok(back.hp < P.archer.hp, 'the archer is hit');
  assert.equal(front.hp, P.soldier.hp, 'the soldier is not');
  assert.ok(cat.y < 10, `it is behind the front line (${cat.y.toFixed(2)})`);
});

// ---------- data and texts ----------
test('the roster as decided: mammals and birds, a flyer with a third tier, a siege unit without an upgrade, a melee caster', () => {
  const B = A.buildings, keys = (k) => [k, ...(B[k].upgrades || []).flatMap(keys)], line = (k) => keys(k).map((x) => B[x].unit);
  assert.deepEqual(line('wallow'), ['tapir', 'rhino']);
  assert.deepEqual(line('quillden'), ['porcupine', 'crested']);
  assert.deepEqual(line('burrow'), ['skunk', 'badger']);
  assert.deepEqual(line('roost'), ['hawk', 'eagle', 'teratorn']);
  assert.deepEqual(line('grove'), ['gorilla']);
  assert.deepEqual(line('lair'), ['panther']);
  assert.equal(B.steppe.unit, 'mammoth'); assert.ok(B.steppe.legendary);
  assert.equal(U.panther.atk, 'normal'); assert.equal(U.panther.hunt, 'backrow'); assert.ok(U.panther.leap);
  assert.equal(U.gorilla.atk, 'siege');
});

test('the checker knows the cloud and Evolution', () => {
  const bad = { id: 'x', name: 'X', trait: { name: 'T', evolution: { every: 0 } }, units: { a: { ...U.skunk, cloud: { radius: 1, lasts: 3 } } }, buildings: {} };
  assert.equal(checkFaction(bad).length, 2);
  assert.deepEqual(checkFaction({ id: 'y', name: 'Y', units: {}, buildings: { n: A.buildings.hole } }), ['y.buildings.n: "evolution" without the trait']);
});

test('texts: the cards explain the cloud, the Watering Hole and what an evolved unit wears; the enemy is told what the animals evolved against', () => {
  const s = game(['proving', 'animal']);
  assert.match(unitLine(U.skunk, U), /Magic 11 .* Each hit leaves a cloud on its target for 3s: 16\.5 more damage over that time to every enemy within 0\.5\. Clouds do not add up/);
  assert.match(buildingCard(s, 1, 'burrow'), /Each hit leaves a cloud/);
  assert.match(buildingLine(s, 1, 'hole'), /looks at what killed it every 40 s instead of every 60 s/);
  assert.equal(evolvedText({ atk: 'pierce', armor: 'heavy' }), 'wears Heavy armor, grown against Pierce attacks');
  s.players[1].gold = 1000; build(s, 1, 'wallow', 0, 0);
  assert.doesNotMatch(armyLine(armySummary(s, 0)), /animals/);
  s.players[1].evo = { since: 0, deaths: {}, atk: 'magic' };
  assert.match(armyLine(armySummary(s, 0)), /Their new animals wear Medium armor, grown against Magic attacks\./);
});

test('the army summary and the computer see evolved animals in the armor the new ones wear', () => {
  const s = game(['proving', 'animal']);
  s.players[1].gold = 1000; build(s, 1, 'quillden', 0, 0);
  assert.deepEqual(Object.keys(armySummary(s, 0).armor), ['medium']);
  s.players[1].evo = { since: 0, deaths: {}, atk: 'normal' };
  const sum = armySummary(s, 0);
  assert.deepEqual(Object.keys(sum.armor), ['light']);
  assert.equal(sum.list[0][0].name, U.porcupine.name);
  assert.equal(U.porcupine.armor, 'medium', 'the faction file is untouched');
});

test('flyers evolve like every other animal: after Pierce deaths a Hawk and a Quillshot are born in Heavy; after Magic deaths the Hawk in Medium', () => {
  const s = game(), roost = add(s, 0, 'roost', 3, 1), den = add(s, 0, 'quillden', 4, 1);
  roost.spawnT = den.spawnT = 1e6;
  die(s, 'tapir', 'pierce');
  run(s, EVO.every + 0.1);
  assert.equal(born(s, roost).evo.armor, 'heavy'); roost.spawnT = 1e6;
  assert.equal(born(s, den).evo.armor, 'heavy'); den.spawnT = 1e6;
  die(s, 'tapir', 'magic'); die(s, 'tapir', 'magic');
  run(s, EVO.every);
  assert.equal(born(s, roost).evo.armor, 'medium');
});
