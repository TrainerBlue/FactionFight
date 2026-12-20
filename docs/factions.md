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
| Base buildings (buildable directly) | 10: 6 unit buildings + 4 lumber buildings | 10 |
| Trained unit types (not counting summons) | 8–13 | 10 |
| Upgrade buildings | 3–8. Only 2–5 of the 6 unit buildings upgrade at all; chains go up to 3 deep; some branch into 2–3 choices | 4 |
| Lumber buildings: tower, support, damage, legendary | 4–6 | 4 |

Every race also shared the Treasure Box and the castle shop. Food ("cheese") caps legendaries:
you start with 1 and can buy more (1500 gold). 8 of the 12 races have two legendary options
(a lumber building and a top-tier upgrade), so food forces a choice.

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

That is about 15–17 buildings and 12–14 unit types per faction, inside the genre's range. For the
first playable version of each faction, I suggest starting smaller: 6 T1, 4 T2, 1 T3, tower,
1 support, box, legendary (about 14 buildings, about 12 units).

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
- **Trait, Overbuilt:** units cost about 1.5× and have about 1.5× the stats, on longer
  timers, so you have fewer, bigger units. A minor rule, **Salvage:** each Clockwork unit
  that dies returns a little lumber, which feeds the tech tree.
- **Weak to:** Magic (mostly Heavy armor), and being outnumbered early.
- **Unique unit ideas:** Repair Drone (repairs units and buildings). Support building: Boiler
  (buildings next to it train 15% faster).
- **Legendary idea:** Steam Titan, slow and enormous, with a ground-pound splash.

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
4. Is a smaller first pass (about 14 buildings and 12 units per faction) OK, growing toward
   about 17 later?
