# Faction Fight

A mobile-first lane strategy game in the "castle fight" genre. You never control units.
You tap squares in your grid to place buildings, the buildings train units on timers, and
the units march and fight on their own. Destroy the enemy castle to win.

Status: **v1 prototype**. You play against a computer opponent. The menu lets you choose your
faction, the enemy's and the computer's level: **Clockwork**, **Sporadia**, **Animal Kingdom** and the
**Tidehunters**, the first four real factions, or **Proving Grounds**, a plain stand-in until the others are built (see
[docs/factions.md](docs/factions.md)). Both sides may take the same one.

## Run it

No build step. Serve the folder and open it:

```sh
npm run serve        # python3 -m http.server 8080
# open http://localhost:8080
npm test             # rules, commands, mechanics, every faction's data, the computer, balance of units, dock tap safety, assets
npm run test:balance # can every plan and every upgrade rush of every faction be beaten? (about 29 minutes)
npm run test:browser # the real page in Chromium and WebKit (needs Playwright and its browsers)
npm run test:smoke   # AI-vs-AI matches drawn in Chromium and WebKit; must end exactly as in Node
node tools/batch.mjs # AI-vs-AI match lengths for seeds 1-40 (the tuning notes below; any two factions)
node tools/comeback.mjs 1 200 # how often the side far ahead at minute 9 / 12 still loses (AI vs AI)
node tools/ladder.mjs hard normal # how often one AI level beats another (both seats)
node tools/openings.mjs # fixed build orders against each other: one faction, two, upgrade rushes (rush) or a computer level (hard)
node tools/matrix.mjs # unit-vs-unit armies at equal gold (--blind: with the type table off)
node tools/calibrate.mjs # suggested HP and damage so every unit is worth its price (add a faction id)
npm run assets       # check image files against the catalog, rewrite docs/assets.md
npm run placeholders # redraw placeholder images (needs Playwright + Chromium)
```

`tests/render-smoke.html` (run by `npm run test:smoke`) plays AI-vs-AI matches in the browser,
drawn every 20th step through three cameras (whole field, zoomed in, panned); the page title
reports the results. `tests/sprites-compare.html` draws
one scene twice, from the drawn stand-ins and from the image files, side by side.

## Art and sound

Every image and sound is listed in `src/assets/catalog.js`; units and buildings take their
description from the `art` field in the faction file. Twenty-one units are hand-drawn pixel art
(`tools/pixel_sprites.py` holds the drawings, `python3 tools/pixel-art.py` writes the images); the
other images in `assets/` are placeholders generated from the same shapes the game draws when an
image is missing, so the game runs with or without them. A ring on the ground under each unit
shows its team; its body is in its faction's colours. [`docs/assets.md`](docs/assets.md) is the tracker: status of each asset, exact
pixel sizes, the team-colour mask rule, and a ready-to-use brief per asset for an image
generator or an artist. Sounds are catalogued but not played yet.

## How it plays

- **Field:** 8 × 23 cells, played in landscape only. Your castle is on the left with your 8 × 4 build
  grid in front of it, then 12 cells of open lane, then the enemy's grid and castle on the right. A
  screen taller than wide shows "turn your device sideways" and pauses.
- **Camera:** the match opens showing the whole field if its squares are at least 44 px, otherwise
  zoomed to fit the field's height (squares up to 44 px) and scrolled to your side. Drag to scroll,
  pinch or mouse wheel to zoom (Shift + wheel or a sideways swipe scrolls). While part of the field is
  off screen, a minimap at the bottom right shows both armies; tap or drag on it to jump there. Keys:
  arrows scroll, + and − zoom, 0 resets the view. A drag never counts as a tap.
- **Taps:** tap an empty square, then tap a building twice to build it. Each button shows the attack
  type (dot) and armor type (shield) of what it trains; an attack is strong against shields of its own
  colour. The first tap says what the unit is and does in a few words (its role, flying, area damage,
  abilities), then its numbers. Small marks next to a price say the same before any tap: flies, can
  hit flyers, area damage, goes for the back row, special ability. Holding a build or upgrade button (or a right click) opens its full details. Tap your own
  building to upgrade it, sell it (two taps), or cancel construction or an upgrade. Tap anything else to
  see its stats. For the Strike, tap the button, tap your half to aim (the circle can reach past the
  middle), then tap Fire. Your Strike comes back 6 minutes after you fire it, twice at most (the button counts down);
  a Strike Beacon gives one more, once.
- **Economy:** you start with 350 gold and 1 food, on +10 gold every 10 s. Each finished building adds a
  share of its cost to your income for as long as it stands (unit buildings 2%, siege 1.8%, support
  1.2%, Treasure Box none); a destroyed building takes its income with it. Gold is the only building
  resource (the genre also has lumber). Treasure Boxes multiply income (+100% for the first, each later
  one 15% less), cost 600 gold, and need 3 finished unit buildings standing. Income is taxed
  progressively in 25-gold bands (0%, 10% … up to 80%). The first player to finish a building gets 20
  gold, the second 15.
- **Strike Beacon:** 400 gold, gives one extra Strike per match (this one does not come back). Your own Strike is used first; the
  beacon burns out when its Strike is fired. Destroyed before that, the Strike is lost, but it can be
  built again. One at a time.
- **Black Market (Tidehunters):** 250 gold, needs 3 finished unit buildings. Tap it to buy units of the types
  the enemy trains right now (a finished building for each; never its legendary) for 5 times their
  bounty. After each purchase it is closed for 6 s per point of army cap the unit takes (4 s at least).
  The unit appears at the market and keeps its own faction's trait. Market gold raises no income.
- **Bounties:** killing a unit pays its bounty; destroying a building (even one still being built) pays
  20% of the gold put into it, or its own bounty if it has one (Treasure Box: 100). Both are cut by the
  same share as your income tax. Tidehunters get half more for units, and one free unit of the type
  a finished building trained when they destroy it (not legendaries).
- **Food:** the legendary building costs 1 food, and you have 1. Cancelling, selling or losing it
  (finished or not) gives the food back. It trains one unit at a time: the timer for the next one starts
  when that one dies.
- **Cancel:** cancelling construction refunds the cost times the share of the HP construction has added
  so far that is still there (the 10% a building starts with does not count); cancelling an upgrade
  refunds it in full. Buildings take 3–7 s to build, every upgrade 5 s. A building does not train while
  it is being upgraded; it carries on after, at the same share of its timer.
- **Upgrades:** the first costs twice what the building did, the second four times. Nothing else is
  needed.
- **Sell:** a finished building sells for half the gold put into it, upgrades included (genre rule). Not
  within 5 s of enemy damage, and not while upgrading (cancel the upgrade first, which refunds it in
  full). The enemy gets no bounty; the building's income goes with it, and a sold legendary gives its
  food back. The computer opponent does not sell.
- **Towers:** two per side stand there from the start, one just in front of your first row of buildings, one as the
  last resort one row in front of the castle, on the two middle squares of the build grid's third row
  (yours to build on once it falls). Nobody builds, sells or rebuilds them, and they pay no bounty. 2200
  HP, Pierce 45 a second at range 2.6, ground and air. A tower sees hidden units as far as it shoots;
  nothing else does (there are no detector units).
- **Double damage:** from minute 15 every building, tower and castle takes twice the damage, so a match
  between two full sides ends.
- **Burning:** from minute 8 every finished building and tower loses health, on the pace of full
  to 10% in 2 minutes, and stops at 10%. The castle does not burn, and keeps regenerating.
- **Units:** the first unit comes one full timer after a building is finished. Each later timer is the
  building's base timer plus 1 s for every 125 s of match time (+4 s at 10 minutes), as in the genre.
  Army cap: 50 per side (our own limit; the genre has none). A unit takes room by its price, from 0.5
  (Soldier) to 17 (Teratorn); units with an ability take a quarter more. The building's card says
  how much. A building whose next unit does not fit waits. The HUD shows your army against the cap.
- **Combat:** damage is attack × a multiplier from the attack-vs-armor table in `src/rules.js`, then cut
  by the target's armor amount: 1 / (1 + 0.06 × amount), so 6% less at 1 and 23% at 5. Magic ignores the
  armor amount; a magic resist share cuts it instead. Each unit's card shows both. Buildings have no
  amounts for now. Normal beats Medium, Pierce beats Light, Magic beats Heavy. Siege does full damage to
  buildings, towers and castles (Fortified), where Normal, Pierce and Magic do 40–50%, and half damage to every unit. Chaos, the
  legendaries' attack, does full damage to everything.
  Splash deals 100% within about a quarter of its radius, 65% within about half, and 25% out to the
  edge. Only some attackers can hit flyers (ranged units, casters, flyers and towers); each unit's card
  says what it can hit.
- **Unit AI:** units walk to the enemy castle. A unit without a target takes the nearest one within 3.2
  cells, enemy units and towers before other buildings, and keeps it until it dies, also when something
  nearer turns up. It lets go early only of a target that gets farther than 5.2 cells, hides, or is too
  close for its minimum range. (The genre switches to the nearest all the time.) Everything alive at the
  start of a simulation step acts in it, so list order never decides an even fight. The engine also has
  general mechanics that factions will dress up in their own way: hiding (invisibility, burrowing) and
  detection, extra targets (splash, chain, line), shoves (pull, knockback), leaps, target preferences
  and minimum range (docs/factions.md, "Mechanics"), units that let others out (as they walk, or when they fall) and units that
  blow themselves up.
- **Enemy army:** with nothing selected, the dock says in one line what the enemy trains; the Enemy army
  button breaks it down. It is read off the enemy's unit buildings, not the units on the field, so it
  changes only when they build: shares of the gold in those buildings by attack and armor type and
  flying, what they train, and which of your unit types the attack/armor table favours against that
  mix (attack and armor types with armor amounts and magic resist; not HP, damage or cost). A building under construction counts already, and one
  being upgraded as what it becomes. The computer opponent reads the same list. Everything goes through
  one visibility check; fog of war can later limit it to what you have scouted.
- **Buttons:** Speed cycles 1×, 2× and 0.5×. Menu pauses (switching tabs pauses too). The opponent's
  difficulty is chosen on the start and pause screens and remembered. Full screen is in the top bar, the menu
  and the "turn your device" screen, where the browser allows it (iPhones do not allow it for pages).

## Open questions

Everything awaiting a decision is collected in [`docs/open-questions.md`](docs/open-questions.md).

## Code layout

```
index.html, css/style.css   page shell and HUD
src/rules.js                all global numbers (field, economy, damage table, tuning)
src/factions/               faction data (buildings and units), registered in index.js
  check.js                  lists unknown or bad fields in a faction file (used by the tests)
src/sim/game.js             deterministic simulation: step() and the player commands
src/sim/opponent.js         computer opponent; uses the same commands as a player
src/sim/economy.js          income, tax, and Treasure Box formulas
src/sim/rng.js              the seeded random numbers of a match
src/sim/intel.js            what a side can see of the enemy army (summary, type matchups)
src/ui/                     dock (buttons and their tap-safety rules), card text, field
                            input (tap vs drag vs pinch, wheel, minimap)
src/render/                 canvas drawing
  view.js                   camera: world to screen, pan, zoom, limits
  minimap.js                minimap position, hit test and drawing
  draw.js                   draws the match: image if loaded, else procedural.js
  palette.js                the colours of teams, attack types and the field
  sprites.js                image loading, team-colour tinting, animation frames
  procedural.js             drawn stand-ins (also used to make the placeholder images)
src/assets/catalog.js       list of every image and sound, sizes, briefs, status
assets/                     image files (21 units drawn, the rest placeholders)
tools/                      AI-vs-AI measures (batch, ladder, comeback, openings), balance (battle.js,
                            matrix, calibrate), asset audit, placeholders, pixel art
src/main.js                 loop, field input, HUD, menu screens
tests/                      unit tests (node --test); tests/browser/ drives the real page
```

## Tests

| File | Holds the game to |
|---|---|
| `sim.test.js` | the rules: building, gold, upgrades, cap, selling, Strike, towers, burning, combat; the same seed plays the same match |
| `backline.test.js`, `clockwork.test.js`, `sporadia.test.js`, `animal.test.js`, `tide.test.js` | unit mechanics and each faction's own trait and units |
| `factions.test.js` | what must hold for every faction: roster, prices, cap room, value per gold, every building and unit works, whole matches of every pair. A new faction is covered without adding tests, except for its trait's price (`CUT`) |
| `balance.test.js` | which unit beats which, at which price |
| `opponent.test.js` | the computer: sensible purchases, answers, harder levels win |
| `text.test.js`, `intel.test.js` | the numbers on cards and in the army summary match the game |
| `economy.test.js`, `view.test.js`, `dock-guard.test.js`, `assets.test.js` | income, camera, tap safety, art catalog |
| `browser/ui.cjs`, `browser/smoke.cjs` | the real page in Chromium and Safari's engine |
| `npm run test:balance` | nothing unbeaten; run it after any change to prices, stats or rules |

To see whether a test would notice, break something in a copy of the project and run them.

The simulation state is plain JSON, steps at a fixed 20 Hz, and uses a seeded RNG; a test
checks that the same seed plays out identically. Replays and online play can build on that
later (they will also need the player's commands recorded with their step).

## Tuning notes

Every figure says which tool prints it. The tables, and every figure next to a tool's name, were
measured again on 23 Dec with the rules and stats as they are now, except that the Strike then came
back every 5 minutes without limit (now 6 minutes, twice at most); the match lengths and the Hard column
of computer against computer were measured after that change, and everything about the Tidehunters on
24 Dec. **Not measured again:** since 24 Dec every siege unit has a minimum range of 1 cell, Clockwork's
Mortar Walker hits for 96 and Harpooners shoot differently; the rows without Tidehunters are from
before. Since 25 Dec Evolution changes armor, animals are about 2.5% weaker again and Tidehunters get
a free unit for a destroyed building: **no row with Animal Kingdom or Tidehunters was measured
again after that** (the balance check itself was: see "What balanced means"). Comparisons of a computer with and
without something (upgrades, a legendary, siege, a box, horse plans, Evolution) are marked *earlier*:
they were made on the shorter field, before the Sniper, the returning Strike and the double damage, and
were not repeated. Each match-based percentage carries noise: about ±10 points or more for the openings
table, ±3 to 6 elsewhere.

**Balance.** Units are balanced by value per gold (docs/factions.md, "Keeping it balanced").
`tests/balance.test.js` fights armies at equal gold in the real simulation (`tools/battle.js`) and
checks that, with the type table switched off, every unit is worth its price; that each counter wins at
equal gold and against 1.25 times the gold, but not 3 times; that an upgraded unit is worth about as
much per gold as the one it replaces; and that no other unit type beats all the rest.
`tests/factions.test.js` checks every faction's prices, legendaries and cap room. `node
tools/matrix.mjs` prints the full table, and `--blind` prints it with the type table off. `node
tools/calibrate.mjs` suggests HP and damage for each unit. The countered army needs 1.4–2.3 times the
gold to break even (flyers against Ranged about 1.6).

Those battles are whole armies meeting at once. In a match units arrive a few at a time and towers
shoot, so three groups get a factor on top of their even price (`MATCH_SHIFT` in `tools/battle.js`):

- Front line: 15% more HP and damage. Ranged: 10% less. At even prices, opening with Ranged alone
  beat every other opening, the front line that counters it included.
- Siege: 45% more damage (its bombers too), because it does only half to units. Without that, not
  building siege at all was the better play, and Hard matches ran past 12 minutes.

**Flyers** cost a quarter more for the same stats (`EVASION_PRICE`), because most units cannot hit
them; units that hide will too, once a faction has one. Before that they lost only to Ranged, and
narrowly.

**Army cap.** A unit's room is its price over 6000 gold-seconds (`CAP_GOLD` in `tools/battle.js`), a
quarter more with an ability (casters, flyers, hiding, leaping, shoving, raising, letting others
out), to the nearest half. So a full army is worth about the same for everyone. Between computers it
seldom matters: a side is within 4 of the cap 0–1.2% of the time.

**What balanced means.** Not a 50% win rate. A faction is balanced if it can win by playing to its
strengths and to the other's weaknesses, and if nothing it does beats everything the other can do.
`npm run test:balance` checks that for every pair of factions, with ten fixed build orders, a few
upgrade rushes each, Clockwork's horses-only and Sniper-only plans, Animal Kingdom's Panthers-only
plans and the Tidehunters' Cutthroat plans (and, as answers to Animal Kingdom, five plans that react
to the armor its animals have grown): every one of them loses to some plan of every faction. "Loses" means in at least 12 of 20 matches
on seeds that were not used to find the answer. With five factions it takes well over an hour (the
nine pairings with Tidehunters alone took 50 minutes); `node tools/openings.mjs check <a> [<b>]` checks
one faction's plans, or one pairing.

> **Open:** the check **fails in one case** of about 400 (the 16 pairings with Animal Kingdom or Tidehunters run again on 25 Dec, after Evolution
> changed and the Tidehunters got their free unit; the other 9 on 24 Dec). Nothing Clockwork has clearly beats Sporadia
> upgrading three Mold Pools in turn (`Ccc/LRC`); the closest is Coil Lab, two Sniper Nests, then
> Sniper, Coil, Guard. Sporadia upgrading one Mold Pool at once (`Cc/LRC`) is beaten only by plans with
> Snipers; against the 14 general answers it wins 98%. Accepted for now (question 24 in
> `docs/open-questions.md`).

Which plan does best on average against the other faction's ten (`node tools/openings.mjs <a> <b>`):

| Match | First | Second |
|---|---|---|
| Clockwork, Proving Grounds | second building is siege, then everything, 83% | Casters only, 75% |
| Sporadia, Proving Grounds | front line, Ranged, casters, then upgrades, 80% | Ranged only, 65% |
| Sporadia, Clockwork | Casters only, 84% | Siege and front line only, 90% |
| Animal Kingdom, Proving Grounds | Ranged only, 75% | front line, Ranged, casters, then siege and upgrades, 75% |
| Animal Kingdom, Clockwork | Casters only (Skunks), 80% | second building is siege, then everything, 85% |
| Animal Kingdom, Sporadia | second building is siege, then everything, 73% | Grave Callers with a front line and Ranged, 76% |
| Tidehunters, Proving Grounds | Casters only, 78% | Ranged only, 73% |
| Tidehunters, Clockwork | Casters only, 83% | front line, a Sniper Nest, then everything, 90% |
| Tidehunters, Sporadia | front line, Ranged, casters, 75% | second building is siege, then everything, 80% |
| Tidehunters, Animal Kingdom | Ranged, then front line and casters, 90% | second building is siege, then everything, 75% |

In none of these ten does a plan go unbeaten by the other side's ten. The Tidehunters' rows were
measured on 24 Dec with the Strike as it is now. The other rows, here and in the tables below, are from before the
changes of 24 Dec named above.

Computer against computer (`node tools/batch.mjs 1 40 <level> <a> <b>`, both seats, 80 matches), the
first faction's share of the matches that ended:

| Match | Normal | Hard |
|---|---|---|
| Clockwork, Proving Grounds | 65% | 46% |
| Sporadia, Clockwork | 48% | 40% |
| Sporadia, Proving Grounds | 39% | 26% |
| Animal Kingdom, Clockwork | 24% | 46% |
| Animal Kingdom, Sporadia | 33% | 58% |
| Animal Kingdom, Proving Grounds | 20% | 28% |
| Tidehunters, Proving Grounds | 10% | 15% |
| Tidehunters, Clockwork | 20% | 23% |
| Tidehunters, Sporadia | 15% | 23% |
| Tidehunters, Animal Kingdom | 63% | 58% |

The computer does not play to a faction's strengths, so read that as a fact about the computer: on
Normal it plays Animal Kingdom badly, and it plays the Tidehunters badly on both levels (see their tuning note). On Hard the seat matters a lot (Proving Grounds against itself: 31 to 9
for the side that thinks first), so only both seats together say anything.

**Openings.** `node tools/openings.mjs [faction]` plays fixed build orders, which do not react to the
enemy, against each other. Average win rate against the other nine:

| Opening | Proving Grounds | Clockwork | Sporadia | Animal Kingdom |
|---|---|---|---|---|
| Ranged only | 78% | 39% | 61% | 75% |
| Casters only | 81% | 97% | 28% | 32% |
| Ranged, then casters | 44% | 44% | 58% | 61% |
| Front line, Ranged and casters | 58% | 47% | 50% | 72% |
| Second building is siege, then everything | 56% | 67% | 61% | 67% |
| Flyers with a front line | 44% | 36% | 0% | 43% |
| Siege and front line only | 22% | 61% | 63% | 24% |
| Front line only | 22% | 25% | 71% | 11% |

Sporadia's flyers win nothing in a mirror because Drifters hurt flyers only and the mirror plans have
none; they are an answer to flyers, not a plan. Clockwork's plan with a Sniper Nest third (`LLN/LNRC`)
wins 17% in a mirror: Snipers are an answer to casters, and do little to Heavy front lines.

Casters only is that good in a Clockwork mirror because both its front line and its Ranged units wear
Heavy armor; casters mixed with Ranged (`CR/CRC`) beat it (*earlier*). An early Workshop is a fair choice, not a
deciding one: siege has to come within tower range (2.0 to 2.1 cells against the tower's 2.6). Mass
Ranged is strong if nobody answers it; the Strike, splash and units that reach the back row do (Animal
Kingdom's Panther, Clockwork's Sniper).

**Upgrades.** The first costs twice what the building did, the second four times (seven times the
building's price in all), for a unit worth the same per gold. Price is the only brake: upgrading the very
first building at once is allowed, and it can be punished. Against 14 plans of each faction such rushes win
9–84% on average, and each loses to some of them, mostly to siege first (`SS`, `SLS`), Ranged only or Ranged
and casters together (`node tools/openings.mjs rush`). The exception is Sporadia's caster rushes against
Clockwork (98% and 100%, see the open case above). There was a rule that asked for 5 and 8 finished
unit buildings; it is gone. *Earlier:* a Hard computer that may upgrade beats one that never does in 60% of 252
matches: 68% with Proving Grounds, 70% with Sporadia, but 43% with Clockwork.

**Legendaries** are worth much more than their price, because only one is alive at a time and the next
starts training when it dies. *Earlier:* a Hard computer that saves for one breaks even with one that never builds
it (52% of 252).

**Siege is not required, but it helps.** *Earlier:* a Hard computer that never builds siege wins 35% of 252 matches
against one that may.

**Clockwork.** Each unit was first priced like the others, against Proving Grounds with the type
table and Salvage off (`node tools/calibrate.mjs clockwork`), then cut to pay for Salvage: HP and
damage by 7–10%, casters 15–18%, siege hardly at all. An all-magic army is its counter. The Trojan Horse
is a walking trainer: *earlier,* a plan with a Horse Yard as every fourth or fifth building wins 53% against the ten
plans of each faction, the same as with a Foundry in its place (54%); plans of nothing but horses 52%.

**Sporadia.** Priced the same way with Division off, then HP and damage cut by 18% on every unit to pay
for Division, which is worth 1.2 to 1.45 times the gold.

**Animal Kingdom.** Priced the same way with Evolution off, then HP and damage cut by 5% on every unit
to pay for it: *earlier,* against Proving Grounds' ten plans its own ten win 54% without the trait, 64% with it and
49% with it and the cut (measured with an earlier Skunk; fixed plans never change their damage type, so
this is Evolution at its best). **That was the old Evolution** (15% less damage from one attack
type). Since 24 Dec it changes the armor of new animals instead, and the cut is about 7.5% (the
values of the 5% cut times 0.974, rounded). Measured with `tools/openings.mjs check`:
- With the armor change at the old 5%, Clockwork had no answer to two Skunk plans and Proving
  Grounds none to two Ranged plans. With Evolution switched off both had answers to everything, so
  the trait was the cause. Looking every 90 s or 120 s instead of 60 did not close the gaps.
- At 10% those gaps closed, but Animal Kingdom itself had no answer to two Sporadia plans and one
  Tidehunters rush.
- A plan in that tool never changes, so it cannot do what the trait asks of an enemy: switch attack
  types. The tool now also tries five plans that react (`A`: build whichever of front line, Ranged
  and caster hits the armor the enemy trains now hardest), as answers to Animal Kingdom only. At 5%
  they closed one gap of two for each of Clockwork and Proving Grounds.
- Flyers evolve like every other animal (26 Dec; for one day they never grew Heavy armor). Birds in
  Heavy armor left Tidehunters with no answer to Animal Kingdom's flyer rush: eleven of twelve
  plans won 0 of 24 matches, the best won half, and a rush of Net Throwers won 0 of 20, because
  nearly all that reaches a flyer was Pierce. The Net Thrower's attack is therefore Chaos, 36 (was
  Pierce, 26): with it Net Throwers alone (`TT/TU`, a plan added to the tool) won all 12 against
  both flyer plans.
- At 7.5%, with the reacting plans, evolving flyers and that Net Thrower, the check passes for
  Animal Kingdom's plans against all five factions, and for Tidehunters' plans against Animal
  Kingdom, Clockwork, Sporadia and Proving Grounds (26 Dec), as it does for Clockwork's, Sporadia's
  and Proving Grounds' plans against Tidehunters. Those three factions' plans against Animal
  Kingdom were last run with the flyer exception (25 Dec, all passed); without it Animal Kingdom's
  answers can only be stronger.
How the trait plays against a person who switches attack types is not measured.
The Skunk is the exception. Because clouds do not add up, a cloud alone did next to nothing to one big
unit, so the Skunk also hits; and it is worth more than its price in an open fight (about 40% more),
because at a fair price there no Animal Kingdom plan beat Clockwork's front-line rushes: its only Magic
stands in the front row. A plain ranged caster in its place beat them; Heavy or Medium armor, or a reach
of 1 cell, did not. With the Skunk as it is, every Clockwork plan and rush is beaten by some Animal
Kingdom plan (`npm run test:balance`), and its plan with Panthers is among its weaker ones (40% in a mirror): the plans it meets have a front
line as well as a back row. The
Teratorn was set by hand so that it kills an Archer in one hit; a little less damage and it is worth
far less.

**Tidehunters.** Priced the same way with Plunder off, then HP and damage cut by 8% on every unit but
the Kraken, the Net Thrower and the two casters; Plunder gives half more bounty for units killed, a
free unit for each destroyed building that trains one (added 24 Dec, after the variants below) and 15% less income
from buildings. What the measurements said (Hard computer, 160 matches against the other four
factions from both seats, `tools/batch.mjs`, noise about ±6 points; made with the first values,
before the changes below, with a copy of the files changed by hand for each line):

- The bounty share matters most: at +25% the computer won 21%, at +50% 33%, at +75% 39%. The lower
  income costs about 10 points (43% without it).
- The Black Market's price hardly matters to the computer (4, 5 or 7 times the bounty: 36%, 33%, 33%;
  no market at all: 38%). It spends a fifth of its income there. Whether 5 times is right for a
  person who buys the one unit that answers the enemy has **not been measured**; it needs play.
- Deckhands alone lose to nearly everything: Medium armor takes 175% from Normal attacks.

> **A fault in the tool.** From the commit that added the Tidehunters until 24 Dec,
> `tools/openings.mjs` skipped the plan step "upgrade the oldest building", so plans with it never
> upgraded. The game was not affected. Every plan number in this note was measured again after the
> fix, and numbers that were not are left out. The tool now stops if that step does nothing.

What it takes for every plan to have an answer (`npm run test:balance`; all 25 pairings pass but the
one case above):

- **The harpoon.** Harpooners pull the farthest enemy in reach that they can move (not Heavy armor),
  and shoot the nearest when there is none. The pull is 0.3 cells and the Master Harpooner is about
  14% weaker than its price. Best answer of Sporadia and of Animal Kingdom to upgrading the first
  Harpoon Rack at once, 20 matches a plan: with 0.4 cells and a Master 8% weaker, 70% and 35%; 0.3
  and 8%, 85% and 65%; 0.4 and 14%, 60% and 40%; 0.3 and 14%, 85% and 75%.
- **The casters are not cut by 8%.** Tidehunters have no flyer, so casters are their only Magic
  against Heavy armor. Cut, the best of some twenty build orders won a third of 24 matches against
  Clockwork's Rivet Gunners upgrading to Rail Guns; at full value, two Tide Pools and then casters
  and upgrades in turn win all 24 (half the cut: 50%).
- **The Cutthroat** attacks only the back row and buildings, deals Magic damage, and its first attack
  from hiding deals 3 times the damage: at most 69% of the HP of anything of its tier. With Normal
  damage and 5 times it killed Harpooners, Net Throwers and Slingers in one hit.
- **Siege** cannot hit closer than 1 cell, in every faction. Measured on two cases only: with and
  without it, the answers to two Sporadia rushes were the same.
- **Clockwork's Mortar Walker** hits for 96 (125 for a while). 96 is what its price buys. Whether 125
  would still leave Tidehunters without an answer was not measured again after the fix.

Tried and dropped, all before the fix and not repeated: casters in Medium armor, a Heavy front line,
a Cutthroat with more HP or damage.

Their rushes win 25 to 79% against the general answers (79%: the caster rush against Clockwork). The
computer plays them badly: 15 to 58% on Hard (29% of 160), and on Normal it beats Animal Kingdom
(63%) and loses to the rest (10 to 20%). It does not hold units back to deny bounty or choose what to
buy by what the enemy fields beyond its usual scoring. Tidehunters are meant to lose when played
without a plan, and the low win rates are accepted: this is the faction with the high skill ceiling.

**Match length,** aimed at 8–12 minutes. `node tools/batch.mjs 1 40 <level> <faction>` plays the
computer against itself:

| Both sides | Median | 10th pct | 90th pct | Inside 8–12 min |
|---|---|---|---|---|
| Proving Grounds, Easy | 12.5 min | 11.9 | 14.8 | 6 of 40 |
| Proving Grounds, Normal | 12.4 min | 11.5 | 14.5 | 11 of 40 |
| Proving Grounds, Hard | 11.8 min | 10.7 | 13.5 | 24 of 40 |
| Clockwork, Easy | 12.3 min | 11.1 | 14.2 | 15 of 40 |
| Clockwork, Normal | 12.3 min | 11.0 | 14.3 | 17 of 40 |
| Clockwork, Hard | 12.0 min | 9.9 | 15.2 | 23 of 40 |
| Sporadia, Easy | 12.2 min | 11.6 | 14.3 | 14 of 40 |
| Sporadia, Normal | 12.5 min | 11.1 | 14.6 | 15 of 40 |
| Sporadia, Hard | 11.1 min | 10.0 | 14.1 | 28 of 40 |
| Animal Kingdom, Easy | 13.1 min | 12.0 | 15.9 | 6 of 40 |
| Animal Kingdom, Normal | 13.0 min | 11.4 | 14.6 | 11 of 40 |
| Animal Kingdom, Hard | 11.9 min | 10.1 | 15.5 | 22 of 40 |
| Tidehunters, Easy | 13.9 min | 12.4 | 16.3 | 2 of 40 |
| Tidehunters, Normal | 13.7 min | 12.3 | 15.5 | 2 of 40 |
| Tidehunters, Hard | 13.1 min | 11.3 | 15.1 | 10 of 40 |

**Matches between computers run over the target:** medians are 11.1 to 13.1 minutes where they were
10.0 to 12.6 before the longer field, the towers by the buildings, the castle that does not burn and
the returning Strike. A Tidehunters mirror runs longest of all, 13.1 to 13.9 minutes: their units are
weaker for their price and neither side has a flyer. All 600 of these ended. Between different factions on Hard, 3 of 480 did not end
in 45 minutes (Clockwork against Animal Kingdom 2 of 80, Animal Kingdom against Sporadia 1); all 320
with Tidehunters ended, and
Clockwork against Sporadia has a median of 15.0 minutes from one seat. With a Strike that came back
every 5 minutes without limit it was 10 of 480; with one that never comes back, none of 120 where the
unlimited one left 7. The ones left are stand-offs: both computers at the army cap with every square
built on and gold unspent, one tower each still standing, neither army able to push. A person would
sell and rebuild; the computer does not (question 28 in `docs/open-questions.md`).

**Difficulty.** Every level buys the best-scoring thing it can and saves for it at most a set time;
the levels differ in how often they think, how much the enemy's army counts, how much chance is in
the choice and how much gold they keep back (`LEVELS` in `src/sim/opponent.js`). None gets extra
gold. `node tools/openings.mjs <level>` plays it against 12 fixed openings, all faction pairs (768
matches), and `node tools/ladder.mjs <a> <b>` against another level (80 matches):

| Level | Beats the fixed openings | Beats the level below |
|---|---|---|
| Hard | 80% | 85% |
| Normal | 66% | 88% |
| Easy | 29% | |

Hard has most trouble with a Treasure Box behind two Ranged buildings (`RRB/RUC`, 55%) and with
Ranged then casters (`RRL/RC`, 66%). Left to its scoring, it built no flyers and no Trojan Horse; a small bonus for
flyers and one horse yard once it has 8 buildings changed that at no measurable cost (*earlier:* 51% and 47% against
the version without). That was measured with the horse as it was before it became a walking trainer; the
computer still builds one yard. In a mirror match both computers see the
same things and the side that thinks first has an edge, so every comparison here plays both seats.

**Treasure Box and Strike Beacon.** *Earlier:* a Hard computer that buys one box as soon as it can, against one
that does not, wins 31% of 252 matches: the gold is missing on the field at the wrong moment, and tax
takes a share. Bought late or against someone passive it can still pay. Hard and Normal buy one only
when it earns its price back soon enough (`payback`), which for Normal is after minute 10. Several
beacons at once made matches endless (every push was wiped out), hence one extra Strike per beacon. The own Strike coming back without limit
did the same on a smaller scale, hence twice at most (Match length, above).

**Comebacks.** `node tools/comeback.mjs 1 300` (Hard against Hard, Proving Grounds) counts matches where
one side had at least 1.5 times the other's total unit HP at a checkpoint and then lost: from minute 7
48%, from minute 9 31%, from minute 12 9%. On the shorter field with a single Strike it was 19% and 9%
from minutes 7 and 9: a lead now runs away much later. The computer only answers what the enemy's buildings train, so this
measures how far the rules let a lead run between computers, not whether a person with the right counter
can turn a match.
