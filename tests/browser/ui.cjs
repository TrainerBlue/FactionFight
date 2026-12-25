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
  // both sides Proving Grounds unless `factions` says otherwise (null: nothing saved, the defaults)
  const open = async (opts = {}, init, factions = ['proving', 'proving']) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, ...opts });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); // no network needed
    if (factions) await ctx.addInitScript(([a, b]) => { localStorage.setItem('ff.faction', localStorage.getItem('ff.faction') ?? a); localStorage.setItem('ff.enemy', localStorage.getItem('ff.enemy') ?? b); }, factions);
    if (init) await ctx.addInitScript(init.fn, init.arg);
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.goto(url);
    await p.waitForSelector('#ovButtons button');
    return { ctx, p };
  };
  // screen position of grid square (cx, cy) of your own grid in the starting view (before any
  // scrolling or zooming), from the game's own camera module
  const cellXY = (p, cx, cy) => p.evaluate(async ([cx, cy]) => {
    const { createCamera } = await import('./src/render/view.js');
    const { cellCenter } = await import('./src/sim/game.js');
    const r = document.getElementById('stage').getBoundingClientRect();
    const cam = createCamera(); cam.resize(r.width, r.height);
    const c = cellCenter(0, cx, cy), [x, y] = cam.toScreen(c.x, c.y);
    return [r.x + x, r.y + y];
  }, [cx, cy]);
  // where the enemy castle is once zoomed all the way out (whole field on screen); in the starting
  // view on a phone that spot is open lane, so a tap there only finds the castle if the zoom happened
  const castleWhenZoomedOut = (p) => p.evaluate(async () => {
    const { createCamera } = await import('./src/render/view.js');
    const { minimapRect } = await import('./src/render/minimap.js');
    const { CASTLE_POS } = await import('./src/rules.js');
    const r = document.getElementById('stage').getBoundingClientRect();
    const cam = createCamera(); cam.resize(r.width, r.height);
    cam.zoomAt(0.001, 0, 0);
    const c = CASTLE_POS[1], [sx, sy] = cam.toScreen(c.x, c.y);
    return { x: r.x + sx, y: r.y + sy, minimap: !!minimapRect(cam) };
  });
  const info = (p) => p.textContent('#info');
  const dock = (p) => p.$$eval('#actions .act', (bs) => bs.map((b) => (b.disabled ? '[x]' : '') + b.querySelector('.n').textContent));
  const btn = async (p, text) => { const bb = await p.locator('#actions .act', { hasText: text }).first().boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
  const gold = async (p) => +(await p.textContent('#gold')).replace(/\D/g, '');
  const wait = (p, ms) => p.waitForTimeout(ms);

  await check('the menu fits a small phone: no faction or level name is cut off', async () => {
    for (const [width, height] of [[568, 320], [690, 317], [844, 390]]) {
      const { ctx, p } = await open({ viewport: { width, height } });
      const cut = await p.evaluate(() => { const bad = [], meter = document.createElement('canvas').getContext('2d');
        for (const b of document.querySelectorAll('.pick button')) if (b.scrollWidth > b.clientWidth + 1) bad.push(b.textContent);
        // the one line on what sets the chosen faction apart: tried with every faction, never cut short
        for (const sel of document.querySelectorAll('.choose select')) for (const o of sel.options) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); const line = sel.parentNode.querySelector('span'); if (!line.querySelector('b').textContent || line.scrollWidth > line.clientWidth + 1) bad.push(`line for ${o.textContent}`); }
        for (const sel of document.querySelectorAll('.choose select')) { const cs = getComputedStyle(sel); meter.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const room = sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); for (const o of sel.options) if (meter.measureText(o.textContent).width > room + 1) bad.push(o.textContent); }
        return bad; });
      assert.deepEqual(cut, [], `${width}x${height}`);
      await ctx.close();
    }
  });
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

  await check('selling takes two taps, ignores a fast double tap, and pays half (touch)', async () => {
    const { ctx, p } = await open({ hasTouch: true, isMobile: true });
    await p.tap('#ovButtons button'); await wait(p, 200);
    const [x, y] = await cellXY(p, 3, 1);
    await p.touchscreen.tap(x, y); await wait(p, 150);
    const b = await btn(p, 'Barracks');
    await p.touchscreen.tap(...b); await wait(p, 120); await p.touchscreen.tap(...b);
    await wait(p, 3600); // construction takes 3 s
    await p.touchscreen.tap(x, y); await wait(p, 150);
    assert.ok((await dock(p)).includes('Sell'), `finished building offers Sell: ${await dock(p)}`);
    const g = await gold(p);
    const sellAt = await btn(p, 'Sell');
    await p.touchscreen.tap(...sellAt); await wait(p, 60);
    assert.ok((await dock(p)).includes('Tap again to sell'), 'first tap only arms it');
    await p.touchscreen.tap(...sellAt); await wait(p, 150); // within the dock's 350 ms settle
    assert.ok((await gold(p)) < g + 50, 'a fast double tap does not sell');
    await wait(p, 400);
    await p.touchscreen.tap(...(await btn(p, 'Tap again to sell'))); await wait(p, 150);
    const after = await gold(p);
    assert.ok(after >= g + 50 && after < g + 60, `sold for half of 100 (gold ${g} -> ${after}; income may tick)`);
    assert.ok(!(await dock(p)).includes('Sell'), 'selection cleared');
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

  await check('the HUD counts your army against the cap and marks it when full', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    const { ctx, p } = await open({}, hot);
    await p.click('#ovButtons button'); await wait(p, 300);
    assert.equal(await p.textContent('#army'), '0/50', 'empty army at the start');
    const data = await p.evaluate(() => window.__snapshot());
    const at = await p.evaluate(async () => (await import('./src/sim/game.js')).cellCenter(0, 3, 1));
    await ctx.close();
    const soldiers = (n) => Array.from({ length: n }, (_, i) => ({ id: 9000 + i, team: 0, key: 'soldier', x: 1 + (i % 6), y: 18, hp: 50, cd: 9, target: 0, think: 9 }));
    for (const [n, shown, full] of [[3, '1.5', false], [100, '50', true]]) { // a Soldier takes 0.5
      const d = { ...data, s: { ...data.s, units: [...data.s.units.filter((u) => u.team !== 0), ...soldiers(n)] } };
      const r = await open({}, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: d });
      await wait(r.p, 200); // restored paused; the HUD still draws
      assert.equal(await r.p.textContent('#army'), `${shown}/50`);
      assert.equal(await r.p.evaluate(() => document.getElementById('army').parentElement.classList.contains('full')), full);
      assert.deepEqual(r.p.errs, []);
      await r.ctx.close();
    }
    // a dear unit that does not fit waits before the count reaches 50, and its building says why
    const hall = { id: 9500, team: 0, key: 'hall', cx: 3, cy: 1, ...at, hp: 1300, max: 1300, progress: 1, spawnT: -0.001, spawnLen: 20, invested: { gold: 300 } };
    const s = { ...data.s, buildings: [...data.s.buildings, hall], units: soldiers(98), players: data.s.players.map((q) => ({ ...q, strikes: 0 })) };
    const q = await open({}, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: { ...data, s } });
    await q.p.click('#ovButtons button'); await wait(q.p, 200);
    assert.equal(await q.p.textContent('#army'), '49/50');
    assert.ok(await q.p.evaluate(() => document.getElementById('army').parentElement.classList.contains('full')), 'marked while a unit waits');
    assert.ok(await q.p.locator('#actions .act', { hasText: 'Strike' }).isDisabled(), 'no Strike left');
    assert.ok(await q.p.locator('#actions .act', { hasText: 'Enemy army' }).isEnabled());
    await q.p.mouse.click(...(await cellXY(q.p, 3, 1))); await wait(q.p, 450);
    assert.match(await info(q.p), /Waiting for room: takes 1\.5, your army has 49 of 50/);
    assert.deepEqual(q.p.errs, []);
    await q.ctx.close();
  });

  await check('Sporadia: its build buttons fit, and a match with copies and a raised enemy comes back, with cards that say what they are', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    let data;
    for (const viewport of [{ width: 568, height: 320 }, { width: 844, height: 390 }]) {
      const { ctx, p } = await open({ viewport }, hot, ['sporadia', 'clockwork']);
      assert.match(await p.textContent('#factionNote'), /splits into two weaker copies/);
      await p.click('#ovButtons button'); await wait(p, 200);
      await p.mouse.click(...(await cellXY(p, 3, 1))); await wait(p, 150);
      assert.equal((await dock(p)).length, 10);
      const cut = await p.$$eval('#actions .act', (bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return b.scrollHeight > b.clientHeight || [...b.querySelectorAll('span,i')].some((x) => { const q = x.getBoundingClientRect(); return q.right > r.right || q.left < r.left; }); }).map((b) => b.textContent));
      assert.deepEqual(cut, [], `text cut off at ${viewport.width}`);
      data = await p.evaluate(() => window.__snapshot());
      await ctx.close();
    }
    const base = { team: 0, cd: 9, target: 0, think: 9 };
    const units = [{ ...base, id: 9001, key: 'capling', x: 1.5, y: 15, hp: 185 }, { ...base, id: 9002, key: 'capling', copy: 0.3, x: 3.5, y: 15, hp: 55 }, { ...base, id: 9003, key: 'guard', from: 'clockwork', raised: true, x: 5.3, y: 15, hp: 50 }]; // clear of the minimap
    const d = (list) => ({ ...data, s: { ...data.s, units: list } });
    const back = (list) => open({}, { fn: (x) => { window.claude = { hot: { data: x } }; }, arg: d(list) });
    const { ctx, p } = await back(units);
    assert.match(await p.textContent('#ovText'), /^Paused/);
    await p.click('#ovButtons button'); await wait(p, 100);
    const said = [];
    for (const u of units) {
      const at = await p.evaluate(async (u) => {
        const { createCamera } = await import('./src/render/view.js');
        const r = document.getElementById('stage').getBoundingClientRect(), cam = createCamera(); cam.resize(r.width, r.height);
        const [x, y] = cam.toScreen(u.x, u.y - 0.1); return [r.x + x, r.y + y];
      }, u);
      await p.mouse.click(...at); await wait(p, 100); said.push(await info(p));
    }
    assert.match(said[0], /^Your Capling 185 HP.*Splits into two copies/);
    assert.match(said[1], /^Your Capling copy 5\d HP/); assert.doesNotMatch(said[1], /Splits/);
    assert.match(said[2], /^Your Brass Guard.*Raised from the dead/);
    assert.deepEqual(p.errs, []);
    await ctx.close();
    const bad = await back([{ ...units[2], from: 'nobody' }]); // a unit from a faction that does not exist
    assert.doesNotMatch(await bad.p.textContent('#ovText'), /^Paused/);
    await bad.ctx.close();
  });

  await check('Animal Kingdom: its build buttons fit; a match with a cloud and an evolved animal comes back, the card says what it wears, and the minute announces it', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    let data;
    for (const viewport of [{ width: 568, height: 320 }, { width: 844, height: 390 }]) {
      const { ctx, p } = await open({ viewport }, hot, ['animal', 'clockwork']);
      assert.match(await p.textContent('#factionNote'), /Once a minute they evolve/);
      await p.click('#ovButtons button'); await wait(p, 200);
      await p.mouse.click(...(await cellXY(p, 3, 1))); await wait(p, 150);
      assert.equal((await dock(p)).length, 10);
      const cut = await p.$$eval('#actions .act', (bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return b.scrollHeight > b.clientHeight || [...b.querySelectorAll('span,i')].some((x) => { const q = x.getBoundingClientRect(); return q.right > r.right || q.left < r.left; }); }).map((b) => b.textContent));
      assert.deepEqual(cut, [], `text cut off at ${viewport.width}`);
      data = await p.evaluate(() => window.__snapshot());
      await ctx.close();
    }
    const unit = { team: 0, cd: 9, target: 0, think: 9, id: 9001, key: 'tapir', x: 4, y: 13, hp: 150, evo: { atk: 'pierce', armor: 'heavy' } };
    const cloud = { x: 4, y: 11, r: 0.7, team: 0, atk: 'magic', dps: 10, t: 2.5, life: 3, ground: true, air: true };
    const players = data.s.players.map((q, i) => (i ? q : { ...q, evo: { since: 59.4, deaths: { magic: 2, pierce: 1 }, atk: 'pierce' } }));
    const d = { ...data, s: { ...data.s, units: [unit], clouds: [cloud], players } };
    const { ctx, p } = await open({}, { fn: (x) => { window.claude = { hot: { data: x } }; }, arg: d });
    assert.match(await p.textContent('#ovText'), /^Paused/);
    await p.click('#ovButtons button'); await wait(p, 100);
    const at = await p.evaluate(async (u) => {
      const { createCamera } = await import('./src/render/view.js');
      const r = document.getElementById('stage').getBoundingClientRect(), cam = createCamera(); cam.resize(r.width, r.height);
      const [x, y] = cam.toScreen(u.x, u.y - 0.1); return [r.x + x, r.y + y];
    }, unit);
    await p.mouse.click(...at); await wait(p, 100);
    assert.match(await info(p), /^Your Plated Tapir .*Evolved: wears Heavy armor, grown against Pierce attacks\./);
    await p.waitForFunction(() => /Your animals evolved: new ones wear Medium armor, grown against Magic attacks/.test(document.body.textContent), null, { timeout: 5000 });
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('Tidehunters: the build buttons fit; the Black Market sells the enemy\'s unit type, the unit appears and the market closes for a moment', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    let data;
    for (const viewport of [{ width: 568, height: 320 }, { width: 844, height: 390 }]) {
      const { ctx, p } = await open({ viewport }, hot, ['tide', 'proving']);
      assert.match(await p.textContent('#factionNote'), /live off plunder/);
      await p.click('#ovButtons button'); await wait(p, 200);
      await p.mouse.click(...(await cellXY(p, 3, 1))); await wait(p, 150);
      assert.equal((await dock(p)).length, 11);
      const cut = await p.$$eval('#actions .act', (bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return b.scrollHeight > b.clientHeight || [...b.querySelectorAll('span,i')].some((x) => { const q = x.getBoundingClientRect(); return q.right > r.right || q.left < r.left; }); }).map((b) => b.textContent));
      assert.deepEqual(cut, [], `text cut off at ${viewport.width}`);
      data = await p.evaluate(() => window.__snapshot());
      // the same match with a finished market behind three unit buildings, and an enemy Barracks
      data.s = await p.evaluate(async (old) => {
        const { newGame, build } = await import('./src/sim/game.js');
        const s = newGame({ seed: old.seed, factions: ['tide', 'proving'], difficulty: old.difficulty });
        const add = (team, key, cx, cy) => { s.players[team].gold = 1e6; const err = build(s, team, key, cx, cy); if (err) throw new Error(`${key}: ${err}`); const b = s.buildings.at(-1); b.progress = 1; b.hp = b.max; };
        for (let cx = 0; cx < 3; cx++) add(0, 'deck', cx, 0);
        add(0, 'market', 5, 1); add(1, 'barracks', 0, 3);
        s.players[0].gold = 500; s.players[1].gold = 0;
        return JSON.parse(JSON.stringify(s));
      }, data.s);
      await ctx.close();
    }
    const { ctx, p } = await open({}, { fn: (x) => { window.claude = { hot: { data: x } }; }, arg: data });
    assert.match(await p.textContent('#ovText'), /^Paused/);
    await p.click('#ovButtons button'); await wait(p, 100);
    await p.mouse.click(...(await cellXY(p, 5, 1))); await wait(p, 150);
    assert.match(await info(p), /Open: tap a unit to buy it\..*5 times their bounty/);
    assert.deepEqual((await dock(p)).filter((x) => /Buy/.test(x)), ['Buy Soldier']);
    const before = await gold(p);
    await wait(p, 400); // the dock ignores taps right after it changes
    await p.mouse.click(...(await btn(p, 'Buy Soldier'))); await wait(p, 200);
    assert.ok(before - (await gold(p)) >= 10, `paid: ${before} -> ${await gold(p)}`);
    assert.match(await info(p), /Closed for \d+s\./);
    assert.deepEqual((await dock(p)).filter((x) => /Buy/.test(x)), ['[x]Buy Soldier']);
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('tapping a tower shows its card; minute 8 announces the burning and marks the clock', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    const { ctx, p } = await open({}, hot);
    await p.click('#ovButtons button'); await wait(p, 300);
    const data = await p.evaluate(() => window.__snapshot());
    await ctx.close();
    const d = { ...data, s: { ...data.s, t: 479.5, units: [] } };
    const r = await open({}, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: d });
    await r.p.click('#ovButtons button'); // resume
    const [x, y] = await r.p.evaluate(async () => {
      const { createCamera } = await import('./src/render/view.js');
      const { TOWER_POS } = await import('./src/rules.js');
      const b = document.getElementById('stage').getBoundingClientRect();
      const cam = createCamera(); cam.resize(b.width, b.height);
      const [sx, sy] = cam.toScreen(TOWER_POS[0][1].x, TOWER_POS[0][1].y);
      return [b.x + sx, b.y + sy];
    });
    await r.p.mouse.click(x, y); await wait(r.p, 150);
    assert.match(await info(r.p), /^Your tower: \d+ \/ 2200 HP, Fortified\. Shoots units in range 2\.6/);
    assert.deepEqual(await dock(r.p), ['Close'], 'nothing to sell or upgrade');
    await wait(r.p, 900);
    assert.match(await r.p.textContent('#toast'), /Buildings and towers burn now.*castles do not/);
    assert.ok(await r.p.evaluate(() => document.getElementById('clock').classList.contains('burn')));
    assert.deepEqual(r.p.errs, []);
    await r.ctx.close();
  });

  await check('full screen: shown where the browser allows it, toggles, and is hidden where it is forbidden', async () => {
    const { ctx, p } = await open({ viewport: { width: 1100, height: 700 } });
    const allowed = await p.evaluate(() => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled));
    const full = () => p.evaluate(() => !!(document.fullscreenElement || document.webkitFullscreenElement));
    assert.equal(await p.isVisible('#fsMenu'), allowed);
    if (engine === 'chromium') assert.ok(allowed, 'Chromium allows it, so the rest is really tested there');
    if (allowed) {
      await p.click('#fsMenu'); await wait(p, 400);
      assert.equal(await full(), true, 'from the menu');
      assert.equal(await p.textContent('#fsMenu'), 'Exit full screen');
      await p.click('#ovButtons button'); await wait(p, 200);
      await p.click('#fsBtn'); await wait(p, 400);
      assert.equal(await full(), false, 'and out again from the top bar');
      assert.equal(await p.evaluate(() => document.getElementById('overlay').hidden), true, 'the match goes on');
    }
    assert.deepEqual(p.errs, []);
    // inside a frame that does not allow it, no button that cannot work (WebKit logs an error there
    // for merely asking whether it is allowed, so page errors are checked above)
    await p.evaluate(() => { const f = document.createElement('iframe'); f.src = location.href; f.allow = "fullscreen 'none'"; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99'; document.body.append(f); });
    const fr = p.frameLocator('iframe');
    await fr.locator('#ovButtons button').waitFor();
    for (const id of ['#fsMenu', '#fsBtn']) assert.equal(await fr.locator(id).isVisible(), false, `${id} hidden`);
    await ctx.close();
  });

  await check('faction picker: defaults to Clockwork against Proving Grounds, remembers a choice, and a match uses it', async () => {
    const { ctx, p } = await open({ hasTouch: true, isMobile: true }, null, null);
    const chosen = () => p.$$eval('#factionRows select', (bs) => bs.map((b) => b.selectedOptions[0].textContent));
    assert.deepEqual(await chosen(), ['Clockwork', 'Proving Grounds']);
    assert.match(await p.textContent('#factionNote'), /scrap/);
    await p.tap('#ovButtons button'); await wait(p, 200);
    await p.touchscreen.tap(...(await cellXY(p, 3, 1))); await wait(p, 150);
    assert.equal((await dock(p)).length, 11, 'eleven buildings to place (Clockwork: the Sniper Nest is the eleventh)');
    assert.ok((await dock(p)).includes('Horse Yard'));
    const sheet = await p.$$eval('#actions .act', (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }));
    assert.ok(sheet.every(([w, h]) => w >= 44 && h >= 44), 'buttons big enough to tap');
    await p.tap('#menuBtn'); await wait(p, 150);
    await p.selectOption('select[data-team="0"]', 'proving'); await p.selectOption('select[data-team="1"]', 'clockwork');
    assert.match(await p.textContent('#factionNote'), /^Used from the next match\./);
    await p.tap('#ovButtons button.alt'); await wait(p, 200); // restart
    await p.touchscreen.tap(...(await cellXY(p, 3, 1))); await wait(p, 150);
    assert.ok((await dock(p)).includes('Barracks'), 'the next match uses the new choice');
    await p.reload(); await p.waitForSelector('#ovButtons button');
    assert.deepEqual(await chosen(), ['Proving Grounds', 'Clockwork'], 'remembered');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('menu: Start, both factions and the computer level are on screen without scrolling, also on small phones', async () => {
    for (const [width, height] of [[568, 320], [667, 331], [844, 390], [1280, 720]]) {
      const { ctx, p } = await open({ viewport: { width, height } }, null, null);
      const out = await p.$$eval('#ovButtons button, #menuSetup button, #menuSetup select', (bs) => bs.filter((b) => {
        const r = b.getBoundingClientRect(), box = document.querySelector('.panel').getBoundingClientRect();
        return r.height < 44 || r.top < box.top || r.bottom > box.bottom || r.right > box.right;
      }).map((b) => b.textContent));
      assert.deepEqual(out, [], `${width}x${height}`);
      await ctx.close();
    }
  });

  await check('a Treasure Box is locked in the dock until 3 unit buildings are finished', async () => {
    const { ctx, p } = await open();
    await p.click('#ovButtons button'); await wait(p, 200);
    await p.mouse.click(...(await cellXY(p, 1, 0))); await wait(p, 150);
    const at = await btn(p, 'Treasure Box');
    await p.mouse.click(...at); await wait(p, 450);
    assert.match(await info(p), /Needs 3 finished unit buildings/);
    assert.match(await p.locator('#actions .act', { hasText: 'Treasure Box' }).textContent(), /Locked/);
    await p.mouse.click(...at); await wait(p, 150);
    assert.match(await p.textContent('#toast'), /^Needs 3 finished unit buildings first/);
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('build buttons name attack and armor type, fit their text, and holding one opens its details without building', async () => {
    for (const viewport of [{ width: 568, height: 320 }, { width: 844, height: 390 }, { width: 1280, height: 720 }]) {
      const { ctx, p } = await open({ viewport }, null, ['clockwork', 'proving']);
      await p.click('#ovButtons button'); await wait(p, 200);
      await p.mouse.click(...(await cellXY(p, 3, 1))); await wait(p, 150);
      const types = Object.fromEntries(await p.$$eval('#actions .act', (bs) => bs.map((b) => [b.querySelector('.n').textContent, b.querySelector('.ty').textContent])));
      assert.deepEqual([types.Foundry, types['Coil Lab'], types['Horse Yard'], types['Treasure Box'], types['Strike Beacon']], ['NormalHeavy', 'MagicLight', 'SiegeHeavy', 'Income', 'Extra Strike']);
      const cut = await p.$$eval('#actions .act', (bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return b.scrollHeight > b.clientHeight || [...b.querySelectorAll('span,i')].some((x) => { const q = x.getBoundingClientRect(); return q.right > r.right || q.left < r.left; }); }).map((b) => b.textContent));
      assert.deepEqual(cut, [], `text cut off at ${viewport.width}`);
      const g = await gold(p), at = await btn(p, 'Rivet Shop');
      const cardShown = () => p.isVisible('#card');
      const hold = async (drift = 0) => { await p.mouse.move(...at); await p.mouse.down(); await wait(p, 100); await p.mouse.move(at[0], at[1] + drift); await wait(p, 550); const shown = await cardShown(); await p.mouse.up(); await wait(p, 120); return shown; };
      assert.equal(await hold(20), false, 'a drag is not a long press');
      await wait(p, 600);
      await p.mouse.click(...(await cellXY(p, 3, 1))); await wait(p, 150);
      await p.mouse.click(...at); await wait(p, 150); // selected: one more tap would build it
      const before = await btn(p, 'Rivet Shop');
      assert.deepEqual(before, at, 'the buttons do not move between the two taps');
      assert.equal(await hold(), true);
      assert.equal(await cardShown(), true, 'it stays open after the finger lifts');
      assert.match(await p.textContent('#card'), /Rivet Gunner.*PierceHeavy.*Strong vs Light, weak to Magic.*Upgrade: Rail Works/s);
      assert.equal(await gold(p), g, 'the long press did not build');
      await p.click('#card'); await wait(p, 100);
      assert.equal(await cardShown(), false, 'a tap closes it');
      await p.mouse.click(...at, { button: 'right' }); await wait(p, 100);
      assert.equal(await cardShown(), true, 'a right click opens it too');
      await p.keyboard.press('Escape'); await wait(p, 100);
      assert.equal(await cardShown(), false, 'Escape closes only the card');
      assert.ok((await dock(p)).includes('Rivet Shop'));
      await p.mouse.click(...at); await wait(p, 150);
      assert.equal(await gold(p), g - 190, 'the next tap builds');
      assert.deepEqual(p.errs, []);
      await ctx.close();
    }
  });

  if (engine === 'chromium') await check('holding a build button with a finger opens its details; the next tap closes them', async () => {
    const { ctx, p } = await open({ hasTouch: true, isMobile: true });
    await p.tap('#ovButtons button'); await wait(p, 200);
    await p.touchscreen.tap(...(await cellXY(p, 3, 1))); await wait(p, 150);
    const [x, y] = await btn(p, 'Sanctum'), g = await gold(p);
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await wait(p, 900);
    assert.equal(await p.isVisible('#card'), true);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(p, 700);
    assert.match(await p.textContent('#card'), /Adept/);
    assert.equal(await p.isVisible('#card'), true);
    const field = await cellXY(p, 3, 1);
    await p.touchscreen.tap(...field); await wait(p, 150);
    assert.equal(await p.isVisible('#card'), false);
    await p.touchscreen.tap(...(await btn(p, 'Sanctum'))); await wait(p, 150);
    await p.touchscreen.tap(...(await btn(p, 'Sanctum'))); await wait(p, 150);
    assert.equal(await gold(p), g - 190, 'and two taps still build');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('an upgrade button shows the types and details of the upgrade, also while it costs too much', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    const { ctx, p } = await open({}, hot);
    await p.click('#ovButtons button'); await wait(p, 300);
    const data = await p.evaluate(() => window.__snapshot());
    const c = await p.evaluate(async () => (await import('./src/sim/game.js')).cellCenter(0, 3, 1));
    await ctx.close();
    const made = (id, key, cx, cy, at) => ({ id, team: 0, key, cx, cy, ...at, hp: 650, max: 650, progress: 1, spawnT: 99, invested: { gold: 100 } });
    const s = { ...data.s, buildings: [...data.s.buildings, made(9200, 'barracks', 3, 1, c), made(9201, 'beacon', 0, 3, { x: 99, y: 99 })] };
    s.players[0].gold = 5;
    const r = await open({}, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: { ...data, s } });
    await r.p.click('#ovButtons button'); await wait(r.p, 200);
    assert.ok((await dock(r.p)).includes('Strike (2)'), 'a finished Strike Beacon counts');
    await r.p.mouse.click(...(await cellXY(r.p, 3, 1))); await wait(r.p, 450);
    const up = await btn(r.p, 'Upgrade');
    assert.match(await r.p.locator('#actions .act', { hasText: 'Upgrade' }).textContent(), /NormalHeavy.*200/s);
    await r.p.mouse.click(...up); await wait(r.p, 150);
    assert.match(await r.p.textContent('#toast'), /not enough/i);
    await r.p.mouse.move(...up); await r.p.mouse.down(); await wait(r.p, 600); await r.p.mouse.up(); await wait(r.p, 100);
    assert.match(await r.p.textContent('#card'), /Veteran/);
    assert.deepEqual(r.p.errs, []);
    await r.ctx.close();
  });

  await check('the dock summarises the enemy army and opens a full breakdown', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    const { ctx, p } = await open({}, hot);
    await p.click('#ovButtons button'); await wait(p, 300);
    const data = await p.evaluate(() => window.__snapshot());
    const spots = await p.evaluate(async () => { const { cellCenter } = await import('./src/sim/game.js'); return [0, 1].map((cx) => cellCenter(1, cx, 0)); });
    await ctx.close();
    // the summary is read off the enemy's unit buildings; a unit on the field changes nothing
    const range = (id, cx) => ({ id, team: 1, key: 'range', cx, cy: 0, ...spots[cx], hp: 1200, max: 1200, progress: 1, spawnT: 1e6, spawnLen: 22, invested: { gold: 150 } });
    const d = { ...data, s: { ...data.s, buildings: [...data.s.buildings, range(9100, 0), range(9101, 1)], units: [{ id: 9102, team: 1, key: 'adept', x: 4, y: 3, hp: 200, cd: 9, target: 0, think: 9 }] } };
    const r = await open({}, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: d });
    await r.p.click('#ovButtons button'); await wait(r.p, 200); // resume
    assert.equal(await info(r.p), 'Enemy trains mostly Pierce attack and Medium armor (2 unit buildings).');
    await r.p.click('#actions .act >> text=Enemy army'); await wait(r.p, 450); // past the settle time of the slot Close appears in
    assert.match(await info(r.p), /Attack: Pierce 100%/);
    assert.match(await info(r.p), /hit them hardest: Veteran, Soldier\. That take the least from them: Champion, Veteran\./);
    await r.p.click('#actions .act >> text=Close'); await wait(r.p, 150);
    assert.match(await info(r.p), /^Enemy trains mostly Pierce/);
    assert.deepEqual(r.p.errs, []);
    await r.ctx.close();
  });

  await check('an unseen enemy cannot be tapped; faded own hidden units, a leap, line and chain effects draw without error', async () => {
    const hot = { fn: () => { window.claude = { hot: { snapshot(f) { window.__snapshot = f; } } }; } };
    const { ctx, p } = await open({}, hot);
    await p.click('#ovButtons button'); await wait(p, 300);
    const data = await p.evaluate(() => window.__snapshot());
    await ctx.close();
    // concealed is per-unit state, so plain Soldiers can stand in for hidden units here
    const unit = (id, team, x, y, extra = {}) => ({ id, team, key: 'soldier', x, y, hp: 155, cd: 9, target: 0, think: 9, ...extra });
    // plus one of yours stopped mid-leap, and line and chain effects that last
    const units = [unit(9200, 1, 2.5, 13), unit(9201, 1, 4.2, 13, { concealed: true }), unit(9202, 0, 4, 16, { concealed: true }),
      unit(9203, 0, 3, 15, { dash: { vx: 0, vy: 0, t: 99, air: true } })];
    const fx = [{ kind: 'line', x: 1, y: 15, x2: 5, y2: 12, atk: 'pierce', t: 0, life: 99 },
      { kind: 'chain', x: 2, y: 14, x2: 3, y2: 13, atk: 'magic', t: 0, life: 99 }];
    const d = { ...data, s: { ...data.s, units, fx } };
    const r = await open({ hasTouch: true, isMobile: true }, { fn: (d) => { window.claude = { hot: { data: d } }; }, arg: d });
    const at = (x, y) => r.p.evaluate(async ([x, y]) => {
      const { createCamera } = await import('./src/render/view.js');
      const { minimapRect } = await import('./src/render/minimap.js');
      const rect = document.getElementById('stage').getBoundingClientRect();
      const cam = createCamera(); cam.resize(rect.width, rect.height);
      const [sx, sy] = cam.toScreen(x, y), m = minimapRect(cam);
      const onMap = !!m && sx >= m.x && sx <= m.x + m.w && sy >= m.y && sy <= m.y + m.h;
      return [rect.x + sx, rect.y + sy, sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height && !onMap];
    }, [x, y]);
    const seen = await at(2.5, 13), unseen = await at(4.2, 13);
    assert.ok(seen[2] && unseen[2], 'both spots are in the starting view, clear of the minimap');
    await r.p.click('#ovButtons button'); await wait(r.p, 100); // resume
    await r.p.touchscreen.tap(seen[0], seen[1]); await wait(r.p, 150);
    assert.match(await info(r.p), /^Enemy Soldier/, 'the visible enemy opens its card');
    await r.p.click('#actions .act >> text=Close'); await wait(r.p, 150);
    await r.p.touchscreen.tap(unseen[0], unseen[1]); await wait(r.p, 150);
    assert.doesNotMatch(await info(r.p), /Enemy Soldier/, 'the hidden enemy is not selectable');
    assert.deepEqual(r.p.errs, [], 'drawing them raised no error');
    await r.ctx.close();
  });

  await check('a font server that never answers does not hold up the game', async () => {
    const ctx = await browser.newContext();
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, () => {}); // never answers
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'commit' });
    await p.waitForSelector('#ovButtons button', { timeout: 5000 });
    await ctx.close();
  });

  await check('dragging scrolls without tapping; the minimap jumps back; zooming out shows the whole field', async () => {
    const { ctx, p } = await open();
    await p.click('#ovButtons button'); await wait(p, 200);
    const stage = await p.locator('#stage').boundingBox();
    const [x, y] = await cellXY(p, 3, 1);
    // drag the field 150 px left: no tap, and the spot where the square was now shows the open lane
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 150, y, { steps: 8 }); await p.mouse.up(); await wait(p, 100);
    assert.ok(!(await dock(p)).includes('Barracks'), 'a drag must not open the build sheet');
    await p.mouse.click(x, y); await wait(p, 150);
    assert.ok(!(await dock(p)).includes('Barracks'), 'after the drag, that spot is no longer your grid');
    // the minimap shows at the starting zoom on a phone; its left end is your castle
    const mm = await p.evaluate(async () => {
      const { minimapRect } = await import('./src/render/minimap.js');
      const { createCamera } = await import('./src/render/view.js');
      const r = document.getElementById('stage').getBoundingClientRect();
      const cam = createCamera(); cam.resize(r.width, r.height);
      return minimapRect(cam);
    });
    assert.ok(mm, 'minimap shown at the starting zoom on a phone');
    await p.mouse.click(stage.x + mm.x + 2, stage.y + mm.y + mm.h / 2); await wait(p, 100);
    await p.mouse.click(x, y); await wait(p, 150);
    assert.ok((await dock(p)).includes('Barracks'), 'after the jump, your grid is back where it started');
    await p.keyboard.press('Escape'); await wait(p, 50);
    // zoom all the way out with the wheel: the whole field fits, and the square moves to where the
    // camera module says it should be
    await p.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 400); await wait(p, 30); }
    const out = await castleWhenZoomedOut(p);
    assert.equal(out.minimap, false, 'no minimap when the whole field is on screen');
    await p.mouse.click(out.x, out.y); await wait(p, 150);
    assert.match(await info(p), /Enemy castle/, 'zoomed out, the enemy castle is on screen where expected');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  if (engine === 'chromium') await check('a two-finger pinch zooms (and never taps)', async () => {
    const { ctx, p } = await open({ hasTouch: true, isMobile: true });
    await p.tap('#ovButtons button'); await wait(p, 200);
    const stage = await p.locator('#stage').boundingBox();
    const cdp = await ctx.newCDPSession(p);
    const cx = stage.x + stage.width / 2, cy = stage.y + stage.height / 2;
    const touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] });
    await touch('touchStart', 150);
    for (let d = 140; d >= 10; d -= 10) { await touch('touchMove', d); await wait(p, 16); }
    await touch('touchEnd'); await wait(p, 150);
    assert.ok(!(await dock(p)).includes('Barracks'), 'a pinch must not tap');
    const at = await castleWhenZoomedOut(p);
    await p.touchscreen.tap(at.x, at.y); await wait(p, 150);
    assert.match(await info(p), /Enemy castle/, 'pinched all the way out, the enemy castle is on screen where expected');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('a screen taller than wide asks to turn the device and pauses the match', async () => {
    const { ctx, p } = await open();
    await p.click('#ovButtons button'); await wait(p, 300);
    await p.setViewportSize({ width: 390, height: 844 }); await wait(p, 300);
    assert.equal(await p.isVisible('#rotate'), true);
    const t1 = await p.textContent('#clock'); await wait(p, 1500);
    assert.equal(await p.textContent('#clock'), t1, 'clock stopped');
    await p.setViewportSize({ width: 844, height: 390 }); await wait(p, 200);
    assert.equal(await p.isVisible('#rotate'), false);
    assert.match(await p.textContent('#ovText'), /Paused/, 'comes back to the pause menu');
    assert.deepEqual(p.errs, []);
    await ctx.close();
  });

  await check('small and large landscape screens draw without errors', async () => {
    for (const viewport of [{ width: 568, height: 320 }, { width: 667, height: 375 }, { width: 1280, height: 800 }]) {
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
