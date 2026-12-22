import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterTax, boxMultiplier, grossIncome, netIncome, incomeGain } from '../src/sim/economy.js';

test('tax bands match the genre rule (75 gross -> 67.5 net)', () => {
  assert.equal(afterTax(25), 25);
  assert.equal(afterTax(75), 67.5);
  assert.ok(Math.abs(afterTax(300) - (25 + 22.5 + 20 + 17.5 + 15 + 12.5 + 10 + 7.5 + 4 * 5)) < 1e-9);
});

test('box multiplier: +100%, then 15% less per box', () => {
  assert.equal(boxMultiplier(0), 0);
  assert.equal(boxMultiplier(1), 1);
  assert.ok(Math.abs(boxMultiplier(2) - 1.85) < 1e-9);
});

test('small and broken amounts are taxed too', () => {
  assert.equal(afterTax(0), 0);
  assert.equal(afterTax(0.5), 0.5);
  assert.ok(Math.abs(afterTax(25.5) - 25.45) < 1e-9);
});

test('a Treasure Box doubles what comes in before tax, and what the player is paid', () => {
  assert.equal(grossIncome({ baseIncome: 20, boxes: 0 }), 20);
  assert.equal(grossIncome({ baseIncome: 20, boxes: 1 }), 40);
  assert.equal(netIncome({ baseIncome: 20, boxes: 1 }), 25 + 15 * 0.9);
  assert.ok(Math.abs(netIncome({ baseIncome: 20, boxes: 2 }) - (25 + 22.5 + 7 * 0.8)) < 1e-9);
});

test('income from buildings', () => {
  assert.equal(incomeGain({ kind: 'trainer', cost: { gold: 100 } }), 2);
  assert.equal(incomeGain({ kind: 'econ', cost: { gold: 600 } }), 0, 'a Treasure Box only multiplies');
});
