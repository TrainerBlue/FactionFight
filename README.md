# Faction Fight

A mobile-first lane strategy game in the "castle fight" genre. You never control units.
You tap squares in your grid to place buildings, the buildings train units on timers, and
the units march and fight on their own. Destroy the enemy castle to win.

Status: **v1 prototype**. You play against a computer opponent. Pick both sides'
factions in the menu: **Clockwork**, the first real one, or **Proving Grounds**, a plain stand-in
until the others are built (see [docs/factions.md](docs/factions.md)).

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
- **Taps:** tap an empty square, then tap a building once for details and again to
  build. Tap your own building to upgrade it, sell it (two taps), or cancel construction or an
  upgrade. Tap
  anything else to see its stats. For the Strike, tap the button, tap your half to aim
  (the circle can reach past the middle), then tap Fire. One Strike per match.
- **Economy:** you start with 350 gold and 1 food, on +10 gold every 10 s.
  Each finished building adds a share of its cost to your income for as long as it stands
  (unit buildings 2%, siege 1.8%, Treasure Box none); a destroyed building takes
  its income with it. Gold is the only building resource (the genre also has lumber). Treasure
  Boxes multiply income (+125% for the first, each later one 15% less), cost 600 gold, and need 3
  finished unit buildings standing. Income is taxed progressively in 25-gold bands (0%, 10% … up to 80%). The first
  player to finish a building gets 20 gold, the second 15.
- **Bounties:** killing a unit pays its bounty; destroying a building (even one still being
  built) pays 20% of the gold put into it, or its own bounty if it has one (Treasure Box: 100).
  Both are cut by the same share as your income tax.
- **Food:** the legendary building costs 1 food, and you have 1. Cancelling, selling or losing
  it (finished or not) gives the food back.
- **Cancel:** cancelling construction refunds the cost times the share of the HP construction
  has added so far that is still there (the 10% a building starts with does not count);
  cancelling an upgrade refunds it in full. Buildings take 3–6 s to build,
  every upgrade 5 s. A building does not train while it is being upgraded.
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
  type's pop, 1 unless the type says otherwise (cheap, weak units can count for less); a building whose next unit does not fit waits. The HUD shows your army against the cap.
- **Combat:** damage is attack × a multiplier from the attack-vs-armor table in
  `src/rules.js`, then cut by the target's armor amount: 1 / (1 + 0.06 × amount), so 6% less
  at 1 and 23% at 5. Magic ignores the armor amount; a magic resist share cuts it instead. Each
  unit's card shows both. Buildings have no amounts for now. Normal beats Medium, Pierce beats
  Light, Magic beats Heavy, and Siege beats Fortified (buildings). Splash deals 100% within
  about a quarter of its radius, 65% within about half, and 25% out to the edge. Only some
  attackers can hit flyers (ranged units, casters, flyers and
  towers); each unit's card says what it can hit.
- **Unit AI:** units walk to the enemy castle. They target enemy units and towers before
  other buildings, and always the nearest enemy unit; between buildings, the current target
  counts as 0.7 cells closer, so they only switch for a clearly closer one. Everything alive at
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
tools/                      AI-vs-AI measures (batch, ladder, comeback), balance (battle.js,
                            matrix, calibrate), asset audit, placeholders
src/main.js                 loop, field input, HUD, menu screens
tests/                      unit tests (node --test); tests/browser/ drives the real page
```

The simulation state is plain JSON, steps at a fixed 20 Hz, and uses a seeded RNG; a test
checks that the same seed plays out identically. Replays and online play can build on that
later (they will also need the player's commands recorded with their step).

## Tuning notes

**Balance.** Units are balanced by value per gold (docs/factions.md, "Keeping it balanced").
`tests/balance.test.js` fights armies at equal gold in the real simulation (`tools/battle.js`)
and checks that, with the type table switched off, every unit is worth its price; that each
counter wins at equal gold and against 1.5 times the gold, but not 3 times; that an upgraded unit
is worth about as much per gold as the one it replaces; and that no unit type beats all the
others. `node tools/matrix.mjs` prints the full table, and `--blind` prints it with the type
table off. `node tools/calibrate.mjs` suggests HP and damage for each unit; the placeholder
faction's stats come from it (Soldier and Veteran went down, the ranged units, casters and the
flyer went up). The countered army needs 1.6–2.1 times the gold to break even (Ranged against
flyers: 1.35 times). Limit: these battles are whole armies meeting at once; in a match units also
arrive a few at a time.

**Clockwork.** Each unit was first priced like the others, against Proving Grounds with the type
table and Salvage off (`node tools/calibrate.mjs clockwork`), then all of them were cut (HP by about
14%, damage by 8%) until matches came out about even: before the cut it won
64% on Hard and 82% on Normal, and 55% and 60% with Salvage off (80 matches each). Computer against computer,
Clockwork against Proving Grounds, 240 matches per level from both seats (noise about ±3 points):
it wins 43% on Hard, 52% on Normal, 49% on Easy. Without Salvage it wins 13 points less on Hard
(120 matches). Salvage heals about 8% of the HP Clockwork trains. An all-magic army is its counter,
but a mix of Rivet Gunners, Spark Coils and Gyrocopters beats one at equal gold.

| Clockwork on both sides | Median | 10th pct | 90th pct | Inside 8–12 min | Under 8 | Under 6 |
|---|---|---|---|---|---|---|
| Normal | 12.2 min | 10.2 | 14.0 | 53 of 120 | 0 | 0 |
| Hard | 11.2 min | 6.0 | 13.2 | 61 of 120 | 23 | 12 |

So it lands in 8–12 minutes more often than Proving Grounds (below), but on Hard also ends very
early more often.

**Match length,** aimed at 8–12 minutes. `node tools/batch.mjs 1 120 <level>` plays the computer
against itself with Proving Grounds on the 8 × 20 field (castle 8000 HP, buildings at the genre's HP, 350 starting
gold, +10 base income):

| Level (both sides) | Median | 10th pct | 90th pct | Inside 8–12 min | Unfinished at 45 min |
|---|---|---|---|---|---|
| Easy | 14.0 min | 12.4 | 16.6 | 4 of 120 | 0 |
| Normal | 13.8 min | 11.9 | 15.7 | 17 of 120 | 0 |
| Hard | 12.9 min | 7.0 | 14.5 | 23 of 120 | 0 |

So the towers and the burning end the very long matches, but most computer matches still finish
after 12 minutes. Quick wins: before there were fixed towers, 17 of 120 Normal and 19 of 120 Hard
matches ended under 8 minutes; now 0 and 18 (under 6 minutes: 2 and 6 before, 0 and 2 now). Much
stronger towers (4500 HP, 60 damage, inner tower further forward) cut the Hard ones only to 13.
Over seeds 1–40 the medians are Normal 13.3 and Hard 13.0. Without the burning they are 16.2 and
14.6; with buildings at 1.5 times the genre's HP, 13.5 and 13.2; with a castle of 5000 HP instead of
8000, the same.
Normal keeps 100 gold in reserve before building, so a Normal mirror is slow; a person playing
against Normal is the case that matters, and AI-vs-AI length is only a proxy for it. Neither the
50 cap (a side spends about 0.4% of its time there: `atCap` in the batch summary) nor selling
(the computer never sells) changes these.

**Difficulty,** `node tools/ladder.mjs <a> <b>` (80 games each: seeds 1–40, each level in both
seats): Hard beats Normal 93%, Normal beats Easy 90%, Hard beats Easy 100%.

**Siege is not required.** A Hard computer that never builds siege wins 41% of 80 matches against
one that may.

**Treasure Box price.** A Hard computer that buys one box against one that never does, 80 matches
per setting from both seats (noise about ±6 points), at 600 gold:

| First box adds | as soon as it unlocks (3 unit buildings) | after 6 |
|---|---|---|
| +100% | 38% | |
| +125% (used) | 48% | 35% |
| +150% | 54% | |

The computer buys one as soon as it unlocks.

**Comebacks.** `node tools/comeback.mjs 1 200` (Hard vs Hard) counts matches where one side had
at least 1.5 times the other's total unit HP at a checkpoint and then lost; the noise is about ±4
points. From minute 9: 26%, from minute 12: 8%. History: the open middle went from 5 to 9 cells
because it raised the minute-9 figure from 20% to 35%; armor amounts brought it down to 22%
(none of the variants tried brought it back); the balance pass, building HP and later fixes
left it about there. From minute 12 it is low because the burning is over and the match is ending.
The computer only partly adapts its army to the enemy's (it weighs new trainers by the type
table), so this measures how far the rules let a lead run, not whether a person who answers with
the right counter can turn a match: the counter matrix above is the measure of that.
