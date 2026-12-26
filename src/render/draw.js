// Canvas drawing. Each thing is drawn from its image in the asset catalog when that image has
// loaded (src/render/sprites.js), and from the procedural stand-in (src/render/procedural.js)
// otherwise. The game's own overlays (grid, selection, progress rings, HP bars, text) are
// always drawn here.

import { FIELD, GRID, CASTLE, CASTLE_POS, TOWER, STRIKE, UPGRADE } from '../rules.js';
import { bdef, udef, faction, cellCenter, buildingAt, unitRadius, seenUnits, isCloaked, spawnProgress } from '../sim/game.js';
import { TEAM, TEAM_DARK, FACTION, ATK, TEXT, GOLD, RAISE, CLOUD } from './palette.js';
import { unitShape, buildingShape, castleShape, ruinsShape, fieldShape, scrapShape } from './procedural.js';
import { drawSprite, drawField } from './sprites.js';
import { drawMinimap } from './minimap.js';
import { SPEC } from '../assets/catalog.js';

// A unit's image box is this many times its body diameter (art needs room around the body).
export const UNIT_ART_SCALE = 1.45;
const ATTACK_ANIM = 0.2; // seconds the attack frames show after each attack

const teamPal = (team) => ({ main: TEAM[team], dark: TEAM_DARK[team], gold: GOLD, goldDark: '#8a6412' });
const unitId = (s, u) => `unit/${u.from ?? s.players[u.team].faction}/${u.key}`; // from: a raised unit's own faction
const buildingId = (s, team, key) => `building/${s.players[team].faction}/${key}`;

export function draw(ctx, v, s, ui) {
  const { s: k } = v;
  ctx.fillStyle = '#2f3b2a';
  ctx.fillRect(0, 0, v.w, v.h);

  // field
  if (!drawField(ctx, v, 'terrain/field', 0, 0, FIELD.w, FIELD.h)) fieldShape((x, y, w, h, fill) => rectW(ctx, v, x, y, w, h, fill));

  // strike zone shading
  if (ui.mode === 'strike') rectW(ctx, v, 0, FIELD.h / 2, FIELD.w, FIELD.h / 2, 'rgba(255,80,80,0.12)');

  // grids
  for (const team of [0, 1]) {
    for (let cy = 0; cy < GRID.rows; cy++) for (let cx = 0; cx < GRID.cols; cx++) {
      if (buildingAt(s, team, cx, cy)?.tower) continue; // the inner tower's squares
      const c = cellCenter(team, cx, cy);
      const [x, y] = v.toScreen(c.x, c.y);
      ctx.strokeStyle = team === 0 ? 'rgba(220,240,255,0.28)' : 'rgba(255,220,220,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - k * 0.48, y - k * 0.48, k * 0.96, k * 0.96);
    }
  }

  // selected cell, with a ghost of the building about to be placed
  if (ui.cell) {
    const c = cellCenter(0, ui.cell.cx, ui.cell.cy);
    const [x, y] = v.toScreen(c.x, c.y);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - k * 0.47, y - k * 0.47, k * 0.94, k * 0.94);
    if (ui.ghost) {
      ctx.globalAlpha = 0.45;
      drawBuilding(ctx, s, x, y, k, 0, ui.ghost, 1);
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
    if (b.tower) drawTower(ctx, s, x, y, k, b.team);
    else drawBuilding(ctx, s, x, y, k, b.team, b.key, b.progress);
    ctx.globalAlpha = 1;
    if (ui.selected === b.id) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.strokeRect(x - k * 0.47, y - k * 0.47, k * 0.94, k * 0.94);
    }
    // progress: construction, upgrade, or next spawn (own side only)
    let prog = null, col = '#ffffff';
    if (b.progress < 1) prog = b.progress;
    else if (b.upgrading) { prog = b.upgrading.t / UPGRADE.time; col = GOLD; }
    else if (d.unit && b.team === 0) prog = spawnProgress(b, d);
    if (prog !== null) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + k * 0.3, y - k * 0.3, k * 0.11, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
    }
    if (b.hp < b.max * 0.999) hpBar(ctx, x, y + k * 0.42, k * 0.8, b.hp / b.max, b.team);
  }

  // clouds (a skunk's attack), fading in and out
  for (const c of s.clouds || []) {
    const [x, y] = v.toScreen(c.x, c.y);
    ctx.globalAlpha = 0.3 * Math.min(1, c.t / 0.5, (c.life - c.t) / 0.2 + 0.3);
    ctx.fillStyle = CLOUD;
    ctx.beginPath(); ctx.arc(x, y, c.r * k, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // scrap on the ground (Salvage), fading over its last seconds
  for (const c of s.scrap) {
    const [x, y] = v.toScreen(c.x, c.y);
    ctx.globalAlpha = Math.min(1, c.t / 3);
    if (!drawSprite(ctx, 'decal/scrap', x, y, k * 0.36, k * 0.36)) { ctx.save(); ctx.translate(x, y); scrapShape(ctx, k * 0.15); ctx.restore(); }
    ctx.globalAlpha = 1;
  }

  // units: ground first, then flyers. Targets are looked up so a unit can face the one it fights.
  const byId = new Map();
  for (const e of s.units) byId.set(e.id, e);
  for (const e of s.buildings) byId.set(e.id, e);
  // only what you (team 0) can see; your own hidden units are drawn faded
  const sorted = seenUnits(s, 0).sort((a, b) => (udef(s, a).fly ? 1 : 0) - (udef(s, b).fly ? 1 : 0));
  for (const u of sorted) {
    const faded = u.team === 0 && isCloaked(s, u);
    if (faded) ctx.globalAlpha = 0.45;
    drawUnit(ctx, v, s, u, ui.selected === u.id, byId);
    if (faded) ctx.globalAlpha = 1;
  }

  // shots
  for (const sh of s.shots) {
    const [x, y] = v.toScreen(sh.x, sh.y);
    const [tx, ty] = v.toScreen(sh.tx, sh.ty);
    const size = (sh.splash ? 0.3 : 0.18) * k;
    if (drawSprite(ctx, `projectile/${sh.atk}`, x, y, size, size, { rot: Math.atan2(ty - y, tx - x) })) continue;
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

  drawMinimap(ctx, v, s);
}

function rectW(ctx, v, x, y, w, h, fill) {
  const [ax, ay] = v.toScreen(x, y), [bx, by] = v.toScreen(x + w, y + h);
  ctx.fillStyle = fill;
  ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
}

function drawTower(ctx, s, x, y, k, team) {
  if (drawSprite(ctx, 'tower', x, y, k, k, { team, anim: 'idle', t: s.t })) return;
  ctx.save(); ctx.translate(x, y);
  buildingShape(ctx, TOWER, null, k, { ...teamPal(team), atk: ATK[TOWER.atk] });
  ctx.restore();
}

// A building's image fills one cell, upright.
function drawBuilding(ctx, s, x, y, k, team, key, progress) {
  if (drawSprite(ctx, buildingId(s, team, key), x, y, k, k, { team, anim: 'idle', t: s.t })) return;
  const f = faction(s, team), d = f.buildings[key];
  ctx.save(); ctx.translate(x, y);
  buildingShape(ctx, d, d.unit ? f.units[d.unit].role : null, k, { ...teamPal(team), atk: ATK[d.atk] }, progress >= 1);
  ctx.restore();
}

function drawUnit(ctx, v, s, u, selected, byId) {
  const d = udef(s, u), k = v.s;
  const [x, y0] = v.toScreen(u.x, u.y);
  const r = unitRadius(d) * k;
  let y = y0;
  // whose it is: a ring on the ground in the team colour (decided), under flyers too
  ctx.fillStyle = TEAM[u.team]; ctx.strokeStyle = TEAM[u.team]; ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath(); ctx.ellipse(x, y0 + r * 0.55, r * 1.05, r * 0.5, 0, 0, Math.PI * 2);
  ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
  if (d.fly || u.dash?.air) { // flying, or in the middle of a leap
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y0 + r * 0.6, r * 0.9, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    y = y0 - k * 0.25;
  }
  // face the target if it is clearly left or right on screen, else the way this team marches
  const t = byId.get(u.target);
  const [ex] = v.toScreen(u.x, u.y + (u.team === 0 ? -1 : 1));
  let dx = t ? v.toScreen(t.x, t.y)[0] - x : ex - x;
  if (Math.abs(dx) < 2) dx = u.team === 0 ? 1 : -1;
  const sinceAttack = d.cd - (u.cd ?? 0);
  const attacking = !!t && sinceAttack >= 0 && sinceAttack < ATTACK_ANIM;
  const box = r * 2 * UNIT_ART_SCALE;
  const drawn = drawSprite(ctx, unitId(s, u), x, y, box, box, {
    team: u.team, flip: dx < 0, anim: attacking ? 'attack' : 'walk',
    progress: attacking ? sinceAttack / ATTACK_ANIM : undefined, t: s.t + (u.id % 7) * 0.13,
  });
  if (!drawn) {
    // procedural: the glyph points toward the enemy
    const [fx, fy] = v.toScreen(u.x, u.y + (u.team === 0 ? -1 : 1));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(fy - y0, fx - x) + Math.PI / 2);
    unitShape(ctx, d.role, r, { main: FACTION[u.from ?? s.players[u.team].faction], outline: TEAM[u.team], atk: ATK[d.atk] });
    ctx.restore();
  }
  // marked by a raiser: a ring until the mark ends; raised: a small stalk on its head
  if (u.mark?.until > s.t) { ctx.strokeStyle = RAISE; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
  if (u.raised) {
    ctx.strokeStyle = ctx.fillStyle = RAISE; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - r * 0.5); ctx.lineTo(x, y - r * 1.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - r * 1.4, Math.max(2, r * 0.3), 0, Math.PI * 2); ctx.fill();
  }
  if (selected) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke(); }
  if (u.hp < d.hp) hpBar(ctx, x, y - r - 5, Math.max(14, r * 2.2), u.hp / d.hp, u.team);
}

function drawCastle(ctx, v, b) {
  const [x, y] = v.toScreen(b.x, b.y);
  const [w, h] = v.box(CASTLE.w, CASTLE.h);
  const [along, across] = SPEC.castle.box; // on screen: wide along the lane, tall across it
  if (!drawField(ctx, v, 'castle', b.x - across / 2, b.y - along / 2, across, along, { team: b.team, flip: b.team === 1 })) {
    ctx.save(); ctx.translate(x, y);
    castleShape(ctx, w, h, teamPal(b.team));
    ctx.restore();
  }
  hpBar(ctx, x, y, w * 0.7, b.hp / b.max, b.team, 7);
  ctx.fillStyle = '#fff';
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(Math.ceil(b.hp), x, y - 8);
}

function drawRuins(ctx, v, team) {
  const c = CASTLE_POS[team];
  const [along, across] = SPEC.ruins.box;
  if (drawField(ctx, v, 'ruins', c.x - across / 2, c.y - along / 2, across, along, { flip: team === 1 })) return;
  const [x, y] = v.toScreen(c.x, c.y);
  const [w, h] = v.box(CASTLE.w, CASTLE.h);
  ctx.save(); ctx.translate(x, y);
  ruinsShape(ctx, w, h, TEAM_DARK[team]);
  ctx.restore();
}

function hpBar(ctx, x, y, w, frac, team, h = 4) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = frac > 0.5 ? '#4cd964' : frac > 0.25 ? '#ffcc00' : '#ff3b30';
  ctx.fillRect(x - w / 2, y - h / 2, w * Math.max(0, frac), h);
}

function drawFx(ctx, v, f) {
  const [x, y] = v.toScreen(f.x, f.y), p = f.t / f.life, a = 1 - p, k = v.s;
  if (f.kind === 'text') {
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = TEXT[f.color] || '#fff';
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
    const yy = y - f.t * 18;
    ctx.strokeText(f.text, x, yy); ctx.fillText(f.text, x, yy);
    ctx.globalAlpha = 1;
    return;
  }
  if (f.kind === 'salvage') { // the scrap flies into the unit it repairs
    const [x2, y2] = v.toScreen(f.x2, f.y2);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = '#7dffa8'; ctx.beginPath(); ctx.arc(x + (x2 - x) * p, y + (y2 - y) * p, k * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7dffa8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x2, y2, k * 0.26, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  if (f.kind === 'raise') { // a fallen enemy gets up again
    ctx.globalAlpha = Math.max(0, a);
    ctx.strokeStyle = RAISE; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, k * (0.15 + 0.35 * p), 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  if (f.kind === 'line' || f.kind === 'chain') { // no images for these yet (docs/factions.md)
    const [x2, y2] = v.toScreen(f.x2, f.y2);
    ctx.globalAlpha = Math.max(0, a);
    ctx.strokeStyle = ATK[f.atk] || '#fff'; ctx.lineWidth = f.kind === 'line' ? 3 : 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  // effect images play through their frames over the effect's life
  const img = { ring: 'effect/splash', strike: 'effect/strike', death: f.big ? 'effect/death-building' : 'effect/death-unit' }[f.kind];
  const size = f.kind === 'death' ? (f.big ? 2 : 0.8) * k : f.r * 2 * k;
  if (img && drawSprite(ctx, img, x, y, size, size, { team: f.team, anim: 'play', progress: p })) return;
  ctx.globalAlpha = Math.max(0, a);
  if (f.kind === 'ring') {
    ctx.strokeStyle = ATK.siege; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, f.r * k * (0.5 + p / 2), 0, Math.PI * 2); ctx.stroke();
  } else if (f.kind === 'strike') {
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    ctx.beginPath(); ctx.arc(x, y, f.r * k * (0.3 + 0.7 * p), 0, Math.PI * 2); ctx.fill();
  } else if (f.kind === 'death') {
    ctx.fillStyle = TEAM[f.team];
    const r = (f.big ? 0.5 : 0.2) * k * (1 + f.t * 2);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
