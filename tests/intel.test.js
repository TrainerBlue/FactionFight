import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, build, step } from '../src/sim/game.js';
import { armySummary, matchups } from '../src/sim/intel.js';
import { armyLine, armyHTML, armorText, unitLine } from '../src/ui/describe.js';
import { FACTIONS } from '../src/factions/index.js';
import { TICK } from '../src/rules.js';

// enemy (team 1): two Archers at 200 HP (Pierce attack, Medium armor) and a Skimmer at 100 HP
// (flying, Light armor, Pierce attack); 500 HP in all
function sample() {
  const s = newGame({ seed: 1 });
  const u = (id, key, hp) => ({ id, team: 1, key, x: 4, y: 5, hp, cd: 9, target: 0, think: 9 });
  s.units.push(u(1, 'archer', 200), u(2, 'archer', 200), u(3, 'skimmer', 100));
  s.units.push({ ...u(4, 'soldier', 300), team: 0 }); // your own units are not in the summary
  return s;
}

test('the enemy army summary: shares of HP by attack, armor and flying; types; finished trainers only', () => {
  const s = sample();
  s.players[1].gold = 1000;
  build(s, 1, 'barracks', 0, 0); build(s, 1, 'range', 1, 0);
  for (let i = 0; i < 4 / TICK; i++) step(s); // both finished (3 s); units may have moved, HP unchanged
  build(s, 1, 'barracks', 2, 0); // still being built: not listed
  const sum = armySummary(s, 0);
  assert.equal(sum.units, 3);
  assert.equal(sum.hp, 500);
  assert.deepEqual(sum.attack, { pierce: 1 });
  assert.ok(Math.abs(sum.armor.medium - 0.8) < 1e-9 && Math.abs(sum.armor.light - 0.2) < 1e-9);
  assert.ok(Math.abs(sum.flying - 0.2) < 1e-9);
  assert.deepEqual(sum.types, [{ name: 'Archer', n: 2 }, { name: 'Skimmer', n: 1 }]);
  assert.deepEqual(sum.trainers.map((t) => t.n).reduce((a, b) => a + b), 2);
});

test('armor matchups: weighted by HP, 0 against flyers a unit cannot hit, with armor amounts and resist', () => {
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

test('the dock text names the army and your best type matchups; an empty army says so', () => {
  const s = sample();
  const sum = armySummary(s, 0);
  assert.equal(armyLine(sum), 'Enemy army: 3 units, mostly Pierce attack and Medium armor.');
  const html = armyHTML(sum, matchups(s, 0, sum));
  assert.match(html, /Attack: Pierce 100%/);
  assert.match(html, /Armor: Medium 80%, Light 20%\. Flying: 20%/);
  assert.match(html, /hit them hardest: Veteran, Soldier\. That take the least from them: Champion, Veteran\./); // ties on attack go to the better armor
  s.units = s.units.slice(0, 1);
  const one = armySummary(s, 0);
  assert.equal(armyLine(one), 'Enemy army: 1 unit, mostly Pierce attack and Medium armor.');
  assert.match(armyHTML(one, []), /^<b>Enemy army<\/b>: 1 unit, 200 HP\./);
  s.units.push({ ...s.units[0], id: 7, key: 'adept' });
  s.units.push({ ...s.units[0], id: 8, key: 'adept', hp: 150 }, { ...s.units[0], id: 9, key: 'soldier', hp: 40 });
  assert.equal(armyLine(armySummary(s, 0)), 'Enemy army: 4 units, mostly Magic attack and Light armor.'); // 350 HP of 590
  s.units.length = 2;
  assert.deepEqual(armySummary(s, 0).types.map((t) => t.name), ['Adept', 'Archer'], 'as many of each: by name');
  const empty = armySummary(newGame({ seed: 2 }), 0);
  assert.equal(armyLine(empty), '');
  assert.match(armyHTML(empty, []), /no units on the field/);
});

test('unit cards show armor amounts and magic resist only where a unit has them', () => {
  const u = FACTIONS.proving.units;
  assert.equal(armorText(u.champion), 'Heavy armor 4, magic resist 25%');
  assert.equal(armorText(u.adept), 'Light armor, magic resist 15%');
  assert.equal(armorText(u.soldier), 'Heavy armor 2');
  assert.equal(armorText({ ...u.soldier, armorAmt: 0 }), 'Heavy armor');
  assert.ok(unitLine(u.champion).includes(`${u.champion.hp} HP · Heavy armor 4, magic resist 25% · Chaos ${u.champion.dmg}`));
});
