// The computer opponent: that it buys sensibly, not how a particular match goes. How strong each level
// is, in detail: tools/ladder.mjs and tools/openings.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { FACTIONS } from '../src/factions/index.js';
import { TICK, FIELD, ECON } from '../src/rules.js';

const IDS = Object.keys(FACTIONS);
const game = (difficulty = 'hard', factions = ['proving', 'proving'], seed = 1) => newGame({ seed, difficulty, factions });
const mine = (s, team, key) => s.buildings.filter((b) => b.team === team && b.cx !== undefined && (!key || b.key === key));
// a finished building for nothing
function give(s, team, key, cx, cy) {
  const { gold, cheese } = s.players[team];
  Object.assign(s.players[team], { gold: 1e6, cheese: 1 });
  assert.equal(build(s, team, key, cx, cy), null, key);
  s.buildings.at(-1).progress = 1;
  Object.assign(s.players[team], { gold, cheese });
}
const think = (s, team, seconds) => { for (let i = 0; i < seconds / TICK; i++) stepOpponent(s, team, TICK); };

test('every level fields a mixed army, and Hard does not sit on its gold', () => {
  for (const level of ['easy', 'normal', 'hard']) for (const id of IDS) {
    const trained = {};
    let gold = 0, n = 0;
    for (const seed of [1, 2]) {
      const s = game(level, [id, id], seed);
      while (!s.over && s.t < 480) {
        stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s);
        if (s.t > 60) for (const p of s.players) { gold += p.gold; n++; }
      }
      for (const b of s.buildings) { const u = FACTIONS[id].buildings[b.key]?.unit; if (u) trained[u] = (trained[u] || 0) + 1; }
    }
    const counts = Object.values(trained), all = counts.reduce((a, b) => a + b, 0);
    assert.ok(counts.length >= 4 && Math.max(...counts) < 0.65 * all, `${level} ${id}: ${JSON.stringify(trained)}`);
    if (level === 'hard') assert.ok(gold / n < 200, `${id}: ${Math.round(gold / n)} gold on average`); // it saves for its legendary and for upgrades
  }
});

test('Easy keeps 200 gold back, Normal 75, Hard nothing', () => {
  const spends = (level, gold) => { const s = game(level); s.players[0].gold = gold; s.players[0].baseIncome = 0; think(s, 0, 10); return mine(s, 0).length > 0; };
  assert.deepEqual([['easy', 299], ['easy', 700], ['normal', 174], ['normal', 500], ['hard', 100]].map(([l, g]) => spends(l, g)), [false, true, false, true, true]);
});

test('harder levels win: Hard beats Easy whichever side it plays', () => {
  let won = 0;
  const seeds = [1, 2, 3];
  for (const seed of seeds) for (const seat of [0, 1]) {
    const s = game('hard', ['proving', 'proving'], seed);
    while (!s.over && s.t < 30 * 60) {
      for (const t of [0, 1]) { s.difficulty = t === seat ? 'hard' : 'easy'; stepOpponent(s, t, TICK); }
      step(s);
    }
    if (s.over?.winner === seat) won++;
  }
  assert.ok(won >= 5, `${won} of 6`);
});

test('Hard answers what it sees: casters or flyers against heavy front lines, Ranged against casters and flyers', () => {
  const roles = (foe) => {
    const s = game();
    for (let cx = 0; cx < 8; cx++) give(s, 1, foe, cx, 0);
    for (let i = 0; i < 6; i++) { s.players[0].gold = 700; think(s, 0, 2); }
    const n = {};
    for (const b of mine(s, 0)) { const r = FACTIONS.proving.units[FACTIONS.proving.buildings[b.key].unit]?.role; if (r) n[r] = (n[r] || 0) + 1; }
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
  };
  assert.ok(['caster', 'flyer'].includes(roles('barracks')), roles('barracks')); // melee cannot hit flyers
  assert.equal(roles('sanctum'), 'ranged');
  assert.equal(roles('aerie'), 'ranged');
});

test('Treasure Box: Normal buys one once it pays back soon, never before 3 unit buildings; Easy never does', () => {
  const rich = (level, n) => {
    const s = game(level);
    for (let i = 0; i < n; i++) give(s, 0, 'sanctum', i, 0);
    s.players[0].baseIncome = 80; // where one pays back soonest
    for (let i = 0; i < 20; i++) { s.players[0].gold = 675; think(s, 0, 4); if (mine(s, 0, 'box').length || n < 3) break; }
    return mine(s, 0, 'box').length;
  };
  assert.ok(ECON.startGold < FACTIONS.proving.buildings.box.cost.gold, 'not affordable at the start');
  assert.equal(rich('normal', 6), 1);
  assert.equal(rich('normal', 2), 0);
  assert.equal(rich('easy', 6), 0);
});

test('with a full grid and gold to spend it upgrades all the way to tier 3', () => {
  for (const f of Object.values(FACTIONS)) {
    // buildings that lead to a third tier
    const root = f.buildOrder.find((k) => f.buildings[f.buildings[k].upgrades?.[0]]?.upgrades);
    if (!root) continue;
    const top = f.buildings[f.buildings[root].upgrades[0]].upgrades[0], s = game('hard', [f.id, f.id]);
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 8; cx++) if (!(cy === 2 && (cx === 3 || cx === 4))) give(s, 0, root, cx, cy);
    s.players[0].gold = 1e5;
    for (let i = 0; i < 30 / TICK && !mine(s, 0, top).length; i++) { stepOpponent(s, 0, TICK); step(s); }
    assert.ok(mine(s, 0, top).length, `${f.id}: ${top}`);
  }
});

test('it strikes a crowd in its own half, and keeps the Strike for one', () => {
  for (const team of [0, 1]) {
    const at = team === 0 ? FIELD.h - 7 : 7;
    const crowd = (n, y) => { const s = game(); for (let i = 0; i < n; i++) s.units.push({ id: 5000 + i, team: 1 - team, key: 'veteran', x: 3.5 + (i % 4) * 0.3, y, hp: 625, cd: 9, target: 0, think: 9 }); think(s, team, 3); return s.players[team].strikes; };
    assert.equal(crowd(8, at), 0, 'used on eight Veterans');
    assert.equal(crowd(2, at), 1, 'kept with two');
    assert.equal(crowd(8, FIELD.h - at), 1, 'kept while they are on their own half');
  }
});

// A player should get to meet everything a faction has. Tier 3 and the box are bought too rarely to
// ask for here; the test above and the one for the box cover buying them.
test('over a few matches Hard builds every kind of unit building of every faction, flyers and the unique one included', () => {
  for (const f of Object.values(FACTIONS)) {
    const want = f.buildOrder.filter((k) => f.buildings[k].unit), seen = new Set();
    for (let seed = 1; seed <= 16 && !want.every((k) => seen.has(k)); seed++) {
      const s = game('hard', [f.id, IDS[seed % IDS.length]], seed);
      while (!s.over && s.t < 900) { stepOpponent(s, 0, TICK); stepOpponent(s, 1, TICK); step(s); for (const b of s.buildings) if (b.team === 0) seen.add(b.key); }
    }
    assert.deepEqual(want.filter((k) => !seen.has(k)), [], f.id);
  }
});

test('it saves for its legendary only with food, and builds one Strike Beacon after its Strike is spent', () => {
  const late = (change) => {
    const s = game();
    for (let i = 0; i < 8; i++) give(s, 0, ['barracks', 'range', 'sanctum'][i % 3], i, 0);
    change(s.players[0]);
    for (let i = 0; i < 12; i++) { s.players[0].gold = 1000; think(s, 0, 2); }
    return [mine(s, 0, 'arena').length, mine(s, 0, 'beacon').length];
  };
  assert.deepEqual(late(() => {}), [1, 0]);
  assert.deepEqual(late((p) => { p.cheese = 0; p.strikes = 0; }), [0, 1]);
});
