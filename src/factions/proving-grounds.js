// PLACEHOLDER faction for testing controls and mechanics.
// It covers every attack and armor type so the counter triangle can be tried out.
// The real factions replace it once they are designed.

export const provingGrounds = {
  id: 'proving',
  name: 'Proving Grounds',
  placeholder: true,
  blurb: 'A plain stand-in to practise against: one of each kind of unit, no faction trait.',

  units: {
    soldier: { name: 'Soldier', role: 'melee', hp: 186, armor: 'heavy', armorAmt: 2, atk: 'normal', dmg: 11, cd: 1.2, range: 0.45, speed: 0.95, bounty: 4, art: 'Foot soldier with sword and square shield, plain helmet; sturdy, armoured.' },
    veteran: { name: 'Veteran', role: 'melee', hp: 503, armor: 'heavy', armorAmt: 3, atk: 'normal', dmg: 26, cd: 1.2, range: 0.5, speed: 0.95, bounty: 9, size: 1.2, art: 'Bigger, heavier version of the Soldier: full plate, tower shield, plumed helmet.' },
    archer: { name: 'Archer', role: 'ranged', hp: 176, armor: 'medium', armorAmt: 1, atk: 'pierce', dmg: 15, cd: 1.5, range: 2.0, speed: 0.9, air: true, bounty: 5, art: 'Light archer in a hooded tunic drawing a shortbow.' },
    marksman: { name: 'Marksman', role: 'ranged', hp: 438, armor: 'medium', armorAmt: 2, atk: 'pierce', dmg: 35, cd: 1.5, range: 2.4, speed: 0.9, air: true, bounty: 9, art: 'Elite archer with a longbow and quiver, leather armour, feathered cap.' },
    adept: { name: 'Adept', role: 'caster', hp: 276, armor: 'light', resist: 0.15, atk: 'magic', dmg: 23, cd: 1.6, range: 1.8, speed: 0.9, air: true, bounty: 6, art: 'Young mage in a simple robe holding a glowing orb.' },
    magus: { name: 'Magus', role: 'caster', hp: 495, armor: 'light', resist: 0.25, atk: 'magic', dmg: 33, cd: 1.7, range: 2.0, speed: 0.9, air: true, spread: { shape: 'splash', radius: 0.7 }, bounty: 11, art: 'Senior mage in a tall-collared robe with a staff crackling with arcane energy.' },
    skimmer: { name: 'Skimmer', role: 'flyer', hp: 421, armor: 'light', armorAmt: 1, atk: 'pierce', dmg: 22, cd: 1.3, range: 1.5, speed: 1.15, fly: true, air: true, bounty: 7, art: 'Small flying glider creature or winged scout, light and fast; reads clearly as airborne.' },
    catapult: { name: 'Catapult', role: 'siege', hp: 320, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 50, cd: 3.4, range: 2, speed: 0.75, spread: { shape: 'splash', radius: 0.8 }, ground: true, air: false, bounty: 10, art: 'Wooden siege catapult on wheels with a loaded stone.' },
    champion: { name: 'Champion', role: 'melee', hp: 1920, armor: 'heavy', armorAmt: 4, resist: 0.25, atk: 'chaos', dmg: 71, cd: 1.4, range: 0.6, speed: 0.9, bounty: 30, size: 1.6, art: 'Legendary hero: large armoured champion with a great weapon and a cape; clearly the biggest unit.' },
  },

  buildings: {
    barracks: { name: 'Barracks', kind: 'trainer', cost: { gold: 100 }, hp: 1200, build: 3, unit: 'soldier', every: 20, upgrades: ['hall'], art: 'Small wooden barracks with a crossed-swords banner.' },
    hall: { name: 'Veteran Hall', kind: 'trainer', upgradeOnly: true, cost: { gold: 130 }, hp: 1350, unit: 'veteran', every: 27, art: 'Stone veteran hall: upgraded barracks with towers and banners.' },
    range: { name: 'Archery', kind: 'trainer', cost: { gold: 150 }, hp: 1200, build: 3, unit: 'archer', every: 22, upgrades: ['lodge'], art: 'Archery range: open shed with targets and a bow sign.' },
    lodge: { name: 'Marksman Lodge', kind: 'trainer', upgradeOnly: true, cost: { gold: 160 }, hp: 1300, unit: 'marksman', every: 30, art: 'Marksman lodge: upgraded archery range, stone base, lookout platform.' },
    sanctum: { name: 'Sanctum', kind: 'trainer', cost: { gold: 190 }, hp: 1200, build: 3, unit: 'adept', every: 24, upgrades: ['spire'], art: 'Small mage sanctum: round building with a glowing rune above the door.' },
    spire: { name: 'Arcane Spire', kind: 'trainer', upgradeOnly: true, cost: { gold: 200 }, hp: 1300, unit: 'magus', every: 33, art: 'Arcane spire: tall thin tower with a floating crystal at the top.' },
    aerie: { name: 'Aerie', kind: 'trainer', cost: { gold: 240 }, hp: 1200, build: 4, unit: 'skimmer', every: 26, art: 'Aerie: tall roost with perches and nests for the flyers.' },
    workshop: { name: 'Workshop', kind: 'siege', cost: { gold: 300 }, hp: 1200, build: 4, unit: 'catapult', every: 30, art: 'Siege workshop: timber yard with a crane and spare wheels.' },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 600 }, hp: 650, build: 5, box: true, bounty: 100, art: 'Treasure box: an ornate chest overflowing with gold coins, on a small plinth.' },
    beacon: { name: 'Strike Beacon', kind: 'support', cost: { gold: 400 }, hp: 650, build: 5, strike: true, art: 'Tall mast on a small stone base with a glowing signal crystal on top, ready to call a strike from the sky.' },
    arena: { name: 'Champion Arena', kind: 'trainer', legendary: true, cost: { gold: 500, cheese: 1 }, hp: 1700, build: 6, unit: 'champion', every: 42, art: 'Champion arena: small round colosseum with golden trim; legendary, should look special.' },
  },

  // Genre values kept on purpose: the Treasure Box is fragile (genre 650 HP, about half a trainer)
  // with a flat 100 gold bounty.
  // `art` on each unit and building is its brief for the image generator or artist
  // (see src/assets/catalog.js and docs/assets.md).

  // order shown in the build sheet
  buildOrder: ['barracks', 'range', 'sanctum', 'aerie', 'workshop', 'box', 'beacon', 'arena'],
};
