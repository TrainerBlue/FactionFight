# Hand-drawn pixel sprites, as rows of letters (one letter = one pixel, '.' = empty).
# Used by tools/pixel-art.py (the game's unit images) and tools/pixel-samples.py (sample sheets).
# Letters: o outline, b/B/d brass (main, light, dark), s/S/k steel (main, light, dark),
# t/T team colour (dark, light), e glow, g gold, r rust, w white, p purple.
PAL={'o':'#2a1d14','b':'#c8923a','B':'#ecc96c','d':'#8a5a24','s':'#8f9aa3','S':'#cfd8de','k':'#4d565e','t':'#3f7fd6','T':'#8fbcf5','g':'#ffe27a','e':'#7df0ff','r':'#b5532a','w':'#ffffff','p':'#6b4a8a'}
def mirror(rows):  # left half given; mirror to make a symmetric front view
    return [r+r[::-1] for r in rows]
SPR={}
SPR['Brass Guard']=mirror([
"......oooo",
".....obBBb",
"....obBBbb",
"....obeebb",
"....oobbbb",
"...oootttt",
"..obboTttt",
".obBbobbbb",
".obbbobBbb",
".obbbobbbb",
".odbdobbbd",
"..oodobddd",
"....oobboo",
"....obbo..",
"....obbo..",
"....odbo..",
"...ooddo..",
"...obbbo..",
"...ooooo..",
])
SPR['Rivet Gunner']=[
"......oooooo........",
".....obBBBBbo.......",
".....obbeebbo.......",
".....obbbbbbo.......",
"......otttto........",
"....oobTttbboo......",
"...obbbbbbbbbbooooo.",
"...obBbbbbbbkkssssSo",
"...obbbbbbbbkkssssSo",
"...obbdbbbbdbbooooo.",
"....oodbbbbdoo......",
"......obbbbo........",
"......obddbo........",
".....obbo.obbo......",
".....obbo.obbo......",
".....odbo.odbo......",
"....ooddo.oddoo.....",
"....obbbo.obbbo.....",
"....ooooo.ooooo.....",
]
SPR['Sniper']=[
"........oooo............",
".......okkkko...........",
"......okkeekko..........",
"......okkkkkko..........",
".......otttto...........",
".....oobTttbboo.........",
"....obbbbbbbbbbooooooooo",
"....obBbbbkkssssssssssSo",
"....obbbbbkkooooooooooo.",
"....obbdbbbbdo..........",
".....oodbbbdo...........",
"......obbbbo............",
"......obddbo............",
".....obbooobbo..........",
"....obbo...obbo.........",
"....odbo...odbo.........",
"...ooddo...oddoo........",
"...obbbo...obbbo........",
"...ooooo...ooooo........",
]
SPR['Spark Coil']=mirror([
".......ogg",
"......ogew",
"......ogee",
".......ogg",
"........os",
".......oSs",
"......osss",
".......oSs",
"......osss",
".......oSs",
"....oooott",
"...obbbTtt",
"..obBbbbbb",
"..obbbbbbb",
"..odbbbbdd",
"...oodddoo",
"..obbo.obb",
"..oooo.ooo",
])
SPR['Mortar Walker']=mirror([
"........ok",
".......okk",
"......okks",
"......okkS",
"......okks",
".....ookkk",
"...oobbttt",
"..obBbbTtt",
".obBbbbbbb",
".obbbbbbbb",
".obbbbbbbd",
".odbbbbddd",
"..oodddooo",
"..obo..obo",
".obbo..obb",
".obo...obo",
"obbo..obbo",
"oooo..oooo",
])
SPR['Gyrocopter']=mirror([
"SSSSSSSSSS",
"ossssssssS",
".oooooooos",
".........o",
"......oooo",
"....oobBBb",
"...obBeeeb",
"..obbbeeeb",
"..obbbbbbb",
"..otttbbbb",
"..oTttbbbd",
"...odbbbdd",
"....oodddo",
"......oooo",
".....oko..",
"....okkooo",
"....oooooo",
])
# One front-line unit per faction, each in its faction's colours.
# Letters here: o outline, a main, A light, d dark, x second colour, e eye or glow, w white, t/T team colour.
FAC={'Clockwork: brass and steel':{'a':'#c8923a','A':'#ecc96c','d':'#8a5a24','x':'#8f9aa3','e':'#7df0ff'},
     'Sporadia: pink and cream':{'a':'#ef9ab8','A':'#fbd0de','d':'#c9668c','x':'#fff1d6','e':'#3a2a3a'},
     'Animal Kingdom: grey and neon green':{'a':'#7c8088','A':'#aab0b8','d':'#50545c','x':'#3c4048','e':'#7dff6a'},
     'Tidehunters: teal and sand':{'a':'#2fa39a','A':'#74dccd','d':'#1c6b68','x':'#e8d9a8','e':'#ffe27a'}}
TEAM={'blue':('#3f7fd6','#8fbcf5'),'red':('#e5484d','#f7a3a5')}
UNIT={}
UNIT['Clockwork: brass and steel']=[r.replace('b','a').replace('B','A') for r in SPR['Brass Guard']]
UNIT['Sporadia: pink and cream']=mirror([
"......oooo","....ooaaaa","...oaaAAaa","..oaAAaawa",".oaaAaaaaa",".oaawaaaaa",".oaaaaaawa",".odaaaaaad","..oooooooo",
"....oxxxxx","....oxxexx","....oxxxxx","...ootttTt","...oxxxxxx","...oxxxxxx","....oxxxxx","....oxxxo.","....ooooo."])
UNIT['Animal Kingdom: grey and neon green']=mirror([
"..oo......",".oaao.oooo",".oaaooaaaa","..oaaaAAaa","..oaaAAaaa","..oaaeeaaa","..oaaaaaaa","...oaaaadd","..ooxxaddd",
".otttxaddd",".oTttaaoee",".oaaaaaooo",".oaxaaaaaa",".odxaaadda","..ooaaoooo","..oaao....","..oaao....","..oddo....","..oooo...."])
UNIT['Tidehunters: teal and sand']=mirror([
".........o","........oA","......oooa",".....ottTt",".....otttt",".....oaeaa",".....oaaaa","....ooodaa","...oaaoxxx",
"..oaAaoxxx","..oaaaoxxx","..oaaoooxx","...oo.oddd","......oaao","......oaao","......oaao",".....ooaao",".....oaaao",".....ooooo"])
# More units, by asset id: (faction palette, rows). Extra letters: p lilac or purple, k black, n brown, y yellow.
EXTRA={'p':'#b79cf0','k':'#23252b','n':'#8a5a34','y':'#ffd257','g':'#9be36b'}
MORE={}
S_,A_,T_='Sporadia: pink and cream','Animal Kingdom: grey and neon green','Tidehunters: teal and sand'
MORE['unit/sporadia/slinger']=(S_,mirror([   # tall pointed cap, slim
".......o","......oa","......oA",".....oaA",".....oaa","....oaAa","....oawa","...oaaaa","..oaaaaw","..odaaaa","...ooooo",
"....oxxx","....oxex","....oxxx","....otTt","....oxxx",".....oxx",".....oxo",".....ooo"]))
MORE['unit/sporadia/moldling']=(S_,mirror([  # hooded, in a cloak of lilac mold
"....oooo","...opppp","..opppAp","..opoooo",".oppoxxx",".oppoxex",".oppoxxx",".opppooo","..oppttT",".opppppp",".opApppp",
"opppppAp","opppppAp","oppApppp",".opppppp","..oooooo"]))
MORE['unit/animal/porcupine']=(A_,[           # facing right, a rack of steel quills on its back
"..o..o..o..o......","..oA.oA.oA.oA.....","...oA.oA.oA.oA....","....oAoAoAoAoooo..","...ooxxxxxxxoaaao.","..oaaxtTtTxxaaAaao",
".oaaaaxxxxxaaaeeao","oaaaaaaaaaaaaaaaoo",".oaaaaaaaaaaaaddo.","..odaaoooooaaao...","..odao....odao....","..oooo....oooo...."])
MORE['unit/animal/skunk']=(A_,[               # facing right, striped, tail up with a spray nozzle
"..ooo.............",".okwko............","okwwkko...........","okwkkxo...........","okwko.o.....oooo..","okwko.....ookkkko.",
"okwkooooooowwkkeeo","okwwwwwwwwwkkkkkko",".okkkkkkkkkkkkkoo.",".okgtTtgkkkkkko...","..okkkoooookkko...","..okko....okko....","..oooo....oooo...."])
MORE['unit/tide/harpooner']=(T_,[             # lean eel-folk, a long harpoon held upright
"..........o...","....ooo..oxo..","...oaAao.oxo..","..oaaeaao.o...","..oaaaaao.n...","...ottTo..n...","...oaaao..n...","..oaxxaaoon...",
".oaoxxoaaan...",".oaoxxo.oon...",".ooodddo..n...","...oaao...n...","...oaao...n...","...oaao...n...","...oaaoo..o...","...oaaao......","...ooooo......"])
MORE['unit/tide/tidecaller']=(T_,mirror([     # hooded sea witch, fin ears, a conch held up
".....ooo","....oddd","..o.oddd",".oAooddd",".oaoodea","..oooaaa","....oott","...odddd","..oddddx","..odddxx",".odddddx",".odddddd","odddAddd","oddddddd",".ooooooo"]))
MORE['unit/animal/hawk']=(A_,[                # in flight, facing right: one metal wing up, yellow beak and talons
"......oo..........",".....oAAo.........","....oAxAAo........","....oAxxAAo.......",".....oAxxAAo..oo..","..oo..oAxxAoonnwo.",
".onnooonnnnnnneyyo","onnnnnnnnnnntTnoo.",".oonnnnnnnnnnno...","...ooonnnnnoo.....",".....oyoyo........",".....o.o.o........"])
MORE['unit/sporadia/drifter']=(S_,mirror([    # a floating puffball with big eyes, on a string
"....ooooo","..ooaaAAa",".oaaAAaaa",".oaAaaaaa","oaaaaaaaa","oaaawwaaa","oaaaweaaa","oaaaaaaaa","oaddaaaao",".oaaaaatT",".oaaaaaaa","..ooaaaaa","....ooooo",".......oo","........x","........x"]))
MORE['unit/sporadia/burstcap']=(S_,mirror([   # squat, four legs, a crater in its shell
"......ooo","....oodee","...oaadde","..oaAaaad",".oaAaaawa",".oaaaaaaa","oadaaaaaa","ooooooooo","oxxexxxxx","oxxxxttTt",".oxxooxxo",".ooo.ooo."]))
MORE['unit/animal/gorilla']=(A_,mirror([      # upright, two huge metal arms holding a boulder overhead
".....oooo","....onnnn","....onndn",".oo..oooo","oAAo.okkk","oAxo.okee","oAxookkkk","oAxxokkkk",".oAxxkkkk","..oxkkttT","...okkkkk","...okkkkk","...okkook","...okko.o","...oooo.."]))
MORE['unit/tide/powder']=(T_,[                # small crab-folk rolling a keg with a lit fuse
"..o..o..........",".oeo.oeo....y...","..o...o....o....",".oaaaaao..onno..","oaAaaaaaoonnnno.","oattTtaaoxnnnnxo","oaaaaaaaoxnnnnxo",".oadddaoaonnnno.","o.o.o.o.o.onno..","..........oo...."])
MORE['unit/tide/netter']=(T_,mirror([         # frog-folk, a net swung overhead
"..ooooox",".oxoxoxo","..ooooox",".o...ooo",".o..oaAa",".o.oawea",".oooaaaa","..oattTt","...oaxxx","...oaxxx","...oaaaa","..oaao.o","..oooo.."]))
# which unit of the game each sprite is
IDS={'Brass Guard':'unit/clockwork/guard','Rivet Gunner':'unit/clockwork/gunner','Sniper':'unit/clockwork/sniper','Spark Coil':'unit/clockwork/spark','Mortar Walker':'unit/clockwork/mortar','Gyrocopter':'unit/clockwork/gyro'}
FACTION_IDS={'Sporadia: pink and cream':'unit/sporadia/capling','Animal Kingdom: grey and neon green':'unit/animal/tapir','Tidehunters: teal and sand':'unit/tide/deckhand'}
