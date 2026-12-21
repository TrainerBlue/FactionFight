// Maps the field to the screen through a camera the person can zoom and scroll. Landscape only:
// the lane runs left to right with your castle (team 0) on the left, and x (across the lane)
// runs top to bottom. The simulation never knows about any of this.

import { FIELD } from '../rules.js';

/** Squares this size or bigger (CSS px) are comfortable to tap; the default zoom aims for it. */
export const TAP_CELL = 44;
const MAX_CELL = 110;

export function createCamera() {
  const L = FIELD.h, W = FIELD.w;
  const cam = {
    s: 1, ox: 0, oy: 0, w: 0, h: 0, moved: false,
    /** world (x across, y along the lane) -> screen px within the stage */
    toScreen: (x, y) => [cam.ox + (L - y) * cam.s, cam.oy + x * cam.s],
    toWorld: (sx, sy) => [(sy - cam.oy) / cam.s, L - (sx - cam.ox) / cam.s],
    /** a world-space box (w across, h along) as [width, height] on screen */
    box: (w, h) => [h * cam.s, w * cam.s],
    /** the smallest zoom shows the whole field; the largest makes squares MAX_CELL px */
    limits() {
      const all = Math.min(cam.w / L, cam.h / W);
      return { min: all, max: Math.max(all, MAX_CELL), all };
    },
    /** whether the whole field is on screen (then no minimap is needed) */
    seesAll: () => L * cam.s <= cam.w + 0.5 && W * cam.s <= cam.h + 0.5,
    /** keep the field covering the screen (or centred where it is smaller than the screen) */
    clamp() {
      const { min, max } = cam.limits();
      cam.s = Math.min(max, Math.max(min, cam.s));
      const fw = L * cam.s, fh = W * cam.s;
      cam.ox = fw <= cam.w ? (cam.w - fw) / 2 : Math.min(0, Math.max(cam.w - fw, cam.ox));
      cam.oy = fh <= cam.h ? (cam.h - fh) / 2 : Math.min(0, Math.max(cam.h - fh, cam.oy));
    },
    /** whole field if its squares are big enough to tap, else tap-sized squares, your side first */
    home() {
      const { all } = cam.limits(), fill = cam.h / W; // fill: the field's width spans the height
      cam.s = all >= TAP_CELL ? all : Math.max(all, Math.min(fill, TAP_CELL));
      cam.ox = 0; cam.oy = (cam.h - W * cam.s) / 2;
      cam.moved = false;
      cam.clamp();
    },
    /** the stage changed size: keep the same spot in the middle, or go home if not moved yet */
    resize(w, h) {
      const [cx, cy] = cam.w ? cam.toWorld(cam.w / 2, cam.h / 2) : [W / 2, L / 2];
      cam.w = w; cam.h = h;
      if (!cam.moved) { cam.home(); return; }
      cam.clamp();
      cam.centerOn(cx, cy);
    },
    pan(dx, dy) { cam.ox += dx; cam.oy += dy; cam.moved = true; cam.clamp(); },
    /** zoom by `factor`, keeping the world point under (sx, sy) where it is */
    zoomAt(factor, sx, sy) {
      const [wx, wy] = cam.toWorld(sx, sy);
      const { min, max } = cam.limits();
      cam.s = Math.min(max, Math.max(min, cam.s * factor));
      cam.ox = sx - (L - wy) * cam.s;
      cam.oy = sy - wx * cam.s;
      cam.moved = true;
      cam.clamp();
    },
    centerOn(wx, wy) {
      cam.ox = cam.w / 2 - (L - wy) * cam.s;
      cam.oy = cam.h / 2 - wx * cam.s;
      cam.clamp();
    },
  };
  return cam;
}
