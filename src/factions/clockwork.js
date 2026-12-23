// Clockwork, the heavy faction: fewer, bigger, more expensive units that repair themselves with the
// scrap of fallen allies. Design and reasons: docs/factions.md. How the numbers were set: README,
// Tuning notes (Clockwork).

export const clockwork = {
  id: 'clockwork',
  name: 'Clockwork',
  look: 'Steampunk: brass, copper and riveted iron, gears, pipes, pressure gauges and puffs of steam, like Victorian workshop machinery.',
  blurb: 'Heavy machines: few, big and costly. A wounded machine within 1 cell of a fallen one repairs itself with the scrap, so they do best fighting in a group. Magic is their weakness.',

  // each fallen ground unit leaves scrap for `lasts` s; the nearest wounded ground ally within
  // `reach` cells takes it and gets back `share` of the dead unit's HP
  trait: { name: 'Salvage', salvage: { share: 0.4, reach: 1, lasts: 10 } },

  units: {
    guard: { name: 'Brass Guard', role: 'melee', hp: 260, armor: 'heavy', armorAmt: 3, atk: 'normal', dmg: 18, cd: 1.3, range: 0.45, speed: 0.85, pop: 0.5, bounty: 7, size: 1.15, art: 'Stocky brass automaton soldier with a round shield and a short mace, gears showing at the joints.' },
    sentinel: { name: 'Iron Sentinel', role: 'melee', hp: 940, armor: 'heavy', armorAmt: 4, atk: 'normal', dmg: 54, cd: 1.3, range: 0.5, speed: 0.85, pop: 2.5, bounty: 18, size: 1.4, art: 'Bigger version of the Brass Guard: riveted iron plates, tower shield, steam vent on the back.' },
    colossus: { name: 'Colossus', role: 'melee', hp: 2780, armor: 'heavy', armorAmt: 5, atk: 'normal', dmg: 154, cd: 1.5, range: 0.6, speed: 0.75, pop: 6.5, bounty: 40, size: 1.7, art: 'Towering iron golem with two huge piston fists and a glowing furnace chest.' },
    gunner: { name: 'Rivet Gunner', role: 'ranged', hp: 235, armor: 'heavy', armorAmt: 1, atk: 'pierce', dmg: 20, cd: 1.6, range: 2.0, speed: 0.8, air: true, pop: 1, bounty: 7, size: 1.1, art: 'Squat plated automaton with a rivet gun for an arm and a hopper of rivets on its back.' },
    railgun: { name: 'Rail Gun', role: 'ranged', hp: 684, armor: 'heavy', armorAmt: 2, atk: 'pierce', dmg: 58, cd: 1.6, range: 2.0, speed: 0.8, air: true, spread: { shape: 'line', length: 2, share: 0.5 }, pop: 3.5, bounty: 17, size: 1.25, art: 'Bigger Rivet Gunner carrying a long rail gun with glowing coils along the barrel and a pressure tank.' },
    sniper: { name: 'Sniper', role: 'ranged', hp: 160, armor: 'heavy', armorAmt: 1, atk: 'pierce', dmg: 73, cd: 3.8, range: 3.0, minRange: 1.5, speed: 0.75, hunt: 'backrow', pop: 1.5, bounty: 10, art: 'Thin brass automaton kneeling behind a very long rifle with a big scope lens.' },
    spark: { name: 'Spark Coil', role: 'caster', hp: 320, armor: 'light', resist: 0.15, atk: 'magic', dmg: 28, cd: 1.7, range: 1.8, speed: 0.85, air: true, pop: 1.5, bounty: 8, art: 'Thin walking coil on three legs with electricity crackling at its tip.' },
    storm: { name: 'Storm Coil', role: 'caster', hp: 930, armor: 'light', resist: 0.25, atk: 'magic', dmg: 66, cd: 1.8, range: 2.0, speed: 0.85, air: true, spread: { shape: 'chain', jumps: 2, range: 1.2, falloff: 0.6 }, pop: 5.5, bounty: 20, size: 1.15, art: 'Larger walking coil with three prongs and arcs of lightning jumping between them.' },
    mortar: { name: 'Mortar Walker', role: 'siege', hp: 390, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 125, cd: 3.6, range: 2.1, minRange: 1, speed: 0.7, spread: { shape: 'splash', radius: 0.8 }, ground: true, air: false, pop: 2, bounty: 13, size: 1.1, art: 'Four-legged brass walker carrying a short fat mortar.' },
    gyro: { name: 'Gyrocopter', role: 'flyer', hp: 470, armor: 'light', armorAmt: 1, atk: 'pierce', dmg: 27, cd: 1.3, range: 1.5, speed: 1.05, fly: true, air: true, pop: 2, bounty: 9, size: 1.1, art: 'One-seat brass gyrocopter with a spinning rotor and twin guns; reads clearly as airborne.' },
    horse: { name: 'Trojan Horse', role: 'special', hp: 750, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 0, cd: 1, range: 0.5, speed: 1, hunt: 'buildings', brood: { unit: 'bomber', every: 6, within: 3.2 }, standoff: 2, pop: 2, bounty: 6, size: 1.5, art: 'Giant wooden and brass clockwork horse on wheels with a hatch in its belly.' },
    bomber: { name: 'Bomber', role: 'special', hp: 1, armor: 'light', atk: 'siege', dmg: 125, cd: 0.4, range: 0.05, speed: 1.5, selfDestruct: true, spread: { shape: 'splash', radius: 0.7 }, pop: 0.5, bounty: 1, size: 0.6, art: 'Tiny wind-up automaton hugging a round bomb with a lit fuse, running.' },
    engine: { name: 'The Great Engine', role: 'melee', hp: 5100, armor: 'heavy', armorAmt: 5, resist: 0.2, atk: 'chaos', dmg: 160, cd: 1.6, range: 0.8, speed: 0.75, spread: { shape: 'splash', radius: 0.5 }, pop: 5, bounty: 80, size: 2, art: 'Legendary war machine: a walking locomotive with piston legs, a furnace mouth and golden trim; clearly the biggest unit.' },
  },

  buildings: {
    foundry: { name: 'Foundry', kind: 'trainer', cost: { gold: 140 }, hp: 1300, build: 4, unit: 'guard', every: 25, upgrades: ['sentinelworks'], art: 'Small brass foundry with a chimney and a glowing mould.' },
    sentinelworks: { name: 'Sentinel Works', kind: 'trainer', upgradeOnly: true, cost: { gold: 280 }, hp: 1450, unit: 'sentinel', every: 33, upgrades: ['colossusforge'], art: 'Upgraded foundry: iron walls, two chimneys, a crane arm.' },
    colossusforge: { name: 'Colossus Forge', kind: 'trainer', upgradeOnly: true, cost: { gold: 560 }, hp: 1600, unit: 'colossus', every: 40, art: 'Great forge: a blast furnace with golden trim and a giant hammer.' },
    rivetshop: { name: 'Rivet Shop', kind: 'trainer', cost: { gold: 190 }, hp: 1300, build: 4, unit: 'gunner', every: 26, upgrades: ['railworks'], art: 'Workshop with a rivet press and racks of guns.' },
    railworks: { name: 'Rail Works', kind: 'trainer', upgradeOnly: true, cost: { gold: 380 }, hp: 1400, unit: 'railgun', every: 35, art: 'Upgraded rivet shop: steam boiler and a long test barrel on the roof.' },
    coillab: { name: 'Coil Lab', kind: 'trainer', cost: { gold: 230 }, hp: 1300, build: 4, unit: 'spark', every: 28, upgrades: ['stormlab'], art: 'Round laboratory with a copper coil sparking on the roof.' },
    stormlab: { name: 'Storm Lab', kind: 'trainer', upgradeOnly: true, cost: { gold: 460 }, hp: 1400, unit: 'storm', every: 38, art: 'Upgraded coil lab: three tall coils with lightning between them.' },
    gyrohangar: { name: 'Gyro Hangar', kind: 'trainer', cost: { gold: 350 }, hp: 1300, build: 4, unit: 'gyro', every: 29, art: 'Open hangar with a landing pad and a windsock.' },
    mortarpit: { name: 'Mortar Pit', kind: 'siege', cost: { gold: 340 }, hp: 1300, build: 5, unit: 'mortar', every: 34, art: 'Sandbagged pit with a stack of shells and a small crane.' },
    snipernest: { name: 'Sniper Nest', kind: 'trainer', cost: { gold: 300 }, hp: 1300, build: 5, unit: 'sniper', every: 32, art: 'Tall narrow watchtower of riveted brass with a covered firing slit at the top.' },
    horseyard: { name: 'Horse Yard', kind: 'trainer', cost: { gold: 260 }, hp: 1300, build: 5, unit: 'horse', every: 36, art: 'Carpenter yard with a half-built giant horse on wheels.' },
    scrapyard: { name: 'Scrapyard', kind: 'support', cost: { gold: 150 }, hp: 1000, build: 4, salvage: 0.2, art: 'Fenced yard with heaps of gears and a magnet crane.' },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 600 }, hp: 650, build: 5, box: true, bounty: 100, art: 'Treasure box: an ornate chest overflowing with gold coins, on a small plinth.' },
    beacon: { name: 'Strike Beacon', kind: 'support', cost: { gold: 400 }, hp: 650, build: 5, strike: true, art: 'Tall mast on a small brass base with a spinning signal lamp on top, ready to call a strike from the sky.' },
    enginehall: { name: 'Engine Hall', kind: 'trainer', legendary: true, cost: { gold: 600, cheese: 1 }, hp: 1800, build: 7, unit: 'engine', every: 50, art: 'Grand locomotive hall with a glass roof and golden trim; legendary, should look special.' },
  },

  buildOrder: ['foundry', 'rivetshop', 'coillab', 'gyrohangar', 'snipernest', 'mortarpit', 'horseyard', 'scrapyard', 'box', 'beacon', 'enginehall'],
};
