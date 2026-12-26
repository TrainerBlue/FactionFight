// Fixed build orders ("openings"), as a person who does not react to the enemy would play them.
// Shows whether one opening beats all others, and how each computer level holds up against them.
//   node tools/openings.mjs [faction=proving]   every opening against every other one
//   node tools/openings.mjs <faction> <enemy>   each of one faction's openings against the other's: is
//                                               any plan unbeatable, and does each side have one that wins?
//   node tools/openings.mjs rush [faction]      upgrading at once, against plans that might answer it
//   node tools/openings.mjs check [a [b]]       the balance definition (docs/factions.md), all pairs (or only a's plans, against b): fails if
//                                               a plan or a rush goes unbeaten (about 32 minutes; -v: the answers)
//   node tools/openings.mjs hard|normal|easy    that level against the openings, all faction pairs
// An opening is "first buildings/then this over and over": L front line, R ranged, C caster,
// F flyer, S siege, H the unique unit, N Clockwork's Sniper, U upgrade the oldest building that can be. Tidehunters: G Gun Deck,
// A whichever of L, R, C hits the enemy's current armor hardest (a player who reacts; only an answer to Animal Kingdom). T Net Loft, M the Black Market (builds it; after that, buys the dearest unit on offer). A small letter
// upgrades the oldest building of that line, once it is ready. What cannot be done is skipped. Every
// pair is played with two seeds from both seats. Runs on all processor cores; about 20 seconds.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { newGame, step, build, upgrade, strike, canAfford, faction, bdef, buildingAt, locked, isFixed, buy, marketOffers, marketReadyIn } from '../src/sim/game.js';
import { stepOpponent } from '../src/sim/opponent.js';
import { armySummary, matchups } from '../src/sim/intel.js';
import { FACTIONS } from '../src/factions/index.js';
import { GRID, FIELD, TICK } from '../src/rules.js';

const SEEDS = [1, 2], CAP_MIN = 45;
const OPENINGS = {
  proving: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'LRC/LRCSU', 'LLR/LRU'],
  sporadia: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'HLR/LRCH', 'LLRC/LRCU'],
  clockwork: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'HLR/LRCH', 'LLN/LNRC'],
  animal: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'HLR/LRCH', 'LLRC/LRCU'],
  tide: ['LLL/LU', 'RRR/RU', 'CCC/CU', 'GGG/GL', 'SLS/SL', 'LSR/LRCS', 'LLRC/LRC', 'RRL/RC', 'HLR/LRCH', 'LLRM/LRCM'],
};
// upgrades as fast as the gold allows, then a normal army; and plans to punish that with
// 'A' in a plan: a player who reads the enemy-army summary. Builds whichever of front line, Ranged
// and caster hits the armor the enemy trains right now hardest (evolved animals in their new armor);
// with nothing to go by, the front line. Only an answer to a faction that changes its armor.
const REACT = ['A/A', 'LA/A', 'LAA/A', 'AA/AU', 'LA/AAU'];
function react(s, t) {
  const sum = armySummary(s, t), f = faction(s, t);
  if (!sum.buildings) return 'L';
  const by = new Map(matchups(s, t, sum).map((m) => [m.key, m.offence]));
  return ['L', 'R', 'C'].map((x) => [x, by.get(f.buildings[KEYS[f.id][x]]?.unit) ?? 0]).sort((a, b) => b[1] - a[1])[0][0];
}
const RUSH = { proving: ['Ll/LRC', 'Rr/LRC', 'Cc/LRC'], clockwork: ['Ll/LRC', 'Rr/LRC', 'Cc/LRC', 'Lll/LRC'], sporadia: ['Ll/LRC', 'Rr/LRC', 'Cc/LRC', 'Ff/LRC', 'Ccc/LRC'], animal: ['Ll/LRC', 'Rr/LRC', 'Cc/LRC', 'Ff/LRC', 'Fff/LRC'], tide: ['Ll/LRC', 'Rr/LRC', 'Cc/LRC'] };
// one unit building and nothing else, where that could be a plan of its own
const MASS = { clockwork: ['HHH/H', 'HHR/HR', 'NNN/N', 'LNN/LN'], animal: ['HHH/H', 'HHL/HL'], tide: ['HHH/H', 'HHL/HL'] };
const EXTRA = { animal: ['CF/CFC', 'CR/CRC'], clockwork: ['LNN/LN', 'NR/LNR', 'NC/NCL', 'CN/CNL', 'NNC/NCL', 'NCC/NCL', 'CNN/NCL'], tide: ['TT/TU', 'TT/LRT', 'TL/LTC', 'GG/LGC', 'LG/LGR', 'LLRM/LRM', 'CL/CLC', 'CCL/CL', 'HH/LH', 'CH/CHL', 'CCH/CH', 'CHH/CH', 'CC/CU', 'CCC/CCU'] }; // answers only that faction can give
const ANSWERS = ['RRR/RU', 'CR/CRC', 'CR/URC', 'SS/LRC', 'SLS/LRC', 'LS/LRS', 'RRC/RU', 'RCR/RCR', 'RC/RRC', 'Cc/LRC', 'Rr/RRL', 'RrRRR/RRR', 'CCL/LRC', 'LSC/SCL'];
const AGAINST_LEVEL = ['LLL/LU', 'RRR/RU', 'CCC/CU', 'FFF/FL', 'SLS/SL', 'S/LRS', 'LSR/LRCS', 'LLRC/LRCU', 'RRL/RC', 'RRB/RUC', 'LLRB/LRCSU', 'LLR/LRU'];
const KEYS = {
  proving: { L: 'barracks', R: 'range', C: 'sanctum', F: 'aerie', S: 'workshop', B: 'box' },
  sporadia: { L: 'capbed', R: 'sporepatch', C: 'moldpool', F: 'gillloft', S: 'burstpit', B: 'box', H: 'gravegarden' },
  clockwork: { L: 'foundry', R: 'rivetshop', C: 'coillab', F: 'gyrohangar', S: 'mortarpit', B: 'box', H: 'horseyard', N: 'snipernest' },
  animal: { L: 'wallow', R: 'quillden', C: 'burrow', F: 'roost', S: 'grove', B: 'box', H: 'lair' },
  tide: { L: 'deck', R: 'rack', C: 'pool', S: 'powderstore', B: 'box', H: 'den', G: 'gundeck', T: 'netloft', M: 'market' },
};
const byCentre = (n, from) => [...Array(n).keys()].sort((a, b) => Math.abs(a - from) - Math.abs(b - from));

// a building type and everything it upgrades to
const chain = (f, key) => [key, ...(f.buildings[key].upgrades || []).flatMap((k) => chain(f, k))];

function opening(spec) {
  const [first, loop] = spec.split('/');
  let i = 0;
  const upgradeOne = (s, t, line) => { // line: the building types it may upgrade (default: any)
    const mine = s.buildings.filter((b) => b.team === t && !isFixed(b) && (!line || line.includes(b.key)) && bdef(s, b).upgrades?.length);
    const b = mine.find((b) => b.progress >= 1 && !b.upgrading);
    if (!b && line && mine.length) return 'not enough resources'; // almost ready: wait
    if (!b) return 'none';
    return upgrade(s, t, b.id, bdef(s, b).upgrades[0]);
  };
  return (s, t) => {
    const f = faction(s, t);
    for (let n = 0; n < 4; n++) {
      let what = i < first.length ? first[i] : loop[(i - first.length) % loop.length];
      if (what === 'A') what = react(s, t);
      const key = KEYS[f.id][what.toUpperCase()];
      if (!key && what !== 'U') { i++; continue; } // this faction has no such building
      if (what === 'M' && s.buildings.some((b) => b.team === t && b.key === key)) { // the market stands: buy the dearest unit, if it is open
        const o = marketReadyIn(s, t) > 0 ? null : marketOffers(s, t).sort((x, y) => y.price - x.price)[0];
        if (o && buy(s, t, o.key) === 'not enough resources') break;
        i++; continue;
      }
      if (what === 'U' || !what.match(/[A-Z]/)) { if (upgradeOne(s, t, what === 'U' ? null : chain(f, key)) === 'not enough resources') break; i++; continue; }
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
// need: stop as soon as b has won that many, or no longer can
function versus({ a, b, fa, fb, seeds = SEEDS, need = Infinity }) {
  let wins = 0;
  const minutes = [];
  for (const seed of seeds) for (const seat of [0, 1]) {
    if (minutes.length - wins >= need || (need < Infinity && wins > 2 * seeds.length - need)) continue;
    const s = newGame({ seed, factions: seat ? [fb, fa] : [fa, fb] });
    const sides = seat ? [player(b), player(a)] : [player(a), player(b)];
    while (!s.over && s.t < CAP_MIN * 60) { sides[0](s, 0); sides[1](s, 1); step(s); }
    wins += s.over?.winner === seat ? 1 : s.over?.winner === 1 - seat ? 0 : 0.5;
    minutes.push(s.t / 60);
  }
  return { a, b, fa, fb, win: (100 * wins) / minutes.length, minutes };
}

// Looks for a plan of faction fb that beats plan a, and says so if there is none. With this many plans
// tried, a few matches would find a "winner" by luck, so one that looks good has to win at least 12 of
// 20 more matches, on other seeds.
const CONFIRM = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
function judge({ a, fa, fb, foes }) {
  const minutes = [];
  let best = null;
  for (const b of foes) {
    const first = versus({ a, b, fa, fb });
    minutes.push(...first.minutes);
    if (first.win > 50) continue;
    const r = versus({ a, b, fa, fb, seeds: CONFIRM, need: 12 });
    minutes.push(...r.minutes);
    if (r.minutes.length * (1 - r.win / 100) >= 12) return { minutes, a, fa, fb, by: b };
    if (!best || r.win < best.win) best = r;
  }
  return { minutes, bad: `nothing ${fb} has clearly beats ${fa}'s ${a} (closest: ${best?.b ?? 'none'})` };
}

if (!isMainThread) parentPort.on('message', (job) => parentPort.postMessage((workerData.what === 'check' ? judge : versus)(job)));
else {
  { // every step of a plan must do something: 'U' was once skipped without a word, and weeks of numbers were wrong
    const s = newGame({ seed: 1, factions: ['proving', 'proving'] }), p = opening('L/U');
    while (s.t < 240) { p(s, 0); step(s); }
    if (!s.buildings.some((b) => b.team === 0 && b.key === 'hall')) throw new Error("plan step 'U' did not upgrade anything");
  }
  const [what = 'proving', other] = process.argv.slice(2), factions = Object.keys(OPENINGS), jobs = [];
  const list = other ? null : OPENINGS[what], rush = what === 'rush', check = what === 'check';
  const pair = process.argv.slice(3).filter((x) => x !== '-v'); // check [attacker [defender]]: only those pairs
  if (check) for (const fa of factions) for (const fb of factions) {
    if ((pair[0] && fa !== pair[0]) || (pair[1] && fb !== pair[1])) continue;
    for (const a of [...RUSH[fa], ...(MASS[fa] || []), ...OPENINGS[fa]]) jobs.push({ a, fa, fb, foes: [...ANSWERS, ...(EXTRA[fb] || []), ...OPENINGS[fb], ...(FACTIONS[fa].trait?.evolution ? REACT : [])].filter((b) => fa !== fb || a !== b) });
  } else if (rush) { for (const fa of other ? [other] : factions) for (const fb of factions) for (const a of RUSH[fa]) for (const b of ANSWERS) jobs.push({ a, b, fa, fb }); }
  else if (other) for (const a of OPENINGS[what]) for (const b of OPENINGS[other]) jobs.push({ a, b, fa: what, fb: other });
  else if (list) list.forEach((a, i) => { for (const b of list.slice(i + 1)) jobs.push({ a, b, fa: what, fb: what }); });
  else for (const fa of factions) for (const fb of factions) for (const b of AGAINST_LEVEL) jobs.push({ a: what, b, fa, fb });
  // each core takes the next job when it is done with one
  const done = [], queue = [...jobs];
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { what } });
    const next = () => { if (queue.length) w.postMessage(queue.shift()); else { w.terminate(); ok(); } };
    w.on('message', (r) => { done.push(r); next(); }).on('error', no);
    next();
  })));
  const mean = (l) => l.reduce((x, y) => x + y, 0) / l.length;
  if (check) {
    const bad = done.map((r) => r.bad).filter(Boolean);
    if (process.argv.includes('-v')) for (const r of done) if (r.by) console.log(`${r.fa} ${r.a} against ${r.fb}: ${r.by}`);
    console.log(bad.join('\n') || 'every plan and every rush can be beaten by every faction');
    process.exitCode = bad.length ? 1 : 0;
  } else if (rush) {
    for (const fa of factions) for (const fb of factions) for (const a of RUSH[fa]) {
      const l = done.filter((r) => r.fa === fa && r.fb === fb && r.a === a).sort((x, y) => x.win - y.win);
      if (l.length) console.log(`${fa.padEnd(9)} ${a.padEnd(7)} against ${fb.padEnd(9)} average ${mean(l.map((r) => r.win)).toFixed(0).padStart(3)}; best answers ${l.slice(0, 3).map((r) => `${r.b} ${r.win.toFixed(0)}`).join(', ')}`);
    }
  } else if (other) {
    const win = (a, b) => done.find((r) => r.a === a && r.b === b).win;
    console.log(`${what} (rows) against ${other} (columns), percent won: ${OPENINGS[other].join(' ')}`);
    for (const a of OPENINGS[what]) console.log(`${a.padEnd(11)} average ${mean(OPENINGS[other].map((b) => win(a, b))).toFixed(0).padStart(3)}  ${OPENINGS[other].map((b) => win(a, b).toFixed(0).padStart(4)).join('')}`);
    const unbeaten = OPENINGS[what].filter((a) => OPENINGS[other].every((b) => win(a, b) > 50)), helpless = OPENINGS[other].filter((b) => OPENINGS[what].every((a) => win(a, b) > 50));
    const top = (l, f) => l.map((k) => [k, f(k)]).sort((x, y) => y[1] - x[1]).slice(0, 1).map(([k, v]) => `${k} (${v.toFixed(0)}%)`);
    console.log(`best ${what} plan: ${top(OPENINGS[what], (a) => mean(OPENINGS[other].map((b) => win(a, b))))}; best ${other} plan: ${top(OPENINGS[other], (b) => mean(OPENINGS[what].map((a) => 100 - win(a, b))))}`);
    console.log(`${what} plans no ${other} plan beats: ${unbeaten.join(', ') || 'none'}; ${other} plans that beat nothing: ${helpless.join(', ') || 'none'}`);
    const free = OPENINGS[other].filter((b) => OPENINGS[what].every((a) => win(a, b) < 50));
    console.log(`${other} plans no ${what} plan beats: ${free.join(', ') || 'none'}`);
  } else if (list) {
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
