"""Body-specific stampings and trim. All dimensions are in metres."""
from math import pi, sin

from fleet_parts import (RUBBER, PLASTIC, HEAD, TAIL, BLINK, BLUE, CHROME,
                         WHEEL, IVORY, RED, PLATE, plate)
from rickshaw import box, rod, panel

# Same cut order as car_panels.CUTS.
VARIANTS = {
    "tallboy":   (3.66, 1.83, 1.68, .899, .816, 6, .34, .190),
    "compact":   (3.86, 1.93, 1.51, .837, .606, 8, .56, .137),
    "crossover": (3.87, 1.99, 1.64, .856, .635, 5, .52, .063),
    "mpv":       (4.40, 1.94, 1.70, .893, .756, 9, .61, .107),
    "offroad":   (4.42, 2.08, 1.87, .915, .852, 5, .49, .165),
    "cityev":    (3.76, 1.88, 1.54, .868, .581, 5, .46, .092),
    "cab":       (4.26, 1.92, 1.56, .692, .363, 6, .51, .145),
}
HIGH = ("suv", "offroad", "crossover")
CABS = ("cab", "taxi")
TALL = ("tallboy", "mpv")
TWO_TONE = ("compact", "offroad", "crossover", "cityev")


def patch(p, color, rows, reverse=False):
    """Smooth within a stamped panel. Adjacent materials retain a hard seam."""
    v, faces = p[color]
    n = len(rows[0])
    for j, row in enumerate(rows):
        i = len(v)
        v.extend(row)
        if j:
            for k in range(i, i+n-1):
                a,b,c,d = k-n,k+1-n,k+1,k
                faces.extend([(a,d,c),(a,c,b)] if reverse else [(a,b,c),(a,c,d)])


def profile(kind,l,h):
    rounding = {"tallboy":.178, "offroad":.138, "mpv":.201, "compact":.284,
                "crossover":.211, "cityev":.25, "cab":.229}.get(kind,.241)
    def depth(x):
        return l - .065*x*x - rounding*x**8
    # Only vary the bonnet beyond the base of the shared windscreen.
    hood = {"offroad":.149,"crossover":.087,"compact":-.02,"tallboy":.046,
            "cityev":-.015,"mpv":.01,"cab":-.03}.get(kind,0)
    def cap(y):
        return (h*.595 + .035 - .056*y - .17*max(0,(y-.485)/.515)**1.64
                + hood*max(0,(y-.519)/.481)**1.64)
    return depth,cap


def grille(p, kind, top, face, strip):
    width = VARIANTS[kind][-2]
    if kind == "offroad":
        strip(PLASTIC, -.97, .97, .311, .559, .013)
        strip(CHROME, -.49, .49, .315, .361, .017)
        for i in range(-3, 4):
            x = .128*i
            strip(RUBBER, x-.046, x+.046, .6, top-.087, .012, 1)
            strip(WHEEL, x-.035, x+.035, .611, .63, .016, 1)
        for s in (-1, 1):
            # Stepped lamp bezel, projector glass and turn lens.
            x, z = s*.693, top-.184
            for i, (c, r) in enumerate([(RUBBER,.146),(CHROME,.117),(HEAD,.093),(WHEEL,.07)]):
                rod(p, c, face(x,z,-.011), face(x,z,.033+.007*i), r, 14)
            strip(BLINK, x-.073, x+.073, .467, .509, .026, 3)
        return
    strip(RUBBER, -.49, .49, .241, .4, .014)
    for z in (.273, .313, .352):
        strip(PLASTIC, -.464, .464, z, z+.01, .018)
    if kind == "cityev":
        strip(BLUE, -.54, .54, top-.184, top-.146, .02)
        strip(RUBBER, -.48, .48, top-.146, top-.082, .018)
        return
    low = {"tallboy": .589, "crossover": .655, "mpv": .53}.get(kind, .428)
    high = top-.094
    cut = {"compact": 1.08, "cab": .92, "mpv": .60}.get(kind, .75)
    rows = []
    for level, span in [(0,cut),(.24,cut+.02),(.79,1), (1,.91)]:
        rows.append([face(width*span*i/6,low+(high-low)*level,.017) for i in range(-6,7)])
    patch(p, RUBBER, rows, True)
    count = 2 if kind in ("crossover", "tallboy") else 4
    for i in range(count):
        t = .93-.214*i
        x = width*(cut*(1-t)+.89*t)
        z = low+(high-low)*t
        color = CHROME if kind == "mpv" or (i == 0 and kind != "compact") else PLASTIC
        strip(color, -x, x, z-.015, z+.002, .024)
    if kind == "crossover":
        strip(WHEEL, -.58, .58, .251, .292, .026)


def lighting(p, kind, end, top, face, strip):
    """Wrap luminaires around the bumper rather than facing them straight ahead."""
    width, size = VARIANTS[kind][-2:]
    front = end == 1
    if front and kind == "offroad":
        return
    if not front:
        size = .102 if kind in TWO_TONE else .154
        width = .667 if kind in TALL else .48
    rise = {"tallboy":.105, "cab":.042, "compact":.115, "crossover":.016,
            "mpv":.058, "cityev":.073, "offroad":0}[kind]
    low = top - (.086 if front and kind == "crossover" else .195)
    for s in (-1,1):
        def edge(t, v, offset):
            f = width + (.962-width)*t
            z = low+rise*t**1.6+v*size*(.57+.43*sin(t*pi))
            return face(s*f, z, offset)
        def band(color, left, right, a, b, offset, n=7):
            rows = [[edge(left+(right-left)*i/n,v,offset) for i in range(n+1)] for v in (a,b)]
            patch(p,color,rows,s*end > 0)
        band(RUBBER,0,1,-.56,.56,.013)
        band(WHEEL if front else RED,.024,.965,-.46,.45,.018)
        band(HEAD if front else TAIL,.05,.94,.19,.38,.023)
        band(BLINK,.74,.93,-.24,.13,.024,3)
        if front:
            if kind == "crossover":
                x = s*.714
                strip(RUBBER, x-.174, x+.174, .412,.624,.018,5)
                center = face(x,.529,.026)
            else:
                center = edge(.319, -.037, .025)
            x,y,z = center
            for c,r,d in [(CHROME,.051,.009),(HEAD,.038,.014)]:
                rod(p,c,(x,y-.011,z),(x,y+d,z),r,10)
            x = s*.726
            strip(PLASTIC,x-.117,x+.117,.304,.39,.018,4)
            strip(IVORY,x-.084,x+.084,.342,.366,.023,4)
        else:
            x = s*.742
            band(TAIL,.069,.684,-.34,-.149,.024)
            strip(RED,x-.106,x+.106,.35,.393,.017,4)
    if not front:
        if kind in ("cityev","crossover"):
            strip(RUBBER,-.5,.5,low-.03,low+.04,.017)
            strip(RED,-.49,.49,low+.009,low+.028,.024)
        elif kind != "offroad":
            strip(CHROME,-width,width,low-.015,low+.011,.023)


def bumpers(p,w,l,kind,depth,cap):
    for end in (-1,1):
        top = cap(end)
        def face(f,z,offset):
            return w*f,end*(depth(f)+offset-.083*max(0,z-.69*top)),z
        def strip(c,x1,x2,z1,z2,offset,n=8):
            rows = [[face(x1+(x2-x1)*i/n,z,offset) for i in range(n+1)] for z in (z1,z2)]
            patch(p,c,rows,end > 0)
        if end > 0:
            grille(p,kind,top,face,strip)
        else:
            tailgate(p,kind,top,face,strip)
        lighting(p,kind,end,top,face,strip)
        tint = PLATE if kind == "cab" else (25,137,71) if kind == "cityev" else IVORY
        plate(p,end*(l+.013),.425,colour=tint)


def trim(p,kind,w,l,r,cap):
    """Rocker guards, sill mouldings and belt trim."""
    for s in (-1,1):
        if kind in HIGH:
            box(p,PLASTIC,(s*w,0,.337),(.055,l*1.293-2*r,.099))
            if kind == "offroad":
                box(p,RUBBER,(s*(w+.041),0,.272),(.103,l*1.293-2*r,.061))
                for t in (-.1,.387):
                    for z in (.578,.892):
                        box(p,PLASTIC,(s*(w+.014),l*t,z),(.037,.091,.045))
        if kind in TALL or kind == "cab":
            line = [[(s*.99*w,l*t,.16+(cap(t)-.16)*v) for t in (-.47,0,.46)]
                    for v in (.471,.523)]
            patch(p,CHROME if kind=="mpv" else PLASTIC,line,s<0)


def taxi_sign(p, roof):
    box(p,PLATE,(0,-.19,roof+.038),(.296,.117,.094))
    for s in (-1,1):
        for k,glyph in enumerate(("72222","25755","55255","72227")):
            for j,n in enumerate(glyph):
                for i in range(3):
                    if int(n)&(4>>i):
                        x=s*(7-(k*4+i))*.015
                        z=roof+.038+(.024-j*.012)
                        panel(p,RUBBER,[(x+s*dx,-.19+s*.059,z+dz) for dx,dz in
                                        ((.008,-.006),(-.008,-.006),(-.008,.006),(.008,.006))])


def liner(p, side, w, r, opening):
    """Dark wheel well behind the tyre, with an opaque lip at rest."""
    shell = [(side*(w+.001),a,b) for _,a,b in opening]
    inset = [(side*(w+.001),a,r-.041) for _,a,b in opening]
    patch(p,RUBBER,[shell,inset],side<0)


def tailgate(p,kind,top,face,strip):
    """Recessed finger pull, latch, tailgate seam and lower scuff insert."""
    x = .682 if kind in TALL else .54
    z = .624 if kind == "offroad" else .523
    for s in (-1,1):
        ys = [(x-.054,z),(x,z+.029),(x+.015,top-.241),(x+.039,top-.065)]
        patch(p,PLASTIC,[[face(s*(u+d),v,.014) for d in (-.006,.006)]
                         for u,v in ys],s<0)
    strip(PLASTIC,-x+.053,x-.053,z-.005,z+.005,.014)
    strip(RUBBER,-.167,.167,top-.351,top-.312,.015)
    strip(CHROME,-.18,.18,top-.32,top-.302,.021)
    if kind in HIGH:
        strip(PLASTIC,-.959,.959,.275,.401,.014,16)
        strip(WHEEL,-.54,.54,.254,.307,.019)
    elif kind == "cityev":
        strip(BLUE,-.684,.684,.294,.313,.023)
    elif kind == "compact":
        strip(RUBBER,-.735,.735,.253,.33,.021)


def rear_screen(p,kind,endpt,cap_color):
    def at(f,t,offset,rise=0):
        x,y,z=endpt(-1,f,t)
        return (x,y-offset,z+rise)
    if kind in TALL:
        for s in (-1,1):
            for color,start,stop,width,gap in [(RED,.051,.957,.108,.011),(TAIL,.088,.886,.064,.018)]:
                patch(p,color,[[at(s*f,t,gap) for f in (.991-width,.991)]
                               for t in (start,.25,.51,.77,stop)],s<0)
    strip = [-.31,-.18,0,.18,.31]
    patch(p,TAIL,[[at(f,t,.018) for f in strip] for t in (.875,.934)])
    if kind == "cab":
        return
    if kind in ("mpv","compact","cityev","crossover"):
        ledge = [[at(i/6,1,gap,z) for i in range(-6,7)]
                 for gap,z in [(-.042,.004),(.095,.021),(.106,-.013),(-.028,-.041)]]
        patch(p,cap_color,ledge,True)
    # Curved blade nested above the hatch latch.
    rod(p,PLASTIC,at(.013,.098,.009),at(.013,.098,.046),.025,7)
    rod(p,RUBBER,at(.013,.098,.037),at(.415,.148,.041),.014,6)
    for f in (.176,.406):
        rod(p,PLASTIC,at(f,.144,.024),at(f+.23,.148,.024),.013,6)
