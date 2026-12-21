# Faction design framework (draft v2, for discussion)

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

## Keeping it balanced: the power budget

Each role has a baseline value: roughly √(effective HP × DPS) per gold, per minute of spawn
timer. A faction's version of a role can trade stats freely, for example +25% HP for −20%
damage, or +40% cost for +40% stats, as long as its value stays within ±5% of the role's
baseline. Rules that break the budget on purpose (traits) are paid for somewhere else, and
we write down where. A small script will check every faction's numbers against the budget,
so balance does not depend on feel alone.

Open design tension: a faction's "armor lean" (Heavy for the heavy faction, Light for the
swarm faction) conflicts with roles having fixed armor. Proposal: a faction may change the
armor of at most 2 roles, budget-adjusted. Counter-play then still works by role.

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

## Backline archetypes (decision 5: ideas, none built or tested)

The aim: ways to reach the units behind the enemy's front line, a different mix per faction, and
each with a counter you can build. One question comes first, because units have no formation in
this game:

- **What counts as "the back row"?** Proposal: an enemy unit whose attack range is 3 cells or
  more (ranged units, casters, siege), or one at least 2 cells behind the enemy unit closest to
  your castle. Both are cheap to compute each step. The first is easier to read on a card ("hunts
  ranged units"); the second is truer to the word. *Lean: the first.*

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

- Factions get traits and unique units. Mirror matches are allowed.

## Open questions

1. Names and themes for the three v1 factions: keep, swap, or rename?
2. One primary trait plus one minor rule per faction: right amount, or too much?
3. Should T3 upgrades require a lumber "tech" building first? That gives a clearer tech
   progression, but the genre didn't do it.
4. Is a smaller first pass (15 buildings and about 12 units per faction) OK, growing toward
   16–18 later?

## Not yet defined (needed before these factions can be built)

These came out of a completeness check. None is decided; they are listed so nothing is
assumed silently.

- **Engine support that does not exist yet.** The prototype has no ability, aura, status or
  healing system, no on-death effects, no per-building train-speed modifiers, no grid
  adjacency, no player toggle command, and no Support building kind. Every v1 faction idea
  above needs at least one of these: Mycelium Web and Medic (healing), Banner Bearer
  (aura), Lighthouse (range aura), Spore Mother and Bursters (on-death), sea giant
  (knockback), Repair Drone (repair), Bloom and Boiler (train speed, adjacency), Drill
  (toggle command, also usable by the computer opponent), Salvage (lumber on death).
- **Unit cap vs. swarm.** *Decided:* 50 units per side, and swarm units count as half a unit
  (so Brood's small units do not reach the cap 2–3× sooner). Not built yet: the code still caps
  at 90 per side and has no half-size units.
- **The power budget formula.** Effective HP against which armor mix? DPS against which
  armor? What exactly is "per gold, per minute of spawn timer"? Baseline numbers per role and
  per tier, and stat, cost and timer bands per tier, are still to be written. The checker
  script promised above does not exist yet.
- **Costs not set:** lumber for T3 upgrades, towers and support buildings; the legendary's
  gold and lumber (only "1 food" is set); whether a legendary is a trainer, a building with an
  effect, or an upgrade.
- **Who hits air.** Only Ranged ("shoots ground and air") and Siege ("ground only") say so.
  Line, Caster, Flyer and Tower need a rule. (The placeholder faction lets ranged units,
  casters, flyers and towers hit air.)
- **Terms to pin down:** "armor aura" (armor is a type here, not a number, so an aura needs a
  damage-reduction rule); Drill's "Heavy-armor focus" (mixes an attack type with an armor
  type); what counts as a "copy" for Bloom; which tier and role the unique unit fills.
- **Match-level decisions:** rounds and faction draft, selling buildings, a castle shop,
  buying more food. The genre has all four; the prototype has none.
