"""Passenger shells in metres. Local +Y is forward and +Z points up."""
from math import sin, cos, pi

from fleet_parts import (PAINT, RUBBER, HEAD, TAIL, RED, IVORY, BLUE, BLINK,
                         PLASTIC, WHEEL, CHROME, GLASS, PLATE, plate, vehicle)
from rickshaw import batch, panel, rod
from pilot import loft
from wipers import blades
from car_details import (VARIANTS, HIGH, CABS, TWO_TONE, patch, bumpers,
                         trim, rear_screen, taxi_sign, liner, profile)


def caplet(p,color,center,x,y,h):
    loft(p,color,center,[(-h*.48,.82*x,.83*y),(.04*h,x,y),(.48*h,.79*x,.83*y)],8,.59)


# Length, width including mirrors, height, rear glass foot and head as fractions
# of half-length, wheel pattern, grille half-width and lamp height.
CUTS = {
    **VARIANTS,
    "hatch": (3.84, 1.90, 1.54, .859, .679, 7, .40, .123),
    "taxi": (4.04, 1.91, 1.51, .725, .425, 8, .46, .119),
    "sedan": (4.42, 1.94, 1.49, .701, .421, 10, .54, .088),
    "suv": (4.39, 2.03, 1.76, .869, .711, 6, .57, .158),
    "ev": (3.98, 1.95, 1.61, .805, .57, 5, .49, .069),
}


def tyre(p,x,y,r,w,spokes):
    s = 1 if x>0 else -1
    def point(depth, size, angle):
        return (x+s*w*depth, y+r*size*cos(angle), r+r*size*sin(angle))
    def turn(color, *sections):
        patch(p,color,[[point(d,a,i*pi/10) for i in range(21)]
                       for d,a in sections], s<0)
    turn(RUBBER,(-.49,.9),(-.32,1),(.36,1),(.49,.87),(.46,.685))
    # Close the inner tyre face. A low camera sees the opposite wheel
    # beneath the sill and through the wheel opening when steering.
    vertices, triangles = p[RUBBER]
    center = len(vertices)
    vertices.append(point(-.49,0,0))
    vertices.extend(point(-.49,.9,i*pi/10) for i in range(20))
    for i in range(20):
        a, b = center+1+i, center+1+(i+1)%20
        triangles.append((center,b,a) if s>0 else (center,a,b))
    turn(CHROME,(.455,.691),(.46,.64))
    turn(PLASTIC,(.46,.64),(.355,.156))
    turn(WHEEL,(.423,.47),(.39,.17))
    turn(CHROME,(.398,.18),(.542,.166))
    rod(p,PLASTIC,(x+s*w*.5,y,r),(x+s*w*.556,y,r),r*.135,10)
    for i in range(spokes):
        a = i*2*pi/spokes
        thick = .09 if spokes>6 else .15
        for d in (-1,1):
            face = [point(.521,.15,a),point(.472,.66,a+.08),
                    point(.456,.66,a+.08+d*thick),point(.49,.15,a+d*.37)]
            panel(p,CHROME if d>0 else WHEEL,face if s*d>0 else face[::-1])


def shell(p,w,l,h,kind):
    """End sections bow around the body, the shoulder rising towards the boot."""
    depth,cap=profile(kind,l,h)
    # Beltline, rolled lip, shoulder, belly, sill, spoiler and floor edge.
    rings = [(1,.910,.0),(.97,.958,.005),(.91,.995,.008),(.86,1,.0),
             (.81,.991,.0),(.68,.978,.0),(.46,.976,.0),(.35,.998,.0),
             (.297,.991,.006),(.268,.951,.017),(.218,.949,.038),(.19,.78,.105)]
    # End faces go from +X to -X across the nose for a CCW outside loop.
    cross = [-1,-.966,-.91,-.82,-.72,-.54,-.39,0,
             .39,.54,.72,.82,.91,.966,1]
    ys = [-1,-.56,0,.49,.72,.84,.93,1] if kind in VARIANTS else [
        -1,-.85,-.56,0,.49,.61,.72,.84,.93,1]
    # Anchor the lip below the intake even on high-beltline models.
    base = {.297:.279,.268:.247,.218:.223,.19:.199} if kind in VARIANTS else {}
    rows=[]
    for level,scale,offset in rings:
        row=[]
        for sign in (1,-1):
            for f in cross[:-1]:
                y=sign*(depth(f)-offset)
                row.append((-sign*w*scale*f,y,base.get(level,.16+(cap(y/l)-.16)*level)))
            for t in ys[:-1]:
                y=-sign*t*(depth(1)-offset)
                row.append((-sign*w*scale,y,base.get(level,.16+(cap(y/l)-.16)*level)))
        rows.append(row+[row[0]])
    patch(p,PAINT,rows[:10],True)
    patch(p,PLASTIC,rows[9:],True)
    v,faces=p[RUBBER]
    center=len(v)
    v.append((0,0,.174))
    v.extend(rows[-1][:-1])
    for i in range(len(rows[-1])-1):
        faces.append((center,center+1+(i+1)%(len(rows[-1])-1),center+1+i))
    patch(p,PAINT,[[(w*.91*f,depth(f)*t,cap(depth(f)*t/l)+.027*(1-f*f))
                     for f in cross] for t in ys])
    for side in (-1,1):
        line=[]
        for t in (.53,.62,.71,.79,.87,.94,.98):
            a=.82-.28*(t-.53)
            y=t*depth(a)
            line.append([(side*w*.91*f,y,cap(y/l)+.027*(1-f*f)+.004)
                         for f in (a,a+.013)])
        patch(p,PLASTIC,line,side<0)
    return depth,cap


def fascia(p,w,l,kind,depth,cap):
    """Swept lens housings, eyebrow strips, grilles and a lower air intake."""
    grille, size = CUTS[kind][-2:]
    for end in (-1,1):
        top=cap(end)
        # Follow the bumper's curved plan and slight upper recess.
        def surface(x,z,inset):
            f=x/w
            return (x,end*(depth(f)+inset-.085*max(0,z-.71*top)),z)
        def stripe(color,n,left,right,low,high,inset):
            rows=[]
            for z in (low,high):
                rows.append([surface(left+(right-left)*i/n,z,inset) for i in range(n+1)])
            patch(p,color,rows,end>0)
        for side in (-1,1):
            def lens(color,t0,t1,v0,v1,inset):
                rows=[]
                for v in (v0,v1):
                    row=[]
                    for i in range(9):
                        t=t0+(t1-t0)*i/8
                        u=(grille-.036)+(.978-grille+.036)*t
                        z=top-.165+.10*t*t+v*size*(.68+.32*sin(t*pi))
                        row.append(surface(side*u*w,z,inset))
                    rows.append(row)
                patch(p,color,rows,side*end>0)
            lens(RUBBER,0,1,-.62,.62,.018)
            lens(WHEEL if end>0 else RED,.025,.97,-.47,.52,.023)
            lens(HEAD if end>0 else TAIL,.047,.95,.25,.43,.029)
            lens(CHROME if end>0 else TAIL,.05,.84,-.39,-.25,.029)
            lens(BLINK,.81,.947,-.21,.19,.03)
            if end>0:
                for index in range(1 if kind=="ev" else 2):
                    t=.254+.308*index
                    x=side*w*(grille-.036+(.978-grille+.036)*t)
                    z=top-.166+.1*t*t
                    for dist,r,c in [(.041,.257,RUBBER),(.044,.208,CHROME),(.048,.157,HEAD)]:
                        rod(p,c,surface(x,z,.023),surface(x,z,dist),size*r,10)
                lo,hi=sorted([side*.56*w,side*.822*w])
                stripe(RUBBER,5,lo,hi,.282,.405,.012)
                stripe(BLUE if kind=="ev" else CHROME,5,lo,hi,.293,.308,.016)
                stripe(IVORY,4,lo+.032,hi-.032,.338,.366,.02)
            else:
                lo,hi=sorted([side*.53*w,side*.82*w])
                stripe(RED,5,lo,hi,.315,.349,.015)
        plate(p,end*(l+.013),.425,colour=PLATE if kind=="taxi" else IVORY)
        if end<0:
            stripe(CHROME,10,-.52*w,.52*w,top-.195,top-.174,.026)
            continue
        floor=.436 if kind!="ev" else top-.186
        crest=top-.107
        width=grille*w
        rows=[]
        for level,span in [(floor,.69),(floor+.031,.82),(crest-.038,.998),(crest,.966)]:
            rows.append([surface(width*span*i/7,level,.023) for i in range(-7,8)])
        patch(p,RUBBER,rows,True)
        for i in range(1 if kind=="ev" else 4):
            t=1-i*.199
            x=width*(.64+.31*t)
            z=floor+(crest-floor)*t
            stripe(BLUE if kind=="ev" else CHROME if i==0 else PLASTIC,10,-x,x,z-.013,z,.027)
        stripe(RUBBER,12,-w*.493,w*.493,.249,.408,.014)
        for z in (.285,.313,.341):
            stripe(PLASTIC,8,-w*.454,w*.454,z,z+.009,.018)
        for r,c,d in [(.041,CHROME,.038),(.028,PLASTIC,.042)]:
            rod(p,c,(0,l+.021,crest-.03),(0,l+d,crest-.03),r,12)


def greenhouse(p,w,l,roof,kind,cap):
    """A curved windscreen, separate side lights and tapered C-pillars."""
    back,top=CUTS[kind][3:5]
    ts=(0,.21,.51,.78,.94,1)
    cap_color=PLASTIC if kind in TWO_TONE else PAINT
    def edge(side,t):
        start,stop=(.519,.192) if side>0 else (back,top)
        return l*side*(start+(stop-start)*t*(.82+.18*t))
    def half(t):
        return w*(.91-.116*t-.053*t*t)
    def sidepoint(y,t,s):
        low=cap(y/l)-.004
        high=roof-.118+.047*(1-(2*(y-edge(-1,1))/(edge(1,1)-edge(-1,1))-1)**2)
        return s*half(t),y,low+(high-low)*t
    def endpt(side,f,t):
        x,y,z=sidepoint(edge(side,t),t,f)
        return x,y+side*(1-f*f)*(.101-.041*t),z+(.025+.022*t)*(1-f*f)
    pillars=kind in ("mpv","offroad","tallboy")
    colors=(cap_color,RUBBER,GLASS,RUBBER,GLASS,RUBBER,PAINT)
    if pillars:
        colors=(*colors[:3],RUBBER,GLASS,*colors[3:])
    for s in (-1,1):
        def sides(t):
            rear,front=edge(-1,t),edge(1,t)
            a=rear+.125+.092*t
            b=-.157-.079*t
            c=front-.069-.027*t
            d=a+(b-a)*(.28 if kind=="mpv" else .245)
            c_pillar=(d-.036,d+.036) if pillars else ()
            ys=(rear,a-.025,a,*c_pillar,b-.046,b+.046,c,c+.023,front)
            return [sidepoint(y,t,s) for y in ys]
        for i,color in enumerate(colors):
            patch(p,color,[sides(t)[i:i+2] for t in ts],s<0)
        for t0,t1,color in [(0,.033,CHROME),(.033,.059,RUBBER),(.956,1,cap_color)]:
            patch(p,color,[[((abs(x)+.005)*s,y,z) for x,y,z in sides(t)]
                           for t in (t0,t1)],s<0)
        for a,b,color,n in [(-1,-.96,PAINT,1),(-.96,-.927,RUBBER,1),(-.927,.927,GLASS,12),
                            (.927,.96,RUBBER,1),(.96,1,PAINT,1)]:
            patch(p,color,[[endpt(s,a+(b-a)*i/n,t) for i in range(n+1)]
                           for t in ts],s>0)
        if kind in VARIANTS:
            foot=[endpt(s,.927*i/6,0) for i in range(-6,7)]
            patch(p,RUBBER,[[(x,y,z-.066) for x,y,z in foot],foot],s>0)
        a=.324*l
        rod(p,PLASTIC,(s*.826*w,a+.059,cap(.324)+.068),
            (s*(w+.009),a,cap(.324)+.088),.027,7)
        caplet(p,PAINT,(s*w,a,cap(.324)+.113),.091,.058,.114)
        caplet(p,PLASTIC,(s*w,a,cap(.324)+.072),.09,.056,.066)
        caplet(p,WHEEL,(s*w,a-.051,cap(.324)+.105),.078,.013,.083)
    rows=[]
    for i in range(9):
        t=i/8
        row=[]
        for j in range(-6,7):
            f=j/6
            x,y,z=endpt(-1,f,1)
            _,y2,_=endpt(1,f,1)
            y=y+(y2-y)*t
            row.append((x,y,z+(.065+.004*(1-f*f))*sin(t*pi)**.69))
        rows.append(row)
    patch(p,cap_color,rows)
    # Continuous metal above the glass. The outer lip covers the chord
    # between each pair of posts even at the peak of the curved roof.
    for s in (-1,1):
        upper=[row[0 if s<0 else -1] for row in rows]
        middle=[(x+.012*s,y,z-.012) for x,y,z in upper]
        lower=[(x+.023*s,y,z-.047) for x,y,z in upper]
        patch(p,cap_color,[lower,middle,upper],s<0)
    if kind in HIGH:
        for s in (-1,1):
            for i in range(1,7):
                rod(p,CHROME,rows[i][6+4*s],rows[i+1][6+4*s],.021,6)
    if kind in CABS:
        taxi_sign(p,roof)
    if kind in VARIANTS:
        rear_screen(p,kind,endpt,cap_color)
    return blades(w,l,roof,cap(.519)-.004,endpt)


def doors(p,w,l,r,kind,cap):
    for s in (-1,1):
        for end in (-1,1):
            y=end*l*.646
            rows=[]
            for rad,x in [(r+.014,w+.043),(r+.045,w+.045),(r+.056,w-.015)]:
                rows.append([(x*s,y+rad*cos(i*pi/16),r+rad*sin(i*pi/16)) for i in range(17)])
            if kind in VARIANTS:
                liner(p,s,w,r,rows[0])
            patch(p,PLASTIC if kind in HIGH else PAINT,rows,s>0)
            patch(p,RUBBER,[[(s*(w-.065),y,z) for _,y,z in rows[0]],rows[0]],s<0)
        for t in (-.426,-.08,.407):
            base=t*l
            for q in range(7):
                line=[]
                for j in (q,q+1):
                    level,dx=[(.29,.98),(.35,1),(.46,.984),(.68,.986),
                              (.81,1),(.86,1.007),(.91,1.002),(.974,.961)][j]
                    y=base+(.015*j if t>0 else -.018*j if t<-.25 else 0)
                    line.append([(s*dx*w,y+b,.16+(cap(y/l)-.16)*level) for b in (-.006,.006)])
                patch(p,PLASTIC,line,s<0)
        for t in (-.348,.028):
            z=.16+(cap(t)-.16)*.826
            caplet(p,PLASTIC,(s*w,l*t,z),.011,.092,.053)
            caplet(p,CHROME,(s*(w+.012),l*t,z+.011),.016,.081,.033)
        if kind in CABS:
            patch(p,PLATE,[[(s*w,l*t,.16+(cap(t)-.16)*v)
                             for t in (-.52,-.25,0,.25,.52)] for v in (.701,.754)],s<0)


def passenger(kind):
    length,width,h,_,_,spokes,_,_=CUTS[kind]
    w=width/2-.099
    l=length/2-.047
    r=.34 if kind in HIGH else .301
    roof=h-(.1 if kind in CABS else .04 if kind in HIGH else .006)
    p=batch()
    depth,cap=shell(p,w,l,h,kind)
    wipers=greenhouse(p,w,l,roof,kind,cap)
    doors(p,w,l,r,kind,cap)
    if kind in VARIANTS:
        bumpers(p,w,l,kind,depth,cap)
        trim(p,kind,w,l,r,cap)
    else:
        fascia(p,w,l,kind,depth,cap)
    wheels=[(s*w*.918,i*.646*l,r,.192) for s in (-1,1) for i in (-1,1)]
    return vehicle(p,wheels,lambda *args: tyre(*args,spokes),wipers)
