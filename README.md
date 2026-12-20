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
npm test             # economy rules, commands, and AI-vs-AI matches
```

Open `tests/render-smoke.html` through the server to run AI-vs-AI matches with full drawing
in the browser; the page title reports the results.

## How it plays

- **Field:** 8 × 16 cells, portrait. Your castle is at the bottom and your 8 × 4 build grid
  is above it. The lane is in the middle and the enemy is at the top. On wide screens
  the view rotates so your castle is on the left; the simulation is unchanged.
- **Taps:** tap an empty square, then tap a building once for details and again to
  build. Tap your own building to upgrade it or cancel construction. Tap anything else
  to see its stats. For the Strike, tap the button, tap your half to aim, then tap Fire.
- **Economy:** gold income is paid every 10 s. Each finished building adds a share of its
  cost to your income (2% for unit buildings, 1.8% for siege buildings) for as long as it
  stands: a destroyed building takes its income with it. Kill bounties are taxed at your
  income tax rate. Unit buildings also pay lumber equal to
  their gold cost. Treasure Boxes multiply income, and income is taxed progressively in
  25-gold bands (0%, 10% … up to 80%).
- **Combat:** damage is attack × a multiplier from the attack-vs-armor table in
  `src/rules.js`. Normal beats Medium, Pierce beats Light, Magic beats Heavy, and Siege
  beats Fortified (buildings).
- **Unit AI:** units walk to the enemy castle. They target enemy units and towers before
  other buildings, prefer the nearest target, and stay on their current target.

## Code layout

```
index.html, css/style.css   page shell and HUD
src/rules.js                all global numbers (field, economy, damage table, tuning)
src/factions/               faction data (buildings and units), registered in index.js
src/sim/game.js             deterministic simulation: step() and the player commands
src/sim/opponent.js         computer opponent; uses the same commands as a player
src/sim/economy.js          income, tax, and Treasure Box formulas
src/render/                 canvas drawing and the portrait/landscape view mapping
src/main.js                 loop, touch input, dock UI, screens
```

The simulation state is plain JSON, steps at a fixed 20 Hz, and uses a seeded RNG. Replays
and online play can build on that later.

## Tuning notes

Matches are aimed at 8–12 minutes. AI-vs-AI on Normal, seeds 1–40, with the current numbers
(`TUNE`, castle 8000 HP, 350 starting gold, +10 base income): median 13.1 minutes, 10th
percentile 7.7, 90th percentile 32, 15 of 40 inside 8–12, 1 unfinished at 45 minutes.

Castle HP barely changes this (6000 and 7000 give the same median). Long matches are
stalemates: once both grids are full and upgraded, gold has nothing left to buy. Fixing that is
a design job (castle shop items, selling and replacing buildings, the genre's spawn-timer creep)
rather than a number to tune. AI-vs-AI length is only a proxy for real play.
