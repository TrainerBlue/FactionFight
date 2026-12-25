// Tidehunters, the high-risk faction: sea folk turned pirates. Their units are a little weaker per gold
// and their buildings pay less income; they live off bounty, and buy the enemy's own unit types in
// their market. No flyer; more that hits flyers instead. Design and reasons: docs/factions.md. How the
// numbers were set: README, Tuning notes (Tidehunters).

export const tidehunters = {
  id: 'tide',
  name: 'Tidehunters',
  look: 'Humanoid sea creatures as pirates: fish-folk, eel-folk and crab-folk in tattered coats, bandanas and tricorn hats, with cutlasses, harpoons, barnacles, rope and driftwood. Its own colours, so its units stand out in a mixed fight: teal skin with sand and bone.',
  quirk: 'more bounty, less income', // the menu's one line: what sets the faction apart
  blurb: 'Sea-folk pirates who live off plunder: half again the bounty for every unit they kill, but less income from buildings and slightly weaker units. When they destroy a building that trains a unit, one of that unit joins them. Their Black Market sells the enemy\'s own unit types. No flyers, but plenty that shoots them down. Good only if you keep killing.',

  // bounty: times the bounty for each enemy unit killed. income: times the income a building adds.
  trait: { name: 'Plunder', plunder: { bounty: 1.5, income: 0.85, crew: true } },

  units: {
    deckhand: { name: 'Deckhand', role: 'melee', hp: 174, armor: 'medium', armorAmt: 1, atk: 'normal', dmg: 10, cd: 1.2, range: 0.45, speed: 0.95, pop: 0.5, bounty: 4, art: 'Scrappy fish-folk sailor with a bandana and a notched cutlass, barefoot, a small round buckler of driftwood.' },
    bosun: { name: 'Bosun', role: 'melee', hp: 592, armor: 'medium', armorAmt: 2, atk: 'normal', dmg: 30, cd: 1.2, range: 0.5, speed: 0.95, pop: 1.5, bounty: 12, size: 1.2, art: 'Burly shark-folk bosun in a torn coat with a heavy boarding axe and a whistle on a cord.' },
    harpooner: { name: 'Harpooner', role: 'ranged', hp: 153, armor: 'medium', armorAmt: 1, atk: 'pierce', dmg: 13, cd: 1.5, range: 2.0, speed: 0.9, air: true, shove: -0.3, pick: 'farthest', pop: 0.5, bounty: 5, art: 'Lean eel-folk whaler winding up to throw a barbed harpoon on a coil of rope.' },
    master: { name: 'Master Harpooner', role: 'ranged', hp: 503, armor: 'medium', armorAmt: 2, atk: 'pierce', dmg: 39, cd: 1.5, range: 2.0, speed: 0.9, air: true, shove: -0.3, pick: 'farthest', pop: 3, bounty: 13, size: 1.15, art: 'Scarred eel-folk veteran with a tricorn hat and a harpoon gun on a swivel, rope coiled over one shoulder.' },
    tidecaller: { name: 'Tide Caller', role: 'caster', hp: 214, armor: 'light', resist: 0.15, atk: 'magic', dmg: 19, cd: 1.6, range: 1.8, speed: 0.9, air: true, spread: { shape: 'splash', radius: 0.4 }, pop: 1, bounty: 6, art: 'Hooded sea witch with fins for ears, a conch shell held high and a swirl of water around it.' },
    stormcaller: { name: 'Storm Caller', role: 'caster', hp: 687, armor: 'light', resist: 0.25, atk: 'magic', dmg: 45, cd: 1.7, range: 2.0, speed: 0.9, air: true, spread: { shape: 'splash', radius: 0.7 }, pop: 4, bounty: 16, size: 1.1, art: 'Tall sea witch in a captain\'s coat of kelp with a coral staff, a small waterspout and lightning around it.' },
    powder: { name: 'Powder Monkey', role: 'siege', hp: 289, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 65, cd: 3.4, range: 2, minRange: 1, speed: 0.75, spread: { shape: 'splash', radius: 0.8 }, ground: true, air: false, pop: 1.5, bounty: 10, size: 1.1, art: 'Small crab-folk in a powder-stained vest rolling a keg with a lit fuse, more kegs on a little cart.' },
    netter: { name: 'Net Thrower', role: 'ranged', hp: 153, armor: 'medium', armorAmt: 1, atk: 'pierce', dmg: 26, cd: 1.5, range: 2.2, speed: 0.9, air: true, groundShare: 0.25, pop: 0.5, bounty: 5, art: 'Wiry frog-folk fisher swinging a weighted net overhead, eyes on the sky.' },
    gunner: { name: 'Chain-shot Gunner', role: 'ranged', hp: 256, armor: 'medium', armorAmt: 1, atk: 'normal', dmg: 17, cd: 1.8, range: 2.0, speed: 0.85, air: true, spread: { shape: 'splash', radius: 0.5 }, pop: 1, bounty: 7, art: 'Stout turtle-folk gunner with a small deck cannon on its shoulder, two cannonballs joined by a chain flying from the barrel.' },
    cutthroat: { name: 'Cutthroat', role: 'special', hp: 261, armor: 'light', armorAmt: 1, atk: 'magic', dmg: 21, cd: 1.0, range: 0.45, speed: 1.15, hunt: 'backrow-only', hide: { reveal: 'first', passUnder: true, ambush: 3 }, pop: 1.5, bounty: 9, art: 'Slim octopus-folk in a dark hooded cloak with two curved daggers, half faded into mist.' },
    kraken: { name: 'The Kraken', role: 'melee', hp: 3800, armor: 'heavy', armorAmt: 4, resist: 0.25, atk: 'chaos', dmg: 138, cd: 1.5, range: 1.0, speed: 0.85, air: true, pop: 3.5, bounty: 60, size: 1.9, art: 'Legendary kraken hauling itself over land on huge tentacles, barnacled and scarred, a wrecked ship\'s mast and golden treasure stuck in its hide; clearly the biggest unit.' },
  },

  buildings: {
    deck: { name: 'Crew Deck', kind: 'trainer', cost: { gold: 100 }, hp: 1200, build: 3, unit: 'deckhand', every: 20, upgrades: ['quarterdeck'], art: 'Piece of a ship\'s deck on stilts with hammocks, a rum barrel and a rack of cutlasses.' },
    quarterdeck: { name: 'Quarterdeck', kind: 'trainer', upgradeOnly: true, cost: { gold: 200 }, hp: 1350, unit: 'bosun', every: 27, art: 'Upgraded crew deck: a raised deck with a ship\'s wheel, a bell and a tattered flag.' },
    rack: { name: 'Harpoon Rack', kind: 'trainer', cost: { gold: 150 }, hp: 1200, build: 3, unit: 'harpooner', every: 22, upgrades: ['whaler'], art: 'Driftwood shed with a rack of barbed harpoons and coils of rope.' },
    whaler: { name: 'Whaler\'s Lodge', kind: 'trainer', upgradeOnly: true, cost: { gold: 300 }, hp: 1300, unit: 'master', every: 30, art: 'Upgraded harpoon rack: a lodge built from an upturned whaleboat with a harpoon gun on the roof.' },
    pool: { name: 'Tide Pool', kind: 'trainer', cost: { gold: 190 }, hp: 1200, build: 3, unit: 'tidecaller', every: 24, upgrades: ['maelstrom'], art: 'Rock pool ringed with shells and candles, the water glowing and swirling.' },
    maelstrom: { name: 'Maelstrom', kind: 'trainer', upgradeOnly: true, cost: { gold: 380 }, hp: 1300, unit: 'stormcaller', every: 33, art: 'Upgraded tide pool: a whirlpool between coral pillars with a small storm cloud over it.' },
    powderstore: { name: 'Powder Store', kind: 'siege', cost: { gold: 300 }, hp: 1200, build: 4, unit: 'powder', every: 30, art: 'Stone hut half dug into the ground, stacked powder kegs under a tarpaulin, a warning skull painted on the door.' },
    netloft: { name: 'Net Loft', kind: 'trainer', cost: { gold: 150 }, hp: 1200, build: 3, unit: 'netter', every: 22, art: 'Tall drying frame hung with fishing nets and glass floats, a lookout perch on top.' },
    gundeck: { name: 'Gun Deck', kind: 'trainer', cost: { gold: 240 }, hp: 1200, build: 4, unit: 'gunner', every: 26, art: 'Section of a ship\'s side with two cannon ports, cannonballs and chains piled beside it.' },
    den: { name: 'Smuggler\'s Den', kind: 'trainer', cost: { gold: 240 }, hp: 1200, build: 4, unit: 'cutthroat', every: 27, art: 'Low sea cave with a hidden door behind crates and barrels, a single lantern.' },
    market: { name: 'Black Market', kind: 'support', cost: { gold: 250 }, hp: 1000, build: 4, market: { markup: 5, cooldown: 6, min: 4, needs: 3 }, art: 'Patchwork tent of sailcloth over a beached rowing boat, crates of stolen goods and cages, a shady lantern-lit counter.' },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 600 }, hp: 650, build: 5, box: true, bounty: 100, art: 'Treasure box: a barnacled pirate chest half buried in sand, overflowing with gold coins, on a small plinth.' },
    beacon: { name: 'Strike Beacon', kind: 'support', cost: { gold: 400 }, hp: 650, build: 5, strike: true, art: 'Ship\'s mast planted in the ground with a crow\'s nest and a signal lantern on top, ready to call a strike from the sky.' },
    deep: { name: 'Kraken Deep', kind: 'trainer', legendary: true, cost: { gold: 500, cheese: 1 }, hp: 1700, build: 6, unit: 'kraken', every: 42, art: 'Dark round pool ringed with broken ship timbers and golden treasure, a huge tentacle rising from it; legendary, should look special.' },
  },

  buildOrder: ['deck', 'rack', 'pool', 'netloft', 'gundeck', 'powderstore', 'den', 'market', 'box', 'beacon', 'deep'],
};
