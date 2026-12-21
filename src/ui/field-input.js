// Touch, mouse and wheel on the field: a tap selects (onTap), one finger or the mouse drags the view,
// two fingers pinch to zoom, the wheel zooms, a sideways scroll pans, and the minimap moves the view
// to where it is touched. A press counts as a tap only if it barely moved and no second finger joined.

import { minimapHit } from '../render/minimap.js';

export const TAP_SLOP = 12; // px a finger may drift and still tap (more starts a drag)

export function attachFieldInput(canvas, cam, onTap) {
  const pts = new Map(); // pointerId -> { x, y, x0, y0 }
  let mode = null;       // 'tap' | 'pan' | 'pinch' | 'minimap'
  let pinch = null;      // { d, mx, my }

  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    canvas.setPointerCapture?.(e.pointerId);
    const [x, y] = pos(e);
    pts.set(e.pointerId, { x, y, x0: x, y0: y });
    if (pts.size === 1) {
      const hit = minimapHit(cam, x, y);
      mode = hit ? 'minimap' : 'tap';
      if (hit) cam.centerOn(...hit);
    } else if (pts.size === 2) {
      mode = 'pinch';
      pinch = two();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const [x, y] = pos(e), dx = x - p.x, dy = y - p.y;
    p.x = x; p.y = y;
    if (mode === 'minimap') {
      const hit = minimapHit(cam, x, y, 60);
      if (hit) cam.centerOn(...hit);
    } else if (mode === 'tap' && Math.abs(x - p.x0) + Math.abs(y - p.y0) > TAP_SLOP) {
      mode = 'pan';
      cam.pan(x - p.x0, y - p.y0);
    } else if (mode === 'pan') {
      cam.pan(dx, dy);
    } else if (mode === 'pinch' && pts.size === 2) {
      const now = two();
      if (pinch.d > 0) cam.zoomAt(now.d / pinch.d, now.mx, now.my);
      cam.pan(now.mx - pinch.mx, now.my - pinch.my);
      pinch = now;
    }
  });

  const end = (e, cancelled) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    pts.delete(e.pointerId);
    // the square under the finger when it went down, not where it lifted: on small squares a few
    // pixels of drift would otherwise pick the neighbour
    if (!cancelled && mode === 'tap' && pts.size === 0) onTap(p.x0, p.y0);
    if (pts.size === 0) mode = null;
    else if (mode === 'pinch') mode = 'pan'; // one finger left after a pinch: keep dragging, never tap
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [x, y] = pos(e);
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; // lines, pages -> px
    if (!e.ctrlKey && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) {
      cam.pan(-(e.shiftKey ? e.deltaY : e.deltaX) * unit, 0); // sideways scroll (or Shift + wheel) pans
    } else {
      cam.zoomAt(Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0015)), x, y); // trackpad pinch sends ctrlKey
    }
  }, { passive: false });
}
