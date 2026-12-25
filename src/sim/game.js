// The simulation. Pure data in `s` (JSON-safe, so a match can be snapshotted),
// advanced in fixed steps by step(). Rendering and input never change `s` directly:
// they call the command functions at the bottom.

import {
  FIELD, GRID, GRID_Y, CASTLE_POS, TOWER, TOWER_POS, BURN, COLLAPSE, CASTLE, TICK, ECON, STRIKE, UNIT_CAP, AI_RANGES, DAMAGE, TUNE, UPGRADE, SELL, ARMOR_PER_POINT, BACK_ROW_RANGE, HIDE, DASH,
  SPAWN_SLOWDOWN, SPLASH, ATTACK_TYPES,
} from '../rules.js';
import { FACTIONS } from '../factions/index.js';
import { netIncome, grossIncome, incomeGain } from './economy.js';
import { rng } from './rng.js';

export const BUILDING_R = 0.42;
// Bump when saved matches can no longer be restored (renamed keys, new state shape).
export const STATE_VERSION = 13; // 13: Evolution changes armor (older saved matches are dropped)
const CASTLE_R = 0.95;

export function newGame({ seed = Date.now() % 2147483647, factions = ['proving', 'proving'], difficulty = 'normal' } = {}) {
  const s = {
    version: STATE_VERSION, seed, seed0: seed, t: 0, nextId: 1, over: null, difficulty, firstBuilds: 0,
    players: [0, 1].map((team) => ({
      team, faction: factions[team],
      gold: ECON.startGold, cheese: ECON.startCheese,
      baseIncome: ECON.startIncome, boxes: 0, strikes: STRIKE.charges,
      incomeT: ECON.incomeInterval, built: 0, kills: 0, spawned: 0, lastIncome: 0,
    })),
    buildings: [], units: [], shots: [], scrap: [], clouds: [], fx: [], ai: {},
  };
  for (const team of [0, 1]) {
    const p = CASTLE_POS[team];
    s.buildings.push({
      id: s.nextId++, team, key: 'castle', castle: true, x: p.x, y: p.y,
      hp: CASTLE.hp, max: CASTLE.hp, progress: 1,
    });
    for (const at of TOWER_POS[team]) {
      s.buildings.push({ id: s.nextId++, team, key: 'tower', tower: true, x: at.x, y: at.y, hp: TOWER.hp, max: TOWER.hp, progress: 1 });
    }
  }
  return s;
}

// ---------- lookups ----------

// Castles and the fixed towers: part of the map, not built, sold or upgraded by anyone.
export const isFixed = (e) => !!(e.castle || e.tower);
// Everything else either stands in a build grid (cx, cy) or is a unit.
export const isUnit = (e) => e.cx === undefined && !isFixed(e);

export const faction = (s, team) => FACTIONS[s.players[team].faction];
export function bdef(s, b) {
  if (b.castle) return { name: 'Castle', kind: 'castle', hp: CASTLE.hp, armor: CASTLE.armor };
  if (b.tower) return TOWER;
  return faction(s, b.team).buildings[b.key];
}
// A unit's type. Normally from its side's faction; a raised or bought one (`from`) keeps the faction it came
// from, and a copy (Division: `copy`, its share) is a weaker, smaller version of its type.
export function udef(s, u) {
  const d = (u.from ? FACTIONS[u.from] : faction(s, u.team)).units[u.key];
  return u.copy ? copyOf(d, u.copy) : d;
}
// The faction whose trait a unit carries: its side's, or for a unit bought in a market (`bought`) the one
// it was bought from. A raised unit carries none of its old side's (as before markets existed).
const traitFaction = (s, u) => (u.bought ? FACTIONS[u.from] : faction(s, u.team));
// a trainer's timer right now: its base plus 1 s per SPAWN_SLOWDOWN seconds of match time
export const spawnEvery = (s, d) => d.every + (SPAWN_SLOWDOWN ? Math.floor(s.t / SPAWN_SLOWDOWN) : 0);
// how far a trainer is through its current timer, 0 to 1 (spawnLen: the timer's length when set)
export const spawnProgress = (b, d) => Math.min(1, Math.max(0, 1 - Math.max(0, b.spawnT) / (b.spawnLen || d.every)));
export const unitRadius = (d) => 0.2 * (d.size || 1);
// how much of the army cap a unit type uses (UNIT_CAP in rules.js)
const popOf = (d) => d.pop ?? 1;
export function armyPop(s, team) {
  let n = 0;
  for (const u of s.units) if (u.team === team) n += popOf(udef(s, u));
  return n;
}
// how many units of this type still fit under the cap (the small epsilon absorbs float sums of 0.5s)
export const roomFor = (s, team, d) => Math.max(0, Math.floor((UNIT_CAP - armyPop(s, team)) / popOf(d) + 1e-9));
const radiusOf = (s, e) => (e.castle ? CASTLE_R : isUnit(e) ? unitRadius(udef(s, e)) : BUILDING_R);
const defOf = (s, e) => (isUnit(e) ? udef(s, e) : bdef(s, e));
// the share of an attack of type `atk` that gets past d's armor amount or magic resist (rules.js)
export const mitigation = (d, atk) =>
  atk === 'magic' ? 1 - (d.resist || 0) : 1 / (1 + ARMOR_PER_POINT * Math.max(0, d.armorAmt || 0));
export const armorOf = (s, e) => (isUnit(e) ? e.evo?.armor ?? udef(s, e).armor : 'fortified'); // an evolved animal wears another armor
const isFlying = (s, e) => isUnit(e) && !!udef(s, e).fly;

export function cellCenter(team, cx, cy) {
  return { x: cx + 0.5, y: GRID_Y[team](cy) + (team === 0 ? 0.5 : -0.5) };
}

export function cellAt(team, x, y) {
  const cx = Math.floor(x);
  for (let cy = 0; cy < GRID.rows; cy++) {
    const c = cellCenter(team, cx, cy);
    if (cx >= 0 && cx < GRID.cols && Math.abs(c.y - y) <= 0.5 && Math.abs(c.x - x) <= 0.5) return { cx, cy };
  }
  return null;
}

// what stands on a square of a team's grid: a building, or the fixed tower inside the grid
export function buildingAt(s, team, cx, cy) {
  const c = cellCenter(team, cx, cy);
  return s.buildings.find((b) => b.team === team && (b.cx === cx && b.cy === cy
    || b.tower && Math.abs(b.x - c.x) <= 0.5 && Math.abs(b.y - c.y) <= 0.5));
}

function index(s) {
  const m = new Map();
  for (const b of s.buildings) m.set(b.id, b);
  for (const u of s.units) m.set(u.id, u);
  return m;
}

// Distances use sqrt of a sum of squares, not Math.hypot: sqrt, + and * are exactly rounded in
// every JavaScript engine, while hypot may differ in the last bit between engines, and the
// simulation must give the same result everywhere (replays, online play).
export const len = (dx, dy) => Math.sqrt(dx * dx + dy * dy);
const dist = (a, b) => len(a.x - b.x, a.y - b.y);

// Distance from point p to the edge of entity e (castles are rectangles, the rest circles).
function edgeDist(s, p, e) {
  if (e.castle) {
    const dx = Math.max(Math.abs(p.x - e.x) - CASTLE.w / 2, 0), dy = Math.max(Math.abs(p.y - e.y) - CASTLE.h / 2, 0);
    return len(dx, dy);
  }
  return dist(p, e) - radiusOf(s, e);
}

// ---------- step ----------

export function step(s, dt = TICK) {
  if (s.over) return;
  s.t += dt;
  const idx = index(s);

  // income, and the own Strike coming back
  for (const p of s.players) {
    if (p.strikes < STRIKE.charges && p.strikeAt != null && s.t >= p.strikeAt) { p.strikes++; delete p.strikeAt; p.strikeBacks = (p.strikeBacks ?? 0) + 1; }
    p.incomeT -= dt;
    if (p.incomeT <= 0) {
      const inc = netIncome(p);
      p.gold += inc;
      p.lastIncome = inc;
      p.incomeT += ECON.incomeInterval;
      const c = CASTLE_POS[p.team];
      s.fx.push({ kind: 'text', x: c.x, y: c.y + (p.team === 0 ? -0.9 : 0.9), text: `+${Math.floor(inc)}`, color: 'gold', t: 0, life: 1.6 });
    }
  }

  // Everything alive at the start of the step acts in it, even if it is killed partway through,
  // so the order of the lists (who spawned first) never decides who strikes first.
  // Who can see whom is also fixed for the step: reveal timers tick down for everyone first, and a
  // unit that surfaces or reveals itself by attacking does so once every unit has acted.
  const units = s.units.filter((u) => u.hp > 0);
  for (const u of units) if (u.revealT > 0) u.revealT -= dt;
  const after = [];
  for (const b of s.buildings) stepBuilding(s, b, dt, idx);
  for (const u of units) stepUnit(s, u, dt, idx, after);
  for (const f of after) f();
  separate(s);
  stepShots(s, dt, idx);
  stepClouds(s, dt);

  // deaths
  for (const u of s.units) if (u.hp <= 0) onDeath(s, u);
  for (const b of s.buildings) if (b.hp <= 0) onDeath(s, b);
  const dead = s.buildings.filter((b) => b.castle && b.hp <= 0).map((b) => b.team);
  if (dead.length) s.over = { winner: dead.length === 2 ? -1 : 1 - dead[0], t: s.t };
  s.units = s.units.filter((u) => u.hp > 0);
  s.buildings = s.buildings.filter((b) => b.hp > 0);
  salvage(s, dt);
  evolve(s, dt);

  for (const f of s.fx) f.t += dt;
  s.fx = s.fx.filter((f) => f.t < f.life);
}

function stepBuilding(s, b, dt, idx) {
  if (b.hp <= 0) return;
  const burning = s.t > BURN.start && b.progress >= 1 && (BURN.castle || !b.castle);
  if (burning) burn(b, dt);
  if (b.castle) { if (!burning) b.hp = Math.min(b.max, b.hp + CASTLE.regen * dt); return; }
  if (b.tower) { towerAttack(s, b, TOWER, dt, idx); return; }
  const d = bdef(s, b);

  if (b.progress < 1) {
    b.progress = Math.min(1, b.progress + dt / d.build);
    b.hp = Math.min(b.max, b.hp + (b.max * 0.9 * dt) / d.build);
    if (b.progress >= 1) completed(s, b, d, d.cost);
    return;
  }

  if (b.upgrading) {
    const nd = faction(s, b.team).buildings[b.upgrading.key];
    b.upgrading.t += dt;
    if (b.upgrading.t >= UPGRADE.time) {
      const ratio = b.hp / b.max, done = spawnProgress(b, bdef(s, b));
      b.key = b.upgrading.key;
      b.max = nd.hp * TUNE.buildingHp;
      b.hp = b.max * ratio;
      b.upgrading = null;
      completed(s, b, nd, nd.cost);
      if (nd.unit) b.spawnT = nd.every * (1 - done); // the training under way carries on, at the same share
    }
    return;
  }

  if (d.unit) {
    // one legendary unit at a time: the timer starts again when it dies
    if (legendaryAlive(s, b)) { b.spawnT = b.spawnLen = spawnEvery(s, d); return; }
    b.spawnT -= dt;
    if (b.spawnT <= 0) {
      const n = Math.min(d.count || 1, roomFor(s, b.team, faction(s, b.team).units[d.unit]));
      if (n > 0) { // at the cap, the building waits
        for (let i = 0; i < n; i++) spawnUnit(s, b, d.unit, idx);
        b.spawnT = b.spawnLen = spawnEvery(s, d);
      }
    }
  }
}

export const legendaryAlive = (s, b) => {
  const d = bdef(s, b);
  return !!d.legendary && s.units.some((u) => u.team === b.team && u.key === d.unit && u.hp > 0);
};

// Burning never destroys anything: it stops at BURN.floor, and leaves alone what is already lower.
function burn(b, dt) {
  const floor = b.max * BURN.floor;
  if (b.hp > floor) b.hp = Math.max(floor, b.hp - ((b.max - floor) * dt) / BURN.time);
}

// income is kept to whole hundredths, so adding and removing buildings never drifts (e.g. +9.999 shown as +9)
const cents = (n) => Math.round(n * 100) / 100;

function completed(s, b, d, cost) {
  const p = s.players[b.team];
  const inc = incomeGain(d, faction(s, b.team));
  p.baseIncome = cents(p.baseIncome + inc);
  b.incomeValue = (b.incomeValue || 0) + inc; // lost again if the building is destroyed
  if (d.box) p.boxes += 1;
  b.spawnT = b.spawnLen = d.every || 0; // the first unit comes one full timer after completion
  if (p.built === 0) {
    const bonus = ECON.firstBuildBonus[s.firstBuilds++] || 0;
    p.gold += bonus;
  }
  p.built++;
}

function spawnUnit(s, b, key, idx) {
  const d = faction(s, b.team).units[key];
  const dir = b.team === 0 ? -1 : 1;
  const u = {
    id: s.nextId++, team: b.team, key,
    x: b.x + (rng(s) - 0.5) * 0.5, y: b.y + dir * 0.55,
    hp: d.hp, cd: rng(s) * 0.5, target: 0, think: rng(s) * AI_RANGES.think,
  };
  if (d.hide) u.concealed = true;
  const evo = evolvedFor(s, b.team, d);
  if (evo) u.evo = evo; // born with it, keeps it for life
  s.units.push(u);
  idx.set(u.id, u); // so a unit that picks it as a target this step finds it
  s.players[b.team].spawned++;
}

// ---------- who can be seen ----------

// The back row: units whose attack range is at least BACK_ROW_RANGE (rules.js).
export const inBackRow = (d) => d.range >= BACK_ROW_RANGE;

// Hiding (`hide`), one mechanic that factions dress up as invisibility, burrowing, submerging and
// so on. A unit with `hide` starts concealed. Its settings:
//   reveal: 'attack'   stays concealed, but is seen for HIDE.revealAfterAttack s after each attack
//           'surface'  comes out for good when its first target is in range, HIDE.surfaceTime s
//                      before it can attack
//   ambush: n          an attack made while concealed deals n times the damage
//   passUnder: true    while concealed, passes under ground units (neither pushes the other)
//   areaSafe: true     while hidden from the attacker, splash and line hits miss it
// Whether team `viewer` cannot see e right now: an enemy unit that is concealed, with none of
// viewer's detectors in reach. Used by targeting, towers, splash and line hits (areaSafe units),
// chain hits, the enemy army summary and drawing; fog of war will extend it.
export function isHidden(s, viewer, e) {
  if (e.team === viewer || !isUnit(e)) return false;
  return isCloaked(s, e) && !detected(s, viewer, e);
}
// the units team `viewer` can see (all of its own, and enemies that are not hidden)
export const seenUnits = (s, viewer) => s.units.filter((u) => !isHidden(s, viewer, u));
// one of a team's own units that the enemy cannot see without detection (drawn faded)
export const isCloaked = (s, u) => !!u.concealed && !(u.revealT > 0);
const hideOf = (s, u) => udef(s, u).hide || {};
// concealed until it surfaces (reveal: 'surface')
const waitingToSurface = (s, u) => !!u.concealed && hideOf(s, u).reveal === 'surface';
function detected(s, viewer, e) {
  for (const x of s.units) {
    // alive when this step began: one killed in combat during the step still sees until its end
    const r = x.team === viewer && (x.hp > 0 || x.diedAt === s.t) && udef(s, x).detect;
    if (r && dist(x, e) <= r) return true;
  }
  for (const b of s.buildings) {
    const r = b.team === viewer && !b.castle && b.progress >= 1 && bdef(s, b).detect;
    if (r && dist(b, e) <= r) return true;
  }
  return false;
}

// ---------- unit AI ----------

// Whether an attacker type can hit a target that is (or is not) flying. Units say so with `air`
// (default no) and `ground` (default yes); src/sim/intel.js uses the same rule.
export const canHitType = (attackerDef, flying) => (flying ? attackerDef.air ?? false : attackerDef.ground ?? true);
function canHit(s, attackerDef, target) {
  if (target.castle) return true;
  return canHitType(attackerDef, isFlying(s, target));
}

function priority(e) {
  return isUnit(e) || e.tower ? 3 : 1;
}

// gap from a unit's edge to a target's edge: what attack range is measured against
const reachTo = (s, u, d, e) => edgeDist(s, u, e) - unitRadius(d);

// Whether unit u (type d) may attack e at all: an enemy it can hit and see, outside its minimum
// range, and a back-row unit if it hunts only those (or a building, likewise).
function canTarget(s, u, d, e) {
  if (e.team === u.team || e.hp <= 0 || !canHit(s, d, e) || isHidden(s, u.team, e)) return false;
  if (d.minRange && reachTo(s, u, d, e) < d.minRange) return false;
  if (d.hunt === 'buildings' && isUnit(e)) return false;
  if (d.hunt === 'backrow-only' && isUnit(e) && !inBackRow(udef(s, e)) && !(d.burst === 'air' && isFlying(s, e))) return false;
  return true;
}

// A unit keeps its target until that dies, whatever else comes near. It only lets go early of one it
// may no longer attack (hidden, inside its minimum range) or that got away (beyond pursue range).
function keepsTarget(s, u, d, t) {
  return !!t && canTarget(s, u, d, t) && edgeDist(s, u, t) <= Math.max(AI_RANGES.pursue, d.range + 0.3);
}

// Target choice, when it has none. Highest priority first: units and towers (3) over other
// buildings (1), and for a unit that hunts the back row, back-row units above both (4). Among
// equals, by its `pick`: nearest (the default, as in the genre), farthest within attack range (then
// nearest; a unit with a shove counts only what it can move as far), or weakest (least HP, then nearest).
function pickTarget(s, u, d, idx) {
  if (keepsTarget(s, u, d, idx.get(u.target))) return;
  const radius = Math.max(AI_RANGES.acquire, d.range + 0.3);
  let best = null, bestKey = null;
  const consider = (e) => {
    if (!canTarget(s, u, d, e)) return;
    const dd = edgeDist(s, u, e);
    if (dd > radius) return;
    let pri = priority(e);
    if (d.hunt?.startsWith('backrow') && isUnit(e) && inBackRow(udef(s, e))) pri = 4;
    if (d.burst === 'air' && isUnit(e) && isFlying(s, e)) pri = 5; // what its blast is for
    const near = -dd;
    let key;
    if (d.pick === 'farthest') { const inRange = reachTo(s, u, d, e) <= d.range && (!d.shove || moves(s, e)); key = [pri, inRange ? 1 : 0, inRange ? dd : near]; }
    else if (d.pick === 'weakest') key = [pri, -e.hp, near];
    else key = [pri, near];
    if (!bestKey || greater(key, bestKey)) { bestKey = key; best = e; }
  };
  for (const e of s.units) consider(e);
  for (const e of s.buildings) consider(e);
  u.target = best ? best.id : 0;
}
function greater(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function stepUnit(s, u, dt, idx, after) {
  const d = udef(s, u);
  u.cd -= dt;
  u.think -= dt;
  if (u.dash) { dashStep(u, dt); return; } // leaping, pulled or knocked back: nothing else
  if (u.think <= 0) { pickTarget(s, u, d, idx); u.think = AI_RANGES.think; }
  if (d.brood) brood(s, u, d, dt, after);
  if (d.standoff && enemyWithin(s, u, d, d.standoff)) return; // keeps its distance: waits rather than walk in

  let t = idx.get(u.target);
  if (!t || !canTarget(s, u, d, t)) { // target gone, hidden or too close: look again now
    pickTarget(s, u, d, idx);
    t = idx.get(u.target);
  }

  if (d.leap && !u.leapt && !waitingToSurface(s, u)) {
    const e = leapTarget(s, u, d);
    if (e) { // land touching it
      u.leapt = true;
      u.target = e.id;
      startDash(u, e.x - u.x, e.y - u.y, dist(u, e) - unitRadius(d) - radiusOf(s, e) - 0.05, true);
      return;
    }
  }

  if (t) {
    if (reachTo(s, u, d, t) <= d.range) {
      if (waitingToSurface(s, u)) { after.push(() => { u.concealed = false; }); u.cd = Math.max(u.cd, HIDE.surfaceTime); return; }
      if (u.cd <= 0) {
        if (d.selfDestruct) { selfDestruct(s, u, d); return; }
        if (!d.dmg) return; // nothing to hit with: it stands there
        attack(s, u, d, t);
        u.cd = d.cd;
        if (u.concealed) after.push(() => { if (d.hide?.reveal === 'first') u.concealed = false; else u.revealT = HIDE.revealAfterAttack; });
      }
      return;
    }
    moveToward(u, t, d.speed * TUNE.speed * dt);
  } else if (d.minRange && enemyWithin(s, u, d, d.minRange)) {
    // nothing it may shoot, and an enemy too close to shoot: hold rather than walk into the fight
  } else {
    moveToward(u, CASTLE_POS[1 - u.team], d.speed * TUNE.speed * dt);
  }
}

// Leap (once per life): onto the nearest back-row enemy it may attack that is out of attack range
// but within `leap` cells, edge to edge.
function leapTarget(s, u, d) {
  let best = null, bd = Infinity;
  for (const e of s.units) {
    if (!canTarget(s, u, d, e) || !inBackRow(udef(s, e))) continue;
    const r = reachTo(s, u, d, e);
    if (r > d.range && r <= d.leap && r < bd) { bd = r; best = e; }
  }
  return best;
}

// Move l cells along (dx, dy) at DASH.speed; `air` for a leap.
function startDash(u, dx, dy, l, air) {
  const n = len(dx, dy);
  if (!(l > 1e-6) || n < 1e-9) return;
  const v = DASH.speed / n;
  u.dash = { vx: dx * v, vy: dy * v, t: l / DASH.speed, air };
}
function dashStep(u, dt) {
  const k = Math.min(dt, u.dash.t);
  u.x += u.dash.vx * k;
  u.y += u.dash.vy * k;
  u.dash.t -= k;
  if (u.dash.t <= 1e-9) u.dash = null;
}

// A walking trainer (`brood`: { unit, every, within }): while an enemy it can see, unit or building, is
// within `within` cells, it lets out one `unit` every `every` seconds, if the army cap has room. The
// timer only runs near enemies, so the first one comes `every` seconds after it gets there.
function brood(s, u, d, dt, after) {
  const b = d.brood, near = (e) => e.team !== u.team && e.hp > 0 && !isHidden(s, u.team, e) && reachTo(s, u, d, e) < b.within;
  if (!s.units.some(near) && !s.buildings.some(near)) return;
  u.brood = (u.brood ?? b.every) - dt;
  if (u.brood > 1e-9) return;
  u.brood = b.every;
  const c = (u.from ? FACTIONS[u.from] : faction(s, u.team)).units[b.unit];
  if (roomFor(s, u.team, c) < 1) return;
  after.push(() => s.units.push({ id: s.nextId++, team: u.team, key: b.unit, ...kin(u), hp: c.hp, cd: 0, target: 0, think: 0, x: u.x, y: u.y + (u.team ? 0.4 : -0.4) }));
}

function enemyWithin(s, u, d, r) {
  return s.units.some((e) => e.team !== u.team && e.hp > 0 && !isHidden(s, u.team, e) && reachTo(s, u, d, e) < r);
}

function moveToward(u, p, step) {
  const dx = p.x - u.x, dy = p.y - u.y, l = len(dx, dy);
  if (l < 1e-6) return;
  const k = Math.min(1, step / l);
  u.x += dx * k;
  u.y += dy * k;
}

function separate(s) {
  const us = s.units, n = us.length;
  const rad = new Float64Array(n), fly = new Uint8Array(n); // layer: ground, air, underground
  for (let i = 0; i < n; i++) { const d = udef(s, us[i]); rad[i] = unitRadius(d); fly[i] = d.hide?.passUnder && us[i].concealed ? 2 : d.fly || us[i].dash?.air ? 1 : 0; }
  for (let i = 0; i < n; i++) {
    const a = us[i], ra = rad[i], fa = fly[i];
    for (let j = i + 1; j < n; j++) {
      const b = us[j];
      if (fa !== fly[j]) continue;
      const rb = rad[j];
      const dx = b.x - a.x, dy = b.y - a.y, dd = len(dx, dy), min = (ra + rb) * 0.9;
      if (dd > 0 && dd < min) {
        const push = (min - dd) / 2, nx = dx / dd, ny = dy / dd;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
    a.x = Math.max(0.15, Math.min(FIELD.w - 0.15, a.x));
    a.y = Math.max(0.1, Math.min(FIELD.h - 0.1, a.y));
  }
}

// ---------- combat ----------

// Melee attacks land at once; everything else fires a projectile that homes on the target.
// Extra targets for one hit (`spread`), one mechanic in three shapes:
//   { shape: 'splash', radius }              everything around the impact (rings in SPLASH, rules.js)
//   { shape: 'chain', jumps, range, falloff } hops on from the unit hit (chainHit)
//   { shape: 'line', length }                 everything on the line through the target (lineHit)
const splashOf = (d) => (d.spread?.shape === 'splash' ? d.spread.radius : 0);
const isMelee = (d) => d.range <= 0.8 && !splashOf(d);

function attack(s, src, d, t) {
  // `hide.ambush`: times the damage of an attack made while still concealed
  if (src.concealed && d.hide?.ambush) d = { ...d, dmg: d.dmg * d.hide.ambush };
  // where the attack came from: a shove pushes along it, a line hit runs along it
  const o = { x: src.x, y: src.y, r: radiusOf(s, src) };
  if (d.cloud) (s.clouds ??= []).push({ x: t.x, y: t.y, r: d.cloud.radius, team: src.team, atk: d.atk, dps: cloudDamage(d) / d.cloud.lasts, t: d.cloud.lasts, life: d.cloud.lasts, ground: d.ground ?? true, air: d.air ?? false });
  if (isMelee(d)) {
    strikeTarget(s, src.team, d, t, d.dmg, o);
    return;
  }
  const sh = { x: src.x, y: src.y, target: t.id, tx: t.x, ty: t.y, team: src.team, atk: d.atk, dmg: d.dmg, splash: splashOf(d), ground: d.ground ?? true, air: d.air ?? false, speed: d.atk === 'siege' ? 5 : 9 };
  if (d.groundShare != null) sh.groundShare = d.groundShare;
  if (canMark(s, src, d)) sh.mark = { by: src.id, within: d.raise.within };
  if (d.shove || (d.spread && !sh.splash)) { // what the hit carries beyond its damage
    sh.o = o;
    if (d.shove) sh.shove = d.shove;
    if (!sh.splash && d.spread) sh.spread = d.spread;
  }
  s.shots.push(sh);
}

// Self-destruct (`selfDestruct`): its one attack is itself. It goes off where it stands, with its
// splash if it has any, and dies. Nobody is paid a bounty for that, only for shooting it first.
// With `burst: 'air'` the blast hurts flyers only, whatever it went off over.
function selfDestruct(s, u, d) {
  const airOnly = d.burst === 'air';
  if (splashOf(d) && d.dmg) splash(s, { tx: u.x, ty: u.y, team: u.team, atk: d.atk, dmg: d.dmg, splash: splashOf(d), ground: !airOnly && (d.ground ?? true), air: airOnly || (d.air ?? false), airOnly });
  u.hp = 0;
  u.gone = true; // used itself up: leaves no scrap
}

function towerAttack(s, b, d, dt, idx) {
  b.cd = (b.cd || 0) - dt;
  // range is measured edge to edge, the same way units measure theirs
  const gap = (u) => dist(b, u) - BUILDING_R - unitRadius(udef(s, u));
  let t = idx.get(b.target);
  if (!t || t.hp <= 0 || gap(t) > d.range || isHidden(s, b.team, t)) {
    t = null;
    let bd = Infinity;
    for (const u of s.units) {
      if (u.team === b.team || u.hp <= 0 || !canHit(s, d, u) || isHidden(s, b.team, u)) continue;
      const dd = gap(u);
      if (dd <= d.range && dd < bd) { bd = dd; t = u; }
    }
    b.target = t ? t.id : 0;
  }
  if (t && b.cd <= 0) { attack(s, b, d, t); b.cd = d.cd; } // tower range is above melee, so it always shoots
}

function stepShots(s, dt, idx) {
  for (const sh of s.shots) {
    const t = idx.get(sh.target);
    if (t && t.hp > 0) { sh.tx = t.x; sh.ty = t.y; }
    const dx = sh.tx - sh.x, dy = sh.ty - sh.y, l = len(dx, dy), stepL = sh.speed * dt;
    if (l <= stepL) {
      sh.done = true;
      if (sh.splash) splash(s, sh);
      else if (t && t.hp > 0) {
        if (sh.mark && isUnit(t)) t.mark = { by: sh.mark.by, until: s.t + sh.mark.within };
        strikeTarget(s, sh.team, sh, t, sh.dmg, sh.o);
      }
    } else { sh.x += (dx / l) * stepL; sh.y += (dy / l) * stepL; }
  }
  s.shots = s.shots.filter((x) => !x.done);
}

function splash(s, sh) {
  s.fx.push({ kind: 'ring', x: sh.tx, y: sh.ty, r: sh.splash, t: 0, life: 0.35 });
  const p = { x: sh.tx, y: sh.ty };
  for (const e of [...s.units, ...s.buildings]) {
    if (e.team === sh.team || e.hp <= 0) continue;
    if (areaSafe(s, sh.team, e)) continue;
    const fly = isFlying(s, e);
    if (fly && !sh.air) continue;
    if (!fly && (sh.airOnly || (!sh.ground && !e.castle))) continue;
    const dd = edgeDist(s, p, e);
    const ring = SPLASH.find(([r]) => dd <= r * sh.splash);
    if (ring) { hit(s, sh.team, sh, e, sh.dmg * ring[1]); shove(s, sh, e, sh.o); }
  }
}

// a unit that splash and line hits miss: areaSafe, and hidden from the attacking team
const areaSafe = (s, team, e) => isUnit(e) && !!hideOf(s, e).areaSafe && isHidden(s, team, e);

// One attack landing on its target (melee, or a shot without splash): the damage, then what the
// attacker adds. `d` is the attacker's type or its shot; `o` is where the attack came from.
function strikeTarget(s, team, d, t, dmg, o) {
  hit(s, team, d, t, dmg);
  shove(s, d, t, o);
  if (d.spread?.shape === 'line') lineHit(s, team, d, t, dmg, o);
  if (d.spread?.shape === 'chain') chainHit(s, team, d, t, dmg);
}

// Shove (`shove`, in cells): each unit the hit damages moves that far away from the attacker
// (knockback), or toward it if negative (pull), stopping when they touch. Units only, not Heavy
// armor; magic resist shortens it. Splash and line hits shove every unit they damage; chain jumps
// do not.
const moves = (s, e) => isUnit(e) && armorOf(s, e) !== 'heavy';
function shove(s, d, e, o) {
  if (!d.shove || !o || !moves(s, e) || e.hp <= 0) return;
  const ed = udef(s, e);
  const dx = e.x - o.x, dy = e.y - o.y, l = len(dx, dy), far = Math.abs(d.shove) * (1 - (ed.resist || 0));
  if (d.shove < 0) startDash(e, -dx, -dy, Math.min(far, l - o.r - unitRadius(ed)), false);
  else startDash(e, dx, dy, far, false);
}

// Line hit: every enemy unit touching the line from the attacker through the target and `length`
// cells beyond takes the damage, once: in full, or `share` of it for all but the target.
function lineHit(s, team, d, t, dmg, o) {
  const dx = t.x - o.x, dy = t.y - o.y, l = len(dx, dy);
  if (l < 1e-6) return;
  const ux = dx / l, uy = dy / l, end = l + d.spread.length;
  s.fx.push({ kind: 'line', x: o.x, y: o.y, x2: o.x + ux * end, y2: o.y + uy * end, atk: d.atk, t: 0, life: 0.3 });
  for (const e of s.units) {
    if (e === t || e.team === team || e.hp <= 0 || !canHit(s, d, e) || areaSafe(s, team, e)) continue;
    const a = Math.max(0, Math.min(end, (e.x - o.x) * ux + (e.y - o.y) * uy)); // nearest point on the line
    if (len(e.x - (o.x + ux * a), e.y - (o.y + uy * a)) <= unitRadius(udef(s, e))) {
      hit(s, team, d, e, dmg * (d.spread.share ?? 1));
      shove(s, d, e, o);
    }
  }
}

// Chain hit: from the unit just hit, the damage jumps to the nearest enemy unit it can see and
// hit within `range` (centre to edge) that this chain has not hit yet, times `falloff` each jump.
function chainHit(s, team, d, t, dmg) {
  const { jumps, range, falloff } = d.spread;
  const done = new Set([t.id]);
  let from = t;
  for (let j = 0; j < jumps; j++) {
    let next = null, best = Infinity;
    for (const e of s.units) {
      if (done.has(e.id) || e.team === team || e.hp <= 0 || !canHit(s, d, e) || isHidden(s, team, e)) continue;
      const gap = edgeDist(s, from, e);
      if (gap <= range && gap < best) { best = gap; next = e; }
    }
    if (!next) return;
    dmg *= falloff;
    s.fx.push({ kind: 'chain', x: from.x, y: from.y, x2: next.x, y2: next.y, atk: d.atk, t: 0, life: 0.3 });
    hit(s, team, d, next, dmg);
    done.add(next.id);
    from = next;
  }
}

function hit(s, team, d, t, dmg) {
  const mult = DAMAGE[d.atk]?.[armorOf(s, t)] ?? 1;
  const late = !isUnit(t) && s.t >= COLLAPSE.start ? COLLAPSE.damage : 1;
  const low = d.groundShare != null && !isFlying(s, t) ? d.groundShare : 1; // `groundShare`: its damage to all but flyers
  t.hp -= dmg * mult * mitigation(defOf(s, t), d.atk) * late * low;
  t.lastAtk = d.atk;
  if (t.cx !== undefined) t.hitAt = s.t; // a building under attack cannot be sold for a while
  if (t.hp <= 0 && !t.killedBy) { t.killedBy = team + 1; t.diedAt = s.t; }
}

function onDeath(s, e) {
  const killer = e.killedBy ? e.killedBy - 1 : null;
  if (e.castle) return; // the winner is decided in step(), after every death this tick; draw.js shows the ruins
  let bounty;
  if (e.tower) bounty = 0; // a lost tower is setback enough; paying for it too would feed the leader
  else if (!isUnit(e)) {
    // a building's own bounty if its faction file sets one, else 20% of the gold put into it (the
    // genre sets each by hand; 20% is what most of its base buildings pay). Paid even mid-construction.
    bounty = bdef(s, e).bounty ?? (e.invested?.gold || 0) * 0.2;
    if (killer !== null && killer !== e.team) pressCrew(s, killer, e);
    loseBuilding(s, e);
  } else {
    bounty = (udef(s, e).bounty || 0) * (killer !== null ? faction(s, killer).trait?.plunder?.bounty ?? 1 : 1); // Plunder: more for units
    countDeath(s, e);
    if (divides(s, e)) { divide(s, e); bounty = 0; } // paid as the copies die
    else { spill(s, e); leaveScrap(s, e); raise(s, e); }
  }
  if (killer !== null && killer !== e.team) {
    // bounty is taxed at the killer's current income tax rate (not rounded, like income)
    const kp = s.players[killer], gross = grossIncome(kp);
    bounty *= gross > 0 ? netIncome(kp) / gross : 1;
    kp.gold += bounty;
    if (isUnit(e) && !e.copy) s.players[killer].kills++; // a unit and its copies are one kill
    if (bounty >= 1 && killer === 0) s.fx.push({ kind: 'text', x: e.x, y: e.y, text: `+${Math.floor(bounty)}`, color: 'gold', t: 0, life: 0.9 });
  }
  s.fx.push({ kind: 'death', x: e.x, y: e.y, team: e.team, t: 0, life: 0.5, big: !isUnit(e) });
}

// On death (`spill`: { unit, count }): other units of its faction come out where it fell. They count
// no more against the army cap together than it did (src/factions/check.js), so there is always room.
function spill(s, e) {
  const { spill: sp } = udef(s, e);
  if (!sp) return;
  const d = (e.from ? FACTIONS[e.from] : faction(s, e.team)).units[sp.unit];
  for (let i = 0; i < sp.count; i++) {
    s.units.push({
      id: s.nextId++, team: e.team, key: sp.unit, ...kin(e), hp: d.hp, cd: 0, target: 0, think: 0,
      x: Math.max(0.15, Math.min(FIELD.w - 0.15, e.x + (rng(s) - 0.5) * 0.7)), y: e.y + (rng(s) - 0.5) * 0.7,
    });
  }
}

// what a unit hands on to those that come out of it (copies, bombers): the faction it was raised or bought from
const kin = (e) => (e.from ? { from: e.from, ...(e.bought ? { bought: true } : {}) } : {});

// ---------- Division (faction trait: { share }) ----------
// The first death of a unit of a faction with this trait splits it into two copies with `share` of
// its HP and damage, half its bounty and half its army-cap count. Copies die for good, and so do
// legendaries, raised units and anything a Strike hits.
const SPLIT_GAP = 0.18; // cells each copy stands to the side of where the unit fell
const copies = new WeakMap(); // unit type -> { share: copy type }
function copyOf(d, share) {
  let made = copies.get(d);
  if (!made) copies.set(d, made = {});
  return (made[share] ||= Object.create(d, { // whatever is not listed here is the original's
    name: { get: () => `${d.name} copy` },
    hp: { get: () => d.hp * share }, dmg: { get: () => d.dmg * share }, bounty: { get: () => (d.bounty || 0) / 2 },
    pop: { get: () => popOf(d) / 2 }, size: { get: () => (d.size || 1) * 0.75 }, raise: { value: undefined },
  }));
}
const isLegend = (f, key) => Object.values(f.buildings).some((b) => b.legendary && b.unit === key);
// A unit that used itself up leaves no copies, unless its type says what it leaves (`leaves`: the
// copies are of that unit type, not its own; the Drifter drops ground troops this way).
export const divides = (s, e) => !!traitFaction(s, e).trait?.division && !e.copy && !e.raised && !e.struck && (!e.gone || !!udef(s, e).leaves) && !isLegend(traitFaction(s, e), e.key);
function divide(s, e) {
  const copy = traitShare(s, e.team, 'division', traitFaction(s, e)), key = udef(s, e).leaves || e.key;
  for (const side of [-1, 1]) {
    const u = { id: s.nextId++, team: e.team, key, copy, ...kin(e), x: Math.max(0.15, Math.min(FIELD.w - 0.15, e.x + side * SPLIT_GAP)), y: e.y, cd: 0.3, target: 0, think: 0 };
    u.hp = udef(s, u).hp;
    s.units.push(u);
  }
}

// ---------- raising (`raise`: { within, share, cooldown }) ----------
// A shot of a unit with `raise` marks the unit it hits. If that one dies for good within `within`
// seconds, it comes back on the raiser's side with `share` of its HP and stays until killed. Then the
// raiser cannot mark for `cooldown` seconds. Not raised: legendaries, units that open or blow
// themselves up, anything a Strike hits, and what does not fit under the army cap.
const canMark = (s, u, d) => !!d.raise && (u.readyAt || 0) <= s.t;
function raise(s, e) {
  const m = e.mark;
  if (!m || m.until < s.t || e.struck || e.gone) return;
  const by = s.units.find((u) => u.id === m.by && u.hp > 0), d = udef(s, e), from = e.from ?? s.players[e.team].faction;
  if (!by || by.readyAt > s.t || d.spill || d.brood || isLegend(FACTIONS[from], e.key) || roomFor(s, by.team, d) < 1) return;
  const { share, cooldown } = udef(s, by).raise;
  const u = { id: s.nextId++, team: by.team, key: e.key, from, raised: true, x: e.x, y: e.y, hp: fullHp(s, e) * share, cd: 0.5, target: 0, think: 0 };
  if (e.copy) u.copy = e.copy;
  s.units.push(u);
  by.readyAt = s.t + cooldown;
  s.fx.push({ kind: 'raise', x: e.x, y: e.y, t: 0, life: 0.7 });
}

// ---------- clouds (`cloud`: { radius, lasts, share }) ----------
// Each attack of a unit with `cloud` also leaves a cloud on its target's spot for `lasts` seconds. Over
// that time it deals `share` times the unit's damage to every enemy within `radius` that the unit may hit.
// Clouds do not add up: whatever stands in several takes the strongest one only. So many such units on
// one big enemy add their hits, but not their clouds.
export const cloudDamage = (d) => d.dmg * d.cloud.share;
function stepClouds(s, dt) {
  if (!s.clouds?.length) return;
  for (const team of [0, 1]) {
    const mine = s.clouds.filter((c) => c.team === team);
    if (!mine.length) continue;
    for (const e of [...s.units, ...s.buildings]) {
      if (e.team === team || e.hp <= 0 || areaSafe(s, team, e)) continue;
      const fly = isFlying(s, e);
      let best = null;
      for (const c of mine) {
        if (fly ? !c.air : !c.ground) continue;
        if (edgeDist(s, c, e) <= c.r && (!best || c.dps > best.dps)) best = c;
      }
      if (best) hit(s, team, best, e, best.dps * dt);
    }
  }
  for (const c of s.clouds) c.t -= dt;
  s.clouds = s.clouds.filter((c) => c.t > 1e-9);
}

// ---------- Evolution (faction trait: { every }) ----------
// Every `every` seconds a faction with this trait looks at which attack type killed the most of its
// units since the last look. Units trained from then on wear the armor type that attack is worst
// against, for life (decided: a change of armor, which the enemy can answer, not a plain gain). Siege
// and Chaos are the same against every armor: they change nothing. Flyers never grow Heavy armor. Nothing died: it stays as it is.
// Not counted: what a Strike killed, and raised units. A finished support building with
// `evolution: { every }` makes the looks come that often.
// A side with a market facing such a faction keeps a herd of its own: the animals it buys evolve by
// what kills the bought ones (not by what the enemy's herd has evolved to, which would be the buyer's
// own attacks), at the trait's plain pace.
const hasMarket = (f) => Object.values(f.buildings).some((b) => b.market);
const evoFaction = (s, team) => (faction(s, team).trait?.evolution ? faction(s, team) : faction(s, 1 - team).trait?.evolution && hasMarket(faction(s, team)) ? faction(s, 1 - team) : null);
const evoOf = (s, team) => evoFaction(s, team)?.trait.evolution;
const UNIT_ARMORS = ['light', 'medium', 'heavy'];
// the armor an attack type is worst against, or null if it is the same against all (Siege, Chaos)
export function armorAgainst(atk) {
  const by = UNIT_ARMORS.map((a) => DAMAGE[atk][a]), least = Math.min(...by);
  return by.every((x) => x === least) ? null : UNIT_ARMORS[by.indexOf(least)];
}
// what a unit of type d is born with: flyers never grow Heavy armor (almost only Pierce reaches a
// flyer, so a Heavy one would have next to no answer); they are born as they are instead
export const evolvedFor = (s, team, d) => { const evo = evolved(s, team); return evo && !(d.fly && evo.armor === 'heavy') ? evo : null; };
// seconds between two looks: the trait's, or a finished support building's if that is shorter (own faction only)
export function evoEvery(s, team) {
  let every = evoOf(s, team).every;
  if (faction(s, team).trait?.evolution) for (const b of s.buildings) if (b.team === team && !isFixed(b) && b.progress >= 1 && bdef(s, b).evolution) every = Math.min(every, bdef(s, b).evolution.every);
  return every;
}
const evoState = (s, team) => (s.players[team].evo ??= { since: 0, deaths: {}, atk: null });
// what a team's newly trained units have evolved to: { atk, armor }, or null
export const evolved = (s, team) => (evoOf(s, team) && s.players[team].evo?.atk ? { atk: s.players[team].evo.atk, armor: armorAgainst(s.players[team].evo.atk) } : null);
function countDeath(s, e) {
  if (e.raised || traitFaction(s, e) !== evoFaction(s, e.team) || e.struck || !e.lastAtk) return;
  const { deaths } = evoState(s, e.team);
  deaths[e.lastAtk] = (deaths[e.lastAtk] || 0) + 1;
}
function evolve(s, dt) {
  for (const p of s.players) {
    if (!evoOf(s, p.team)) continue;
    const e = evoState(s, p.team);
    e.since = (e.since ?? 0) + dt;
    if (e.since < evoEvery(s, p.team) - 1e-9) continue;
    e.since = 0;
    let top = null;
    for (const a of ATTACK_TYPES) if ((e.deaths[a] || 0) > (e.deaths[top] || 0)) top = a;
    e.deaths = {};
    if (top && armorAgainst(top)) e.atk = top;
  }
}

// ---------- Salvage (faction trait: { share, reach, lasts }) ----------
// A ground unit of a faction with this trait leaves scrap where it is killed, for `lasts` seconds.
// It is worth `share` of the dead unit's full HP. Every REPAIR_EVERY seconds the nearest wounded
// ground ally whose centre is within `reach` cells repairs what it is missing from it, until the
// scrap is used up.
const REPAIR_EVERY = 0.5;
const fullHp = (s, u) => u.max ?? udef(s, u).hp;
function leaveScrap(s, e) {
  const t = traitFaction(s, e).trait?.salvage;
  if (t && !e.gone && !udef(s, e).fly) s.scrap.push({ team: e.team, x: e.x, y: e.y, hp: fullHp(s, e), t: t.lasts, next: 0, ...(e.bought ? { from: e.from } : {}) });
}
// the share of a trait (`salvage` or `division`). A finished support building with a field of that
// name adds to it; more than one does not add more
export function traitShare(s, team, trait, f = faction(s, team)) {
  let extra = 0;
  for (const b of s.buildings) if (b.team === team && !isFixed(b) && b.progress >= 1) extra = Math.max(extra, bdef(s, b)[trait] || 0);
  return f.trait[trait].share + extra;
}
function salvage(s, dt) {
  if (!s.scrap.length) return;
  for (const c of s.scrap) {
    c.t -= dt;
    c.next -= dt;
    if (c.next > 0) continue;
    const cf = c.from ? FACTIONS[c.from] : faction(s, c.team), { reach } = cf.trait.salvage;
    let best = null, bd = reach;
    for (const u of s.units) { // machines only: a side's own, or bought ones among another faction's units
      if (u.team !== c.team || traitFaction(s, u) !== cf || udef(s, u).fly || u.hp >= fullHp(s, u)) continue;
      const dd = dist(u, c);
      if (dd <= reach && (!best || dd < bd)) { bd = dd; best = u; }
    }
    if (!best) continue;
    // c.hp: what is left of the dead unit's HP; the repair uses up its worth of it
    const share = traitShare(s, c.team, 'salvage', cf), fix = Math.min(fullHp(s, best) - best.hp, c.hp * share);
    best.hp += fix;
    c.hp -= fix / share;
    c.next = REPAIR_EVERY;
    s.fx.push({ kind: 'salvage', x: c.x, y: c.y, x2: best.x, y2: best.y, t: 0, life: 0.45 });
  }
  s.scrap = s.scrap.filter((c) => c.t > 0 && c.hp > 1e-6);
}

// What a building takes with it when it is destroyed or sold: its income, its Treasure Box bonus,
// and (for a legendary) the food it used.
function loseBuilding(s, e) {
  const owner = s.players[e.team];
  owner.baseIncome = cents(owner.baseIncome - (e.incomeValue || 0));
  // (the genre's code means to remove the box bonus too, but a wrong name check leaves it in place)
  if (e.progress >= 1 && bdef(s, e).box) owner.boxes = Math.max(0, owner.boxes - 1);
  // A legendary gives its food back. The genre does so only for a finished one, and sells more
  // food in its shop; with no shop here, losing it unfinished would end legendaries for the
  // match, so it is refunded either way (docs/open-questions.md).
  if (e.invested?.cheese) owner.cheese += e.invested.cheese;
}

// ---------- commands (the only way input changes the game) ----------

export function canAfford(p, cost) {
  return p.gold >= (cost.gold || 0) && p.cheese >= (cost.cheese || 0);
}

function pay(p, cost, sign = -1) {
  p.gold += sign * (cost.gold || 0);
  p.cheese += sign * (cost.cheese || 0);
}

// what has been put into a building, upgrades included (for its bounty, food refund and sale value)
function invest(b, cost, sign) {
  for (const k of ['gold', 'cheese']) if (cost[k]) b.invested[k] = (b.invested[k] || 0) + sign * cost[k];
}

// Strikes a team can fire now: its own, then one from each finished Strike Beacon (`strike`).
const beacons = (s, team) => s.buildings.filter((b) => b.team === team && b.hp > 0 && b.progress >= 1 && bdef(s, b).strike);
export const strikesLeft = (s, team) => s.players[team].strikes + beacons(s, team).length;
// seconds until the team's own Strike is back (0: it has it; Infinity: it has come back as often as it may)
export const strikeBackIn = (s, team) => { const p = s.players[team]; return p.strikes >= STRIKE.charges ? 0 : p.strikeAt == null ? Infinity : Math.max(0, p.strikeAt - s.t); };

// ---------- the market (`market`: { markup, cooldown, min, needs } on a building) ----------
// A side with a finished market may buy units of the types the enemy trains right now (a finished
// building for each; no legendaries). A unit costs `markup` times its bounty. After a purchase the
// market is closed for `cooldown` seconds per point of army cap the unit takes, `min` at least; one
// timer for all of a side's markets. The unit appears at the market and keeps the faction it is from:
// its stats, and its trait (it splits, repairs from scrap of its kind, or evolves with the other
// animals its side has bought). Gold spent here raises no income.
const marketOf = (s, team) => s.buildings.find((b) => b.team === team && b.hp > 0 && b.progress >= 1 && !isFixed(b) && bdef(s, b).market);
export const marketPrice = (m, d) => Math.ceil(m.markup * (d.bounty || 0));
export const marketWait = (m, d) => Math.max(m.min, m.cooldown * popOf(d));
// seconds until the team's market sells again (0: open now)
export const marketReadyIn = (s, team) => Math.max(0, (s.players[team].marketAt ?? 0) - s.t);
// what the team's market offers: [{ key, def, price, wait }], in the enemy's build order; [] without a market
export function marketOffers(s, team) {
  const mb = marketOf(s, team);
  if (!mb) return [];
  const m = bdef(s, mb).market, ef = faction(s, 1 - team), seen = new Set(), out = [];
  for (const b of s.buildings) {
    if (b.team === team || isFixed(b) || b.progress < 1 || b.hp <= 0) continue;
    const d = ef.buildings[b.key];
    if (d.unit && !d.legendary) seen.add(d.unit);
  }
  for (const [key, def] of Object.entries(ef.units)) if (seen.has(key) && def.bounty > 0) out.push({ key, def, price: marketPrice(m, def), wait: marketWait(m, def) });
  return out;
}
// Plunder with `crew`: when such a side destroys a finished building that trains a unit (not a
// legendary), one of that unit joins it where the building stood, as if bought. No room under the
// army cap: nothing.
function pressCrew(s, team, b) {
  const d = bdef(s, b);
  if (!faction(s, team).trait?.plunder?.crew || b.progress < 1 || !d.unit || d.legendary) return;
  const from = s.players[b.team].faction, def = FACTIONS[from].units[d.unit];
  if (roomFor(s, team, def) < 1) return;
  joinBought(s, team, d.unit, from, b.x, b.y);
}
function joinBought(s, team, key, from, x, y) {
  const def = FACTIONS[from].units[key];
  const u = { id: s.nextId++, team, key, from, bought: true, x, y, hp: def.hp, cd: rng(s) * 0.5, target: 0, think: rng(s) * AI_RANGES.think };
  if (def.hide) u.concealed = true;
  const evo = FACTIONS[from].trait?.evolution && evolvedFor(s, team, def);
  if (evo) u.evo = evo; // an animal comes with what the buyer's bought animals have evolved to
  s.units.push(u);
  s.players[team].spawned++;
}
export function buy(s, team, key) {
  if (team !== 0 && team !== 1 || s.over) return 'not now';
  const mb = marketOf(s, team), p = s.players[team];
  if (!mb) return 'no market';
  const o = marketOffers(s, team).find((x) => x.key === key);
  if (!o) return 'not on offer';
  if (marketReadyIn(s, team) > 0) return 'the market is closed for a moment';
  if (roomFor(s, team, o.def) < 1) return 'no room under the army cap';
  if (p.gold < o.price) return 'not enough resources';
  p.gold -= o.price;
  p.marketAt = s.t + o.wait;
  const dir = team === 0 ? -1 : 1, from = s.players[1 - team].faction;
  joinBought(s, team, key, from, mb.x + (rng(s) - 0.5) * 0.5, mb.y + dir * 0.55);
  return null;
}

// Why a team may not build this type now, or null. A Treasure Box needs finished unit buildings
// first. A Strike Beacon gives one extra Strike per match (more made matches endless, every push being
// wiped out): one at a time, and none after its Strike was fired. One lost unused can be rebuilt.
export function locked(s, team, key) {
  const d = faction(s, team).buildings[key];
  if (d.strike) {
    if (s.players[team].beaconFired) return 'only one extra Strike per match';
    return s.buildings.some((b) => b.team === team && bdef(s, b).strike) ? 'you already have one' : null;
  }
  if (!d.box && !d.market) return null;
  const needs = d.market ? d.market.needs : ECON.box.needs;
  const n = s.buildings.filter((b) => b.team === team && b.progress >= 1 && bdef(s, b).unit).length;
  return n < needs ? `needs ${needs} finished unit buildings first` : null;
}

export function build(s, team, key, cx, cy) {
  if (team !== 0 && team !== 1) return 'bad team';
  const p = s.players[team], defs = faction(s, team).buildings;
  const d = Object.hasOwn(defs, key) ? defs[key] : null;
  if (s.over || !d || d.upgradeOnly) return 'unknown building';
  if (!Number.isInteger(cx) || !Number.isInteger(cy) || cx < 0 || cx >= GRID.cols || cy < 0 || cy >= GRID.rows) return 'outside your grid';
  if (buildingAt(s, team, cx, cy)) return 'cell taken';
  const lock = locked(s, team, key);
  if (lock) return lock;
  if (!canAfford(p, d.cost)) return 'not enough resources';
  pay(p, d.cost);
  const c = cellCenter(team, cx, cy);
  s.buildings.push({
    id: s.nextId++, team, key, cx, cy, x: c.x, y: c.y, hp: d.hp * TUNE.buildingHp * 0.1, max: d.hp * TUNE.buildingHp,
    progress: 0, spawnT: 0, invested: { ...d.cost },
  });
  return null;
}

export function upgrade(s, team, id, key) {
  const p = s.players[team], b = s.buildings.find((x) => x.id === id && x.team === team);
  if (s.over || !b || isFixed(b) || b.progress < 1 || b.upgrading) return 'not ready';
  const d = bdef(s, b), nd = faction(s, team).buildings[key];
  if (!d.upgrades?.includes(key) || !nd) return 'not an upgrade';
  if (!canAfford(p, nd.cost)) return 'not enough resources';
  pay(p, nd.cost);
  invest(b, nd.cost, +1);
  b.upgrading = { key, t: 0 };
  return null;
}

// Cancel a building under construction (refund shrinks with damage taken) or an upgrade (full refund).
export function cancel(s, team, id) {
  const p = s.players[team], b = s.buildings.find((x) => x.id === id && x.team === team);
  if (s.over || !b || isFixed(b) || b.hp <= 0) return 'nothing to cancel';
  if (b.upgrading) {
    const nd = faction(s, team).buildings[b.upgrading.key];
    pay(p, nd.cost, +1);
    invest(b, nd.cost, -1);
    b.upgrading = null;
    return null;
  }
  if (b.progress >= 1) return 'already built';
  const d = bdef(s, b);
  // Genre rule: the refund is the share of the HP added by construction so far that is still
  // there (the free 10% it starts with does not count), between 0 and 1. Floating-point drift
  // leaves an undamaged building a hair short: within 1e-6 of max counts as undamaged.
  const added = b.max * 0.9 * b.progress, lost = b.max * (0.1 + 0.9 * b.progress) - b.hp;
  const ratio = lost <= 1e-6 * b.max ? 1 : added > 0 ? Math.max(0, 1 - lost / added) : 0;
  p.gold += Math.floor((d.cost.gold || 0) * ratio);
  p.cheese += d.cost.cheese || 0;
  s.buildings = s.buildings.filter((x) => x !== b); // removed now, so it can never finish or be cancelled twice
  s.fx.push({ kind: 'death', x: b.x, y: b.y, team: b.team, t: 0, life: 0.5, big: true });
  return null;
}

// Seconds until a building may be sold again after enemy damage (0: it may be sold now).
export const sellLock = (s, b) => Math.max(0, (b.hitAt ?? -Infinity) + SELL.lockAfterHit - s.t);
export const sellValue = (b) => (b.invested?.gold || 0) * SELL.share;

// Sell a finished building (genre rule, "self destruct"): half the gold put into it, upgrades
// included; no bounty to the enemy; its income goes, and a legendary's food comes back.
// Not while it is upgrading: cancelling the upgrade first refunds it in full, which is never worse.
export function sell(s, team, id) {
  const p = s.players[team], b = s.buildings.find((x) => x.id === id && x.team === team);
  if (s.over || !b || isFixed(b) || b.hp <= 0) return 'nothing to sell';
  if (b.progress < 1) return 'still being built: cancel it instead';
  if (b.upgrading) return 'cancel the upgrade first';
  if (sellLock(s, b) > 0) return 'under attack: wait a moment';
  const value = sellValue(b);
  p.gold += value;
  loseBuilding(s, b);
  s.buildings = s.buildings.filter((x) => x !== b);
  s.fx.push({ kind: 'death', x: b.x, y: b.y, team: b.team, t: 0, life: 0.5, big: true });
  if (team === 0 && value >= 1) s.fx.push({ kind: 'text', x: b.x, y: b.y, text: `+${Math.floor(value)}`, color: 'gold', t: 0, life: 0.9 });
  return null;
}

export function strikeAllowed(team, y, x = FIELD.w / 2) {
  if (x < 0 || x > FIELD.w || y < 0 || y > FIELD.h) return false;
  return team === 0 ? y >= FIELD.h / 2 : y <= FIELD.h / 2;
}

export function strike(s, team, x, y) {
  if (team !== 0 && team !== 1) return 'bad team';
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'strike must land on your half';
  const p = s.players[team];
  if (s.over || strikesLeft(s, team) <= 0) return 'no strike left';
  if (!strikeAllowed(team, y, x)) return 'strike must land on your half';
  if (p.strikes > 0) { p.strikes--; if ((p.strikeBacks ?? 0) < STRIKE.returns) p.strikeAt = s.t + STRIKE.recharge; }
  else { // a beacon burns out with its strike: its square is free again, its income ends
    const b = beacons(s, team)[0];
    p.beaconFired = true;
    loseBuilding(s, b);
    s.buildings = s.buildings.filter((x) => x !== b);
    s.fx.push({ kind: 'death', x: b.x, y: b.y, team, t: 0, life: 0.5, big: true });
  }
  let killed = 0;
  for (const u of s.units) {
    if (u.team !== team && dist(u, { x, y }) <= STRIKE.radius + unitRadius(udef(s, u))) {
      u.hp = 0; u.killedBy = team + 1; u.struck = true; killed++;
    }
  }
  s.fx.push({ kind: 'strike', x, y, r: STRIKE.radius, t: 0, life: 0.9 });
  s.fx.push({ kind: 'text', x, y, text: killed ? `${killed} destroyed` : 'Missed', color: 'white', t: 0, life: 1.6 });
  return null;
}
