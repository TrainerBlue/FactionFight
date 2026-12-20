// Writes placeholder PNGs for every catalog image that is not 'final'.
//   node tools/make-placeholders.cjs            all of them
//   node tools/make-placeholders.cjs unit/proving/soldier castle   only these ids
// Needs Playwright with Chromium. Final art is never overwritten.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/placeholders.html`);
    await page.waitForFunction(() => window.placeholdersReady);
    const only = process.argv.slice(2);
    const files = await page.evaluate((o) => window.renderPlaceholders(o.length ? o : null), only);
    for (const f of files) {
      const out = path.join(root, f.path);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, Buffer.from(f.data.split(',')[1], 'base64'));
    }
    console.log(`wrote ${files.length} files`);
  } finally { await browser.close(); server.close(); }
});
