// Maps the 8 x 16 field to the screen. Portrait screens show the lane bottom-to-top;
// wide screens rotate it so your castle is on the left. The simulation never knows which.

import { FIELD } from '../rules.js';

// portrait: whether to show the lane bottom-to-top. The game passes the page layout's own answer
// (dock below the field, or beside it), so the field never turns sideways under a bottom dock.
export function makeView(cssW, cssH, portrait = cssH >= cssW) {
  if (portrait) {
    const s = Math.min(cssW / FIELD.w, cssH / FIELD.h);
    const ox = (cssW - FIELD.w * s) / 2, oy = (cssH - FIELD.h * s) / 2;
    return {
      portrait, s, ox, oy, w: cssW, h: cssH,
      toScreen: (x, y) => [ox + x * s, oy + y * s],
      toWorld: (sx, sy) => [(sx - ox) / s, (sy - oy) / s],
      // size of a world-space box on screen
      box: (w, h) => [w * s, h * s],
    };
  }
  const s = Math.min(cssW / FIELD.h, cssH / FIELD.w);
  const ox = (cssW - FIELD.h * s) / 2, oy = (cssH - FIELD.w * s) / 2;
  return {
    portrait, s, ox, oy, w: cssW, h: cssH,
    toScreen: (x, y) => [ox + (FIELD.h - y) * s, oy + x * s],
    toWorld: (sx, sy) => [(sy - oy) / s, FIELD.h - (sx - ox) / s],
    box: (w, h) => [h * s, w * s],
  };
}
