// Render smoke test: runs tests/render-smoke.html (AI-vs-AI matches, drawn every 20th step through
// three cameras) in each browser engine, and checks that every engine draws without errors and
// ends each match exactly as Node does (same length, same winner), so the simulation is
// deterministic across engines.
//   node tests/browser/smoke.cjs [chromium|webkit ...]   (default: chromium webkit)
const { spawn } = require('node:child_process');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const playwright = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const engines = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'webkit'];
const MATCHES = [[5, 'proving', 'clockwork'], [6, 'clockwork', 'clockwork'], [7, 'sporadia', 'clockwork'], [8, 'animal', 'sporadia']]; // must match tests/render-smoke.html

const freePort = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function nodeResults() {
  const { newGame, step, armyPop } = await import(path.join(ROOT, 'src/sim/game.js'));
  const { stepOpponent } = await import(path.join(ROOT, 'src/sim/opponent.js'));
  return MATCHES.map(([seed, ...factions]) => {
    const s = newGame({ seed, factions });
    let maxPop = 0;
    while (!s.over && s.t < 1500) {
      stepOpponent(s, 0, 0.05); stepOpponent(s, 1, 0.05); step(s);
      maxPop = Math.max(maxPop, armyPop(s, 0), armyPop(s, 1));
    }
    return { seed, minutes: +(s.t / 60).toFixed(1), winner: s.over?.winner, maxPop };
  });
}

(async () => {
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    const expected = await nodeResults();
    console.log('node    ', JSON.stringify(expected));
    for (const engine of engines) {
      const browser = await playwright[engine].launch();
      const page = await browser.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      await page.goto(`http://127.0.0.1:${port}/tests/render-smoke.html`);
      await page.waitForFunction(() => document.title.startsWith('done') || document.title.startsWith('error'), null, { timeout: 600000 });
      const title = await page.title();
      await browser.close();
      try {
        assert.deepEqual(errs, [], 'page errors');
        assert.ok(title.startsWith('done '), title);
        const got = JSON.parse(title.slice(5));
        assert.deepEqual(got, expected);
        console.log(`${engine.padEnd(8)} ok (same as node)`);
      } catch (e) {
        console.log(`${engine.padEnd(8)} FAIL ${e.message.split('\n').slice(0, 8).join(' ')}`);
        process.exitCode = 1;
      }
    }
  } finally {
    server.kill();
  }
})();
