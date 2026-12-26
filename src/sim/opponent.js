// Computer opponent. It plays through the same commands as a person and sees the same information
// (it reads the enemy's army off its unit buildings, as the player's summary does; units on the field only
// to aim the Strike), with no resource bonus at any level.
//
// Every `think` seconds it scores everything it could buy and buys the best, as long as it has the
// gold. It waits for something dearer only if that is a few seconds of income away, so gold does
// not pile up. Easier levels think less often, look less at the enemy, choose more at random and
// keep gold back.

import { GRID, DAMAGE, FIELD, ECON } from '../rules.js';
import {
  faction, build, upgrade, strike, buy, marketOffers, marketReadyIn, canAfford, buildingAt, bdef, len, isHidden, isFixed, locked, strikesLeft,
  canHitType, mitigation, inBackRow,
} from './game.js';
import { afterTax, boxMultiplier, netIncome } from './economy.js';
import { production } from './intel.js';
import { rng } from './rng.js';

// counter: how much the matchup against the enemy's army decides (1: fully, 0: not at all)
// noise: how much chance is mixed into each score
// reserve: gold kept back before any purchase
// wait: how many seconds of income it saves for a better purchase
// payback: buys a Treasure Box once it earns its price back within this many seconds (140: a
//   few, after minute 10; at 120 hardly ever, and gold in units wins more often)
// strikeHp: enemy HP a Strike must catch
// beacon: builds a Strike Beacon once its own Strike is used
// How often each level beats the others, and fixed build orders: README, Tuning notes.
const LEVELS = {
  easy: { think: 6, counter: 0.2, noise: 1, reserve: 200, wait: 60, payback: 0, strikeHp: 5000, beacon: false },
  normal: { think: 3, counter: 0.5, noise: 0.5, reserve: 75, wait: 40, payback: 140, strikeHp: 3500, beacon: false },
  hard: { think: 1, counter: 1, noise: 0.25, reserve: 0, wait: 20, payback: 120, strikeHp: 2500, beacon: true },
};
const FRONT_TARGET = 0.25; // share of a unit's worth judged against towers and buildings
// What the matchup does not show, found by playing against fixed build orders: units that fight from
// behind the front live longer, and an upgrade gives more army for the same square.
const BACK_ROW = 1.3;
const UPGRADE = 1.6;
const UPGRADE_WAIT = 70; // seconds of income it saves for an upgrade or its legendary, at least
// Siege does half damage to units, which the matchup sees, but hits harder and in a circle, which it
// does not. At 1.6 the computer builds some siege; from 1 to 2 it wins about as often.
const SIEGE = 1.6;
// Without this it builds next to no flyers, and a player should meet some. From 1 to 1.2 it wins as often.
const FLYER = 1.2;
// What else the matchup does not show: a cloud hurts everything in it, and a leaper is worth more the
// more of the enemy stands in the back row. Without these it never builds either.
const CLOUD = 1.3;
// a unit made against flyers (`groundShare`) does about that many times the damage its price buys
// elsewhere: the Net Thrower's 36 against 13 for a Harpooner at the same price
const ANTI_AIR = 2.75;
const LEAP = 0.8; // times the share of the enemy army in the back row
const BUYS_PER_THINK = 4;
// A market (Tidehunters): the share of its income the computer may spend there. Market gold raises no
// income, so more than this and it falls behind in buildings.
const MARKET_SHARE = 0.2;

export function stepOpponent(s, team, dt) {
  const L = LEVELS[s.difficulty] || LEVELS.normal;
  const ai = (s.ai[team] ||= { t: 1.5, luck: {} });
  ai.t -= dt;
  if (ai.t > 0 || s.over) return;
  ai.t = L.think * (0.8 + rng(s) * 0.4);
  rescue(s, team, L);
  shop(s, team, L, ai);
  for (let i = 0; i < BUYS_PER_THINK; i++) {
    if (!buyBest(s, team, L)) break;
    ai.luck = {};
  }
}

// Strike when enough enemy HP stands close together in our half.
function rescue(s, team, L) {
  if (strikesLeft(s, team) <= 0) return;
  const near = s.units.filter((u) => u.team !== team && !isHidden(s, team, u) && (team === 1 ? u.y < FIELD.h / 2 : u.y > FIELD.h / 2));
  let best = null, most = L.strikeHp;
  for (const a of near) {
    let hp = 0;
    for (const b of near) if (len(a.x - b.x, a.y - b.y) < 2) hp += b.hp;
    if (hp >= most) { most = hp; best = a; }
  }
  if (best) strike(s, team, best.x, best.y);
}

// Buys in its market what trades best against the enemy's army (the enemy's own unit types), from an
// allowance that grows with its income; all it has once nothing is left to build.
function shop(s, team, L, ai) {
  const offers = marketOffers(s, team);
  if (!offers.length) return;
  const p = s.players[team], idle = freeCells(s, team).length === 0;
  ai.purse = Math.min(400, (ai.purse || 0) + (netIncome(p) / ECON.incomeInterval) * L.think * (idle ? 1 : MARKET_SHARE));
  if (marketReadyIn(s, team) > 0) return;
  const foes = production(s, team), ef = faction(s, 1 - team);
  let best = null;
  for (const o of offers) {
    const score = worth(ef, o.def, foes) * (1 + (rng(s) - 0.5) * L.noise);
    if (o.price <= ai.purse && o.price <= p.gold - L.reserve && (!best || score > best.score)) best = { ...o, score };
  }
  if (best && best.score >= 1 && !buy(s, team, best.key)) ai.purse -= best.price;
}

// Buys the best thing it can. Returns whether it bought something.
function buyBest(s, team, L) {
  const p = s.players[team], f = faction(s, team);
  const options = choices(s, team, L).sort((a, b) => b.score - a.score);
  const gold = p.gold - L.reserve, perSecond = netIncome(p) / ECON.incomeInterval;
  for (const o of options) {
    const cost = f.buildings[o.key].cost;
    if (gold >= (cost.gold || 0) && canAfford(p, cost)) {
      if (o.upgradeOf) return !upgrade(s, team, o.upgradeOf, o.key);
      const cell = pickCell(s, team, f.buildings[o.key]);
      return !build(s, team, o.key, cell.cx, cell.cy);
    }
    // worth waiting for? (food cannot be earned, so never wait for that)
    if (p.cheese >= (cost.cheese || 0) && cost.gold - gold <= perSecond * (o.wait ?? L.wait)) return false;
  }
  return false;
}

// Everything it could buy now or soon, each with a score (1: an even matchup).
function choices(s, team, L) {
  const p = s.players[team], f = faction(s, team);
  const mine = s.buildings.filter((b) => b.team === team && !isFixed(b));
  const has = (k) => mine.some((b) => b.key === k);
  const free = freeCells(s, team).length > 0;
  const foes = production(s, team); // what the enemy's buildings train (intel.js)
  // rolled once per type and kept until something is bought, so it saves for what it likes instead
  // of changing its mind until something cheap comes up
  const { luck } = s.ai[team];
  const chance = (key) => (luck[key] ??= 1 + (rng(s) - 0.5) * L.noise);
  const out = [];
  const trainer = (key, upgradeOf) => {
    const u = f.units[f.buildings[key].unit];
    const skill = (bonus) => 1 + L.counter * (bonus - 1);
    out.push({ key, upgradeOf, score: skill(worth(f, u, foes)) * (inBackRow(u) ? skill(BACK_ROW) : 1) * (upgradeOf ? skill(UPGRADE) : 1) * chance(key), wait: upgradeOf && Math.max(L.wait, UPGRADE_WAIT) });
  };
  for (const b of mine) {
    if (b.progress >= 1 && !b.upgrading) for (const key of bdef(s, b).upgrades || []) trainer(key, b.id);
  }
  if (!free) return out;
  for (const key of f.buildOrder) {
    const d = f.buildings[key];
    if (d.unit) {
      // a carrier heads for buildings only, so its matchup says little: one, once there is an army to follow
      if ((f.units[d.unit].spill || f.units[d.unit].brood) && mine.length >= 8 && !has(key)) out.push({ key, score: 2 });
      else if (!d.legendary) trainer(key);
      else if (p.cheese >= (d.cost.cheese || 0) && mine.length >= 7) out.push({ key, score: 4, wait: UPGRADE_WAIT });
    } else if (d.box) {
      if (!locked(s, team, key) && L.payback && boxPayback(p, d) <= L.payback) out.push({ key, score: 3, wait: 60 });
    } else if (d.strike) {
      if (L.beacon && strikesLeft(s, team) === 0 && !locked(s, team, key) && mine.length >= 6) out.push({ key, score: 2 });
    } else if ((d.salvage || d.division || d.evolution) && !has(key) && mine.length >= 8) out.push({ key, score: 2 });
    else if (d.market && !has(key) && !locked(s, team, key) && mine.length >= 6) out.push({ key, score: 2 });
  }
  return out;
}

// seconds until one more Treasure Box has earned its price back
function boxPayback(p, d) {
  const more = afterTax(p.baseIncome * (1 + boxMultiplier(p.boxes + 1))) - netIncome(p);
  return more > 0 ? (d.cost.gold / more) * ECON.incomeInterval : Infinity;
}

// How well a unit type of faction f trades against that army, by attack and armor type and who can
// hit whom: damage it deals over damage it takes. Prices are even, so they do not come into it.
// A unit that attacks only the back row hits nothing else: it is worth its full damage once that much of
// the enemy's army is back row.
const HUNTER_NEEDS = 0.3;
function worth(f, d, foes) {
  if (d.burst === 'air') return 0.5 + 2 * foes.reduce((n, [e, share]) => n + (e.fly ? share : 0), 0); // an answer to flyers, little else
  const out = d.spill || d.brood, hits = out ? { ...f.units[out.unit], armor: d.armor } : d; // a carrier fights with what it lets out
  // all its hits land on the back row; with little back row to find it is worth less
  const hunter = d.hunt === 'backrow-only' ? foes.reduce((n, [e, share]) => n + (inBackRow(e) ? share : 0), 0) : 0;
  if (d.hunt === 'backrow-only' && !hunter) return 0.3;
  let deals = FRONT_TARGET * DAMAGE[hits.atk].fortified * (hits.groundShare ?? 1), takes = FRONT_TARGET;
  for (const [e, share] of foes) {
    if (canHitType(hits, !!e.fly) && (!hunter || inBackRow(e))) deals += (hunter ? share / hunter * Math.min(1, hunter / HUNTER_NEEDS) : share) * DAMAGE[hits.atk][e.armor] * mitigation(e, hits.atk) * (e.fly ? 1 : hits.groundShare ?? 1);
    if (canHitType(e, !!d.fly)) takes += share * DAMAGE[e.atk][d.armor] * mitigation(d, e.atk);
  }
  const backRow = d.leap || (d.hide && d.hunt?.startsWith('backrow')) ? foes.reduce((n, [e, share]) => n + (inBackRow(e) ? share : 0), 0) : 0;
  return Math.sqrt((deals * (hits.atk === 'siege' ? SIEGE : 1) * (hits.groundShare != null ? ANTI_AIR : 1)) / takes) * (d.fly ? FLYER : 1) * (d.cloud ? CLOUD : 1) * (1 + LEAP * backRow);
}

function freeCells(s, team) {
  const free = [];
  for (let cy = 0; cy < GRID.rows; cy++)
    for (let cx = 0; cx < GRID.cols; cx++) if (!buildingAt(s, team, cx, cy)) free.push({ cx, cy });
  return free;
}

function pickCell(s, team, d) {
  // buildings that train nothing go far back, the rest in the middle rows near the centre
  const want = d.unit ? 1.5 : GRID.rows - 1;
  let best = null, bestCost = Infinity;
  for (const c of freeCells(s, team)) {
    const v = Math.abs(c.cy - want) * 2 + Math.abs(c.cx + 0.5 - GRID.cols / 2) * 0.4 + rng(s) * 1.5;
    if (v < bestCost) { bestCost = v; best = c; }
  }
  return best;
}
