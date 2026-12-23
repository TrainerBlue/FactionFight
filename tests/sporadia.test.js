// Sporadia (src/factions/sporadia.js): Division, the Grave Caller, and its value per gold against
// Proving Grounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, armyPop, strike, udef } from '../src/sim/game.js';
import { unitLine, buildingLine, buildingCard } from '../src/ui/describe.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, UNIT_CAP } from '../src/rules.js';
import { matchup, breakEven } from '../tools/battle.js';

const S = FACTIONS.sporadia, U = S.units, SHARE = S.trait.division.share;
const game = (factions = ['sporadia', 'proving']) => {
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
const kill = (u, by) => { u.hp = 0; u.killedBy = by + 1; };
const run = (s, seconds) => { for (let i = 0; i < Math.round(seconds / TICK); i++) step(s); };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a}, expected ${b}`);
const add = (s, team, key, cx, cy) => {
  s.players[team].gold = 1e6;
  assert.equal(build(s, team, key, cx, cy), null, `build ${key}`);
  s.buildings.at(-1).progress = 1;
  return s.buildings.at(-1);
};
const mark = (s, by, t) => { t.mark = { by: by.id, until: s.t + 3 }; };

test('the checker knows Division and raising', () => {
  const bad = { id: 'x', name: 'X', trait: { name: 'T', division: { share: 2 } }, units: { a: { ...U.caller, raise: { within: 3 } } }, buildings: {} };
  assert.equal(checkFaction(bad).length, 2);
  assert.deepEqual(checkFaction({ id: 'y', name: 'Y', units: {}, buildings: { n: S.buildings.nurserylog } }), ['y.buildings.n: "division" without the trait']);
});

test('Division: the first death leaves two copies at 30% HP and damage, half the count and half the bounty; those die for good', () => {
  for (const key of ['capling', 'slinger', 'blight', 'caller']) {
    const s = game(), p = s.players[1];
    const u = put(s, 0, key, 4, 10), pop = armyPop(s, 0), gold = p.gold;
    kill(u, 1); step(s);
    const copies = s.units.filter((x) => x.team === 0);
    assert.equal(copies.length, 2, key);
    near(armyPop(s, 0), pop, 'same count toward the army cap');
    for (const c of copies) {
      near(c.hp, U[key].hp * SHARE, 'HP'); near(udef(s, c).dmg, U[key].dmg * SHARE, 'damage');
      assert.equal(udef(s, c).atk, U[key].atk); assert.equal(!!udef(s, c).fly, !!U[key].fly); assert.equal(udef(s, c).raise, undefined);
    }
    assert.equal(p.gold, gold, 'nothing paid yet');
    assert.equal(p.kills, 1);
    for (const c of copies) kill(c, 1);
    step(s);
    assert.equal(s.units.length, 0, 'gone for good');
    near(p.gold - gold, U[key].bounty, 'the whole bounty, over both copies');
    assert.equal(p.kills, 1, 'one kill in all');
  }
});

test('no copies: the legendary, a unit hit by a Strike, and units of other factions', () => {
  const s = game();
  kill(put(s, 0, 'elder', 4, 10), 1); kill(put(s, 1, 'soldier', 2, 10), 0);
  step(s);
  assert.equal(s.units.length, 0);
  put(s, 0, 'capling', 4, 9); put(s, 0, 'slinger', 4.5, 9);
  assert.equal(strike(s, 1, 4, 9), null);
  step(s);
  assert.equal(s.units.length, 0);
});

test('a Nursery Log makes the copies 40% instead of 30%; a second one adds nothing, and copies keep what they had', () => {
  const s = game();
  add(s, 0, 'nurserylog', 0, 3); add(s, 0, 'nurserylog', 1, 3);
  kill(put(s, 0, 'capling', 4, 10), 1); step(s);
  near(s.units[0].hp, U.capling.hp * 0.4, 'HP');
  s.buildings = s.buildings.filter((b) => b.key !== 'nurserylog');
  near(udef(s, s.units[0]).dmg, U.capling.dmg * 0.4, 'damage after the log is gone');
  assert.match(buildingLine(s, 0, 'nurserylog'), /40% of the original's HP and damage instead of 30%/);
});

test('Grave Caller: its shot marks; a marked enemy that dies within 3 s gets up on your side at half HP, then the caller waits', () => {
  const s = game();
  const caller = put(s, 0, 'caller', 4, 11, { cd: 0 }), foe = put(s, 1, 'veteran', 4, 9.4);
  run(s, 0.6);
  assert.equal(foe.mark?.by, caller.id);
  caller.cd = 99;
  kill(foe, 0); step(s);
  const up = s.units.find((u) => u.raised);
  assert.equal(up.team, 0); assert.equal(up.from, 'proving');
  assert.equal(udef(s, up), FACTIONS.proving.units.veteran);
  near(up.hp, FACTIONS.proving.units.veteran.hp / 2, 'half HP');
  // on cooldown: neither another mark nor another raise
  const next = put(s, 1, 'soldier', 4, 10); mark(s, caller, next);
  kill(next, 0); step(s);
  assert.equal(s.units.filter((u) => u.raised).length, 1);
  // killed again it stays dead, does not split, and pays its bounty
  const gold = s.players[1].gold;
  kill(up, 1); step(s);
  assert.deepEqual(s.units.map((u) => u.key), ['caller']);
  near(s.players[1].gold - gold, FACTIONS.proving.units.veteran.bounty, 'bounty');
  // and once the wait is over it can raise again
  run(s, U.caller.raise.cooldown);
  const later = put(s, 1, 'soldier', 4, 10); mark(s, caller, later);
  kill(later, 0); step(s);
  assert.equal(s.units.filter((u) => u.raised).length, 1);
});

test('not raised: mark run out, caller dead, a legendary, a Strike, a carrier, no room under the cap', () => {
  const tries = {
    late: (s, c, f) => { mark(s, c, f); f.hp = 1e6; run(s, 3.2); kill(f, 0); },
    dead: (s, c, f) => { mark(s, c, f); s.units = s.units.filter((u) => u !== c); kill(f, 0); },
    full: (s, c, f) => { mark(s, c, f); for (let i = 0; armyPop(s, 0) + 0.5 <= UNIT_CAP; i++) put(s, 0, 'capling', 0.5 + (i % 8) * 0.9, 17 + (i % 3)); kill(f, 0); },
    strike: (s, c, f) => { mark(s, c, f); s.players[0].strikes = 1; f.y = 10.2; strike(s, 0, 4, 10.2); },
    room: null,
  };
  for (const [name, go] of Object.entries(tries)) {
    const s = game(), c = put(s, 0, 'caller', 4, 14), f = put(s, 1, 'soldier', 4, 9);
    if (go) go(s, c, f); else { mark(s, c, f); kill(f, 0); } // the control: this one is raised
    step(s);
    assert.equal(s.units.some((u) => u.raised), !go, name);
  }
  for (const [id, key] of [['proving', 'champion'], ['clockwork', 'horse']]) {
    const s = game(['sporadia', id]), c = put(s, 0, 'caller', 4, 14), f = put(s, 1, key, 4, 9);
    mark(s, c, f); kill(f, 0); step(s);
    assert.ok(!s.units.some((u) => u.raised), key);
  }
});

test('Sporadia against itself: a marked unit still splits, its copies can be raised, and a raised copy stays a copy', () => {
  const s = game(['sporadia', 'sporadia']), c = put(s, 0, 'caller', 4, 14), f = put(s, 1, 'capling', 4, 9);
  mark(s, c, f); kill(f, 0); step(s);
  assert.equal(s.units.filter((u) => u.team === 1 && u.copy).length, 2);
  const copy = s.units.find((u) => u.copy);
  mark(s, c, copy); kill(copy, 0); step(s);
  const up = s.units.find((u) => u.raised);
  assert.equal(up.team, 0);
  near(up.hp, U.capling.hp * SHARE / 2, 'half of the copy');
  kill(up, 1); step(s);
  assert.ok(!s.units.some((u) => u.team === 0 && u.key === 'capling'));
});

test('cards say what Division and the Grave Caller do', () => {
  const s = game();
  assert.match(unitLine(U.caller, U), /dies within 3s, it comes back on your side with 50% of its HP/);
  assert.match(buildingCard(s, 0, 'capbed'), /Splits into two copies on its first death, each with 30%/);
  assert.doesNotMatch(buildingCard(s, 0, 'eldergrove'), /Splits/);
});

// ---------- value per gold ----------
const vs = { factionA: 'sporadia', factionB: 'proving' };
const score = (a, b, opts = {}) => matchup({ [a]: 1 }, { [b]: 1 }, { ...vs, ...opts });

test('the type table still decides: Line beats Ranged, Ranged beats casters and flyers; the soft front line fears other front lines, not casters', () => {
  for (const [a, b] of [['capling', 'archer'], ['slinger', 'adept'], ['slinger', 'skimmer']]) assert.ok(score(a, b).score > 0.2, `${a} against ${b}: ${score(a, b).score.toFixed(2)}`);
  assert.ok(score('capling', 'soldier').score < -0.2, `${score('capling', 'soldier').score.toFixed(2)}`);
  assert.ok(score('capling', 'adept').score > 0, `${score('capling', 'adept').score.toFixed(2)}`);
});

test('Division is worth something like a quarter to a half more gold, and a splash caster holds up far better against Caplings than one without splash', () => {
  const trait = S.trait, magus = FACTIONS.proving.units.magus, spread = magus.spread;
  // Sporadia's gold, as a multiple of the caster's, that breaks even
  const needs = () => breakEven({ magus: 1 }, { capling: 1 }, { factionA: 'proving', factionB: 'sporadia' });
  const splash = needs();
  let bare, single;
  try { delete S.trait; bare = needs(); } finally { S.trait = trait; }
  try { delete magus.spread; single = needs(); } finally { magus.spread = spread; }
  assert.ok(bare / splash > 1.1 && bare / splash < 1.6, `Division is worth x${(bare / splash).toFixed(2)}`);
  assert.ok(splash > 1.5 * single, `${splash.toFixed(2)} against splash, ${single.toFixed(2)} against none`);
});

test('the Drifter bursts once: it hurts flyers only, and drops two Cap Bed copies wherever it ends', () => {
  // over a ground army: flies to the back row, bursts, hurts nothing, and leaves two Capling copies there
  let s = game();
  let d = put(s, 0, 'drifter', 4, 12, { cd: 0 });
  const front = put(s, 1, 'soldier', 4, 10.5), back = put(s, 1, 'archer', 4, 8);
  const castle = s.buildings.find((b) => b.team === 1 && b.castle).hp;
  for (let i = 0; i < 8 / TICK && s.units.includes(d); i++) step(s); // until it bursts; its copies fight on after that
  assert.equal(s.units.includes(d), false, 'used itself up');
  assert.equal(front.hp, FACTIONS.proving.units.soldier.hp, 'the front line is not hurt');
  const copies = s.units.filter((u) => u.team === 0);
  assert.deepEqual(copies.map((u) => [u.key, u.copy]), [['capling', SHARE], ['capling', SHARE]]);
  assert.ok(copies.every((u) => !udef(s, u).fly && Math.abs(u.y - back.y) < 1.2), 'ground units, dropped by the back row');
  assert.equal(s.buildings.find((b) => b.team === 1 && b.castle).hp, castle);
  near(udef(s, copies[0]).hp, U.capling.hp * SHARE, 'copies at the Division share');

  // a flyer in sight comes first, and the burst hits every flyer around it, not the ground below
  s = game();
  d = put(s, 0, 'drifter', 4, 12, { cd: 0 });
  const a = put(s, 1, 'skimmer', 4, 9), b = put(s, 1, 'skimmer', 4.3, 9), under = put(s, 1, 'archer', 4, 9.2);
  put(s, 1, 'archer', 4, 11); // nearer, but not what it is for
  run(s, 6);
  assert.ok(a.hp < FACTIONS.proving.units.skimmer.hp && b.hp < FACTIONS.proving.units.skimmer.hp, 'both flyers hurt');
  assert.equal(under.hp, FACTIONS.proving.units.archer.hp, 'the unit below is not');
  assert.equal(s.units.filter((u) => u.team === 0 && u.key === 'capling' && u.copy).length, 2);

  // shot down before it bursts: the same two copies; the Storm Drifter leaves Bracket Brutes
  s = game();
  d = put(s, 0, 'stormcap', 4, 12);
  kill(d, 1); step(s);
  assert.deepEqual(s.units.filter((u) => u.team === 0).map((u) => [u.key, u.copy]), [['bracket', SHARE], ['bracket', SHARE]]);
  // and those copies die for good
  for (const u of s.units.filter((u) => u.team === 0)) kill(u, 1);
  step(s);
  assert.equal(s.units.filter((u) => u.team === 0).length, 0);
  assert.match(unitLine(U.drifter, U), /burst: that hurts flyers only.*drops two Capling copies/);
});
