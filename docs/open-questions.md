# Decisions and open questions

Everything that needs your call, in one place. Each open item says what the game does **now** (which
stays if you say nothing), the options, and a lean where there is one. Answer by number (for example
"A1: no shop, B1: yes"). Answered items move to **Decided**; the old wording is in git history.

## Open

### A. Game design

1. **Castle shop.** The genre has a team shop of 9 items: damage and speed auras, a repair aura, a
   lightning orb, extra food for 1500 gold, and others. Now: no shop. Add one in v1, later, or never?
2. **Regeneration and damage ranges.** The genre gives units 0.5–3 HP/s regeneration and rolls each
   hit's damage in a range; we have neither. *Lean: neither in v1. Damage ranges add noise without
   adding a decision; regeneration can be a faction trait.*
3. **Match format.** Now: one match, both factions chosen freely in the menu, 1 food. The genre also
   has rounds (2 by default), a faction draft, and buying more food. Any of these for v1?
4. **Units walk through buildings.** In the genre buildings block movement, so placement shapes the
   lane, and a player can even wall in their own units. Fine for v1, or must units path around
   buildings? If so: walls allowed or not?

### B. Factions (details in docs/factions.md)

1. **Army-cap count by price?** Each unit type sets its own count. If it follows price (half the
   value per spawn, half the count), a full army is worth about the same gold for everyone.
   *Lean: yes, rounded to halves, unless a faction is meant to win at the cap.*
2. **"Killing" buildings** (the genre's kind that bombards the enemy base): in v1? *Lean: no.*
3. **Tide hunters** (faction 4): do units they buy bring their faction's trait? You have no lean.
   *Lean: no, simpler and easier to balance.* The final name is open too.
4. **Faction 5:** theme. Two ideas are in docs/factions.md.

### C. Choices I made (review or override)

1. **Starting numbers:** castle 8000 HP, 350 starting gold, +10 base income (genre: 5000, 250, 5).
2. **The Treasure Box gives no flat income** besides its bonus (genre: 1.2% of its price): at 600
   gold that would add 7.2 to a starting income of 10. A destroyed box takes its bonus with it.
3. **A destroyed legendary gives its food back, finished or not.** The genre does so only for a
   finished one, but there you can buy food.
4. **Siege damage was raised 45%** when it went to half damage against units (your call). Per hit,
   siege now does about as much to units as before and about 10% less to buildings. Without the raise,
   never building siege was the better play.
5. **Target lock covers buildings and towers too:** a unit hitting a tower ignores enemies that arrive.
6. **One extra Strike per match** from beacons, for 400 gold, and the beacon burns out when used. With
   several at once, matches became endless.
7. **The inner tower** stands one row from the castle and takes 2 of the 32 build squares until it
   falls. Burning also hits towers and castles.
8. **Tap safety in the dock.** A button whose action just changed ignores taps for 350 ms, the dock
   does not change under a finger (up to 3 s), and a press whose button changed is dropped with the
   toast "That button changed. Tap again."
9. **Page zoom is off,** because a stray pinch left the page stuck at 3×. Pinch and wheel zoom the
   field, but menus and dock text cannot be enlarged. Allow page zoom on the menus?
10. **Difficulty** changes how the computer thinks, never its gold or information (README).
11. **Selling** takes two taps and is not offered during an upgrade (cancel that first, full refund).
    The computer never sells.
12. **The enemy army breakdown names your best units** against their mix, by attack and armor only.
    Helpful while learning, but it does some of the thinking. Keep it, only on Easy, or never?
13. **Upgrades need finished unit buildings: 5 for tier 2, 8 for tier 3.** You asked for no tech buildings
    and a high price. The price is there (2 and 4 times the building), but a high price alone did not
    stop a rush: upgrading the first building at once still won most matches (README, Upgrades). This is
    the rule the Treasure Box already has. Fine, other numbers, or drop it?
14. **Flyers are the strongest single pick:** at equal gold they lose only to Ranged, and more
    narrowly than other counters (1.2–1.3 times the gold to break even, against 1.4–2.3). Leave it
    (scouting and keeping some Ranged is the skill), price them up, or let Ranged hit air harder?
15. **Units that hunt only the back row still attack buildings.** Or should they ignore those too?
16. **Hiding and moving details** (no unit uses them yet): docs/factions.md, "Mechanics".
17. **The legendary waits for its predecessor to die.** I read "once killed, can start spawning again"
    as: one alive at a time, and a full timer (42 to 50 s) after its death. Because that makes it rarer,
    it got 2 to 2.5 times the health and damage, not 15%: at 15% building one lost matches.
18. **Clockwork's numbers and names:** scrap is shared, worth 40%, and lasts 10 s; the horse holds 4
    Bombers, ignores units and also opens when shot down; a second Scrapyard adds nothing.

19. **Sporadia's numbers and names:** all names are mine. Its front line wears Medium armor (its one
    change); a Nursery Log makes copies 40%; a raise costs the Grave Caller 8 s; what a Strike kills
    neither splits nor gets up; a raised unit does not split.
20. **Splash is not really Division's counter.** You and I assumed it was. Measured, it takes the trait
    from about 1.34 to 1.20 times the gold, and an enemy front line answers Sporadia better. Leave
    it, or make it true (for example: a unit killed by splash does not split)? *Lean: leave it until
    you have played against it.*
21. **Sporadia against Sporadia on Normal lasts 12.5 minutes** (median), over the 8 to 12 you asked for.
    So can Clockwork against Sporadia on Normal (12.6 and 10.9 by seat, only 8 matches
    each). Fine?

### D. Phones and platforms

1. **Build squares on small phones.** At the start of a match they are 41 px on an iPhone SE (36 with
   Safari's bars), 44 on an iPhone 15 (38 with bars) and 44 on a Pixel 7; about 44 is comfortable.
   Options: a dock that collapses to icons, or a thinner HUD. *Lean: wait for your next phone play.*
2. **Oldest browsers.** Proposal: iOS 15.4+ and Chrome 100+.
3. **Fonts** come from Google Fonts. For the app: bundle them, or use system fonts?
4. **Low-end phones.** With the CPU slowed 4× and 180 units on screen the game ran at 30 fps. Needs a
   real mid-range Android to judge; options are a resolution cap or a "low graphics" setting.
5. **Saving a match in progress.** Now a match survives updates of the Claude artifact, but not
   closing it. Save it on the device?

### E. Art and sound (tracker: docs/assets.md)

1. **Art style:** original fantasy, bold silhouettes, flat colours, dark outline, light from the top
   left. Confirm or change.
2. **Team colour** by tinting light grey parts through a mask, one image per unit. Confirm.
3. **Animation:** units have 2 walk and 2 attack frames, effects 4. Enough?
4. **One shared castle, or one per faction?**
5. **Sound in v1?** 20 sounds are listed; the game plays none.
6. **Image generator or artist?** Either way, check the licence allows shipping the art in an app.

### F. Checks only you can do

1. **Claude phone app:** does the artifact turn to landscape and fill the screen?
2. **Match kept through an artifact update:** start a match, tell me, and I update the artifact; is
   the match still there (paused)?
3. **A real iPhone in Safari:** the long press on build buttons, double-tap zoom, the toolbar showing
   and hiding, how pinch and drag feel. Tested so far only in Safari's engine on Linux.
4. **A real mid-range Android phone,** for frame rate.
5. **Is Hard hard enough, and Easy still easy?** It answers the army it sees but does not plan ahead.

## Decided

**Product.** Single player against the computer first, hosted as a Claude artifact; online play and a
mobile app later. Strategic matches of 8–12 minutes. Landscape only, with scroll, zoom and a minimap.
Real art later, placeholders until then. Validate, then merge as we go. No environment setup script.

**Playing**
- Tap squares in a grid to build; no walking builder. Build buttons show attack and armor type, and a
  long press shows the details.
- The player chooses their own faction and the enemy's. Mirror matches are allowed.
- Gold only, no lumber.
- Treasure Box: 600 gold, needs 3 finished unit buildings; the first adds 100%, each later one 15%
  less. Several are allowed. Kept as it is, as an option for the player.
- Two fixed towers per side, never built: one 2 cells back from the middle line, one in front of the
  castle as a last resort.
- From minute 8 buildings burn down to 10% health, never to zero.
- Selling pays half the gold, not within 5 s of damage, no bounty for the enemy.
- Strike Beacon: a building that gives an additional Strike.
- An enemy army summary for now; later, scouting should be a skill, so it already depends on what you
  can see.

**Units and balance**
- Balanced does not mean a 50% win rate: each faction can win by playing to its strengths and the other's
  weaknesses, and none wins without playing strategically.
- No tech buildings. Tier 2 is dear and tier 3 dearer still; rushing either is not viable.
- Legendaries are stronger than their price. Once one is killed, the next can start training.
- Mass Ranged is left as it is: a Strike, splash and units that reach the back row answer it.
- Attack against armor type decides more than anything else, before traits. Units are balanced by
  value per gold, army mix against army mix, with modest raw stats.
- Siege does half damage to units and full damage to buildings. An army without siege can still win.
- Armor amounts and magic resist come on top of the type, kept small.
- A unit keeps its target until that dies (the genre switches to the nearest).
- Ranged, Caster, Flyer and towers hit air; Line and Siege do not, unless a unit's card says otherwise.
- 50 units per side; cheap, weak units can count for less.
- The back row is any unit with attack range 1.8 or more. Several ways to reach it, a different mix
  per faction, each with a counter.
- Mechanics are general, with settings; factions give them their own name and look.

**Factions** (details in docs/factions.md)
- 5 planned, 3 first: Clockwork (built), Sporadia (built) and Animal Kingdom (next). Shared roles, tweaked per
  faction, plus a trait and a unique unit. A faction may change the armor type of at most 2 roles.
- To start with, 10 buildings to place, 5 upgrades and 12 unit types each.
- **Clockwork:** Salvage (repair from fallen allies within 1 cell, so it fights in a tight group) and
  the Trojan Horse with its suicide bombers.
- **Sporadia:** Division (everything but the legendary splits in two on its first death) and the raiser
  (marked enemies that die within about 3 s come back on its side at half HP; not legendaries).
- **Animal Kingdom:** Evolution (up to about 15% less damage from the attack type that has killed the
  most, rechecked every minute, new units only). Porcupine, poison frog, gorilla, hawk, rhino, mammoth.
- **Tide hunters** (faction 4): more bounty per kill, a little less building income, and a market that
  sells the enemy's unit types at a higher price. High risk, high reward.

### Genre rules adopted from its source code

- Spawn timers grow by 1 s per 125 s of match time (`SPAWN_SLOWDOWN = 0` turns it off).
- The Treasure Box has 650 HP and a flat 100 gold bounty.
- A cancelled building refunds only the HP that construction has added, not the free 10% it starts with.
- Splash does 100%, 65% and 25% in three rings.
- Building HP is the genre's.

### Engine rules (mine, not up for review)

- **Fair turn order:** every unit alive at the start of a step acts in it, and who can see whom is
  fixed for the step, so list order never decides a fight.
- **Determinism:** no math functions that browsers may round differently, so replays and online play
  can build on it.
- **Armor curve:** 1 / (1 + 0.06 × amount), Warcraft 3's.
- **Splash against unit size** is the one planned exception to value per gold: splash beats many cheap
  units and loses to a few big ones.
