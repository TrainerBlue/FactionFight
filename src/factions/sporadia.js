// Sporadia, the fungal colony: everything but the legendary splits in two when it first dies, and
// one unit raises the enemy's dead. Design and reasons: docs/factions.md. How the numbers were set:
// README, Tuning notes (Sporadia).

export const sporadia = {
  id: 'sporadia',
  name: 'Sporadia',
  look: 'Very, very cute: small round mushroom creatures with big eyes, soft pastel caps and chubby shapes, with a gentle glow. Even the biggest ones look cuddly. Its own colours, so its units stand out in a mixed fight: pink caps and cream bodies.',
  quirk: 'units split in two when they die', // the menu's one line: what sets the faction apart
  blurb: 'A fungal colony whose units die twice: the first time, each splits into two weaker copies. Its Grave Callers bring fallen enemies back on your side. Their softer front line gives way to an enemy one.',

  // on its first death a unit leaves two copies with `share` of its HP and damage
  trait: { name: 'Division', division: { share: 0.3 } },

  units: {
    capling: { name: 'Capling', role: 'melee', hp: 185, armor: 'medium', armorAmt: 2, atk: 'normal', dmg: 12, cd: 1.2, range: 0.45, speed: 0.95, pop: 0.5, bounty: 5, art: 'Small chubby walking mushroom with a broad round cap like a helmet, big shiny eyes, rosy cheeks and two stubby root fists; brave little face.' },
    bracket: { name: 'Bracket Brute', role: 'melee', hp: 652, armor: 'medium', armorAmt: 3, atk: 'normal', dmg: 37, cd: 1.3, range: 0.5, speed: 0.9, pop: 1.5, bounty: 14, size: 1.3, art: 'Bigger, rounder Capling armoured with stacked shelves of bracket fungus like puffy pauldrons, stubby club arms, a determined pout.' },
    slinger: { name: 'Spore Slinger', role: 'ranged', hp: 171, armor: 'medium', armorAmt: 1, atk: 'pierce', dmg: 15, cd: 1.5, range: 2.0, speed: 0.9, air: true, pop: 0.5, bounty: 6, art: 'Slim little mushroom with a tall pointed cap, big eyes and one long stalk arm flicking round spores like a slingshot.' },
    barbcap: { name: 'Barbcap', role: 'ranged', hp: 607, armor: 'medium', armorAmt: 2, atk: 'pierce', dmg: 51, cd: 1.5, range: 2.0, speed: 0.9, air: true, pop: 2.5, bounty: 15, size: 1.15, art: 'Larger Spore Slinger with a cap of soft-looking thorns like a hedgehog, two stalk arms, a cheeky grin.' },
    moldling: { name: 'Mold Witch', role: 'caster', hp: 265, armor: 'light', resist: 0.15, atk: 'magic', dmg: 23, cd: 1.6, range: 1.8, speed: 0.9, air: true, pop: 1, bounty: 7, art: 'Tiny hooded mushroom in a cloak of fluffy mold, big sleepy eyes, glowing lilac spores drifting from its little hands.' },
    rotwitch: { name: 'Rot Witch', role: 'caster', hp: 657, armor: 'light', resist: 0.25, atk: 'magic', dmg: 45, cd: 1.7, range: 2.0, speed: 0.9, air: true, spread: { shape: 'splash', radius: 0.7 }, pop: 4.5, bounty: 18, size: 1.15, art: 'Taller Mold Witch with a floppy witch-hat cap, a crooked little twig wand and a swirl of glowing spores around it; still cute.' },
    blight: { name: 'Blight Mother', role: 'caster', hp: 1470, armor: 'light', resist: 0.35, atk: 'magic', dmg: 103, cd: 1.9, range: 2.0, speed: 0.8, air: true, spread: { shape: 'splash', radius: 0.9 }, pop: 13, bounty: 42, size: 1.5, art: 'Big round mushroom queen with a lacy veil skirt and a tiny crown, kind big eyes, sparkling spores drifting from under her cap.' },
    drifter: { name: 'Drifter', role: 'flyer', hp: 300, armor: 'light', armorAmt: 1, atk: 'pierce', dmg: 170, cd: 0.4, range: 0.3, speed: 1.05, fly: true, air: true, selfDestruct: true, burst: 'air', spread: { shape: 'splash', radius: 0.8 }, hunt: 'backrow-only', leaves: 'capling', pop: 1, bounty: 5, art: 'Floating round puffball like a small balloon with big eyes and puffed cheeks, swollen and ready to pop, two tiny mushrooms clinging underneath; reads clearly as airborne.' },
    stormcap: { name: 'Storm Drifter', role: 'flyer', hp: 900, armor: 'light', armorAmt: 2, atk: 'pierce', dmg: 480, cd: 0.4, range: 0.3, speed: 1.05, fly: true, air: true, selfDestruct: true, burst: 'air', spread: { shape: 'splash', radius: 1.0 }, hunt: 'backrow-only', leaves: 'bracket', pop: 3.5, bounty: 14, size: 1.3, art: 'Large floating mushroom with a wide glowing cap, puffed cheeks and big eyes, swollen to bursting, two bracket mushrooms dangling underneath; reads clearly as airborne.' },
    burstcap: { name: 'Burstcap', role: 'siege', hp: 281, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 66, cd: 3.4, range: 2.0, minRange: 1, speed: 0.75, spread: { shape: 'splash', radius: 0.8 }, ground: true, air: false, pop: 1.5, bounty: 12, size: 1.1, art: 'Squat round four-legged fungus like a chubby turtle, with a hard shell and a crater on its back that lobs wobbly spore sacs.' },
    caller: { name: 'Grave Caller', role: 'special', hp: 221, armor: 'light', resist: 0.1, atk: 'pierce', dmg: 19, cd: 1.5, range: 2.0, speed: 0.9, air: true, raise: { within: 3, share: 0.5, cooldown: 8 }, pop: 1.5, bounty: 8, size: 1.1, art: 'Small pale ghost-like mushroom with a long drooping stalk and a little lantern bulb growing from its head, one hand raised to call the fallen; spooky but cute.' },
    elder: { name: 'The Elder Cap', role: 'melee', hp: 4200, armor: 'heavy', armorAmt: 4, resist: 0.25, atk: 'chaos', dmg: 145, cd: 1.5, range: 0.7, speed: 0.8, pop: 4, bounty: 65, size: 1.9, art: 'Legendary ancient mushroom giant like a gentle grandfather: huge round cap, mossy beard, tiny mushrooms on its shoulders, golden gills; clearly the biggest unit, still cuddly.' },
  },

  buildings: {
    capbed: { name: 'Cap Bed', kind: 'trainer', cost: { gold: 120 }, hp: 1200, build: 3, unit: 'capling', every: 22, upgrades: ['shelfgrove'], art: 'Raised bed of soft soil with a ring of round pastel mushroom caps, a few with sleepy faces.' },
    shelfgrove: { name: 'Shelf Grove', kind: 'trainer', upgradeOnly: true, cost: { gold: 240 }, hp: 1350, unit: 'bracket', every: 29, art: 'Upgraded cap bed: a thick old trunk covered in rounded shelves of bracket fungus in pastel tones.' },
    sporepatch: { name: 'Spore Patch', kind: 'trainer', cost: { gold: 170 }, hp: 1200, build: 3, unit: 'slinger', every: 24, upgrades: ['thorngrove'], art: 'Patch of tall thin stalks with pointed caps, round spores floating in the air.' },
    thorngrove: { name: 'Thorn Grove', kind: 'trainer', upgradeOnly: true, cost: { gold: 340 }, hp: 1300, unit: 'barbcap', every: 32, art: 'Upgraded spore patch: a cluster of big mushrooms with soft-looking thorns.' },
    moldpool: { name: 'Mold Pool', kind: 'trainer', cost: { gold: 210 }, hp: 1200, build: 4, unit: 'moldling', every: 26, upgrades: ['rotbasin'], art: 'Pebble-ringed pool of softly glowing lilac mold with a few bubbles.' },
    rotbasin: { name: 'Rot Basin', kind: 'trainer', upgradeOnly: true, cost: { gold: 420 }, hp: 1300, unit: 'rotwitch', every: 35, upgrades: ['blightheart'], art: 'Upgraded mold pool: a wider basin with mossy logs and glowing pastel vapour.' },
    blightheart: { name: 'Blight Heart', kind: 'trainer', upgradeOnly: true, cost: { gold: 840 }, hp: 1500, unit: 'blight', every: 43, art: 'Upgraded rot basin: a big round softly pulsing fungal heart with golden veins and tiny mushrooms around it.' },
    gillloft: { name: 'Gill Loft', kind: 'trainer', cost: { gold: 180 }, hp: 1200, build: 4, unit: 'drifter', every: 24, upgrades: ['stormloft'], art: 'Tall mushroom with open gills under its cap from which little puffballs float up.' },
    stormloft: { name: 'Storm Loft', kind: 'trainer', upgradeOnly: true, cost: { gold: 360 }, hp: 1350, unit: 'stormcap', every: 32, art: 'Upgraded gill loft: a tower of three round caps, tiny sparks twinkling between the gills.' },
    burstpit: { name: 'Burst Pit', kind: 'siege', cost: { gold: 320 }, hp: 1200, build: 4, unit: 'burstcap', every: 32, art: 'Shallow pit full of round wobbly spore sacs like water balloons.' },
    gravegarden: { name: 'Grave Garden', kind: 'trainer', cost: { gold: 230 }, hp: 1200, build: 4, unit: 'caller', every: 28, art: 'Tiny overgrown graveyard with rounded leaning stones, pale glowing mushrooms growing among them; gentle, not grim.' },
    nurserylog: { name: 'Nursery Log', kind: 'support', cost: { gold: 150 }, hp: 1000, build: 4, division: 0.1, art: 'Fallen hollow log covered in rows of tiny paired baby mushrooms.' },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 600 }, hp: 650, build: 5, box: true, bounty: 100, art: 'Treasure box: a little chest overgrown with moss and tiny mushrooms, overflowing with gold coins, on a small plinth.' },
    beacon: { name: 'Strike Beacon', kind: 'support', cost: { gold: 400 }, hp: 650, build: 5, strike: true, art: 'Tall pale stalk with a round glowing cap on top like a night lamp, ready to call a strike from the sky.' },
    eldergrove: { name: 'Elder Grove', kind: 'trainer', legendary: true, cost: { gold: 550, cheese: 1 }, hp: 1750, build: 6, unit: 'elder', every: 46, art: 'Ring of ancient giant round mushrooms with golden gills and fireflies; legendary, should look special.' },
  },

  buildOrder: ['capbed', 'sporepatch', 'moldpool', 'gillloft', 'burstpit', 'gravegarden', 'nurserylog', 'box', 'beacon', 'eldergrove'],
};
