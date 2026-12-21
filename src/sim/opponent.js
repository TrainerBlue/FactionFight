// Computer opponent. It plays through the same commands as a person and sees
// the same information (the visible armies), with no resource bonus.

import { GRID, DAMAGE, FIELD } from '../rules.js';
import { faction, build, upgrade, strike, canAfford, buildingAt, bdef, udef, len, isHidden } from './game.js';
import { grossIncome } from './economy.js';
import { rng } from './rng.js';

// Hard plays the strongest settings found in AI-vs-AI testing. Easier levels play the same way but
// keep a reserve of gold before building, so their army grows more slowly. (Leaning harder on
// counters, boxing earlier or striking sooner all made the opponent weaker in testing, so they are
// not used as difficulty; see docs/open-questions.md.)
export const LEVELS = {
  // reserve: gold kept back before any build. How often each level beats the others: README,
  // Tuning notes (node tools/ladder.mjs).
  easy: { think: 4.0, counter: 0.2, boxAt: 30, strikeAt: 14, upgradeChance: 0.25, reserve: 200 },
  normal: { think: 4.0, counter: 0.2, boxAt: 30, strikeAt: 14, upgradeChance: 0.25, reserve: 100 },
  hard: { think: 4.0, counter: 0.2, boxAt: 30, strikeAt: 14, upgradeChance: 0.25, reserve: 0 },
};

export function stepOpponent(s, team, dt) {
  const L = LEVELS[s.difficulty] || LEVELS.normal;
  const ai = (s.ai[team] ||= { t: 1.5, plan: null });
  ai.t -= dt;
  if (ai.t > 0 || s.over) return;
  ai.t = L.think * (0.8 + rng(s) * 0.4);

  const p = s.players[team], f = faction(s, team);
  const enemyUnits = s.units.filter((u) => u.team !== team && !isHidden(s, team, u)); // what it can see
  const inMyHalf = enemyUnits.filter((u) => (team === 1 ? u.y < FIELD.h / 2 : u.y > FIELD.h / 2));

  // 1. Rescue Strike on a big push into our half
  if (p.strikes > 0 && inMyHalf.length >= L.strikeAt) {
    const c = densest(inMyHalf);
    if (!strike(s, team, c.x, c.y)) return;
  }

  // 2. Decide what to save for, then build it once affordable
  // re-plan if the plan went stale, or if it has waited too long while under pressure
  const waited = ai.plan ? s.t - ai.plan.at : 0;
  if (!ai.plan || !stillValid(s, team, ai.plan) || waited > 20 || (waited > 6 && inMyHalf.length >= 3)) {
    ai.plan = choosePlan(s, team, L, enemyUnits, inMyHalf);
    if (ai.plan) ai.plan.at = s.t;
  }
  const plan = ai.plan;
  if (!plan) return;
  const cost = f.buildings[plan.key].cost;
  if (!canAfford(p, { ...cost, gold: (cost.gold || 0) + L.reserve })) return;

  let err;
  if (plan.upgradeOf) err = upgrade(s, team, plan.upgradeOf, plan.key);
  else {
    const cell = pickCell(s, team, f.buildings[plan.key]);
    err = cell ? build(s, team, plan.key, cell.cx, cell.cy) : 'grid full';
  }
  ai.plan = null;
  return err;
}

function stillValid(s, team, plan) {
  if (!plan.upgradeOf) return true;
  const b = s.buildings.find((x) => x.id === plan.upgradeOf);
  return b && b.progress >= 1 && !b.upgrading;
}

function choosePlan(s, team, L, enemyUnits, inMyHalf) {
  const p = s.players[team], f = faction(s, team);
  const mine = s.buildings.filter((b) => b.team === team && !b.castle);
  const count = (kind) => mine.filter((b) => bdef(s, b).kind === kind).length;
  const keys = f.buildOrder;
  const keyOf = (kind) => keys.find((k) => f.buildings[k].kind === kind);
  const lumberOK = (k) => p.lumber >= (f.buildings[k].cost.lumber || 0);
  const gridFull = mine.length >= GRID.cols * GRID.rows;
  const upgradePlan = () => {
    const up = mine.filter((b) => b.progress >= 1 && !b.upgrading && bdef(s, b).upgrades?.length);
    if (!up.length) return null;
    const b = up[Math.floor(rng(s) * up.length)];
    return { key: bdef(s, b).upgrades[0], upgradeOf: b.id };
  };
  // with no free cell, upgrading is the only useful move
  if (gridFull) return upgradePlan();

  // economy: a Treasure Box once income is high enough
  const boxKey = keys.find((k) => f.buildings[k].box);
  if (boxKey && lumberOK(boxKey) && grossIncome(p) >= L.boxAt + p.boxes * 12 && p.boxes < 4) return { key: boxKey };

  // defence: a tower when enemies are in our half
  const towerKey = keyOf('tower');
  if (towerKey && lumberOK(towerKey) && inMyHalf.length >= 3 && count('tower') < 4) return { key: towerKey };

  // legendary once the base is established
  const legKey = keys.find((k) => f.buildings[k].legendary);
  if (legKey && p.cheese > 0 && mine.length >= 8) return { key: legKey };

  // upgrade an existing trainer
  if (rng(s) < L.upgradeChance) {
    const plan = upgradePlan();
    if (plan) return plan;
  }

  // a new trainer, weighted toward countering the enemy's armor
  const trainers = keys.filter((k) => {
    const d = f.buildings[k];
    return (d.kind === 'trainer' || d.kind === 'siege') && !d.legendary && !d.upgradeOnly;
  });
  const armorCount = {};
  for (const u of enemyUnits) { const a = udef(s, u).armor; armorCount[a] = (armorCount[a] || 0) + 1; }
  const total = enemyUnits.length || 1;
  let best = null, bestScore = -Infinity;
  for (const k of trainers) {
    const ud = f.units[f.buildings[k].unit];
    let counter = 0;
    for (const a in armorCount) counter += (DAMAGE[ud.atk][a] ?? 1) * (armorCount[a] / total);
    const score = L.counter * counter + (1 - L.counter) * rng(s) * 1.5 + rng(s) * 0.3;
    if (score > bestScore) { bestScore = score; best = k; }
  }
  return best ? { key: best } : null;
}

function pickCell(s, team, d) {
  const free = [];
  for (let cy = 0; cy < GRID.rows; cy++)
    for (let cx = 0; cx < GRID.cols; cx++) if (!buildingAt(s, team, cx, cy)) free.push({ cx, cy });
  if (!free.length) return null;
  // towers go near the lane, boxes far back, the rest in the middle rows near the centre
  const want = d.kind === 'tower' ? 0 : d.box ? GRID.rows - 1 : 1.5;
  let best = null, bestCost = Infinity;
  for (const c of free) {
    const v = Math.abs(c.cy - want) * 2 + Math.abs(c.cx + 0.5 - GRID.cols / 2) * 0.4 + rng(s) * 1.5;
    if (v < bestCost) { bestCost = v; best = c; }
  }
  return best;
}

function densest(units) {
  let best = units[0], n = -1;
  for (const a of units) {
    const k = units.filter((b) => len(a.x - b.x, a.y - b.y) < 2).length;
    if (k > n) { n = k; best = a; }
  }
  return { x: best.x, y: best.y };
}
