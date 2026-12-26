# Faction design

Goal: keep what made the genre good, **lots of different units and a real tech
progression**, while keeping factions balanced against each other. Every faction is built
from the same skeleton: **universal roles** (same job, different theme and look), small
**faction tweaks** to those roles inside a fixed power budget, plus a **faction trait** and
**unique units** that only that faction has.

## Reference: how big a race was in the genre

(The genre has a second resource, lumber; ours uses gold only.)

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
| T2 | Upgrade a T1 building with gold | 4 (Clockwork 3) | stronger unit, longer timer |
| T3 | Upgrade a T2 building with gold | 1 | elite or signature unit |
| Support buildings | Build with gold | 1–2 | carry the faction's flavour; so far each one strengthens its trait |
| Treasure Box, Strike Beacon | Universal | 1 type each | same for everyone |
| Legendary | Build with gold and 1 food | 1 | faction-unique; one unit alive at a time, a full timer after it dies |

Decided for the first playable version of each faction: 6 T1, 1 support, the box, the Strike Beacon and
1 legendary to place (10 buildings), plus 4 T2 and 1 T3 upgrades; 12 unit types. Later about 15–17
buildings. Every faction trains the same number of unit types, but they need not match one for one:
a faction may have an extra unit of one kind (more Magic, more Heavy armor) where its theme fits, a
faction with no flyer gets more variety on the ground instead, and a unit with no upgrade frees a slot
for another building (Clockwork: 11 to place, 4 upgrades).

**Universal roles** (every faction has its own themed version of each)

| Role | Attack | Armor | Job | Beats |
|---|---|---|---|---|
| Line | Normal, melee | Heavy | front line, soaks damage | Ranged (Medium) |
| Ranged | Pierce | Medium | shoots ground and air | Caster, Flyer, swarms (Light) |
| Caster | Magic | Light | ranged damage, sometimes an ability | Line, Siege (Heavy) |
| Flyer | Pierce or Magic | Light, flying | melee can't hit it | depends on attack |
| Siege | Siege, splash, ground only; full damage to buildings, half to units; cannot hit closer than 1 cell (decided); has to come within tower range | Heavy | breaks buildings and towers | Fortified |

Towers are not a faction role: each side has two fixed ones on the lane's centre line (one just in
front of its first row of buildings, one in front of its castle), the same for everyone
(`TOWER` in `src/rules.js`). Ranged, Caster, Flyer and the towers hit air; Line and Siege do not,
unless a unit's card says so. A faction may change the armor type of at most 2 roles, paid for in
stats.

The roles form a closed loop on purpose: Line beats Ranged, Ranged beats Caster, and Caster
beats Line. No single role wins everything, so you always have a reason to build something
new.

## Keeping it balanced

**What balanced means (decided).** Not a 50% win rate. Each faction can win when played to its
strengths and against the other's weaknesses, and no faction or plan wins on its own without playing
strategically. The check is therefore: can every fixed plan and every
upgrade rush be beaten by every faction (`npm run test:balance`)? Win rates
between computers are only a hint, because the computer does not play to a faction's strengths.

Decided: units are balanced by **value per gold**, and the attack/armor matchup should decide
fights more than raw stats do. Balance is measured with **army mix against army mix at equal
gold**, not unit duels, because some units are not meant to fight alone. Raw stats stay modest
so the type table and armor amounts are not drowned out.

**Price.** A unit's price is the gold in the building that trains it (an upgrade adds the
building it upgrades from) times its spawn time, divided by the units per spawn. Two armies at
"equal gold" come from the same gold in buildings running for the same time. Not in the price:
grid squares, and the income a building pays back (a share of its cost,
so the same per gold for every trainer).

**Not being hit costs extra (decided).** A unit that flies or hides costs a quarter more for the same
stats (`EVASION_PRICE` in `src/rules.js`).

**Army cap (decided).** A unit takes room by its price: over 6000, to the nearest half, at least 0.5. Units
with an ability take a quarter more: casters, and anything that flies, hides, leaps, shoves, raises or lets
others out. `node tools/calibrate.mjs <faction>` prints the number (`pop`), and a test holds every unit to it.

**Upgrades** cost twice what the building did, and four times for tier 3. An upgraded unit is worth
the same per gold as the one it replaces; it adds strength in fewer units and squares. The
price is the only brake on an early upgrade (decided): no tech buildings and no number of buildings to have
first. Going for it at once leaves you open, and every such rush tried has an answer (README, Tuning notes).

**Legendary** units are worth clearly more than their price, because only one can be alive: the next
one starts training when it dies (decided).

**How it is checked** (`tests/balance.test.js` and `tests/factions.test.js`, part of `npm test`; `node
tools/matrix.mjs` prints the tables): armies fight in the real simulation, starting in their own build
grids, over several layouts with sides swapped.

1. **Value per gold:** with the type table switched off, every pair of unit types breaks even within
   0.85–1.25 times each other's gold (legendaries aside: they must be worth clearly more; flyers need a
   quarter more gold). Front-line, ranged and siege units then get a factor on top (`MATCH_SHIFT`;
   reasons in README, Tuning notes); the check divides that out. Exception by design: **splash against
   unit size.** Splash is worth more against many cheap units and less against a few big ones (Soldiers
   need about 1.5 times the gold against a Magus or Catapult army), so pairs with splash only need to
   fall within 0.5–1.6. Melee against flyers is left out: not being hittable is the flyer's edge, and
   Ranged is its counter.
2. **The type table decides:** each counter (Line > Ranged > Caster > Line, at both tiers) wins at equal
   gold and still wins against 1.25 times the gold, but not 3 times. So does Ranged against flyers.
   Measured now: 1.4–2.3 times.
3. **Tiers:** an upgraded unit breaks even with the one it replaces within 0.85–1.2.
4. **No unit type beats every other one,** and with mixes: an all-round army holds against every
   one-type army, and each two-role mix has another army that beats it.

A faction's version of a role can trade stats (for example +25% HP for −20% damage, or +40% cost
for +40% stats) as long as it still passes. Traits that break this on purpose are paid for
somewhere else, and we write down where. `node tools/calibrate.mjs` suggests HP and damage that
make each unit worth its price.

## The factions built so far

Five factions are planned; four are built. What is still open is in
[`open-questions.md`](open-questions.md), section B.

### Sporadia (fungal colony): built, `src/factions/sporadia.js`
- **Look (decided):** very, very cute. Small round mushroom creatures with big eyes and soft pastel
  caps; even the big ones look cuddly.
- **Trait, Division:** its units die twice. On its first death a unit splits into two much
  weaker copies; those die for good. Everything but the legendary splits (the Drifters leave ground copies instead, see below). Each
  copy has about 30% of the original's HP and damage and counts as half its pop; the bounty is
  paid as the copies die. That is how it swarms: it does not train cheap units in numbers.
  Copies are smaller, stand 0.36 cells apart and cannot raise. A unit a Strike hits does not split.
- **What beats it:** an enemy front line, because its own wears Medium armor (its one armor change).
  Splash was meant to be the natural counter; measured, it is only partly that. Division is worth 1.2
  to 1.45 times the gold against almost anything. Splash casters bring that from about 1.34 to 1.20
  on average, chain lightning not at all. Splash is good against Caplings (they need 2.7 times as much
  gold against a Magus as against one without splash), but because they are cheap, not because they split.
- **Unique unit, a raiser:** a ranged unit that marks what it hits. A marked enemy that dies within
  about 3 s comes back on Sporadia's side at half HP and stays until killed; then the raiser waits
  out a cooldown (8 s). Legendaries cannot be raised, nor carriers, nor what a Strike kills, nor what
  does not fit under the army cap. A raised unit does not split; an enemy Sporadia unit splits first, and
  its copies can be raised. This is the **Grave Caller**. In Hard matches each one trained raises
  about 1.4 enemies, its copies included.
- **Support:** the Nursery Log makes copies 40% of the original instead of 30%.
- **Roster:** Capling > Bracket Brute; Spore Slinger > Barbcap; Mold Witch > Rot Witch > Blight Mother;
  Drifter > Storm Drifter (see below); Burstcap (siege); Grave Caller; The Elder Cap (legendary, does not split).
- **The Drifter and Storm Drifter** (decided) do not fight in the air: each bursts once. The burst hurts
  flyers only, all of them within its radius, and a Drifter goes for a flyer first. Over a ground army
  it flies past the front line to the back row (ranged units, casters, siege; with none, to a building)
  and bursts there, hurting nothing. Wherever it ends, burst or shot down, it drops two copies of the
  Cap Bed unit (Drifter: Caplings; Storm Drifter: Bracket Brutes) at the Division share, 40% with a
  Nursery Log, in place of copies of itself. So it is Sporadia's answer to flyers and a way to put
  troops on the enemy's back row, and Sporadia has no flyer that stays up. Its numbers (Gill Loft 180
  gold, burst 170 within 0.8; Storm Loft 360, burst 480 within 1.0) are mine and not measured in an
  open fight, since it does not fight one.

### Clockwork (tinkerers): built, `src/factions/clockwork.js`
- **Look (decided):** steampunk. Brass, copper, riveted iron, gears, pipes and steam.
- **Theme:** the heavy faction: fewer, bigger, more expensive units (against each other on Hard it
  trains 69 per match and Proving Grounds 92). Its Ranged units have Heavy armor (its one armor change), so Magic is
  its weakness.
- **Trait, Salvage:** a fallen ground unit leaves scrap for 10 s, worth 40% of its HP. Every half
  second the nearest wounded ground ally within 1 cell repairs what it is missing from it; what it
  does not need stays for others. The short reach is on purpose: it makes Clockwork want to fight in
  a tight group. A unit that blew itself up leaves none.
- **Unique unit, the Trojan Horse** (decided): a walking spawn building. It has no attack, ignores units
  and heads for buildings and towers, but stops 2 cells short of enemy units. While enemies are within
  3.2 cells it lets out a Bomber every 6 s; destroyed, it lets out none. A Bomber runs at the nearest
  enemy and blows up (Siege splash, so full damage to buildings and half to units). It has 1 HP: any
  hit sets it off harmlessly. The horse takes 2 of the army cap and each Bomber half.
- **Scrapyard** (support): raises the scrap's worth from 40% to 60%. A second one adds nothing.

| Role | Building → unit (upgrades after the arrow) |
|---|---|
| Front line | Foundry: Brass Guard → Sentinel Works: Iron Sentinel → Colossus Forge: Colossus |
| Ranged | Rivet Shop: Rivet Gunner → Rail Works: Rail Gun (its shot goes through: every enemy on its line, up to 2 cells behind the target, takes half the damage) |
| Sniper | Sniper Nest: Sniper (slow heavy Pierce shots at reach 3, beyond the towers' 2.6; shoots the back row first; cannot hit flyers or anything closer than 1.5 cells; counts as back row itself) |
| Caster | Coil Lab: Spark Coil → Storm Lab: Storm Coil (hits jump to 2 more enemies) |
| Siege | Mortar Pit: Mortar Walker (does not hit closer than 1 cell; no upgrade, the Sniper took the Siege Crawler's place, damage 96; it was 125 for a while, see open-questions C26) |
| Flyer | Gyro Hangar: Gyrocopter |
| Unique | Horse Yard: Trojan Horse |
| Legendary | Engine Hall: The Great Engine |
| Other | Scrapyard, Treasure Box, Strike Beacon |

Why the scrap is shared and worth 40%: taken whole by the first scratched unit, or worth 25%, it made
no difference to who won. How strong it is now: README, Tuning notes (Clockwork).

### Animal Kingdom: built, `src/factions/animal-kingdom.js`
- **Look (decided):** cyborg animals. Real mammals and birds with machine parts grafted on. The looks
  are in each faction file (`look`; the Proving Grounds stand-in has none) and go into every image
  brief (docs/assets.md); the single unit and building briefs are written to them.
- **Theme (decided):** the balanced faction: mammals and birds. More options than the other factions,
  each weaker than a specialist's. No insects, reptiles or amphibians: those are ideas for factions of
  their own. No armor type changed. Upgrades follow real lines of descent; the names are working names.
- **Trait, Evolution** (decided 24 Dec; it used to be 15% less damage from one attack type, which
  was too strong as a gain with no cost): every 60 s the faction looks at which attack type killed
  the most of its units since the last look. Every animal trained from then on wears the armor
  that type is worst against, for life: killed by Pierce, Heavy (weak to Magic); by Normal, Light
  (weak to Pierce); by Magic, Medium (weak to Normal). Those already out stay as they were. Siege
  and Chaos deaths change nothing; neither does a minute in which nothing died. What a Strike killed
  is not counted; a tie goes to the type listed first. Animals in Heavy armor cannot be pulled by
  harpoons. Flyers evolve like every other animal (decided 26 Dec: no exceptions; a day earlier they
  never grew Heavy armor). The enemy is told what the new animals wear (a message, and a line in the army
  summary, which lists the animals in the armor the new ones wear; the computer reads the same).
  Mine: every animal pays about 7.5% of its HP and damage for the trait (5% before). At 5% other
  factions lacked answers to it, at 10% Animal Kingdom lacked answers itself: README, Tuning notes.
- **The Skunk** (decided: a melee caster that soaks damage and makes the ground around it hostile, not
  one that deals a lot of damage; the cloud lasts 3 s and clouds do not add up). Each of its hits also leaves a cloud on its target's
  spot, which over 3 s deals one and a half times the hit to every enemy within 0.5 cells, in the air
  too. A unit in several clouds takes the strongest only. It has two and a half times a caster's HP
  for its price and about half the damage, and it has to walk up to the enemy to do anything.
  **The hit is my addition:** with a cloud alone, five Skunks did the damage of one to a single big
  unit (clouds do not add up), and Animal Kingdom has no other Magic against Heavy armor. It is also
  **priced above an open fight** (README, Tuning notes): at a fair price there, no Animal plan beat
  Clockwork's front-line rushes.
- **Unique unit, the Panther** (decided): leaps onto the back row once (`leap`, `hunt: 'backrow'`).
  Its Normal attack is strong against the Medium armor of Ranged units, so it is an answer to mass
  Ranged, next to a Heavy front line, which Pierce does little to.
- **Watering Hole** (support, decided): the herd looks every 40 s instead of every 60 while it
  stands (decided: 40 if balance holds, else 45). A second one adds nothing.

| Role | Building → unit (upgrades after the arrow) |
|---|---|
| Front line | Tapir Wallow: Plated Tapir → Rhino Plain: Ramhorn Rhino |
| Ranged | Quill Den: Quillshot (a porcupine) → Crest Den: Crested Quillshot |
| Caster | Skunk Burrow: Gas Skunk → Badger Sett: Fume Badger (a wider cloud) |
| Flyer | Hawk Roost: Jet Hawk → Eagle Eyrie: Blade Eagle → Teratorn Crag: Thunder Teratorn (an extinct giant bird; its tier 3) |
| Siege | Gorilla Grove: Piston Gorilla, throwing boulders (no upgrade for now) |
| Unique | Panther Lair: Springclaw Panther |
| Legendary | Tusk Steppe: The Iron Mammoth |

The units carry machine-flavoured names to go with the cyborg look (decided); the text below and the
other docs mostly use the short animal name (the Panther, the Skunk).
| Other | Watering Hole, Treasure Box, Strike Beacon |

What kills units, for a sense of what Evolution will pick (40 Hard-vs-Hard matches of Proving Grounds,
taken before the balance of 22 December 2026): Pierce 51%, Magic 18%, Normal 10%, Siege 7%, Chaos 7%,
the Strike 8%. How strong the trait is: README, Tuning notes (Animal Kingdom).

### Tidehunters: built, `src/factions/tidehunters.js`
- **Look (decided):** humanoid sea creatures as pirates.
- **Theme (decided):** high risk, high reward: good only when played well, and otherwise they should
  lose. No flyer; more that hits flyers instead (decided): Harpooners, both casters, the Net Thrower,
  the Chain-shot Gunner and the Kraken.
- **Trait, Plunder** (decided in direction; the numbers are starting values, README, Tuning notes):
  50% more bounty for every enemy unit killed (not for buildings, decided), one free unit for every
  finished enemy building they destroy that trains one (decided 24 Dec: not legendaries; it joins
  them where the building stood, as if bought, if there is room under the army cap), 15% less income from every building, and units about 8% weaker than their price (HP and
  damage both cut by 8% from what the price buys in an open fight). **The two casters are not cut**
  (decided 24 Dec, after you had first said to cut them: cut, nothing Tidehunters have wins more
  than a third of the matches against Clockwork's Rail Guns; open-questions C38). The Kraken and the
  Net Thrower are priced by hand.
- **Black Market** (decided; price and cooldown accepted in principle, to be tested): in place of a
  unique unit type. Sells the enemy's unit types: those the enemy has a finished building for right
  now, never its legendary. A unit costs 5 times its bounty. After a purchase every market of that
  side is closed for 6 s per point of army cap the unit takes, 4 s at least. The unit appears at the
  market, takes room under the cap, and keeps its own faction's trait: a bought Capling splits, a
  bought machine repairs from the scrap of bought machines, bought animals are a herd of their own and evolve by what kills them (decided: handing
  on what the enemy's herd evolved to would protect them against the buyer's own attacks). Gold spent there raises no income. Needs 3 finished unit buildings; a second
  market adds nothing. **Mine:** a unit bought from Tidehunters by Tidehunters is simply the same unit
  (the trait is the side's, not the unit's); a unit a Mold Shaman raises from a bought unit's body is
  a raised unit like any other.
- **The Harpooner** (decided): its harpoon pulls the target toward it. Not Heavy armor; magic resist
  shortens the pull. Both shoot the farthest enemy in reach that they can pull (decided 24 Dec: the
  pull is there to drag the back row in), and the nearest when there is none, as against Clockwork's
  Heavy armor. Mine: the pull is 0.3 cells (you accepted 0.4 when they shot the nearest; pulling the
  back row is stronger, and at 0.4 Sporadia had no answer to upgrading the first Harpoon Rack at
  once), and the Master Harpooner is about 14% weaker than its price where you accepted 8% (README,
  Tuning notes).
- **The Net Thrower** (decided): full damage to flyers, a quarter to everything else, buildings
  included. Its attack is Chaos, 36 (mine, 26 Dec; it was Pierce, 26): a net does not care what
  armor a flyer wears, so birds that evolved Heavy armor against arrows can still be brought down.
  Against a Light flyer that is about a fifth less than before (36, was 45.5), against a Heavy one
  twice as much (36, was 18).
- **The Chain-shot Gunner** (decided): Normal damage in a small circle, on the ground and in the air.
- **The Cutthroat** (decided): the raider. Invisible until its first attack, visible for good after;
  walks through the front line while unseen and goes for the back row. There are no detector units:
  **towers see hidden units as far as they shoot** (decided), which goes for any hidden unit a later
  faction gets. **It must not kill a back-row unit in one hit** (decided). **Mine,** to judge after
  playing: it attacks only the back row and buildings, never the front line; it deals Magic damage (a
  poisoned blade), which is strong against Heavy armor; and its first attack is an **ambush** of 3
  times the damage. The hardest it can hit is 69% of a Clockwork Sniper's HP. This is the
  Tidehunters' answer to Snipers: the others answer them with flyers.
- **The Kraken** (legendary; decided that it hits flyers): melee with a long reach, Chaos damage.

| Role | Building → unit (upgrades after the arrow) |
|---|---|
| Front line (Medium armor, its armor change; decided) | Crew Deck: Deckhand → Quarterdeck: Bosun |
| Ranged | Harpoon Rack: Harpooner → Whaler's Lodge: Master Harpooner |
| Caster (small splash) | Tide Pool: Tide Caller → Maelstrom: Storm Caller |
| Against flyers | Net Loft: Net Thrower |
| Area damage | Gun Deck: Chain-shot Gunner |
| Siege | Powder Store: Powder Monkey (no upgrade) |
| Raider | Smuggler's Den: Cutthroat |
| Market | Black Market (counts as the twelfth unit type) |
| Legendary | Kraken Deep: The Kraken |
| Other | Treasure Box, Strike Beacon |

11 buildings to place and 3 upgrades: one fewer than the others, because the market stands in for a
unit building and its upgrade.

An earlier trial, before the faction was built and before the balance of 22 December 2026 (a stand-in
faction with only the trait, Hard against Hard, seeds 1-60 from both seats): unit bounties x1 / x1.25 /
x1.5 / x2 / x3 won 50 / 62 / 74 / 80 / 87%; with x1.5 and a market selling one random enemy unit type
every 10 s at 2 / 4 / 8 times its bounty, 82 / 66 / 32%. What the built faction does: README, Tuning
notes (Tidehunters).

## Mechanics: general, with settings (decided)

The engine has a few general mechanics, each with settings. A faction picks settings and gives
them its own name and look: one hiding mechanic can be a burrowing insect, a
submerged diver or an assassin's cloak. Factions are mostly data, so they stay cheap to change.

**Built** (listed on the unit card; tested in `tests/backline.test.js`, `tests/clockwork.test.js`,
`tests/sporadia.test.js`, `tests/animal.test.js` and `tests/tide.test.js`). Sporadia uses splash, Division, raising, `selfDestruct`
with `burst` and `leaves`, and `hunt: 'backrow-only'`. Clockwork uses splash, chain, line (with `share`),
`minRange`, `hunt: 'backrow'` and `'buildings'`, `brood`, `standoff`, `selfDestruct` and Salvage. Animal
Kingdom uses splash, `cloud`, `leap`, `hunt: 'backrow'` and Evolution. The Tidehunters use splash, `shove`
(a pull), `hide` (`reveal: 'first'`, `ambush`), `hunt: 'backrow-only'`, `groundShare`, Plunder and the market. No unit
uses `detect`, `pick` or the other kinds of `hide` yet:

| Field | Mechanic and settings |
|---|---|
| `hide: { reveal, passUnder, areaSafe }` | **Hiding.** Starts concealed: the enemy cannot target, draw, tap or count it unless one of its detectors is in reach. `reveal: 'attack'`: seen for 1.5 s after each attack (invisibility). `reveal: 'first'`: seen for good from its first attack on (the Cutthroat). `ambush: n`: an attack made while concealed deals n times the damage. `reveal: 'surface'`: comes out for good when its first target is in range, 0.6 s before it can attack (burrowing). `passUnder: true`: while concealed, passes under ground units. `areaSafe: true`: while hidden from the attacker, splash and line hits miss it. Your own concealed units are drawn faded |
| `detect` (units and buildings) | **Detection.** Reveals hidden enemy units within this many cells; a building only once built. The fixed towers detect as far as they shoot (decided: no detector units are needed) |
| `spread: { shape, ... }` | **Extra targets for one hit** (a line may give `share`: what all but the target take). `{ shape: 'splash', radius }`: everything around the impact, in rings (100/65/25%). `{ shape: 'chain', jumps, range, falloff }`: hops from the unit hit to the nearest enemy unit it can see and hit within `range` (centre to edge) that this chain has not hit, `jumps` times, times `falloff` each hop. `{ shape: 'line', length }`: every enemy unit touching the line from the attacker through the target and `length` beyond takes the full damage once |
| `shove` | **Forced movement on hit.** Positive: knockback, this many cells away from the attacker. Negative: pull, toward it, stopping when they touch. Not Heavy armor or buildings; magic resist shortens it. Splash and line hits shove every unit they damage; chain hops do not |
| `leap` | **Self movement.** Once per life, jumps onto the nearest back-row enemy it may attack that is out of attack range but within this many cells (edge to edge), landing beside it; ground units do not block it. Not while waiting to surface |
| `hunt`, `pick` | **Target preference.** `hunt: 'backrow'` prefers back-row units over anything closer; `'backrow-only'` attacks no front-line units (buildings still); `'buildings'` attacks no units at all. `pick: 'farthest'` (within range) or `'weakest'` (least HP) instead of the nearest |
| `groundShare` | **Made against flyers.** The share of its damage that anything but a flyer takes (units on the ground, buildings, towers, castles). The Net Thrower: 0.25 |
| `market: { markup, cooldown, min, needs }` (building) | **Market.** Sells the enemy's unit types; see Tidehunters above |
| `minRange` | **Minimum range.** Cannot hit closer than this; it holds its ground instead of walking in |
| `brood: { unit, every, within }`, `standoff` | **A walking trainer.** While an enemy it can see is within `within` cells it lets out one `unit` every `every` seconds, if the army cap has room. `standoff`: stops while an enemy unit is within this many cells |
| `spill: { unit, count }` | **On death, units come out** where it fell, whoever or whatever killed it. Together they may count no more toward the army cap than it did |
| `selfDestruct` | **Its attack is itself:** at its target it goes off with its own splash, if any, and dies. The enemy gets no bounty for that |
| `burst: 'air'`, `leaves` | With `selfDestruct`. `burst: 'air'`: the blast hurts flyers only, and the unit picks a flyer before anything else (with `hunt: 'backrow-only'` it may still attack flyers). `leaves: unit`: under Division its two copies are of that unit type, not its own, also when it used itself up |
| faction `trait.division: { share }`, building `division` | **Splitting.** On its first death a unit becomes two copies with `share` of its HP and damage, half its bounty and half its count toward the cap. Not legendaries or raised units; a finished support building with `division` adds to the share |
| `cloud: { radius, lasts, share }` | **A lingering cloud.** Each attack also leaves a cloud on its target's spot for `lasts` seconds, which over that time deals `share` times the unit's damage to every enemy within `radius` that the unit may hit. In several clouds a unit takes the strongest only. The cloud outlives the unit |
| faction `trait.evolution: { every }`, building `evolution: { every }` | **Evolution** (Animal Kingdom, above): units trained after each look wear the armor that the attack type which killed the most is worst against; a finished support building with `evolution` makes the looks come that often |
| `raise: { within, share, cooldown }` | **Raising.** Its shot marks the unit it hits (dashed ring). If that one dies within `within` seconds it comes back on the raiser's side with `share` of its HP, then the raiser waits `cooldown` seconds |
| faction `trait.salvage: { share, reach, lasts }`, building `salvage` | **Scrap** that repairs nearby allies (Clockwork, above); a finished support building with `salvage` adds to the share |

Leaps and shoves move a unit at 8 cells per second (`DASH` in `src/rules.js`), and it does nothing else
until it arrives. The hiding timings are `HIDE` there too (one value for every unit for now).
`src/factions/check.js` refuses unknown fields and settings, and missing required ones. Chain hits
(Storm Coil) and line hits draw a plain coloured line; they have no image in the asset catalog yet.

**Planned, as general mechanics** (from the faction ideas; none built):

- **Restore HP:** medics and repair units (Salvage repairs only from scrap).
- **Aura:** changes a number for own units or buildings within a radius, or next to it on the
  grid.
- **Toggle:** a player command that switches a building between two settings, also used by the
  computer opponent. No v1 faction needs it now.
- Counters to back-row hunters still to place: bodyguard (takes hits aimed at nearby allies),
  thorns (attackers take damage back), a one-time escape (a caster that blinks away).

Support buildings are a building kind now. Each one built so far adds to its faction's trait (Scrapyard:
Salvage, Nursery Log: Division, Watering Hole: Evolution).

## Backline archetypes (decided; built from the mechanics above)

Decided: several ways to reach the units behind the enemy's front line, a different mix per
faction, each with a counter you can build. Units have no formation in this game, so the back
row needs a rule:

- **The back row** (decided): any enemy unit whose attack range is 1.8 cells or more
  (`BACK_ROW_RANGE` in `src/rules.js`). In Proving Grounds that is the Archer, Marksman, Adept,
  Magus and Catapult; the Soldier, Veteran, Skimmer and Champion are front-liners. (First set at
  3 cells, which only the Catapult reached. The rejected alternative was "at least 2 cells behind
  the enemy's front-most unit".)

Each archetype is made from the general mechanics above; the table's last-but-one column says
which settings.

| Archetype | How it gets to the back | Its counter | Made from | Fits |
|---|---|---|---|---|
| **Assassin** (the genre has one: invisible, hunts the softest target) | Invisible while moving; ignores front-liners; picks light-armored, low-HP, ranged or caster targets | **Detection** (a building or unit that reveals invisible units nearby); a bodyguard | `hide` (reveal on attack), `hunt`, `pick: 'weakest'`; countered by `detect` | Open |
| **Sniper** | Very long range; prefers back-row targets over the nearest | Fast divers or flyers that reach it; Heavy armor (Pierce does little to it) | Long `range`, `hunt: 'backrow'` | Clockwork's Sniper (range 3, nothing closer than 1.5, not flyers) |
| **Burrower** | Travels underground, cannot be hit, surfaces behind the front line | **Detection** also reveals it; splash where it surfaces; it is fragile once up | `hide` (surface, passUnder, areaSafe); countered by `detect` | An insect faction (idea) |
| **Leaper** | Once per life, jumps over the front line onto a back-row unit | Stuns or slows; a sturdier back row; it lands alone among enemies | `leap`, `hunt: 'backrow'` | Animal Kingdom's Panther (leaps up to 3) |
| **Lobber** (artillery) | Arcing shot at the farthest enemy in range; cannot hit anything closer than 2 cells | Divers that get inside its minimum range | `minRange`, `pick: 'farthest'` | Clockwork's Mortar Walker has the minimum range (1 cell), not the farthest target |
| **Hook** | Pulls a back-row unit into its own front line | Heavy units cannot be pulled; magic resist; kill it first | Negative `shove` | Open |
| **Flyer harasser** | Flies over the fight; attacks only back-row units | Anything that hits air (ranged, towers) | `fly`, `hunt: 'backrow-only'` | Sporadia's Drifters fly to the back row, but to burst, not to fight; otherwise open |
| **Chain attack** | Damage jumps from the first target to up to 2 units behind it, weaker each jump | Magic resist (if it is Magic damage) | `spread` chain | Clockwork's Storm Coil has it (2 jumps, to whoever is near, not only behind) |
| **Piercing shot** | Projectile hits every unit on a line through the target | Armor; few units in a line | `spread` line | Clockwork's Rail Gun (2 cells behind the target, half damage to those) |

Counters that work against the whole category, so no single answer covers everything:
**detection** (assassin, burrower), **bodyguard** (a unit that takes hits aimed at nearby allies
or forces attackers onto itself), **thorns** (attackers take damage back), and back-row units
that escape when reached (a caster that blinks away once).

Three factions have a unit that reaches the back row now (Panther, Sniper, Drifters). What to
check for any further one: it is strong only if the back row is a real
share of an army. If most armies are mostly front-liners, it has little to hunt. The balance
test already has mixes with a large back row (Ranged + Caster) and with none (Line alone); a
hunter should be tested against both.

## Factions 4 and 5

- **Tidehunters** (faction 4): built, see above.

Ideas for faction 5, not decided:

- **An insect faction:** your idea, on hold.
- **A reptile faction, reptiles up to dinosaurs** (your idea, on hold; your note of 24 Dec):
  - The gimmick is evolution. Every base building trains the same basic dinosaur, cheaply.
  - Upgrades are cheaper than elsewhere, but the player has to choose an upgrade path: each building
    can go a different way, to deal with different situations.
  - An upgrade changes the damage type or the armor type of the unit that building trains, with a
    boost that keeps it worth its gold.
  - Not settled yet (to ask when the faction is taken up): how many paths and how deep; whether a
    path can be changed later; what "cheaper" is against the usual 2 times and 4 times; how this
    fits the rule of 12 unit types per faction; where flyers, siege, a back-row unit and the legendary
    come from; and a name for the trait, since Animal Kingdom's is already called Evolution.

- **Ember Caravan:** desert nomads on fire beasts; burn damage over time; fast and fragile.
- **Starwatch:** astronomer-mages; economy and tech; few elite units; strongest towers.

(Beastbound Wilds, tamed beasts that grow with age, was dropped: Animal Kingdom covers it.)

Open questions about factions are in [`open-questions.md`](open-questions.md), section B.
