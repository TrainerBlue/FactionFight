// Tidehunters (src/factions/tidehunters.js): Plunder, the Black Market, the Net Thrower, the Cutthroat
// and the harpoon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, build, buy, marketOffers, marketReadyIn, marketPrice, locked, isHidden, udef, armyPop, mitigation, evolved, strike } from '../src/sim/game.js';
import { buildingCard, unitLine } from '../src/ui/describe.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { FACTIONS } from '../src/factions/index.js';
import { checkFaction } from '../src/factions/check.js';
import { TICK, DAMAGE, TOWER, UNIT_CAP } from '../src/rules.js';

const T = FACTIONS.tide, U = T.units, M = T.buildings.market.market;
const game = (factions = ['tide', 'proving'], towers = false) => {
  const s = newGame({ seed: 5, factions });
  if (!towers) s.buildings = s.buildings.filter((b) => !b.tower);
  return s;
};
function put(s, team, key, x, y, extra = {}) {
  const u = { id: s.nextId++, team, key, x, y, hp: FACTIONS[extra.from ?? s.players[team].faction].units[key].hp, cd: 99, target: 0, think: 0, ...extra };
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
const taken = (by, d, dmg) => dmg * DAMAGE[by.atk][d.armor] * mitigation(d, by.atk);
// a finished market for team 0, behind three unit buildings
const withMarket = (s) => { for (let cx = 0; cx < 3; cx++) add(s, 0, 'deck', cx, 0); return add(s, 0, 'market', 0, 3); };

test('the faction file is sound; no flyer, and four unit types that hit flyers besides the legendary (decided)', () => {
  assert.deepEqual(checkFaction(T), []);
  assert.deepEqual(T.trait.plunder, { bounty: 1.5, income: 0.85, crew: true });
  const trained = Object.values(T.buildings).filter((b) => b.unit && !b.legendary).map((b) => U[b.unit]);
  assert.ok(trained.every((u) => !u.fly), 'no flyer');
  assert.deepEqual(Object.entries(U).filter(([, u]) => u.air).map(([k]) => k).sort(), ['gunner', 'harpooner', 'kraken', 'master', 'netter', 'stormcaller', 'tidecaller']);
  assert.ok(trained.every((u) => u.armor !== 'heavy' || u.role === 'siege'), 'no Heavy armor but the siege unit');
});

test('Plunder: half again the bounty for a unit killed, nothing extra for a building, and 15% less income from buildings', () => {
  const s = game();
  const before = s.players[0].baseIncome;
  add(s, 0, 'deck', 0, 0);
  s.buildings.at(-1).progress = 0.999; run(s, 0.2); // let it complete the normal way
  near(s.players[0].baseIncome - before, 100 * 0.02 * 0.85, 'income of a Crew Deck');
  const kill = (team, victimTeam, key) => {
    const g = game();
    const v = put(g, victimTeam, key, 4, 11.5); v.hp = 1;
    put(g, team, team === 0 ? 'deckhand' : 'soldier', 4, 11.2, { cd: 0 });
    const gold = g.players[team].gold;
    run(g, 2);
    assert.ok(!g.units.includes(v), 'dead');
    return g.players[team].gold - gold;
  };
  const tax = (g) => g; // income is far below the first tax band here, so bounty is paid in full
  near(tax(kill(0, 1, 'soldier')), FACTIONS.proving.units.soldier.bounty * 1.5, 'Tidehunters kill a Soldier');
  near(kill(1, 0, 'deckhand'), U.deckhand.bounty, 'a Deckhand killed pays the plain bounty');
  assert.match(T.blurb, /bounty/);
});

test('the market: locked until 3 unit buildings; sells what the enemy has a finished building for, not its legendary, at 5 times the bounty', () => {
  const s = game();
  s.players[0].gold = 1e6;
  assert.match(locked(s, 0, 'market'), /needs 3 finished unit buildings/);
  assert.deepEqual(marketOffers(s, 0), [], 'no market, nothing on offer');
  assert.equal(buy(s, 0, 'soldier'), 'no market');
  const mb = withMarket(s);
  assert.deepEqual(marketOffers(s, 0), [], 'the enemy trains nothing yet');
  add(s, 1, 'barracks', 0, 0); add(s, 1, 'arena', 1, 0);
  const unfinished = (s.players[1].gold = 1e6, build(s, 1, 'range', 2, 0), s.buildings.at(-1));
  assert.equal(unfinished.progress < 1, true);
  assert.deepEqual(marketOffers(s, 0).map((o) => o.key), ['soldier'], 'not the unfinished Archery, not the legendary');
  const [o] = marketOffers(s, 0), P = FACTIONS.proving.units;
  assert.equal(o.price, 5 * P.soldier.bounty); assert.equal(o.price, marketPrice(M, P.soldier));
  assert.equal(o.wait, Math.max(M.min, M.cooldown * P.soldier.pop));
  assert.equal(buy(s, 0, 'archer'), 'not on offer');
  // buying: gold, the unit, the timer
  s.players[0].gold = o.price + 3;
  const income = s.players[0].baseIncome;
  assert.equal(buy(s, 0, 'soldier'), null);
  const u = s.units.at(-1);
  assert.deepEqual([u.team, u.key, u.from, u.bought, u.hp], [0, 'soldier', 'proving', true, P.soldier.hp]);
  assert.equal(udef(s, u), P.soldier, 'it is the enemy\'s unit type');
  assert.ok(Math.abs(u.x - mb.x) < 0.3 && Math.abs(u.y - mb.y) < 0.6, 'it appears at the market');
  near(s.players[0].gold, 3, 'paid');
  assert.equal(s.players[0].baseIncome, income, 'market gold raises no income');
  assert.equal(marketReadyIn(s, 0), o.wait);
  s.players[0].gold = 1e6;
  assert.equal(buy(s, 0, 'soldier'), 'the market is closed for a moment');
  run(s, o.wait + 0.1);
  assert.equal(marketReadyIn(s, 0), 0);
  s.players[0].gold = 1;
  assert.equal(buy(s, 0, 'soldier'), 'not enough resources');
  s.players[0].gold = 1e6;
  for (let i = 0; armyPop(s, 0) < UNIT_CAP; i++) put(s, 0, 'bosun', 1 + (i % 6), 3);
  assert.equal(buy(s, 0, 'soldier'), 'no room under the army cap');
  // a market that is destroyed sells nothing
  s.units = s.units.filter((x) => x.team !== 0);
  mb.hp = 0;
  assert.deepEqual(marketOffers(s, 0), []);
});

test('a bought unit keeps its faction\'s trait: a Capling splits, a machine repairs from a bought machine\'s scrap, bought animals evolve by what kills them', () => {
  // Sporadia: splits into two copies of its own kind
  const s = game(['tide', 'sporadia']);
  withMarket(s); add(s, 1, 'capbed', 0, 0);
  assert.equal(buy(s, 0, 'capling'), null);
  const cap = s.units.at(-1);
  cap.x = 4; cap.y = 11.5; cap.hp = 1; cap.cd = 99;
  put(s, 1, 'capling', 4, 11.2, { cd: 0 });
  run(s, 1.5);
  const copies = s.units.filter((x) => x.team === 0 && x.key === 'capling' && x.copy);
  assert.equal(copies.length, 2, 'two copies');
  assert.ok(copies.every((c) => c.from === 'sporadia' && c.bought && c.copy === FACTIONS.sporadia.trait.division.share));
  // a Deckhand of their own does not split
  const d = put(s, 0, 'deckhand', 2, 11.5); d.hp = 1;
  put(s, 1, 'capling', 2, 11.2, { cd: 0 });
  run(s, 1.5);
  assert.ok(!s.units.includes(d) && !s.units.some((x) => x.team === 0 && x.key === 'deckhand' && x.copy), 'gone, no copies');
  // Clockwork: scrap of a bought machine repairs a bought machine, not a Deckhand
  const c = game(['tide', 'clockwork']);
  const dead = put(c, 0, 'guard', 4, 11.5, { from: 'clockwork', bought: true }); dead.hp = 1;
  const hurt = put(c, 0, 'guard', 4.3, 11.5, { from: 'clockwork', bought: true }); hurt.hp -= 100;
  const hand = put(c, 0, 'deckhand', 3.7, 11.5); hand.hp -= 100;
  const killer = put(c, 1, 'guard', 4, 11.2, { cd: 0 });
  const hold = [hurt, hand].map((u) => { const { x, y } = u; return () => { u.x = x; u.y = y; u.cd = 99; }; });
  for (let i = 0; i < 2 / TICK; i++) { hold.forEach((f) => f()); if (!c.units.includes(dead)) killer.cd = 99; step(c); }
  assert.ok(!c.units.includes(dead));
  assert.ok(hurt.hp > FACTIONS.clockwork.units.guard.hp - 100, 'the bought machine repaired');
  assert.ok(hand.hp <= U.deckhand.hp - 100, 'the Deckhand did not');
  // Animal Kingdom: the bought animals are a herd of their own. What the enemy's herd evolved to (against
  // the buyer's attacks) is not handed on; what kills bought animals is counted, and the next one wears the armor against it
  const a = game(['tide', 'animal']);
  withMarket(a); add(a, 1, 'wallow', 0, 0);
  a.players[1].evo = { since: 0, deaths: {}, atk: 'pierce' };
  assert.equal(buy(a, 0, 'tapir'), null);
  const first = a.units.at(-1);
  assert.equal(first.evo, undefined, 'nothing has killed a bought animal yet');
  first.x = 4; first.y = 11.5; first.hp = 1; first.cd = 99;
  const own = put(a, 0, 'deckhand', 2, 11.5); own.hp = 1;
  put(a, 1, 'tapir', 4, 11.2, { cd: 0 }); put(a, 1, 'tapir', 2, 11.2, { cd: 0 });
  run(a, 2);
  assert.ok(!a.units.includes(first) && !a.units.includes(own));
  assert.deepEqual(a.players[0].evo.deaths, { normal: 1 }, 'the bought Tapir counts, the Deckhand does not');
  a.players[0].evo.since = FACTIONS.animal.trait.evolution.every - 0.05; a.players[0].marketAt = 0;
  run(a, 0.2);
  assert.deepEqual(evolved(a, 0), { atk: 'normal', armor: 'light' });
  assert.equal(buy(a, 0, 'tapir'), null);
  assert.deepEqual(a.units.at(-1).evo, evolved(a, 0));
  // against anyone else Tidehunters have no such state
  const p2 = game(['tide', 'proving']); run(p2, 1);
  assert.equal(p2.players[0].evo, undefined); assert.equal(evolved(p2, 0), null);
});

test('the Net Thrower does its damage to flyers and a quarter of it to everything else', () => {
  assert.equal(U.netter.groundShare, 0.25);
  const P = FACTIONS.proving.units;
  for (const [key, share] of [['skimmer', 1], ['soldier', 0.25]]) {
    const s = game();
    const t = put(s, 1, key, 4, 11.5 - 1.6), hp = t.hp;
    put(s, 0, 'netter', 4, 11.5, { cd: 0, target: t.id });
    const hold = (() => { const { x, y } = t; return () => { t.x = x; t.y = y; t.cd = 99; }; })();
    for (let i = 0; i < 1.2 / TICK; i++) { hold(); step(s); }
    near(hp - t.hp, taken(U.netter, P[key], U.netter.dmg) * share, key);
  }
  assert.match(unitLine(U.netter, U), /everything else takes 25% of its damage/);
});

test('the Cutthroat is hidden until its first attack, which is an ambush, then seen for good; it ignores the front line; a tower sees it within its range', () => {
  assert.deepEqual(U.cutthroat.hide, { reveal: 'first', passUnder: true, ambush: 3 });
  assert.equal(U.cutthroat.hunt, 'backrow-only');
  { // the ambush: 3 times the damage once, the plain damage after; a Soldier next to it is left alone
    const g = game(), M = FACTIONS.proving.units.marksman;
    const c = put(g, 0, 'cutthroat', 4, 11.5, { concealed: true, cd: 0 });
    const soldier = put(g, 1, 'soldier', 4.5, 11.5), mark = put(g, 1, 'marksman', 4, 11.0);
    const hold = () => { for (const e of [soldier, mark]) e.cd = 99; mark.x = 4; mark.y = 11.0; soldier.x = 4.5; soldier.y = 11.5; c.x = 4; c.y = 11.5; };
    hold(); step(g);
    near(M.hp - mark.hp, taken(U.cutthroat, M, U.cutthroat.dmg * 3), 'the first strike');
    assert.equal(c.concealed, false);
    const hp = mark.hp;
    for (let i = 0; i < 1.05 / TICK; i++) { hold(); step(g); }
    near(hp - mark.hp, taken(U.cutthroat, M, U.cutthroat.dmg), 'the second');
    assert.equal(soldier.hp, FACTIONS.proving.units.soldier.hp, 'the front line is ignored');
    assert.match(unitLine(U.cutthroat, U), /Ambush: its first attack from hiding deals 3 times the damage/);
  }
  const s = game();
  const c = put(s, 0, 'cutthroat', 4, 11.5, { concealed: true, cd: 0 });
  const archer = put(s, 1, 'archer', 4, 9.5);
  assert.equal(isHidden(s, 1, c), true);
  for (let i = 0; i < 6 / TICK && c.concealed; i++) { archer.cd = 99; step(s); }
  assert.equal(c.concealed, false, 'its first attack shows it');
  assert.ok(archer.hp < FACTIONS.proving.units.archer.hp, 'it went for the back row and hit');
  run(s, 3);
  assert.equal(isHidden(s, 1, c), false, 'and it stays seen');
  // towers
  const t = game(['tide', 'proving'], true);
  const tower = t.buildings.find((b) => b.tower && b.team === 1);
  const far = put(t, 0, 'cutthroat', tower.x, tower.y + TOWER.range + 0.6, { concealed: true });
  const close = put(t, 0, 'cutthroat', tower.x + 1, tower.y + 1, { concealed: true });
  assert.equal(isHidden(t, 1, far), true);
  assert.equal(isHidden(t, 1, close), false);
  // a Strike hits a hidden unit all the same
  assert.equal(TOWER.detect, TOWER.range);
});

test('a harpoon pulls its target toward the thrower, but not Heavy armor (decided)', () => {
  assert.ok(U.harpooner.shove < 0 && U.master.shove < 0);
  const pulled = (key) => {
    const s = game();
    const t = put(s, 1, key, 4, 9.6), hp = t.hp;
    put(s, 0, 'harpooner', 4, 11.5, { cd: 0, target: t.id });
    let dashed = false;
    for (let i = 0; i < 1.5 / TICK; i++) { t.cd = 99; step(s); dashed ||= !!t.dash; }
    assert.ok(t.hp < hp, `${key} was hit`);
    return dashed;
  };
  assert.equal(pulled('archer'), true, 'an Archer (Medium) is pulled in');
  assert.equal(pulled('soldier'), false, 'a Soldier (Heavy) is not');
});

test('the market card says what it does; the computer builds a market and buys there', () => {
  const s = newGame({ seed: 8, factions: ['tide', 'proving'], difficulty: 'hard' });
  const card = buildingCard(s, 0, 'market').replace(/<[^>]+>/g, ' ');
  assert.match(card, /5 times their bounty/); assert.match(card, /keeps its own faction's trait/); assert.match(card, /raises no income/);
  // over a few matches: it builds one, and units it bought walk the field
  let markets = 0, bought = 0;
  for (const seed of [8, 9, 10]) {
    const g = newGame({ seed, factions: ['tide', 'proving'], difficulty: 'hard' });
    let market = false, units = 0;
    while (!g.over && g.t < 14 * 60) {
      stepOpponent(g, 0, TICK); stepOpponent(g, 1, TICK); step(g);
      market ||= g.buildings.some((x) => x.key === 'market' && x.team === 0 && x.progress >= 1);
      units = Math.max(units, g.units.filter((u) => u.bought).length);
    }
    markets += market; bought += units > 0;
  }
  assert.ok(markets >= 2, `a market in ${markets} of 3 matches`);
  assert.ok(bought >= 1, `bought units in ${bought} of 3 matches`);
});

test('Plunder: when Tidehunters destroy a finished building that trains a unit, one of that unit joins them where it stood', () => {
  const s = game(['tide', 'proving']);
  const fall = (key, extra = {}) => { const b = add(s, 1, 'barracks', 2, 1); Object.assign(b, { key, hp: 0, killedBy: 1 }, extra); const n = s.units.length; step(s); return s.units.slice(n).filter((u) => u.team === 0); };
  const got = fall('barracks');
  assert.equal(got.length, 1);
  assert.equal(got[0].key, 'soldier'); assert.equal(got[0].from, 'proving'); assert.ok(got[0].bought);
  assert.equal(got[0].hp, FACTIONS.proving.units.soldier.hp);
  assert.equal(fall('hall')[0].key, 'veteran', 'what the building trained when it fell');
  assert.equal(fall('arena').length, 0, 'not a legendary');
  assert.equal(fall('barracks', { progress: 0.5 }).length, 0, 'not an unfinished building');
  assert.equal(fall('barracks', { killedBy: 0 }).length, 0, 'not one that burned down');
  for (let i = 0; i < 120; i++) put(s, 0, 'deckhand', 1 + (i % 6), 18);
  assert.equal(fall('barracks').length, 0, 'no room under the army cap');
  // nobody else gets one
  const p = game(['proving', 'tide']), b = add(p, 1, 'deck', 2, 1); b.hp = 0; b.killedBy = 1;
  const n = p.units.length; step(p);
  assert.equal(p.units.length, n);
});
