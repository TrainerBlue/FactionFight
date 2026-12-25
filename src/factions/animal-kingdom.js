// Animal Kingdom, the balanced faction: mammals and birds, a bit of everything, and units that evolve
// against whatever kills them most. Design and reasons: docs/factions.md. How the numbers were set:
// README, Tuning notes (Animal Kingdom).

export const animalKingdom = {
  id: 'animal',
  name: 'Animal Kingdom',
  look: 'Cyborg animals: real mammals and birds with machine parts grafted on, such as metal plating, glowing optics, cables and pistons over fur and feathers. Its own colours, so its units stand out in a mixed fight: grey hide and dark steel with neon green lights.',
  quirk: 'armor adapts to what kills them', // the menu's one line: what sets the faction apart
  blurb: 'Mammals and birds with a bit of everything. Once a minute they evolve: new animals grow the armor that is best against the attack type that killed the most of them, and are weak to another, so their enemy has to keep changing its army. Their Panthers leap onto the back row.',

  // every `every` s: units trained from then on wear the armor that the attack type which killed the
  // most of its units since the last look is worst against (flyers never Heavy)
  trait: { name: 'Evolution', evolution: { every: 60 } },

  units: {
    tapir: { name: 'Plated Tapir', role: 'melee', hp: 190, armor: 'heavy', armorAmt: 2, atk: 'normal', dmg: 11, cd: 1.2, range: 0.45, speed: 0.95, pop: 0.5, bounty: 4, art: 'Stocky tapir with steel plates bolted along its back, a metal snout cap and one glowing optic eye, head lowered to charge.' },
    rhino: { name: 'Ramhorn Rhino', role: 'melee', hp: 667, armor: 'heavy', armorAmt: 3, atk: 'normal', dmg: 33, cd: 1.2, range: 0.5, speed: 0.95, pop: 1.5, bounty: 13, size: 1.3, art: 'Massive rhinoceros with thick armour plating, a steel-capped horn, hydraulic pistons at the shoulders, charging.' },
    porcupine: { name: 'Quillshot', role: 'ranged', hp: 174, armor: 'medium', armorAmt: 1, atk: 'pierce', dmg: 15, cd: 1.5, range: 2.0, speed: 0.9, air: true, pop: 0.5, bounty: 5, art: 'Small porcupine with metal quills loaded in a launcher rack on its back, a glowing targeting optic, flinging a quill.' },
    crested: { name: 'Crested Quillshot', role: 'ranged', hp: 645, armor: 'medium', armorAmt: 2, atk: 'pierce', dmg: 51, cd: 1.5, range: 2.0, speed: 0.9, air: true, pop: 2.5, bounty: 14, size: 1.15, art: 'Large porcupine with a tall fanned crest of long steel quills, cables along its spine and a glowing optic.' },
    skunk: { name: 'Gas Skunk', role: 'caster', hp: 682, armor: 'light', resist: 0.15, atk: 'magic', dmg: 11, cd: 1.5, range: 0.5, speed: 0.95, air: true, cloud: { radius: 0.5, lasts: 3, share: 1.5 }, pop: 1, bounty: 7, art: 'Striped skunk with a mechanical tail tipped with a spray nozzle, gas canisters on its flanks, a green cloud drifting from it.' },
    badger: { name: 'Fume Badger', role: 'caster', hp: 1851, armor: 'light', resist: 0.25, atk: 'magic', dmg: 26, cd: 1.5, range: 0.5, speed: 0.95, air: true, cloud: { radius: 0.65, lasts: 3, share: 1.5 }, pop: 4.5, bounty: 17, size: 1.2, art: 'Heavy-set stink badger with a white stripe, a respirator muzzle and twin gas tanks, a thick green cloud around it.' },
    hawk: { name: 'Jet Hawk', role: 'flyer', hp: 357, armor: 'light', armorAmt: 1, atk: 'pierce', dmg: 19, cd: 1.3, range: 1.5, speed: 1.15, fly: true, air: true, pop: 1.5, bounty: 7, art: 'Hawk in a dive with one metal wing, a glowing red optic and steel talons out; reads clearly as airborne.' },
    eagle: { name: 'Blade Eagle', role: 'flyer', hp: 1215, armor: 'light', armorAmt: 2, atk: 'pierce', dmg: 63, cd: 1.3, range: 1.5, speed: 1.1, fly: true, air: true, pop: 6, bounty: 18, size: 1.25, art: 'Large eagle with a white head, wings edged with metal feather blades, a small thruster on its back, steel talons forward; reads clearly as airborne.' },
    teratorn: { name: 'Thunder Teratorn', role: 'flyer', hp: 3409, armor: 'light', armorAmt: 3, atk: 'pierce', dmg: 193, cd: 1.3, range: 1.5, speed: 1.0, fly: true, air: true, pop: 17, bounty: 45, size: 1.7, art: 'Enormous prehistoric condor-like bird with a huge wingspan of metal-ribbed wings, twin thrusters and a steel hooked beak; reads clearly as airborne.' },
    gorilla: { name: 'Piston Gorilla', role: 'siege', hp: 318, armor: 'heavy', armorAmt: 2, atk: 'siege', dmg: 71, cd: 3.4, range: 2, minRange: 1, speed: 0.75, spread: { shape: 'splash', radius: 0.8 }, ground: true, air: false, pop: 1.5, bounty: 11, size: 1.15, art: 'Gorilla standing upright with two huge hydraulic metal arms, hurling a boulder overhead.' },
    panther: { name: 'Springclaw Panther', role: 'special', hp: 394, armor: 'medium', armorAmt: 1, atk: 'normal', dmg: 18, cd: 1.0, range: 0.45, speed: 1.15, hunt: 'backrow', leap: 3, pop: 1.5, bounty: 9, art: 'Sleek black panther in mid-leap with spring-loaded mechanical hind legs, steel claws out and glowing eyes.' },
    mammoth: { name: 'The Iron Mammoth', role: 'melee', hp: 3701, armor: 'heavy', armorAmt: 4, resist: 0.25, atk: 'chaos', dmg: 134, cd: 1.5, range: 0.7, speed: 0.85, pop: 4, bounty: 62, size: 1.9, art: 'Legendary woolly mammoth with long steel-capped tusks, armour plates over shaggy fur, glowing optics and a power core on its back; clearly the biggest unit.' },
  },

  buildings: {
    wallow: { name: 'Tapir Wallow', kind: 'trainer', cost: { gold: 110 }, hp: 1200, build: 3, unit: 'tapir', every: 21, upgrades: ['rhinoplain'], art: 'Muddy forest wallow with ferns, a metal feeding trough and a blinking charging post.' },
    rhinoplain: { name: 'Rhino Plain', kind: 'trainer', upgradeOnly: true, cost: { gold: 220 }, hp: 1350, unit: 'rhino', every: 28, art: 'Upgraded wallow: a fenced patch of dry grass with a steel scratching post and an armour fitting frame.' },
    quillden: { name: 'Quill Den', kind: 'trainer', cost: { gold: 160 }, hp: 1200, build: 3, unit: 'porcupine', every: 23, upgrades: ['crestden'], art: 'Burrow under tree roots with metal quills stuck in the bark and a cable running into it.' },
    crestden: { name: 'Crest Den', kind: 'trainer', upgradeOnly: true, cost: { gold: 320 }, hp: 1300, unit: 'crested', every: 31, art: 'Rocky den ringed with tall steel quills and a small antenna dish.' },
    burrow: { name: 'Skunk Burrow', kind: 'trainer', cost: { gold: 200 }, hp: 1200, build: 4, unit: 'skunk', every: 25, upgrades: ['sett'], art: 'Earth burrow under a log with gas canisters stacked beside it and a faint green haze at the entrance.' },
    sett: { name: 'Badger Sett', kind: 'trainer', upgradeOnly: true, cost: { gold: 400 }, hp: 1300, unit: 'badger', every: 34, art: 'Upgraded burrow: a mound with several tunnel mouths, pipes and vents, green haze hanging over it.' },
    roost: { name: 'Hawk Roost', kind: 'trainer', cost: { gold: 260 }, hp: 1200, build: 4, unit: 'hawk', every: 27, upgrades: ['eyrie'], art: 'Dead tree with metal perches, a nest of sticks and wire and a blinking beacon light.' },
    eyrie: { name: 'Eagle Eyrie', kind: 'trainer', upgradeOnly: true, cost: { gold: 520 }, hp: 1350, unit: 'eagle', every: 36, upgrades: ['crag'], art: 'Upgraded roost: a rock pillar with a huge nest on a steel launch platform on top.' },
    crag: { name: 'Teratorn Crag', kind: 'trainer', upgradeOnly: true, cost: { gold: 1040 }, hp: 1500, unit: 'teratorn', every: 45, art: 'Upgraded eyrie: a towering crag with a launch rail, giant bones in the nest and golden light on its peak.' },
    grove: { name: 'Gorilla Grove', kind: 'siege', cost: { gold: 310 }, hp: 1200, build: 4, unit: 'gorilla', every: 31, art: 'Jungle clearing with a pile of boulders, broken branches and a rack of spare hydraulic arms.' },
    lair: { name: 'Panther Lair', kind: 'trainer', cost: { gold: 240 }, hp: 1200, build: 4, unit: 'panther', every: 27, art: 'Dark cave mouth under a rock ledge with claw marks and two glowing lamps inside.' },
    hole: { name: 'Watering Hole', kind: 'support', cost: { gold: 150 }, hp: 1000, build: 4, evolution: { every: 40 }, art: 'Small pond with reeds, footprints of many animals around it, and a humming machine pylon with cables into the water.' },
    box: { name: 'Treasure Box', kind: 'econ', cost: { gold: 600 }, hp: 650, build: 5, box: true, bounty: 100, art: 'Treasure box: a steel-banded chest with blinking lights, overflowing with gold coins, on a small plinth.' },
    beacon: { name: 'Strike Beacon', kind: 'support', cost: { gold: 400 }, hp: 650, build: 5, strike: true, art: 'Tall totem of carved animal heads with glowing optic eyes and an antenna with a glowing stone on top, ready to call a strike from the sky.' },
    steppe: { name: 'Tusk Steppe', kind: 'trainer', legendary: true, cost: { gold: 520, cheese: 1 }, hp: 1700, build: 6, unit: 'mammoth', every: 44, art: 'Snowy patch of steppe ringed with giant steel-capped tusks and floodlights; legendary, should look special.' },
  },

  buildOrder: ['wallow', 'quillden', 'burrow', 'roost', 'grove', 'lair', 'hole', 'box', 'beacon', 'steppe'],
};
