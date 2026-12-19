"""Build the cow and goat skins in metres. Hips are at the origin, +Y forward."""
from math import cos, exp, sin

from bovid_head import head
from canine_mesh import Coat, blend, mix, smooth
from pilot import ROOT

SIDES = (("left", -1), ("right", 1))
HIDE = (203, 196, 176)
SHADE = (112, 107, 98)
CHESTNUT = (88, 52, 33)
INK = (43, 34, 30)


def skeleton(m, goat):
    m.bone("hips", [0, 0, 0])
    m.bone("chest", [0, .175 if goat else .345, 0], "hips")
    m.bone("neck", [0, .137, .056] if goat else [0, .258, .067], "chest")
    m.bone("head", [0, .164, .174] if goat else [0, .391, .111], "neck")
    m.bone("tail", [0, -.369, .076] if goat else [0, -.713, .110], "hips")
    m.bone("tailMid", [0, -.048, .03] if goat else [0, -.081, -.261], "tail")
    m.bone("tailTip", [0, -.044, .029] if goat else [0, -.024, -.309], "tailMid")
    for side, s in SIDES:
        m.bone(side+"Ear", [s*.065, .033, .005] if goat else [s*.106, .032, .008], "head")
        fore, hind = side+"Front", side+"Rear"
        m.bone(fore+"Upper", [s*.085, .109, -.032] if goat else [s*.185, .205, -.055], "chest")
        m.bone(fore+"Lower", [0, -.100, -.199] if goat else [0, -.174, -.349], fore+"Upper")
        m.bone(fore+"Paw", [0, .098, -.288] if goat else [0, .164, -.508], fore+"Lower")
        m.bone(hind+"Upper", [s*.087, -.239, 0] if goat else [s*.18, -.52, 0], "hips")
        m.bone(hind+"Lower", [0, .095, -.207] if goat else [0, .165, -.348], hind+"Upper")
        m.bone(hind+"Hock", [0, -.147, -.166] if goat else [0, -.239, -.317], hind+"Lower")
        m.bone(hind+"Paw", [0, .034, -.146] if goat else [0, .055, -.247], hind+"Hock")


# Each row joins the dorsal contour (Y, Z) to the ventral contour (Y, Z).
# The slant across the neck gives the brisket room to flex as the head dips.
BODY = [
    (-.765,.004,-.765,-.043,.048), (-.744,.087,-.744,-.146,.138),
    (-.703,.135,-.703,-.229,.192), (-.662,.158,-.662,-.283,.226),
    (-.602,.184,-.602,-.314,.255), (-.520,.206,-.520,-.331,.269),
    (-.437,.205,-.437,-.342,.251), (-.367,.189,-.367,-.361,.239),
    (-.297,.178,-.297,-.389,.247), (-.228,.172,-.228,-.419,.266),
    (-.138,.172,-.138,-.449,.289), (-.051,.176,-.051,-.461,.307),
    (.054,.183,.054,-.466,.319), (.164,.198,.164,-.457,.318),
    (.255,.212,.255,-.446,.300), (.32,.223,.32,-.438,.28),
    (.396,.250,.396,-.419,.264), (.451,.288,.451,-.395,.252),
    (.516,.329,.516,-.374,.255), (.582,.343,.582,-.354,.244),
    (.638,.319,.653,-.325,.217), (.676,.266,.725,-.280,.191),
    (.701,.231,.791,-.215,.171), (.737,.219,.848,-.156,.152),
    (.79,.212,.914,-.095,.128), (.848,.213,.967,-.058,.107),
    (.904,.222,1.018,-.032,.101), (.951,.235,1.061,-.034,.117),
    (.983,.266,1.105,-.051,.132), (1.023,.289,1.149,-.074,.142),
    (1.068,.291,1.196,-.101,.145), (1.102,.275,1.231,-.132,.137),
    (1.125,.240,1.258,-.153,.121), (1.145,.190,1.282,-.174,.105),
    (1.166,.151,1.299,-.186,.094), (1.194,.114,1.316,-.187,.093),
    (1.220,.079,1.333,-.174,.098), (1.248,.044,1.349,-.155,.104),
    (1.274,.018,1.361,-.134,.102), (1.302,.006,1.366,-.111,.092),
    (1.328,-.018,1.367,-.089,.078), (1.35,-.042,1.367,-.076,.048),
]


def shade(x, y, z, goat):
    def patch(px, py, pz, dx, dy, dz):
        return exp(-((abs(x)-px)/dx)**2-((y-py)/dy)**2-((z-pz)/dz)**2)
    occlusion = .29*patch(.22, .73, -.099, .15, .19, .24)
    occlusion += .36*patch(.123, 1.123, .153, .065, .078, .041)
    if goat:
        fur = mix(HIDE, (238, 228, 202), .6)
        border = .021*sin(31*y+14*z)+.013*sin(43*z-17*y)
        hood = smooth((y-.86+z*.19+border)*30) * smooth((abs(x)-.01-.042*z)*28)
        flank = patch(.24, -.465+x*.29, .015, .167, .197, .253)
        spots = .91*patch(.239, -.126-x*.43, .059+x*.17, .134, .116, .142)
        fur = mix(fur, CHESTNUT, max(hood, smooth((flank+spots+border-.18)*2.65)))
        fur = mix(fur, INK, .80*patch(.136, 1.078, .16, .05, .312, .139))
    else:
        mantle = .83*patch(.104, .615, .238, .315, .347, .193)
        flank = .45*patch(.231, -.455, .148, .253, .237, .184)
        fur = mix(HIDE, SHADE, mantle + flank)
        fur = mix(fur, (236, 230, 214), .65*smooth((-z-.079)*4.8))
    fur = mix(fur, INK, .73*smooth((y-1.26)*17))
    variation = .008*sin(y*241-33*z)+.012*cos(z*413-91*x+34*y)
    return tuple(c*(1-occlusion+variation) for c in fur)


def torso(m, goat):
    def section(i, u, v):
        j = int(i)
        top, h, bottom, l, w = mix(BODY[j], BODY[min(j+1,len(BODY)-1)], i-j)
        t = .5*(v+1)
        x, y = u*w*(1-.066*v), top+(bottom-top)*t
        z = h+(l-h)*t
        if i < 21:
            z += .011*(1-t)*exp(-(x/.043)**2)
        if goat:
            z -= .13*(1-t)*exp(-((top-.551)/.173)**2)
            z += .025*t*exp(-((top-.33)/.4)**2)
        elif 18 <= i <= 29:
            # Pull the thin ventral fold down under the neck and into the brisket.
            z -= exp(-((y-.826)/.23)**2)*max(v,0)**22*(.176+.013*sin(77*y))
        if y < .358:
            skin = blend("hips", "chest", (y+.322)/.68)
        elif y < .805:
            skin = blend("chest", "neck", (y-.488)/.306)
        else:
            skin = blend("neck", "head", (y-.821)/.241)
        color = shade(x, y, z, goat)
        if goat:
            x *= .51-.043*exp(-((y-.643)/.24)**2)
            z = .56*z + .128*smooth((top-.53)/.50)
            y *= .52
        return (x, y, z), color, skin
    # Extra hide samples along the ribs avoid stair-steps at the coat boundary.
    m.shape([*range(9), *(8+i/3 for i in range(1,21)), *range(15,len(BODY))], 36, section)


def leg(m, side, s, front, goat):
    link = side+("Front" if front else "Rear")
    x, shoulder, _ = m.origin[m.bones[link+"Upper"]]
    _, knee, knee_z = m.origin[m.bones[link+"Lower"]]
    _, y, z = m.origin[m.bones[link+"Paw"]]
    _, hock, hock_z = m.origin[m.bones[link+("Paw" if front else "Hock")]]
    span = .5 if goat else 1
    profile = [
        (knee_z+.121, .39, .087, .131), (knee_z+.074, .165, .080, .123),
        (knee_z+.018, .009, .071, .107), (knee_z-.026, -.02, .069, .092),
        (knee_z-.064, .186, .064, .086), (knee_z-.118, .435, .055, .074),
        (knee_z-.184, .685, .046, .054), (knee_z-.232, .788, .041, .047),
        (knee_z-.262, .836, .049, .054), (knee_z-.286, .866, .051, .059),
        (knee_z-.314, .876, .046, .049), (knee_z-.36, .866, .036, .038),
        (knee_z-.417, .854, .034, .033), (knee_z-.45, .836, .042, .045),
        (knee_z-.468, .841, .045, .046), (knee_z-.481, .897, .04, .04),
        (knee_z-.508, 1, .04, .04),
    ] if front else [
        (knee_z+.118,.42,.103,.144), (knee_z+.077,.212,.104,.147),
        (knee_z+.019,.201,.096,.138), (knee_z-.035,.222,.089,.121),
        (knee_z-.081,.293,.074,.115), (knee_z-.128,.469,.065,.093),
        (knee_z-.181,.65,.056,.076), (knee_z-.232,.816,.043,.057),
        (knee_z-.273,.915,.042,.061), (knee_z-.308,1,.051,.064),
        (knee_z-.333,.978,.048,.058), (knee_z-.367,.965,.039,.042),
        (knee_z-.414,.945,.034,.038), (knee_z-.481,.916,.033,.037),
        (knee_z-.507,.911,.042,.049), (knee_z-.528,.887,.047,.049),
        (knee_z-.548,.823,.038,.04), (knee_z-.564,.77,.041,.045),
    ]

    def section(row, u, v):
        height, f, w, d = row
        if height >= knee_z:
            center = knee+f*(shoulder-knee)
        else:
            center = knee+f*(hock-knee)
        if front:
            center += .046*span*exp(-((height-knee_z)/.164)**2)
        if goat:
            height = knee_z+(height-knee_z)*(z-knee_z)/(-.508 if front else -.564)
        if height > hock_z+.084*span:
            skin = blend(link+"Upper", link+"Lower", .5+(knee_z-height)/(.196*span))
        elif not front and height > z+.074*span:
            skin = blend(link+"Lower", link+"Hock", .5+(hock_z-height)/(.16*span))
        else:
            skin = blend(link+("Lower" if front else "Hock"), link+"Paw", 1+(z-height)/(.065*span))
        base = mix(HIDE, CHESTNUT if goat else SHADE, smooth((.21+(z-height)/span)*5))
        return (x+u*w*span,center-d*v*span,height),mix(base,SHADE,.12*(1+v)),skin

    attach(m, s, front, profile, section, span)
    cloven(m, link+"Paw", x, y, z, goat)


def attach(m, s, front, profile, section, span):
    # Bridge the thigh into the flank with a continuous, weighted sleeve.
    start = len(m.vertices)
    lo, hi = (29, 35) if front else (2, 8)
    mid = (lo+hi)//2
    def idx(j, k):
        return 36*j+((18-k if s < 0 else k) % 36)
    cut = {idx(j, k) for j in range(lo, hi+1) for k in range(-2, 9)}
    m.triangles = [f for f in m.triangles if not all(i in cut for i in f)]
    seam = ([idx(j, -2) for j in range(mid, lo, -1)]
          + [idx(lo, k) for k in range(-2, 8)]
          + [idx(j, 8) for j in range(lo, hi)]
          + [idx(hi, k) for k in range(8, -2, -1)]
          + [idx(j, -2) for j in range(hi, mid, -1)])
    if s < 0:
        seam = [seam[(len(seam)//2-i)%len(seam)] for i in range(len(seam))]
    m.shape(profile, len(seam)//2, section)
    first_ring = len(m.vertices)
    m.sleeve(seam, start, len(seam)//2, s, front, scale=span*2.03)
    relax(m, set(seam) | set(range(first_ring, len(m.vertices))))


def relax(m, margin):
    # Relax the edge between the broad, weight-bearing shoulder and the cannon.
    adjacent = {k:set() for k in margin}
    for face in m.triangles:
        for vertex in face:
            if vertex in margin:
                adjacent[vertex].update(face)
    for _ in range(4):
        relaxed = {}
        for k, neighbours in adjacent.items():
            centroid = tuple(sum(row)/len(row) for row in zip(*(m.vertices[t] for t in neighbours)))
            relaxed[k] = mix(m.vertices[k], centroid, .51)
        for k in relaxed:
            m.vertices[k] = relaxed[k]


def cloven(m, paw, x, y, z, goat):
    # Separate medial and lateral claws with curved toe walls and a flat sole.
    k = .041/.088 if goat else 1
    for toe in (-1, 1):
        def horn(row, u, v):
            h, spread, radius, offset, depth = row
            p = x+toe*k*(spread+.004*v)+u*radius*k, y+k*(offset+depth*v), z+k*h
            return p, mix((42,35,31),(110,93,71), smooth(1.12+h*12-.18*v)), paw
        m.shape([(-.088,.027,.024,.016,.07),(-.079,.027,.026,.021,.076),
                 (-.066,.025,.026,.017,.074),(-.037,.022,.026,.009,.067),
                 (-.012,.018,.026,.003,.058),(-.002,.017,.027,0,.054),
                 (.008,.015,.024,0,.043)], 12, horn)
        m.oval(paw,(x+toe*.027*k,y-.041*k,z+.017*k),(.012*k,.019*k,.021*k), INK, count=6)


def tail(m, goat):
    def ring(i, u, v):
        y, z, r = trace[i]
        p = r*u, y+(1 if goat else -1)*r*v, z
        if i < 4:
            skin = blend("hips", "tail", i/2)
        elif i < 8:
            skin = blend("tail", "tailMid", (i-3)/3)
        else:
            skin = blend("tailMid", "tailTip", (i-7)/3)
        color = mix(HIDE, CHESTNUT if goat else INK, smooth((i-5)/3 if goat else (i-8)/2))
        return p, color, skin
    trace = [
        (-.343,.045,.017),(-.367,.072,.021),(-.388,.082,.024),(-.407,.091,.026),
        (-.419,.100,.028),(-.430,.109,.027),(-.438,.118,.026),(-.446,.129,.022),
        (-.461,.138,.019),(-.471,.148,.012),(-.478,.153,.008),(-.483,.157,.002)
    ] if goat else [
        (-.676,.137,.033),(-.710,.123,.036),(-.749,.074,.031),(-.772,.017,.026),
        (-.784,-.059,.023),(-.792,-.13,.021),(-.799,-.212,.018),(-.806,-.305,.016),
        (-.812,-.391,.015),(-.816,-.465,.017),(-.820,-.518,.024),(-.821,-.606,.031),
        (-.826,-.690,.029),(-.830,-.742,.023),(-.841,-.813,.005)
    ]
    m.shape(range(len(trace)), 12, ring)


def model(species):
    if species not in ("cow","goat"):
        raise ValueError("Expected cow or goat")
    goat = species == "goat"
    m = Coat()
    skeleton(m, goat)
    torso(m, goat)
    head(m, goat)
    for name, s in SIDES:
        for front in (True, False):
            leg(m, name, s, front, goat)
    tail(m, goat)
    return m.glb(species)


if __name__ == "__main__":
    for name in ("cow", "goat"):
        (ROOT/(name+".glb")).write_bytes(model(name))
