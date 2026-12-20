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
node tools/batch.mjs # AI-vs-AI match lengths for seeds 1-40 (the tuning notes below)
npm run assets       # check image files against the catalog, rewrite docs/assets.md
npm run placeholders # redraw placeholder images (needs Playwright + Chromium)
```

Open `tests/render-smoke.html` through the server to run AI-vs-AI matches in the browser,
drawn every 20th step; the page title reports the results. `tests/sprites-compare.html` draws
one scene twice, from the drawn stand-ins and from the image files, side by side.

## Art and sound

Every image and sound is listed in `src/assets/catalog.js`; units and buildings take their
description from the `art` field in the faction file. The images in `assets/` are placeholders
generated from the same shapes the game draws when an image is missing, so the game runs with
or without them. [`docs/assets.md`](docs/assets.md) is the tracker: status of each asset, exact
pixel sizes, the team-colour mask rule, and a ready-to-use brief per asset for an image
generator or an artist. Sounds are catalogued but not played yet.

## How it plays

- **Field:** 8 × 16 cells, portrait. Your castle is at the bottom and your 8 × 4 build grid
  is above it. The lane is in the middle and the enemy is at the top. On wide screens
  the view rotates so your castle is on the left; the simulation is unchanged.
- **Taps:** tap an empty square, then tap a building once for details and again to
  build. Tap your own building to upgrade it or cancel construction or an upgrade. Tap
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
- **Units:** the first unit comes one full timer after a building is finished. Each later timer
  is the building's base timer plus 1 s for every 125 s of match time (+4 s at 10 minutes), as
  in the genre. At most 90 units per side (our own limit, for phones); buildings wait at the cap.
- **Combat:** damage is attack × a multiplier from the attack-vs-armor table in
  `src/rules.js`. Normal beats Medium, Pierce beats Light, Magic beats Heavy, and Siege
  beats Fortified (buildings). Splash deals 100% within about a quarter of its radius, 65%
  within about half, and 25% out to the edge. Only some attackers can hit flyers (in the placeholder
  faction: ranged units, casters, flyers and towers); each unit's card says what it can hit.
- **Unit AI:** units walk to the enemy castle. They target enemy units and towers before
  other buildings, and always the nearest enemy unit; between buildings, the current target
  counts as 0.7 cells closer, so they only switch for a clearly closer one. Everything alive at
  the start of a simulation step acts in it, so list order never decides an even fight.
- **Controls:** Speed cycles 1×, 2× and 0.5×. Menu pauses (switching tabs pauses too).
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
src/ui/                     dock (buttons and their tap-safety rules) and card text
src/render/                 canvas drawing and the portrait/landscape view mapping
  draw.js                   draws the match: image if loaded, else procedural.js
  sprites.js                image loading, team-colour tinting, animation frames
  procedural.js             drawn stand-ins (also used to make the placeholder images)
src/assets/catalog.js       list of every image and sound, sizes, briefs, status
assets/                     image files (placeholders for now)
tools/                      batch runner, asset audit, placeholder generator
src/main.js                 loop, field input, HUD, menu screens
tests/                      unit tests (node --test); tests/browser/ drives the real page
```

The simulation state is plain JSON, steps at a fixed 20 Hz, and uses a seeded RNG; a test
checks that the same seed plays out identically. Replays and online play can build on that
later (they will also need the player's commands recorded with their step).

## Tuning notes

Matches are aimed at 8–12 minutes. `node tools/batch.mjs 1 40 <level>` plays the computer
against itself (seeds 1–40, castle 8000 HP, 350 starting gold, +10 base income):

| Level (both sides) | Median | 10th pct | 90th pct | Inside 8–12 min | Unfinished at 45 min |
|---|---|---|---|---|---|
| Normal | 17.6 min | 6.7 | 35.4 | 1 of 40 | 1 |
| Hard | 11.2 min | 6.1 | 29.2 | 8 of 40 | 0 |

These are after the genre-rule changes of this pass (spawn timers slowing over a match, 20 s
towers, a weaker splash falloff; docs/open-questions.md C9). Before them: Normal 16.5 min
(4 of 40 inside 8–12), Hard 13.4 min (13 of 40). Matches now split more into quick breakthroughs
(a tenth end within 6–7 minutes) and long stalemates, and fewer land inside 8–12 minutes.

Normal keeps 100 gold in reserve before building (that is what makes it easier than Hard), so a
Normal mirror is slow; a person playing against Normal is the case that matters, and AI-vs-AI
length is only a proxy for it. Difficulty, measured AI vs AI over 80 games each (seeds 1–40, each
level in both seats): Hard beats Normal 81%, Normal beats Easy 78%, Hard beats Easy 96%.

Castle HP barely changed match length when tested before the difficulty rework (6000 and 7000 HP
both gave the same median as 8000): once one side breaks through, the castle falls quickly. Long matches are
stalemates: once both grids are full and upgraded, gold has nothing left to buy. Fixing that is
a design job (the genre's answers are selling buildings and a castle shop; its slowing spawn
timers are now in and do not end stalemates by themselves) rather than a number to tune. AI-vs-AI length is only a proxy for real play.
