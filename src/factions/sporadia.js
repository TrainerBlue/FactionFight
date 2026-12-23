// Sporadia, the fungal colony: everything but the legendary splits in two when it first dies, and
// one unit raises the enemy's dead. Design and reasons: docs/factions.md. How the numbers were set:
// README, Tuning notes (Sporadia).

export const sporadia = {
  id: 'sporadia',
  name: 'Sporadia',
  look: 'Very, very cute: small round mushroom creatures with big eyes, soft pastel caps and chubby shapes, with a gentle glow. Even the biggest ones look cuddly.',
  blurb: 'A fungal colony whose units die twice: the first time, each splits into two weaker copies. Its Grave Callers bring fallen enemies back on your side. Their softer front line gives way to an enemy one.',

  // on its first death a unit leaves two copies with `share` of its HP and damage
  trait: { name: 'Division', division: { share: 0.3 } },

  units: {
    capling: { name: 'Capling', role: 'melee', hp: 185, armor: 'medium', armorAmt: 2, atk: 'normal', dmg: 12, cd: 1.2, range: 0.45, speed: 0.95, pop: 0.5, bounty: 5, art: 'Sturdy walking mushroom with a broad cap like a helmet and two root fists.' },
    bracket: { name: 'Bracket Brute', role: 'melee', hp: 652, armor: 'medium', armorAmt: 3, atk: 'normal', dmg: 37, cd: 1.3, range: 0.5, speed: 0.9, pop: 1.5, bounty: 14, size: 1.3, art: 'Bigger, wider Capling armoured with stacked shelves of bracket fungus, club arms.' },
    slinger: { name: 'Spore Slinger', role: 'ranged', hp: 171, armor: 'medium', armorAmt: 1, atk: 'pierce', dmg: 15, cd: 1.5, range: 2.0, speed: 0.9, air: true, pop: 0.5, bounty: 6, art: 'Slim mushroom creature whipping barbed spores from a long stalk arm.' },
    barbcap: { name: 'Barbcap', role: 'ranged', hp: 607, armor: 'medium', armorAmt: 2, atk: 'pierce', dmg: 51, cd: 1.5, range: 2.0, speed: 0.9, air: true, pop: 2.5, bounty: 15, size: 1.15, art: 'Larger Spore Slinger with a cap full of long thorns and two stalk arms.' },
    moldling: { name: 'Mold Witch', role: 'caster', hp: 265, armor: 'light', resist: 0.15, atk: 'magic', dmg: 23, cd: 1.6, range: 1.8, speed: 0.9, air: true, pop: 1, bounty: 7, art: 'Hunched figure draped in hanging mold, glowing violet spores drifting from its hands.' },
    rotwitch: { name: 'Rot Witch', role: 'caster', hp: 657, armor: 'light', resist: 0.25, atk: 'magic', dmg: 45, cd: 1.7, range: 2.0, speed: 0.9, air: true, spread: { shape: 'splash', radius: 0.7 }, pop: 4.5, bounty: 18, size: 1.15, art: 'Taller Mold Witch with a crooked staff of rotten wood and a cloud of glowing spores around it.' },
    blight: { name: 'Blight Mother', role: 'caster', hp: 1470, armor: 'light', resist: 0.35, atk: 'magic', dmg: 103, cd: 1.9, range: 2.0, speed: 0.8, air: true, spread: { shape: 'splash', radius: 0.9 }, pop: 13, bounty: 42, size: 1.5, art: 'Huge veiled mushroom queen with a trailing net-like skirt, spores pouring from under her cap.' },
    drifter: { name: 'Drifter', role: 'flyer', hp: 300, armor: 'light', armorAmt: 1, atk: 'pierce', dmg: 170, cd: 0.4, range: 0.3, speed: 1.05, fly: true, air: true, selfDestruct: true, burst: 'air', spread: { shape: 'splash', radius: 0.8 }, hunt: 'backrow-only', leaves: 'capling', pop: 1, bounty: 5, art: 'Floating puffball like a small balloon, swollen and ready to burst, two tiny mushrooms clinging underneath; reads clearly as airborne.' },
    stormcap: { name: 'Storm Drifter', role: 'flyer', hp: 900, armor: 'light', armorAmt: 2, atk: 'pierce', dmg: 480, cd: 0.4, range: 0.3, speed: 1.05, fly: true, air: true, selfDestruct: true, burst: 'air', spread: { shape: 'splash', radius: 1.0 }, hunt: 'backrow-only', leaves: 'bracket', pop: 3.5, bounty: 14, size: 1.3, art: 'Large floating mushroom with a wide glowing cap swollen to bursting, two bracket mushrooms hanging underneath; reads clearly as airborne.' },
    burstcap: { name: 'Burstcap', role: 'siege', hp: 281, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 66, cd: 3.4, range: 2.0, speed: 0.75, spread: { shape: 'splash', radius: 0.8 }, ground: true, air: false, pop: 1.5, bounty: 12, size: 1.1, art: 'Squat four-legged fungus with a hard shell that lobs swollen spore sacs from a crater on its back.' },
    caller: { name: 'Grave Caller', role: 'special', hp: 221, armor: 'light', resist: 0.1, atk: 'pierce', dmg: 19, cd: 1.5, range: 2.0, speed: 0.9, air: true, raise: { within: 3, share: 0.5, cooldown: 8 }, pop: 1.5, bounty: 8, size: 1.1, art: 'Gaunt figure with a long parasitic stalk growing from its head, one hand raised to call the dead.' },
    elder: { name: 'The Elder Cap', role: 'melee', hp: 4200, armor: 'heavy', armorAmt: 4, resist: 0.25, atk: 'chaos', dmg: 145, cd: 1.5, range: 0.7, speed: 0.8, pop: 4, bounty: 65, size: 1.9, art: 'Legendary ancient mushroom giant, moss and smaller mushrooms growing on its shoulders, golden gills; clearly the biggest unit.' },
  },

  buildings: {
    capbed: { name: 'Cap Bed', kind: 'trainer', cost: { gold: 120 }, hp: 1200, build: 3, unit: 'capling', every: 22, upgrades: ['shelfgrove'], art: 'Raised bed of dark soil with a ring of broad mushroom caps.' },
    shelfgrove: { name: 'Shelf Grove', kind: 'trainer', upgradeOnly: true, cost: { gold: 240 }, hp: 1350, unit: 'bracket', every: 29, art: 'Upgraded cap bed: a thick dead trunk covered in shelves of bracket fungus.' },
    sporepatch: { name: 'Spore Patch', kind: 'trainer', cost: { gold: 170 }, hp: 1200, build: 3, unit: 'slinger', every: 24, upgrades: ['thorngrove'], art: 'Patch of tall thin stalks with barbed tips, spores in the air.' },
    thorngrove: { name: 'Thorn Grove', kind: 'trainer', upgradeOnly: true, cost: { gold: 340 }, hp: 1300, unit: 'barbcap', every: 32, art: 'Upgraded spore patch: a tangle of giant thorned mushrooms.' },
    moldpool: { name: 'Mold Pool', kind: 'trainer', cost: { gold: 210 }, hp: 1200, build: 4, unit: 'moldling', every: 26, upgrades: ['rotbasin'], art: 'Stone-ringed pool of glowing violet mold.' },
    rotbasin: { name: 'Rot Basin', kind: 'trainer', upgradeOnly: true, cost: { gold: 420 }, hp: 1300, unit: 'rotwitch', every: 35, upgrades: ['blightheart'], art: 'Upgraded mold pool: a wider basin with rotten logs and glowing vapour.' },
    blightheart: { name: 'Blight Heart', kind: 'trainer', upgradeOnly: true, cost: { gold: 840 }, hp: 1500, unit: 'blight', every: 43, art: 'Upgraded rot basin: a giant beating fungal heart with golden veins.' },
    gillloft: { name: 'Gill Loft', kind: 'trainer', cost: { gold: 180 }, hp: 1200, build: 4, unit: 'drifter', every: 24, upgrades: ['stormloft'], art: 'Tall mushroom with open gills under its cap from which puffballs float.' },
    stormloft: { name: 'Storm Loft', kind: 'trainer', upgradeOnly: true, cost: { gold: 360 }, hp: 1350, unit: 'stormcap', every: 32, art: 'Upgraded gill loft: a tower of three caps, sparks between the gills.' },
    burstpit: { name: 'Burst Pit', kind: 'siege', cost: { gold: 320 }, hp: 1200, build: 4, unit: 'burstcap', every: 32, art: 'Shallow pit full of swollen spore sacs ready to burst.' },
    gravegarden: { name: 'Grave Garden', kind: 'trainer', cost: { gold: 230 }, hp: 1200, build: 4, unit: 'caller', every: 28, art: 'Small overgrown graveyard, pale mushrooms growing out of leaning stones.' },
    nurserylog: { name: 'Nursery Log', kind: 'support', cost: { gold: 150 }, hp: 1000, build: 4, division: 0.1, art: 'Fallen hollow log covered in rows of tiny paired mushrooms.' },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 600 }, hp: 650, build: 5, box: true, bounty: 100, art: 'Treasure box: an ornate chest overflowing with gold coins, on a small plinth.' },
    beacon: { name: 'Strike Beacon', kind: 'support', cost: { gold: 400 }, hp: 650, build: 5, strike: true, art: 'Tall pale stalk with a glowing cap on top like a lamp, ready to call a strike from the sky.' },
    eldergrove: { name: 'Elder Grove', kind: 'trainer', legendary: true, cost: { gold: 550, cheese: 1 }, hp: 1750, build: 6, unit: 'elder', every: 46, art: 'Ring of ancient giant mushrooms with golden gills; legendary, should look special.' },
  },

  buildOrder: ['capbed', 'sporepatch', 'moldpool', 'gillloft', 'burstpit', 'gravegarden', 'nurserylog', 'box', 'beacon', 'eldergrove'],
};
