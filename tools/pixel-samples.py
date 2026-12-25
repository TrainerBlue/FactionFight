# Hand-drawn pixel samples (Clockwork units) for judging a style; not used by the game. Run from the repository root:
#   python3 tools/pixel-samples.py   -> docs/art-samples/
from PIL import Image, ImageDraw, ImageFont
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
SC=10
font=ImageFont.load_default()
names=list(SPR); W=sum(max(len(r) for r in SPR[n])*SC+40 for n in names)+40; H=24*SC+110
sheet=Image.new('RGB',(W,H),'#5d7a4a')
d=ImageDraw.Draw(sheet); x=40
for n in names:
    rows=SPR[n]; w=max(len(r) for r in rows); h=len(rows)
    im=Image.new('RGBA',(w,h),(0,0,0,0))
    for y,r in enumerate(rows):
        for xx,c in enumerate(r):
            if c!='.': im.putpixel((xx,y),tuple(int(PAL[c][i:i+2],16) for i in (1,3,5))+(255,))
    im.save(f'docs/art-samples/{n.lower().replace(" ","-")}.png')
    big=im.resize((w*SC,h*SC),Image.NEAREST); y0=30+(24-h)*SC
    d.ellipse((x+w*SC*0.15,y0+h*SC-14,x+w*SC*0.85,y0+h*SC+10),fill='#4a633b')
    sheet.paste(big,(x,y0),big)
    small=im.resize((w*2,h*2),Image.NEAREST); sheet.paste(small,(x,H-62),small)
    d.text((x+w*2+8,H-50),n,fill='white',font=font)
    x+=w*SC+40
sheet.save('docs/art-samples/clockwork-sheet.png')
print(sheet.size)

# ---- second sheet: one front-line unit per faction, each faction in its own colours, both team colours ----
# letters: o outline, a main, A light, d dark, x second colour, e eye or glow, w white, t/T team colour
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
def draw(rows, pal):
    im=Image.new('RGBA',(max(len(r) for r in rows),len(rows)),(0,0,0,0))
    for y,r in enumerate(rows):
        for x,c in enumerate(r):
            if c!='.': im.putpixel((x,y),tuple(int(pal[c][i:i+2],16) for i in (1,3,5))+(255,))
    return im
SC2=8; W2=40+len(FAC)*(2*20*SC2+70); H2=20*SC2+150
sheet=Image.new('RGB',(W2,H2),'#5d7a4a'); d=ImageDraw.Draw(sheet); x=40; small=[]
for name,pal in FAC.items():
    for team,(t,T) in TEAM.items():
        im=draw(UNIT[name],{**pal,'o':'#2a1d14','w':'#ffffff','t':t,'T':T}); small.append(im)
        im.save(f"docs/art-samples/faction-{name.split(':')[0].lower().replace(' ','-')}-{team}.png")
        big=im.resize((im.width*SC2,im.height*SC2),Image.NEAREST); y0=20+(20-im.height)*SC2
        d.ellipse((x+20,y0+big.height-10,x+big.width-20,y0+big.height+8),fill='#4a633b'); sheet.paste(big,(x,y0),big); x+=big.width+10
    d.text((x-2*20*SC2-20,20*SC2+34),name,fill='white',font=font); x+=50
# a melee at about game size: blue team's factions on the left, red on the right, mixed in the middle
import random; random.seed(3)
for i in range(46):
    im=small[random.randrange(len(small))]; s2=im.resize((im.width*2,im.height*2),Image.NEAREST)
    sheet.paste(s2,(60+i*((W2-160)//46)+random.randrange(-6,6),H2-78+random.randrange(-8,8)),s2)
sheet.save('docs/art-samples/factions-sheet.png'); print(sheet.size)
