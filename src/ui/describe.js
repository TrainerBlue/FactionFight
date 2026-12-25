// Text shown in the dock: costs, unit and building cards. Returns HTML built only from game data
// (faction files and rules), never from anything a person typed.

import { LABEL, counters, ARMOR_TYPES, ATTACK_TYPES, ECON, TOWER, UNIT_CAP } from '../rules.js';
import { faction, spawnEvery, cloudDamage } from '../sim/game.js';
import { ATK } from '../render/palette.js';
import { incomeGain } from '../sim/economy.js';

export const costHTML = (c) =>
  `<span class="c">${c.gold ? `<span class="g">${c.gold}</span>` : ''}${c.cheese ? `<span class="f">${c.cheese} food</span>` : ''}</span>`;

// An armor type wears the colour of the attack that beats it, so an attack is strong against
// shields of its own colour.
const armorColor = (armor) => ATK[ATTACK_TYPES.find((a) => counters(a, armor))] ?? '#9aa4b2';

/** A unit's attack and armor type at a glance: a coloured dot and a coloured shield, each with its
 *  name. A carrier shows the attack of what it lets out. */
export function typeChips(d, units = {}) {
  const out = d.spill || d.brood, atk = out ? units[out.unit].atk : d.atk;
  return `<span class="ty"><i class="at" style="background:${ATK[atk]}"></i>${LABEL[atk]}<i class="ar" style="background:${armorColor(d.armor)}"></i>${LABEL[d.armor]}</span>`;
}

/** What a building is for, in the place of the type chips where it trains nothing. */
const roleWord = (d) => (d.market ? 'Enemy units' : d.box ? 'Income' : d.strike ? 'Extra Strike' : d.salvage ? 'Better repairs' : d.division ? 'Stronger copies' : d.evolution ? 'Faster evolution' : '');
export function buildingChips(f, key) {
  const d = f.buildings[key];
  return d.unit ? typeChips(f.units[d.unit], f.units) : `<span class="ty">${roleWord(d)}</span>`;
}

// The small marks on a build button, left of its price: what sets a unit apart, before any tap. Each is a 12 x 12 drawing.
export const MARKS = {
  fly: ['Flies', '<path d="M1 9C2 4 6 1 11 1c-1 2-1 3 0 4-2 0-3 1-3 3-2-1-4-1-7 1z"/>'],
  air: ['Can hit flyers', '<path d="M6 1l4 5H7.5v5h-3V6H2z"/>'],
  area: ['Area damage', '<path d="M6 0l1.4 3.2L10.2 1.8 8.8 4.6 12 6 8.8 7.4l1.4 2.8-2.8-1.4L6 12 4.6 8.8 1.8 10.2 3.2 7.4 0 6l3.2-1.4L1.8 1.8l2.8 1.4z"/>'],
  back: ['Goes for the back row', '<path fill-rule="evenodd" d="M5.2 0h1.6v1.6A4.5 4.5 0 0 1 10.4 5.2H12v1.6h-1.6A4.5 4.5 0 0 1 6.8 10.4V12H5.2v-1.6A4.5 4.5 0 0 1 1.6 6.8H0V5.2h1.6A4.5 4.5 0 0 1 5.2 1.6zM6 3.1a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8z"/><circle cx="6" cy="6" r="1.2"/>'],
  special: ['Special ability', '<path d="M6 0l1.6 4.4L12 6 7.6 7.6 6 12 4.4 7.6 0 6l4.4-1.6z"/>'],
};
/** Which marks a unit carries, in a fixed order. A carrier shows what it is, not what it lets out. */
export function traitMarks(d) {
  const sp = d.spread?.shape, m = [];
  if (d.fly) m.push('fly');
  if (d.dmg && (d.air ?? false) && !d.spill && !d.brood) m.push('air');
  if (!d.burst && !d.spill && !d.brood && (sp || d.cloud || d.selfDestruct)) m.push('area');
  if (!d.burst && (d.hunt === 'backrow' || d.hunt === 'backrow-only' || d.leap)) m.push('back');
  if (d.burst || d.spill || d.brood || d.raise || d.shove || d.hide || d.detect) m.push('special');
  return m;
}
export const markSVG = (k) => `<svg class="mk-${k}" viewBox="0 0 12 12" role="img" aria-label="${MARKS[k][0]}">${MARKS[k][1]}</svg>`;
export const marksHTML = (d) => { const m = traitMarks(d); return m.length ? `<span class="mk">${m.map(markSVG).join('')}</span>` : ''; };
/** The marks of what a building trains, for its button (empty where it trains nothing or nothing special). */
export const buildingMarks = (f, key) => (f.buildings[key].unit ? marksHTML(f.units[f.buildings[key].unit]) : '');
/** The marks with their meaning, for the How to play list. */
export const marksLegend = () => Object.keys(MARKS).map((k) => `<span class="mk">${markSVG(k)}</span> ${MARKS[k][0].toLowerCase()}`).join(', ');

const cloudText = (d) => Math.round(cloudDamage(d) * 10) / 10;
/** "Strong vs Medium, weak to Magic." from the damage table (rules.js, counters). Siege says what it
 *  does to units and buildings instead, because its damage number alone would mislead. */
function strongWeak(d) {
  const strong = ARMOR_TYPES.filter((a) => counters(d.atk, a)).map((a) => LABEL[a]);
  const weak = ATTACK_TYPES.filter((a) => counters(a, d.armor)).map((a) => LABEL[a]);
  const parts = [];
  if (d.atk === 'siege') parts.push('full damage to buildings, half to units');
  else if (strong.length) parts.push(`strong vs ${strong.join(', ')}`);
  if (weak.length) parts.push(`weak to ${weak.join(', ')}`);
  return parts.length ? parts.join(', ').replace(/^./, (c) => c.toUpperCase()) + '.' : '';
}

/** Who a unit or tower can hit, as the card says it. Defaults match the simulation's canHit(). */
function hitsText(d) {
  const air = d.air ?? false, ground = d.ground ?? true;
  return air ? (ground ? 'hits ground + air' : 'hits air only') : 'hits ground only';
}

/** "Heavy armor 2, magic resist 25%": the type, then any amounts (rules.js, ARMOR_PER_POINT). */
export function armorText(d) {
  const amt = d.armorAmt ? ` ${d.armorAmt}` : '';
  return `${LABEL[d.armor]} armor${amt}${d.resist ? `, magic resist ${Math.round(d.resist * 100)}%` : ''}`;
}

const unitStats = (d) => `${d.hp} HP each, ${LABEL[d.atk]} ${d.dmg} splash when they blow up`;
/** What a unit does beyond attacking the nearest enemy, one short sentence each (empty if nothing). */
export function abilityText(d, units = {}) {
  const say = [];
  if (d.hunt === 'backrow') say.push('Goes for ranged units, casters and siege first.');
  if (d.hunt === 'buildings') say.push('Ignores units and heads for buildings and towers.');
  if (d.standoff) say.push(`Stops ${d.standoff} cells short of enemy units.`);
  if (d.brood) say.push(`While enemies are near it lets out a ${units[d.brood.unit].name} every ${d.brood.every} s (${unitStats(units[d.brood.unit])}). Destroyed, it lets out none.`);
  if (d.spill) say.push(`Opens at the first building it reaches, or when destroyed, and lets out ${d.spill.count} ${units[d.spill.unit].name}s (${unitStats(units[d.spill.unit])}).`);
  else if (d.burst === 'air') say.push(`Its one attack is to burst: that hurts flyers only (it goes for them first). Over a ground army it flies past the front line to the ranged units, casters and siege (with none of those, to a building) and bursts there, hurting nothing. Either way, and when shot down, it drops two ${units[d.leaves].name} copies.`);
  else if (d.selfDestruct) say.push('Runs at the nearest enemy and blows up; shoot it first and it does nothing.');
  if (d.hunt === 'backrow-only' && !d.burst) say.push('Attacks only ranged units, casters, siege and buildings.');
  if (d.pick === 'farthest') say.push(d.shove ? 'Shoots the farthest enemy in range that it can move.' : 'Shoots the farthest enemy in range.');
  if (d.pick === 'weakest') say.push('Picks the target with the least HP.');
  if (d.minRange) say.push(`Cannot hit anything closer than ${d.minRange}.`);
  if (d.groundShare != null) say.push(`Made to bring down flyers: everything else takes ${Math.round(d.groundShare * 100)}% of its damage.`);
  const h = d.hide;
  if (h) {
    if (h.ambush) say.push(`Ambush: its first attack from hiding deals ${h.ambush} times the damage.`);
    say.push(h.reveal === 'first' ? 'Hidden until its first attack, then seen for good. Towers see it within their range.' : h.reveal === 'surface' ? 'Hidden until it comes out to attack, unless detected.'
      : 'Hidden unless detected; seen for a moment after each attack.');
    if (h.passUnder) say.push('Passes under other units while hidden.');
    if (h.areaSafe) say.push('Splash and line hits miss it while hidden.');
  }
  if (d.cloud) say.push(`Each hit leaves a cloud on its target for ${d.cloud.lasts}s: ${cloudText(d)} more damage over that time to every enemy within ${d.cloud.radius}. Clouds do not add up.`);
  if (d.raise) say.push(`Marks the enemy it hits: if that one dies within ${d.raise.within}s, it comes back on your side with ${Math.round(d.raise.share * 100)}% of its HP. Then it needs ${d.raise.cooldown}s. Not legendaries.`);
  if (d.detect) say.push(`Reveals hidden enemies within ${d.detect}.`);
  if (d.leap) say.push(`Once per life, leaps up to ${d.leap} onto a ranged unit, caster or siege.`);
  if (d.shove) say.push(`Its hits ${d.shove < 0 ? `pull the target ${-d.shove} toward it` : `knock the target back ${d.shove}`} (not Heavy armor; magic resist shortens it).`);
  const sp = d.spread;
  if (sp?.shape === 'chain') say.push(`Each hit jumps on to up to ${sp.jumps} more ${sp.jumps === 1 ? 'enemy' : 'enemies'}, weaker each jump.`);
  if (sp?.shape === 'line') say.push(`Its attacks hit every enemy on the line through the target and ${sp.length} beyond${sp.share ? `, the others for ${Math.round(sp.share * 100)}% of the damage` : ''}.`);
  return say.join(' ');
}

const ROLE = { melee: 'Front line', ranged: 'Ranged', caster: 'Caster', flyer: 'Flyer', siege: 'Siege', special: 'Special' };
/** What a unit is and what sets it apart, in a few words: its role, then flying, area damage and its
 *  abilities. For the build sheet; the sentences of abilityText() are on the details card. */
export function traitsText(d, units = {}) {
  const t = [], sp = d.spread?.shape, name = (k) => units[k]?.name ?? k;
  if (d.fly) t.push('flies');
  if (d.burst) t.push('bursts once', 'hurts flyers only', `drops two ${name(d.leaves)} copies on the back row`);
  else if (d.brood) t.push(`walks up to the enemy and lets out ${name(d.brood.unit)}s`);
  else if (d.spill) t.push(`carries ${d.spill.count} ${name(d.spill.unit)}s to the enemy's buildings`);
  else if (d.selfDestruct) t.push('blows itself up');
  else {
    if (d.role === 'caster' && d.range <= 0.8) t.push('fights up close');
    if (sp === 'splash') t.push('area damage');
    if (sp === 'chain') t.push(`hits jump to ${d.spread.jumps} more`);
    if (sp === 'line') t.push('shoots through a line of enemies');
    if (d.cloud) t.push('leaves a damaging cloud');
    if (d.atk === 'siege') t.push('breaks buildings, half damage to units');
    if (d.hunt === 'backrow') t.push('goes for the back row');
    if (d.hunt === 'backrow-only') t.push('attacks only the back row');
    if (d.leap) t.push('leaps onto the back row');
    if (d.raise) t.push('brings enemies it marked back on your side');
    if (d.shove) t.push(d.shove < 0 ? 'pulls its target in' : 'knocks its target back');
    if (d.pick === 'farthest') t.push(d.shove ? 'shoots the farthest enemy it can move' : 'shoots the farthest enemy');
    if (d.pick === 'weakest') t.push('picks the weakest enemy');
    if (d.minRange) t.push(`cannot hit closer than ${d.minRange}`);
    if (d.groundShare != null) t.push('made to bring down flyers');
    t.push((d.air ?? false) ? ((d.ground ?? true) ? 'hits air and ground' : 'hits air only') : 'cannot hit flyers');
  }
  if (d.hunt === 'buildings') t.push('ignores units');
  if (d.hide) t.push(d.hide.reveal === 'first' ? `hidden until its first attack${d.hide.ambush ? ', which hits much harder' : ''}` : 'hidden until it attacks');
  if (d.detect) t.push('reveals hidden enemies');
  return `${ROLE[d.role] ?? 'Unit'}: ${t.join(', ')}.`;
}

export function unitLine(d, units) {
  const reach = d.fly ? 'flying, ' : '';
  const more = abilityText(d, units);
  const hp = Math.round(d.hp), dmg = Math.round(d.dmg * 10) / 10; // a copy's are fractions
  if (!d.dmg) return `<b>${d.name}</b> ${hp} HP · ${armorText(d)} · no attack of its own. ${more}`;
  return `<b>${d.name}</b> ${hp} HP · ${armorText(d)} · ${LABEL[d.atk]} ${dmg}${d.spread?.shape === 'splash' ? ' splash' : ''} · range ${d.range} · ${reach}${hitsText(d)}. ${strongWeak(d)}${more ? ` ${more}` : ''}`;
}

export const towerLine = () => `Shoots units in range ${TOWER.range}: ${LABEL[TOWER.atk]} ${TOWER.dmg} every ${TOWER.cd}s, ${hitsText(TOWER)}. Cannot be rebuilt.`;

// What a building that trains nothing does.
function purpose(f, d) {
  if (d.box) return `Multiplies your income: +${Math.round(ECON.box.first * 100)}% for the first box, a little less for each one after. Needs ${ECON.box.needs} finished unit buildings first.`;
  if (d.strike) return 'Gives you one extra Strike, once per match (unlike your own, it does not come back). It burns out when that Strike is fired. If it is destroyed first, the Strike is lost, but you can build it again.';
  if (d.market) return `Sells you units of the types the enemy trains right now (not legendaries), for ${d.market.markup} times their bounty, one at a time: after each the market is closed for ${d.market.cooldown} s per point of army cap the unit takes (${d.market.min} s at least). A bought unit keeps its own faction's trait (bought animals evolve by what kills them). Tap the finished market to buy. Gold spent here raises no income. Needs ${d.market.needs} finished unit buildings first; a second one adds nothing.`;
  if (d.salvage) return `Your machines repair ${Math.round((f.trait.salvage.share + d.salvage) * 100)}% of a fallen ally's HP from its scrap instead of ${Math.round(f.trait.salvage.share * 100)}%. A second one adds nothing.`;
  if (d.evolution) return `Your herd looks at what killed it every ${d.evolution.every} s instead of every ${f.trait.evolution.every} s, so new animals change their armor sooner. A second one adds nothing.`;
  if (d.division) return `When your units split, each copy has ${Math.round((f.trait.division.share + d.division) * 100)}% of the original's HP and damage instead of ${Math.round(f.trait.division.share * 100)}%. A second one adds nothing.`;
  return '';
}

// how often a building trains, and how many
const ONE_LEGEND = 'One at a time: training starts again when it dies';
const rhythm = (s, d) => `every ${spawnEvery(s, d)}s${d.count > 1 ? ` ×${d.count}` : ''}`;

/** For the build sheet: what the unit is and does in a few words, then its numbers. The rest is in the
 *  details card (hold the button). */
export function buildSummary(s, team, key) {
  const f = faction(s, team), d = f.buildings[key], u = f.units[d.unit];
  if (d.box) return `<b>${d.name}</b>: +${Math.round(ECON.box.first * 100)}% income, less for each more. Needs ${ECON.box.needs} finished unit buildings.`;
  if (d.strike) return `<b>${d.name}</b>: one extra Strike, once per match.`;
  if (!u) return `<b>${d.name}</b>: ${purpose(f, d).split('. ')[0]}.`;
  const fight = u.burst ? `bursts for ${u.dmg} against flyers only, drops two ${f.units[u.leaves].name} copies` : u.dmg ? `${u.dmg} damage, range ${u.range}${u.cloud ? ', leaves a cloud' : ''}` : u.brood ? `lets out a ${f.units[u.brood.unit].name} every ${u.brood.every} s near enemies` : `lets out ${u.spill.count} ${f.units[u.spill.unit].name}s`;
  return `<b>${u.name}</b>. ${d.legendary ? 'Legendary. ' : ''}${traitsText(u, f.units)}<br>${u.hp} HP, ${fight}, ${d.legendary ? `one at a time, ${spawnEvery(s, d)}s to train` : rhythm(s, d)}.`;
}

/** What a unit born after its side evolved carries (`evo` on the unit). */
export const evolvedText = (evo) => `wears ${LABEL[evo.armor]} armor, grown against ${LABEL[evo.atk]} attacks`;
// the same for a whole herd's new animals; flyers never grow Heavy armor (game.js, evolvedFor)
export const herdText = (evo) => evolvedText(evo).replace('wears', 'wear') + (evo.armor === 'heavy' ? ' (flyers stay as they are)' : '');
export const divisionText = (f) => (f.trait?.division ? `Splits into two copies on its first death, each with ${Math.round(f.trait.division.share * 100)}% of its HP and damage.` : '');
const row = (name, value) => `<dt>${name}</dt><dd>${value}</dd>`;
/** The details card of a building: what it trains, in full, and what it can become. */
export function buildingCard(s, team, key) {
  const f = faction(s, team), d = f.buildings[key], u = f.units[d.unit], inc = incomeGain(d, f);
  const own = [row('Cost', costHTML(d.cost)), row('Building', `${d.hp} HP${inc ? `, +${inc.toFixed(1)} income` : ''}`)];
  if (!u) return `<h2>${d.name}</h2><dl>${own.join('')}</dl><p>${purpose(f, d)}</p>`;
  const stats = [
    row('Trains', d.legendary ? `in ${spawnEvery(s, d)}s` : rhythm(s, d)),
    row('Health', `${u.hp}, ${armorText(u)}`),
    u.burst ? row('Attack', `bursts once: ${u.dmg} ${LABEL[u.atk]} splash, flyers only`)
      : u.dmg ? row('Attack', `${u.dmg} ${LABEL[u.atk]}${u.spread?.shape === 'splash' ? ' splash' : ''} every ${u.cd}s, range ${u.range}`) : '',
    u.dmg ? row('Reach', `${u.fly ? 'flying, ' : ''}${hitsText(u)}`) : '',
    row('Army cap', `takes ${u.pop ?? 1} of ${UNIT_CAP}`),
  ];
  const more = [strongWeak(u), abilityText(u, f.units), !d.legendary && divisionText(f), d.legendary && `${ONE_LEGEND}.`].filter(Boolean);
  const next = (d.upgrades || []).map((k) => {
    const b = f.buildings[k], v = f.units[b.unit];
    return `<p class="up"><b>Upgrade: ${b.name}</b> ${costHTML(b.cost)}<br>${v.name}, ${v.hp} HP, ${v.dmg} damage, range ${v.range}. ${typeChips(v, f.units)}</p>`;
  });
  return `<h2>${u.name}</h2><p class="from">${d.name}${d.legendary ? ', legendary (uses food)' : ''}</p>${typeChips(u, f.units)}<p class="what">${marksHTML(u)} ${traitsText(u, f.units)}</p><dl>${stats.join('')}${own.join('')}</dl>${more.map((t) => `<p>${t}</p>`).join('')}${next.join('')}`;
}

export function buildingLine(s, team, key) {
  const f = faction(s, team), d = f.buildings[key];
  const gains = [];
  const inc = incomeGain(d, f);
  if (inc) gains.push(`+${inc.toFixed(1)} income`);
  if (d.box) gains.push('income ×');
  let what = '';
  if (d.unit) what = `${rhythm(s, d)} → ${unitLine(f.units[d.unit], f.units)}${d.legendary ? ` ${ONE_LEGEND}.` : ''}`;
  else what = purpose(f, d);
  return `<b>${d.name}</b>${d.legendary ? ' (legendary, uses food)' : ''}: ${what} ${gains.length ? `<span style="color:var(--gold)">${gains.join(', ')}.</span>` : ''}`;
}

export const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------- enemy army (src/sim/intel.js) ----------
const pct = (x) => `${Math.round(x * 100)}%`;
const shares = (m) => Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${LABEL[k] ?? k} ${pct(v)}`).join(', ');
const counts = (list) => list.map(({ name, n }) => `${name} ${n}`).join(', ');
const top = (m) => LABEL[Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]];

/** One line for the dock when nothing is selected; empty while the enemy has no unit buildings. */
export function armyLine(sum) {
  if (!sum.buildings) return '';
  return `Enemy trains mostly ${top(sum.attack)} attack and ${top(sum.armor)} armor (${sum.buildings} unit building${sum.buildings === 1 ? '' : 's'}).${sum.evolved ? ` Their new animals ${herdText(sum.evolved)}.` : ''}`;
}

/** The full breakdown, and which of your unit types the type table favours against it. */
export function armyHTML(sum, picks) {
  if (!sum.buildings) return '<b>Enemy army</b>: no unit buildings yet.';
  const best = picks.filter((m) => m.offence > 0).slice(0, 2).map((m) => m.name).join(', ');
  const tough = [...picks].sort((a, b) => a.defence - b.defence || b.offence - a.offence).slice(0, 2).map((m) => m.name).join(', ');
  return [
    `<b>Enemy army</b>, from its ${sum.buildings} unit building${sum.buildings === 1 ? '' : 's'}. Shares are of the gold in them.`,
    `Attack: ${shares(sum.attack)}.`,
    `Armor: ${shares(sum.armor)}${sum.flying ? `. Flying: ${pct(sum.flying)}` : ''}.`,
    `Trains (buildings): ${counts(sum.trains)}.`,
    sum.evolved ? `Evolved: their new animals ${herdText(sum.evolved)}. Hit that armor with what it is weak to.` : '',
    best ? `By attack and armor alone (not HP, damage or cost), your units that hit them hardest: ${best}. That take the least from them: ${tough}.`
      : `None of your unit types can hit this army (by attack and air/ground alone). That take the least from them: ${tough}.`,
  ].filter(Boolean).join('<br>');
}
