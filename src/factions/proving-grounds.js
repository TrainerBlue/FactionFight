// PLACEHOLDER faction for testing controls and mechanics.
// It covers every attack and armor type so the counter triangle can be tried out.
// The real factions replace it once they are designed.

export const provingGrounds = {
  id: 'proving',
  name: 'Proving Grounds',
  placeholder: true,

  units: {
    soldier: { name: 'Soldier', role: 'melee', hp: 220, armor: 'heavy', atk: 'normal', dmg: 14, cd: 1.2, range: 0.45, speed: 0.95, bounty: 4 },
    veteran: { name: 'Veteran', role: 'melee', hp: 560, armor: 'heavy', atk: 'normal', dmg: 30, cd: 1.2, range: 0.5, speed: 0.95, bounty: 9, size: 1.2 },
    archer: { name: 'Archer', role: 'ranged', hp: 230, armor: 'medium', atk: 'pierce', dmg: 18, cd: 1.5, range: 2.0, speed: 0.9, air: true, bounty: 5 },
    marksman: { name: 'Marksman', role: 'ranged', hp: 420, armor: 'medium', atk: 'pierce', dmg: 34, cd: 1.5, range: 2.4, speed: 0.9, air: true, bounty: 9 },
    adept: { name: 'Adept', role: 'caster', hp: 240, armor: 'light', atk: 'magic', dmg: 20, cd: 1.6, range: 1.8, speed: 0.9, air: true, bounty: 6 },
    magus: { name: 'Magus', role: 'caster', hp: 430, armor: 'light', atk: 'magic', dmg: 28, cd: 1.7, range: 2.0, speed: 0.9, air: true, splash: 0.7, bounty: 11 },
    skimmer: { name: 'Skimmer', role: 'flyer', hp: 320, armor: 'light', atk: 'pierce', dmg: 17, cd: 1.3, range: 1.5, speed: 1.15, fly: true, air: true, bounty: 7 },
    catapult: { name: 'Catapult', role: 'siege', hp: 380, armor: 'heavy', atk: 'siege', dmg: 60, cd: 3.4, range: 3.0, speed: 0.75, splash: 0.8, ground: true, air: false, bounty: 10 },
    champion: { name: 'Champion', role: 'melee', hp: 1900, armor: 'heavy', atk: 'chaos', dmg: 70, cd: 1.4, range: 0.6, speed: 0.9, bounty: 30, size: 1.6 },
  },

  buildings: {
    barracks: { name: 'Barracks', kind: 'trainer', cost: { gold: 100 }, hp: 1200, build: 3, unit: 'soldier', every: 20, upgrades: ['hall'] },
    hall: { name: 'Veteran Hall', kind: 'trainer', upgradeOnly: true, cost: { gold: 130 }, hp: 1350, build: 5, unit: 'veteran', every: 27 },
    range: { name: 'Archery', kind: 'trainer', cost: { gold: 150 }, hp: 1200, build: 3, unit: 'archer', every: 22, upgrades: ['lodge'] },
    lodge: { name: 'Marksman Lodge', kind: 'trainer', upgradeOnly: true, cost: { gold: 160 }, hp: 1300, build: 5, unit: 'marksman', every: 30 },
    sanctum: { name: 'Sanctum', kind: 'trainer', cost: { gold: 190 }, hp: 1200, build: 3, unit: 'adept', every: 24, upgrades: ['spire'] },
    spire: { name: 'Arcane Spire', kind: 'trainer', upgradeOnly: true, cost: { gold: 200 }, hp: 1300, build: 5, unit: 'magus', every: 33 },
    aerie: { name: 'Aerie', kind: 'trainer', cost: { gold: 240 }, hp: 1200, build: 4, unit: 'skimmer', every: 26 },
    workshop: { name: 'Workshop', kind: 'siege', cost: { gold: 300 }, hp: 1200, build: 4, unit: 'catapult', every: 30 },
    tower: { name: 'Tower', kind: 'tower', cost: { gold: 120, lumber: 250 }, hp: 1100, build: 4, atk: 'pierce', dmg: 30, cd: 1.0, range: 2.6, air: true },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 350, lumber: 400 }, hp: 900, build: 5, box: true },
    arena: { name: 'Champion Arena', kind: 'trainer', legendary: true, cost: { gold: 500, cheese: 1 }, hp: 1700, build: 6, unit: 'champion', every: 42 },
  },

  // order shown in the build sheet
  buildOrder: ['barracks', 'range', 'sanctum', 'aerie', 'workshop', 'tower', 'box', 'arena'],
};
