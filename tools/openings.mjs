// Fixed build orders ("openings"), as a person who does not react to the enemy would play them.
// Shows whether one opening beats all others, and how each computer level holds up against them.
//   node tools/openings.mjs [faction=proving]   every opening against every other one
//   node tools/openings.mjs hard|normal|easy    that level against the openings, all faction pairs
// An opening is "first buildings/then this over and over": L front line, R ranged, C caster,
// F flyer, S siege, H Trojan Horse, U upgrade the oldest building that can be. Every pair is played
// with two seeds from both seats. Runs on all processor cores; about 20 seconds.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { newGame, step, build, upgrade, strike, canAfford, faction, bdef, buildingAt, locked, isFixed } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { GRID, FIELD, TICK } from '../src/rules.js';

const SEEDS = [1, 2], CAP_MIN = 45;
const OPENINGS = {
  proving: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'LRC/LRCSU', 'LLR/LRU'],
  clockwork: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'HLR/LRCH', 'LLRC/LRCU'],
};
const AGAINST_LEVEL = ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'S/LRS', 'LSR/LRCS', 'LLRC/LRCU', 'RRL/RC', 'RRB/RUC', 'LLRB/LRCSU', 'LLR/LRU'];
const KEYS = {
  proving: { L: 'barracks', R: 'range', C: 'sanctum', F: 'aerie', S: 'workshop', B: 'box' },
  clockwork: { L: 'foundry', R: 'rivetshop', C: 'coillab', F: 'gyrohangar', S: 'mortarpit', B: 'box', H: 'horseyard' },
};
const byCentre = (n, from) => [...Array(n).keys()].sort((a, b) => Math.abs(a - from) - Math.abs(b - from));

function opening(spec) {
  const [first, loop] = spec.split('/');
  let i = 0;
  const upgradeOne = (s, t) => {
    const b = s.buildings.find((b) => b.team === t && !isFixed(b) && b.progress >= 1 && !b.upgrading && bdef(s, b).upgrades?.length);
    return b ? upgrade(s, t, b.id, bdef(s, b).upgrades[0]) : 'none';
  };
  return (s, t) => {
    const f = faction(s, t);
    for (let n = 0; n < 4; n++) {
      const what = i < first.length ? first[i] : loop[(i - first.length) % loop.length];
      const key = KEYS[f.id][what];
      if (what === 'U') { if (upgradeOne(s, t) === 'not enough resources') break; i++; continue; }
      if (locked(s, t, key)) { i++; continue; }
      if (!canAfford(s.players[t], f.buildings[key].cost)) break;
      let free = null;
      for (const cy of byCentre(GRID.rows, 1.1)) for (const cx of byCentre(GRID.cols, 3.4)) if (!free && !buildingAt(s, t, cx, cy)) free = [cx, cy];
      if (free ? build(s, t, key, ...free) : upgradeOne(s, t)) break;
      i++;
    }
    // Strike a big crowd in the own half
    const near = s.units.filter((u) => u.team !== t && (t ? u.y < FIELD.h / 2 : u.y > FIELD.h / 2));
    let most = 6, at = null;
    if (near.length >= 9) for (const a of near) { const k = near.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 2.2).length; if (k > most) { most = k; at = a; } }
    if (at) strike(s, t, at.x, at.y);
  };
}
const player = (spec) => (spec.includes('/') ? opening(spec) : (s, t) => { s.difficulty = spec; stepOpponent(s, t, TICK); });

// a's share of wins against b (percent, a draw counts half) and the match lengths
function versus({ a, b, fa, fb }) {
  let wins = 0;
  const minutes = [];
  for (const seed of SEEDS) for (const seat of [0, 1]) {
    const s = newGame({ seed, factions: seat ? [fb, fa] : [fa, fb] });
    const sides = seat ? [player(b), player(a)] : [player(a), player(b)];
    while (!s.over && s.t < CAP_MIN * 60) { sides[0](s, 0); sides[1](s, 1); step(s); }
    wins += s.over?.winner === seat ? 1 : s.over?.winner === 1 - seat ? 0 : 0.5;
    minutes.push(s.t / 60);
  }
  return { a, b, fa, fb, win: (100 * wins) / minutes.length, minutes };
}

if (!isMainThread) parentPort.postMessage(workerData.map(versus));
else {
  const what = process.argv[2] || 'proving', factions = Object.keys(OPENINGS), jobs = [];
  const list = OPENINGS[what];
  if (list) list.forEach((a, i) => { for (const b of list.slice(i + 1)) jobs.push({ a, b, fa: what, fb: what }); });
  else for (const fa of factions) for (const fb of factions) for (const b of AGAINST_LEVEL) jobs.push({ a: what, b, fa, fb });
  const n = availableParallelism();
  const parts = Array.from({ length: n }, (_, k) => jobs.filter((_, i) => i % n === k)).filter((p) => p.length);
  const done = (await Promise.all(parts.map((p) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: p }).on('message', ok).on('error', no))))).flat();
  const mean = (l) => l.reduce((x, y) => x + y, 0) / l.length;
  if (list) {
    const w = Object.fromEntries(list.map((k) => [k, {}]));
    for (const r of done) { w[r.a][r.b] = r.win; w[r.b][r.a] = 100 - r.win; }
    const avg = (k) => mean(Object.values(w[k])), order = [...list].sort((a, b) => avg(b) - avg(a));
    console.log(`${what}: how often the row beats the column, in percent (same order)`);
    for (const k of order) console.log(`${k.padEnd(11)} average ${avg(k).toFixed(0).padStart(3)}  ${order.map((o) => (o === k ? '-' : w[k][o].toFixed(0)).padStart(4)).join('')}`);
  } else {
    console.log(`${what} wins ${mean(done.map((r) => r.win)).toFixed(0)}% of ${done.length * SEEDS.length * 2} matches against fixed openings`);
    for (const b of AGAINST_LEVEL) console.log(`  ${b.padEnd(11)} ${mean(done.filter((r) => r.b === b).map((r) => r.win)).toFixed(0).padStart(4)}%`);
  }
  const m = done.flatMap((r) => r.minutes).sort((a, b) => a - b);
  console.log(`median length ${m[m.length >> 1].toFixed(1)} min`);
}
