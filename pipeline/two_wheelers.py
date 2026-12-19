"""Local two-wheelers, Z-up in metres. Alloy, body and rider share one draw."""
from math import cos, sin, pi
from fleet_parts import (PAINT, FABRIC, RUBBER, PLASTIC, CHROME, GLASS, WHEEL, HEAD,
                         TAIL, BLINK, IVORY, RED, plate, vehicle)
from pilot import loft
from rickshaw import batch, box, panel, rod

BIKES = ('commuter', 'roadster', 'sport', 'retro', 'stepthrough', 'esport')
LEATHER = (97, 63, 45)
DENIM = (46, 59, 77)


def wheel(p, x, y, r, w, spokes, alloy):
    """Rounded tread, open rim, cast or wire spokes and an offset disc brake."""
    def lathe(color, profile):
        vertices, faces = p[color]
        for j,(dx,d) in enumerate(profile):
            i = len(vertices)
            for k in range(24):
                a = pi*k/12
                vertices.append((x+dx*w, y+d*r*cos(a), r+d*r*sin(a)))
                if j:
                    b,c = i+k,i+(k+1)%24
                    faces.extend(((b-24,c-24,c),(c,b,b-24)))
    lathe(RUBBER, [(-.34,.67),(-.5,.86),(-.32,.977),(0,1),(.32,.977),(.5,.86),(.34,.67)])
    lathe(alloy, [(.34,.72),(.35,.633),(-.35,.633),(-.34,.72)])
    rod(p,WHEEL,(-.091,y,r),(.091,y,r),.053,12)
    rod(p,CHROME,(.036,y,r),(.041,y,r),r*.424,16)
    rod(p,PLASTIC,(.041,y,r),(.045,y,r),r*.28,12)
    for i in range(spokes):
        a = 2*pi*i/spokes
        thin = spokes>10
        t = a+(.31*(-1)**i if thin else .05)
        rod(p,alloy,((-.025 if i%2 else .025) if thin else 0,y+.03*cos(t),r+.03*sin(t)),
            (0,y+r*.65*cos(a),r+r*.65*sin(a)),.004 if thin else .022,5,.004 if thin else .012)


def fender(p, y, r, w, color, start, end):
    """Painted mudguard with lips that wrap below the crown."""
    def point(t, x):
        radius = r+.042-.023*abs(x)**3
        return (x*w, y+radius*cos(t), r+radius*sin(t))
    for i in range(12):
        a,b = (pi*(start+(end-start)*t/12) for t in (i,i+1))
        for u,v in [(-1,-.6),(-.6,.6),(.6,1)]:
            panel(p,color,[point(a,u),point(b,u),point(b,v),point(a,v)])


def pod(p, mat, center, x, y, h, power=.52):
    loft(p,mat,center,[(-h/2,.72*x,.78*y),(-.21*h,x,y),(.27*h,x,y),
                       (h/2,.74*x,.72*y)],12,power)


# Hip height, shoulder advance, grip height, boot centre, helmet, pants.
POSE = {
    'commuter': (.785,.082,1.058,.053,PLASTIC,DENIM),
    'roadster': (.8,.045,1.103,.119,IVORY,(70,69,56)),
    'sport': (.833,.246,.994,-.09,PAINT,RUBBER),
    'retro': (.761,.021,1.092,.223,(125,46,40),(70,46,39)),
    'stepthrough': (.777,.046,1.072,.244,RUBBER,(111,102,92)),
    'esport': (.791,.115,1.036,.192,IVORY,DENIM),
}


def rider(p, kind, low):
    """Contact points stay fixed to the seat, grips and step or foot pegs."""
    seat,lean,bar,foot,helmet,pants = POSE[kind]
    skin = (134,86,61) if kind in ('roadster','esport','stepthrough') else (166,117,82)
    hip = -.156
    neck = hip+lean
    z = seat + .523 - lean*.16
    loft(p,FABRIC,(0,hip,seat),[(.01,.146,.111),(.103,.163,.135),
        (.196,.142,.119,0,lean*.29),(.39-lean*.13,.195,.127,0,lean*.89),
        (z-seat-.056,.191,.102,0,lean),(z-seat,.097,.087,0,lean)],14,.77)
    rod(p,skin,(0,neck,z-.033),(0,neck+.024,z+.114),.068)
    rod(p,FABRIC,(0,neck,z-.015),(0,neck,z+.03),.091,10,.077)
    q = neck+.041
    loft(p,helmet,(0,q,z),[(.038,.105,.157),(.067,.13,.162),
        (.189,.137,.159),(.251,.116,.126),(.293,.074,.076),(.304,.024,.033)],16,.83)
    pod(p,RUBBER,(0,q+.099,z+.166),.126,.084,.129,.8)
    pod(p,GLASS,(0,q+.11,z+.171),.126,.083,.101,.81)
    box(p,CHROME,(0,q-.159,z+.116),(.118,.009,.015))
    pack = kind in ('commuter','esport','sport')
    if pack:
        pod(p,PLASTIC,(0,hip-.162+lean*.49,seat+.298),.156,.105,.397)
        pod(p,RUBBER,(0,hip-.248+lean*.49,seat+.234),.111,.032,.192)
    for s in (-1,1):
        rod(p,WHEEL,(s*.118,q+.046,z+.16),(s*.142,q+.046,z+.16),.021)
        rod(p,CHROME if kind in ('retro','roadster') else RUBBER,
            (s*.131,q-.006,z+.212),(s*.105,q-.121,z+.199),.01,6)
        if pack:
            rod(p,RUBBER,(s*.116,hip+.086,seat+.182),(s*.125,neck+.093,z-.045),.024,6)
            rod(p,RUBBER,(s*.125,neck+.093,z-.045),(s*.125,neck-.116,z-.031),.027,6)
            rod(p,RUBBER,(s*.125,neck-.116,z-.031),(s*.117,hip-.145+lean*.47,seat+.399),.025,6)
        elbow = (s*.235,.111+lean*.41,z-.21)
        hand = (s*.288,.416,bar)
        rod(p,FABRIC,(s*.125,neck,z-.084),elbow,.081,10,.056)
        loft(p,FABRIC,elbow,[(-.058,.024,.031),(.002,.061,.06),(.052,.028,.034)],9)
        rod(p,skin if kind in ('retro','commuter') else FABRIC,elbow,hand,.058,10,.037)
        pod(p,RUBBER if kind=='sport' else skin,hand,.054,.058,.086)
        knee = (s*.145 if low else s*.186,.189,seat-.104)
        ankle = (s*.14 if low else s*.179,foot,.343)
        rod(p,pants,(s*.076,hip,seat+.052),knee,.102,10,.08)
        loft(p,pants,knee,[(-.076,.022,.024),(-.04,.072,.069),
            (.009,.078,.082),(.055,.063,.061),(.081,.013,.017)],10,.91)
        rod(p,pants,knee,ankle,.08,10,.051)
        pod(p,RUBBER,(ankle[0],foot+.041,.312),.071,.133,.099)
        box(p,PLASTIC,(ankle[0],foot+.041,.264),(.127,.222,.02))


def steering(p, kind, y, r):
    seat, _, bar, _, _, _ = POSE[kind]
    fast = kind in ('sport','esport')
    trim = CHROME if kind in ('roadster','retro') else PLASTIC
    rod(p,RUBBER,(-.343,.416,bar),(.343,.416,bar),.023)
    rod(p,PLASTIC,(-.122,.523,.835),(.122,.523,.835),.03)
    rod(p,PLASTIC,(0,.424,.801),(0,.529,.837),.04)
    rod(p,WHEEL,(-.113,y-.095,r*2+.026),(.113,y-.095,r*2+.026),.014,6)
    rod(p,PLASTIC,(0,.527,bar-.144),(0,.584,bar-.151),.022,6)
    front,height = {'roadster': (.682,.822), 'commuter': (.681,.843),
        'sport': (.715,.676), 'retro': (.659,.806), 'stepthrough': (.66,.78),
        'esport': (.643,.853)}[kind]
    rod(p,PLASTIC,(0,.532,height+.052),(0,front,height),.017,6)
    plate(p,front,height,.239,.063,(39,141,88) if kind=='esport' else IVORY)
    for s in (-1,1):
        rod(p,WHEEL,(s*.108,y,r),(s*.109,.556,.758),.033,10,.026)
        rod(p,WHEEL,(s*.066,y,r),(s*.119,y,r),.027)
        rod(p,CHROME,(s*.109,.556,.758),(s*.104,.44,bar),.021)
        rod(p,trim,(s*.205,.419,bar),(s*.354,.521,bar+(.129 if fast else .203)),.011,6)
        mirror = (s*.354,.521,bar+(.129 if fast else .203))
        pod(p,trim,mirror,.068,.022,.088,.81)
        pod(p,GLASS,(mirror[0],.512,mirror[2]),.057,.021,.071,.81)
        rod(p,CHROME,(s*.183,.443,bar),(s*.334,.481,bar-.017),.009,6)
        for end,level in ((.642,bar-.151),(-.861,seat-.1)):
            edge = .22 if end>0 and kind=='sport' else .146
            rod(p,PLASTIC,(0,end-.116 if end>0 else end,level),(s*edge,end,level),.012,6)
            box(p,BLINK,(s*edge,end,level),(.05,.068,.037))
    pod(p,PLASTIC,(0,.484,bar+.03),.098,.061,.083)
    if kind in ('retro','roadster'):
        z = bar if kind=='retro' else bar-.124
        rod(p,PAINT,(0,.423,z),(0,.65,z),.117,20,.096)
        rod(p,CHROME,(0,.641,z),(0,.681,z),.104,20)
        rod(p,HEAD,(0,.681,z),(0,.697,z),.084,20,.071)
        if kind=='roadster':
            for s in (-1,1):
                rod(p,CHROME,(s*.088,.53,.97),(s*.088,.507,1.121),.042,10)
    elif fast:
        z = .852 if kind=='sport' else .663
        loft(p,PAINT,(0,.59,z),[(-.159,.053,.077),(-.01,.186,.213),
            (.107,.207,.176,0,-.032),(.15,.131,.135,0,-.079)],12,.51)
        for s in (-1,1):
            rod(p,HEAD,(s*.013,.802,z),(s*.162,.752,z+.061),.019,7,.033)
        if kind=='sport':
            loft(p,GLASS,(0,.612,z+.107),[(0,.145,.098),(.154,.114,.038,0,-.096)],12,.48)
    else:
        pod(p,PAINT,(0,.535,bar-.017),.194,.141,.215)
        pod(p,RUBBER,(0,.661,bar-.013),.14,.027,.139)
        pod(p,HEAD,(0,.679,bar-.013),.127,.024,.108)


def motorcycle(p, kind, seat):
    road = kind=='roadster'
    sport = kind=='sport'
    metal = CHROME if road else WHEEL
    # Cradle, finned cylinder, primary case, rear shocks and pegs.
    rod(p,PLASTIC,(0,.474,.855),(0,.254,.244),.041)
    rod(p,metal,(-.134,-.045,.398),(.134,-.045,.398),.132,16)
    rod(p,PLASTIC,(-.233,POSE[kind][3],.245),(.233,POSE[kind][3],.245),.019)
    pod(p,WHEEL,(0,.135,.516),.116,.139,.29)
    for i in range(6):
        box(p,metal,(0,.153,.474+i*.034),(.279,.239,.011))
    for s in (-1,1):
        rod(p,metal,(s*.108,-.71,.291),(s*.134,-.537,.71),.024)
        rod(p,PLASTIC,(s*.107,-.71,.291),(s*.101,-.104,.368),.032)
        rod(p,metal,(s*.134,-.047,.406),(s*.146,-.047,.406),.081,12)
        rod(p,PLASTIC,(s*.115,-.085,.303),(s*.121,-.465,.717),.033)
        rod(p,PLASTIC,(s*.115,-.085,.303),(s*.121,.043,.725),.033)
    # Distinct silhouettes for flat commuter tank, teardrop and angular fairing.
    if road:
        loft(p,PAINT,(0,.253,0),[(.658,.115,.252),(.81,.192,.301),
             (.917,.173,.243,0,.038),(.973,.079,.154,0,.056)],20,.92)
        for s in (-1,1):
            pod(p,RUBBER,(s*.159,.124,.824),.032,.092,.119,.94)
            pod(p,LEATHER,(s*.18,-.596,.619),.076,.187,.216)
            box(p,CHROME,(s*.256,-.596,.586),(.014,.055,.041))
            box(p,PLASTIC,(s*.251,-.596,.61),(.013,.318,.028))
        pod(p,LEATHER,(0,-.567,.782),.151,.184,.109)
    elif sport:
        loft(p,PAINT,(0,.233,0),[(.618,.117,.149),(.771,.139,.253),
             (.923,.185,.246,0,.041),(.968,.095,.119,0,.027)],12,.64)
        for s in (-1,1):
            loft(p,PAINT,(s*.172,.343,0),[(.207,.022,.15,0,-.089),
                 (.591,.051,.128),(.787,.056,.203,0,.018),
                 (.916,.049,.13,0,.106)],10,.54)
            for i in range(3):
                rod(p,RUBBER,(s*.219,.287+i*.041,.643),(s*.231,.36+i*.034,.763),.012,5)
        loft(p,PAINT,(0,-.558,0),[(.733,.133,.221),(.798,.159,.273),
             (.863,.128,.182,0,-.037)],12,.57)
        pod(p,RUBBER,(0,-.603,.892),.145,.189,.087)
    else:
        pod(p,PAINT,(0,.249,.784),.157,.268,.241)
        for s in (-1,1):
            rod(p,IVORY,(s*.127,.06,.77),(s*.156,.346,.819),.016,6,.006)
            rod(p,CHROME,(s*.112,-.614,.738),(s*.112,-.845,.846),.016)
        box(p,CHROME,(0,-.867,.839),(.259,.181,.023))
        for i in range(4):
            box(p,RUBBER,(0,-.8-.043*i,.853),(.233,.022,.006))
    rod(p,CHROME,(.102,.216,.598),(.153,.291,.223),.024)
    rod(p,CHROME,(.153,.291,.223),(.153,-.218,.229),.024)
    end = (.185,-.612,.503) if sport else (.184,-.934,.361)
    rod(p,PLASTIC if sport else CHROME,(.153,-.218,.229),end,.044,10,.077)
    rod(p,RUBBER,end,(end[0],end[1]-.028,end[2]+.01),.061,10)
    pod(p,PLASTIC,(0,-.251,.593),.139,.177,.211)
    pod(p,PAINT,(0,-.445,seat-.109),.157,.425,.137)


def scooter(p, kind, seat):
    retro = kind=='retro'
    ev = kind=='esport'
    # Raised battery deck or steel running boards. No exhaust on the electric.
    pod(p,PAINT,(0,0,.212),.228,.367,.081 if ev else .069)
    box(p,RUBBER,(0,.071,.245),(.411,.58,.02))
    for s in (-1,1):
        rod(p,PLASTIC,(s*.111,-.644,.241),(s*.117,-.264,.274),.054,9)
        rod(p,CHROME,(s*.148,-.754,.799),(s*.143,-.431,.704),.015)
    rod(p,CHROME,(-.149,-.754,.799),(.149,-.754,.799),.015)
    if not ev:
        rod(p,RUBBER,(.169,-.266,.253),(.158,-.783,.302),.073,12)
        rod(p,CHROME,(.231,-.359,.261),(.22,-.733,.292),.034,8)
    if retro:
        loft(p,PAINT,(0,-.353,0),[(.219,.175,.112,0,.107),(.416,.211,.164,0,.084),(.533,.226,.239),
             (.627,.216,.395,0,-.086),(.714,.163,.342)],16,.83)
        for s in (-1,1):
            pod(p,PAINT,(s*.146,-.525,.524),.108,.332,.328,.93)
            rod(p,CHROME,(s*.253,-.578,.541),(s*.221,-.31,.478),.009)
        loft(p,PAINT,(0,.414,0),[(.201,.211,.045,0,-.109),(.397,.215,.056,0,-.072),(.554,.235,.06,0,.073),
             (.89,.243,.063,0,.117),(.956,.111,.055,0,.092)],16,.44)
        pod(p,PAINT,(0,.558,.722),.065,.083,.436)
        for i in range(4):
            box(p,CHROME,(0,.64,.612+.037*i),(.102,.014,.013))
    else:
        taper = .119 if ev else .01
        loft(p,PAINT,(0,-.345,0),[(.183,.116,.097,0,.105),(.363,.18,.13,0,.088),
             (.543,.22,.258-taper),(.622,.199,.367-taper*.82,0,-.087),
             (seat-.036,.17,.397,0,-.058)],14,.49)
        loft(p,PAINT,(0,.452,0),[(.183,.183,.053,0,-.158),
             (.398,.214,.064,0,-.114),(.559,.203,.077,0,.04),(.683,.194,.108,0,.084),
             (.908,.093 if ev else .165,.091,0,.081),(1.041,.081,.071)],12,.58)
        for s in (-1,1):
            rod(p,PLASTIC,(s*.143,-.772,.669),(s*.214,-.33,.542),.014,6)
            if ev:
                rod(p,RED,(s*.161,-.218,.331),(s*.113,-.644,.241),.022)
                rod(p,PLASTIC,(s*.197,-.278,.524),(s*.113,-.644,.241),.016)
                rod(p,HEAD,(s*.177,.626,.723),(s*.126,.618,.869),.012)
            else:
                rod(p,CHROME,(s*.207,.574,.712),(s*.146,.594,.879),.018)


def bike(kind):
    seat = POSE[kind][0]
    i = BIKES.index(kind)
    low = i>=3
    y,r = (.644,.241) if low else (.71,.291)
    width = (.094,.117,.147,.102,.093,.115)[i]
    spokes = (5,12,7,8,4,6)[i]
    alloy = (PLASTIC,CHROME,PLASTIC,WHEEL,WHEEL,PLASTIC)[i]
    p = batch()
    (scooter if low else motorcycle)(p,kind,seat)
    fender(p,y,r,width*.713,PAINT,.253,.915)
    fender(p,-y,r,width*.711,PLASTIC,.136,.869)
    length = .227 if kind in ('sport','roadster') else .377
    pod(p,LEATHER if kind=='retro' else RUBBER,(0,.01-length,seat-.035),.167,length,.106)
    rod(p,PLASTIC,(0,-y,2*r+.034),(0,-y+.044,seat-.071),.048,7)
    pod(p,PLASTIC,(0,-.795,seat-.082),.119,.101,.102)
    pod(p,TAIL,(0,-.866,seat-.079),.118,.047,.068)
    box(p,PLASTIC,(0,-.887,.598),(.133,.054,.128))
    rod(p,PLASTIC,(0,-.868,.621),(0,-.781,seat-.087),.034,6)
    plate(p,-.924,.589,.204,.096,(39,141,88) if kind=='esport' else IVORY)
    steering(p,kind,y,r)
    rider(p,kind,low)
    return vehicle(p,[(0,s*y,r,width) for s in (-1,1)],
                   lambda *args: wheel(*args,spokes,alloy))
