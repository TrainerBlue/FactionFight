// What the cards and buttons tell the player, held against the faction files and the rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, canHitType } from '../src/sim/game.js';
import { buildingCard, buildSummary, buildingLine } from '../src/ui/describe.js';
import { FACTIONS } from '../src/factions/index.js';
import { UNIT_CAP, LABEL } from '../src/rules.js';

const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const has = (text, what, name) => assert.ok(text.includes(what), `${name}: "${what}" is not in "${text}"`);

test('every card gives the cost, health, damage, range, timer and cap room of what it trains, and the price of its upgrades', () => {
  for (const f of Object.values(FACTIONS)) {
    const s = newGame({ seed: 1, factions: [f.id, f.id] });
    for (const [key, d] of Object.entries(f.buildings)) {
      const card = plain(buildingCard(s, 0, key)), name = `${f.id} ${key}`, u = f.units[d.unit];
      has(card, `Cost ${d.cost.gold}`, name);
      has(card, `Building ${d.hp} HP`, name);
      assert.equal(/One at a time: training starts again when it dies/.test(card), !!d.legendary, name);
      if (!u) continue;
      has(card, `Health ${u.hp}, `, name);
      has(card, d.legendary ? `Trains in ${d.every}s` : `Trains every ${d.every}s${d.count > 1 ? ` ×${d.count}` : ' '}`, name);
      has(card, `Army cap takes ${u.pop} of ${UNIT_CAP}`, name);
      if (u.burst) has(card, `Attack bursts once: ${u.dmg} ${LABEL[u.atk]} splash, flyers only`, name);
      else if (u.dmg) has(card, `Attack ${u.dmg} ${LABEL[u.atk]}${u.spread?.shape === 'splash' ? ' splash' : ''} every ${u.cd}s, range ${u.range}`, name);
      for (const k of d.upgrades || []) has(card, `Upgrade: ${f.buildings[k].name} ${f.buildings[k].cost.gold}`, name);
      const line = plain(buildSummary(s, 0, key));
      has(line, `${u.name} . `, name); has(line, `${u.hp} HP, `, name);
      if (u.burst) has(line, `bursts for ${u.dmg} against flyers only, drops two ${f.units[u.leaves].name} copies`, name);
      else if (u.dmg) has(line, `${u.dmg} damage, range ${u.range}`, name);
      assert.doesNotMatch(card + line, /undefined|NaN|null|×1\b|×undefined/, name);
    }
  }
});

test('a card says what the attack is strong against and what the armor is weak to', () => {
  const s = newGame({ seed: 1 }), card = (k) => plain(buildingCard(s, 0, k));
  assert.match(card('barracks'), /Strong vs Medium, weak to Magic\./);
  assert.match(card('range'), /Strong vs Light, weak to Normal\./);
  assert.match(card('sanctum'), /Strong vs Heavy, weak to Pierce\./);
  assert.match(card('workshop'), /Full damage to buildings, half to units, weak to Magic\./);
  assert.doesNotMatch(card('barracks'), /buildings, half/);
});

test('a card says who the unit can hit', () => {
  for (const f of Object.values(FACTIONS)) {
    const s = newGame({ seed: 1, factions: [f.id, f.id] });
    for (const [key, d] of Object.entries(f.buildings)) {
      const u = f.units[d.unit];
      if (!u?.dmg) continue;
      const card = plain(buildingCard(s, 0, key)), air = canHitType(u, true), ground = canHitType(u, false);
      has(card, `${u.fly ? 'flying, ' : ''}${air ? (ground ? 'hits ground + air' : 'hits air only') : 'hits ground only'}`, `${f.id} ${key}`);
    }
  }
});

test('a building line gives the income it adds', () => {
  const s = newGame({ seed: 1 });
  assert.match(plain(buildingLine(s, 0, 'barracks')), /\+2\.0 income\.$/);
  assert.match(plain(buildingLine(s, 0, 'workshop')), new RegExp(`\\+${(FACTIONS.proving.buildings.workshop.cost.gold * 0.018).toFixed(1)} income`));
});

test('the spawn timer on a card grows with the match, and a building that trains several says so', () => {
  const s = newGame({ seed: 1 }), { barracks } = FACTIONS.proving.buildings;
  assert.match(plain(buildSummary(s, 0, 'barracks')), /Front line: cannot hit flyers\. 186 HP, 11 damage, range 0\.45, every 20s\.$/);
  s.t = 500; barracks.count = 3;
  try { assert.match(plain(buildSummary(s, 0, 'barracks')), /every 24s ×3\.$/); } finally { delete barracks.count; }
});

test('support buildings say what they do, in numbers that match the rules', () => {
  const text = (id, key) => { const s = newGame({ seed: 1, factions: [id, id] }); return [buildingCard, buildSummary, buildingLine].map((fn) => plain(fn(s, 0, key))); };
  const box = text('proving', 'box');
  assert.match(box[0], /\+100% for the first box.*Needs 3 finished unit buildings first/);
  assert.match(box[1], /\+100% income, less for each more\. Needs 3 finished unit buildings/);
  assert.match(box[2], /income ×/);
  for (const t of text('proving', 'beacon')) assert.match(t, /one extra Strike, once per match/);
  assert.match(text('clockwork', 'scrapyard')[0], /repair 60% of a fallen ally's HP from its scrap instead of 40%/);
  assert.match(text('sporadia', 'nurserylog')[0], /each copy has 40% of the original's HP and damage instead of 30%/);
});

test('the build sheet says in a few words what each unit is: role, flying, area damage, abilities', async () => {
  const { traitsText } = await import('../src/ui/describe.js');
  const t = (f, k) => traitsText(FACTIONS[f].units[k], FACTIONS[f].units);
  assert.equal(t('clockwork', 'guard'), 'Front line: cannot hit flyers.');
  assert.equal(t('clockwork', 'gyro'), 'Flyer: flies, hits air and ground.');
  assert.equal(t('clockwork', 'storm'), 'Caster: hits jump to 2 more, hits air and ground.');
  assert.equal(t('clockwork', 'sniper'), 'Ranged: goes for the back row, cannot hit closer than 1.5, cannot hit flyers.');
  assert.match(t('clockwork', 'mortar'), /^Siege: area damage, breaks buildings, half damage to units/);
  assert.equal(t('clockwork', 'horse'), 'Special: walks up to the enemy and lets out Bombers, ignores units.');
  assert.equal(t('sporadia', 'drifter'), 'Flyer: flies, bursts once, hurts flyers only, drops two Capling copies on the back row.');
  assert.equal(t('animal', 'skunk'), 'Caster: fights up close, leaves a damaging cloud, hits air and ground.');
  assert.match(t('animal', 'panther'), /leaps onto the back row/);
  for (const f of Object.values(FACTIONS)) {
    const s = newGame({ seed: 1, factions: [f.id, f.id] });
    for (const [key, d] of Object.entries(f.buildings)) if (d.unit) {
      assert.ok(plain(buildSummary(s, 0, key)).includes(traitsText(f.units[d.unit], f.units)), `${f.id} ${key}: on the build sheet`);
      assert.ok(plain(buildingCard(s, 0, key)).includes(traitsText(f.units[d.unit], f.units)), `${f.id} ${key}: on the card`);
    }
  }
});

test('the marks on a build button: flying, hits flyers, area damage, back row, special ability', async () => {
  const { traitMarks, buildingMarks, marksLegend, MARKS } = await import('../src/ui/describe.js');
  const m = (f, k) => traitMarks(FACTIONS[f].units[k]).join(' ');
  assert.equal(m('clockwork', 'guard'), '');
  assert.equal(m('clockwork', 'gyro'), 'fly air');
  assert.equal(m('clockwork', 'railgun'), 'air area');
  assert.equal(m('clockwork', 'mortar'), 'area');
  assert.equal(m('clockwork', 'sniper'), 'back');
  assert.equal(m('clockwork', 'horse'), 'special');
  assert.equal(m('sporadia', 'drifter'), 'fly air special');
  assert.equal(m('sporadia', 'caller'), 'air special');
  assert.equal(m('animal', 'skunk'), 'air area');
  assert.equal(m('animal', 'panther'), 'back');
  // the marks agree with the simulation: a flyer mark only on flyers, the air mark only on what hits them
  for (const f of Object.values(FACTIONS)) for (const u of Object.values(f.units)) {
    const marks = traitMarks(u);
    assert.equal(marks.includes('fly'), !!u.fly, `${f.id} ${u.name}`);
    if (marks.includes('air')) assert.ok(u.air, `${f.id} ${u.name}`);
    for (const k of marks) assert.ok(MARKS[k], k);
  }
  assert.equal(buildingMarks(FACTIONS.clockwork, 'box'), '');
  assert.match(buildingMarks(FACTIONS.clockwork, 'gyrohangar'), /aria-label="Flies".*aria-label="Can hit flyers"/);
  assert.match(plain(marksLegend()), /flies,.*can hit flyers,.*area damage,.*goes for the back row,.*special ability/);
});
