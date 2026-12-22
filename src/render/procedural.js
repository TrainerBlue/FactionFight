// Procedural stand-in drawings. The game falls back to these when an image is missing, and
// tools/placeholders.html renders them into the placeholder PNGs, so both look the same.
// Every function draws centred on (0, 0); the caller translates (and rotates, if wanted).
// `pal` holds the colours: main and dark (team colour), atk (attack-type dot), gold and goldDark.

import { BUILDING_R } from '../sim/game.js';
import { FIELD, GRID_Y } from '../rules.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

// Role glyph: circle (line/melee), triangle (ranged), diamond (caster), square (siege), wings (flyer),
// hexagon (special).
export function glyph(ctx, role, r, fill, starColor) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (role === 'ranged') { ctx.moveTo(0, -r); ctx.lineTo(r, r * 0.8); ctx.lineTo(-r, r * 0.8); ctx.closePath(); }
  else if (role === 'caster') { ctx.moveTo(0, -r * 1.15); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.15); ctx.lineTo(-r, 0); ctx.closePath(); }
  else if (role === 'siege') ctx.rect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8);
  else if (role === 'flyer') { ctx.moveTo(-r * 1.3, -r * 0.2); ctx.lineTo(0, r * 0.5); ctx.lineTo(r * 1.3, -r * 0.2); ctx.lineTo(0, -r * 0.7); ctx.closePath(); }
  else if (role === 'special') { for (const [x, y] of [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]]) ctx.lineTo(x * r, y * r); ctx.closePath(); }
  else ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (starColor) { ctx.strokeStyle = starColor; ctx.lineWidth = Math.max(1.5, r * 0.09); ctx.stroke(); }
}

// A unit: role glyph in the team colour with a dot showing its attack type.
export function unitShape(ctx, role, r, pal, atkScale = 1) {
  ctx.strokeStyle = pal.outline ?? 'rgba(0,0,0,0.55)'; ctx.lineWidth = Math.max(1.5, r * 0.12);
  glyph(ctx, role, r, pal.main);
  ctx.stroke();
  ctx.fillStyle = pal.atk;
  ctx.beginPath(); ctx.arc(0, 0, Math.max(1.5, r * 0.35 * atkScale), 0, Math.PI * 2); ctx.fill();
}

// A building: rounded square with an emblem for its kind. k = pixels per cell.
// unitRole: the role of the unit it trains (for the glyph), if any.
export function buildingShape(ctx, d, unitRole, k, pal, done = true) {
  const half = k * BUILDING_R;
  roundRect(ctx, -half, -half, half * 2, half * 2, k * 0.1);
  ctx.fillStyle = pal.dark; ctx.fill();
  ctx.lineWidth = Math.max(2, k * 0.05); ctx.strokeStyle = pal.main; ctx.stroke();
  if (!done) return;
  const e = k * 0.17;
  if (d.kind === 'tower') {
    ctx.fillStyle = pal.main; ctx.beginPath(); ctx.arc(0, 0, e, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.atk; ctx.beginPath(); ctx.arc(0, 0, e * 0.45, 0, Math.PI * 2); ctx.fill();
  } else if (d.salvage) {
    scrapShape(ctx, e * 1.2, pal.main, pal.gold);
  } else if (d.division) { // one large, two small
    ctx.fillStyle = pal.main;
    for (const [x, y, r] of [[0, -0.5, 0.6], [-0.6, 0.6, 0.4], [0.6, 0.6, 0.4]]) { ctx.beginPath(); ctx.arc(x * e, y * e, r * e, 0, Math.PI * 2); ctx.fill(); }
  } else if (d.box) {
    ctx.fillStyle = pal.gold; ctx.fillRect(-e, -e * 0.7, e * 2, e * 1.4);
    ctx.fillStyle = pal.goldDark; ctx.fillRect(-e, -e * 0.1, e * 2, e * 0.2);
  } else if (d.unit) {
    if (d.legendary) {
      ctx.strokeStyle = pal.gold; ctx.lineWidth = Math.max(2, k * 0.05);
      ctx.strokeRect(-half + k * 0.08, -half + k * 0.08, half * 2 - k * 0.16, half * 2 - k * 0.16);
    }
    glyph(ctx, unitRole, e, pal.main, d.upgradeOnly ? pal.gold : null);
  }
}

// Scrap of a fallen machine: a broken cog, r = its radius.
export function scrapShape(ctx, r, plate = '#6b6357', core = '#c9a25a') {
  ctx.fillStyle = plate;
  for (let i = 0; i < 5; i++) { // five of eight teeth left
    ctx.save(); ctx.rotate((i * Math.PI) / 4); ctx.fillRect(-r * 0.18, -r, r * 0.36, r * 0.5); ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
}

// The castle, w x h pixels.
export function castleShape(ctx, w, h, pal) {
  ctx.fillStyle = pal.dark; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = pal.main; ctx.lineWidth = Math.max(3, h * 0.04); ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = pal.main;
  const t = Math.min(w, h) * 0.32;
  for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(cx * w / 2 - t / 2, cy * h / 2 - t / 2, t, t);
}

// What is left of a castle, w x h pixels.
export function ruinsShape(ctx, w, h, edge) {
  ctx.fillStyle = 'rgba(20,20,20,0.55)'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
  ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.setLineDash([]);
  ctx.fillStyle = '#3a3a3a';
  const t = Math.min(w, h) * 0.22;
  for (const [rx, ry] of [[-0.35, -0.2], [0.1, 0.25], [0.3, -0.3], [-0.1, 0.05], [0.38, 0.2]]) ctx.fillRect(rx * w - t / 2, ry * h - t / 2, t, t * 0.7);
}

// The field, through rect(x, y, w, h, fill) in world cells.
export function fieldShape(rect) {
  const W = FIELD.w, L = FIELD.h, a = GRID_Y[1](0), b = GRID_Y[0](0), mid = W / 2;
  rect(0, 0, W, L, '#4f6b3f');
  rect(0, a, W, b - a, '#5d7a49'); // the open middle
  rect(mid - 1.4, a, 2.8, b - a, '#7a6a4a'); // dirt road through it
  rect(mid - 1.25, 0, 2.5, a, '#6f6146'); // roads to the castles
  rect(mid - 1.25, b, 2.5, L - b, '#6f6146');
}
