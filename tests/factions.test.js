// What must hold for every faction. Everything here loops over the factions in the game, so a new one
// is checked without anybody adding it. Its own mechanics have a file of their own (tests/clockwork.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, upgrade, udef, armyPop, mitigation, inBackRow, canHitType } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, TOWER, UNIT_CAP, EVASION_PRICE, DAMAGE } from '../src/rules.js';
import { popFor, matchup, typeBlind, evasionOf } from '../tools/battle.js';

const ALL = Object.values(FACTIONS), REAL = ALL.filter((f) => !f.placeholder), P = FACTIONS.proving;
const trained = (f) => new Set(Object.values(f.buildings).map((b) => b.unit).filter(Boolean));

test('data: every field is one the game reads, with a value it understands', () => {
  for (const f of ALL) assert.deepEqual(checkFaction(f), [], f.id);
});

test('roster (decided): 12 unit types (a market counts as one) from 15 buildings (10 to place and 5 upgrades, or 11 and 4; with a market 11 and 3), a trait, and at most 2 roles with another armor type', () => {
  assert.ok(REAL.length >= 2);
  const usual = Object.fromEntries(Object.values(P.units).map((u) => [u.role, u.armor]));
  for (const f of REAL) {
    const ups = Object.values(f.buildings).filter((b) => b.upgradeOnly).length;
    const market = Object.values(f.buildings).filter((b) => b.market).length; // sells unit types instead of training one
    assert.ok(f.buildOrder.length + ups === 15 - market && [10, 11].includes(f.buildOrder.length), `${f.id}: ${f.buildOrder.length} to place, ${ups} upgrades`);
    assert.equal(new Set(Object.values(f.buildings).map((b) => b.unit).filter(Boolean)).size + market, 12, `${f.id}: every faction trains the same number of unit types`);
    assert.deepEqual([...f.buildOrder].sort(), Object.keys(f.buildings).filter((k) => !f.buildings[k].upgradeOnly).sort(), `${f.id}: all can be placed`);
    assert.ok(f.trait, f.id);
    const changed = new Set(Object.values(f.units).filter((u) => usual[u.role] && u.armor !== usual[u.role]).map((u) => u.role));
    assert.ok(changed.size <= 2, `${f.id}: ${[...changed]}`);
  }
});

test('prices (decided): the first upgrade costs twice its building, the second four times', () => {
  for (const f of ALL) for (const k of f.buildOrder) {
    let d = f.buildings[k];
    const base = d.cost.gold;
    for (let by = 2; d.upgrades; by *= 2) { d = f.buildings[d.upgrades[0]]; assert.equal(d.cost.gold, by * base, `${f.id} ${d.name}`); }
  }
});

test('army cap (decided): every unit takes room by its price, a quarter more with an ability, to the nearest half', () => {
  for (const f of ALL) for (const k of trained(f)) assert.equal(f.units[k].pop, popFor(f, k), `${f.id} ${k}`);
});

test('only the Sniper outranges the towers (decided: their armor resists its Pierce); siege has to come under fire', () => {
  for (const f of ALL) for (const [k, u] of Object.entries(f.units)) assert.equal(u.range < TOWER.range, !(f.id === 'clockwork' && k === 'sniper'), `${f.id} ${k}: range ${u.range}`);
  assert.ok(DAMAGE[FACTIONS.clockwork.units.sniper.atk].fortified < 0.5 && !FACTIONS.clockwork.units.sniper.air);
});

test('every building can be built, every upgrade bought, and what each trains marches and fights', () => {
  for (const f of ALL) for (const key of f.buildOrder) {
    const s = newGame({ seed: 1, factions: [f.id, f.id] });
    s.buildings = s.buildings.filter((b) => !b.tower);
    s.players[0].gold = 1e6;
    if (f.buildings[key].box || f.buildings[key].market) for (let cx = 0; cx < 3; cx++) { build(s, 0, f.buildOrder[0], cx, 0); s.buildings.at(-1).progress = 1; }
    assert.equal(build(s, 0, key, 5, 1), null, `${f.id} ${key}`);
    const b = s.buildings.at(-1);
    for (let i = 0; i < 10 / TICK && b.progress < 1; i++) step(s);
    assert.equal(b.progress, 1, `${f.id} ${key} finished`);
    for (let d = f.buildings[key]; d; d = f.buildings[d.upgrades?.[0]]) {
      if (b.key !== key || d !== f.buildings[key]) {
        const next = Object.keys(f.buildings).find((k) => f.buildings[k] === d);
        assert.equal(upgrade(s, 0, b.id, next), null, `${f.id} ${next}`);
        while (b.upgrading) step(s);
        assert.equal(b.key, next);
      }
      if (!d.unit) break;
      // sent straight at an enemy building in the lane: it must reach and damage it (or open there)
      s.units = []; s.shots = []; s.clouds = []; b.spawnT = 0;
      const wall = { id: s.nextId++, team: 1, key: f.buildOrder[0], cx: 0, cy: 0, x: 4, y: 11, hp: 1e6, max: 1e6, progress: 1, spawnT: 1e6, invested: { gold: 1 } };
      s.buildings = s.buildings.filter((x) => x.castle || x === b || x.team === 0); s.buildings.push(wall);
      step(s);
      const u = s.units.find((x) => x.team === 0 && x.key === d.unit);
      assert.ok(u, `${f.id} ${d.name} trains ${d.unit}`);
      const from = u.y;
      for (let i = 0; i < 30 / TICK && wall.hp >= 1e6; i++) { b.spawnT = 99; step(s); }
      assert.ok(u.y < from - 1, `${f.id} ${d.unit} marches`);
      assert.ok(wall.hp < 1e6, `${f.id} ${d.unit} does damage`);
    }
  }
});

test('a legendary trains one unit at a time: its timer starts again, in full, when that one dies', () => {
  for (const f of ALL) {
    const [hall, d] = Object.entries(f.buildings).find(([, b]) => b.legendary), every = d.every;
    const s = newGame({ seed: 5, factions: [f.id, f.id] });
    s.buildings = s.buildings.filter((b) => !b.tower);
    s.players[0].gold = 1e4;
    build(s, 0, hall, 0, 3);
    const mine = () => s.units.filter((u) => u.key === d.unit && u.team === 0);
    const b = s.buildings.at(-1);
    // nobody else on the field holds it up: an enemy of the same kind, and another unit of one's own
    for (const [i, u] of [{ team: 1, key: d.unit }, { team: 0, key: f.buildings[f.buildOrder[0]].unit }].entries()) s.units.push({ id: 9900 + i, x: 1, y: i ? 21 : 1, hp: 1e9, cd: 1e9, target: 0, think: 1e9, ...u });
    const wait = (t) => { for (let i = 0; i < Math.round(t / TICK); i++) { for (const u of mine()) { u.hp = 1e6; u.x = 4; u.y = 20; } step(s); } };
    wait(every + 12);
    assert.equal(mine().length, 1, `${f.id}: the first`);
    wait(2 * every);
    assert.equal(mine().length, 1, `${f.id}: no second while it lives`);
    const hero = mine()[0];
    hero.hp = 0; step(s);
    assert.equal(mine().length, 0);
    wait(every - 2);
    assert.equal(mine().length, 0, `${f.id}: a full wait after its death`);
    wait(8); // spawn timers grow a little over the match
    assert.equal(mine().length, 1, `${f.id}: the next`);
    assert.ok(b.spawnT > 0);
  }
});

const play = (s, until) => { while (!s.over && s.t < until) { stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s); } };

test('a match saved and restored midway plays on exactly the same', () => {
  for (const f of ALL) {
    const s = newGame({ seed: 4, factions: [f.id, 'clockwork'], difficulty: 'hard' });
    play(s, 330);
    assert.ok(s.units.length && !s.over);
    const copy = JSON.parse(JSON.stringify(s));
    play(copy, 480); play(s, 480);
    assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(s)), f.id);
  }
});

test('whole matches, every faction against every other: they end, and nothing impossible happens on the way', () => {
  ALL.forEach((a, i) => ALL.slice(i).forEach((b, j) => {
    const s = newGame({ seed: 20 + 3 * i + j, factions: [a.id, b.id], difficulty: ['easy', 'normal', 'hard'][(i + j) % 3] }), name = `${a.id} against ${b.id}`;
    while (!s.over && s.t < 40 * 60) {
      stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s);
      for (const t of [0, 1]) {
        const p = s.players[t];
        assert.ok(p.gold >= 0 && p.cheese >= 0 && p.strikes >= 0, `${name}: nothing below zero at ${s.t}`);
        assert.equal(p.baseIncome, Math.round(p.baseIncome * 100) / 100, `${name}: income stays exact`); // float drift once showed 10 as 9
        assert.ok(armyPop(s, t) <= UNIT_CAP + 1e-9, `${name}: over the army cap at ${s.t}`);
      }
      for (const u of s.units) if (!(u.hp > 0 && u.hp <= (u.max ?? udef(s, u).hp) + 1e-6 && Number.isFinite(u.x + u.y))) assert.fail(`${name}: ${JSON.stringify(u)}`);
    }
    assert.ok(s.over, `${name} ends`);
  }));
});

// ---------- value per gold ----------
// The gold each unit needs, as a multiple of the average of Proving Grounds' tier 1, with the type
// table and the trait off. Proving Grounds itself: tests/balance.test.js. [lowest, highest]: above 1
// is what the trait costs. Flyers and hidden units pay for not being hit on top (decided).
const CUT = { clockwork: [1, 1.35], sporadia: [1.15, 1.6], animal: [1.05, 1.5], tide: [1, 1.3] };
// Worth more than their price in an open fight, on purpose: at that price no Animal Kingdom plan beat
// Clockwork's front-line rushes, because its only Magic has to stand in the front row (README, Tuning notes).
// The Sniper the other way: worth less than its price one against one, because reach beyond everything
// else counts for more in an army. At its open-fight price, Snipers alone won 94-100% against every plan.
// The Tidehunters' casters do not pay for Plunder: they are the faction's only Magic against Heavy armor, and
// cut by 8% nothing it had beat Clockwork's Rail Guns.
// The Master Harpooner is weaker than its price in an open fight, where its pull counts for little: at 8%
// weaker, upgrading the first Harpoon Rack at once had only thin answers from Animal Kingdom.
const OWN = { animal: { skunk: [0.6, 1], badger: [0.6, 1] }, clockwork: { sniper: [1.3, 2.6] }, tide: { master: [1.1, 1.7], tidecaller: [0.9, 1.2], stormcaller: [0.9, 1.2] } };
test('value per gold: with type table and trait off, each faction pays for its trait on every unit, and flyers pay for flying', () => {
  for (const f of REAL) {
    const all = CUT[f.id] ?? assert.fail(`${f.id}: say here what its trait costs`), { trait } = f;
    delete f.trait;
    try {
      typeBlind(() => {
        for (const k of trained(f)) {
          const u = f.units[k], [lo, hi] = OWN[f.id]?.[k] ?? all;
          if (u.spill || u.brood || u.leaves || u.groundShare != null || u.hunt === 'backrow-only' || ['siege'].includes(u.role) || Object.values(f.buildings).find((b) => b.unit === k).legendary) continue; // not worth its price in an open fight, on purpose
          // a cloud is worth more against many small units and less against a few big ones: measured against both
          const foes = u.fly ? ['archer', 'adept'] : u.cloud ? ['soldier', 'archer', 'adept', 'veteran', 'marksman', 'magus'] : ['soldier', 'archer', 'adept'], by = evasionOf(u);
          const mean = (ratio) => foes.reduce((n, b) => n + matchup({ [k]: 1 }, { [b]: 1 }, { factionA: f.id, factionB: 'proving', ratio, seeds: 2 }).score, 0) / foes.length;
          const low = mean(lo * by * 0.93), high = mean(hi * by);
          assert.ok(low < 0 && high > 0, `${f.id} ${k}: worth its price outside ${lo}x-${hi}x (${low.toFixed(2)}, ${high.toFixed(2)})`);
        }
      });
    } finally { f.trait = trait; }
  }
});

test('a legendary unit is clearly worth more than its price, because only one can be alive', () => {
  typeBlind(() => {
    for (const f of ALL) {
      const hero = Object.values(f.buildings).find((b) => b.legendary).unit;
      for (const k of ['soldier', 'archer', 'adept']) {
        const { score } = matchup({ [hero]: 1 }, { [k]: 1 }, { factionA: f.id, factionB: 'proving' });
        assert.ok(score > 0.3, `${hero} against ${k}: ${score.toFixed(2)}`);
      }
    }
  });
});

test('flying and hiding cost a quarter more (decided)', () => {
  assert.equal(EVASION_PRICE, 1.25);
  assert.equal(evasionOf({ fly: true }), 1.25); assert.equal(evasionOf({ hide: { reveal: 'attack' } }), 1.25); assert.equal(evasionOf({}), 1);
});

// Decided: no unit kills another of its own tier or a higher one in a single hit, unless it blows up doing
// so. A tier 3 unit killing a tier 1 unit in one hit is scale, not burst; legendaries are left out.
test('no unit kills a unit of its own tier or above in one hit, unless it blows up', () => {
  const tier = (f, key) => { let n = 1, b = Object.entries(f.buildings).find(([, x]) => x.unit === key)?.[0]; for (let p; b && (p = Object.entries(f.buildings).find(([, x]) => x.upgrades?.includes(b))); b = p[0]) n++; return n; };
  const legendary = (f, key) => Object.values(f.buildings).some((b) => b.unit === key && b.legendary);
  for (const fa of REAL) for (const ka of trained(fa)) {
    const a = fa.units[ka];
    if (!a.dmg || a.burst || a.selfDestruct || legendary(fa, ka)) continue;
    for (const fb of REAL) for (const kb of trained(fb)) {
      const b = fb.units[kb];
      if (legendary(fb, kb) || tier(fa, ka) > tier(fb, kb) || !canHitType(a, !!b.fly)) continue;
      if (a.hunt === 'backrow-only' && !inBackRow(b)) continue;
      const hit = a.dmg * (a.hide?.ambush ?? 1) * DAMAGE[a.atk][b.armor] * mitigation(b, a.atk) * (b.fly ? 1 : a.groundShare ?? 1);
      assert.ok(hit < b.hp, `${fa.id} ${ka} kills ${fb.id} ${kb} in one hit (${hit.toFixed(0)} of ${b.hp})`);
    }
  }
});
