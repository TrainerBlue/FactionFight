// Renders a placeholder PNG (and team mask) for every image in the asset catalog, using the
// same procedural drawings the game falls back to. Run through tools/make-placeholders.cjs.
// Placeholders are grey where team colour goes; the game tints them through the mask. Units are in
// their faction's colour, with only the outline in the team colour.

import { catalog, strip } from '../src/assets/catalog.js';
import { FACTIONS } from '../src/factions/index.js';
import { unitShape, buildingShape, castleShape, ruinsShape, fieldShape, scrapShape } from '../src/render/procedural.js';
import { ATK, GOLD, FACTION } from '../src/render/palette.js';
import { UNIT_ART_SCALE } from '../src/render/draw.js';
import { CASTLE, FIELD, TOWER } from '../src/rules.js';

const BASE = { main: '#e8e8e8', dark: '#8f8f8f', gold: GOLD, goldDark: '#8a6412' };
const MASK = { main: '#fff', dark: '#fff', gold: '#000', goldDark: '#000', atk: '#000', outline: '#000' };

function drawFrame(g, a, name, j, n, mask) {
  const [w, h] = a.spec.px, pal = mask ? MASK : BASE;
  switch (a.kind) {
    case 'unit': {
      const d = FACTIONS[a.faction].units[a.key];
      if (name === 'walk' && j === 1) g.translate(0, -h * 0.04);
      // the body in the faction's colour; only the outline takes the team colour
      unitShape(g, d.role, w / (2 * UNIT_ART_SCALE), mask ? { main: '#000', outline: '#fff', atk: '#000' } : { main: FACTION[a.faction], outline: '#e8e8e8', atk: ATK[d.atk] }, name === 'attack' ? (j === 0 ? 1.6 : 1.25) : 1);
      break;
    }
    case 'building': {
      const f = FACTIONS[a.faction], d = f ? f.buildings[a.key] : TOWER; // the fixed tower belongs to no faction
      buildingShape(g, d, d.unit ? f.units[d.unit].role : null, w, { ...pal, atk: mask ? '#000' : ATK[d.atk] }, true);
      break;
    }
    // the image box is the footprint plus a margin (spec.box, [wide, tall] on screen): draw the
    // footprint-sized castle in its middle (on screen it is CASTLE.h wide and CASTLE.w tall)
    case 'castle': castleShape(g, w * CASTLE.h / a.spec.box[0], h * CASTLE.w / a.spec.box[1], pal); break;
    case 'ruins': ruinsShape(g, w * CASTLE.h / a.spec.box[0], h * CASTLE.w / a.spec.box[1], '#555'); break;
    case 'terrain': { // world rect (x across, y along) -> image as seen on screen (your castle left)
      const sc = w / FIELD.h;
      fieldShape((x, y, rw, rh, fill) => { g.fillStyle = fill; g.fillRect((FIELD.h - y - rh) * sc - w / 2, x * sc - h / 2, rh * sc, rw * sc); });
      break;
    }
    case 'decal': scrapShape(g, w * 0.42); break;
    case 'projectile': {
      const atk = a.id.split('/')[1];
      g.fillStyle = ATK[atk]; g.strokeStyle = ATK[atk];
      if (atk === 'pierce') { // an arrow pointing right, so rotation is visible
        g.lineWidth = h * 0.12; g.beginPath(); g.moveTo(-w * 0.42, 0); g.lineTo(w * 0.2, 0); g.stroke();
        g.beginPath(); g.moveTo(w * 0.45, 0); g.lineTo(w * 0.1, -h * 0.25); g.lineTo(w * 0.1, h * 0.25); g.closePath(); g.fill();
      } else { g.beginPath(); g.arc(0, 0, w * 0.4, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'effect': {
      const p = n > 1 ? j / (n - 1) : 0, R = w / 2 * 0.95;
      g.globalAlpha = 1 - p * 0.7;
      if (a.id.startsWith('effect/death')) { g.fillStyle = mask ? '#fff' : BASE.main; g.beginPath(); g.arc(0, 0, R * (0.4 + 0.6 * p), 0, Math.PI * 2); g.fill(); }
      else if (a.id === 'effect/splash') { g.strokeStyle = ATK.siege; g.lineWidth = w * 0.03; g.beginPath(); g.arc(0, 0, R * (0.5 + 0.5 * p), 0, Math.PI * 2); g.stroke(); }
      else { g.fillStyle = 'rgba(255,240,200,0.55)'; g.beginPath(); g.arc(0, 0, R * (0.3 + 0.7 * p), 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      break;
    }
    case 'icon': {
      const r = w * 0.42;
      if (a.id === 'icon/gold') { g.fillStyle = '#ffd257'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#8a6412'; g.lineWidth = w * 0.06; g.stroke(); }
      else if (a.id === 'icon/army') { g.fillStyle = '#e8eaee'; g.beginPath(); g.moveTo(-r * 0.8, -r * 0.85); g.lineTo(r * 0.8, -r * 0.85); g.lineTo(r * 0.8, 0); g.quadraticCurveTo(r * 0.8, r * 0.7, 0, r); g.quadraticCurveTo(-r * 0.8, r * 0.7, -r * 0.8, 0); g.closePath(); g.fill(); }
      else { g.fillStyle = '#ff9f5a'; g.rotate(Math.PI / 4); g.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5); }
      break;
    }
    case 'logo':
      g.fillStyle = '#ffd257'; g.font = `700 ${Math.round(h * 0.55)}px Georgia, serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('Faction Fight', -w / 2 + 8, 0, w - 16);
      break;
    case 'appIcon':
      g.fillStyle = '#161a21'; g.fillRect(-w / 2, -h / 2, w, h);
      g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w / 2, h); g.clip(); castleShape(g, w * 0.6, h * 0.36, { main: '#3f8cff', dark: '#1d4fa8' }); g.restore();
      g.save(); g.beginPath(); g.rect(0, -h / 2, w / 2, h); g.clip(); castleShape(g, w * 0.6, h * 0.36, { main: '#e5484d', dark: '#8e1f26' }); g.restore();
      break;
  }
}

// Mask: white where team colour goes (drawn white), transparent elsewhere (drawn black or not drawn).
function toMask(c) {
  const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), p = im.data;
  for (let i = 0; i < p.length; i += 4) { p[i + 3] = Math.round(p[i] * p[i + 3] / 255); p[i] = p[i + 1] = p[i + 2] = 255; }
  g.putImageData(im, 0, 0);
  return c;
}

function render(a, mask) {
  const [w, h] = a.spec.px, { total, start, frames } = strip(a.spec);
  const c = document.createElement('canvas');
  c.width = w * total; c.height = h;
  const g = c.getContext('2d');
  for (const [name, n] of Object.entries(frames)) for (let j = 0; j < n; j++) {
    g.save(); g.translate((start[name] + j) * w + w / 2, h / 2);
    g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip();
    drawFrame(g, a, name, j, n, mask);
    g.restore();
  }
  return mask ? toMask(c) : c;
}

window.renderPlaceholders = (only) => {
  const out = [];
  for (const a of catalog()) {
    if (!a.file || a.status === 'final' || (only && !only.includes(a.id))) continue;
    out.push({ path: a.file, data: render(a, false).toDataURL('image/png') });
    if (a.mask) out.push({ path: a.mask, data: render(a, true).toDataURL('image/png') });
  }
  return out;
};
window.placeholdersReady = true;
