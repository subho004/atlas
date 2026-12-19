"""Bengaluru passenger and goods traffic, modelled in metres, +Y forward."""
from math import cos, sin, pi

from fleet_parts import (PAINT, GLASS, RUBBER, PLASTIC, CHROME, WHEEL, HEAD, TAIL,
                         BLINK, IVORY, PLATE, BLUE, RED, plate, arch, mirrors, windows,
                         vehicle)
from pilot import loft
from rickshaw import batch, box, cushion, panel, rod


# Front/rear axle, half track, rolling radius, tyre width.
AXLES = {
    'ebus': (3.22, -3.08, 1.105, .48, .258),
    'school': (1.75, -1.55, .888, .36, .217),
    'minitruck': (1.28, -.82, .605, .265, .158),
    'pickup': (1.84, -1.36, .752, .356, .201),
    'carrier': (1.252, -.964, .61, .23, .129),
}
TRANSPORT = tuple(AXLES)
EV = (21, 135, 79)
SIDES = (-1, 1)


def transport(kind):
    front, rear, x, r, w = AXLES[kind]
    p = batch()
    if kind in ('ebus', 'school'):
        coach(p, kind)
    else:
        goods(p, kind)
    wheels = [(s*x, rear, r, w) for s in SIDES]
    if kind == 'carrier':
        wheels.append((0, front, r, w))
    else:
        wheels.extend((s*x, front, r, w) for s in SIDES)
    # The live rear axle links the two hubs to the frame under the deck.
    rod(p, RUBBER, (-x,rear,r),(x,rear,r), .056,8)
    for s in SIDES:
        box(p, PLASTIC, (s*x*.746,rear,r+.087), (.076,3.26*r,.155))
    return vehicle(p, wheels, steel_wheel)


def steel_wheel(p, x, y, r, width):
    """Dish-shaped steel rims and stamped hub openings on load-bearing wheels."""
    h = width*.48
    rod(p, RUBBER,(x-h,y,r),(x+h,y,r),r,24)
    for s in SIDES:
        if s*x < 0:
            continue
        rim = x+s*h
        rod(p, CHROME,(rim,y,r),(rim+s*.007,y,r),r*.703,20,r*.662)
        rod(p, WHEEL,(rim+s*.007,y,r),(rim+s*.016,y,r),r*.574,20,r*.394)
        rod(p, PLASTIC,(rim+s*.016,y,r),(rim+s*.035,y,r),r*.202,14,r*.174)
        for i in range(8):
            t = i*pi/4
            a, b = y+.48*r*cos(t), r+.48*r*sin(t)
            rod(p, RUBBER,(rim+s*.009,a,b),(rim+s*.015,a,b),r*.078,6)



def skirt(p, x, back, nose, bottom, top, axles, radius):
    """Sheet-metal sill trimmed around the tyres with recessed wheel wells."""
    path = [(back+.059, bottom)]
    for y in axles:
        r = radius + .051
        path.append((y-r, bottom))
        path.extend((y-r*cos(i*pi/12), radius+r*sin(i*pi/12)) for i in range(13))
        path.append((y+r, bottom))
    path.append((nose-.063, bottom))
    for s in SIDES:
        for (a, low), (b, high) in zip(path, path[1:]):
            if b-a > .001:
                panel(p, PAINT, [(s*x, a, low), (s*x, b, high),
                                 (s*x, b, top), (s*x, a, top)][::s])
        for y in axles:
            arch(p, s*(x-.117), y, radius, radius, .128)
        for edge, y, depth in ((-1,back,.059), (1,nose,.063)):
            rim = [(s*x,y-edge*depth), (s*(x-.022),y-edge*.018), (s*(x-.069),y)]
            for a,b in zip(rim,rim[1:]):
                panel(p, PAINT, [(*a,bottom),(*b,bottom),(*b,top),(*a,top)][::s*edge])
    for y in (back, nose):
        box(p, PAINT, (0, y, (bottom+top)/2), (2*x-.136, .01, top-bottom))
    box(p, PLASTIC, (0, (back+nose)/2, (top+bottom)/2),
        (2*x-.606, nose-back-.079, top-bottom))
    box(p, PAINT, (0,(back+nose)/2,top-.018),(2*x-.022,nose-back-.108,.036))


def lighting(p, y, z, x, width, height, registration):
    """Two stacked optical units and a wraparound amber lens at each corner."""
    forward = y > 0
    end = 1 if forward else -1
    for s in SIDES:
        box(p, RUBBER, (s*x, y, z), (width+.039, .045, height+.038))
        box(p, WHEEL if forward else RED, (s*x, y+end*.022, z), (width, .019, height))
        box(p, BLINK, (s*(x+width*.41), y+end*.034, z), (width*.18, .014, height))
        if forward:
            box(p, HEAD, (s*(x-.09*width), y+.035, z+height*.43), (width*.78, .016, .024))
            for u in (-.264, .077):
                a = s*(x+width*u)
                r = min(.152*width, .368*height)
                rod(p, RUBBER, (a, y+.032, z), (a, y+.042, z), r, 12)
                rod(p, HEAD, (a, y+.042, z), (a, y+.045, z), r*.77, 12)
        else:
            for u in (-.241, .241):
                box(p, TAIL, (s*(x-width*.091), y-.033, z+height*u), (width*.71, .013, height*.32))
    plate(p, y, z-.036, .325 if width < .23 else .398, .103, registration)


def display(p, y, z, text, size):
    glyphs = dict(E='74747', C='34443', I='72227', T='72222', Y='55222',
                  S='74717', H='55755', O='75557', L='44447')
    box(p, RUBBER, (0, y-.026, z), (size*(len(text)*4+2), .049, size*7))
    for i, letter in enumerate(text):
        for j, row in enumerate(glyphs[letter]):
            for k in range(3):
                if int(row) & (1 << k):
                    x = size*(2*len(text)-3-4*i+k)
                    h = z+size*(2-j)
                    panel(p, PLATE, [(x+u*size, y, h+v*size) for u,v in
                                     ((.42,-.42),(-.42,-.42),(-.42,.42),(.42,.42))])


def coach(p, kind):
    electric = kind == 'ebus'
    front, rear, _, r, _ = AXLES[kind]
    x, y, sill, roof = (1.258, 5.935, 1.245, 3.05) if electric else (1.066, 3.131, 1.139, 2.656)
    skirt(p, x, -y, y, .267, sill, (rear, front), r)
    box(p, PLASTIC, (0, 0, sill), (x*2+.015, 2*y+.026, .063))
    windows(p, (x, -y+.019, y-.022, sill), (x, -y+.084, y-.202, roof), 10 if electric else 5)
    loft(p, IVORY if electric else PAINT, (0, -.07, roof),
         [(-.052,x+.02,y-.03),(.036,x+.018,y-.043),(.128,x-.1,y-.12)], 44, .12)
    for s in SIDES:
        lighting(p, s*(y+.021), .67, x*.713, .41, .211, EV if electric else PLATE)
        box(p, RUBBER, (0, s*(y+.014), .378), (2*x-.128, .065, .092))
        for t in (-.804, -.188, .25, .81):
            box(p, PLATE, (s*(x+.009), y*t, .473), (.019,.087,.039))
        box(p, PLASTIC,(s*(x+.011),0,roof-.157),(.034,2*y-.474,.267))
        box(p, PLASTIC,(s*(x+.014),0,roof-.558),(.035,2*y-.367,.038))
        box(p, TAIL,(s*(x-.101),-y-.005,.895),(.087,.043,.431))
        box(p, WHEEL,(s*(x+.013),0,.757),(.036,.032,.635))
        box(p, CHROME,(s*(x+.013),-1.114,.919),(.036,.137,.053))
        rod(p, RUBBER,(s*.51,y+.024,sill+.05),(s*.51+.387,y-.005,sill+.168),.014,6)
        box(p, PAINT,(s*(x-.033),-y+.04,(roof+sill)/2),(.085,.173,roof-sill))
        rod(p, PLASTIC, (s*(x-.03), y-.296, roof-.188), (s*(x+.082), y-.073, roof-.293), .028, 6)
        cushion(p, RUBBER, (s*(x+.082), y-.079, roof-.485), .055, .057, .411)
        box(p, WHEEL, (s*(x+.082), y-.137, roof-.494), (.076,.011,.332))
        box(p, TAIL, (s*(x-.114), -y+.018, roof-.217), (.071,.133,.328))
        box(p, IVORY if electric else RUBBER, (s*(x+.012), 0, sill-.117), (.026, y*2-.153, .117))
    display(p, y-.107, roof-.196, 'ECITY' if electric else 'SCHOOL', .047)
    for center in ((y-1.064, -.43) if electric else (y-.683,)):
        passenger_door(p, x, center, roof, 1.16 if electric else .821)
    equipment(p, x, y, sill, roof, electric)


def passenger_door(p, x, y, roof, width):
    # Left-hand boarding. Opaque door glass sits proud of the window pillars.
    box(p, RUBBER, (-x-.043,y,roof/2+.143), (.056,width,roof-.315))
    for s in SIDES:
        box(p, GLASS, (-x-.076,y+s*width*.247,roof/2+.181), (.019,width*.435,roof-.572))
        box(p, PLATE, (-x-.088,y+s*width*.045,1.286), (.009,.019,.572))
    box(p, CHROME, (-x-.043,y,.296), (.106,width,.045))


def equipment(p, x, y, sill, roof, electric):
    if electric:
        for t in (-2.95, .23):
            loft(p, IVORY,(0,t,roof),[(.114,.995,1.496),(.271,.984,1.468),
                 (.337,.796,1.363)], 24,.227)
            for offset in (-.67, .67):
                rod(p, PLASTIC, (0,t+offset,roof+.33), (0,t+offset,roof+.35), .497, 16)
                for i in range(-3,4):
                    box(p, CHROME, (0,t+offset+i*.115,roof+.36), (.953,.024,.018))
        for s in SIDES:
            # A swept pale band over the rear quarter.
            panel(p, IVORY, [(s*(x+.02), a, b) for a,b in
                ((-5.69,.39),(-3.56,1.071),(-3.94,1.071),(-5.69,.57))][::s])
            for i in range(6):
                box(p, RUBBER, (s*(x+.014),-4.688,.691+i*.048), (.035,1.361,.023))
    else:
        for i in range(-3,4):
            box(p, PLATE, (i*.245,-.072,roof+.134), (.039,y*1.781,.029))
        box(p, IVORY, (0,-.275,roof+.121), (1.092,.842,.064))
        for s in SIDES:
            end = y-.16 if s > 0 else y-1.101
            for delta in (.119,.243,.367):
                box(p, PLASTIC, (s*(x+.034),(end-y+.146)/2,sill+delta), (.024,end+y-.146,.024))
    for t in (-1,1):
        for i in range(3):
            box(p, PLASTIC, (0,t*(y+.016),.861+i*.055), (.923,.029,.031))


def goods(p, kind):
    front, rear, track, r, _ = AXLES[kind]
    carrier, pickup = kind == 'carrier', kind == 'pickup'
    x, y, split, deck, roof = {
        'minitruck': (.742, 1.832, .496, .695, 1.831),
        'pickup': (.879, 2.613, .185, .851, 1.914),
        'carrier': (.718, 1.494, -.048, .671, 1.713),
    }[kind]
    box(p, RUBBER, (0, -.318 if carrier else -.072, deck-.224),
        (.944, 2*y-(.954 if carrier else .464), .276))
    side = x-.072 if carrier else x
    nose = y-.218 if carrier else y
    if carrier:
        loft(p, PAINT, (0,split,0), [(.364,.481,.452,0,.562),
             (.578,.612,.683,0,.69),(.967,side,.682,0,.676)], 20,.42)
        cushion(p, PAINT,(0,nose-.055,.812),.542,.104,.309)
        arch(p, 0, front, r, r, .105)
        for s in SIDES:
            rod(p, WHEEL, (s*.083,front,r), (s*.089,front-.219,.745), .022)
        lighting(p, nose+.058, .752, .379, .214, .152, EV)
    else:
        skirt(p, x, split, nose, .258, 1.025, (front,), r)
        lighting(p, y+.021, .727, x*.648, .31, .148, PLATE)
        box(p, PLASTIC, (0,y+.02,.403), (2*x-.088,.101,.122))
        box(p, RUBBER, (0,y+.028,.528), (.927,.063,.081))
        for s in SIDES:
            box(p, CHROME,(s*x*.731,y+.041,.546),(.177,.054,.029))
            box(p, RUBBER,(s*(x+.008), split+.074,.747),(.017,.015,.531))
            step = front-r-.123-split
            box(p, PLASTIC,(s*(x+.013), split+step/2,.307),(.048,step,.051))
        for i in range(-3,4):
            grille = (.064,.035,.244) if pickup else (.544,.035,.019)
            center = (i*.108,y+.017,.887) if pickup else (0,y+.017,.898+i*.031)
            box(p, RUBBER, center, grille)
    if pickup:
        loft(p, PAINT, (0,1.855,1.011), [(0,x,.745),(.116,x-.073,.681,0,-.044)], 28,.24)
    cab(p, side, split, 1.552 if pickup else nose, roof, kind)
    for s in SIDES:
        arch(p, s*track, rear, r, r, .121 if pickup else .097)
    lighting(p, -y, deck-.142, x*.739, .227, .121, EV if carrier else PLATE)
    box(p, PLASTIC, (0,-y+.064,deck-.157), (2*x-.039,.131,.209))
    bed(p, kind, x, -y, split-.046, deck)


def cab(p, x, rear, front, roof, kind):
    base = .925 if kind == 'carrier' else 1.018
    setback = {'pickup':.374, 'carrier':.229, 'minitruck':.274}[kind]
    length = front - rear
    middle = (rear+front-setback)/2
    windows(p, (x,rear+.021,front,base), (x-.073,rear+.055,front-setback,roof), 1)
    loft(p, PAINT, (0,middle,roof), [(-.026,x-.023,(length-setback)/2+.022),
         (.038,x-.031,(length-setback)/2+.006),(.086,x-.104,(length-setback)/2-.061)], 24,.18)
    mirrors(p, {'pickup':.922, 'minitruck':.804, 'carrier':.705}[kind], front-.269, base+.195)
    for s in SIDES:
        box(p, PLASTIC,(s*(x+.007),rear+.209,base-.116), (.043,.131,.038))
        if kind != 'carrier':
            box(p, BLINK,(s*(x+.011),front-.192,base-.291),(.024,.074,.033))
        box(p, PLATE,(s*(x+.009),rear+length*.429,base-.183), (.017,length*.768,.052))
        rod(p, RUBBER,(s*x,front-.252,base),(s*(x-.073),front-setback-.137,roof),.018,6)


def bed(p, kind, x, back, end, z):
    center = (back+end)/2
    span = end-back
    rail = BLUE if kind == 'minitruck' else PAINT
    box(p, PLASTIC, (0,center,z-.069), (2*x,span,.138))
    for sign in SIDES:
        box(p, rail, (sign*(x-.018),center,z+.155), (.036,span,.368))
        box(p, IVORY, (sign*x,center,z+.091), (.017,span-.029,.058))
        for i in range(5):
            box(p, rail, (sign*(x+.014),back+.026+(span-.052)*i/4,z+.173), (.035,.05,.391))
        box(p, rail, (0,center+sign*(span/2-.018),z+.169), (2*x,.036,.354))
        for h in (.065,.281):
            box(p, WHEEL, (sign*x*.817,back-.013,z+h), (.091,.035,.058))
    if kind == 'minitruck':
        market(p, x, back, center, end, z)
    elif kind == 'pickup':
        pipes(p, x, center, z)
    else:
        drums(p, center, z)


def market(p, x, back, center, end, z):
    # Welded cage around staggered returnable produce crates.
    for sign in SIDES:
        a = sign*(x-.018)
        for t in (back+.035,center,end-.035):
            box(p, BLUE,(a,t,z+.782),(.038,.039,1.082))
        for h in (.586,.836,1.092,1.292):
            box(p, BLUE,(a,center,z+h),(.039,end-back,.034))
            box(p, BLUE,(0,center+sign*((end-back)/2-.031),z+h),(2*x,.035,.031))
    for s in SIDES:
        for i in range(4):
            y = center+(i-1.5)*.523
            for j in range(2+(i+s)%3):
                a = s*.322
                color = ((88,133,69),(183,76,40),(63,136,155))[(i+j+s)%3]
                h = z+.269*j
                box(p, color, (a,y,h+.132), (.612,.498,.266))
                for d in (-.217, .217):
                    box(p, color, (a+s*.307,y+d,h+.119),(.017,.031,.235))
                if j == 1+(i+s)%3:
                    box(p, (48,62,44),(a,y,h+.271),(.54,.431,.009))
                box(p, color, (a,y,h+.247), (.632,.513,.044))
                box(p, RUBBER,(a+s*.307,y,h+.171),(.009,.184,.043))


def pipes(p, x, center, z):
    # Longitudinal drainpipe bundles, recessed bores and two webbing straps.
    for s in SIDES:
        box(p, PAINT, (s*(x-.068),center+1.297,z+.602), (.049,.055,1.123))
    for h in (.63,.858,1.105):
        box(p, PAINT, (0,center+1.297,z+h), (2*x-.128,.052,.043))
    for tier in range(3):
        for i in range(5-tier):
            a = (i-2+tier*.5)*.287
            h = z+.146+tier*.249
            y = center-1.264+(i%2)*.023
            rod(p, CHROME, (a,y,h),(a,center+1.234,h),.143,12)
            rod(p, RUBBER, (a,y-.005,h),(a,y-.001,h),.126,12)
    for t in (-.771, .774):
        y = center+t
        box(p, RED, (0,y,z+.792), (.724,.063,.017))
        for sign in SIDES:
            rod(p, RED, (sign*.324,y,z+.788), (sign*.784,y,z+.187),.032,6)


def drums(p, center, z):
    for s in SIDES:
        for t in SIDES:
            c = (s*.329, center+t*.319, z)
            loft(p, BLUE if t>0 else (104,131,73), c, [
                (0,.255,.255),(.053,.296,.296),(.871,.296,.296),(.913,.269,.269)], 16,1)
            for h in (.227,.682,.908):
                rod(p, PLASTIC, (c[0],c[1],z+h-.018), (c[0],c[1],z+h+.018), .302, 16)
            rod(p, IVORY, (c[0]+.161,c[1],z+.924), (c[0]+.161,c[1],z+.941), .034, 8)
        box(p, PLATE, (s*.329,center,z+.941), (.061,1.251,.014))
        for t in SIDES:
            rod(p, PLATE, (s*.329,center+t*.62,z+.941),
                (s*.329,center+t*.676,z+.273),.026,6)
