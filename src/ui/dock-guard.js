// Tap safety for the dock: decides whether a click on a dock button should run its action.
// No DOM here, so every rule is unit-tested (tests/dock-guard.test.js); src/ui/dock.js wires it
// to the page. Times are milliseconds from performance.now(), passed in by the caller.
//
// The rules, each against a tap landing on something the person did not mean to press:
// 1. Hold: while a finger is down on the dock (up to HOLD_MS), the dock is not changed; the
//    newest version waits and is applied when the finger lifts.
// 2. Changed under the finger: each press remembers the action under it. If the click lands on a
//    slot that now holds a different action (possible after the hold limit), it does not run,
//    and the person is told when the finger lifts (changedUnder), whether or not a click follows.
// 3. Settle: a slot whose action just changed ignores clicks for SETTLE_MS, so a quick second tap
//    cannot hit the button that replaced the first (Upgrade, then Cancel upgrade in the same place).
//    Changes made right after an "exempt" moment (a tap on the field, a match starting or
//    resuming) skip this: the person is already looking at the new dock.

export const HOLD_MS = 3000;
export const SETTLE_MS = 350;
const EXEMPT_WINDOW_MS = 100;

export function createDockGuard() {
  const presses = new Map(); // pointerId -> { slot, id, at }
  let ids = [];              // action id in each slot
  let changedAt = [];        // when each slot's action last changed (-Infinity: settled)
  let exemptAt = -Infinity;

  return {
    /** Whether the dock must not change now (a finger is down on it, within the hold limit). */
    held(now) {
      for (const p of presses.values()) if (now - p.at < HOLD_MS) return true;
      return false;
    },

    /** The dock now shows these action ids (call only when not held). */
    show(newIds, now) {
      const settled = now - exemptAt <= EXEMPT_WINDOW_MS;
      newIds.forEach((id, i) => {
        if (ids[i] !== id) { ids[i] = id; changedAt[i] = settled ? -Infinity : now; }
      });
      ids.length = changedAt.length = newIds.length;
    },

    /** The person just acted somewhere else (field tap, match start or resume): what the dock
     *  shows next is expected, and slots that changed before count as settled. */
    exempt(now) { exemptAt = now; changedAt.fill(-Infinity); },

    /** A pointer went down on slot `slot` (-1: the dock but no button). */
    press(pointerId, slot, now) {
      const p = { slot, id: slot >= 0 ? ids[slot] : undefined, at: now };
      presses.set(pointerId, p);
      return p;
    },

    /** The press recorded for this pointer, if any. */
    pressOf(pointerId) { return presses.get(pointerId); },

    /** Whether the action this press went down on has changed or gone since. Asked when the
     *  finger lifts, because then no click may follow at all (the buttons moved, so the release
     *  lands on another one, or the button was removed) and the person still needs to be told. */
    changedUnder(press) { return press.slot >= 0 && press.id !== ids[press.slot]; },

    /** Forget a press. With `press`, only if that exact press is still the one recorded: a pointer
     *  id is reused for the next press (a mouse always has the same one), and a late timer from an
     *  earlier press must not release the newer one. Returns whether anything was released. */
    release(pointerId, press) {
      const cur = presses.get(pointerId);
      if (!cur || (press && cur !== press)) return false;
      presses.delete(pointerId);
      return true;
    },

    releaseAll() { presses.clear(); },

    /** A click on `slot`. Ends the press that started on it, and says what to do:
     *  'run', 'changed' (tell the person, do nothing) or 'settling' (do nothing). */
    click(slot, now) {
      let press = null;
      for (const [pid, p] of presses) if (p.slot === slot) { press = p; presses.delete(pid); break; }
      if (press && press.id !== ids[slot]) return 'changed';
      if (now - (changedAt[slot] ?? -Infinity) < SETTLE_MS) return 'settling';
      return 'run';
    },
  };
}
