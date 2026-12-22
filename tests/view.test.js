import test from 'node:test';
import assert from 'node:assert/strict';
import { GRID } from '../src/rules.js';
import { createCamera } from '../src/render/view.js';
import { minimapHit, minimapRect } from '../src/render/minimap.js';
import { cellCenter } from '../src/sim/game.js';

// stage sizes (page less the side dock and the top bar) of phones held sideways
const HUD = 40;
const stage = (w, h) => [w - Math.min(320, Math.max(220, w * 0.3)), h - HUD];
const PHONES = { small: [568, 320], 'iPhone SE': [667, 375], 'iPhone SE, bars': [667, 331], 'iPhone 15': [734, 343], 'iPhone 12': [844, 390], 'Pixel 7': [863, 360], 'large phone': [932, 430] };

test('in the starting view on a phone, every build square is on screen and clear of the minimap', () => {
  let withMap = 0;
  for (const [name, size] of Object.entries(PHONES)) {
    const cam = createCamera();
    cam.resize(...stage(...size));
    if (minimapRect(cam)) withMap++;
    for (let cx = 0; cx < GRID.cols; cx++) for (let cy = 0; cy < GRID.rows; cy++) {
      const c = cellCenter(0, cx, cy);
      for (const [dx, dy] of [[0, 0], [-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
        const [x, y] = cam.toScreen(c.x + dx, c.y + dy);
        assert.ok(x >= 0 && y >= 0 && x <= cam.w && y <= cam.h, `${name}: square ${cx},${cy} on screen`);
        assert.equal(minimapHit(cam, x, y), null, `${name}: square ${cx},${cy} is under the minimap`);
      }
    }
  }
  assert.ok(withMap >= 5, `the minimap shows on most of these (${withMap}), so this checks something`);
});
