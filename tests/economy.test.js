import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterTax, boxMultiplier, incomeGain } from '../src/sim/economy.js';

test('tax bands match the genre rule (75 gross -> 67.5 net)', () => {
  assert.equal(afterTax(25), 25);
  assert.equal(afterTax(75), 67.5);
  assert.ok(Math.abs(afterTax(300) - (25 + 22.5 + 20 + 17.5 + 15 + 12.5 + 10 + 7.5 + 4 * 5)) < 1e-9);
});

test('box multiplier: +125%, then 15% less per box', () => {
  assert.equal(boxMultiplier(0), 0);
  assert.equal(boxMultiplier(1), 1.25);
  assert.ok(Math.abs(boxMultiplier(2) - 2.3125) < 1e-9);
});

test('income from buildings', () => {
  assert.equal(incomeGain({ kind: 'trainer', cost: { gold: 100 } }), 2);
  assert.equal(incomeGain({ kind: 'econ', cost: { gold: 600 } }), 0, 'a Treasure Box only multiplies');
});
