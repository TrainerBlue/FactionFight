// The dock under (or beside) the field: an info line and its action buttons.
// show() may be called every frame; buttons are only touched when what they show changes,
// because replacing a button under a finger swallows the tap. Whether a click runs is decided
// by the tap-safety rules in dock-guard.js.

import { createDockGuard } from './dock-guard.js';

const RELEASE_AFTER_UP_MS = 500; // a press that ends without a click is forgotten this long after pointerup
export const HOLD_FOR_DETAILS_MS = 450;
const HOLD_SLOP = 10; // px a finger may drift during a long press; more is a scroll
const CHANGED = 'That button changed. Tap again.';

/**
 * @param {{ info: HTMLElement, actions: HTMLElement, toast: (msg: string) => void, now?: () => number }} o
 * An action is { id?, label, sub?, cls?, disabled?, go, hold? }. `id` names what it does (default: its
 * label); a slot whose id changes counts as a different button for the tap-safety rules. `hold` runs
 * on a long press (or right click, or the keyboard's menu key) in place of `go`; a disabled button
 * gets no presses, so an action with `hold` should stay enabled and refuse in `go`.
 */
export function createDock({ info, actions: box, toast, now = () => performance.now() }) {
  const guard = createDockGuard();
  let current = [], infoHTML = null, pending = null;
  let holding = null, wasHeld = false; // the long press being timed; whether the last press became one

  const inner = (a) => `<span class="n">${a.label}</span>${a.sub || ''}`;

  function show(infoText, actions) {
    if (guard.held(now())) { pending = [infoText, actions]; return; }
    pending = null;
    guard.show(actions.map((a) => a.id || a.label), now());
    current = actions;
    if (infoText !== infoHTML) { infoHTML = infoText; info.innerHTML = infoText; }
    box.classList.toggle('few', actions.length <= 2);
    const focused = box.contains(document.activeElement) ? +document.activeElement.dataset.i : -1;
    // a different number of buttons: add or remove at the end only, so a button that stays is the
    // same element (a click needs the press and release on one element)
    while (box.children.length < actions.length) {
      const b = document.createElement('button');
      b.dataset.i = box.children.length;
      box.append(b);
    }
    while (box.children.length > actions.length) box.lastElementChild.remove();
    // update in place, so a button under a finger is never replaced
    actions.forEach((a, i) => {
      const el = box.children[i], cls = `act ${a.cls || ''}`, html = inner(a);
      if (el.className !== cls) el.className = cls;
      if (el.disabled !== !!a.disabled) el.disabled = !!a.disabled;
      if (el.dataset.inner !== html) { el.dataset.inner = html; el.innerHTML = html; }
    });
    keepFocus(focused);
  }

  // Keep keyboard focus in the dock when buttons are rebuilt or the focused one is disabled:
  // the same slot if it can take focus, else the first button that can.
  function keepFocus(i) {
    if (i < 0) return;
    const a = document.activeElement;
    if (box.contains(a) && !a.disabled) return;
    const btns = [...box.children], same = btns[Math.min(i, btns.length - 1)];
    (same && !same.disabled ? same : btns.find((b) => !b.disabled))?.focus({ preventScroll: true });
  }

  const flush = () => { if (pending && !guard.held(now())) show(...pending); };
  const release = (pointerId, press) => { if (guard.release(pointerId, press)) flush(); };

  box.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return; // right or middle button: no click follows
    const b = e.target.closest('.act');
    guard.press(e.pointerId, b ? +b.dataset.i : -1, now());
    stopHold();
    wasHeld = false;
    const hold = b && current[+b.dataset.i]?.hold;
    if (hold && e.isPrimary) holding = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { holding = null; wasHeld = true; hold(); }, HOLD_FOR_DETAILS_MS) };
  });
  function stopHold() { if (holding) clearTimeout(holding.timer); holding = null; }
  window.addEventListener('pointermove', (e) => { if (holding && Math.hypot(e.clientX - holding.x, e.clientY - holding.y) > HOLD_SLOP) stopHold(); });
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, stopHold);
  // The click comes after pointerup (on iOS, possibly after a short delay) and ends the press
  // itself; this timer only catches a press that ends without a click (finger slid off, disabled
  // button). It is bound to this press, so it cannot release a later press with the same id.
  window.addEventListener('pointerup', (e) => {
    const press = guard.pressOf(e.pointerId);
    if (!press) return;
    // the action pressed changed while held past the hold limit: say so now, since a click may
    // never come (the buttons moved, or the button is gone); the click, if any, will not run it
    if (guard.changedUnder(press)) toast(CHANGED);
    setTimeout(() => release(e.pointerId, press), RELEASE_AFTER_UP_MS);
  });
  window.addEventListener('pointercancel', (e) => release(e.pointerId));
  const releaseAll = () => { guard.releaseAll(); flush(); };
  window.addEventListener('blur', releaseAll);
  // a right click or the keyboard's menu key; Android also sends this during a long press, which has
  // opened the details by then
  box.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    releaseAll();
    const hold = current[e.target.closest('.act')?.dataset.i]?.hold;
    if (!hold || wasHeld) return;
    stopHold();
    hold();
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.act');
    if (!b) return;
    const i = +b.dataset.i;
    try {
      const verdict = guard.click(i, now());
      if (wasHeld) { wasHeld = false; return; } // the finger lifting after a long press
      if (b.disabled) return;
      if (verdict === 'run') current[i]?.go(); // 'changed' was announced on pointerup
    } finally {
      flush();
    }
  });

  return {
    show,
    /** The person just acted elsewhere (field tap, match start or resume): see dock-guard.js. */
    exempt() { guard.exempt(now()); },
  };
}
