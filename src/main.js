// Boot, game loop, touch input and the dock UI.

import { TICK, ECON, LABEL, DAMAGE, ARMOR_TYPES, ATTACK_TYPES, UNIT_CAP } from './rules.js';
import {
  newGame, step, build, upgrade, cancel, strike, strikeAllowed, canAfford, STATE_VERSION,
  faction, bdef, udef, cellAt, buildingAt, unitRadius,
} from './sim/game.js';
import { stepOpponent } from './sim/opponent.js';
import { netIncome, incomeGain, lumberGain } from './sim/economy.js';
import { makeView } from './render/view.js';
import { draw } from './render/draw.js';
import { loadSprites, whenLoaded } from './render/sprites.js';
import { FACTIONS } from './factions/index.js';

const $ = (id) => document.getElementById(id);

// Web fonts are added from here, not from the page head: a stylesheet in the head holds back this
// script until it loads, so a slow or blocked font server would stop the game from starting.
{
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=Inter:wght@400;600;700&display=swap';
  document.head.append(l);
}

// ---------- images ----------
// Everything in the asset catalog loads in the background; until it does, procedural stand-ins are drawn.
loadSprites();
for (const [id, cls] of [['icon/gold', 'g'], ['icon/lumber', 'l'], ['icon/food', 'f']]) {
  whenLoaded(id, (img) => { for (const el of document.querySelectorAll(`.ic.${cls}`)) { el.classList.add('img'); el.style.backgroundImage = `url("${img.src}")`; } });
}
whenLoaded('ui/logo', (img) => { $('ovTitle').classList.add('logo'); $('ovTitle').style.backgroundImage = `url("${img.src}")`; });
const cv = $('cv'), ctx = cv.getContext('2d');

let s = null;          // simulation state
let view = null;
let speed = 1;
let paused = true;
const DIFFICULTIES = ['easy', 'normal', 'hard'];
let difficulty = DIFFICULTIES.includes(load('ff.difficulty')) ? load('ff.difficulty') : 'normal';
const ui = { mode: 'idle', cell: null, ghost: null, selected: 0, aim: null, card: null };

// ---------- persistence helpers ----------
function load(k) { try { return localStorage.getItem(k); } catch { return null; } }
function save(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } }

// ---------- layout ----------
// The field's orientation follows the page layout (the same media query as css/style.css): dock
// below means the lane runs bottom-to-top, dock beside means it runs left-to-right.
const wide = window.matchMedia('(min-aspect-ratio: 1/1)');
let dprSeen = 0;
function resize() {
  const r = $('stage').getBoundingClientRect();
  dprSeen = window.devicePixelRatio || 1;
  const dpr = Math.min(dprSeen, 2.5);
  cv.width = Math.round(r.width * dpr);
  cv.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = makeView(r.width, r.height, !wide.matches);
}
const ro = new ResizeObserver(resize);
ro.observe($('stage'));
// A change of pixel density alone (window moved to another screen, browser zoom) does not resize
// the stage, so the frame loop also checks the density (see frame()).


// ---------- loop ----------
let last = performance.now(), acc = 0;
let crashed = false;
function frame(now) {
  requestAnimationFrame(frame); // scheduled first, so an error below cannot stop the loop
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (crashed) return;
  if ((window.devicePixelRatio || 1) !== dprSeen) resize();
  try {
    if (s && !paused && !s.over) {
      acc += dt * speed;
      while (acc >= TICK) {
        stepOpponent(s, 1, TICK);
        step(s, TICK);
        acc -= TICK;
        if (s.over) { gameOver(); break; }
      }
    }
    if (s && view) {
      draw(ctx, view, s, ui);
      hud();
      refreshDock();
    }
  } catch (err) {
    crashed = true;
    console.error(err);
    overlay(`Something went wrong and the match stopped (${String(err?.message || err).slice(0, 120)}).`, [
      { label: 'Start a new match', go: () => { crashed = false; startMatch(); } },
    ]);
  }
}
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', () => { if (document.hidden && s && !s.over) openMenu(); });

// ---------- HUD ----------
// income may come out a hair under a whole number from float maths (9.9999999): show it as 10.
// Gold and lumber are floored plainly, so what is shown always matches what you can afford.
const whole = (n) => Math.floor(n + 1e-6);
const fmt = (n) => Math.floor(n).toLocaleString();
let hudCache = '';
function hud() {
  const p = s.players[0];
  const net = netIncome(p);
  const key = [Math.floor(p.gold), Math.floor(p.lumber), p.cheese, whole(net), Math.floor(s.t)].join();
  if (key !== hudCache) {
    hudCache = key;
    $('gold').textContent = fmt(p.gold);
    $('lumber').textContent = fmt(p.lumber);
    $('cheese').textContent = p.cheese;
    $('income').textContent = `+${whole(net)} / ${ECON.incomeInterval}s`;
    const m = Math.floor(s.t / 60), sec = Math.floor(s.t % 60);
    $('clock').textContent = `${m}:${String(sec).padStart(2, '0')}`;
  }
  $('incbar').style.width = `${(1 - p.incomeT / ECON.incomeInterval) * 100}%`;
}

let toastT = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg[0].toUpperCase() + msg.slice(1);
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 1600);
}

// ---------- describing things ----------
const costHTML = (c) =>
  `<span class="c">${c.gold ? `<span class="g">${c.gold}</span>` : ''}${c.lumber ? `<span class="l">${c.lumber}</span>` : ''}${c.cheese ? `<span class="f">${c.cheese} food</span>` : ''}</span>`;

function strongWeak(d) {
  const strong = ARMOR_TYPES.filter((a) => (DAMAGE[d.atk][a] ?? 1) >= 1.5).map((a) => LABEL[a]);
  const weak = ATTACK_TYPES.filter((a) => (DAMAGE[a][d.armor] ?? 1) >= 1.5).map((a) => LABEL[a]);
  const parts = [];
  if (strong.length) parts.push(`strong vs ${strong.join(', ')}`);
  if (weak.length) parts.push(`weak to ${weak.join(', ')}`);
  return parts.length ? parts.join(', ').replace(/^./, (c) => c.toUpperCase()) + '.' : '';
}

function unitLine(d) {
  const reach = d.fly ? 'flying, ' : '';
  const hits = (d.air ?? false) ? ((d.ground ?? true) ? 'hits ground + air' : 'hits air only') : 'hits ground only';
  return `<b>${d.name}</b> ${d.hp} HP · ${LABEL[d.armor]} armor · ${LABEL[d.atk]} ${d.dmg}${d.splash ? ' splash' : ''} · range ${d.range} · ${reach}${hits}. ${strongWeak(d)}`;
}

function buildingLine(team, key) {
  const f = faction(s, team), d = f.buildings[key];
  const gains = [];
  const inc = incomeGain(d);
  if (inc) gains.push(`+${inc.toFixed(1)} income`);
  const lum = lumberGain(d);
  if (lum) gains.push(`+${lum} lumber`);
  if (d.box) gains.push('income ×');
  let what = '';
  if (d.unit) what = `every ${d.every}s${d.count > 1 ? ` ×${d.count}` : ''} → ${unitLine(f.units[d.unit])}`;
  else if (d.kind === 'tower') what = `Shoots units in range ${d.range}: ${LABEL[d.atk]} ${d.dmg} every ${d.cd}s.`;
  else if (d.box) what = 'Multiplies your income: +25% for the first box, a little less for each one after.';
  return `<b>${d.name}</b>${d.legendary ? ' (legendary, uses food)' : ''}: ${what} ${gains.length ? `<span style="color:var(--gold)">${gains.join(', ')}.</span>` : ''}`;
}

// ---------- dock ----------
// The dock is refreshed every frame, but its buttons are only rebuilt when what they show
// changes. Rebuilding them under a finger would swallow taps.
// Two more guards against a tap landing on something the person did not mean to press:
// - while a finger is down on the dock, the dock is not changed at all; the latest version is
//   applied when it lifts. Each press also remembers which action was under it, and a click is
//   ignored if that slot now holds a different action, so a press never runs an action it did
//   not start on (even after the 3 s limit on holding the dock still);
// - a slot whose action just changed ignores taps for a moment, so a quick second tap cannot hit
//   the button that replaced the first (Upgrade, then Cancel upgrade in the same place).
//   Changes caused by a tap on the field, or a dock shown fresh when a match starts or resumes, are
//   exempt: the person is already looking at the new dock.
const SLOT_GUARD_MS = 350;
let curActions = [], infoHTML = '', slotIds = [], slotChanged = [], pending = null, exemptAt = -1e9;
const presses = new Map(); // pointerId -> { i, id, at }: fingers down on the dock
const HOLD_MS = 3000;
function dockHeld() {
  const now = performance.now();
  for (const p of presses.values()) if (now - p.at < HOLD_MS) return true;
  return false;
}
function setDock(info, actions) {
  if (dockHeld()) { pending = [info, actions]; return; }
  pending = null;
  const now = performance.now(), guard = now - exemptAt > 100;
  actions.forEach((a, i) => { const id = a.id || a.label; if (slotIds[i] !== id) { slotIds[i] = id; slotChanged[i] = guard ? now : -Infinity; } });
  slotIds.length = slotChanged.length = actions.length;
  curActions = actions;
  if (info !== infoHTML) { infoHTML = info; $('info').innerHTML = info; }
  const box = $('actions');
  box.classList.toggle('few', actions.length <= 2);
  const focused = box.contains(document.activeElement) ? +document.activeElement.dataset.i : -1;
  // Same number of buttons: update them in place, so a button under a finger is never replaced.
  if (box.children.length === actions.length) {
    actions.forEach((a, i) => {
      const el = box.children[i], cls = `act ${a.cls || ''}`, inner = `<span class="n">${a.label}</span>${a.sub || ''}`;
      if (el.className !== cls) el.className = cls;
      if (el.disabled !== !!a.disabled) el.disabled = !!a.disabled;
      if (el.dataset.inner !== inner) { el.dataset.inner = inner; el.innerHTML = inner; }
    });
    keepFocus(box, focused);
    return;
  }
  box.innerHTML = actions.map((a, i) => {
    const inner = `<span class="n">${a.label}</span>${a.sub || ''}`;
    return `<button class="act ${a.cls || ''}" data-i="${i}" ${a.disabled ? 'disabled' : ''}>${inner}</button>`;
  }).join('');
  actions.forEach((a, i) => { box.children[i].dataset.inner = `<span class="n">${a.label}</span>${a.sub || ''}`; });
  keepFocus(box, focused);
}
// Keep keyboard focus in the dock when its buttons are rebuilt or the focused one is disabled:
// same slot if it can take focus, else the first button that can.
function keepFocus(box, i) {
  if (i < 0) return;
  const a = document.activeElement;
  if (box.contains(a) && !a.disabled) return;
  const btns = [...box.children], same = btns[Math.min(i, btns.length - 1)];
  (same && !same.disabled ? same : btns.find((b) => !b.disabled))?.focus({ preventScroll: true });
}
// press: release only if this exact press is still recorded (a pointer id is reused for the next
// press, notably a mouse's, and a late timer must not release that newer press)
function releaseDock(pointerId, press = presses.get(pointerId)) {
  if (!press || presses.get(pointerId) !== press) return;
  presses.delete(pointerId);
  if (!dockHeld() && pending) setDock(...pending);
}
$('actions').addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return; // right or middle button: no click follows
  const b = e.target.closest('.act');
  const i = b ? +b.dataset.i : -1;
  presses.set(e.pointerId, { i, id: slotIds[i], at: performance.now() });
});
// The click comes after pointerup (on iOS, possibly after a short delay), and the click handler
// releases the press itself; this timer only catches a press that ends without a click.
window.addEventListener('pointerup', (e) => {
  const press = presses.get(e.pointerId);
  if (press) setTimeout(() => releaseDock(e.pointerId, press), 500);
});
window.addEventListener('pointercancel', (e) => releaseDock(e.pointerId));
const releaseAll = () => { for (const id of [...presses.keys()]) releaseDock(id); };
window.addEventListener('blur', releaseAll);
$('actions').addEventListener('contextmenu', releaseAll);
$('actions').addEventListener('click', (e) => {
  const b = e.target.closest('.act');
  if (!b) return;
  const i = +b.dataset.i;
  // which press this click ends: the one that started on this button (clicks do not reliably say)
  const press = [...presses.entries()].find(([, p]) => p.i === i);
  if (press) presses.delete(press[0]);
  try {
    if (b.disabled) return;
    if (press && press[1].id !== slotIds[i]) { toast('That button changed. Tap again.'); return; }
    if (performance.now() - (slotChanged[i] ?? -Infinity) < SLOT_GUARD_MS) return;
    curActions[i]?.go();
  } finally {
    if (!dockHeld() && pending) setDock(...pending);
  }
});

function refreshDock() {
  if (!s) return;
  const p = s.players[0];

  if (ui.mode === 'strike') {
    setDock(ui.aim ? `Strike destroys every enemy unit in the circle. You have ${p.strikes}.` : 'Tap your half of the field to aim the strike.', [
      { label: 'Fire', cls: 'danger', disabled: !ui.aim, go: fireStrike },
      { label: 'Cancel', go: clearSel },
    ]);
    return;
  }

  if (ui.mode === 'build' && ui.cell) {
    const f = faction(s, 0);
    const keys = f.buildOrder;
    const info = ui.card ? buildingLine(0, ui.card) : 'Tap a building once for details, twice to build. Tap the field to close.';
    setDock(info, keys.map((k) => {
      const d = f.buildings[k], ok = canAfford(p, d.cost);
      return {
        label: d.name, sub: ui.card === k ? `<span class="c">${ok ? 'Tap to build' : 'Not enough'}</span>` : costHTML(d.cost), cls: (ui.card === k ? 'sel ' : '') + (ok ? '' : 'short'),
        go: () => {
          if (ui.card === k) {
            const err = build(s, 0, k, ui.cell.cx, ui.cell.cy);
            if (err) toast(err);
            else clearSel();
          } else { ui.card = k; ui.ghost = k; refreshDock(); }
        },
      };
    }));
    return;
  }

  if (ui.selected) {
    const e = s.buildings.find((x) => x.id === ui.selected) || s.units.find((x) => x.id === ui.selected);
    if (!e) { clearSel(); return; }
    if (e.cx === undefined && !e.castle) {
      setDock(`${e.team === 0 ? 'Your' : 'Enemy'} ${unitLine(udef(s, e))} Current HP ${Math.ceil(e.hp)}.`, [{ label: 'Close', go: clearSel }]);
      return;
    }
    const d = bdef(s, e);
    if (e.castle) {
      setDock(`<b>${e.team === 0 ? 'Your' : 'Enemy'} castle</b>: ${Math.ceil(e.hp)} / ${e.max} HP, Fortified. Lose it and you lose the match.`, [{ label: 'Close', go: clearSel }]);
      return;
    }
    let status;
    if (e.progress < 1) status = `Building ${Math.floor(e.progress * 100)}%.`;
    else if (e.upgrading) status = `Upgrading to ${faction(s, e.team).buildings[e.upgrading.key].name}.`;
    else if (d.unit && e.team === 0) { // enemy timers stay hidden
      const atCap = e.spawnT <= 0 && s.units.filter((u) => u.team === 0).length >= UNIT_CAP;
      status = atCap ? `Waiting: you have ${UNIT_CAP} units, the most allowed.` : `Next unit in ${Math.ceil(Math.max(0, e.spawnT))}s.`;
    }
    else status = '';
    // live status first, so it is never the line cut off at the bottom
    const info = `<b>${e.team === 0 ? '' : 'Enemy · '}HP ${Math.ceil(e.hp)} / ${Math.ceil(e.max)}. ${status}</b><br>${buildingLine(e.team, e.key)}`;
    const acts = [];
    if (e.team === 0) {
      if (e.progress >= 1 && !e.upgrading) for (const k of d.upgrades || []) {
        const nd = faction(s, 0).buildings[k];
        acts.push({ label: `Upgrade: ${nd.name}`, sub: costHTML(nd.cost), cls: 'primary', disabled: !canAfford(p, nd.cost),
          go: () => { const err = upgrade(s, 0, e.id, k); if (err) toast(err); refreshDock(); } });
      }
      if (e.progress < 1 || e.upgrading) acts.push({ label: e.upgrading ? 'Cancel upgrade' : 'Cancel build', cls: 'danger',
        go: () => {
          const wasUpgrade = !!e.upgrading;
          const err = cancel(s, 0, e.id);
          if (err) toast(err); // e.g. it finished while the finger was down
          if (err || wasUpgrade) refreshDock(); else clearSel();
        } });
    }
    acts.push({ label: 'Close', go: clearSel });
    setDock(info, acts);
    return;
  }

  setDock(`Tap a square in your grid to build. Tap any unit or building for details.`, [
    { id: 'strike', label: `Strike (${p.strikes})`, cls: 'danger', disabled: p.strikes <= 0, go: () => { clearSel(); ui.mode = 'strike'; refreshDock(); } },
    { id: 'speed', label: `Speed ${speed}×`, go: () => { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; refreshDock(); } },
  ]);
}

function clearSel() {
  ui.mode = 'idle'; ui.cell = null; ui.ghost = null; ui.selected = 0; ui.aim = null; ui.card = null;
  refreshDock();
}

function fireStrike() {
  const err = strike(s, 0, ui.aim.x, ui.aim.y);
  if (err) toast(err);
  clearSel();
}

// ---------- input ----------
let down = null;
cv.addEventListener('pointerdown', (e) => { down = { x: e.offsetX, y: e.offsetY, id: e.pointerId }; });
cv.addEventListener('pointerup', (e) => {
  if (!down || down.id !== e.pointerId) return;
  const moved = Math.hypot(e.offsetX - down.x, e.offsetY - down.y);
  const at = down;
  down = null;
  if (moved > 14 || !s || !view || s.over) return;
  // the square under the finger when it went down, not where it lifted: on small squares a few
  // pixels of drift would otherwise pick the neighbour
  const [x, y] = view.toWorld(at.x, at.y);
  exemptAt = performance.now();
  slotChanged.fill(-Infinity); // the next dock tap is a fresh decision
  tap(x, y);
  refreshDock(); // apply the change now, while it still counts as caused by this tap
});
cv.addEventListener('pointercancel', () => { down = null; });

function tap(x, y) {
  if (ui.mode === 'strike') {
    if (strikeAllowed(0, y, x)) { ui.aim = { x, y }; refreshDock(); }
    else toast('Aim at your half of the field');
    return;
  }
  // your own grid wins over units walking across it, so building is never blocked
  const mine = cellAt(0, x, y);
  if (mine) {
    const b = buildingAt(s, 0, mine.cx, mine.cy);
    ui.card = null; ui.ghost = null;
    if (b) { ui.mode = 'idle'; ui.cell = null; ui.selected = b.id; }
    else { ui.mode = 'build'; ui.cell = mine; ui.selected = 0; }
    refreshDock();
    return;
  }
  // then units (small targets get a generous radius)
  let best = null, bd = 0.45;
  for (const u of s.units) {
    const dd = Math.hypot(u.x - x, u.y - y) - unitRadius(udef(s, u));
    if (dd < bd) { bd = dd; best = u; }
  }
  if (best) { ui.mode = 'idle'; ui.cell = null; ui.ghost = null; ui.card = null; ui.selected = best.id; refreshDock(); return; }
  // enemy buildings and castles
  const hitB = s.buildings.find((b) => !b.castle && Math.abs(b.x - x) < 0.5 && Math.abs(b.y - y) < 0.5)
    || s.buildings.find((b) => b.castle && Math.abs(b.x - x) < 1.1 && Math.abs(b.y - y) < 0.6);
  if (hitB) { ui.mode = 'idle'; ui.cell = null; ui.ghost = null; ui.card = null; ui.selected = hitB.id; refreshDock(); return; }
  clearSel();
}

// ---------- keyboard ----------
// Escape backs out one step: closes a sheet or selection, else opens the menu; in the menu, resumes.
let usingKeys = false, onEscape = null;
window.addEventListener('keydown', (e) => {
  usingKeys = true;
  if (e.key !== 'Escape' || e.repeat) return;
  if (!$('overlay').hidden) { onEscape?.(); return; }
  if (!s || s.over) return;
  if (ui.mode !== 'idle' || ui.selected || ui.cell) clearSel(); else openMenu();
});
window.addEventListener('pointerdown', () => { usingKeys = false; }, true);

// ---------- screens ----------
function overlay(text, buttons, escape = null) {
  onEscape = escape;
  $('ovText').textContent = text;
  $('ovButtons').innerHTML = buttons.map((b, i) => `<button data-i="${i}" class="${b.alt ? 'alt' : ''}">${b.label}</button>`).join('');
  $('ovButtons').onclick = (e) => { const b = e.target.closest('button'); if (b) buttons[+b.dataset.i].go(); };
  for (const b of document.querySelectorAll('[data-diff]')) b.setAttribute('aria-pressed', String(b.dataset.diff === difficulty));
  $('overlay').hidden = false;
  $('app').inert = true;
  // Inside an embedded frame (the Claude artifact viewer) browsers refuse focus before the first tap,
  // and log an error saying so; a top-level page may focus at once (Enter starts the match).
  const mayFocus = window.top === window || (navigator.userActivation?.hasBeenActive ?? true);
  if (mayFocus) $('ovButtons').querySelector('button')?.focus({ preventScroll: true });
}
const hideOverlay = () => {
  const hadFocus = $('overlay').contains(document.activeElement);
  $('overlay').hidden = true; $('app').inert = false;
  // focus returns to the game, not a hidden dialog; after a tap, let it go (no focus ring on the game)
  if (hadFocus) { if (usingKeys) $('menuBtn').focus({ preventScroll: true }); else document.activeElement.blur(); }
  exemptAt = performance.now();
  refreshDock();
};

document.querySelector('#diffRow').addEventListener('click', (e) => {
  const b = e.target.closest('[data-diff]');
  if (!b) return;
  difficulty = b.dataset.diff;
  save('ff.difficulty', difficulty);
  if (s) s.difficulty = difficulty;
  for (const x of document.querySelectorAll('[data-diff]')) x.setAttribute('aria-pressed', String(x.dataset.diff === difficulty));
});

function startMatch() {
  crashed = false;
  exemptAt = performance.now();
  s = newGame({ difficulty });
  speed = 1; paused = false; acc = 0;
  clearSel();
  hideOverlay();
}

function openMenu() {
  if (!s || s.over || crashed) return; // the crash screen stays until a new match starts
  paused = true;
  const resume = () => { paused = false; hideOverlay(); };
  overlay('Paused.', [
    { label: 'Resume', go: resume },
    { label: 'Restart match', alt: true, go: startMatch },
  ], resume);
}
$('menuBtn').addEventListener('click', openMenu);

function gameOver() {
  const result = s.over.winner === 0 ? 'Victory' : s.over.winner === 1 ? 'Defeat' : 'Draw';
  const p = s.players[0], m = Math.floor(s.t / 60), sec = Math.floor(s.t % 60);
  overlay(`${result} after ${m}:${String(sec).padStart(2, '0')}. You trained ${p.spawned} unit${p.spawned === 1 ? '' : 's'}, killed ${p.kills}, and ended on +${whole(netIncome(p))} income.`, [
    { label: 'Play again', go: startMatch },
  ]);
}

// A saved match only comes back if it was made by this version, is still being played, and every
// key and setting in it still exists.
const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const SPEEDS = [0.5, 1, 2];
function restorable(saved) {
  if (saved?.version !== STATE_VERSION || saved.over) return false;
  try {
    if (!Array.isArray(saved.players) || saved.players.length !== 2) return false;
    if (!saved.players.every((p) => own(FACTIONS, p.faction))) return false;
    if (!DIFFICULTIES.includes(saved.difficulty)) return false;
    if (!['units', 'buildings', 'shots', 'fx'].every((k) => Array.isArray(saved[k]))) return false;
    const has = (team, key) => own(faction(saved, team).buildings, key);
    for (const b of saved.buildings) {
      if (!b.castle && !has(b.team, b.key)) return false;
      if (b.upgrading && !has(b.team, b.upgrading.key)) return false;
    }
    for (const u of saved.units) if (!own(faction(saved, u.team).units, u.key)) return false;
    for (const [team, ai] of Object.entries(saved.ai || {})) if (ai?.plan && !has(+team, ai.plan.key)) return false;
    return true;
  } catch { return false; }
}

// ---------- boot (keeps the match through a page update when hosted on Claude) ----------
function boot(data) {
  if (data?.s && restorable(data.s)) {
    s = data.s; speed = SPEEDS.includes(data.speed) ? data.speed : 1; difficulty = s.difficulty;
    paused = true;
    clearSel();
    openMenu();
  } else {
    overlay('Build. Out-earn. Break their castle. Tap a square in your grid to place buildings; your army fights on its own.', [
      { label: 'Start match', go: startMatch },
    ]);
  }
}
// a copy, so the saved match cannot change after the host asks for it
window.claude?.hot?.snapshot?.(() => (s && !s.over ? JSON.parse(JSON.stringify({ s, speed })) : {}));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
