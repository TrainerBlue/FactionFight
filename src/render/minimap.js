// The whole lane in a small strip at the bottom right of the field, shown while the camera is zoomed in:
// units and buildings as dots, and a frame for what is on screen. Tap or drag it to move there.
// Bottom right and no wider, because taps on it do not reach the field: in the starting view it must
// not cover any of your build squares (tests/view.test.js).

import { FIELD, GRID, GRID_Y } from '../rules.js';
import { TEAM } from './palette.js';
import { seenUnits } from '../sim/game.js';

const MAX_W = 240, MARGIN = 8;

/** Where the minimap sits on the stage, or null when the whole field is already on screen. */
export function minimapRect(cam) {
  if (cam.seesAll()) return null;
  const w = Math.min(MAX_W, cam.w * 0.38), h = (w * FIELD.w) / FIELD.h;
  return { x: cam.w - w - MARGIN, y: cam.h - h - MARGIN, w, h };
}

/** The world point under a stage position on the minimap, or null if it is not on the minimap. */
export function minimapHit(cam, sx, sy, slop = 10) {
  const r = minimapRect(cam);
  if (!r || sx < r.x - slop || sx > r.x + r.w + slop || sy < r.y - slop || sy > r.y + r.h + slop) return null;
  const k = r.w / FIELD.h;
  const along = Math.min(FIELD.h, Math.max(0, (sx - r.x) / k)), across = Math.min(FIELD.w, Math.max(0, (sy - r.y) / k));
  return [across, FIELD.h - along];
}

export function drawMinimap(ctx, cam, s) {
  const r = minimapRect(cam);
  if (!r) return;
  const k = r.w / FIELD.h, px = (x, y) => [r.x + (FIELD.h - y) * k, r.y + x * k];
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6);
  ctx.fillStyle = 'rgba(93,122,73,0.85)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  // build grids
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (const team of [0, 1]) {
    const a = GRID_Y[team](0), b = GRID_Y[team](GRID.rows);
    const [x1] = px(0, a), [x2] = px(0, b);
    ctx.fillRect(Math.min(x1, x2), r.y, Math.abs(x2 - x1), r.h);
  }
  for (const b of s.buildings) {
    const [x, y] = px(b.x, b.y), size = b.castle ? 6 : 3.5;
    ctx.fillStyle = TEAM[b.team];
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }
  for (const u of seenUnits(s, 0)) {
    const [x, y] = px(u.x, u.y);
    ctx.fillStyle = TEAM[u.team];
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  // what is on screen
  const [ax, ay] = cam.toWorld(0, 0), [bx, by] = cam.toWorld(cam.w, cam.h);
  const [vx1, vy1] = px(ax, ay), [vx2, vy2] = px(bx, by);
  const x1 = Math.max(r.x, Math.min(vx1, vx2)), x2 = Math.min(r.x + r.w, Math.max(vx1, vx2));
  const y1 = Math.max(r.y, Math.min(vy1, vy2)), y2 = Math.min(r.y + r.h, Math.max(vy1, vy2));
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
}
