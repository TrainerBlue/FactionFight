// The engine pieces for reaching the back row (docs/factions.md, "Backline archetypes"), tried
// with test-only units in a "lab" faction that the game never loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, inBackRow, isHidden, seenUnits, isCloaked } from '../src/sim/game.js';
import { abilityText, unitLine, armyHTML } from '../src/ui/describe.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, HIDE, DASH, AI_RANGES } from '../src/rules.js';

const P = FACTIONS.proving;
const burrow = { reveal: 'surface', passUnder: true, areaSafe: true }; // one way to dress up hide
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
    assassin: { ...P.units.soldier, name: 'Assassin', hide: { reveal: 'attack' }, hunt: 'backrow-only' }, // invisibility
    watcher: { ...P.units.archer, name: 'Watcher', detect: 2.5 },
    mole: { ...P.units.soldier, name: 'Mole', hide: burrow, hunt: 'backrow' },
    sitter: { ...P.units.soldier, name: 'Sitter', hide: burrow, speed: 0, hunt: 'backrow-only' }, // stays down: no back-row unit in reach
    heavyPost: { ...dummy, name: 'Heavy post', range: 2, armor: 'heavy' },
    wardedPost: { ...dummy, name: 'Warded post', range: 2, resist: 0.5 },
    runner: { ...P.units.soldier, name: 'Runner', armor: 'medium' }, // a front-liner that can be shoved
    leaper: { ...P.units.soldier, name: 'Leaper', leap: 3, hunt: 'backrow' },
    burrowLeaper: { ...P.units.soldier, name: 'Burrow leaper', leap: 3, hunt: 'backrow', hide: burrow },
    // the other settings of hide, on stationary units that wait for a back-row target
    hitter: { ...P.units.soldier, name: 'Hitter', speed: 0 },
    cloak: { ...P.units.soldier, name: 'Cloak', hide: { reveal: 'attack' }, speed: 0 }, // attacks anything
    ghost: { ...P.units.soldier, name: 'Ghost', hide: { reveal: 'attack', passUnder: true }, speed: 0, hunt: 'backrow-only' },
    diver: { ...P.units.soldier, name: 'Diver', hide: { reveal: 'surface' }, speed: 0, hunt: 'backrow-only' },
    hooker: { ...P.units.archer, name: 'Hooker', shove: -1.5 }, // a pull
    grabber: { ...P.units.archer, name: 'Grabber', shove: -10 },
    bruiser: { ...P.units.soldier, name: 'Bruiser', shove: 1 }, // knockback
    quaker: { ...P.units.catapult, name: 'Quaker', shove: 1 }, // knockback with splash
    arcer: { ...P.units.adept, name: 'Arcer', spread: { shape: 'chain', jumps: 2, range: 1.5, falloff: 0.5 } },
    piercer: { ...P.units.archer, name: 'Piercer', spread: { shape: 'line', length: 2 } },
  },
  buildings: {
    ...P.buildings,
    den: { name: 'Den', kind: 'trainer', cost: { gold: 100 }, hp: 1000, build: 3, unit: 'mole', every: 20 },
    beacon: { name: 'Beacon', kind: 'support', cost: { gold: 100 }, hp: 1000, build: 3, detect: 3 },
  },
  buildOrder: [],
};
FACTIONS.lab = lab;

// an empty lane unless a test wants the fixed towers
const game = (towers = false) => {
  const s = newGame({ seed: 3, factions: ['lab', 'lab'] });
  if (!towers) s.buildings = s.buildings.filter((b) => !b.tower);
  return s;
};
let nextId = 9000;
// a unit ready to act at once (concealed if it hides, as when spawned); team 0 marches toward
// small y, team 1 toward large y
function put(s, team, key, x, y, extra = {}) {
  const u = { id: nextId++, team, key, x, y, hp: lab.units[key].hp, cd: 0, target: 0, think: 0, ...extra };
  if (lab.units[key].hide && !('concealed' in extra)) u.concealed = true;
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

test('a unit keeps its target until that dies: nearer or preferred enemies do not draw it off, out of reach does', () => {
  // [attacker, first target, what turns up later, where]
  const switches = (key, first, later, y) => {
    const s = game();
    const u = put(s, 0, key, 4, 12), a = put(s, 1, first, 4, 10.2);
    run(s, 1);
    assert.equal(u.target, a.id, `${key} takes the ${first}`);
    const b = put(s, 1, later, u.x, u.y - y);
    run(s, 2);
    const kept = u.target === a.id;
    a.hp = 0; a.killedBy = 0;
    run(s, 0.5);
    assert.equal(u.target, b.id, `${key} takes the ${later} once its target is gone`);
    return !kept;
  };
  assert.equal(switches('archer', 'wall', 'wall', 0.9), false, 'something nearer');
  assert.equal(switches('sniper', 'wall', 'post', 1.8), false, 'a back-row unit for one that hunts them');
  assert.equal(switches('picker', 'wall', 'post', 1.8), false, 'a different pick');
  // the target runs away beyond the pursue range: it takes the next one
  const s = game();
  const u = put(s, 0, 'archer', 4, 14), a = put(s, 1, 'wall', 4, 12.5);
  run(s, 0.5);
  assert.equal(u.target, a.id);
  a.y = u.y - AI_RANGES.pursue - 0.8;
  const b = put(s, 1, 'wall', 4, 12.5);
  run(s, 0.5);
  assert.equal(u.target, b.id);
});

test('target lock holds for buildings too: units that arrive do not draw a siege off a tower', () => {
  const s = game(true);
  const t = s.buildings.find((b) => b.tower && b.team === 1);
  const u = put(s, 0, 'archer', t.x, t.y + 2.2, { hp: 1e6 });
  run(s, 1);
  assert.equal(u.target, t.id);
  put(s, 1, 'wall', t.x, t.y + 1.5);
  run(s, 2);
  assert.equal(u.target, t.id);
});

test('minimum range: an enemy too close is never a target, and the unit holds instead of walking in', () => {
  const s = game();
  const lob = put(s, 0, 'lobber', 4, 14);
  put(s, 1, 'wall', 4, 13.3);
  run(s, 2);
  assert.equal(lob.target, 0);
  assert.deepEqual([lob.x, lob.y], [4, 14], 'held its ground');
});

test('invisible units: unseen and untargetable until they attack or are detected; detection works from units and buildings', () => {
  const s = game();
  const sin = put(s, 1, 'assassin', 4, 10.5, { cd: 99 }); // not attacking yet
  const archer = put(s, 0, 'archer', 4, 12);
  step(s);
  assert.equal(isHidden(s, 0, sin), true);
  assert.equal(isHidden(s, 1, sin), false, 'its own side sees it');
  assert.equal(archer.target === sin.id, false, 'the archer cannot target it');
  assert.deepEqual(seenUnits(s, 0).map((u) => u.id), [archer.id]);
  assert.equal(isCloaked(s, sin), true);

  // it attacks the archer (back row): seen for HIDE.revealAfterAttack seconds, then hidden again
  sin.cd = 0;
  let i = 0;
  while (!(sin.revealT > 0) && i++ < 200) step(s);
  assert.ok(sin.revealT > 0, 'attacked');
  assert.equal(isHidden(s, 0, sin), false);
  sin.cd = 99; // no more attacks
  run(s, HIDE.revealAfterAttack + 0.1);
  assert.equal(isHidden(s, 0, sin), true);

  // a detector nearby
  const w = put(s, 0, 'watcher', sin.x + 1, sin.y + 1);
  step(s);
  assert.equal(isHidden(s, 0, sin), false);
  w.hp = 0; step(s);
  assert.equal(isHidden(s, 0, sin), true);

  // a detecting building, once finished
  s.players[0].gold = 1000;
  build(s, 0, 'beacon', 4, 0);
  const b = s.buildings.at(-1);
  sin.x = b.x; sin.y = b.y - 1.5;
  step(s);
  assert.equal(isHidden(s, 0, sin), true, 'not while it is being built');
  b.progress = 1; b.hp = b.max;
  step(s);
  assert.equal(isHidden(s, 0, sin), false);
});

test('a tower sees an invisible unit as far as it shoots, and shoots it; beyond that the unit stays hidden', () => {
  const s = game(true);
  const b = s.buildings.find((x) => x.tower && x.team === 0);
  const far = put(s, 1, 'assassin', b.x, b.y - 3.2, { cd: 99 });
  assert.equal(isHidden(s, 0, far), true, 'out of the tower\'s reach');
  const sin = put(s, 1, 'assassin', b.x, b.y - 1.2, { cd: 99 });
  assert.equal(isHidden(s, 0, sin), false, 'a tower reveals within its range (decided)');
  const hp = sin.hp;
  run(s, 2);
  assert.ok(sin.hp < hp, 'and shoots it');
});

test('burrowers: spawn underground, pass under the front line, are safe from splash unless detected, and take time to surface', () => {
  // spawned burrowed
  const s0 = game();
  s0.players[0].gold = 1000;
  build(s0, 0, 'den', 4, 0);
  run(s0, 3 + 20 + 0.5);
  const spawned = s0.units.find((u) => u.key === 'mole');
  assert.ok(spawned && spawned.concealed, 'a mole comes out burrowed');

  // under its own side's wall without pushing it; hidden; ignored by splash aimed at the wall
  const s = game();
  const wall = put(s, 0, 'wall', 4, 12);
  const mole = put(s, 0, 'sitter', 4, 12.05);
  put(s, 1, 'catapult', 4, 9.5); // splash, ground: aims at the nearest it can see
  run(s, 1);
  assert.equal(isHidden(s, 1, mole), true);
  assert.deepEqual([wall.x, wall.y], [4, 12], 'not pushed by the mole underneath');
  const before = mole.hp;
  run(s, 6); // the catapult's splash lands on the wall, on top of it
  assert.ok(wall.hp < lab.units.wall.hp, 'the splash landed');
  assert.ok(mole.concealed && mole.hp === before, 'splash does not reach it underground');

  // detected: splash does reach it
  const s2 = game();
  const m2 = put(s2, 0, 'sitter', 4, 12.05);
  put(s2, 0, 'wall', 4, 12);
  put(s2, 1, 'watcher', 4, 10.5, { cd: 99 });
  put(s2, 1, 'catapult', 3, 9.5);
  const hp2 = m2.hp;
  run(s2, 7);
  assert.ok(m2.concealed && m2.hp < hp2, 'hit by splash once detected, still underground');

  // surfacing: comes up when its target is in range, first attack at least HIDE.surfaceTime later
  const s3 = game();
  const post = put(s3, 1, 'post', 4, 9);
  const m3 = put(s3, 0, 'mole', 4, 12);
  let up = null, hitAt = null;
  for (let i = 0; i < 400 && hitAt === null; i++) {
    step(s3);
    if (up === null && !m3.concealed) up = s3.t;
    if (post.hp < lab.units.post.hp) hitAt = s3.t;
  }
  assert.ok(up !== null && hitAt !== null, 'surfaced and attacked');
  assert.ok(hitAt - up >= HIDE.surfaceTime - 1e-9, `attacked ${hitAt - up}s after surfacing`);
});

const near = (a, b) => Math.abs(a - b) < 1e-9;
// steps until cond() holds (at most `seconds`); true if it did
function until(s, cond, seconds = 5) {
  for (let i = 0; i < seconds / TICK; i++) { if (cond()) return true; step(s); }
  return cond();
}

test('a leap to the side lands beside its target too', () => {
  const s = game(), post = put(s, 1, 'post', 5.5, 12.3), lp = put(s, 0, 'leaper', 4, 14);
  step(s);
  assert.ok(lp.dash?.air);
  while (lp.dash) step(s);
  const d = Math.hypot(lp.x - post.x, lp.y - post.y);
  assert.ok(d > 0.3 && d < 1.1, `${d.toFixed(2)} cells from it`);
});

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
  const s3 = game();
  const bl = put(s3, 0, 'burrowLeaper', 4, 14);
  put(s3, 1, 'post', 4, 10.8);
  step(s3);
  assert.ok(!bl.leapt && !bl.dash, 'no leap before it surfaces');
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
  assert.equal(s.fx.filter((f) => f.kind === 'line').length, 0, 'a chain is not also a line');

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
  const under = put(s, 1, 'sitter', 4, 11.8); // burrowed (areaSafe), not detected
  assert.ok(until(s, () => target.hp < lab.units.post.hp));
  const lost = (u) => lab.units[u.key].hp - u.hp;
  assert.ok(lost(target) > 0 && lost(onLine) === lost(target) && lost(edge) === lost(target), 'full damage along the line');
  assert.deepEqual([off, beyond, under, own].map(lost), [0, 0, 0, 0]);
  assert.equal(s.fx.filter((f) => f.kind === 'line').length, 1);
});

test('hide settings work in any combination: passing under with reveal-on-attack; no area safety when not set', () => {
  const s = game();
  const wall = put(s, 0, 'wall', 4, 12);
  const g = put(s, 0, 'ghost', 4, 12.05);
  run(s, 1);
  assert.ok(isCloaked(s, g));
  assert.deepEqual([wall.x, wall.y], [4, 12], 'passes under while concealed, though it reveals on attack');

  const s2 = game();
  const w2 = put(s2, 0, 'wall', 4, 12);
  const dv = put(s2, 0, 'diver', 4, 12.05);
  put(s2, 1, 'catapult', 4, 9.5);
  run(s2, 1);
  assert.ok(w2.y !== 12 || dv.y !== 12.05, 'without passUnder it pushes and is pushed');
  assert.equal(isHidden(s2, 1, dv), true);
  run(s2, 6);
  assert.ok(dv.concealed && dv.hp < lab.units.diver.hp, 'without areaSafe, splash reaches it while hidden');

  // passing under lasts only while concealed: a burrower that has surfaced is pushed like any unit
  const s3 = game();
  const w3 = put(s3, 0, 'wall', 4, 12);
  put(s3, 0, 'sitter', 4, 12.05, { concealed: false });
  step(s3);
  assert.notEqual(w3.y, 12, 'pushed by the surfaced burrower');
});

test('who sees a hidden unit is fixed for the whole step, whatever the order of the unit list', () => {
  const outcome = (hiddenFirst, extra) => {
    const s = game();
    const mk = [() => put(s, 0, 'cloak', 4, 10, extra), () => put(s, 1, 'hitter', 4, 9.6)];
    const [h, e] = hiddenFirst ? mk.map((f) => f()) : mk.reverse().map((f) => f()).reverse();
    step(s);
    return { hp: h.hp, target: e.target === h.id, concealed: h.concealed };
  };
  // its reveal runs out this step: nobody sees it in this step, in either order
  for (const extra of [{ revealT: 0.03, cd: 5 }, { cd: 0 }]) {
    assert.deepEqual(outcome(true, extra), outcome(false, extra), JSON.stringify(extra));
  }
  // a surfacing burrower comes out after everyone has acted
  const surf = (first) => {
    const s = game();
    const mk = [() => put(s, 0, 'mole', 4, 10), () => put(s, 1, 'hitter', 4, 9.6)];
    const [m, e] = first ? mk.map((f) => f()) : mk.reverse().map((f) => f()).reverse();
    step(s);
    return [m.concealed, e.target === m.id];
  };
  assert.deepEqual(surf(true), [false, false]);
  assert.deepEqual(surf(false), [false, false]);
});

test('a detector killed during a step still detects until the step ends, whatever the list order', () => {
  for (const killedFirst of [true, false]) {
    const s = game();
    const mk = {
      w: () => put(s, 0, 'watcher', 4, 12, { hp: 1, cd: 99 }),
      h: () => put(s, 1, 'hitter', 4, 11.6),
      sin: () => put(s, 1, 'assassin', 5, 12.5, { cd: 99 }),
      a: () => put(s, 0, 'archer', 5.6, 12.8, { cd: 9 }),
    };
    const order = killedFirst ? ['h', 'w', 'a', 'sin'] : ['a', 'h', 'w', 'sin'];
    const u = Object.fromEntries(order.map((k) => [k, mk[k]()]));
    step(s);
    assert.ok(u.w.hp <= 0, 'the watcher died this step');
    assert.equal(u.a.target, u.sin.id, `the archer saw the assassin (${order})`);
  }
  // one already dead when the step began (as a Strike leaves it) no longer detects
  const s = game();
  put(s, 0, 'watcher', 4, 12, { hp: 0, killedBy: 2 });
  const sin = put(s, 1, 'assassin', 5, 12.5, { cd: 99 });
  const a = put(s, 0, 'archer', 5.6, 12.8, { cd: 9 });
  step(s);
  assert.notEqual(a.target, sin.id);
});

test('passing under lasts while concealed, also during the moment it is seen after attacking', () => {
  const s = game();
  const wall = put(s, 0, 'wall', 4, 12);
  put(s, 0, 'ghost', 4, 12.05, { revealT: 1, cd: 5 });
  step(s);
  assert.deepEqual([wall.x, wall.y], [4, 12]);
});

test('the computer opponent does not see or strike hidden units', () => {
  const struck = (concealed) => {
    const s = game();
    for (let i = 0; i < 16; i++) put(s, 0, 'assassin', 3 + (i % 4) * 0.4, 6 + Math.floor(i / 4) * 0.4, { concealed, cd: 99, hp: 400 });
    for (let i = 0; i < 40; i++) { stepOpponent(s, 1, TICK); }
    return s.players[1].strikes === 0;
  };
  assert.equal(struck(false), true, 'control: it strikes a visible crowd in its half');
  assert.equal(struck(true), false, 'not one it cannot see');
});

test('the army breakdown says so when none of your units can hit the enemy', () => {
  const sum = { buildings: 3, attack: { pierce: 1 }, armor: { light: 1 }, flying: 1, trains: [{ name: 'Skimmer', n: 3 }] };
  const html = armyHTML(sum, [{ name: 'Soldier', offence: 0, defence: 1 }]);
  assert.match(html, /None of your unit types can hit this army/);
  assert.doesNotMatch(html, /hardest: \./);
});

test('the faction checker knows the settings of each mechanic', () => {
  const bad = { id: 'x', units: {
    a: { ...P.units.soldier, shove: 0 },
    b: { ...P.units.soldier, spread: { shape: 'cone', radius: 1 } },
    c: { ...P.units.soldier, spread: { shape: 'line', radius: 1 } },
    d: { ...P.units.soldier, hide: { passUnder: true } },
    e: { ...P.units.soldier, hide: { reveal: 'attack', invisible: true } },
  }, buildings: {} };
  assert.deepEqual(checkFaction(bad), [
    'x.units.a: bad value for "shove": 0',
    'x.units.b: bad value for "spread": {"shape":"cone","radius":1}',
    'x.units.c: bad value for "spread": {"shape":"line","radius":1}',
    'x.units.d: bad value for "hide": {"passUnder":true}',
    'x.units.e: bad value for "hide": {"reveal":"attack","invisible":true}',
  ]);
});

test('unit cards say what each piece does', () => {
  const u = lab.units;
  assert.equal(abilityText(u.archer), '');
  assert.match(unitLine(u.catapult), new RegExp(`Siege ${P.units.catapult.dmg} splash`));
  assert.doesNotMatch(unitLine(u.arcer), /splash/, 'a chain is not splash');
  assert.match(abilityText(u.sniper), /ranged units, casters and siege first/);
  assert.match(abilityText(u.lobber), /farthest enemy in range\. Cannot hit anything closer than 1\.2\./);
  assert.match(abilityText(u.assassin), /^Attacks only .*Hidden unless detected; seen for a moment after each attack\.$/);
  assert.match(abilityText(u.mole), /Hidden until it comes out to attack, unless detected\. Passes under other units while hidden\. Splash and line hits miss it while hidden\./);
  assert.match(abilityText(u.watcher), /within 2\.5/);
  assert.match(abilityText(u.ghost), /Passes under other units while hidden\.$/, 'passUnder alone says nothing about splash');
  assert.match(abilityText(u.leaper), /leaps up to 3 onto/);
  assert.match(abilityText(u.hooker), /pull the target 1\.5 toward it \(not Heavy armor; magic resist/);
  assert.match(abilityText(u.bruiser), /knock the target back 1 /);
  assert.match(abilityText(u.arcer), /jumps on to up to 2 more enemies/);
  assert.match(abilityText(u.piercer), /line through the target and 2 beyond/);
});
