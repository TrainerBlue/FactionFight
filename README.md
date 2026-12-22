# Faction Fight

A mobile-first lane strategy game in the "castle fight" genre. You never control units.
You tap squares in your grid to place buildings, the buildings train units on timers, and
the units march and fight on their own. Destroy the enemy castle to win.

Status: **v1 prototype**. You play against a computer opponent. The menu lets you choose your
faction, the enemy's and the computer's level: **Clockwork** and **Sporadia**, the first two
real factions, or **Proving Grounds**, a plain stand-in until the others are built (see
[docs/factions.md](docs/factions.md)). Both sides may take the same one.

## Run it

No build step. Serve the folder and open it:

```sh
npm run serve        # python3 -m http.server 8080
# open http://localhost:8080
npm test             # rules, commands, mechanics, dock tap safety, determinism, balance, assets, AI-vs-AI matches
npm run test:browser # the real page in Chromium and WebKit (needs Playwright and its browsers)
npm run test:smoke   # AI-vs-AI matches drawn in Chromium and WebKit; must end exactly as in Node
node tools/batch.mjs # AI-vs-AI match lengths for seeds 1-40 (the tuning notes below; any two factions)
node tools/comeback.mjs 1 200 # how often the side far ahead at minute 9 / 12 still loses (AI vs AI)
node tools/ladder.mjs hard normal # how often one AI level beats another (both seats)
node tools/openings.mjs # fixed build orders against each other: one faction, two, upgrade rushes (tech) or a computer level (hard)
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
description from the `art` field in the faction file. The images in `assets/` are placeholders
generated from the same shapes the game draws when an image is missing, so the game runs with
or without them. [`docs/assets.md`](docs/assets.md) is the tracker: status of each asset, exact
pixel sizes, the team-colour mask rule, and a ready-to-use brief per asset for an image
generator or an artist. Sounds are catalogued but not played yet.

## How it plays

- **Field:** 8 × 20 cells, played in landscape only. Your castle is on the left with your
  8 × 4 build grid in front of it, then 9 cells of open lane, then the enemy's grid and castle
  on the right. A screen taller than wide shows "turn your device sideways" and pauses.
- **Camera:** the match opens showing the whole field if its squares are at least 44 px,
  otherwise zoomed to fit the field's height (squares up to 44 px) and scrolled to your side.
  Drag to scroll, pinch or mouse wheel to zoom (Shift + wheel or a sideways swipe scrolls).
  While part of the field is off screen, a minimap at the bottom right shows both armies; tap or
  drag on it to jump there. Keys: arrows scroll, + and − zoom, 0 resets the view. A drag
  never counts as a tap.
- **Taps:** tap an empty square, then tap a building twice to build it. Each button shows the attack
  type (dot) and armor type (shield) of what it trains; an attack is strong against shields of its
  own colour. Holding a build or upgrade button (or a right click) opens its full details. Tap your
  own building to upgrade it, sell it (two taps), or cancel construction or an upgrade. Tap
  anything else to see its stats. For the Strike, tap the button, tap your half to aim
  (the circle can reach past the middle), then tap Fire. One Strike per match, and one more from a
  Strike Beacon.
- **Economy:** you start with 350 gold and 1 food, on +10 gold every 10 s.
  Each finished building adds a share of its cost to your income for as long as it stands
  (unit buildings 2%, siege 1.8%, support 1.2%, Treasure Box none); a destroyed building takes
  its income with it. Gold is the only building resource (the genre also has lumber). Treasure
  Boxes multiply income (+100% for the first, each later one 15% less), cost 600 gold, and need 3
  finished unit buildings standing. Income is taxed progressively in 25-gold bands (0%, 10% … up to 80%). The first
  player to finish a building gets 20 gold, the second 15.
- **Strike Beacon:** 400 gold, gives one extra Strike per match. Your own Strike is used first; the
  beacon burns out when its Strike is fired. Destroyed before that, the Strike is lost, but it can
  be built again. One at a time.
- **Bounties:** killing a unit pays its bounty; destroying a building (even one still being
  built) pays 20% of the gold put into it, or its own bounty if it has one (Treasure Box: 100).
  Both are cut by the same share as your income tax.
- **Food:** the legendary building costs 1 food, and you have 1. Cancelling, selling or losing
  it (finished or not) gives the food back. It trains one unit at a time: the timer for the next one
  starts when that one dies.
- **Cancel:** cancelling construction refunds the cost times the share of the HP construction
  has added so far that is still there (the 10% a building starts with does not count);
  cancelling an upgrade refunds it in full. Buildings take 3–6 s to build,
  every upgrade 5 s. A building does not train while it is being upgraded; it carries on after, at
  the same share of its timer.
- **Upgrades:** need finished unit buildings standing: 5 for tier 2, 8 for tier 3. They cost twice and
  four times what the building did.
- **Sell:** a finished building sells for half the gold put into it, upgrades included (genre
  rule). Not within 5 s of enemy damage, and not while upgrading (cancel the
  upgrade first, which refunds it in full). The enemy gets no bounty; the building's income goes
  with it, and a sold legendary gives its food back. The computer opponent does not sell.
- **Towers:** two per side stand there from the start, one 2 cells back from the middle line,
  one as the last resort one row in front of the castle, on the two middle squares of the build
  grid's third row (yours to build on once it falls). Nobody builds, sells or rebuilds them, and they pay no
  bounty. 2200 HP, Pierce 45 a second at range 2.6, ground and air.
- **Burning:** from minute 8 every finished building, tower and castle loses health, on the pace of
  full to 10% in 2 minutes, and stops at 10%. The castle does not regenerate while it burns.
- **Units:** the first unit comes one full timer after a building is finished. Each later timer
  is the building's base timer plus 1 s for every 125 s of match time (+4 s at 10 minutes), as
  in the genre. Army cap: 50 per side (our own limit; the genre has none). A unit counts its
  type's pop, 1 unless the type says otherwise (cheap, weak units can count for less); a building
  whose next unit does not fit waits. The HUD shows your army against the cap.
- **Combat:** damage is attack × a multiplier from the attack-vs-armor table in
  `src/rules.js`, then cut by the target's armor amount: 1 / (1 + 0.06 × amount), so 6% less
  at 1 and 23% at 5. Magic ignores the armor amount; a magic resist share cuts it instead. Each
  unit's card shows both. Buildings have no amounts for now. Normal beats Medium, Pierce beats
  Light, Magic beats Heavy. Siege does full damage to buildings,
  towers and castles (Fortified), where the others do 40–50%, and half damage to every unit. Splash deals 100% within
  about a quarter of its radius, 65% within about half, and 25% out to the edge. Only some
  attackers can hit flyers (ranged units, casters, flyers and
  towers); each unit's card says what it can hit.
- **Unit AI:** units walk to the enemy castle. A unit without a
  target takes the nearest one within 3.2 cells, enemy units and towers before other buildings, and
  keeps it until it dies, also when something nearer turns up. It lets go early only of a target
  that gets farther than 5.2 cells, hides, or is too close for its minimum range. (The genre
  switches to the nearest all the time.) Everything alive at
  the start of a simulation step acts in it, so list order never decides an even fight. The
  engine also has general mechanics that factions will dress up in their own way: hiding
  (invisibility, burrowing) and detection, extra targets (splash, chain, line), shoves (pull,
  knockback), leaps, target preferences and minimum range (docs/factions.md, "Mechanics"), and
  units that let others out when they fall or blow themselves up.
- **Enemy army:** with nothing selected, the dock sums up the enemy army in one line; the Enemy
  army button breaks it down: shares of their HP by attack and armor type and flying, unit types,
  the buildings they train from, and which of your unit types the attack/armor table favours
  against that mix (type matchup only, not stats or cost). Everything goes through one visibility
  check, which shows every enemy except hidden ones (`hide`, and not detected); the computer
  opponent goes through it too. Fog of war can later limit it to what you have scouted.
- **Buttons:** Speed cycles 1×, 2× and 0.5×. Menu pauses (switching tabs pauses too).
  The opponent's difficulty is chosen on the start and pause screens and remembered.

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
src/sim/intel.js            what a side can see of the enemy army (summary, type matchups)
src/ui/                     dock (buttons and their tap-safety rules), card text, field
                            input (tap vs drag vs pinch, wheel, minimap)
src/render/                 canvas drawing
  view.js                   camera: world to screen, pan, zoom, limits
  minimap.js                minimap position, hit test and drawing
  draw.js                   draws the match: image if loaded, else procedural.js
  sprites.js                image loading, team-colour tinting, animation frames
  procedural.js             drawn stand-ins (also used to make the placeholder images)
src/assets/catalog.js       list of every image and sound, sizes, briefs, status
assets/                     image files (placeholders for now)
tools/                      AI-vs-AI measures (batch, ladder, comeback, openings), balance (battle.js,
                            matrix, calibrate), asset audit, placeholders
src/main.js                 loop, field input, HUD, menu screens
tests/                      unit tests (node --test); tests/browser/ drives the real page
```

The simulation state is plain JSON, steps at a fixed 20 Hz, and uses a seeded RNG; a test
checks that the same seed plays out identically. Replays and online play can build on that
later (they will also need the player's commands recorded with their step).

## Tuning notes

Every figure here is from the rules and stats as they are now, and says which tool prints it. Each
match-based percentage carries noise: about ±10 points or more for the openings table, ±3 to 6
elsewhere.

**Balance.** Units are balanced by value per gold (docs/factions.md, "Keeping it balanced").
`tests/balance.test.js` fights armies at equal gold in the real simulation (`tools/battle.js`)
and checks that, with the type table switched off, every unit is worth its price; that each
counter wins at equal gold and against 1.25 times the gold, but not 3 times; that an upgraded unit
is worth about as much per gold as the one it replaces; that a legendary is worth clearly more; and
that no other unit type beats all the rest. `node tools/matrix.mjs` prints the full table, and `--blind` prints it with the type
table off. `node tools/calibrate.mjs` suggests HP and damage for each unit. The countered army needs
1.4–2.3 times the gold to break even (Ranged against flyers: 1.2–1.3 times).

Those battles are whole armies meeting at once. In a match units arrive a few at a time and towers
shoot, so three groups get a factor on top of their even price (`MATCH_SHIFT` in `tools/battle.js`):

- Front line: 15% more HP and damage. Ranged: 10% less. At even prices, opening with Ranged alone
  beat every other opening, the front line that counters it included.
- Siege: 45% more damage (its bombers too), because it does only half to units. Without that, not
  building siege at all was the better play, and Hard matches ran past 12 minutes.

**What balanced means.** Not a 50% win rate. A faction is balanced if it can win by playing to its
strengths and to the other's weaknesses, and if nothing it does beats everything the other can do.
`node tools/openings.mjs clockwork proving` checks that with ten fixed build orders for each side:
no plan of either faction goes unbeaten, and every plan beats something. The best Clockwork
plan (Ranged only) wins 80%, the best Proving Grounds plan (Ranged, then casters) 70%. Computer
against computer Clockwork wins 57% on Normal, 47% on Easy (60 matches each) and 33% on Hard (80): the
computer does not play to its strengths, so read that as a fact about the computer.

The same check for Sporadia: no plan goes unbeaten on either side and every plan beats something, against
both. Its best plans win 88% against Proving Grounds (front line, Ranged and casters, then upgrades) and
80% against Clockwork (casters only, or Ranged with casters). The best answers to it are Ranged only: 70%
for Proving Grounds, 93% for Clockwork. That last one looked too strong, but a front line, siege and
casters together (`LSC/SCL`) beats it every time. Averaged over all plans Sporadia wins 63% and 55%.
Computer against computer on Hard it wins 68% and 70% (40 matches each).

**Openings.** `node tools/openings.mjs [faction]` plays fixed build orders, which do not react to the
enemy, against each other. Average win rate against the other nine:

| Opening | Proving Grounds | Clockwork | Sporadia |
|---|---|---|---|
| Ranged only | 72% | 67% | 75% |
| Casters only | 56% | 89% | 22% |
| Ranged, then casters | 69% | 75% | 64% |
| Front line, Ranged and casters | 58% | 61% | 39% |
| Second building is siege, then everything | 56% | 58% | 75% |
| Flyers with a front line | 53% | 28% | 64% |
| Siege and front line only | 33% | 39% | 50% |
| Front line only | 19% | 8% | 17% |

An early Workshop is a fair choice, not a deciding one: siege has to come within tower range (2.0 to
2.3 cells against the tower's 2.6). Mass Ranged is strong if nobody answers it; the Strike, splash and
units that reach the back row do (no faction built so far has the last).

**Upgrades.** The first costs twice what the building did, the second four times (seven times the
building's price in all), for a unit worth the same per gold. Price alone does not stop a rush: early
fights are a few units at a time, where one strong unit beats several weak ones, and the towers cover
a player with almost no army. With those prices and nothing else, upgrading the very first building at
once won 45–98% of matches for Proving Grounds and 43–100% for Clockwork, tier 3 included (73%). Making
upgraded units weak enough to stop that made upgrades pointless later. Hence the count: 5 finished
unit buildings for tier 2, 8 for tier 3. In fixed plans that go for them as fast as they can, tier 2
comes at about minute 4 and tier 3 at about minute 8, and going straight for tier 3 wins 15%
(`node tools/openings.mjs tech`). In a normal match upgrades pay: a Hard computer that may upgrade
beats one that never does in 70% (Proving Grounds) and 55% (Clockwork) of 40 matches each.

**Legendaries** are worth much more than their price, because only one is alive at a time and the next
starts training when it dies. A Hard computer that saves for one early wins 71% (Champion) and 54%
(Engine, dearer) of 24 matches against one that never builds it. Without the raise it was 33% and 42%.

**Siege is not required.** A Hard computer that never builds siege wins 57 of 120 matches against
one that may.

**Clockwork.** Each unit was first priced like the others, against Proving Grounds with the type
table and Salvage off (`node tools/calibrate.mjs clockwork`), then cut to pay for Salvage: HP and
damage by 7–10%, casters 15–18%, siege hardly at all. An all-magic army is its counter.

**Sporadia.** Priced the same way with Division off, then HP and damage cut by 18% on every unit to pay
for Division, which is worth 1.2 to 1.45 times the gold. At a cut of 13% computer Sporadia won 75% of
its Hard matches, at 5% 94%. A Hard computer that may upgrade beats one that never does in 69% of 32
matches; with the legendary it is even (50%), because matches mostly end before it can pay for one.

**Match length,** aimed at 8–12 minutes. `node tools/batch.mjs 1 80 <level> <faction>` plays the
computer against itself (60 or 80 seeds here):

| Both sides | Median | 10th pct | 90th pct | Inside 8–12 min | Under 8 min |
|---|---|---|---|---|---|
| Proving Grounds, Easy | 11.1 min | 10.4 | 12.7 | 49 of 60 | 0 |
| Proving Grounds, Normal | 11.4 min | 10.1 | 12.8 | 42 of 60 | 0 |
| Proving Grounds, Hard | 11.0 min | 10.0 | 13.3 | 61 of 80 | 0 |
| Clockwork, Normal | 11.3 min | 10.3 | 12.9 | 48 of 60 | 0 |
| Clockwork, Hard | 10.3 min | 9.4 | 12.1 | 69 of 80 | 0 |
| Sporadia, Easy | 11.7 min | 10.4 | 13.7 | 24 of 40 | 0 |
| Sporadia, Normal | 12.5 min | 10.9 | 14.9 | 15 of 40 | 0 |
| Sporadia, Hard | 10.0 min | 9.2 | 12.7 | 32 of 40 | 0 |

Sporadia against itself on Normal runs over the target. Stronger siege (tried: 15 and 23% more) does not
shorten it. Against Clockwork on Normal it is 10.9 and 12.6 minutes, by seat (8 matches each).

**Difficulty.** Every level buys the best-scoring thing it can and saves for it at most a set time;
the levels differ in how often they think, how much the enemy's army counts, how much chance is in
the choice and how much gold they keep back (`LEVELS` in `src/sim/opponent.js`). None gets extra
gold. `node tools/openings.mjs <level>` plays it against 12 fixed openings, all faction pairs (432
matches), and `node tools/ladder.mjs <a> <b>` against another level (50 matches):

| Level | Beats the fixed openings | Beats the level below |
|---|---|---|
| Hard | 83% | 94% |
| Normal | 57% | 92% |
| Easy | 13% | |

Hard has most trouble with openings that mix siege, casters or a Treasure Box into a front line and
Ranged (50–75%). It beats Ranged alone every time, and seldom goes to tier 3. Before it can see anything it always opens with siege, and a second Hard computer
answers that with casters and usually loses: in a Clockwork mirror the side that thinks first wins 76
of 80. That is the computer's habit, not a rule that favours a side (swap who thinks first and the
advantage swaps too), so every comparison here plays both seats.

**Treasure Box and Strike Beacon.** A Hard computer that buys one box as soon as it can, against one
that does not, wins 14 of 60 matches with Proving Grounds and 4 of 60 with Clockwork: the gold is
missing on the field at the wrong moment, and tax takes a share. Bought late or against someone
passive it can still pay. Hard and Normal buy one only when it earns its price back soon enough
(`payback`), which for Normal is after minute 10. A Strike Beacon came out even (51%, before upgrades
became dearer). Several beacons at once made matches endless (every push was wiped out), hence one
extra Strike per match.

**Comebacks.** `node tools/comeback.mjs 1 200` (Hard vs Hard, Proving Grounds) counts matches where
one side had at least 1.5 times the other's total unit HP at a checkpoint and then lost: from minute
7 42%, from minute 9 23%, from minute 12 5% (2 of 42; by then the burning is over and the match is
ending). The computer only answers the army it sees, so this measures how far the rules let a lead
run, not whether a person with the right counter can turn a match: the counter matrix above is the
measure of that.
