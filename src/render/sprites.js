// Image loading and drawing. Every image in the asset catalog is loaded in the background;
// until (or unless) it loads, the renderer draws the procedural stand-in instead, so a
// missing or broken file never breaks the game.

import { catalog, strip } from '../assets/catalog.js';
import { TEAM } from './palette.js';

// Catalog paths are relative to the project root; resolve them from this file, not from the page.
const ROOT = new URL('../../', import.meta.url);
const url = (file) => new URL(file, ROOT).href;

const entries = new Map(); // id -> { a, st, img, mask, tint: [team0, team1] }
const waiting = new Map(); // id -> callbacks for whenLoaded

export function loadSprites() {
  for (const a of catalog()) {
    if (!a.file || a.status === 'needed' || entries.has(a.id)) continue;
    const e = { a, st: strip(a.spec), img: null, mask: null, tint: [] };
    entries.set(a.id, e);
    const img = new Image();
    img.onload = () => {
      e.img = img; e.tint = [];
      for (const cb of waiting.get(a.id) || []) cb(img);
      waiting.delete(a.id);
    };
    img.src = url(a.file);
    if (a.mask) {
      const m = new Image();
      m.onload = () => { e.mask = m; e.tint = []; };
      m.src = url(a.mask);
    }
  }
}

export const has = (id) => !!entries.get(id)?.img;

export function whenLoaded(id, cb) {
  const e = entries.get(id);
  if (e?.img) cb(e.img);
  else waiting.set(id, [...(waiting.get(id) || []), cb]);
}

// The image, tinted for a team if it has a team mask. Tinted copies are made once and kept.
function source(e, team) {
  if (team === undefined || team === null || !e.mask) return e.img;
  return (e.tint[team] ||= tinted(e.img, e.mask, TEAM[team]));
}

// Multiply the team colour into the masked parts of the image (light grey becomes the team colour).
function tinted(img, mask, color) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const layer = document.createElement('canvas');
  layer.width = w; layer.height = h;
  const lg = layer.getContext('2d');
  lg.drawImage(mask, 0, 0, w, h);
  lg.globalCompositeOperation = 'source-in';
  lg.fillStyle = color; lg.fillRect(0, 0, w, h);
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const g = out.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.drawImage(layer, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0); // keep the image's own outline
  return out;
}

// Which frame of the strip to show. anim: a name from the spec's frames; t: seconds (loops at
// the spec's fps); progress: 0..1 through a one-shot animation (overrides t).
function frameIndex(e, anim, t, progress) {
  const { start, frames } = e.st;
  const name = anim && frames[anim] ? anim : Object.keys(frames)[0];
  const n = frames[name];
  if (n <= 1) return start[name];
  if (progress !== undefined) return start[name] + Math.min(n - 1, Math.max(0, Math.floor(progress * n)));
  const fps = e.a.spec.fps?.[name] || 6;
  return start[name] + (Math.floor((t || 0) * fps) % n);
}

// Draw an upright sprite centred at (x, y) in a w x h box (screen pixels).
// o: { team, anim, t, progress, flip, rot }. Returns false if the image is not available.
export function drawSprite(ctx, id, x, y, w, h, o = {}) {
  const e = entries.get(id);
  if (!e?.img) return false;
  const src = source(e, o.team);
  const fw = src.width / e.st.total, i = frameIndex(e, o.anim, o.t, o.progress);
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  ctx.drawImage(src, i * fw, 0, fw, src.height, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}

// Draw a field image (terrain, castle, ruins) over the world rectangle (x, y, w, h) in cells.
// These images are drawn as they appear on screen (the lane left to right), never rotated.
// flip: mirror left to right (the enemy's castle faces the other way).
export function drawField(ctx, v, id, x, y, w, h, o = {}) {
  const e = entries.get(id);
  if (!e?.img) return false;
  const src = source(e, o.team);
  const [ax, ay] = v.toScreen(x, y), [bx, by] = v.toScreen(x + w, y + h);
  const sx = Math.min(ax, bx), sy = Math.min(ay, by), sw = Math.abs(bx - ax), sh = Math.abs(by - ay);
  const fw = src.width / e.st.total;
  ctx.save();
  if (o.flip) { ctx.translate(sx + sw, sy); ctx.scale(-1, 1); } else ctx.translate(sx, sy);
  ctx.drawImage(src, 0, 0, fw, src.height, 0, 0, sw, sh);
  ctx.restore();
  return true;
}
