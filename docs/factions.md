# Faction design framework (draft)

Goal: keep what made the genre good, **lots of different units and a real tech
progression**, while keeping factions balanced against each other. Every faction is built
from the same skeleton: **universal roles** (same job, different theme and look), small
**faction tweaks** to those roles inside a fixed power budget, plus a **faction trait** and
**unique units** that only that faction has.

## Reference: how big a Castle Fight race was

Counted from the open Dota 2 recreation's data files (fact-checked in a second pass; the WC3
versions may differ a little):

| Per race | Range across 12 races | Example (Human) |
|---|---|---|
| Buildings, all tiers | 13–18 | 14 |
| Base buildings (buildable directly) | 10: usually 6 unit buildings + 4 lumber buildings (Elemental: 5 unit buildings + Linker, a legendary support building) | 10 |
| Trained unit types (not counting summons) | 8–13 | 10 |
| Upgrade buildings | 3–8. Only 2–5 of the 6 unit buildings upgrade at all; chains go up to 3 deep; some branch into 2–3 choices | 4 |
| Lumber buildings: a mix of tower, support, "killing" (bombards the enemy base) and legendary; not every race has each kind (Chaos: 4 killing, no tower; Naga: no tower; Mech, Nature, Night Elves: no killing building) | 4–6 | 4 |

Every race also shared the Treasure Box and the castle shop. Food ("cheese") caps legendaries:
you start with 1 and can buy more (1500 gold), and a legendary destroyed once finished gives its
food back (one destroyed while still being built does not).
8 of the 12 races have two legendary options, so food forces a choice: usually a lumber
building and a top-tier upgrade (Chaos has two lumber buildings; Elemental has an upgrade and
Linker). The other 4 have one.

## The skeleton every faction shares

**Tech tiers**

| Tier | How you get it | Count per faction | Notes |
|---|---|---|---|
| T1 | Build with gold | 6 unit buildings | 5 universal roles + 1 unique |
| T2 | Upgrade a T1 building with gold | about 5 | stronger unit, longer timer |
| T3 | Upgrade a T2 building with gold + lumber | 1–2 | elite or signature unit |
| Lumber buildings | Build with lumber (+ some gold) | Tower + 1–2 support buildings | support buildings carry the faction's flavour (auras, healing, abilities) |
| Treasure Box | Universal | 1 type | same for everyone |
| Legendary | Costs 1 food | 1 | faction-unique |

That is about 16–18 buildings and 12–14 unit types per faction, inside the genre's range. For the
first playable version of each faction, I suggest starting smaller: 6 T1, 4 T2, 1 T3, tower,
1 support, box, legendary (15 buildings, about 12 units).

**Universal roles** (every faction has its own themed version of each)

| Role | Attack | Armor | Job | Beats |
|---|---|---|---|---|
| Line | Normal, melee | Heavy | front line, soaks damage | Ranged (Medium) |
| Ranged | Pierce | Medium | shoots ground and air | Caster, Flyer, swarms (Light) |
| Caster | Magic | Light | ranged damage, sometimes an ability | Line, Siege (Heavy) |
| Flyer | Pierce or Magic | Light, flying | melee can't hit it | depends on attack |
| Siege | Siege, long range, ground only | Heavy | breaks buildings and towers | Fortified |
| Tower | Pierce | Fortified | lumber-cost defence | Light units |

The roles form a closed loop on purpose: Line beats Ranged, Ranged beats Caster, and Caster
beats Line. No single role wins everything, so you always have a reason to build something
new.

## Keeping it balanced

Decided: units are balanced by **value per gold**, and the attack/armor matchup should decide
fights more than raw stats do. Balance is measured with **army mix against army mix at equal
gold**, not unit duels, because some units are not meant to fight alone. Raw stats stay modest
so the type table and armor amounts are not drowned out.

**Price.** A unit's price is the gold in the building that trains it (an upgrade adds the
building it upgrades from) times its spawn time, divided by the units per spawn. Two armies at
"equal gold" come from the same gold in buildings running for the same time. Not in the price:
grid squares, the army cap, and the income and lumber a building pays back (a share of its cost,
so the same per gold for every trainer). Upgraded units are priced at par with the unit they
replace; what they add is fewer units for the same strength (army cap, grid squares).

**How it is checked** (`tests/balance.test.js`, part of `npm test`; `node tools/matrix.mjs` prints
the tables): armies fight in the real simulation, starting in their own build grids, over several
layouts with sides swapped.

1. **Value per gold:** with the type table switched off, every pair of unit types breaks even
   within 0.88–1.14 times each other's gold. Exception by design: **splash against unit size.**
   Splash is worth more against many cheap units and less against a few big ones (Soldiers need
   about 1.4 times the gold against a Magus or Catapult army; a Champion needs about 0.6 times),
   so pairs with splash only need to fall within 0.5–1.6. Melee against flyers is left out: not
   being hittable is the flyer's edge, and Ranged is its counter.
2. **The type table decides:** each counter (Line > Ranged > Caster > Line, at both tiers) wins
   at equal gold and still wins against 1.5 times the gold, but not 3 times. Ranged against
   flyers: 1.25 times. Measured now: 1.6–2.1 times, and 1.35 against flyers.
3. **Tiers:** an upgraded unit breaks even with the one it replaces within 0.85–1.2.
4. **No unit type beats every other one,** and with mixes: an all-round army holds against every
   one-type army, and each two-role mix has an answering mix that beats it.

A faction's version of a role can trade stats (for example +25% HP for −20% damage, or +40% cost
for +40% stats) as long as it still passes. Traits that break this on purpose are paid for
somewhere else, and we write down where. `node tools/calibrate.mjs` suggests HP and damage that
make each unit worth its price.

## The three v1 factions (working names, all changeable)

### Swarm: Spore Court (fungal colony)
- **Trait, Brood:** every unit building spawns 2–3 small units at about 40–50% of the role's
  stats each. A minor rule, **Bloom:** each extra copy of the same building trains 5% faster,
  up to 25%. That rewards going wide.
- **Weak to:** splash, towers and Pierce, since most units are Light.
- **Role versions (ideas):** Line = sporelings ×3, Ranged = spitters ×2, Caster = rot-witch,
  Flyer = drifting puffballs ×2, Siege = bursters that explode against buildings.
- **Unique unit ideas:** Spore Mother (splits into 3 sporelings when it dies). Support
  building: Mycelium Web (your units on your own half slowly heal).
- **Legendary idea:** the Great Bloom, a huge slow fungus that keeps releasing sporelings.

### Balance: Tidewatch (coastal wardens)
- **Trait, Drill:** each unit building has two drills you can switch between with a tap (10 s
  cooldown). For example, Ranged switches between Pierce and Magic shots, and Line switches
  between attack and guard stance (Normal vs Heavy-armor focus). It can answer anything, but
  only if you watch the field.
- **Weak to:** nothing in particular. Its units are slightly below baseline power to pay for
  the flexibility.
- **Unique unit ideas:** Medic (heals the most hurt nearby unit), Banner Bearer (armor
  aura). Support building: Lighthouse (extends tower range nearby).
- **Legendary idea:** a sea giant that knocks enemies back toward their side.

### Heavy: Clockwork Union (tinkerers' guild)
- **Trait, Overbuilt:** unit buildings cost about 1.5× and their units have about 1.5× the stats, on longer
  timers, so you have fewer, bigger units. A minor rule, **Salvage:** each Clockwork unit
  that dies returns a little lumber, which feeds the tech tree.
- **Weak to:** Magic (mostly Heavy armor), and being outnumbered early.
- **Unique unit ideas:** Repair Drone (repairs units and buildings). Support building: Boiler
  (buildings next to it train 15% faster).
- **Legendary idea:** Steam Titan, slow and enormous, with a ground-pound splash.

## Backline archetypes (engine pieces built; no unit uses them yet)

Decided: several ways to reach the units behind the enemy's front line, a different mix per
faction, each with a counter you can build. Units have no formation in this game, so the back
row needs a rule:

- **The back row** (decided): any enemy unit whose attack range is 1.8 cells or more
  (`BACK_ROW_RANGE` in `src/rules.js`). With today's units that is the Archer, Marksman, Adept,
  Magus and Catapult; the Soldier, Veteran, Skimmer and Champion are front-liners. (First set at
  3 cells, which only the Catapult reached. The rejected alternative was "at least 2 cells behind
  the enemy's front-most unit".)

**Built (engine only):** the unit fields below work in the simulation, are listed on the
unit card, and are tested with test-only units in `tests/backline.test.js`. No unit in the
game uses them until the factions are designed.

| Field | What it does |
|---|---|
| `hunt: 'backrow'` | Prefers back-row targets over anything closer |
| `hunt: 'backrow-only'` | Of units, attacks only back-row ones (ignores front-liners); still attacks buildings |
| `pick: 'farthest'` / `'weakest'` | Among targets it can reach, takes the farthest, or the one with least HP |
| `minRange` | Cannot hit closer than this; it stands its ground instead of backing off |
| `stealth` | Unseen by the enemy until detected; seen for 1.5 s after it attacks |
| `burrow` | Spawns underground: unseen, not pushed, not hit by splash; surfaces (0.6 s) to attack its first target |
| `detect` (units and towers) | Reveals hidden enemy units within this many cells; a tower only once built |
| `leap` | Once per life, jumps onto the nearest back-row enemy it may attack that is out of attack range but within this many cells (edge to edge), landing beside it. In the air, ground units do not block it |
| `pull` / `knock` | Each hit moves the target this many cells toward the attacker (stopping when they touch) or away. Not Heavy armor or buildings; magic resist shortens it. Splash and line hits move every unit they damage; chain jumps do not |
| `chain: { jumps, range, falloff }` | After a hit, the damage jumps to the nearest enemy unit it can see and hit within `range` (centre to edge) that this chain has not hit, up to `jumps` times, times `falloff` each jump |
| `line` | Every enemy unit touching the line from the attacker through the target, and this many cells beyond it, takes the full damage once (not burrowed units out of sight) |

Hidden enemy units cannot be targeted by units or towers, are not drawn, are not on the minimap
or in the enemy army summary, and cannot be tapped. Your own hidden units are drawn faded. A
leap, a pull and a knockback move the unit at 8 cells per second (`DASH` in `src/rules.js`), and
it does nothing else until it arrives. A unit cannot both pull and knock back, and chain and line
hits do not combine with splash (the faction checker refuses these). Chain and line hits draw a
plain coloured line for now; their effect art goes into the asset catalog when a unit uses them.

| Archetype | How it gets to the back | Its counter | Engine piece needed | Fits |
|---|---|---|---|---|
| **Assassin** (the genre has one: invisible, hunts the softest target) | Invisible while moving; ignores front-liners and buildings; picks light-armored, low-HP, ranged or caster targets | **Detection** (a tower or unit that reveals invisible units nearby); a bodyguard | Invisibility, detection, target filter | Tidewatch or a later faction |
| **Sniper** | Very long range; prefers back-row targets over the nearest | Fast divers or flyers that reach it; Heavy armor (Pierce does little to it) | Target filter | Tidewatch (Drill: nearest vs back row) |
| **Burrower** | Travels underground, cannot be hit, surfaces behind the front line | **Detection** also reveals it; splash where it surfaces; it is fragile once up | Untargetable state, surfacing rule | Spore Court (mycelium tunnels) |
| **Leaper** | Once per life, jumps over the front line onto a back-row unit | Stuns or slows; a sturdier back row; it lands alone among enemies | One-off leap ability | Clockwork (rocket pack) |
| **Lobber** (artillery) | Arcing shot at the farthest enemy in range; cannot hit anything closer than 2 cells | Divers that get inside its minimum range | Minimum range, "farthest" target rule | Clockwork (mortar) |
| **Hook** | Pulls a back-row unit into its own front line | Heavy units cannot be pulled; magic resist; kill it first | Forced movement | Tidewatch (harpoon) |
| **Flyer harasser** | Flies over the fight; attacks only back-row units | Anything that hits air (ranged, towers) | Target filter (flyers exist already) | Spore Court (puffballs) |
| **Chain attack** | Damage jumps from the first target to up to 2 units behind it, weaker each jump | Magic resist (if it is Magic damage) | Chain hit | Any caster |
| **Piercing shot** | Projectile hits every unit on a line through the target | Armor; few units in a line | Line hit | Ember Caravan (later) |

Counters that work against the whole category, so no single answer covers everything:
**detection** (assassin, burrower), **bodyguard** (a unit that takes hits aimed at nearby allies
or forces attackers onto itself), **thorns** (attackers take damage back), and back-row units
that escape when reached (a caster that blinks away once).

Assumption to check before building any of this: with 50 units per side, a back-row hunter is
strong only if the back row is a real share of an army. If most armies are mostly front-liners,
these units have little to hunt; the balance test (decision 1) should include mixes with a large
back row and mixes with none.

## Logged for later (not fleshed out)

- **Ember Caravan:** desert nomads on fire beasts; burn damage over time; fast and fragile.
- **Starwatch:** astronomer-mages; economy and lumber tech; few elite units; strongest towers.
- **Beastbound Wilds:** tamed beasts that grow stronger the longer they survive (veterancy).

## Decided

- Factions get a trait and unique units on top of the shared roles. Mirror matches are allowed.
- 50 units per side; swarm units count as half a unit, so Brood's small units do not fill the
  cap 2–3× sooner. Built: a unit type's `pop` sets what it counts (default 1).
- Balance by value per gold, measured army against army (above).
- Backline archetypes and the back-row rule (above).

Questions still open for these factions (names, trait count, T3 tech building, first-pass size,
who hits air, armor lean, costs, building kinds) are in
[`docs/open-questions.md`](open-questions.md), section B, so they can be answered in one place.

## Engine support needed

Apart from the backline pieces, none of this exists yet. The prototype has no ability, aura, status or healing system, no
on-death effects, no per-building train-speed modifiers, no grid adjacency, no player toggle
command, and no Support building kind. What needs what:

- **Faction ideas:** Mycelium Web and Medic (healing), Banner Bearer (armor aura, now
  definable since armor has an amount), Lighthouse (range aura), Spore Mother and Bursters
  (on-death), Repair Drone (repair), Bloom and Boiler (train speed,
  adjacency), Drill (toggle command, also usable by the computer opponent), Salvage (lumber on
  death), Brood (half-size units).
- **Backline archetypes:** built (above), including the knockback the sea giant needs.

Terms still to pin down: Drill's "Heavy-armor focus" (mixes an attack type with an armor type),
what counts as a "copy" for Bloom, and which tier and role each unique unit fills.
