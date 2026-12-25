// Boot, game loop, field input, the HUD and the menu screens. The dock is in src/ui/.

import { TICK, ECON, UNIT_CAP, BURN, COLLAPSE, STRIKE } from './rules.js';
import {
  newGame, step, build, upgrade, cancel, strike, strikeAllowed, canAfford, STATE_VERSION, divides,
  faction, bdef, udef, cellAt, buildingAt, unitRadius, armyPop, roomFor, sell, sellLock, sellValue, isHidden,
  isUnit, isFixed, legendaryAlive, locked, strikesLeft, strikeBackIn, evolved, buy, marketOffers, marketReadyIn,
} from './sim/game.js';
import { stepOpponent } from './sim/opponent.js';
import { netIncome } from './sim/economy.js';
import { createCamera } from './render/view.js';
import { draw } from './render/draw.js';
import { loadSprites, whenLoaded } from './render/sprites.js';
import { FACTIONS } from './factions/index.js';
import { createDock } from './ui/dock.js';
import { attachFieldInput } from './ui/field-input.js';
import { costHTML, unitLine, buildingLine, buildingChips, buildingMarks, typeChips, marksHTML, marksLegend, buildSummary, buildingCard, clock, armyLine, armyHTML, towerLine, divisionText, evolvedText, herdText } from './ui/describe.js';
import { armySummary, matchups } from './sim/intel.js';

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
for (const [id, cls] of [['icon/gold', 'g'], ['icon/food', 'f'], ['icon/army', 'a']]) {
  whenLoaded(id, (img) => { for (const el of document.querySelectorAll(`.ic.${cls}`)) { el.classList.add('img'); el.style.backgroundImage = `url("${img.src}")`; } });
}
whenLoaded('ui/logo', (img) => { $('ovTitle').classList.add('logo'); $('ovTitle').style.backgroundImage = `url("${img.src}")`; });
const cv = $('cv'), ctx = cv.getContext('2d');

let s = null;          // simulation state
const view = createCamera(); // what part of the field is on screen; the person can zoom and scroll
let speed = 1;
let paused = true;
const DIFFICULTIES = ['easy', 'normal', 'hard'];
let difficulty = DIFFICULTIES.includes(load('ff.difficulty')) ? load('ff.difficulty') : 'normal';
// the factions of the next match: [yours, the enemy's]. The same one twice is allowed.
const FACTION_KEYS = ['ff.faction', 'ff.enemy'];
const picked = FACTION_KEYS.map((k, i) => (Object.hasOwn(FACTIONS, load(k) ?? '') ? load(k) : ['clockwork', 'proving'][i]));
const ui = { mode: 'idle', cell: null, ghost: null, selected: 0, aim: null, card: null, sellArm: null };
const SELL_ARM_MS = 4000; // a first tap on Sell arms it for this long; the second tap sells

// ---------- persistence helpers ----------
function load(k) { try { return localStorage.getItem(k); } catch { return null; } }
function save(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } }

// ---------- layout ----------
// Landscape only. A screen taller than wide shows "turn your device" (css/style.css, the same
// media query as here) and the match pauses behind it.
const upright = window.matchMedia('(max-aspect-ratio: 1/1)');
upright.addEventListener?.('change', () => { if (upright.matches && s && !s.over) openMenu(); });
let dprSeen = 0;
function resize() {
  const r = $('stage').getBoundingClientRect();
  dprSeen = window.devicePixelRatio || 1;
  const dpr = Math.min(dprSeen, 2.5);
  cv.width = Math.round(r.width * dpr);
  cv.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.resize(r.width, r.height);
}
$('marksLegend').innerHTML = `Marks next to a price: ${marksLegend()}. The first tap says it in words.`;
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
    if (s && !paused && !s.over && !upright.matches) {
      acc += dt * speed;
      while (acc >= TICK) {
        stepOpponent(s, 1, TICK);
        const t0 = s.t, back0 = strikeBackIn(s, 0), evo0 = s.players.map((p) => evolved(s, p.team)?.atk);
        step(s, TICK);
        acc -= TICK;
        if (t0 <= BURN.start && s.t > BURN.start) toast('Buildings and towers burn now: they lose health. The castles do not');
        if (t0 < COLLAPSE.start && s.t >= COLLAPSE.start) toast('From now on every building, tower and castle takes double damage');
        if (back0 > 0 && strikeBackIn(s, 0) === 0) toast((s.players[0].strikeBacks ?? 0) >= STRIKE.returns ? 'Your Strike is back, for the last time' : 'Your Strike is back');
        for (const p of s.players) if (evolved(s, p.team) && evolved(s, p.team).atk !== evo0[p.team]) toast(`${p.team === 0 ? 'Your' : 'Enemy'} animals evolved: new ones ${herdText(evolved(s, p.team))}`);
        if (s.over) { gameOver(); break; }
      }
    }
    if (s) {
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
// Gold is floored plainly, so what is shown always matches what you can afford.
const whole = (n) => Math.floor(n + 1e-6);
const fmt = (n) => Math.floor(n).toLocaleString();
let hudCache = '';
// one of your buildings has a unit ready that does not fit under the army cap
const waitsForRoom = (b) => b.team === 0 && b.progress >= 1 && !b.upgrading && b.spawnT <= 0 && !!bdef(s, b).unit && roomFor(s, 0, faction(s, 0).units[bdef(s, b).unit]) === 0;
function hud() {
  const p = s.players[0];
  const net = netIncome(p);
  const army = armyPop(s, 0), full = army >= UNIT_CAP || s.buildings.some(waitsForRoom);
  const key = [Math.floor(p.gold), p.cheese, army, full, whole(net), Math.floor(s.t)].join();
  if (key !== hudCache) {
    hudCache = key;
    $('gold').textContent = fmt(p.gold);
    $('cheese').textContent = p.cheese;
    $('army').textContent = `${army}/${UNIT_CAP}`;
    $('army').parentElement.classList.toggle('full', full);
    $('income').textContent = `+${whole(net)} / ${ECON.incomeInterval}s`;
    $('clock').textContent = clock(s.t);
    $('clock').classList.toggle('burn', s.t > BURN.start);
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

// ---------- dock ----------
const dock = createDock({ info: $('info'), actions: $('actions'), toast });
const setDock = (info, actions) => dock.show(info, actions);

// The details card, opened by holding a build or upgrade button. Any tap, or Escape, closes it.
function openCard(key) { $('card').innerHTML = buildingCard(s, 0, key); $('card').hidden = false; $('card').scrollTop = 0; }
function closeCard() { $('card').hidden = true; }
let cardScrolls = null; // where a press on the card began: dragging scrolls it, a tap closes it
window.addEventListener('pointerdown', (e) => {
  cardScrolls = $('card').contains(e.target) ? [e.clientX, e.clientY] : null;
  if (!cardScrolls) closeCard();
}, true);
$('card').addEventListener('pointerup', (e) => { if (cardScrolls && Math.hypot(e.clientX - cardScrolls[0], e.clientY - cardScrolls[1]) < 10) closeCard(); });

function refreshDock() {
  if (!s) return;
  const p = s.players[0];
  $('dock').classList.toggle('sheet', ui.mode === 'build' && !!ui.cell);

  if (ui.mode === 'strike') {
    setDock(ui.aim ? `Strike destroys every enemy unit in the circle. You have ${strikesLeft(s, 0)}.` : 'Tap your half of the field to aim the strike.', [
      { label: 'Fire', cls: 'danger', disabled: !ui.aim, go: fireStrike },
      { label: 'Cancel', go: clearSel },
    ]);
    return;
  }

  if (ui.mode === 'intel') {
    const sum = armySummary(s, 0);
    setDock(armyHTML(sum, matchups(s, 0, sum)), [{ label: 'Close', go: clearSel }]);
    return;
  }

  if (ui.mode === 'build' && ui.cell) {
    const f = faction(s, 0);
    const keys = f.buildOrder;
    const info = ui.card ? buildSummary(s, 0, ui.card) : 'Tap a building twice to build it. Hold it for all details.';
    setDock(info, keys.map((k) => {
      const d = f.buildings[k], lock = locked(s, 0, k), ok = !lock && canAfford(p, d.cost);
      return {
        label: d.name, hold: () => openCard(k),
        sub: `${buildingChips(f, k)}<span class="cr">${ui.card === k ? `<span class="c">${ok ? 'Tap to build' : lock ? 'Locked' : 'Not enough'}</span>` : buildingMarks(f, k) + costHTML(d.cost)}</span>`, // selected: the words above say it cls: (ui.card === k ? 'sel ' : '') + (ok ? '' : 'short'),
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
    if (!e || isHidden(s, 0, e)) { clearSel(); return; } // gone, or an enemy that went out of sight
    if (isUnit(e)) {
      const note = (e.bought ? ' Bought at the Black Market.' : '') + (e.raised ? ' Raised from the dead: gone for good when it dies.' : divides(s, e) ? ` ${divisionText(FACTIONS[e.from ?? s.players[e.team].faction])}` : e.evo ? ` Evolved: ${evolvedText(e.evo)}.` : '');
      setDock(`${e.team === 0 ? 'Your' : 'Enemy'} ${unitLine(udef(s, e), FACTIONS[e.from ?? s.players[e.team].faction].units)}${note} Current HP ${Math.ceil(e.hp)}.`, [{ label: 'Close', go: clearSel }]);
      return;
    }
    const d = bdef(s, e);
    if (e.castle) {
      setDock(`<b>${e.team === 0 ? 'Your' : 'Enemy'} castle</b>: ${Math.ceil(e.hp)} / ${e.max} HP, Fortified. Lose it and you lose the match.`, [{ label: 'Close', go: clearSel }]);
      return;
    }
    if (e.tower) {
      setDock(`<b>${e.team === 0 ? 'Your' : 'Enemy'} tower</b>: ${Math.ceil(e.hp)} / ${e.max} HP, Fortified. ${towerLine()}`, [{ label: 'Close', go: clearSel }]);
      return;
    }
    let status;
    if (e.progress < 1) status = `Building ${Math.floor(e.progress * 100)}%.`;
    else if (e.upgrading) status = `Upgrading to ${faction(s, e.team).buildings[e.upgrading.key].name}.`;
    else if (d.unit && e.team === 0) { // enemy timers stay hidden
      if (legendaryAlive(s, e)) status = `Your ${faction(s, 0).units[d.unit].name} is alive. The next one starts when it dies.`;
      else status = waitsForRoom(e) ? `Waiting for room: takes ${faction(s, 0).units[d.unit].pop ?? 1}, your army has ${armyPop(s, 0)} of ${UNIT_CAP}.` : `Next unit in ${Math.ceil(Math.max(0, e.spawnT))}s.`;
    }
    else if (d.market && e.team === 0) {
      const wait = marketReadyIn(s, 0);
      status = wait > 0 ? `Closed for ${Math.ceil(wait)}s.` : marketOffers(s, 0).length ? 'Open: tap a unit to buy it.' : 'Nothing to sell: the enemy has no finished unit building.';
    }
    else status = '';
    // live status first, so it is never the line cut off at the bottom
    const info = `<b>${e.team === 0 ? '' : 'Enemy · '}HP ${Math.ceil(e.hp)} / ${Math.ceil(e.max)}. ${status}</b><br>${buildingLine(s, e.team, e.key)}`;
    const acts = [];
    if (e.team === 0) {
      if (e.progress >= 1 && !e.upgrading) for (const k of d.upgrades || []) {
        const nd = faction(s, 0).buildings[k];
        acts.push({ label: `Upgrade: ${nd.name}`, sub: `${buildingChips(faction(s, 0), k)}<span class="cr">${buildingMarks(faction(s, 0), k)}${costHTML(nd.cost)}</span>`, cls: `primary wide${canAfford(p, nd.cost) ? '' : ' short'}`, hold: () => openCard(k),
          go: () => { const err = upgrade(s, 0, e.id, k); if (err) toast(err); refreshDock(); } });
      }
      if (d.market && e.progress >= 1) {
        const closed = marketReadyIn(s, 0) > 0, ef = faction(s, 1);
        for (const o of marketOffers(s, 0)) {
          acts.push({ id: `buy-${o.key}`, label: `Buy ${o.def.name}`, sub: `${typeChips(o.def, ef.units)}<span class="cr">${marksHTML(o.def)}${costHTML({ gold: o.price })}</span>`,
            cls: p.gold >= o.price && !closed ? '' : 'short', disabled: closed,
            go: () => { const err = buy(s, 0, o.key); if (err) toast(err); refreshDock(); } });
        }
      }
      if (e.progress >= 1 && !e.upgrading) {
        // two taps, because selling cannot be undone; the label change also makes the dock's tap
        // guard ignore a fast double tap (src/ui/dock-guard.js)
        const wait = sellLock(s, e);
        const armed = ui.sellArm?.id === e.id && performance.now() - ui.sellArm.at < SELL_ARM_MS;
        acts.push({ label: wait > 0 ? `Sell: under attack (${Math.ceil(wait)}s)` : armed ? 'Tap again to sell' : 'Sell',
          sub: costHTML({ gold: Math.floor(sellValue(e)) }), cls: armed ? 'danger' : '', disabled: wait > 0,
          go: () => {
            if (!armed) { ui.sellArm = { id: e.id, at: performance.now() }; refreshDock(); return; }
            const err = sell(s, 0, e.id);
            if (err) { toast(err); refreshDock(); } else clearSel();
          } });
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

  setDock(armyLine(armySummary(s, 0)) || `Tap a square in your grid to build. Tap any unit or building for details.`, [
    { id: 'intel', label: 'Enemy army', go: () => { clearSel(); ui.mode = 'intel'; refreshDock(); } },
    { id: 'strike', label: strikesLeft(s, 0) ? `Strike (${strikesLeft(s, 0)})` : strikeBackIn(s, 0) === Infinity ? 'No Strike left' : `Strike in ${clock(Math.ceil(strikeBackIn(s, 0)))}`, cls: 'danger', disabled: strikesLeft(s, 0) <= 0, go: () => { clearSel(); ui.mode = 'strike'; refreshDock(); } },
    { id: 'speed', label: `Speed ${speed}×`, go: () => { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; refreshDock(); } },
  ]);
}

function clearSel() {
  ui.mode = 'idle'; ui.cell = null; ui.ghost = null; ui.selected = 0; ui.aim = null; ui.card = null; ui.sellArm = null;
  refreshDock();
}

function fireStrike() {
  const err = strike(s, 0, ui.aim.x, ui.aim.y);
  if (err) toast(err);
  clearSel();
}

// ---------- input ----------
attachFieldInput(cv, view, (sx, sy) => {
  if (!s || s.over || !view.w) return;
  const [x, y] = view.toWorld(sx, sy);
  dock.exempt(); // the dock changes because of this tap: the next dock tap is a fresh decision
  tap(x, y);
  refreshDock(); // apply the change now, while it still counts as caused by this tap
});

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
    if (isHidden(s, 0, u)) continue;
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
const KEY_PAN = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
window.addEventListener('keydown', (e) => {
  usingKeys = true;
  // arrows scroll the field, + and - zoom, 0 goes back to the starting view (not while a menu is open
  // or a dock button has focus, where arrows and keys belong to the page)
  if ($('overlay').hidden && !$('dock').contains(document.activeElement)) {
    if (KEY_PAN[e.key]) { view.pan(...KEY_PAN[e.key]); e.preventDefault(); return; }
    if (e.key === '+' || e.key === '=') { view.zoomAt(1.25, view.w / 2, view.h / 2); return; }
    if (e.key === '-') { view.zoomAt(0.8, view.w / 2, view.h / 2); return; }
    if (e.key === '0') { view.home(); return; }
  }
  if (e.key !== 'Escape' || e.repeat) return;
  if (!$('card').hidden) { closeCard(); return; }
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
  showPicked();
  $('overlay').hidden = false;
  closeCard();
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
  dock.exempt();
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

// ---------- faction picker ----------
// one list per side (the phone's own chooser): five names do not fit a phone's row, and more will come
$('factionRows').innerHTML = ['Your faction', 'Enemy faction'].map((who, team) => `<label class="choose"><span>${team ? 'Enemy' : 'You'} · <b></b></span><select data-team="${team}" aria-label="${who}">${
  Object.values(FACTIONS).map((f) => `<option value="${f.id}">${f.name}</option>`).join('')}</select></label>`).join('');
$('factionRows').addEventListener('change', (e) => {
  const b = e.target.closest('select[data-team]');
  if (!b) return;
  picked[+b.dataset.team] = b.value;
  save(FACTION_KEYS[+b.dataset.team], b.value);
  showPicked();
});
function showPicked() {
  for (const b of $('factionRows').querySelectorAll('select')) { b.value = picked[+b.dataset.team]; b.parentNode.querySelector('b').textContent = FACTIONS[b.value].quirk; }
  const later = s && !s.over && s.players.some((p, i) => p.faction !== picked[i]);
  $('factionNote').textContent = (later ? 'Used from the next match. ' : '') + FACTIONS[picked[0]].blurb;
}

// ---------- full screen ----------
// A page may refuse it (iPhones have no full screen for pages, and an embedding page can forbid it),
// so the buttons only show where the browser says it is allowed, and a refusal is only a toast.
const root = document.documentElement;
const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function toggleFull() {
  try {
    if (isFull()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch { $('fsMenu').textContent = 'Full screen was refused here'; toast('Full screen was refused here'); return; }
  // Android turns the screen sideways by itself once full screen; elsewhere this is refused, which is fine
  try { await screen.orientation.lock('landscape'); } catch { /* not supported */ }
}
function showFull() {
  const on = isFull();
  $('fsMenu').textContent = on ? 'Exit full screen' : 'Full screen';
  $('fsBtn').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  $('fsBtn').classList.toggle('on', on);
}
for (const id of ['fsBtn', 'fsMenu', 'fsRotate']) { $(id).hidden = !canFull; $(id).addEventListener('click', toggleFull); }
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, showFull);
showFull();

function startMatch() {
  crashed = false;
  dock.exempt();
  s = newGame({ difficulty, factions: [...picked] });
  view.home();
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
  const p = s.players[0];
  overlay(`${result} after ${clock(s.t)}. You trained ${p.spawned} unit${p.spawned === 1 ? '' : 's'}, killed ${p.kills}, and ended on +${whole(netIncome(p))} income.`, [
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
    if (!['units', 'buildings', 'shots', 'scrap', 'fx'].every((k) => Array.isArray(saved[k]))) return false;
    const has = (team, key) => own(faction(saved, team).buildings, key);
    for (const b of saved.buildings) {
      if (!isFixed(b) && !has(b.team, b.key)) return false;
      if (b.upgrading && !has(b.team, b.upgrading.key)) return false;
    }
    for (const u of saved.units) if (u.from ? !own(FACTIONS, u.from) || !own(FACTIONS[u.from].units, u.key) : !own(faction(saved, u.team).units, u.key)) return false;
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
