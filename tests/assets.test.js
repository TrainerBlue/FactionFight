import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { audit, renderDoc, pngSize } from '../tools/assets.mjs';
import { catalog, prompt, strip, SPEC } from '../src/assets/catalog.js';
import { FACTIONS } from '../src/factions/index.js';

test('asset files match the catalog: present, right size, no orphans', () => {
  const { problems } = audit();
  assert.deepEqual(problems, []);
});

test('every unit and building has an art brief and a catalog entry', () => {
  const ids = new Set(catalog().map((a) => a.id));
  for (const f of Object.values(FACTIONS)) {
    for (const k of Object.keys(f.units)) assert.ok(ids.has(`unit/${f.id}/${k}`), `unit/${f.id}/${k}`);
    for (const k of Object.keys(f.buildings)) assert.ok(ids.has(`building/${f.id}/${k}`), `building/${f.id}/${k}`);
    for (const d of [...Object.values(f.units), ...Object.values(f.buildings)]) assert.equal(typeof d.art, 'string');
  }
});

test('docs/assets.md is up to date', () => {
  const doc = fs.readFileSync(new URL('../docs/assets.md', import.meta.url), 'utf8');
  assert.equal(doc, renderDoc(audit().list), 'run node tools/assets.mjs');
});

test('the audit catches a wrong size, a missing file and an orphan', () => {
  const root = fs.mkdtempSync('/tmp/ff-assets-');
  try {
    const list = catalog().filter((a) => a.file);
    const png = (w, h) => {
      const b = Buffer.alloc(33);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
      b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
      return b;
    };
    for (const a of list) {
      const [w, h] = a.spec.px;
      for (const f of [a.file, a.mask].filter(Boolean)) {
        fs.mkdirSync(`${root}/${f}`.replace(/\/[^/]+$/, ''), { recursive: true });
        fs.writeFileSync(`${root}/${f}`, png(w * strip(a.spec).total, h));
      }
    }
    assert.deepEqual(audit(root).problems, []);
    fs.writeFileSync(`${root}/${list[0].file}`, png(1, 1));
    fs.rmSync(`${root}/${list[1].file}`);
    fs.writeFileSync(`${root}/assets/stray.png`, png(1, 1));
    const p = audit(root).problems.join('\n');
    assert.match(p, new RegExp(`${list[0].id}: .* is 1x1`));
    assert.match(p, new RegExp(`${list[1].id}: image missing`));
    assert.match(p, /assets\/stray\.png: not in the catalog/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('pngSize reads the header and rejects other files', () => {
  assert.deepEqual(pngSize(fs.readFileSync(new URL('../assets/icon/gold.png', import.meta.url))), SPEC.icon.px);
  assert.equal(pngSize(Buffer.from('not a png at all, just some text')), null);
});

test('briefs: each image prompt states its size and, with a mask, the team rule', () => {
  for (const a of catalog().filter((x) => x.file)) {
    const p = prompt(a);
    assert.match(p, new RegExp(`${a.spec.px[0]}x${a.spec.px[1]} px`), a.id);
    assert.equal(p.includes('mask PNG'), !!a.mask, a.id);
  }
});
