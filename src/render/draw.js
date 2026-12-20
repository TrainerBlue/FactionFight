// Canvas drawing. Everything is procedural: no image assets.

import { FIELD, GRID, CASTLE, CASTLE_POS, STRIKE, UPGRADE_TIME } from '../rules.js';
import { bdef, udef, faction, cellCenter, unitRadius, BUILDING_R } from '../sim/game.js';

const TEAM = ['#3f8cff', '#e5484d'];
const TEAM_DARK = ['#1d4fa8', '#8e1f26'];
const ATK = { normal: '#f1f1f1', pierce: '#9be36b', magic: '#c39bff', siege: '#ffb347', chaos: '#ff5d8a' };
const TEXT = { gold: '#ffd257', lumber: '#8ee6c8', white: '#ffffff' };

export function draw(ctx, v, s, ui) {
  const { s: k } = v;
  ctx.fillStyle = '#2f3b2a';
  ctx.fillRect(0, 0, v.w, v.h);

  // field
  rectW(ctx, v, 0, 0, FIELD.w, FIELD.h, '#4f6b3f');
  rectW(ctx, v, 0, 5.5, FIELD.w, 5, '#5d7a49'); // lane
  rectW(ctx, v, 2.6, 5.5, 2.8, 5, '#7a6a4a'); // dirt road
  rectW(ctx, v, 2.75, 0, 2.5, 5.5, '#6f6146');
  rectW(ctx, v, 2.75, 10.5, 2.5, 5.5, '#6f6146');

  // strike zone shading
  if (ui.mode === 'strike') rectW(ctx, v, 0, FIELD.h / 2, FIELD.w, FIELD.h / 2, 'rgba(255,80,80,0.12)');

  // grids
  for (const team of [0, 1]) {
    for (let cy = 0; cy < GRID.rows; cy++) for (let cx = 0; cx < GRID.cols; cx++) {
      const c = cellCenter(team, cx, cy);
      const [x, y] = v.toScreen(c.x, c.y);
      ctx.strokeStyle = team === 0 ? 'rgba(220,240,255,0.28)' : 'rgba(255,220,220,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - k * 0.48, y - k * 0.48, k * 0.96, k * 0.96);
    }
  }

  // selected cell
  if (ui.cell) {
    const c = cellCenter(0, ui.cell.cx, ui.cell.cy);
    const [x, y] = v.toScreen(c.x, c.y);
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - k * 0.47, y - k * 0.47, k * 0.94, k * 0.94);
    if (ui.ghost) {
      ctx.globalAlpha = 0.45;
      drawBuildingShape(ctx, s, x, y, k, 0, faction(s, 0).buildings[ui.ghost], 1);
      ctx.globalAlpha = 1;
    }
  }

  // a destroyed castle leaves ruins (it is removed from the state when it falls)
  for (const team of [0, 1]) if (!s.buildings.some((b) => b.castle && b.team === team)) drawRuins(ctx, v, team);

  // buildings
  for (const b of s.buildings) {
    const [x, y] = v.toScreen(b.x, b.y);
    if (b.castle) { drawCastle(ctx, v, b); continue; }
    const d = bdef(s, b);
    ctx.globalAlpha = b.progress < 1 ? 0.55 + 0.45 * b.progress : 1;
    drawBuildingShape(ctx, s, x, y, k, b.team, d, b.progress);
    ctx.globalAlpha = 1;
    if (ui.selected === b.id) {
      ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 3;
      ctx.strokeRect(x - k * 0.47, y - k * 0.47, k * 0.94, k * 0.94);
    }
    // progress: construction, upgrade, or next spawn (own side only)
    let prog = null, col = '#ffffff';
    if (b.progress < 1) prog = b.progress;
    else if (b.upgrading) { prog = b.upgrading.t / UPGRADE_TIME; col = '#ffd257'; }
    else if (d.unit && b.team === 0) prog = 1 - Math.max(0, b.spawnT) / d.every;
    if (prog !== null) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + k * 0.3, y - k * 0.3, k * 0.11, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
    }
    if (b.hp < b.max * 0.999) hpBar(ctx, x, y + k * 0.42, k * 0.8, b.hp / b.max, b.team);
  }

  // units: ground first, then flyers
  const sorted = [...s.units].sort((a, b) => (udef(s, a).fly ? 1 : 0) - (udef(s, b).fly ? 1 : 0));
  for (const u of sorted) drawUnit(ctx, v, s, u, ui.selected === u.id);

  // shots
  for (const sh of s.shots) {
    const [x, y] = v.toScreen(sh.x, sh.y);
    ctx.fillStyle = ATK[sh.atk] || '#fff';
    ctx.beginPath();
    ctx.arc(x, y, sh.splash ? k * 0.09 : k * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // effects
  for (const f of s.fx) drawFx(ctx, v, f);

  // strike aim
  if (ui.mode === 'strike' && ui.aim) {
    const [x, y] = v.toScreen(ui.aim.x, ui.aim.y);
    ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, STRIKE.radius * k, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,90,90,0.18)'; ctx.fill();
  }
}

function rectW(ctx, v, x, y, w, h, fill) {
  const [ax, ay] = v.toScreen(x, y), [bx, by] = v.toScreen(x + w, y + h);
  ctx.fillStyle = fill;
  ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

function drawBuildingShape(ctx, s, x, y, k, team, d, progress) {
  const half = k * BUILDING_R;
  roundRect(ctx, x - half, y - half, half * 2, half * 2, k * 0.1);
  ctx.fillStyle = TEAM_DARK[team];
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = TEAM[team];
  ctx.stroke();
  if (progress < 1) return;
  // emblem by kind
  ctx.fillStyle = TEAM[team];
  const e = k * 0.17;
  if (d.kind === 'tower') {
    ctx.beginPath(); ctx.arc(x, y, e, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ATK[d.atk]; ctx.beginPath(); ctx.arc(x, y, e * 0.45, 0, Math.PI * 2); ctx.fill();
  } else if (d.box) {
    ctx.fillStyle = '#ffd257'; ctx.fillRect(x - e, y - e * 0.7, e * 2, e * 1.4);
    ctx.fillStyle = '#8a6412'; ctx.fillRect(x - e, y - e * 0.1, e * 2, e * 0.2);
  } else if (d.unit) {
    if (d.legendary) { ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 2; ctx.strokeRect(x - half + 3, y - half + 3, half * 2 - 6, half * 2 - 6); }
    glyph(ctx, faction(s, team).units[d.unit].role, x, y, e, TEAM[team], d.upgradeOnly);
  }
}

function glyph(ctx, role, x, y, r, fill, star) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (role === 'ranged') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); }
  else if (role === 'caster') { ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.15); ctx.lineTo(x - r, y); ctx.closePath(); }
  else if (role === 'siege') ctx.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
  else if (role === 'flyer') { ctx.moveTo(x - r * 1.3, y - r * 0.2); ctx.lineTo(x, y + r * 0.5); ctx.lineTo(x + r * 1.3, y - r * 0.2); ctx.lineTo(x, y - r * 0.7); ctx.closePath(); }
  else ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (star) { ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 1.5; ctx.stroke(); }
}

function drawUnit(ctx, v, s, u, selected) {
  const d = udef(s, u), k = v.s;
  const [x, y0] = v.toScreen(u.x, u.y);
  const r = unitRadius(d) * k;
  let y = y0;
  if (d.fly) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y0 + r * 0.6, r * 0.9, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    y = y0 - k * 0.25;
  }
  ctx.save();
  // point ranged units toward the enemy
  const [fx, fy] = v.toScreen(u.x, u.y + (u.team === 0 ? -1 : 1));
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(fy - y0, fx - x) + Math.PI / 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2;
  glyph(ctx, d.role, 0, 0, r, TEAM[u.team]);
  ctx.stroke();
  ctx.fillStyle = ATK[d.atk];
  ctx.beginPath(); ctx.arc(0, 0, Math.max(1.5, r * 0.35), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (selected) { ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke(); }
  if (u.hp < d.hp) hpBar(ctx, x, y - r - 5, Math.max(14, r * 2.2), u.hp / d.hp, u.team);
}

function drawCastle(ctx, v, b) {
  const [x, y] = v.toScreen(b.x, b.y);
  const [w, h] = v.box(CASTLE.w, CASTLE.h);
  ctx.fillStyle = TEAM_DARK[b.team];
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = TEAM[b.team]; ctx.lineWidth = 3;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  // towers at the corners
  ctx.fillStyle = TEAM[b.team];
  const t = Math.min(w, h) * 0.32;
  for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(x + cx * w / 2 - t / 2, y + cy * h / 2 - t / 2, t, t);
  hpBar(ctx, x, y, w * 0.7, b.hp / b.max, b.team, 7);
  ctx.fillStyle = '#fff';
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(Math.ceil(b.hp), x, y - 8);
}

function drawRuins(ctx, v, team) {
  const c = CASTLE_POS[team];
  const [x, y] = v.toScreen(c.x, c.y);
  const [w, h] = v.box(CASTLE.w, CASTLE.h);
  ctx.fillStyle = 'rgba(20,20,20,0.55)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = TEAM_DARK[team]; ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#3a3a3a';
  const t = Math.min(w, h) * 0.22; // scattered rubble
  for (const [rx, ry] of [[-0.35, -0.2], [0.1, 0.25], [0.3, -0.3], [-0.1, 0.05], [0.38, 0.2]]) ctx.fillRect(x + rx * w - t / 2, y + ry * h - t / 2, t, t * 0.7);
}

function hpBar(ctx, x, y, w, frac, team, h = 4) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = frac > 0.5 ? '#4cd964' : frac > 0.25 ? '#ffcc00' : '#ff3b30';
  ctx.fillRect(x - w / 2, y - h / 2, w * Math.max(0, frac), h);
}

function drawFx(ctx, v, f) {
  const [x, y] = v.toScreen(f.x, f.y), a = 1 - f.t / f.life, k = v.s;
  ctx.globalAlpha = Math.max(0, a);
  if (f.kind === 'text') {
    ctx.fillStyle = TEXT[f.color] || '#fff';
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
    const yy = y - f.t * 18;
    ctx.strokeText(f.text, x, yy); ctx.fillText(f.text, x, yy);
  } else if (f.kind === 'ring') {
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, f.r * k * (0.5 + f.t / f.life / 2), 0, Math.PI * 2); ctx.stroke();
  } else if (f.kind === 'strike') {
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    ctx.beginPath(); ctx.arc(x, y, f.r * k * (0.3 + 0.7 * (f.t / f.life)), 0, Math.PI * 2); ctx.fill();
  } else if (f.kind === 'death') {
    ctx.fillStyle = TEAM[f.team];
    const r = (f.big ? 0.5 : 0.2) * k * (1 + f.t * 2);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
