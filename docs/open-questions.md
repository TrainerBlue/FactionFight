# Decisions and open questions

Everything that needs your call, in one place. Each open item says what the game does **now** (which
stays if you say nothing), the options, and a lean where there is one. Answer by number (for example
"A1: no shop, B1: yes"). Answered items move to **Decided**; the old wording is in git history.

## Open

### A. Game design

1. **Regeneration and damage ranges.** The genre gives units 0.5–3 HP/s regeneration and rolls each
   hit's damage in a range; we have neither. *Lean: neither in v1. Damage ranges add noise without
   adding a decision; regeneration can be a faction trait.*
2. **Match format.** Now: one match, both factions chosen freely in the menu, 1 food. The genre also
   has rounds (2 by default), a faction draft, and buying more food. Any of these for v1?
3. **Units walk through buildings.** In the genre buildings block movement, so placement shapes the
   lane, and a player can even wall in their own units. Fine for v1, or must units path around
   buildings? If so: walls allowed or not?

### B. Factions (details in docs/factions.md)

1. **Animal Kingdom** is built. Mine to review: the details of Evolution (C21), the Skunk's numbers
   (C22), and every name, price and stat in `src/factions/animal-kingdom.js`.
2. **Tidehunters** are built (faction 4). Yours to settle after playing them: the starting numbers
   (50% more bounty for units, 15% less building income, units 8% weaker, market at 5 times the
   bounty with 6 s of waiting per point of army cap). What each is worth is measured in the README
   (Tuning notes, Tidehunters). Mine to review: C30, C34, C35. The computer plays them
   badly (29% on Hard over the four other factions, 15% against Proving Grounds): **accepted (decided)**,
   this is meant to be a faction with a high skill ceiling. Still open: a Tidehunters
   mirror between computers runs 13.1 to 13.9 minutes, the longest of any faction. Whether the
   market's price is right for a person has not been measured.
3. **Faction 5:** on hold. Your ideas: insects; reptiles up to dinosaurs (one cheap basic dinosaur
   from every building, cheaper upgrades along a path chosen per building that change its damage or
   armor type; noted in docs/factions.md with what is not settled). Two older ideas are in
   docs/factions.md.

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
   falls. Burning also hits towers; the castle does not burn.
8. **Tap safety in the dock.** A button whose action just changed ignores taps for 350 ms, the dock
   does not change under a finger (up to 3 s), and a press whose button changed is dropped with the
   toast "That button changed. Tap again."
9. **Page zoom is off,** because a stray pinch left the page stuck at 3×. Pinch and wheel zoom the
   field, but menus and dock text cannot be enlarged. Allow page zoom on the menus?
10. **Difficulty** changes how the computer thinks, never its gold or information (README).
11. **Selling** takes two taps and is not offered during an upgrade (cancel that first, full refund).
    The computer never sells.
12. **The enemy army breakdown names your best units** against their mix, by attack and armor types, armor amounts and magic resist only.
    Helpful while learning, but it does some of the thinking. Keep it, only on Easy, or never?
13. **Big leads stick more since upgrades need only gold.** Between two Hard computers, a side far ahead at
    minute 9 now loses 9% of the time; before it was 24%. You complained about that once ("no coming
    back"). A person can punish an early upgrade better than the computer does. *Lean: play it first;
    if it feels final again, I would test slower upgrades (5 s now) before bringing a rule back.*
14. **What counts as an ability for the army cap:** casters, flying, hiding, leaping, shoving, raising,
    letting others out. They take a quarter more room than their price. Splash, chain hits and Division do
    not count. Tier 3 units are big: Blight Mother 13 of 50, Teratorn 17.
15. **Units that hunt only the back row still attack buildings.** Or should they ignore those too?
16. **Hiding and shove details:** docs/factions.md, "Mechanics". The Cutthroat hides and the Harpooner pulls;
    the other kinds of hiding (seen for a moment after each attack, burrowing) are built but unused.
17. **Clockwork's numbers and names:** scrap is shared, worth 40%, and lasts 10 s; a second Scrapyard adds
    nothing; the horse lets out Bombers while enemies are within 3.2 cells (my number).
18. **The Trojan Horse's numbers.** Yours: stops 2 cells short, a Bomber every 6 s, 1 HP, none when
    destroyed. Mine: a Bomber does 125 (was 160). It used to go off a little too far away and did only 65%
    to what it ran into; with that fixed and 160, plans of nothing but horses won 74%. Now a plan with a
    Horse Yard as every fourth or fifth building wins 53% (a Foundry in its place 54%, the old horse 37%),
    and horses-only plans 52% on average, 70% with Rivet Gunners mixed in. Fine, or less?
19. **Sporadia's numbers and names:** all names are mine. Its front line wears Medium armor (its one
    change); a Nursery Log makes copies 40%; a raise costs the Grave Caller 8 s; what a Strike kills
    neither splits nor gets up; a raised unit does not split.
20. **Sporadia against Sporadia on Normal lasts 12.6 minutes** (median), over the 8 to 12 you asked for.
    Fine?
21. **Evolution's details** (you decided the armor change, every animal, nothing after Siege or Chaos,
    the Watering Hole's faster look; these are mine): it counts the time since the last look only,
    not the whole match; only units trained afterwards, for life; a look without deaths changes
    nothing; a Strike's kills are not counted; the enemy is told what the new animals wear. Every
    unit's HP and damage is about 7.5% lower to pay for the trait (was 5%; mine, measured: README,
    Tuning notes). The enemy-army summary and the computer count evolved animals in their new armor.
22. **The Skunk hits as well as leaving its cloud** (my addition; you agreed: it soaks damage and makes
    the ground hostile, it is not there to deal a lot of damage). Because clouds do
    not add up, Skunks with a cloud alone did almost nothing to one big unit, and Animal Kingdom has no
    other Magic: no plan of its beat Clockwork's front-line rushes. Now: 700 HP for 200 gold (an Adept has
    276 for 190), a Magic hit of 11 every 1.5 s, and each hit leaves a cloud that deals 16.5 more over 3 s
    to every enemy within 0.5 cells, flyers and buildings too. **It is worth more than its price in an
    open fight** (the one unit that is, on purpose): priced fairly there, Animal Kingdom still lost those
    rushes every time. Alternatives I measured: Heavy or Medium armor for it, or a reach of 1 cell, did
    not help; a reach of 1.4 half helped; a plain ranged caster fixes it but is not what you asked for.
23. **Animal Kingdom's other numbers and names:** building names, the Watering Hole (150 gold), the Teratorn
    (1040 gold on top of 780, takes 17 of the 50 army cap), the Panther (240 gold, 405 HP, leaps 3 cells).
    The computer builds Skunks and Panthers only because I told it a cloud and a leap are worth extra.
24. **Clockwork against caster rushes: answered with the Sniper** (your idea). What I chose around it, for
    you to check: reach 3 as you said, but 160 HP and 73 damage every 3.8 s for 300 gold, which is 40%
    below what it is worth one against one. At that open-fight worth, Snipers alone beat 94-100% of all
    plans of every faction (only flyers stopped them), at reach 2.5 as well. It cannot hit anything
    closer than 1.5 cells (yours) or flyers. Sniper, then Coil Lab, then Guards beats Sporadia's two-caster
    rush. **Still open: nothing Clockwork has clearly beats three Mold Pools upgraded in turn** (the one
    failing case of the balance check). With a minimum range of 1 cell that Sniper plan beat it too; with
    1.5 it does not. Leave it (heavy armor loses to Magic), go back to 1, or make the Sniper a little
    stronger? *You: 1.5 is good; the case stays open.*
25. **Rail Gun:** units behind the target take half the damage (my choice). At full damage, nothing
    Proving Grounds or Animal Kingdom had beat three Rivet Shops upgraded in turn.
26. **The Mortar Walker stays at 96 damage** (decided 24 Dec; it was 125 for a while, my choice):
    96 is what its price buys, and you found siege too strong. **Not verified:** the
    numbers that made me lower it (Tidehunters had no answer to two Clockwork siege plans at 125)
    came from the faulty tool; at 96 all pairings pass, and 125 was not tried again. The reason it
    was raised, rare matches between computers that never ended, is now handled by the double
    damage from minute 15.
27. **Drifter numbers** (mine, not measurable in an open fight): Gill Loft 180 gold, a Drifter every
    24 s, 300 HP, burst 170 Pierce to flyers within 0.8; Storm Loft 360, 900 HP, burst 480 within 1.0.
    With no back-row unit in sight it flies on to a building and drops its copies there. A plan of
    Drifters only beats nothing, as intended; whether a few Drifters are worth adding to an army is
    not measured.
28. **A few computer matches still do not end.** The Strike now comes back after 6 minutes, twice at
    most (decided). On Hard between different factions 3 of 480 matches did not end in 45 minutes (10
    with a Strike back every 5 minutes without limit). The ones left are stand-offs: both computers at
    the army cap, every square built on, gold unspent, neither able to push; the double damage from
    minute 15 does not help because nobody reaches a building. A person would sell and rebuild. If it
    happens to people too: towers that also weaken late, or a computer that sells to change its army.

30. **Tidehunters' numbers and names:** every name, price and stat in `src/factions/tidehunters.js` is
    mine. The Net Thrower's attack is Chaos, 36 (was Pierce, 26; changed 26 Dec so that evolved birds
    have an answer: yours to confirm), a quarter of it to anything but a flyer, buildings and towers included. The harpoon and the Master Harpooner: C34. The Cutthroat has Light armor and costs a quarter more for hiding, like every
    hidden unit. The Kraken is the Iron Mammoth's size, with a reach
    of 1 cell so that it can hit flyers. The Black Market costs 250 gold and is a support building
    (1.2% income).
34. **The harpoon's pull is 0.3 cells and the Master Harpooner is 14% weaker than its price** (mine;
    you accepted 0.4 cells and 8% when Harpooners still shot the nearest enemy). You decided that they
    pull the farthest enemy in reach, which makes upgrading the first Harpoon Rack at once stronger.
    Best answer of Sporadia and of Animal Kingdom to that rush, 20 matches a plan:
    0.4 cells and 8%: 70% and 35%. 0.3 and 8%: 85% and 65%. 0.4 and 14%: 60% and 40%.
    0.3 and 14% (now): 85% and 75%. Also mine: they pull the farthest enemy *they can move* and shoot
    the nearest otherwise; shooting the farthest Heavy unit only spread their shots.
35. **The Cutthroat** (yours: invisible until its first strike, goes for the back row, must not kill a
    back-row unit in one hit). Mine, to judge after playing: it attacks only ranged units, casters,
    siege and buildings; it deals Magic damage; its first attack from hiding deals 3 times the damage.
    The hardest it can hit is 69% of a Sniper's HP. With Normal damage and 5 times, it killed
    Harpooners, Net Throwers and Sporadia's Slingers in one hit, and its best plan against Clockwork's
    Guards with Snipers won 68% of 20 matches; now two plans win all 20. Against an army with no back
    row it walks on to the buildings, where the tower sees it.
36. **The hand-drawn pixel units** (yours to judge, one by one): 21 of the 57 units are drawn and in
    the game: Clockwork's Brass Guard, Rivet Gunner, Sniper, Spark Coil, Mortar Walker and
    Gyrocopter; Sporadia's Capling, Spore Slinger, Mold Witch, Drifter and Burstcap; Animal
    Kingdom's Plated Tapir, Quillshot, Gas Skunk, Jet Hawk and Piston Gorilla; Tidehunters'
    Deckhand, Harpooner, Tide Caller, Powder Monkey and Net Thrower. They are first passes; the
    Burstcap and the Gorilla are the weakest. The other 36 units
    and all buildings are still the drawn stand-ins (units in their faction's colour). The sprites
    are rows of letters in `tools/pixel_sprites.py`; `tools/pixel-art.py` writes the images. The
    walk and attack frames only shift the one drawing (a bob, a lunge): no real animation yet.
37. **The balance check has plans that react** (mine): five build orders that build whichever of
    front line, Ranged and caster hits the armor the enemy trains now hardest. They count as answers
    to Animal Kingdom only, because switching attack types is the answer its trait asks for and a
    fixed plan cannot do it. Without them, at the old price of the trait, Clockwork and Proving
    Grounds each lacked answers to two Animal Kingdom plans (README, Tuning notes).

### D. Phones and platforms

1. **Build squares on small phones.** At the start of a match they are 41 px on an iPhone SE (36 with
   Safari's bars), 44 on an iPhone 15 (38 with bars) and 44 on a Pixel 7; about 44 is comfortable.
   Options: a dock that collapses to icons, or a thinner HUD. *Lean: wait for your next phone play.*
2. **Oldest browsers.** Proposal: iOS 15.4+ and Chrome 100+.
3. **Fonts** come from Google Fonts. For the app: bundle them, or use system fonts?
4. **Low-end phones.** With the CPU slowed 4× and 180 units on screen the game ran at 30 fps. That was under
   the old cap; now computers field at most about 45 units together, so it should do better. Needs a real
   mid-range Android to judge; options are a resolution cap or a "low graphics" setting.
5. **Saving a match in progress.** Now a match survives updates of the Claude artifact, but not
   closing it. Save it on the device?

### E. Art and sound (tracker: docs/assets.md)

1. **Art style:** decided 26 Dec, see Decided. Buildings, castle and field are not drawn yet: pixel
   art too? (I assume yes.)
2. **Team colour:** decided 26 Dec, see Decided.
3. **Animation:** units have 2 walk and 2 attack frames, effects 4. Enough?
4. **One shared castle, or one per faction?**
5. **Sound in v1?** 20 sounds are listed; the game plays none.
6. **Image generator or artist?** Decided 26 Dec: drawn by hand, by me, for now.

### F. Checks only you can do

1. **Claude phone app:** does the artifact turn to landscape and fill the screen?
2. **Match kept through an artifact update:** start a match, tell me, and I update the artifact; is
   the match still there (paused)?
3. **A real iPhone in Safari:** the long press on build buttons, double-tap zoom, the toolbar showing
   and hiding, how pinch and drag feel. Tested so far only in Safari's engine on Linux.
4. **A real mid-range Android phone,** for frame rate.
5. **Is Hard hard enough, and Easy still easy?** It answers what the enemy's buildings train but does not plan ahead.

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
- Two fixed towers per side, never built: one just in front of the first row of buildings (the open middle, 12 cells, has none), one in front of the
  castle as a last resort.
- **The own Strike comes back** after it is fired (your answer to reacting being too slow; unit timings
  stay as they are). 6 minutes, twice at most (decided 23 Dec; 5 minutes without limit left computer matches endless).
  A beacon's extra Strike still comes once.
- **From minute 15 every building, tower and castle takes double damage**, so full sides do not stall.
- The Sniper's minimum range of 1.5 cells stays; Easy matches running long is fine.
- From minute 8 buildings and towers burn down to 10% health, never to zero. The castle does not burn
  (computer matches got about a minute longer for it: medians 11.7 to 13.3 minutes, none unfinished
  in 120).
- Selling pays half the gold, not within 5 s of damage, no bounty for the enemy.
- Strike Beacon: a building that gives an additional Strike.
- A full-screen button, where the browser allows it.
- Not in v1, maybe later: a castle shop (the genre's sells team-wide damage and speed boosts for the rest
  of the match, 30-second double and quadruple damage, building repair, and food for a second legendary).
  Later or never: buildings that bombard the enemy base (the genre has them: Artillery does 300-400 siege
  damage every 12 s inside the enemy base).
- An enemy army summary for now, read off the enemy's unit buildings, not its units on the field; later,
  scouting should be a skill, so it already depends on what you can see.

**Units and balance**
- Balanced does not mean a 50% win rate: each faction can win by playing to its strengths and the other's
  weaknesses, and none wins without playing strategically.
- No tech buildings, and no number of buildings to have first. Tier 2 is dear and tier 3 dearer still; that
  price is what makes a rush something the other player can punish.
- Legendaries are stronger than their price, but you cannot have one up all the time: one alive at a
  time, and a full timer (42 to 50 s) after it dies. That is why they got 2 to 2.5 times the health and
  damage: at 15% more, building one lost matches.
- Units that are hard to hit cost more for the same stats: a quarter more for flying now, and for hiding once a
  faction has it.
- Splash against Sporadia is left alone, though it only partly answers Division (1.34 to 1.20 times the
  gold); an enemy front line answers it better.
- Mass Ranged is left as it is: a Strike, splash and units that reach the back row answer it.
- Attack against armor type decides more than anything else, before traits. Units are balanced by
  value per gold, army mix against army mix, with modest raw stats.
- Siege does half damage to units and full damage to buildings. An army without siege can still win.
- Armor amounts and magic resist come on top of the type, kept small.
- A unit keeps its target until that dies (the genre switches to the nearest).
- Ranged, Caster, Flyer and towers hit air; Line and Siege do not, unless a unit's card says otherwise.
- An army cap of 50 per side. Units take room by their price, and more if they have an ability.
- The back row is any unit with attack range 1.8 or more. Several ways to reach it, a different mix
  per faction, each with a counter.
- Mechanics are general, with settings; factions give them their own name and look.

**Factions** (details in docs/factions.md)
- 5 planned, 3 first: Clockwork, Sporadia and Animal Kingdom (all built). Shared roles, tweaked per
  faction, plus a trait and a unique unit. A faction may change the armor type of at most 2 roles.
- To start with, 10 buildings to place, 5 upgrades and 12 unit types each. Every faction trains the
  same number of unit types, but not the same ones: an extra unit of one kind is fine where the theme
  fits, a faction with no flyer gets more ground variety, and Clockwork has 11 to place and 4 upgrades.
- **Clockwork's Sniper** (own building, in place of the Siege Crawler): slow heavy Pierce shots, reach 3
  (it may outrange the towers, whose armor resists Pierce), back row first, cannot hit flyers, and is
  back row itself so the Panther and strikes reach it. **Rail Gun** in place of the Steam Rifle: Pierce,
  hits air, and its shot goes through to units up to 2 cells behind the first.
- **Sporadia's Drifters burst once:** flyers only take damage; over a ground army they go to the back row;
  either way they drop two Cap Bed copies (post-split units, stronger with the Nursery Log).
- **Decided 23 Dec, later:** the Strike is back after 6 minutes, twice at most (a cap on returns, not a
  cutoff at minute 12). Faction 4 is called Tidehunters. Proving Grounds stays in the menu. Magic that
  stands in the front row (Gas Skunk) is fine; the Normal computer playing Animal Kingdom badly is fine;
  the rare computer stand-offs are fine. Clockwork gets no second Sniper type; massing Snipers is a
  legitimate answer to caster rushes (balance means plausible answers exist, not a 50% win rate).
- **Tidehunters, decided 24 Dec:** the computer winning little with them is fine (a faction with a
  high skill ceiling). The front line stays in Medium armor. Harpooners pull the farthest enemy in reach (0.3 cells, C34) and the Master
  Harpooner is weaker than the rest (8% accepted; it is about 14% now, C30). The casters are not cut (decided: cut, nothing they had beat Clockwork's Rail Guns). Bought animals
  are a herd of their own and evolve by what kills them. The Cutthroat must not kill a back-row unit
  in one hit. Plunder pays extra for units only, not buildings.
- **A fault in the balance tool, found and fixed 24 Dec.** From the commit that added the Tidehunters
  until then, `tools/openings.mjs` skipped the plan step "upgrade the oldest building", so every plan
  with it never upgraded. The game was not affected; every plan measurement and balance check made in
  between was. All 25 pairings were checked again after the fix. The tool now stops if that step
  does nothing.
- **Decided 24 Dec, second round:** Evolution changes armor (C21). Tidehunters get one free unit for
  every finished building they destroy that trains one. The Mortar Walker stays at 96 damage. Pixel
  art: samples drawn by Claude first.
- **Decided 26 Dec:** pixel art drawn by hand, about 20 pixels tall with a dark outline, each unit
  as distinctive in shape as it can be. Whose a unit is shows as a ring on the ground under it in
  the team colour (blue yours, red the enemy's); its body is in its faction's colours, and only
  small trim takes the team colour. The stand-ins for units not drawn yet are in their faction's
  colour too, with a team-coloured outline. Animal Kingdom's price for Evolution (units 7.5% below
  their price) is judged by playing.
- **Flyers evolve like every other animal (26 Dec):** no exception for birds (you: rather that
  than a rule with exceptions, if balance holds). It held with one change, which is mine and yours
  to confirm: the Net Thrower's attack became Chaos, 36 (was Pierce, 26). Without it Tidehunters
  had no answer to Animal Kingdom's flyer rush once the birds grew Heavy armor (README, Tuning
  notes). The computer now counts a Net Thrower's damage as 2.75 times what its price buys
  elsewhere (36 against a Harpooner's 13); without that it stopped building Net Lofts.
- **Decided 25 Dec:** The free unit for a destroyed building: only a finished building
  gives one; it is what the building trained when it fell; it appears where the building stood, at
  full health, as if bought; no room under the army cap, no unit; a building that burned down gives
  none. The menu chooses factions from two lists, each with one line on what sets the chosen faction
  apart (`quirk` in the faction file, 34 characters at most). Every faction has its own colour
  scheme so that its units stand out in a mixed fight (in each faction file's `look`): Clockwork
  brass and steel, Sporadia pink and cream, Animal Kingdom grey with neon green, Tidehunters teal
  with sand.
- **One-hit kills (24 Dec):** no unit kills a unit of its own tier or above in one hit, unless it blows
  up doing so (Bombers, Drifters). A tier 3 unit killing a tier 1 unit in one hit is fine: that is
  scale, judged by relative gold, not burst. A test holds this (`tests/factions.test.js`).
- **Siege (24 Dec):** stays at half damage to units, and every siege unit has a minimum range (1 cell;
  the Mortar Walker had it already). Clockwork's Mortar Walker hits for 96, not 125 (C26). Warcraft 3 for comparison: siege is not cut
  against units across the board (150% to buildings, 50% to Medium armor and heroes, full to most
  other armor in The Frozen Throne).
- **Looks:** Clockwork steampunk; Sporadia very, very cute; Animal Kingdom cyborg animals; Tidehunters
  humanoid sea creatures as pirates.
- **Animal Kingdom's units have machine-flavoured names** (Plated Tapir, Quillshot, Gas Skunk, Jet Hawk,
  Piston Gorilla, Springclaw Panther, The Iron Mammoth and so on); its buildings keep theirs.
- **Small marks next to a building's price** say what its unit is before any tap: flies, can hit flyers,
  area damage, goes for the back row, special ability.
- **The build sheet says what each unit is and does** in a few words (role, flying, area damage,
  abilities) before its numbers; the same line is on the details card.
- **Clockwork:** Salvage (repair from fallen allies within 1 cell, so it fights in a tight group) and
  the Trojan Horse, a walking spawn building: it stops 2 cells short of enemy units and lets out a suicide
  bomber with 1 HP every 6 s; destroyed, it lets out none.
- **Sporadia:** Division (everything but the legendary splits in two on its first death) and the raiser
  (marked enemies that die within about 3 s come back on its side at half HP; not legendaries).
- **Animal Kingdom:** mammals and birds only. Evolution (new animals wear the armor that the attack type which
  killed the most is worst against, rechecked every minute; a support building makes that every 40 s).
 
  Rhino, porcupine, hawk, gorilla, mammoth, and a skunk as a bulky melee caster with damage over time in an
  area (a cloud of 3 s that does not add up). Tapir > Rhino, Hawk > Eagle > Teratorn as its tier 3, and a
  Panther that leaps onto the back row as its unique unit. No armor type changed.
- **Tidehunters** (faction 4, built): more bounty per kill, a little less building income, slightly
  weaker units, and a market that sells the enemy's unit types (those it has a finished building for,
  never legendaries) one at a time on a cooldown; bought units keep their faction's trait. High risk,
  high reward: good only when played well. No flyer, more against flyers instead. Roster: Deckhand >
  Bosun (Medium armor), Harpooner > Master Harpooner (the harpoon pulls; not Heavy armor), Tide Caller >
  Storm Caller, Powder Monkey, Net Thrower (a quarter damage to anything but flyers), Chain-shot Gunner,
  Cutthroat (invisible until its first attack), Black Market, The Kraken (hits flyers). The market
  counts as one of the 12 unit types. Market price and cooldown accepted in principle, values to be
  tested.
- **No detector units.** Towers see hidden units as far as they shoot.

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
