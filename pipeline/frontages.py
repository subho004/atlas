"""Illustrative storefronts and residential details in the close-range layer."""
import io
from pathlib import Path
from random import Random
from shutil import which
from subprocess import check_output

from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter

from fixtures import Frame
from street_hardware import shutter, utility


# Category illustrations, never listings of specific businesses at these addresses.
SHOPS = (
    ("ಕಾಫಿ", "FILTER COFFEE", (104,47,32)),
    ("ಹಣ್ಣು", "FRESH FRUIT", (30,92,91)),
    ("ಪುಸ್ತಕ", "BOOK STORE", (41,65,99)),
    ("ಬೇಕರಿ", "BAKERY", (143,67,31)),
    ("ಹೂವು", "FLOWERS", (137,53,81)),
    ("ಚಹಾ", "TEA HOUSE", (27,92,95)),
    ("ಬಟ್ಟೆ", "TEXTILES", (75,48,85)),
    ("ಸಿಹಿ", "SWEETS", (159,47,38)),
)
MOTIFS = ((242,193,106),(224,238,211),(249,202,121),(251,221,166))
WINDOW = (228,228,225)
METAL = (61,57,54)
KANNADA = Path("/System/Library/Fonts/NotoSansKannada.ttc")


def lettering(image, english, local, x, y):
    draw = ImageDraw.Draw(image)
    renderer = which("hb-view")
    bilingual = renderer and KANNADA.is_file()
    if bilingual:
        raw = check_output([renderer,str(KANNADA),local,"--font-size=42",
                            "--margin=1","--output-format=png"])
        alpha = ImageOps.invert(Image.open(io.BytesIO(raw)).convert("L"))
        alpha = alpha.crop(alpha.getbbox())
        alpha.thumbnail((164,24), Image.Resampling.LANCZOS)
        alpha = alpha.filter(ImageFilter.MaxFilter(3)).point(lambda a: min(255,a*1.55))
        image.paste((255,247,217),(x-alpha.width//2,y-22),alpha)
    family = Path("/System/Library/Fonts/Supplemental/Georgia Bold.ttf")
    size = 16 if len(english)>11 else 19
    font = ImageFont.truetype(str(family),size) if family.is_file() else ImageFont.load_default(size=size)
    baseline = y+13 if bilingual else y
    draw.text((x+1,baseline+2),english,anchor="mm",font=font,fill="#291e1b")
    draw.text((x,baseline),english,anchor="mm",font=font,fill="#fff7d6")


def sign(i):
    local,english,color = SHOPS[i]
    image = Image.new("RGB",(256,64),color)
    d = ImageDraw.Draw(image)
    ink = MOTIFS[i%4]
    d.rectangle((3,3,252,60),outline=ink,width=1)
    for a in (7,247):
        for b in (7,56):
            d.polygon([(a-3,b),(a,b-3),(a+3,b),(a,b+3)],fill=ink)
    d.line((61,10,61,53),fill=ink)
    for x in (71,211):
        d.line((x,20,x+29,20),fill=ink)
    if i in (0,5):
        d.arc((33,24,53,40),270,90,fill=ink,width=3)
        d.rounded_rectangle((16,24,43,43),radius=6,fill=ink)
        d.line((12,46,49,46),fill=ink,width=3)
        for x in (23,30,37):
            d.line([(x,20),(x-2,16),(x,11)],fill=ink,width=2)
    elif i==1:
        d.ellipse((16,18,46,48),fill=ink)
        d.polygon([(30,18),(38,9),(51,10),(43,16)],fill=ink)
        d.arc((20,22,41,43),100,200,fill=color,width=2)
    elif i==6:
        for k in range(3):
            y=12+k*14
            d.rounded_rectangle((12,y,51,y+10),4,fill=ink)
            d.line((36,y,36,y+10),fill=color,width=2)
            d.line((40,y,40,y+10),fill=color)
    elif i==7:
        for x,y in ((21,33),(42,33),(32,18)):
            d.ellipse((x-9,y-9,x+9,y+9),fill=ink)
            d.arc((x-5,y-5,x+5,y+5),180,270,fill=color,width=2)
        d.polygon([(9,43),(54,43),(47,50),(16,50)],fill=ink)
    elif i==2:
        for x,s in [(13,-1),(32,1)]:
            d.polygon([(x,18),(x+16,18-5*s),(x+16,45-5*s),(x,45)],fill=ink)
            for k in (0,5,10):
                d.line((x+3,26+k,x+13,26+k-3*s),fill=color)
    elif i==3:
        d.ellipse((12,20,52,45),fill=ink)
        for x in (17,26,35):
            d.line((x,21,x+7,31),fill=color,width=3)
    else:
        for x,y in [(22,34),(42,34),(32,23),(32,42)]:
            d.ellipse((x-8,y-8,x+8,y+8),fill=ink)
        d.ellipse((26,26,38,38),fill=color)
        d.ellipse((29,29,35,35),fill=ink)
    lettering(image,english,local,156,31)
    return image.quantize(9).convert("RGB")


def display(i):
    """A one-point shop interior. Each pane serves two related sign variants."""
    rng = Random(120+i)
    image = Image.new("RGB",(256,128),"#39251f")
    d = ImageDraw.Draw(image)
    rect, line, poly, oval = d.rectangle, d.line, d.polygon, d.ellipse
    dark, wood, gold, light = "#271e1c","#8f4d31","#dba45f","#fff5c7"
    accent = ("#246661","#923926","#73364b","#b4542e")[i]
    # Aisle recedes to the back wall. Pale stone floor reflects the overhead lamps.
    rect((0,20,255,90),("#a47754","#774534","#846953","#bd8151")[i])
    poly([(0,0),(256,0),(206,23),(50,23)],"#673827")
    poly([(0,128),(256,128),(206,87),(50,87)],"#ce945b")
    for x in range(-60,321,52):
        line((x,128,128+(x-128)*.45,87),"#90542e")
    for y in (92,101,115):
        line((0,y,256,y),"#90542e")
    for x in (0,256):
        u = 50 if not x else 206
        poly([(x,0),(u,23),(u,87),(x,128)],"#693828")
        for y in (28,48,68):
            line((x,2*y-54,u,y),gold,2)
        line((u,23,u,87),dark,4)
    for y,w in ((18,14),(8,24)):
        for x in (94,162):
            line((x-w,y,x+w,y),light,2)
    rect((101,28,150,87),dark)
    rect((106,32,145,86),"#503026")
    rect((110,34,132,84),"#312727")
    rect((110,35,131,37),gold)
    for x in (55,155):
        rect((x,30,x+45,82),"#452922")
        for y in (43,58,73):
            line((x,y,x+45,y),gold,2)
            line((x,y+2,x+45,y+2),dark,2)
            for k in range(x+3,x+40,7):
                h = rng.randrange(6,11)
                shade = rng.choice([accent,"#cb5b29","#df9d44","#72966b","#e4bf84"])
                rect((k,y-h,k+4,y-2),shade)
                line((k,y-h+2,k+3,y-h+2),light)
    # Deep wooden counter, with a recess under the top casting a long shadow.
    def counter(x,end,y):
        rect((x,y,end,117),dark)
        for a in range(x+3,end-5,9):
            rect((a,y+7,a+7,112),wood)
            line((a,y+7,a,112),gold)
        rect((x,y,end,y+2),light)
        line((x,y+3,end,y+3),gold)
    def vessel(x,y,w,h,color):
        rect((x-w,y-h,x+w,y),color)
        rect((x-w,y-h,x-w+2,y),dark)
        line((x+w-2,y-h,x+w-2,y),light,2)
        oval((x-w,y-h-2,x+w,y-h+2),gold)
        line((x-w,y-2,x+w,y-2),dark)
    def flowers(x,y):
        vessel(x,y,9,17,"#619383")
        for _ in range(36):
            u,v = x+rng.randint(-15,15), y-rng.randint(21,41)
            line((x,y-16,u,v),"#507636",2)
            oval((u-4,v-3,u+4,v+3),rng.choice(["#ed7833","#ae303c","#e9326a",light]))
            oval((u-2,v-2,u+1,v),gold)

    if i == 0:
        counter(24,202,79)
        # Brass coffee filters, cup stack, rate board and buckets of cut flowers.
        rect((81,28,152,54),"#25352e",gold,2)
        for y in range(34,52,5):
            for x in (86,119):
                line((x,y,x+rng.randint(10,19),y),light)
                line((x+23,y,x+27,y),gold)
        for x,h in ((43,36),(68,27)):
            vessel(x,78,10,h,"#c7863d")
            rect((x-3,74-h,x+3,76-h),dark)
            line((x-10,64,x+10,64),dark,2)
            line((x,69,x,75),light,3)
        for x in (91,105,119):
            for y in range(76,61,-5):
                poly([(x-6,y-5),(x+6,y-5),(x+4,y),(x-4,y)],light)
                line((x-5,y,x+5,y),wood)
        for x,y in ((18,103),(177,78),(222,94),(197,113)):
            flowers(x,y)
    elif i == 1:
        # Hanging bunches, a steel tea urn, tilted wooden bins and a clear centre aisle.
        for x,y in ((21,31),(44,42),(224,37),(199,27)):
            line((x,0,x,y),"#78802e",3)
            for j in range(3):
                for k in (-1,1):
                    u,v = x+k*(10-j*2),y+j*7
                    d.arc((u-7,v-8,u+7,v+6),30,160,"#ffc726",5)
                    d.arc((u-7,v-8,u+7,v+6),30,160,light)
        counter(70,170,75)
        vessel(128,74,13,31,"#a1a39e")
        line((116,61,139,61),dark,2)
        for x in (92,104,151):
            vessel(x,74,4,9,"#b95529")
        produce = [("#f44821","#982822",5),("#ff9724","#c0510e",6),
                   ("#a2c33e","#41622b",7),("#e3bc33","#96671e",6),
                   ("#703760","#402437",4),("#9fb447","#395f35",8),
                   ("#dd3445","#8c1f35",6),("#f4ae33","#9a6218",7)]
        for start in (2,159):
            for row,y in enumerate((77,102)):
                for a in range(2):
                    x = start+a*47
                    rect((x,y-17,x+45,y+11),dark)
                    tone,shade,r = produce.pop()
                    for j in range(3):
                        for k in range(x+r,x+44-r,2*r-1):
                            u = k+rng.randint(-2,3)
                            v = y-17+6*j+rng.randint(-3,2)
                            oval((u-r,v-r,u+r,v+r),shade)
                            oval((u-r,v-r,u+r-1,v+r-3),tone)
                            line((u-2,v-3,u,v-4),light,2)
                    rect((x,y,x+44,y+7),wood)
                    line((x,y,x+44,y),gold,2)
                    rect((x+15,y-2,x+26,y+5),light)
                    line((x+18,y+1,x+23,y+1),dark)
    elif i == 2:
        # Upright spines and uneven piles of folded cloth with contrasting selvedges.
        fabrics = ["#ed9640","#882846","#c74236","#227779","#9a9c59","#4986a1","#eacf9d"]
        for x,end in ((4,77),(171,252)):
            rect((x,16,end,111),dark)
            for y in (46,73,100):
                a=x+3
                while a<end-6:
                    w,h = rng.randint(3,8),rng.randint(13,23)
                    rect((a,y-h,a+w-1,y-1),rng.choice(fabrics))
                    line((a,y-h+3,a+w-2,y-h+3),gold)
                    line((a+2,y-6,a+w-2,y-6),light)
                    a += w+1
                line((x,y,end,y),gold,2)
        counter(83,161,75)
        for x,y in ((98,73),(145,73),(60,110),(187,115),(222,111)):
            for j in range(rng.randint(4,9)):
                w = rng.randint(13,20)
                d.rounded_rectangle((x-w,y-5,x+w,y),2,rng.choice(fabrics),dark)
                line((x+w-6,y-4,x+w-6,y-1),light,2)
                y -= 5
    else:
        # Lit, stepped bakery case. Alternating trays of buns, milk sweets and iced cakes.
        rect((8,54,247,119),dark)
        for y in (76,96,116):
            line((11,y-18,244,y-18),light,2)
            for a in range(14,240,39):
                rect((a,y-4,a+34,y-1),gold)
                kind = rng.randrange(3)
                for x in range(a+2,a+30, (11,7,16)[kind]):
                    if kind==0:
                        oval((x,y-12,x+10,y-5),"#d5681f")
                        d.arc((x,y-12,x+10,y-5),190,310,light,2)
                    elif kind==1:
                        for j in (0,6):
                            rect((x,y-9-j,x+5,y-5-j),"#f5bb3a" if y==96 else "#fcdfb4")
                    else:
                        rect((x,y-12,x+13,y-5),"#9e4341")
                        line((x,y-12,x+13,y-12),light,3)
                        line((x,y-8,x+13,y-8),gold)
                        oval((x+5,y-16,x+8,y-13),"#fc4653")
        for x in (10,88,167,245):
            line((x,53,x,117),"#91a097",3)
        for x in (31,55,201,224):
            vessel(x,52,9,rng.randint(14,23),"#c27236")
    # Local pools of incandescent light soften toward the case edges.
    glow = Image.new("L",image.size)
    for x,y in ((56,31),(198,29)) if i!=1 else ((89,27),(162,32)):
        line((x,0,x,y),dark,2)
        poly([(x-12,y),(x-4,y-9),(x+4,y-9),(x+12,y)],accent)
        oval((x-10,y-2,x+10,y+2),light)
        ImageDraw.Draw(glow).ellipse((x-22,y-10,x+22,y+31),139)
    image.paste((255,198,95),(0,0,256,128),glow.filter(ImageFilter.GaussianBlur(10)))
    glass = ImageDraw.Draw(image,"RGBA")
    glass.rectangle((0,0,255,127),fill=(38,71,91,30))
    for x in (-20,117,181):
        glass.polygon([(x,128),(x+16,128),(x+78,0),(x+52,0)],fill=(186,222,240,24))
    return image.quantize(26).convert("RGB")


def decorate(image):
    for i in range(len(SHOPS)):
        image.paste(sign(i),(512+(i%2)*256,(i//2)*64))
    for i in range(4):
        image.paste(display(i),(512+(i%2)*256,256+(i//2)*128))


def surface(tile, f, width, bottom, top, depth, area, tint=WINDOW, secondary=False):
    x,y,w,h=area
    u,v=(x+2)/1024,(y+2)/512
    end,last=(x+w-2)/1024,(y+h-2)/512
    # Integer offsets preserve REPEAT sampling while classifying the finish.
    offset = 2 if y<256 else (5 if secondary else 4)
    v += offset
    last += offset
    half=width*.5
    tile.walls.add([f.point(t,-depth,z) for t,z in
                    [(-half,bottom),(half,bottom),(half,top),(-half,top)]],
                   tint,uv=[(u,last),(end,last),(end,v),(u,v)])


def trim(f,color,x,y,z,length,depth,height,taper=1):
    """Construct a centred trim member from the fixture frame's bottom elevation."""
    f.box(color,x,y,z-height/2,length,depth,height,taper=taper)


def shop(tile, f, width, height, index):
    color = SHOPS[index][2]
    w = width-.14
    surface(tile,f,w,.17,height-.53,.045,(512+(index%2)*256,256+(index//2%2)*128,256,128),
            secondary=index>=4)
    for x in [-w/2,-w*.18,w*.18,w/2]:
        trim(f,METAL,x,-.088,(height-.36)/2,.065,.13,height-.70)
    trim(f,METAL,0,-.089,.04,width,.178,.26)
    trim(f,(203,197,168),.12*w,-.117,1.1,.045,.11,.4)
    trim(f,color,0,-.125,height-.25,width,.25,.5)
    # A low kickplate and raised waist rails frame the two display cases.
    for sign_x in (-1,1):
        trim(f,METAL,sign_x*w*.34,-.117,.33,.30*w,.105,.32)
        trim(f,(159,153,138),sign_x*w*.34,-.09,.91,.30*w,.082,.055)
    trim(f,METAL,0,-.09,height-.54,w,.14,.08)
    surface(tile,f,width-.04,height-.48,height-.02,.272,
            (512+(index%2)*256,(index//2)*64,256,64),(255,255,255))
    shutter(tile, f, width, height)
    if height < 2.74:
        return
    # Awning and valance with an open span above walking head height.
    for side in (-1,1):
        side_x=side*(width/2-.045)
        trim(f,METAL,side_x,-.50,height-.63,.05,.95,.05)
    for k in range(7):
        left=width*(k/7-.5)
        right=width*((k+1)/7-.5)
        pts=[f.point(t,-d,height-z) for t,d,z in
             [(left,.24,.50),(left,.99,.61),(right,.99,.61),(right,.24,.50),
              (left,.99,.71),(right,.99,.71)]]
        tile.plain.add(pts,color if k%2==0 or index%3==0 else (243,229,193),
                       (0,1,2,0,2,3,4,5,2,4,2,1))


def household(tile,f,width,height,seed):
    """Mounted planter shelf, entry intercom or stone-clad jamb treatment."""
    rng = Random(seed)
    if seed%3==0 and width>1.5:
        stone = rng.choice([(145,123,102),(129,120,108),(165,116,85)])
        for sign_x in (-1,1):
            trim(f,stone,sign_x*(width/2-.05),-.197,height*.51,.112,.054,height*.94)
        return
    if height<2.54:
        return
    # A shallow trellis above the front door. Its leaves stay clear of the head.
    x = rng.choice([-.26,.26])*width
    trim(f,METAL,x,-.172,height-.30,.55,.345,.052)
    trim(f,(143,79,54),x,-.27,height-.18,.49,.19,.22,taper=1.15)
    for j in range(3):
        a=x+(j-1)*.15
        z=height-.14
        color=rng.choice([(74,112,56),(89,130,69),(102,132,62)])
        pts=[f.point(a+t,-.39+d,z+h) for t,d,h in
             [(-.14,0,0),(.14,0,0),(0,.11,.07),(0,-.10,.03),
              (0,0,.18),(0,-.025,-rng.uniform(.10,.29))]]
        tile.plain.add(pts,color,(0,3,4,3,1,4,1,2,4,2,0,4,3,0,5,1,3,5,2,1,5,0,2,5),
                       ao=[.81,.92,.84,.86,1.3,.52])


def frontage_detail(tile, xy, axis, elevation, width, height, kind):
    f = Frame(tile.plain,elevation,xy,axis)
    if kind>=0:
        shop(tile,f,width,height,kind)
    else:
        household(tile,f,width,height,-kind)
        utility(f,width,height,-kind)


def choose(rng,road_name,width,distance,gate,span,height):
    if not gate:
        return None
    premium = road_name in {"27th Main Road","24th Main Road","14th Main Road"}
    main = "Main" in road_name or width>=7
    chance = .77 if premium else .39 if main else .075 if road_name and width>=5 else 0
    if span>=2.18 and height>=2.35 and distance<=14 and rng.random()<chance:
        return rng.randrange(len(SHOPS))
    if rng.random()<.27:
        return -rng.randint(1,65535)
    return None
