# Writes the game's unit images from the hand-drawn pixel sprites in tools/pixel_sprites.py:
# a strip of four 128 x 128 frames (walk, walk, attack, attack) and its team mask, as
# src/assets/catalog.js asks for. Run from the repository root:  python3 tools/pixel-art.py
# Then mark the unit 'final' in STATUS in src/assets/catalog.js and run node tools/assets.mjs.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from pixel_sprites import PAL, SPR, IDS, FAC, UNIT, FACTION_IDS, MORE, EXTRA
FRAME=128; GREY={'t':'#8f8f8f','T':'#e8e8e8'}  # team parts in neutral grey: the game tints them
rgb=lambda h: tuple(int(h[i:i+2],16) for i in (1,3,5))
JOBS=[(SPR[n],PAL,a) for n,a in IDS.items()]+[(UNIT[n],{**FAC[n],'o':'#2a1d14','w':'#ffffff'},a) for n,a in FACTION_IDS.items()]+[(rows,{**EXTRA,**FAC[f],'o':'#2a1d14','w':'#ffffff'},a) for a,(f,rows) in MORE.items()]
for rows,PAL,asset in JOBS:
    w=max(len(r) for r in rows); h=len(rows); sc=min(FRAME//(w+3), FRAME//(h+2))
    strip=Image.new('RGBA',(FRAME*4,FRAME),(0,0,0,0)); mask=Image.new('RGBA',(FRAME*4,FRAME),(0,0,0,0))
    for f,(dx,dy) in enumerate([(0,0),(0,-1),(1,-1),(2,0)]):  # a bob for the walk, a lunge for the attack
        im=Image.new('RGBA',(w+3,h+2),(0,0,0,0)); mk=Image.new('RGBA',(w+3,h+2),(0,0,0,0))
        for y,r in enumerate(rows):
            for x,c in enumerate(r):
                if c=='.': continue
                im.putpixel((x+dx,y+1+dy),rgb(GREY.get(c) or PAL[c])+(255,))
                if c in GREY: mk.putpixel((x+dx,y+1+dy),(255,255,255,255))
        big=im.resize((im.width*sc,im.height*sc),Image.NEAREST); bm=mk.resize(big.size,Image.NEAREST)
        at=(f*FRAME+(FRAME-big.width)//2,(FRAME-big.height)//2)
        strip.paste(big,at,big); mask.paste(bm,at,bm)
    path='assets/'+asset+'.png'; strip.save(path); mask.save(path[:-4]+'.team.png'); print(path)
    Image.open(path).crop((0,0,FRAME,FRAME)).save(os.environ['PREVIEW']+'/'+asset.replace('/','-')+'.png') if os.environ.get('PREVIEW') else None
