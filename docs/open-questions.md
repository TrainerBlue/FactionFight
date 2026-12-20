# Decisions and open questions

Everything that needs your call, in one place, so it can be reviewed in one go. Each item says
what the game does **now** (the default if you say nothing), the options, and my lean where I
have one. Items marked *(I decided)* are choices I made so work could continue; they are easy
to reverse.

Answer by number (for example "A1: sell + shop, B3: no").

## A. Game design

1. **Late-game gold sink.** Now: none. Once both grids are full and upgraded, gold piles up
   with nothing to buy, and matches stall (see the tuning table in the README for how long the
   slowest 10% run). The losing AI also keeps rebuilding into freed squares, and attackers value a
   rebuilt building as much as the castle. The genre has two sinks: **selling** a finished
   building for 50% of the gold put into it (no lumber; locked for 5 s after it takes damage; no
   bounty to the enemy) and a **team shop** of 9 items (damage and speed auras, a repair aura, a
   lightning orb, extra food for 1500 gold...). *Lean: selling plus a small shop.*
2. **Removed:** this used to ask about "spawn timers that speed up". That premise was wrong: in the
   genre spawn timers *slow down* over a match. That rule is now in the game (C9).
3. **Armor values.** Now: armor is only a type (Light, Medium, Heavy, Fortified...) with no
   number. The genre also has armor amounts, applied on top of the type table with the Warcraft 3
   formula (reduction = 0.06·armor / (1 + 0.06·armor)): units 0–16, most buildings 5 (23% less
   damage), towers 8 (32%), castle 10 (37.5%). It also rolls damage in a range and gives units
   0.5–3 HP/s regeneration; we have neither. Add armor amounts (and regeneration), or keep types
   only?
4. **Match format:** rounds (the genre defaulted to 2), faction draft, buying more food. Now:
   one match, both sides pick nothing, 1 food. Which of these for v1?
5. **Units walk through buildings.** Now: no collision with buildings. In the genre buildings
   block movement: units walk around them, so placement shapes the lane, and a player can even
   wall in ("cage") their own units (allowed by default there; a lobby option turns it off). Fine
   for v1, or must units path around buildings? If yes: walls allowed or not?
6. **Unit cap vs. swarm.** The 90-per-side cap is our own (the genre has none; it only slows unit
   thinking above 100 units), added for phones. A swarm faction spawning 2–3 at a time hits it
   2–3 times sooner. Options: small units count as a fraction, a per-faction cap, or accept it.

## B. Factions (details in docs/factions.md)

1. Names and themes of the three v1 factions (Spore Court / Tidewatch / Clockwork Union): keep,
   swap, or rename?
2. One primary trait plus one minor rule per faction: right amount?
3. Should T3 upgrades need a lumber "tech" building first? Clearer tech progression; the genre
   did not do it.
4. First pass of about 15 buildings and 12 units per faction, growing to 16–18 later: OK?
5. **Who hits air:** only Ranged (yes) and Siege (no) are defined. Line, Caster, Flyer, Tower?
6. **Power-budget formula** for balancing (effective HP against which armor mix, DPS per gold
   per minute of spawn timer). I can propose numbers; needs your sign-off on the method.
7. **Costs not set:** lumber for T3, towers and support buildings; the legendary's gold and
   lumber; whether a legendary is a trainer, a building with an effect, or an upgrade.
8. **Engine work the factions need** (none exists yet): healing, auras, on-death effects,
   train-speed modifiers, adjacency, a toggle command, a Support building kind, and the genre's
   "Killing" kind (buildings that attack the enemy base; 0.9% income instead of Support's 1.2%).
   In the genre a legendary can also be an *upgrade* that costs food, not only a new building.
   Confirm these are in scope before I build them.

## C. Choices I made (review or override)

1. *(I decided)* **Starting numbers:** castle 8000 HP, 350 starting gold, +10 base income (genre:
   5000, 250, 5), to stretch matches toward 8–12 minutes on a phone.
2. *(I decided)* **Treasure Box pays 1.2% income.** The genre's comments say 1.2%; its code pays
   0.9% (the box is classed as a "killing" building there). I went with the stated intent.
3. *(I decided)* **A destroyed legendary gives its food back, finished or not.** Correction: I
   earlier wrote that the genre refunds it either way. It does not: it refunds food only when a
   *finished* legendary is destroyed (and cancelling refunds it). There, losing one under
   construction can be made good by buying food in the shop (1500 gold). We have no shop, so
   following the genre would end legendaries for the rest of the match. Keep the refund, or follow
   the genre (and add a way to buy food)?
4. *(I decided)* **Tap safety in the dock.** A button whose action just changed ignores taps for
   350 ms; while a finger is on the dock, the dock does not change (up to 3 s); and if a press
   ends on a slot whose action changed, it is ignored with the toast "That button changed. Tap
   again." Is a dropped tap with a toast the right feedback, or should it run what was under the
   finger at the start?
5. *(I decided)* **The field turns with the layout.** Dock below → lane runs bottom to top; dock
   beside (screen wider than tall) → lane runs left to right.
6. *(I decided)* **Browser zoom is off** inside the game (no pinch or double-tap zoom), because a
   stray pinch left the page stuck at 3× zoom. This also removes zoom as an accessibility aid.
   Keep, or allow zoom on the menus only?
7. *(I decided)* **How difficulty works.** Testing showed the old levels were upside down: Easy
   beat Hard 74% of the time, because "harder" meant leaning on armor counters, buying a Treasure
   Box earlier and using the Strike sooner, all of which made the computer weaker. Now all levels
   play the strongest tested way, and easier levels keep a gold reserve before building (Normal
   100, Easy 200). Result AI vs AI, after this pass's rule changes: Hard beats Normal 81%, Normal
   beats Easy 78%, Hard beats Easy 96% (before them: 73%, 74%, 95%); every scripted test strategy also does worse against each harder level. The computer gets
   no extra resources or information at any level. See G1 and G7.
8. *(I decided)* On the narrowest phones (≤ 300 px, Galaxy Fold folded) the match clock is hidden
   so gold, lumber and income stay readable.
9. *(Genre rules, now in)* From a check against the genre's source code, these were changed to
   match it (all in `src/rules.js` or the faction file, easy to turn back):
   - **Spawn timers slow down:** each next timer is its base plus 1 s per 125 s of match time
     (+4 s at 10 minutes, +9 s at 20). `SPAWN_SLOWDOWN = 0` turns it off.
   - **Towers take 20 s to build** (genre 20–30 s; ours was 4 s, which made instant defence too easy).
   - **Treasure Box:** 650 HP and a flat 100 gold bounty (genre values; ours was 900 HP).
   - **Cancel refund:** only the HP that construction has added counts; the free 10% a building
     starts with does not (ours counted it, so damaged cancels refunded too much).
   - **Splash:** 100% / 65% / 25% in three rings out to the radius (ours: 100% to half, then 50%).
   - **Targeting:** among enemy units, a unit always takes the nearest (ours stuck to its current
     target); the "stick with the current target" bonus now applies only between buildings.
   - **Bounty** is no longer rounded down after tax (the genre does not round it either).
   - Kept different on purpose: the Treasure Box still pays 1.2% income (C2); a destroyed box
     removes its income bonus (the genre's code means to, but a wrong name check leaves the bonus
     in place); the unit cap (A6).
10. *(I decided)* **Fair turn order.** Every unit alive at the start of a simulation step acts in
    it, even if it dies partway through the step. Before, the unit earlier in the list struck
    first, so which side spawned first could decide an even fight.

## D. Phones and platforms

1. **Build squares are small on small phones:** 21 px (iPhone SE), 25 px (iPhone mini), 27 px
   (iPhone 13–16 in Safari), 38 px (Pixel 7); a comfortable touch target is about 44 px. The dock
   and HUD take a third of the height. Options: a shorter or collapsible dock in portrait, zoom
   into your grid while building, or a wider field (the 8 × 16 field uses about 56% of the width
   on most phones). *Lean: shorter dock first, then zoom-to-grid if still too small.* This is
   the biggest playability question for mobile.
2. **Oldest browsers to support.** I added fallbacks so iOS 15 / Chrome 100-era browsers lay out
   correctly; some extras (dialog inertness, focus styling) need iOS 15.4+. Proposal: iOS 15.4+ and
   Chrome 100+. OK?
3. **Fonts.** Inter and Cinzel come from Google Fonts (allowed in the Claude artifact, and no
   longer able to hold up the game). For the app, bundle them, or use system fonts?
4. **Low-end phones.** In emulation (CPU slowed 4×, 180 units on screen) the game runs at 30 fps
   and the simulation keeps up; most time is spent drawing pixels. Options: cap the drawing
   resolution at 2× on weak devices, or a "low graphics" setting. Needs a real mid-range Android
   and an older iPhone to judge.
5. **Saving a match in progress.** Now: only the difficulty is saved; a match survives updates of
   the Claude artifact but not the app being closed. Save to the device when the app is hidden?

## E. Art and sound (tracker: docs/assets.md)

1. **Art style.** Draft direction in docs/assets.md: original fantasy, bold silhouettes, flat
   colours, dark outline, light from the top left. Change or confirm.
2. **Camera.** Units, buildings and effects: three-quarter view, drawn upright. Castle, ruins and
   terrain: straight top-down, because the game turns them (the far castle 180°, everything 90°
   in landscape). The alternative is separate landscape art for those three.
3. **Team colour** by painting team parts light grey plus a mask the game tints blue or red (one
   image per unit instead of two). Confirm.
4. **Animation set:** units have 2 walk + 2 attack frames, no idle or death animation; effects
   have 4 frames. Enough, or more?
5. **Image sizes:** units 128 px square, buildings 192, castle 520 × 320. Units show at only
   about 17–25 CSS px on a phone, so silhouettes matter more than detail.
6. **One shared castle, or one per faction?**
7. **Sound in v1?** 20 sounds are listed (effects and two music loops) but the game plays none yet.
8. **Image generator or artist?** Either way, check the licence lets you ship the art in an app.
9. **Logo and app icon:** the logo image replaces the title text on the menu when present.
   Placeholders exist for both.

## F. Checks only you can do

1. **Match kept through an artifact update** (claude.ai): start a match in the artifact, tell me,
   I update the artifact with a trivial change, and you see whether the match is still there
   (paused) afterwards. The local test viewer does not perform this hand-over, so it is untested.
2. **A real iPhone in Safari:** double-tap zoom, long-press menus, the toolbar showing and hiding
   mid-match, and how taps feel on the small squares (D1). Already covered in Safari's engine
   (Playwright's WebKit 26.6 on Linux, not iOS itself): the game draws and plays with no errors in
   portrait, landscape and at 320 px; images load; building, quick cancel, holding a dock button
   while it changes, Escape, restoring a saved match and a hanging font server all behave as in
   Chrome; and AI-vs-AI matches end identically in both engines.
3. **A real mid-range Android phone** for frame rate (D4).

## G. Balance and computer opponent (from about 5,000 simulated matches)

All of this is about the placeholder faction, but the same questions will come up for the real
ones.

1. **The computer is shallow.** Faster thinking and smarter counter-picking did not make it
   stronger; only spending earlier did. Making Hard genuinely better needs real AI work: judging
   fights by cost and by who can hit whom rather than by armor type alone, and timing upgrades and
   boxes. Alternatively Hard could get a resource bonus. Which way?
2. **A fixed build order still beats Hard:** alternating Archery and Barracks wins 70% of games
   against Hard (100% against Normal and Easy). Is that acceptable for v1, or should the AI react to
   it? Scripted strategies against each level after this pass's rule changes (20 seeds × both
   seats; win %, before the changes in brackets):

   | Strategy | vs Easy | vs Normal | vs Hard |
   |---|---|---|---|
   | Mixed | 100 (100) | 65 (45) | 20 (10) |
   | Archery + Barracks | 100 (100) | 100 (100) | 70 (70) |
   | Barracks, upgrades first | 100 (100) | 95 (88) | 53 (40) |
   | Mass Archery | 100 (100) | 80 (95) | 55 (50) |
   | Archery + Sanctum | 60 (85) | 40 (50) | 10 (5) |
   | Towers, then upgrades | 100 (100) | 75 (50) | 25 (18) |

   Most strategies now do better against Normal and Hard than before. My reading (not tested
   separately): the computer builds a tower only once enemies are already in its half, and with
   towers taking 20 s instead of 4 s, that answer comes too late. Every strategy still does worse
   against each harder level.
3. **Skimmers (flyers) cannot be hit by Soldiers, Veterans, the Champion or Catapults.** That
   makes the flyer a hard counter to 4 of the 9 units. Intended? (The genre's rule is the same:
   melee units cannot hit flyers unless a unit says otherwise.)
4. **The Adept is nearly useless:** it beats only 2 of 8 unit types for the same gold, and
   "Caster beats Line" does not hold (Soldiers beat Adepts). Make it cheaper or stronger?
   (Measured before this pass's splash change; not re-measured.)
5. **Cost decides everything in one-unit-type armies:** cheaper trainers always win (Barracks >
   Archery > Sanctum > Aerie > Workshop), and pure rushes end in 3–9 minutes. Is a rush that fast OK?
   (Also measured before this pass's changes.)
6. **The Strike can reach the enemy's spawn points:** a strike on the middle line kills down to
   their front buildings' spawn row. Limit its reach? For reference, the genre's strike is larger
   (900 units, about 3.2 cells; ours 2.4) but is cast by a hero held inside its own base, 700 units
   at most from the hero, so it lands at most about 2.5 cells past that base's edge.
7. **Easy may now be too easy:** 5 of the 6 scripted strategies beat it every time, most in about
   5 minutes (Archery + Sanctum wins 60%). Fine for a first level, or soften the reserve?
8. **First-mover edge: none measurable now.** Before this pass the top side won 53–55% of large
   batches (1–2 standard deviations, not proven). The turn-order fix (C10) removed the one
   order-dependent rule I found; Hard mirror, seeds 1–100: bottom 48, top 51, 1 unfinished.

Fixed in earlier reviews: the simulation no longer uses `Math.hypot`, which can round differently
between browsers and would have broken replays and online play. (That review also made a legendary
destroyed while still being built give its food back, wrongly saying the genre does the same;
see C3.)
