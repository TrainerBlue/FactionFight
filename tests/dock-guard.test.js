import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDockGuard, HOLD_MS, SETTLE_MS } from '../src/ui/dock-guard.js';

test('a plain tap runs; a tap right after its slot changed is held back', () => {
  const g = createDockGuard();
  g.show(['strike', 'speed'], 0);
  g.press(1, 0, 1000);
  assert.equal(g.click(0, 1050), 'run');
  g.show(['fire', 'cancel'], 1100); // slot 0 changed under the next tap
  g.press(1, 0, 1200);
  assert.equal(g.click(0, 1250), 'settling');
  g.press(1, 0, 1100 + SETTLE_MS);
  assert.equal(g.click(0, 1100 + SETTLE_MS + 30), 'run');
});

test('a field tap (exempt) makes the next dock change count as expected', () => {
  const g = createDockGuard();
  g.show(['strike', 'speed'], 0);
  g.exempt(5000);
  g.show(['barracks', 'range'], 5000);
  assert.equal(g.click(0, 5050), 'run');
  // changes long after the exempt moment are guarded again
  g.show(['hall', 'range'], 9000);
  assert.equal(g.click(0, 9050), 'settling');
});

test('the dock is held while a finger is down, up to the hold limit', () => {
  const g = createDockGuard();
  g.show(['a'], 0);
  assert.equal(g.held(10), false);
  g.press(7, 0, 100);
  assert.equal(g.held(100 + HOLD_MS - 1), true);
  assert.equal(g.held(100 + HOLD_MS), false);
  g.release(7);
  assert.equal(g.held(200), false);
});

test('a press never runs an action it did not start on', () => {
  const g = createDockGuard();
  g.show(['cancel-build', 'close'], 0);
  g.press(1, 0, 1000);
  // held past the limit, so the dock was allowed to change under the finger
  g.show(['upgrade', 'close'], 1000 + HOLD_MS + 10);
  assert.equal(g.click(0, 1000 + HOLD_MS + 2000), 'changed');
});

test('a late release timer from an earlier press does not release a newer press with the same pointer id', () => {
  // The bug fixed in 7f03814: a mouse reuses pointer id 1; the 500 ms timer of the first press
  // released the second press, so the dock changed under a held button.
  const g = createDockGuard();
  g.show(['cancel-upgrade', 'close'], 0);
  const first = g.press(1, 0, 1000);
  assert.equal(g.click(0, 1080), 'run'); // the click ends the first press
  const second = g.press(1, 0, 1200);
  assert.equal(g.release(1, first), false, 'stale timer ignored');
  assert.equal(g.held(1600), true);
  assert.equal(g.release(1, second), true);
  assert.equal(g.held(1600), false);
});

test('a click ends only the press that started on that slot; keyboard clicks have no press', () => {
  const g = createDockGuard();
  g.show(['a', 'b'], 0);
  g.press(1, 0, 1000);
  g.press(2, 1, 1000);
  assert.equal(g.click(1, 1100), 'run');
  assert.ok(g.pressOf(1) && !g.pressOf(2));
  assert.equal(g.click(0, 1200), 'run');
  assert.equal(g.click(1, 1300), 'run', 'Enter or Space on a focused button');
  g.press(3, -1, 1400); // on the dock between buttons
  assert.equal(g.held(1500), true);
  g.releaseAll();
  assert.equal(g.held(1500), false);
});

test('on release, a press knows whether its action changed or vanished under it', () => {
  const g = createDockGuard();
  g.show(['cancel', 'close'], 0);
  const p = g.press(1, 0, 10);
  assert.equal(g.changedUnder(p), false, 'unchanged');
  g.show(['upgrade', 'sell', 'close'], 10 + HOLD_MS); // after the hold limit the dock may change
  assert.equal(g.changedUnder(p), true, 'a different action in that slot');
  const q = g.press(2, 2, 20 + HOLD_MS);
  g.show(['close'], 40 + 2 * HOLD_MS);
  assert.equal(g.changedUnder(q), true, 'the slot is gone');
  assert.equal(g.changedUnder(g.press(3, -1, 50)), false, 'a press between buttons');
});
