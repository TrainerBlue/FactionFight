import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterTax, boxMultiplier, incomeGain, lumberGain } from '../src/sim/economy.js';

test('tax bands match the genre rule (75 gross -> 67.5 net)', () => {
  assert.equal(afterTax(25), 25);
  assert.equal(afterTax(75), 67.5);
  assert.ok(Math.abs(afterTax(300) - (25 + 22.5 + 20 + 17.5 + 15 + 12.5 + 10 + 7.5 + 4 * 5)) < 1e-9);
});

test('box multiplier: +25%, then 15% less per box', () => {
  assert.equal(boxMultiplier(0), 0);
  assert.equal(boxMultiplier(1), 0.25);
  assert.ok(Math.abs(boxMultiplier(2) - 0.4625) < 1e-9);
});

test('income and lumber from buildings', () => {
  assert.equal(incomeGain({ kind: 'trainer', cost: { gold: 100 } }), 2);
  assert.equal(lumberGain({ kind: 'trainer', cost: { gold: 100 } }), 100);
  assert.equal(lumberGain({ kind: 'tower', cost: { gold: 120, lumber: 250 } }), 0);
});
