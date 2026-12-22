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
node tools/openings.mjs # fixed build orders against each other (add a faction), or against a computer level (hard)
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
  own colour. Holding a build or upgrade button (or a right click) opens its full details. Tap your own building to upgrade it, sell it (two taps), or cancel construction or an
  upgrade. Tap
  anything else to see its stats. For the Strike, tap the button, tap your half to aim
  (the circle can reach past the middle), then tap Fire. One Strike per match, and one more from a
  Strike Beacon.
- **Economy:** you start with 350 gold and 1 food, on +10 gold every 10 s.
  Each finished building adds a share of its cost to your income for as long as it stands
  (unit buildings 2%, siege 1.8%, Treasure Box none); a destroyed building takes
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

**Balance.** Units are balanced by value per gold (docs/factions.md, "Keeping it balanced").
`tests/balance.test.js` fights armies at equal gold in the real simulation (`tools/battle.js`)
and checks that, with the type table switched off, every unit is worth its price; that each
counter wins at equal gold and against 1.25 times the gold, but not 3 times; that an upgraded unit
is worth about as much per gold as the one it replaces; and that no unit type beats all the
others. `node tools/matrix.mjs` prints the full table, and `--blind` prints it with the type
table off. `node tools/calibrate.mjs` suggests HP and damage for each unit; the placeholder
faction's stats come from it. The countered army needs 1.4–2.3 times the gold to break even (Ranged
against flyers: 1.2–1.3 times).

These battles are whole armies meeting at once. In a match units arrive a few at a time and towers
shoot, which favours those that fight from behind: at even prices, opening with Ranged alone beat
every other opening, the front line that counters it included. So on top of its even price a
front-line unit gets 15% more HP and damage and a ranged unit 10% less (`MATCH_SHIFT` in
`tools/battle.js`).

**Openings.** `node tools/openings.mjs` plays fixed build orders against each other. Siege used to
outrange the towers (3.0 cells against 2.6), so whoever had a Workshop first took both of them for
free: "Workshop first" won about 90% against the other openings. Siege now has to come within tower
range (2.0; Clockwork 2.1 and 2.3). Average win rate against the other openings (4 matches per
pair, so ±10 points or more):

| Opening | Proving Grounds | Clockwork |
|---|---|---|
| Ranged only | 86% | 81% |
| Casters only | 44% | 86% |
| Ranged, then casters | 67% | 72% |
| Front line, Ranged and casters | 61% | 56% |
| Second building is siege, then everything | 58% | 61% |
| Flyers with a front line | 50% | 33% |
| Front line only | 25% | 14% |
| Front line and siege only | 17% | 25% |

So siege is worth having but no longer decides the match, and most of the best openings have none.
Mass Ranged is now the strongest blind opening. For Proving Grounds, mass front line beats it every
time, though it loses to nearly everything else.

**Clockwork.** Each unit was first priced like the others, against Proving Grounds with the type
table and Salvage off (`node tools/calibrate.mjs clockwork`), then cut to pay for Salvage: HP and damage by
7–10%, casters 15–18%, siege hardly at all.
Computer against computer, Clockwork against Proving Grounds, 240 matches per level from both seats
(noise about ±3 points): it wins 55% on Hard, 74% on Normal, 43% on Easy. Hard is the reference,
because there both sides choose their army well. The Normal figure is out of line: no single unit
explains it, and cutting everything by 4% did not change it. Without Salvage it wins 18% on Hard
(120 matches), so the faction leans on its trait. An all-magic army is its counter; a mix of Rivet
Gunners, Spark Coils and Gyrocopters about holds against one at equal gold.

**Match length,** aimed at 8–12 minutes. `node tools/batch.mjs 1 120 <level> <faction>` plays the
computer against itself:

| Both sides | Median | 10th pct | 90th pct | Inside 8–12 min | Under 8 min |
|---|---|---|---|---|---|
| Proving Grounds, Easy | 11.1 min | 10.1 | 12.8 | 94 of 120 | 0 |
| Proving Grounds, Normal | 11.0 min | 10.0 | 12.2 | 103 of 120 | 0 |
| Proving Grounds, Hard | 11.3 min | 10.0 | 13.9 | 82 of 120 | 0 |
| Clockwork, Normal | 10.6 min | 9.8 | 12.6 | 98 of 120 | 0 |
| Clockwork, Hard | 11.0 min | 9.3 | 14.4 | 76 of 120 | 0 |

Before siege had to come within tower range and the computer learned to spend, 17 to 23 of 120
Proving Grounds matches landed in 8–12 minutes on Normal and Hard, and 18 on Hard ended under 8.

**Difficulty.** Every level buys the best-scoring thing it can and saves for it at most a set time;
the levels differ in how often they think, how much the enemy's army counts, how much chance is in
the choice and how much gold they keep back (`LEVELS` in `src/sim/opponent.js`). None gets extra
gold. `node tools/openings.mjs <level>` plays it against 12 fixed openings, all faction pairs (192
matches), and `node tools/ladder.mjs <a> <b>` against another level (80 matches):

| Level | Beats the fixed openings | Beats the level below |
|---|---|---|
| Hard | 92% | 99% |
| Normal | 68% | 94% |
| Easy | 19% | |

The Hard before this version beat the fixed openings 23% of the time and lost all of 64 matches to
the new one; it held about 200 gold on average in minutes 1–8, the new one about 100. Hard has most
trouble with Ranged and an early Treasure Box (63%) and with siege as the second building (75%).

**Siege is not required.** A Hard computer that never builds siege wins 39% of 80 matches against
one that may.

**Treasure Box and Strike Beacon.** A Hard computer with the building against one without, 80–96
matches (noise about ±6 points): one box as soon as it unlocks 45%, two or three 40%; never
buying one is the stronger play for it, so Hard only buys one that earns its 600 gold back within 2
minutes, which hardly ever happens; Normal buys them. A bigger bonus (+125%, +150%)
does not change that: the gold is missing on the field at the wrong moment, and tax takes a share.
A Strike Beacon comes out even (49%) at 400 gold, and at 300 and 500 too. Several beacons at once
made matches endless (every push was wiped out), hence one extra Strike per match.

**Comebacks.** `node tools/comeback.mjs 1 200` (Hard vs Hard) counts matches where one side had
at least 1.5 times the other's total unit HP at a checkpoint and then lost; the noise is about ±4
points. From minute 9: 20%, from minute 12: 0% of 44; from minute 7: 28%. It was 26% at minute 9
before units kept their targets and the computer spent its gold. The field, armor amounts and the
balance pass all moved this figure before (20% with a middle of 5 cells, 35% with 9).
From minute 12 it is low because the burning is over and the match is ending. The computer only
partly adapts its army to the enemy's, so this measures how far the rules let a lead run, not
whether a person who answers with the right counter can turn a match: the counter matrix above is
the measure of that.
