// Global rules. Distances are in field cells (the field is FIELD.w x FIELD.h cells, below), times in seconds.
// The economy follows the Castle Fight genre's rules (income %, tax bands, boxes),
// except that gold is the only building resource (the genre also has lumber).
// Starting gold (genre: 250), base income (genre: 5) and castle HP (genre: 5000) are higher
// here. Neither castle nor building HP changes match length much: from minute 8 buildings and towers burn (BURN).

// Field layout along the lane (y), from team 1's castle to team 0's:
//   castle zone (BACK cells) | team 1's grid | open middle (MIDDLE cells) | team 0's grid | castle zone
// x runs across the lane, FIELD.w cells wide. The screen shows the lane left to right, your
// castle (team 0) on the left; the simulation does not know about the screen.
export const GRID = { cols: 8, rows: 4 }; // build grid per side; row 0 is nearest the middle
const BACK = 1.5;    // castle zone behind each grid
// Open lane between the grids, in cells. A longer middle gives a side that is behind more time to
// recover (tools/comeback.mjs).
export const MIDDLE = 12;
export const FIELD = { w: GRID.cols, h: 2 * (BACK + GRID.rows) + MIDDLE };
const FRONT = [FIELD.h - BACK - GRID.rows, BACK + GRID.rows]; // where each grid meets the middle
export const GRID_Y = [
  (row) => FRONT[0] + row, // team 0: rows go from the middle toward its castle
  (row) => FRONT[1] - row, // team 1: likewise, the other way
];
export const CASTLE_POS = [{ x: FIELD.w / 2, y: FIELD.h - 0.85 }, { x: FIELD.w / 2, y: 0.85 }];
export const CASTLE = { hp: 8000, regen: 3, armor: 'fortified', w: 2.2, h: 1.2 };

// Two fixed towers per side, on the lane's centre line: nobody builds them, and a destroyed one is
// gone for good. The outer one stands half a cell in front of the first row of buildings, so the open
// middle is free of towers and armies have room to fight there. The inner one is the last
// resort, one row in front of the castle: it stands in the build grid and takes up the two middle
// squares of the third row until it falls. The same for every faction; they pay no bounty.
export const TOWER = {
  name: 'Tower', kind: 'tower', armor: 'fortified', hp: 2200, atk: 'pierce', dmg: 45, cd: 1, range: 2.6, air: true,
  detect: 2.6, // sees hidden units as far as it shoots (decided: no other detectors)
};
export const TOWER_POS = [
  [FRONT[0] - 0.5, GRID_Y[0](2) + 0.5],
  [FRONT[1] + 0.5, GRID_Y[1](2) - 0.5],
].map((ys) => ys.map((y) => ({ x: FIELD.w / 2, y })));

// From `start` seconds on, every finished building and tower burns: it loses health steadily, on
// the pace of full to `floor` (a share of its full health) in `time` seconds, and never below
// that, so attacks break through to the castle. The castle itself does not burn (decided) and keeps
// regenerating.
export const BURN = { start: 480, floor: 0.1, time: 120, castle: false };

export const TICK = 1 / 20; // simulation step

export const ECON = {
  startGold: 350,
  startCheese: 1,
  startIncome: 10,
  incomeInterval: 10,
  // share of a building's gold cost added to base income when it is finished.
  // econ (Treasure Box) 0 (genre: 1.2%): its price would make a flat share a huge opening income.
  incomePct: { trainer: 0.02, siege: 0.018, support: 0.012, econ: 0 },
  // The first box adds 100% (genre: 25%), each later one 15% less than the one before. At its 600
  // gold price it costs the computer a little more than it gives (README, Tuning notes).
  // needs: finished unit buildings you must have standing before you can build one.
  box: { first: 1, decay: 0.15, needs: 3 },
  tax: { band: 25, step: 0.1, max: 0.8 },
  firstBuildBonus: [20, 15],
};

// `recharge`: seconds after your own Strike is fired until you have it again (decided: it comes back,
// so a side that falls behind gets another reset), `returns` times at most per match (decided: 6 minutes,
// twice, so three own Strikes in all and none new after about minute 12; with more, matches between
// computers did not end). A beacon's extra Strike does not come back.
export const STRIKE = { radius: 2.4, charges: 1, recharge: 360, returns: 2 };
// From `start` seconds on, every building, tower and castle takes `damage` times the damage (decided:
// double from minute 15), so a match between two full sides ends.
export const COLLAPSE = { start: 900, damage: 2 };
// Every upgrade takes as long, as in the genre. Its price is the only thing in the way of a rush.
export const UPGRADE = { time: 5 };
// Units the enemy cannot always hit (flying, or hidden: `hide`) cost this many times what others with
// the same HP and damage cost.
export const EVASION_PRICE = 1.25;
// Selling a finished building (the genre's "self destruct"): back comes this share of the gold put
// into it, upgrades included. Not within lockAfterHit seconds of enemy damage.
export const SELL = { share: 0.5, lockAfterHit: 5 };
// Army cap per team, counted in pop: each unit counts its type's `pop` (default 1). That follows the
// unit's price, and more for one with an ability, so full armies are worth about the same for every
// faction (popFor in tools/battle.js). A building whose next unit does not fit waits.
// The genre has no cap; ours keeps fights readable on a phone.
export const UNIT_CAP = 50;

// Genre rule: each spawn's next timer is its base plus 1 s for every SPAWN_SLOWDOWN seconds of
// match time (+4 s at 10 minutes). It slows armies late in a match, so a big economy goes into
// upgrades rather than raw numbers. 0 turns it off.
export const SPAWN_SLOWDOWN = 125;

// Splash damage by distance from the impact, as a share of the splash radius (genre: 45 / 100 / 175
// units at 100% / 65% / 25%). Measured to the edge of what is hit.
export const SPLASH = [[0.26, 1], [0.57, 0.65], [1, 0.25]];

// Global multipliers for balancing passes. buildingHp 1 is the genre's.
export const TUNE = { speed: 0.75, buildingHp: 1 };

// Reaching the back row (docs/factions.md, "Backline archetypes"). A unit is in the back row if
// its attack range is at least BACK_ROW_RANGE cells: ranged units, standing casters and siege; not melee
// (0.45-0.8), casters that fight up close (0.5) or flyers (0.3-1.5). A hidden unit (`hide`) set to reveal on attack shows for
// revealAfterAttack seconds after each attack; one set to surface takes surfaceTime seconds to
// come out before its first attack. Detection (`detect`, a radius to the centre) shows both.
export const BACK_ROW_RANGE = 1.8;
export const HIDE = { revealAfterAttack: 1.5, surfaceTime: 0.6 };
// Leaps and forced movement (pull, knockback) move a unit at DASH.speed cells per second; while
// it moves it does nothing else. A leaping unit is in the air: ground units do not push it.
export const DASH = { speed: 8 };

// Unit targeting (genre: acquire 900, pursue 1600, think 0.3 s, at about 280 genre units per cell).
// A unit picks a target within `acquire` and keeps it until it dies or gets farther than `pursue`
// (the genre switches to whatever is nearest).
export const AI_RANGES = { acquire: 3.2, pursue: 5.2, think: 0.3 };

export const ATTACK_TYPES = ['normal', 'pierce', 'magic', 'siege', 'chaos'];
export const ARMOR_TYPES = ['unarmored', 'light', 'medium', 'heavy', 'fortified'];

// attack -> armor multiplier. The triangle: normal > medium, pierce > light, magic > heavy.
// Siege does half damage to units and full damage to buildings (Fortified), where the others do
// about half.
export const DAMAGE = {
  normal: { unarmored: 1.05, light: 0.7, medium: 1.75, heavy: 1.0, fortified: 0.5 },
  pierce: { unarmored: 1.05, light: 1.75, medium: 1.0, heavy: 0.7, fortified: 0.45 },
  magic: { unarmored: 1.05, light: 1.0, medium: 0.7, heavy: 1.75, fortified: 0.4 },
  siege: { unarmored: 0.5, light: 0.5, medium: 0.5, heavy: 0.5, fortified: 1 },
  chaos: { unarmored: 1, light: 1, medium: 1, heavy: 1, fortified: 1 },
};
// Whether an attack type is the counter to an armor type: at least 1.5 times as good against it as
// any other type but Chaos.
export const counters = (atk, armor) => atk !== 'chaos'
  && ATTACK_TYPES.every((a) => a === atk || a === 'chaos' || DAMAGE[atk][armor] >= 1.5 * DAMAGE[a][armor]);

// Armor amounts, on top of the type table above. A unit's armor amount (`armorAmt` in its faction
// file, default 0) cuts every attack type except Magic to 1 / (1 + ARMOR_PER_POINT x amount): the
// Warcraft 3 curve, 6% off at 1, 23% at 5, 38% at 10. Its magic resist (`resist`, a share from 0
// to 1, default 0) cuts Magic instead, and armor does nothing against Magic. Amounts are kept
// small so the attack/armor type stays the bigger factor. Buildings and castles have no amounts
// for now; their Fortified type is their defence.
export const ARMOR_PER_POINT = 0.06;

export const LABEL = {
  normal: 'Normal', pierce: 'Pierce', magic: 'Magic', siege: 'Siege', chaos: 'Chaos',
  unarmored: 'Unarmored', light: 'Light', medium: 'Medium', heavy: 'Heavy', fortified: 'Fortified',
};
