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
