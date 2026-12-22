# Decisions and open questions

Everything that needs your call, in one place, so it can be reviewed in one go. Open items come
first. Each says what the game does **now** (the default if you say nothing), the options, and my
lean where I have one. Answer by number (for example "A1: no shop, B3: yes").

When an item is answered it moves to **Decided** at the bottom; the old wording stays in git
history, not here.

## Open

### A. Game design

1. **Castle shop.** Selling buildings is in. The genre also has a
   team shop of 9 items: damage and speed auras, a repair aura, a lightning orb, extra food for
   1500 gold, and others. Now: no shop. Add one in v1, later, or never?
2. **Regeneration and damage ranges.** The genre gives units 0.5–3 HP/s regeneration and rolls
   each hit's damage in a range; we have neither. *Lean: neither in v1. Damage ranges add noise to
   the balance test without adding a decision for the player; regeneration can be a faction
   trait instead.*
3. **Match format:** rounds (the genre defaulted to 2), a faction draft, buying more food. Now:
   one match, nothing to pick, 1 food. Which of these for v1?
4. **Units walk through buildings.** Now: no collision with buildings. In the genre buildings
   block movement, so placement shapes the lane, and a player can even wall in ("cage") their own
   units (allowed by default there; a lobby option turns it off). Fine for v1, or must units path
   around buildings? If yes: walls allowed or not?

### B. Factions (details in docs/factions.md)

1. Should T3 upgrades need a "tech" building first? Clearer tech progression; the genre did not do
   it.
2. **Costs:** Clockwork's are set (T3 upgrade 260, support 150, legendary 600 gold and 1 food); open is
   whether a legendary is a trainer, a
   building with an effect, or an upgrade (in the genre it can be an upgrade that costs food).
3. **Pop by worth?** Each unit type sets its own pop. If pop follows a unit's price (half the
   value per spawn, half the pop), the cap limits every army to about the same gold's worth,
   cheap units or not. If cheap units count for less than their price, a capped army of them holds
   more value than a capped heavy army: an edge only late in long matches (computer sides spend about
   0.4% of their time at the cap). Proposal: pop follows price, rounded to halves, unless a faction is
   meant to win at the cap.
4. **Building kinds beyond trainers:** Support is in (Clockwork's Scrapyard, 1.2% income as in the
   genre). The genre's "Killing" kind (attacks the enemy base, 0.9% income): in v1 or not?
5. **Tide hunters** (faction 4, see Decided): do units they buy bring their faction's trait? You have
   no lean; mine is no, it is simpler and easier to balance. The final name is open too.
6. **Faction 5:** theme. Two older ideas are in docs/factions.md.

### C. Choices I made (review or override)

1. **Starting numbers:** castle 8000 HP, 350 starting gold, +10 base income (genre: 5000, 250, 5).
   Castle HP does not change the median match length (5000 or 8000). Keep 8000, or go back to the
   genre's 5000?
   Computer matches now last 11 minutes in the middle, and none of 600 ended before 8 (README).
2. **The Treasure Box only multiplies income** (+100% for the first, your call), with no flat share of its
   price (genre: 1.2%, and +25%): at 600 gold a flat 1.2% would add 7.2 to a starting income of 10.
3. **A destroyed Treasure Box takes its income bonus with it.** The genre's code means to do this,
   but a wrong name check there leaves the bonus in place.
4. **A destroyed legendary gives its food back, finished or not.** The genre refunds food only
   for a *finished* one; a player who loses one under construction can buy food in the shop
   (1500 gold). We have no shop, so following the genre would end legendaries for the rest of
   the match. Keep the refund, or follow the genre (and add a way to buy food)?
5. **Tap safety in the dock.** A button whose action just changed ignores taps for 350 ms; while
   a finger is on the dock, the dock does not change (up to 3 s); and if a press ends on a slot
   whose action changed, it is ignored and the toast "That button changed. Tap again." shows when
   the finger lifts (even if the buttons moved and no click follows). Is a
   dropped tap with a toast the right feedback, or should it run what was under the finger at
   the start?
6. **Page zoom is off** (no browser pinch or double-tap zoom), because a stray pinch left the page
   stuck at 3×. Pinch and wheel zoom the field itself, but the menus, HUD and dock text cannot be
   enlarged, so zoom as an accessibility aid is missing. Keep, or allow page zoom on the menus?
7. **How difficulty works.** Easier levels think less often, answer the enemy's army less, choose more
   at random and keep gold back (Normal 75, Easy 200). No level gets extra resources or information.
   Hard beats Normal 99%, Normal beats Easy 94%. Against 12 fixed build orders Hard wins 92%,
   Normal 68%, Easy 19% (README).
8. **Selling.** Two taps (the first arms it for 4 s), because a sale cannot be undone. Not
   offered while a building is upgrading: in the genre the old building can still be sold then
   and the upgrade's gold is simply lost, so we ask you to cancel the upgrade first (full refund)
   instead. The computer opponent never sells, so selling does not change AI-vs-AI results.
9. **The enemy army breakdown names your best units** for their current mix, from attack and
   armor only (not HP, damage or cost). Helpful while learning, but it does some of the player's
   thinking, which works against reading the enemy being a skill later. Keep it, keep it only on
   Easy, or show the shares without naming units?
10. **Upgraded units are priced at par** with the unit they replace: an upgrade gives the same
    value per gold, in fewer units (which matters at the army cap and saves grid squares). The
    cap is rarely reached in AI matches (about 0.4% of the time), so that edge is small. Keep par, or
    give upgrades a premium (for example 10% more value per gold)?
11. **Flyers are the strongest single pick.** At equal gold a Skimmer army beats every melee,
    caster and siege army, and loses only to Ranged, and Ranged beats it by less (it needs 1.2–1.3
    times the gold) than the triangle's counters (1.4–2.3 times), because Pierce against Light is
    1.75 but the flyer's own Pierce does 1.0 against Medium. In mixes with Ranged in them the
    flyer is fine. Options: leave it (scouting for flyers and keeping Ranged is the skill), price
    flyers higher, or give Ranged extra damage against air.
12. **The legendary is priced at par** (its food is the extra price). It loses to casters and
    flyers like any Heavy unit. Should a legendary be above par for its price?
13. **Back-row-only hunters still attack buildings.** With `hunt: 'backrow-only'`, a unit
    ignores front-line units but not buildings, so a lone assassin with nothing to hunt still
    damages the base. The genre's assassin ignores buildings too. Keep, or make it ignore them
    (one line)?
14. **Hiding and moving choices** (docs/factions.md, "Mechanics"): Heavy armor cannot be
    shoved and magic resist shortens a shove; flyers can be shoved; a leap can be cut short by a
    knockback and is still spent; a unit leaps even mid-fight; chain hops skip units the attacker
    cannot see, while splash and line hits reach them unless the unit is `areaSafe`; the Strike
    kills every enemy unit in its circle, hidden ones included (`areaSafe` too); a line hit lands
    when the shot arrives, not as it passes; hiding timings are one value for every unit.

15. **Clockwork details** (docs/factions.md): you decided the trait, the horse with its bombers and the
    armor change; the roster had no objection from you, so it is built as proposed. My choices: scrap
    is worth 40%, is shared between units and lasts 10 s; the horse also opens when it is shot down;
    4 Bombers; the horse ignores units on its way; the Scrapyard adds 20% once; all names.

### D. Phones and platforms

1. **Build squares on small phones.** Default square size when a match starts, measured: iPhone SE
   41 px (36 px with Safari's bars showing), iPhone 15 44 px (38 px with bars), Pixel 7 44 px, a
   568 × 320 screen 35 px; pinch zooms up to 110 px. A comfortable touch target is about 44 px.
   The side dock takes about a third of the width (220–320 px), so on an iPhone SE the field gets
   447 of 667 px. If it still feels cramped: a dock that collapses to icons during the match, or
   a thinner HUD. *Lean: wait for your next play on a phone.*
2. **Oldest browsers to support.** Fallbacks keep iOS 15 / Chrome 100-era browsers laid out
   correctly; some extras (dialog inertness, focus styling) need iOS 15.4+. Proposal: iOS 15.4+
   and Chrome 100+. OK?
3. **Fonts.** Inter and Cinzel come from Google Fonts (allowed in the Claude artifact, and unable
   to hold up the game). For the app, bundle them, or use system fonts?
4. **Low-end phones.** In emulation (CPU slowed 4×, 180 units on screen) the game ran at 30 fps
   and the simulation kept up; most time goes to drawing pixels. The cap is now 50 per side (100
   on screen at most, more only with half-pop units). Options if needed: cap the drawing
   resolution at 2× on weak devices, or a "low graphics" setting. Needs a real mid-range Android and an older iPhone to judge.
5. **Saving a match in progress.** Now: only the difficulty is saved; a match survives updates of
   the Claude artifact but not the app being closed. Save to the device when the app is hidden?

### E. Art and sound (tracker: docs/assets.md)

1. **Art style.** Draft direction in docs/assets.md: original fantasy, bold silhouettes, flat
   colours, dark outline, light from the top left. Change or confirm.
2. **Team colour** by painting team parts light grey plus a mask the game tints blue or red (one
   image per unit instead of two). Confirm.
3. **Animation set:** units have 2 walk + 2 attack frames, no idle or death animation; effects
   have 4 frames. Enough, or more?
4. **One shared castle, or one per faction?**
5. **Sound in v1?** 20 sounds are listed (effects and two music loops) but the game plays none.
6. **Image generator or artist?** Either way, check the licence lets you ship the art in an app.
7. **Logo and app icon:** the logo image replaces the title text on the menu when present.
   Placeholders exist for both.

### F. Checks only you can do

1. **Landscape in the Claude phone app.** Does the artifact rotate to landscape there, and does
   the game fill the screen? Untested; I can only check browser engines.
2. **Match kept through an artifact update** (claude.ai): start a match in the artifact, tell me,
   I update the artifact with a trivial change, and you see whether the match is still there
   (paused) afterwards. The local test viewer does not perform this hand-over.
3. **A real iPhone in Safari:** double-tap zoom, long-press menus, the toolbar showing and hiding
   mid-match, how pinch and drag feel. Covered so far only in Safari's engine on Linux
   (Playwright's WebKit, not iOS): the game draws and plays without errors on landscape screens
   from 568 × 320 to 1280 × 800, drag-scrolls, wheel-zooms, uses the minimap and asks to turn the
   device when held upright (two-finger pinch is tested in Chromium only); AI-vs-AI matches end
   identically in both engines.
4. **A real mid-range Android phone** for frame rate (D4).

### G. Computer opponent

1. **Is Hard hard enough now, and Easy still easy?** Hard was rebuilt after you found it too easy
   (C7 has the figures). It still only answers the army it sees and does not plan ahead, and it never
   sells. Your own play is the better test.
2. **Mass Ranged is the strongest opening for someone who does not react** (README, Tuning notes,
   Openings). Mass front line beats it with Proving Grounds, and Hard beats it 88% of the time. Watch for it
   when you play; more Pierce armor or a shorter range would be the levers.

## Decided

### From you

- **v1:** single player against the computer, hosted as a Claude artifact; online play later.
  The computer opponent's quality can wait until the basics are in.
- **Feel:** strategic, matches aimed at 8–12 minutes (not a Clash Royale pace).
- **Building:** tap squares in a grid, no walking builder.
- **Factions:** 5 planned, 3 first: **Sporadia** (fungal; units split in two on their first death;
  a unique unit raises enemies it kills), **Clockwork** (heavy; units heal from fallen allies'
  corpses) and **Animal Kingdom** (balanced: insects, predators, birds, megafauna; units adapt to
  what kills them most). Names can still change. Unit diversity and tech progression matter most:
  shared roles, tweaked per faction, plus faction traits and unique units. Mirror matches are
  allowed.
- **Division (Sporadia):** everything splits except the legendary, flyers included. Each copy has
  about 30% of the original's HP and damage and counts as half its pop; the bounty is paid as the
  copies die.
- **The raiser (Sporadia):** a ranged unit that marks what it hits; a marked enemy that dies within
  about 3 s comes back on its side at half HP and stays until killed. Legendaries cannot be raised.
- **Salvage (Clockwork):** the nearest wounded ally within 1 cell repairs itself from a fallen one.
  Short on purpose, so Clockwork wants to fight in a tight group. *Built.*
- **Trojan Horse (Clockwork's unique unit):** a horse that spills small clockwork suicide bombers.
  *Built.*
- **Evolution (Animal Kingdom):** protection against the exact attack type that has killed the most,
  up to about 15%, rechecked every minute, given only to newly trained units.
- **Gold only:** no lumber. *Built:* the Treasure Box costs 600 gold (was 350 and 400 lumber), and
  needs 3 finished unit buildings first. The first adds 100%, each later one 15% less; several are allowed.
- **Towers** are fixed, not built: two per side in the lane, one 2 cells back from the middle line,
  one as a last resort just in front of the castle. They are there to stop very quick wins and players towering up; an army without siege can still win. *Built.* My choice: the inner one
  stands one row from the castle and takes 2 of the 32 build squares until it falls.
- **Targets:** a unit keeps its target until that dies (the genre switches to the nearest all the time).
  *Built,* for buildings and towers too (mine): a unit already hitting a tower does not turn on the
  units that arrive.
- **Strike Beacon:** a building that gives an additional Strike. *Built:* 400 gold. My choices: one
  extra Strike per match (with several at once, matches became endless), and it burns out when used.
- **Build buttons** show attack and armor type; a long press shows the details. *Built.*
- **Burning from minute 8:** buildings lose health down to 10%, never to zero. *Built:* full to 10%
  in 2 minutes; towers and castles burn too (mine; `BURN.castle` turns the castle off).
- **Clockwork first,** then the others. 10 buildings to place plus 5 upgrades, 12 unit types you train;
  not more to start with. *Built.*
- **Animal Kingdom's roles:** porcupine (Ranged), poison frog (Caster, venom is Magic), gorilla
  throwing boulders (Siege), hawk (Flyer), rhino (heavy front line), mammoth (legendary).
- **Who hits air:** Ranged, Caster, Flyer and towers can; Line and Siege cannot, unless a unit's
  card says otherwise.
- **Tide hunters** (faction 4): walking sea creatures that earn more bounty per kill, meant as high
  risk, high reward: played badly they should lose. In return their buildings pay a little less
  income. A market replaces the unique unit: it sells types the enemy has a finished building for, no
  legendaries, for more than the enemy pays, limited by a cooldown and the army cap.
- **Armor types:** a faction may change the armor type of at most 2 roles, paid for in stats.
  Clockwork changes one: its Ranged units have Heavy armor. *Built.*
- **Balance:** the attack/armor matchup should decide matches more than anything else (before
  faction traits and unique units). Units are balanced by value per gold, measured army mix
  against army mix at equal gold, with raw stats kept modest so modifiers matter. *Built:* the
  test is tests/balance.test.js (rules in docs/factions.md); stats of the placeholder faction
  came from tools/calibrate.mjs.
- **Armor:** amounts on top of the type table, plus a magic resist amount that reduces Magic
  damage instead. Kept modest so the type stays the headline. *Built* (amounts 0–4 and resist
  0–25% in the placeholder faction). Unlike the genre: there, the armor amount cuts every attack,
  Magic included, and magic resist only cuts spells. It made AI-vs-AI comebacks rarer; see
  README, Tuning notes.
- **Unit cap:** 50 per side, counted in pop set per unit type, so cheap, weak units can count
  for less. *Built* (used by Clockwork's horse and Bombers).
- **Selling buildings:** yes (genre rule: 50% of the gold put in, locked for 5 s after
  taking damage, no bounty to the enemy). *Built.*
- **Information:** an enemy army summary for now; later, scouting should be a skill, so the
  summary is built to depend on what you can see once there is fog of war. *Built* (every enemy
  that is not hidden is visible until there is fog of war).
- **Backline:** several archetypes to reach the back row, a different mix per faction, each with
  its own counter (assassins: detection). The back row is any unit with attack range 1.8 cells
  or more (changed from 3, which only the Catapult reached). *Built*, tried only with test units
  until a faction uses them. Details in docs/factions.md.
- **Mechanics are general, with settings;** a faction picks settings and gives them its own name
  and look (invisibility and burrowing are one hiding mechanic; pull and knockback one shove;
  splash, chain and line one "extra targets" mechanic). *Built* for those; auras and
  changing sides are planned the same way.
- **Screen:** landscape only, with scroll, zoom and a minimap; a longer middle of the lane (now 9
  cells, field 8 × 20). Art is drawn in one three-quarter view as seen on screen; the castle gate
  faces right and is mirrored for the enemy.
- **Art:** real art later (image generator or artist); placeholders tracked in docs/assets.md.
- **Process:** validate, then merge as we go. No environment setup script for now.

Not built yet: the factions.

### Genre rules adopted from its source code

All in `src/rules.js` or the faction file, easy to turn back.

- **Spawn timers slow down:** each next timer is its base plus 1 s per 125 s of match time
  (+4 s at 10 minutes, +9 s at 20). `SPAWN_SLOWDOWN = 0` turns it off.
- **Treasure Box:** 650 HP and a flat 100 gold bounty (its price and bonus are ours).
- **Cancel refund:** only the HP that construction has added counts; the free 10% a building
  starts with does not.
- **Splash:** 100% / 65% / 25% in three rings out to the radius.
- **Bounty** is not rounded down after tax.

### Mine, not up for review

- **Splash against unit size** is the one planned exception to value per gold: splash beats many
  cheap units and loses to a few big ones (numbers in docs/factions.md).
- **Building HP is the genre's** (it was 1.5 times). Since the burning from minute 8 it hardly
  changes match length (README, Tuning notes).

- **Armor curve:** 1 / (1 + 0.06 × amount), the Warcraft 3 curve. The genre's Dota recreation
  uses Dota's own curve, which is within 1 point of it for amounts 0–16. Chaos is cut by the
  amount like every attack except Magic, as in the genre. Buildings and castles have no amounts
  yet: their Fortified type already sets how hard they are to break.

- **Fair turn order:** every unit alive at the start of a simulation step acts in it, even if it
  dies partway through, so list order never decides an even fight. Likewise who can see whom is
  fixed for the step: a hidden unit that surfaces or attacks is revealed once every unit has
  acted, and a detector killed during the step still detects until it ends.
- **Determinism:** the simulation avoids math functions that can round differently between
  browsers (a test enforces it), so replays and online play can build on it.
