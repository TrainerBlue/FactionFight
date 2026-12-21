// The engine pieces for reaching the back row (docs/factions.md, "Backline archetypes"), tried
// with test-only units in a "lab" faction that the game never loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, inBackRow, isHidden, seenUnits, isCloaked } from '../src/sim/game.js';
import { armySummary } from '../src/sim/intel.js';
import { abilityText } from '../src/ui/describe.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, STEALTH, BURROW } from '../src/rules.js';

const P = FACTIONS.proving;
// still dummies to aim at: a post is in the back row (range 2), a wall is not (range 0.45)
const dummy = { hp: 500, armor: 'medium', atk: 'normal', dmg: 0, cd: 1, speed: 0 };
const lab = {
  id: 'lab', name: 'Lab',
  units: {
    ...P.units,
    post: { ...dummy, name: 'Post', range: 2 },
    wall: { ...dummy, name: 'Wall', range: 0.45 },
    sniper: { ...P.units.archer, name: 'Sniper', hunt: 'backrow' },
    harasser: { ...P.units.archer, name: 'Harasser', hunt: 'backrow-only' },
    lobber: { ...P.units.archer, name: 'Lobber', range: 3, minRange: 1.2, pick: 'farthest' },
    picker: { ...P.units.archer, name: 'Picker', pick: 'weakest' },
    assassin: { ...P.units.soldier, name: 'Assassin', stealth: true, hunt: 'backrow-only' },
    watcher: { ...P.units.archer, name: 'Watcher', detect: 2.5 },
    mole: { ...P.units.soldier, name: 'Mole', burrow: true, hunt: 'backrow' },
    sitter: { ...P.units.soldier, name: 'Sitter', burrow: true, speed: 0, hunt: 'backrow-only' }, // stays down: no back-row unit in reach
  },
  buildings: {
    ...P.buildings,
    den: { name: 'Den', kind: 'trainer', cost: { gold: 100 }, hp: 1000, build: 3, unit: 'mole', every: 20 },
    beacon: { ...P.buildings.tower, name: 'Beacon', detect: 3 },
  },
  buildOrder: [],
};
FACTIONS.lab = lab;

const game = () => newGame({ seed: 3, factions: ['lab', 'lab'] });
let nextId = 9000;
// a unit ready to act at once; team 0 marches toward small y, team 1 toward large y
function put(s, team, key, x, y, extra = {}) {
  const u = { id: nextId++, team, key, x, y, hp: lab.units[key].hp, cd: 0, target: 0, think: 0, ...extra };
  s.units.push(u);
  return u;
}
const run = (s, seconds) => { for (let i = 0; i < seconds / TICK; i++) step(s); };

test('the lab faction passes the faction checker', () => {
  assert.deepEqual(checkFaction(lab), []);
});

test('the back row is every unit with range 1.8 or more', () => {
  const back = Object.keys(P.units).filter((k) => inBackRow(P.units[k]));
  assert.deepEqual(back, ['archer', 'marksman', 'adept', 'magus', 'catapult']);
});

test('target filters: hunting the back row first, or only; nearest is still the default', () => {
  const s = game();
  const wall = put(s, 1, 'wall', 4, 11), post = put(s, 1, 'post', 4, 9.6);
  const sniper = put(s, 0, 'sniper', 3.5, 12), archer = put(s, 0, 'archer', 4.5, 12);
  step(s);
  assert.equal(sniper.target, post.id, 'the sniper goes for the post behind the wall');
  assert.equal(archer.target, wall.id, 'a plain archer takes the nearest');

  const s2 = game();
  put(s2, 1, 'wall', 4, 11);
  const h = put(s2, 0, 'harasser', 4, 12);
  step(s2);
  assert.equal(h.target, 0, 'backrow-only ignores a front-liner');
});

test('pick: farthest in range (never inside the minimum range); weakest', () => {
  const s = game();
  // lobber radius 0.2; posts are 0.2 too, so reach = centre distance - 0.4
  const lob = put(s, 0, 'lobber', 4, 14);
  put(s, 1, 'wall', 4, 13.2); // reach 0.4: inside the minimum range of 1.2
  put(s, 1, 'post', 3, 12); // reach about 1.8
  const far = put(s, 1, 'post', 4, 11.2); // reach 2.4
  put(s, 1, 'post', 5, 10.2); // reach about 3.5: out of range
  step(s);
  assert.equal(lob.target, far.id);

  const s2 = game();
  const pk = put(s2, 0, 'picker', 4, 14);
  put(s2, 1, 'post', 4, 13, { hp: 300 });
  const weak = put(s2, 1, 'post', 4.8, 12.6, { hp: 100 });
  step(s2);
  assert.equal(pk.target, weak.id);
});

test('minimum range: an enemy too close is never a target, and the unit holds instead of walking in', () => {
  const s = game();
  const lob = put(s, 0, 'lobber', 4, 14);
  put(s, 1, 'wall', 4, 13.3);
  run(s, 2);
  assert.equal(lob.target, 0);
  assert.deepEqual([lob.x, lob.y], [4, 14], 'held its ground');
});

test('invisible units: unseen and untargetable until they attack or are detected; detection works from units and towers', () => {
  const s = game();
  const sin = put(s, 1, 'assassin', 4, 10.5, { cd: 99 }); // not attacking yet
  const archer = put(s, 0, 'archer', 4, 12);
  step(s);
  assert.equal(isHidden(s, 0, sin), true);
  assert.equal(isHidden(s, 1, sin), false, 'its own side sees it');
  assert.equal(archer.target === sin.id, false, 'the archer cannot target it');
  assert.equal(armySummary(s, 0).units, 0, 'not in the enemy army summary');
  assert.deepEqual(seenUnits(s, 0).map((u) => u.id), [archer.id]);
  assert.equal(isCloaked(s, sin), true);

  // it attacks the archer (back row): seen for STEALTH.revealAfterAttack seconds, then hidden again
  sin.cd = 0;
  let i = 0;
  while (!(sin.revealT > 0) && i++ < 200) step(s);
  assert.ok(sin.revealT > 0, 'attacked');
  assert.equal(isHidden(s, 0, sin), false);
  sin.cd = 99; // no more attacks
  run(s, STEALTH.revealAfterAttack + 0.1);
  assert.equal(isHidden(s, 0, sin), true);

  // a detector nearby
  const w = put(s, 0, 'watcher', sin.x + 1, sin.y + 1);
  step(s);
  assert.equal(isHidden(s, 0, sin), false);
  w.hp = 0; step(s);
  assert.equal(isHidden(s, 0, sin), true);

  // a detecting tower, once finished
  s.players[0].gold = 1000; s.players[0].lumber = 1000;
  build(s, 0, 'beacon', 4, 0);
  const b = s.buildings.at(-1);
  sin.x = b.x; sin.y = b.y - 1.5;
  step(s);
  assert.equal(isHidden(s, 0, sin), true, 'not while it is being built');
  b.progress = 1; b.hp = b.max;
  step(s);
  assert.equal(isHidden(s, 0, sin), false);
});

test('a tower does not shoot an invisible unit it cannot detect', () => {
  const s = game();
  s.players[0].gold = 1000; s.players[0].lumber = 1000;
  build(s, 0, 'tower', 4, 0);
  const b = s.buildings.at(-1);
  b.progress = 1; b.hp = b.max;
  const sin = put(s, 1, 'assassin', b.x, b.y - 1.2, { cd: 99 });
  const hp = sin.hp;
  run(s, 2);
  assert.equal(sin.hp, hp);
});

test('burrowers: spawn underground, pass under the front line, are safe from splash unless detected, and take time to surface', () => {
  // spawned burrowed
  const s0 = game();
  s0.players[0].gold = 1000;
  build(s0, 0, 'den', 4, 0);
  run(s0, 3 + 20 + 0.5);
  const spawned = s0.units.find((u) => u.key === 'mole');
  assert.ok(spawned && spawned.burrowed, 'a mole comes out burrowed');

  // under its own side's wall without pushing it; hidden; ignored by splash aimed at the wall
  const s = game();
  const wall = put(s, 0, 'wall', 4, 12);
  const mole = put(s, 0, 'sitter', 4, 12.05, { burrowed: true });
  put(s, 1, 'catapult', 4, 9.5); // splash, ground: aims at the nearest it can see
  run(s, 1);
  assert.equal(isHidden(s, 1, mole), true);
  assert.deepEqual([wall.x, wall.y], [4, 12], 'not pushed by the mole underneath');
  const before = mole.hp;
  run(s, 6); // the catapult's splash lands on the wall, on top of it
  assert.ok(wall.hp < lab.units.wall.hp, 'the splash landed');
  assert.ok(mole.burrowed && mole.hp === before, 'splash does not reach it underground');

  // detected: splash does reach it
  const s2 = game();
  const m2 = put(s2, 0, 'sitter', 4, 12.05, { burrowed: true });
  put(s2, 0, 'wall', 4, 12);
  put(s2, 1, 'watcher', 4, 10.5, { cd: 99 });
  put(s2, 1, 'catapult', 3, 9.5);
  const hp2 = m2.hp;
  run(s2, 7);
  assert.ok(m2.burrowed && m2.hp < hp2, 'hit by splash once detected, still underground');

  // surfacing: comes up when its target is in range, first attack at least BURROW.surfaceTime later
  const s3 = game();
  const post = put(s3, 1, 'post', 4, 9);
  const m3 = put(s3, 0, 'mole', 4, 12, { burrowed: true });
  let up = null, hitAt = null;
  for (let i = 0; i < 400 && hitAt === null; i++) {
    step(s3);
    if (up === null && !m3.burrowed) up = s3.t;
    if (post.hp < lab.units.post.hp) hitAt = s3.t;
  }
  assert.ok(up !== null && hitAt !== null, 'surfaced and attacked');
  assert.ok(hitAt - up >= BURROW.surfaceTime - 1e-9, `attacked ${hitAt - up}s after surfacing`);
});

test('unit cards say what each piece does', () => {
  const u = lab.units;
  assert.equal(abilityText(u.archer), '');
  assert.match(abilityText(u.sniper), /ranged units, casters and siege first/);
  assert.match(abilityText(u.lobber), /farthest enemy in range\. Cannot hit anything closer than 1\.2\./);
  assert.match(abilityText(u.assassin), /^Attacks only .*Invisible/);
  assert.match(abilityText(u.mole), /underground/);
  assert.match(abilityText(u.watcher), /within 2\.5/);
});
