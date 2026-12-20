// Text shown in the dock: costs, unit and building cards. Returns HTML built only from game data
// (faction files and rules), never from anything a person typed.

import { LABEL, DAMAGE, ARMOR_TYPES, ATTACK_TYPES } from '../rules.js';
import { faction, spawnEvery } from '../sim/game.js';
import { incomeGain, lumberGain } from '../sim/economy.js';

export const costHTML = (c) =>
  `<span class="c">${c.gold ? `<span class="g">${c.gold}</span>` : ''}${c.lumber ? `<span class="l">${c.lumber}</span>` : ''}${c.cheese ? `<span class="f">${c.cheese} food</span>` : ''}</span>`;

/** "Strong vs Medium, weak to Magic." from the damage table (a multiplier of 1.5 or more counts). */
export function strongWeak(d) {
  const strong = ARMOR_TYPES.filter((a) => (DAMAGE[d.atk][a] ?? 1) >= 1.5).map((a) => LABEL[a]);
  const weak = ATTACK_TYPES.filter((a) => (DAMAGE[a][d.armor] ?? 1) >= 1.5).map((a) => LABEL[a]);
  const parts = [];
  if (strong.length) parts.push(`strong vs ${strong.join(', ')}`);
  if (weak.length) parts.push(`weak to ${weak.join(', ')}`);
  return parts.length ? parts.join(', ').replace(/^./, (c) => c.toUpperCase()) + '.' : '';
}

/** Who a unit or tower can hit, as the card says it. Defaults match the simulation's canHit(). */
export function hitsText(d) {
  const air = d.air ?? false, ground = d.ground ?? true;
  return air ? (ground ? 'hits ground + air' : 'hits air only') : 'hits ground only';
}

export function unitLine(d) {
  const reach = d.fly ? 'flying, ' : '';
  return `<b>${d.name}</b> ${d.hp} HP · ${LABEL[d.armor]} armor · ${LABEL[d.atk]} ${d.dmg}${d.splash ? ' splash' : ''} · range ${d.range} · ${reach}${hitsText(d)}. ${strongWeak(d)}`;
}

export function buildingLine(s, team, key) {
  const f = faction(s, team), d = f.buildings[key];
  const gains = [];
  const inc = incomeGain(d);
  if (inc) gains.push(`+${inc.toFixed(1)} income`);
  const lum = lumberGain(d);
  if (lum) gains.push(`+${lum} lumber`);
  if (d.box) gains.push('income ×');
  let what = '';
  if (d.unit) what = `every ${spawnEvery(s, d)}s${d.count > 1 ? ` ×${d.count}` : ''} → ${unitLine(f.units[d.unit])}`;
  else if (d.kind === 'tower') what = `Shoots units in range ${d.range}: ${LABEL[d.atk]} ${d.dmg} every ${d.cd}s, ${hitsText(d)}.`;
  else if (d.box) what = 'Multiplies your income: +25% for the first box, a little less for each one after.';
  return `<b>${d.name}</b>${d.legendary ? ' (legendary, uses food)' : ''}: ${what} ${gains.length ? `<span style="color:var(--gold)">${gains.join(', ')}.</span>` : ''}`;
}

export const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
