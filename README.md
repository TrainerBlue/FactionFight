# Faction Fight

A mobile-first lane strategy game in the "castle fight" genre. You never control units.
You tap squares in your grid to place buildings, the buildings train units on timers, and
the units march and fight on their own. Destroy the enemy castle to win.

Status: **v1 prototype**. You play against a computer opponent. Both sides use a placeholder
faction (`src/factions/proving-grounds.js`) while the real factions are designed (see
[docs/factions.md](docs/factions.md)).

## Run it

No build step. Serve the folder and open it:

```sh
npm run serve        # python3 -m http.server 8080
# open http://localhost:8080
npm test             # rules, commands, dock tap safety, determinism, AI-vs-AI matches
npm run test:browser # the real page in Chromium and WebKit (needs Playwright and its browsers)
npm run test:smoke   # AI-vs-AI matches drawn in Chromium and WebKit; must end exactly as in Node
node tools/batch.mjs # AI-vs-AI match lengths for seeds 1-40 (the tuning notes below)
node tools/comeback.mjs 1 200 # how often the side far ahead at minute 9 / 12 still loses (AI vs AI)
node tools/ladder.mjs hard normal # how often one AI level beats another (both seats)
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
  While part of the field is off screen, a minimap at the bottom shows both armies; tap or
  drag on it to jump there. Keys: arrows scroll, + and − zoom, 0 resets the view. A drag
  never counts as a tap.
- **Taps:** tap an empty square, then tap a building once for details and again to
  build. Tap your own building to upgrade it, sell it (two taps), or cancel construction or an
  upgrade. Tap
  anything else to see its stats. For the Strike, tap the button, tap your half to aim
  (the circle can reach past the middle), then tap Fire. One Strike per match.
- **Economy:** you start with 350 gold, 125 lumber and 1 food, on +10 gold every 10 s.
  Each finished building adds a share of its cost to your income for as long as it stands
  (unit buildings 2%, siege 1.8%, Treasure Box 1.2%, tower 0.8%); a destroyed building takes
  its income with it. Unit and siege buildings, and their upgrades, also pay lumber equal to
  their gold cost. Treasure Boxes multiply income (+25% for the first, each later one 15%
  less). Income is taxed progressively in 25-gold bands (0%, 10% … up to 80%). The first
  player to finish a building gets 20 gold, the second 15.
- **Bounties:** killing a unit pays its bounty; destroying a building (even one still being
  built) pays 20% of the gold put into it, or its own bounty if it has one (Treasure Box: 100).
  Both are cut by the same share as your income tax.
- **Food:** the legendary building costs 1 food, and you have 1. Cancelling it, or losing
  it once finished, gives the food back.
- **Cancel:** cancelling construction refunds the cost times the share of the HP construction
  has added so far that is still there (the 10% a building starts with does not count);
  cancelling an upgrade refunds it in full. Towers take 20 s to build, most buildings 3–6 s,
  every upgrade 5 s. A building does not train while it is being upgraded.
- **Sell:** a finished building sells for half the gold put into it, upgrades included, and no
  lumber (genre rule). Not within 5 s of enemy damage, and not while upgrading (cancel the
  upgrade first, which refunds it in full). The enemy gets no bounty; the building's income goes
  with it, and a sold legendary gives its food back. The computer opponent does not sell.
- **Units:** the first unit comes one full timer after a building is finished. Each later timer
  is the building's base timer plus 1 s for every 125 s of match time (+4 s at 10 minutes), as
  in the genre. Army cap: 50 per side (our own limit; the genre has none). A unit counts its
  type's pop, 1 unless the type says otherwise (swarm units will be 0.5); a building whose next
  unit does not fit waits. The HUD shows your army against the cap.
- **Combat:** damage is attack × a multiplier from the attack-vs-armor table in
  `src/rules.js`, then cut by the target's armor amount: 1 / (1 + 0.06 × amount), so 6% less
  at 1 and 23% at 5. Magic ignores the armor amount; a magic resist share cuts it instead. Each
  unit's card shows both. Buildings have no amounts for now. Normal beats Medium, Pierce beats
  Light, Magic beats Heavy, and Siege beats Fortified (buildings). Splash deals 100% within about a quarter of its radius, 65%
  within about half, and 25% out to the edge. Only some attackers can hit flyers (in the placeholder
  faction: ranged units, casters, flyers and towers); each unit's card says what it can hit.
- **Unit AI:** units walk to the enemy castle. They target enemy units and towers before
  other buildings, and always the nearest enemy unit; between buildings, the current target
  counts as 0.7 cells closer, so they only switch for a clearly closer one. Everything alive at
  the start of a simulation step acts in it, so list order never decides an even fight.
- **Enemy army:** with nothing selected, the dock sums up the enemy army in one line; the Enemy
  army button breaks it down: shares of their HP by attack and armor type and flying, unit types,
  the buildings they train from, and which of your unit types the attack/armor table favours
  against that mix (type matchup only, not stats or cost). Everything goes through one visibility
  check, which shows every enemy for now; fog of war can later limit it to what you have scouted.
- **Buttons:** Speed cycles 1×, 2× and 0.5×. Menu pauses (switching tabs pauses too).
  The opponent's difficulty is chosen on the start and pause screens and remembered.

## Open questions

Everything awaiting a decision is collected in [`docs/open-questions.md`](docs/open-questions.md).

## Code layout

```
index.html, css/style.css   page shell and HUD
src/rules.js                all global numbers (field, economy, damage table, tuning)
src/factions/               faction data (buildings and units), registered in index.js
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
tools/                      AI-vs-AI measures (batch, ladder, comeback), asset audit, placeholders
src/main.js                 loop, field input, HUD, menu screens
tests/                      unit tests (node --test); tests/browser/ drives the real page
```

The simulation state is plain JSON, steps at a fixed 20 Hz, and uses a seeded RNG; a test
checks that the same seed plays out identically. Replays and online play can build on that
later (they will also need the player's commands recorded with their step).

## Tuning notes

Matches are aimed at 8–12 minutes. `node tools/batch.mjs 1 40 <level>` plays the computer
against itself on the 8 × 20 field (seeds 1–40, castle 8000 HP, 350 starting gold, +10 base
income):

| Level (both sides) | Median | 10th pct | 90th pct | Inside 8–12 min | Unfinished at 45 min |
|---|---|---|---|---|---|
| Normal | 19.5 min | 6.5 | 23.7 | 2 of 40 | 0 |
| Hard | 11.2 min | 6.8 | 21.6 | 13 of 40 | 0 |

Normal is still longer than the target. Armor amounts moved these from 19.8 and 14.4. The 50 cap
barely changed them (from 19.7 and 14.3 with a cap of 90): a side reaches 50 in about half the
games but spends only 2–3% of its time there. Selling does not change them, because the computer
never sells. The balance pass comes next and will move these numbers, so length is not being
tuned until it is in. Normal keeps 100 gold
in reserve before building, so a Normal mirror is slow; a person playing against Normal is the
case that matters, and AI-vs-AI length is only a proxy for it.

Difficulty, `node tools/ladder.mjs <a> <b>` (80 games each: seeds 1–40, each level in both seats): Hard beats Normal
78%, Normal beats Easy 85%, Hard beats Easy 96%.

Why the open middle is 9 cells: once one army was clearly bigger there was no coming back.
`node tools/comeback.mjs` (Hard vs Hard, 200 seeds) counts matches where one side had at least
1.5× the other's total unit HP at a checkpoint and then lost. From minute 9: 20% with a 5-cell
middle, 35% with 9 cells; from minute 12: 31% with both. A 13-cell middle (80 seeds) was noisy
(13% and 37%) and longer still. Earlier checkpoints say little on a long lane because the armies
have not met yet.

Armor amounts made comebacks rarer: from minute 9, 22% (was 35%); from minute 12, 27% (was 31%,
a change inside the noise of about ±4 points at these sample sizes). Setting every amount to 0
gives back 35% and 31% exactly. Giving every tier the same amounts (26%, 23%), leaving out magic
resist (21%, 21%) or letting tower shots ignore armor (26%, 25%) did not bring it back, so the
cause is not one of those. The balance pass will measure this alongside the counter matrix.
