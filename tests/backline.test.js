// The engine pieces for reaching the back row (docs/factions.md, "Backline archetypes"), tried
// with test-only units in a "lab" faction that the game never loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, inBackRow, isHidden, seenUnits, isCloaked } from '../src/sim/game.js';
import { armySummary } from '../src/sim/intel.js';
import { abilityText } from '../src/ui/describe.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, STEALTH, BURROW, DASH } from '../src/rules.js';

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
    heavyPost: { ...dummy, name: 'Heavy post', range: 2, armor: 'heavy' },
    wardedPost: { ...dummy, name: 'Warded post', range: 2, resist: 0.5 },
    runner: { ...P.units.soldier, name: 'Runner', armor: 'medium' }, // a front-liner that can be shoved
    leaper: { ...P.units.soldier, name: 'Leaper', leap: 3, hunt: 'backrow' },
    hooker: { ...P.units.archer, name: 'Hooker', pull: 1.5 },
    grabber: { ...P.units.archer, name: 'Grabber', pull: 10 },
    bruiser: { ...P.units.soldier, name: 'Bruiser', knock: 1 },
    quaker: { ...P.units.catapult, name: 'Quaker', knock: 1 },
    arcer: { ...P.units.adept, name: 'Arcer', chain: { jumps: 2, range: 1.5, falloff: 0.5 } },
    piercer: { ...P.units.archer, name: 'Piercer', line: 2 },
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

const near = (a, b) => Math.abs(a - b) < 1e-9;
// steps until cond() holds (at most `seconds`); true if it did
function until(s, cond, seconds = 5) {
  for (let i = 0; i < seconds / TICK; i++) { if (cond()) return true; step(s); }
  return cond();
}

test('leap: once per life, over the front line onto a back-row unit in reach, landing beside it', () => {
  const s = game();
  const lp = put(s, 0, 'leaper', 4, 14);
  const wall = put(s, 1, 'wall', 4, 12.8); // in the way
  const post = put(s, 1, 'post', 4, 11.5); // back row, 2.1 away edge to edge
  step(s);
  assert.ok(lp.leapt && lp.dash?.air, 'leaping');
  assert.equal(lp.target, post.id);
  // 2.05 cells at DASH.speed (8 per second) takes 0.256 s: still in the air after 5 steps, landed after 6
  assert.equal(DASH.speed, 8);
  for (let i = 0; i < 5; i++) step(s);
  assert.ok(lp.dash, 'still in the air');
  step(s);
  assert.equal(lp.dash, null);
  assert.ok(near(post.y - lp.y, -(0.4 + 0.05)), `landed touching it (${lp.y})`);
  assert.deepEqual([wall.x, wall.y], [4, 12.8], 'passed over the wall without pushing it');
  assert.ok(until(s, () => post.hp < lab.units.post.hp, 2), 'attacks it');

  post.hp = 0;
  const post2 = put(s, 1, 'post', 4, 9.2); // in leap reach again
  step(s); step(s);
  assert.equal(lp.dash, null, 'no second leap');
  assert.equal(lp.target, post2.id);

  // no leap at a front-liner, at a back-row unit beyond leap reach, or at one already in attack range
  const noLeap = (key, y) => {
    const s2 = game();
    const lp2 = put(s2, 0, 'leaper', 4, 14);
    put(s2, 1, key, 4, y);
    step(s2);
    return !lp2.leapt && !lp2.dash;
  };
  assert.ok(noLeap('wall', 12), 'front-liner');
  assert.ok(noLeap('post', 10.4), 'beyond reach (3.2)');
  assert.ok(noLeap('post', 13.4), 'already in attack range (0.2)');
  assert.ok(!noLeap('post', 10.8), 'just inside reach (2.8)');
});

test('pull: toward the attacker by its distance, never past touching; not Heavy armor; magic resist shortens it', () => {
  const pulled = (attacker, target) => {
    const s = game();
    const a = put(s, 0, attacker, 4, 14);
    const t = put(s, 1, target, 4, 12);
    const moved = until(s, () => t.dash);
    a.cd = 99; // one hit only
    run(s, 1);
    return { moved, y: t.y };
  };
  let r = pulled('hooker', 'post');
  assert.ok(r.moved && near(r.y, 12 + 1.5), `pulled 1.5 (${r.y})`);
  r = pulled('grabber', 'post');
  assert.ok(near(r.y, 14 - 0.4), `stopped touching the attacker (${r.y})`);
  r = pulled('hooker', 'wardedPost');
  assert.ok(near(r.y, 12 + 0.75), `half as far with 50% magic resist (${r.y})`);
  r = pulled('hooker', 'heavyPost');
  assert.ok(!r.moved && r.y === 12, 'Heavy armor stands firm');
});

test('knockback: away from the attacker; the unit does nothing while it moves; splash knocks back everyone it hits', () => {
  const s = game();
  const b = put(s, 0, 'bruiser', 4, 12);
  const r = put(s, 1, 'runner', 4, 11.6, { cd: 99 }); // would walk straight back if it could
  assert.ok(until(s, () => r.dash), 'knocked');
  b.cd = 99;
  assert.ok(until(s, () => !r.dash, 1));
  assert.ok(near(r.y, 11.6 - 1) && r.x === 4, `knocked back exactly 1 (${r.y})`);

  const s2 = game();
  put(s2, 0, 'bruiser', 4, 12);
  const sol = put(s2, 1, 'soldier', 4, 11.6, { cd: 99 });
  run(s2, 2);
  assert.ok(sol.hp < lab.units.soldier.hp && !sol.dash && sol.y >= 11.6, 'Heavy armor is not knocked back');

  const s3 = game();
  put(s3, 0, 'quaker', 4, 14);
  const p1 = put(s3, 1, 'post', 4, 11.3), p2 = put(s3, 1, 'post', 4.45, 11.3);
  run(s3, 2);
  assert.ok(p1.hp < lab.units.post.hp && p2.hp < lab.units.post.hp, 'both splashed');
  assert.ok(p1.y < 11.3 && p2.y < 11.3, `both knocked back (${p1.y}, ${p2.y})`);
});

test('chain: jumps to the nearest unhit enemy in range, weaker each jump, up to its number of jumps; never to one it cannot see', () => {
  const s = game();
  const a = put(s, 0, 'arcer', 4, 14);
  const posts = [4, 4.8, 5.6, 6.4].map((x) => put(s, 1, 'post', x, 12));
  assert.ok(until(s, () => posts[0].hp < lab.units.post.hp), 'hit');
  a.cd = 99;
  const lost = posts.map((p) => lab.units.post.hp - p.hp);
  assert.ok(near(lost[1], lost[0] / 2) && near(lost[2], lost[0] / 4), `halved each jump (${lost})`);
  assert.equal(lost[3], 0, 'only 2 jumps');
  assert.equal(s.fx.filter((f) => f.kind === 'chain').length, 2);

  const s2 = game();
  put(s2, 0, 'arcer', 4, 14);
  const first = put(s2, 1, 'post', 4, 12);
  const sin = put(s2, 1, 'assassin', 4.6, 12, { cd: 99 }); // invisible, right next to it
  const far = put(s2, 1, 'post', 7, 12); // 2.8 away: out of chain range
  assert.ok(until(s2, () => first.hp < lab.units.post.hp));
  assert.equal(sin.hp, lab.units.assassin.hp, 'no jump to an unseen unit');
  assert.equal(far.hp, lab.units.post.hp, 'no jump past its range');
});

test('line: every enemy touching the line through the target, up to its length beyond, takes the full damage once', () => {
  const s = game();
  put(s, 0, 'piercer', 4, 14);
  const own = put(s, 0, 'wall', 4, 13); // own side, on the line
  const target = put(s, 1, 'post', 4, 12.5);
  const onLine = put(s, 1, 'post', 4, 11.5);
  const edge = put(s, 1, 'post', 4.15, 11); // 0.15 off the line: its edge touches it
  const off = put(s, 1, 'post', 4.5, 11.5); // 0.5 off
  const beyond = put(s, 1, 'post', 4, 10); // past the end (2 beyond the target: y 10.5) by more than its radius
  const under = put(s, 1, 'sitter', 4, 11.8, { burrowed: true }); // underground, not detected
  assert.ok(until(s, () => target.hp < lab.units.post.hp));
  const lost = (u) => lab.units[u.key].hp - u.hp;
  assert.ok(lost(target) > 0 && lost(onLine) === lost(target) && lost(edge) === lost(target), 'full damage along the line');
  assert.deepEqual([off, beyond, under, own].map(lost), [0, 0, 0, 0]);
  assert.equal(s.fx.filter((f) => f.kind === 'line').length, 1);
});

test('the faction checker refuses pull with knock, and chain or line with splash', () => {
  const bad = { id: 'x', units: {
    both: { ...P.units.soldier, pull: 1, knock: 1 },
    arc: { ...P.units.catapult, chain: { jumps: 1, range: 1, falloff: 0.5 } },
    pierce: { ...P.units.catapult, line: 1 },
  }, buildings: {} };
  assert.deepEqual(checkFaction(bad), [
    'x.units.both: pull or knock, not both',
    'x.units.arc: chain and line do not combine with splash',
    'x.units.pierce: chain and line do not combine with splash',
  ]);
});

test('unit cards say what each piece does', () => {
  const u = lab.units;
  assert.equal(abilityText(u.archer), '');
  assert.match(abilityText(u.sniper), /ranged units, casters and siege first/);
  assert.match(abilityText(u.lobber), /farthest enemy in range\. Cannot hit anything closer than 1\.2\./);
  assert.match(abilityText(u.assassin), /^Attacks only .*Invisible/);
  assert.match(abilityText(u.mole), /underground/);
  assert.match(abilityText(u.watcher), /within 2\.5/);
  assert.match(abilityText(u.leaper), /leaps up to 3 onto/);
  assert.match(abilityText(u.hooker), /pull the target 1\.5 toward it \(not Heavy armor; magic resist/);
  assert.match(abilityText(u.bruiser), /knock the target back 1 /);
  assert.match(abilityText(u.arcer), /jumps on to up to 2 more enemies/);
  assert.match(abilityText(u.piercer), /line through the target and 2 beyond/);
});
