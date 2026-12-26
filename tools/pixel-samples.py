# Hand-drawn pixel samples (Clockwork units) for judging a style; not used by the game. Run from the repository root:
#   python3 tools/pixel-samples.py   -> docs/art-samples/
from PIL import Image, ImageDraw, ImageFont
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixel_sprites import PAL, mirror, SPR, FAC, TEAM, UNIT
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
