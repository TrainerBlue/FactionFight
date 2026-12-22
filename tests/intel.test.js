import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, build, step, upgrade } from '../src/sim/game.js';
import { armySummary, matchups } from '../src/sim/intel.js';
import { armyLine, armyHTML, armorText, unitLine } from '../src/ui/describe.js';
import { FACTIONS } from '../src/factions/index.js';
import { TICK } from '../src/rules.js';

// enemy (team 1): two Archeries with 200 gold in each (Archers: Pierce attack, Medium armor) and an
// Aerie with 100 (Skimmers: flying, Light armor, Pierce attack); 500 gold in all
function sample() {
  const s = newGame({ seed: 1 });
  s.players[1].gold = 5000; s.players[0].gold = 5000;
  const b = (key, cx, gold) => { assert.equal(build(s, 1, key, cx, 0), null); s.buildings.at(-1).invested.gold = gold; return s.buildings.at(-1); };
  b('range', 0, 200); b('range', 1, 200); b('aerie', 2, 100);
  build(s, 0, 'barracks', 0, 0); // your own buildings are not in the summary
  return s;
}

test('the enemy army summary is read off its unit buildings: shares of their gold by attack, armor and flying; what they train', () => {
  const s = sample();
  build(s, 1, 'box', 5, 0); // trains nothing: not counted (it cannot be built yet anyway)
  const sum = armySummary(s, 0);
  assert.equal(sum.buildings, 3);
  assert.deepEqual(sum.attack, { pierce: 1 });
  assert.ok(Math.abs(sum.armor.medium - 0.8) < 1e-9 && Math.abs(sum.armor.light - 0.2) < 1e-9);
  assert.ok(Math.abs(sum.flying - 0.2) < 1e-9);
  assert.deepEqual(sum.trains, [{ name: 'Archer', n: 2 }, { name: 'Skimmer', n: 1 }]);
  // units on the field change nothing
  s.units.push({ id: 900, team: 1, key: 'adept', x: 4, y: 5, hp: 5000, cd: 9, target: 0, think: 9 });
  assert.deepEqual(armySummary(s, 0).armor, sum.armor);
  // an upgrade under way counts as what it becomes
  const first = s.buildings.find((x) => x.team === 1 && x.key === 'range');
  for (let i = 0; i < 4 / TICK; i++) step(s);
  assert.equal(upgrade(s, 1, first.id, 'lodge'), null);
  assert.deepEqual(armySummary(s, 0).trains.map((t) => t.name), ['Archer', 'Marksman', 'Skimmer']);
});

test('armor matchups: weighted by the gold in the buildings, 0 against flyers a unit cannot hit, with armor amounts and resist', () => {
  const s = sample();
  const m = Object.fromEntries(matchups(s, 0, armySummary(s, 0)).map((x) => [x.key, x]));
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  // Archers have armor 1 (x 1/1.06 for all but Magic); the Soldier has armor 2 (x 1/1.12)
  // Soldier: Normal vs Medium 1.75 / 1.06 x 0.8, cannot hit the flyer; takes Pierce vs Heavy 0.7 / 1.12
  assert.ok(near(m.soldier.offence, 1.75 / 1.06 * 0.8) && near(m.soldier.defence, 0.7 / 1.12), JSON.stringify(m.soldier));
  // Adept: Magic ignores armor: vs Medium 0.7 x 0.8 + vs Light 1.0 x 0.2 (it can hit air); takes
  // Pierce vs Light 1.75 (its magic resist does not help against Pierce)
  assert.ok(near(m.adept.offence, 0.76) && near(m.adept.defence, 1.75), JSON.stringify(m.adept));
  // Catapult: Siege 0.5 / 1.06 vs the Archers, cannot hit air
  assert.ok(near(m.catapult.offence, 0.5 / 1.06 * 0.8), JSON.stringify(m.catapult));
});

test('the dock text names what the enemy trains and your best type matchups; no unit buildings says so', () => {
  const s = sample();
  const sum = armySummary(s, 0);
  assert.equal(armyLine(sum), 'Enemy trains mostly Pierce attack and Medium armor (3 unit buildings).');
  const html = armyHTML(sum, matchups(s, 0, sum));
  assert.match(html, /^<b>Enemy army<\/b>, from its 3 unit buildings\. Shares are of the gold in them\./);
  assert.match(html, /Attack: Pierce 100%/);
  assert.match(html, /Armor: Medium 80%, Light 20%\. Flying: 20%/);
  assert.match(html, /Trains \(buildings\): Archer 2, Skimmer 1\./);
  assert.match(html, /hit them hardest: Veteran, Soldier\. That take the least from them: Champion, Veteran\./); // ties on attack go to the better armor
  s.buildings = s.buildings.filter((b) => b.team !== 1 || b.castle || b.tower || b.key === 'aerie');
  assert.equal(armyLine(armySummary(s, 0)), 'Enemy trains mostly Pierce attack and Light armor (1 unit building).');
  const empty = armySummary(newGame({ seed: 2 }), 0);
  assert.equal(armyLine(empty), '');
  assert.equal(armyHTML(empty, []), '<b>Enemy army</b>: no unit buildings yet.');
});

test('unit cards show armor amounts and magic resist only where a unit has them', () => {
  const u = FACTIONS.proving.units;
  assert.equal(armorText(u.champion), 'Heavy armor 4, magic resist 25%');
  assert.equal(armorText(u.adept), 'Light armor, magic resist 15%');
  assert.equal(armorText(u.soldier), 'Heavy armor 2');
  assert.equal(armorText({ ...u.soldier, armorAmt: 0 }), 'Heavy armor');
  assert.ok(unitLine(u.champion).includes(`${u.champion.hp} HP · Heavy armor 4, magic resist 25% · Chaos ${u.champion.dmg}`));
});
