# Decisions and open questions

Everything that needs your call, in one place, so it can be reviewed in one go. Each item says
what the game does **now** (the default if you say nothing), the options, and my lean where I
have one. Items marked *(I decided)* are choices I made so work could continue; they are easy
to reverse.

Answer by number (for example "A1: sell + shop, B3: no").

## A. Game design

1. **Late-game gold sink.** Now: none. Once both grids are full and upgraded, gold piles up
   with nothing to buy, and matches stall (AI-vs-AI: median 12.3 min, but 10% run past 32
   min). Options: sell buildings for a partial refund, a small castle shop (the genre had 9
   team items), spawn timers that speed up over time. *Lean: selling plus a small shop.*
2. **Spawn-timer creep** (units train faster as the match goes on). *Lean: no*; it shortens
   matches by making them less strategic.
3. **Armor values.** Now: armor is only a type (Light, Medium, Heavy, Fortified...) with no
   number. The genre also had armor amounts. Add them, or keep types only?
4. **Match format:** rounds (the genre defaulted to 2), faction draft, buying more food. Now:
   one match, both sides pick nothing, 1 food. Which of these for v1?
5. **Units walk through buildings.** Now: no collision with buildings. Fine for v1, or must units
   path around them?
6. **Unit cap vs. swarm.** Cap is 90 per side; a swarm faction spawning 2–3 at a time hits it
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
   train-speed modifiers, adjacency, a toggle command, a Support building kind. Confirm these are
   in scope before I build them.

## C. Choices I made (review or override)

1. *(I decided)* **Starting numbers:** castle 8000 HP, 350 starting gold, +10 base income (genre:
   5000, 250, 5), to stretch matches toward 8–12 minutes on a phone.
2. *(I decided)* **Treasure Box pays 1.2% income.** The genre's comments say 1.2%; its code pays
   0.9% (the box is classed as a "killing" building there). I went with the stated intent.
3. *(Genre rule, kept)* A destroyed legendary gives its food back.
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
7. *(I decided)* On the narrowest phones (≤ 300 px, Galaxy Fold folded) the match clock is hidden
   so gold, lumber and income stay readable.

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
   mid-match, and how taps feel on the small squares (D1).
3. **A real mid-range Android phone** for frame rate (D4).
