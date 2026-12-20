// Browser checks of the real page, through taps and clicks only (no test hooks in the game).
//   node tests/browser/ui.cjs [chromium|webkit|firefox ...]   (default: chromium)
// Needs Playwright with the browsers installed (npm i -D playwright && npx playwright install).
// Serves the repository on a free local port with Python's http.server.
const { spawn } = require('node:child_process');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const playwright = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const engines = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium'];

const freePort = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function serve() {
  const port = await freePort();
  const proc = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://127.0.0.1:${port}/index.html`); return { url: `http://127.0.0.1:${port}/`, stop: () => proc.kill() }; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  proc.kill();
  throw new Error('server did not start');
}

async function run(engine, url) {
  const browser = await playwright[engine].launch();
  const results = [];
  const check = async (name, fn) => {
    try { await fn(); results.push(`  ok   ${name}`); } catch (e) { results.push(`  FAIL ${name}: ${e.message.split("\n").slice(0, 6).join(" ")}`); process.exitCode = 1; }
  };
  const open = async (opts = {}, init) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); // no network needed
    if (init) await ctx.addInitScript(init.fn, init.arg);
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.goto(url);
    await p.waitForSelector('#ovButtons button');
    return { ctx, p };
  };
  // screen position of grid square (cx, cy) of your own grid, using the game's own view module
  const cellXY = (p, cx, cy) => p.evaluate(async ([cx, cy]) => {
    const { makeView } = await import('./src/render/view.js');
    const { cellCenter } = await import('./src/sim/game.js');
    const r = document.getElementById('stage').getBoundingClientRect();
    const portrait = !matchMedia('(min-aspect-ratio: 1/1)').matches;
    const c = cellCenter(0, cx, cy), [x, y] = makeView(r.width, r.height, portrait).toScreen(c.x, c.y);
    return [r.x + x, r.y + y];
  }, [cx, cy]);
  const dock = (p) => p.$$eval('#actions .act', (bs) => bs.map((b) => (b.disabled ? '[x]' : '') + b.querySelector('.n').textContent));
  const btn = async (p, text) => { const bb = await p.locator('#actions .act', { hasText: text }).first().boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
  const gold = async (p) => +(await p.textContent('#gold')).replace(/\D/g, '');
  const wait = (p, ms) => p.waitForTimeout(ms);

  await check('boots, starts a match, builds with two taps, cancels for a full refund (touch)', async () => {
    const { ctx, p } = await open({ hasTouch: true, isMobile: true });
    await p.tap('#ovButtons button'); await wait(p, 200);
    const g0 = await gold(p);
    const [x, y] = await cellXY(p, 3, 1);
    await p.touchscreen.tap(x, y); await wait(p, 150);
    const b = await btn(p, 'Barracks');
    await p.touchscreen.tap(...b); await wait(p, 120);
    await p.touchscreen.tap(...b); await wait(p, 150);
    assert.equal(await gold(p), g0 - 100, 'barracks paid');
    await p.touchscreen.tap(x, y); await wait(p, 150);
    assert.ok((await dock(p)).includes('Cancel build'), 'own building selected');
    await p.touchscreen.tap(...(await btn(p, 'Cancel build'))); await wait(p, 150);
    assert.equal(await gold(p), g0, 'full refund');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('a button held while its action changes does not run the new action (mouse)', async () => {
    const { ctx, p } = await open();
    await p.click('#ovButtons button'); await wait(p, 200);
    const [x, y] = await cellXY(p, 3, 1);
    await p.mouse.click(x, y); await wait(p, 150);
    const b = await btn(p, 'Barracks');
    await p.mouse.click(...b); await wait(p, 120); await p.mouse.click(...b); await wait(p, 150);
    await p.mouse.click(x, y); await wait(p, 150);
    const g = await gold(p);
    await p.mouse.move(...(await btn(p, 'Cancel build'))); await p.mouse.down();
    await wait(p, 3700); // construction takes 3 s, the dock holds still for up to 3 s
    await p.mouse.up(); await wait(p, 200);
    assert.match(await p.textContent('#toast'), /changed/);
    assert.ok((await dock(p)).some((t) => t.startsWith('Upgrade')), 'finished building offers its upgrade');
    assert.ok((await gold(p)) >= g, 'no upgrade was paid for');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('Escape opens the menu from the field and resumes from the menu', async () => {
    const { ctx, p } = await open();
    await p.click('#ovButtons button'); await wait(p, 200);
    await p.keyboard.press('Escape'); await wait(p, 100);
    assert.equal(await p.isHidden('#overlay'), false);
    await p.keyboard.press('Escape'); await wait(p, 100);
    assert.equal(await p.isHidden('#overlay'), true);
    await ctx.close();
  });

  await check('a match is kept through a page update (claude.hot), a finished one is not', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    const { ctx, p } = await open({}, hot);
    await p.click('#ovButtons button'); await wait(p, 1500);
    const data = await p.evaluate(() => window.__snapshot());
    await ctx.close();
    assert.ok(data.s && data.s.t > 1, 'snapshot holds the match');
    for (const [name, d, paused] of [['running', data, true], ['finished', { ...data, s: { ...data.s, over: { winner: 1, t: 1 } } }, false]]) {
      const r = await open({}, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: d });
      const text = await r.p.textContent('#ovText');
      assert.equal(text.startsWith('Paused'), paused, `${name}: ${text.slice(0, 30)}`);
      assert.deepEqual(r.p.errs, []);
      await r.ctx.close();
    }
  });

  await check('a font server that never answers does not hold up the game', async () => {
    const ctx = await browser.newContext();
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, () => {}); // never answers
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'commit' });
    await p.waitForSelector('#ovButtons button', { timeout: 5000 });
    await ctx.close();
  });

  await check('landscape and a 320 px phone draw without errors', async () => {
    for (const viewport of [{ width: 844, height: 390 }, { width: 320, height: 568 }]) {
      const { ctx, p } = await open({ viewport });
      await p.click('#ovButtons button'); await wait(p, 600);
      assert.deepEqual(p.errs, [], JSON.stringify(viewport));
      await ctx.close();
    }
  });

  await browser.close();
  console.log(`${engine}\n${results.join('\n')}`);
}

(async () => {
  const srv = await serve();
  try { for (const e of engines) await run(e, srv.url); } finally { srv.stop(); }
})();
