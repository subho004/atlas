"""Short-haired Bengaluru tabby. Mesh and bind offsets in metres, +Y forward."""
from math import cos, exp, hypot, pi, sin

import numpy as np

from canine_mesh import Coat, blend, mix, smooth
from pilot import ROOT


SIDES = [("left", -1), ("right", 1)]
BRINDLE = (175, 149, 118)
BIB = (235, 219, 193)
MASK = (57, 46, 39)
LID = (38, 30, 25)
RINGS = 32


def skeleton(m):
    m.bone("hips", [0, 0, 0])
    m.bone("chest", [0, .074, 0], "hips")
    m.bone("neck", [0, .067, .016], "chest")
    m.bone("head", [0, .081, .033], "neck")
    m.bone("tail", [0, -.172, .023], "hips")
    m.bone("tailMid", [0, -.088, .028], "tail")
    m.bone("tailTip", [0, -.063, .094], "tailMid")
    for side, sign in SIDES:
        m.bone(side+"Ear", [sign*.036, -.007, .032], "head")
        fore, hind = side+"Front", side+"Rear"
        m.bone(fore+"Upper", [sign*.032, .047, -.007], "chest")
        m.bone(fore+"Lower", [0, -.056, -.085], fore+"Upper")
        m.bone(fore+"Paw", [0, .050, -.104], fore+"Lower")
        m.bone(hind+"Upper", [sign*.034, -.122, 0], "hips")
        m.bone(hind+"Lower", [0, .056, -.073], hind+"Upper")
        m.bone(hind+"Hock", [0, -.077, -.068], hind+"Lower")
        m.bone(hind+"Paw", [0, .021, -.055], hind+"Hock")


def tabby(x, y, z, v):
    # Broken bars curve from the dark dorsal stripe to the pale lower ribs.
    position = y*178 + .69*sin(y*63+4*v) + .58*sin(5*v+y*18) + .19*sin(142*x)
    thread = .05*cos(z*703+x*139)*sin(116*y+411*x)
    base = mix(BRINDLE, BIB, smooth(v+.08))
    stripe = smooth(cos(position)*.86+.25)*(.66+.19*cos(69*y-2*v))
    back = smooth((-v-.85)*7)
    dark = max(.81*back, stripe*(1-smooth(v*1.22+.12)))
    return mix(base, MASK, min(1, dark+thread+.06))


def markings(x, y, z, v):
    tone = mix(BRINDLE, BIB, smooth(v*1.6+.42))
    # Cheek stripes, forehead bars and the light inner corner of each eye.
    cheek = cos(363*z-101*y-12*x)
    forehead = cos(488*x+sin(108*y))
    mark = max(smooth((cheek-.28)*1.6)*smooth((x-.033)*80),
               smooth((forehead-.18)*1.5)*smooth((z-.062)*51))
    tone = mix(tone, MASK, .8*mark)
    muzzle = smooth((y-.251)*61)*smooth((.058-z)*96)
    tone = mix(tone, BIB, muzzle)
    socket = exp(-((x-.019)/.014)**2-((y-.264)/.013)**2-((z-.065)/.009)**2)
    return mix(tone, LID, .94*socket)


def torso(m):
    # Each cross section is (longitudinal position, back, belly, half-width), mm.
    contour = [(-190, 23, 6, 7), (-182, 38, -16, 25), (-170, 49, -37, 39),
               (-152, 56, -50, 50), (-128, 60, -58, 55), (-104, 59, -56, 52),
               (-72, 54, -50, 44), (-44, 50, -50, 41), (-12, 48, -60, 44),
               (21, 49, -70, 48), (62, 53, -81, 54), (90, 58, -80, 56),
               (116, 59, -75, 54), (139, 60, -64, 49), (154, 61, -52, 45),
               (169, 65, -33, 40), (185, 72, -9, 36), (200, 86, 6, 39),
               (214, 97, 10, 45), (226, 102, 11, 49), (237, 103, 11, 50),
               (246, 100, 12, 48), (254, 95, 16, 45), (260, 86, 19, 40),
               (264, 76, 18, 34), (267, 68, 20, 28), (271, 59, 22, 25),
               (278, 49, 28, 19), (282, 45, 31, 8)]
    rows = []
    for a, b in zip(contour, contour[1:]):
        for j in range(a[0], b[0], 6 if a[0] < 200 else 4):
            if j > a[0] and b[0]-j < 3:
                continue
            rows.append((j, *mix(a[1:], b[1:], (j-a[0])/(b[0]-a[0]))))
    rows.append(contour[-1])

    def section(row, u, v):
        along, top, low, radius = row
        x, y, z = u*radius*.001, along*.001, ((1-v)*top+(1+v)*low)*.0005
        if along < 138:
            bones = blend("hips", "chest", (along+98)/195)
        elif along < 190:
            bones = blend("chest", "neck", (along-138)/52)
        else:
            bones = blend("neck", "head", (along-190)/29)
        tint = tabby(x, y, z, v) if along < 207 else markings(abs(x), y, z, v)
        return (x, y, z), tint, bones
    m.shape(rows, RINGS, section)
    return [row[0] for row in rows]


def attach(m, rows, sign, front):
    # Excise and stitch the shoulder and thigh into the flank before skinning.
    a, b = (90, 154) if front else (-152, -90)
    lo = rows.index(a)
    hi = min(range(len(rows)), key=lambda i: abs(rows[i]-b))
    mid = (lo+hi)//2

    def index(j, k):
        return RINGS*j+((RINGS//2-k if sign < 0 else k) % RINGS)
    cut = {index(j, k) for j in range(lo, hi+1) for k in range(-2, 7)}
    m.triangles = [f for f in m.triangles if not all(i in cut for i in f)]
    seam = ([index(j, -2) for j in range(mid, lo, -1)]
            + [index(lo, k) for k in range(-2, 6)]
            + [index(j, 6) for j in range(lo, hi)]
            + [index(hi, k) for k in range(6, -2, -1)]
            + [index(j, -2) for j in range(hi, mid, -1)])
    if sign < 0:
        seam = [seam[(len(seam)//2-i) % len(seam)] for i in range(len(seam))]
    return seam


FORE = [(-76, 99, 20, 33), (-85, 91, 18, 28), (-96, 86, 16, 23),
        (-104, 84, 15, 20), (-116, 86, 14, 18), (-126, 90, 13, 16),
        (-138, 94, 12, 15), (-151, 98, 11, 13), (-164, 102, 10, 12),
        (-173, 104, 10, 11), (-180, 106, 11, 12), (-190, 112, 11, 12),
        (-197, 115, 12, 12)]
HIND = [(-73, -105, 23, 43), (-82, -105, 21, 37), (-93, -111, 19, 28),
        (-105, -120, 16, 23), (-117, -131, 13, 18), (-126, -138, 12, 16),
        (-136, -143, 11, 15), (-143, -144, 11, 13), (-150, -141, 10, 12),
        (-158, -137, 9, 11), (-168, -133, 9, 10), (-180, -128, 9, 11),
        (-190, -124, 10, 11), (-197, -122, 11, 12)]


def limb(m, rows, side, sign, front):
    link = side+("Front" if front else "Rear")
    paw = link+"Paw"
    x = sign*(.032 if front else .034)

    def section(row, u, v):
        z, y, w, d = row
        if z < -176:
            bones = blend(link+("Lower" if front else "Hock"), paw, (-z-176)/25)
        elif not front and z < -110:
            bones = blend(link+"Lower", link+"Hock", (-z-116)/44)
        else:
            bones = blend(link+"Upper", link+"Lower", (-z-(71 if front else 58))/43)
        stripe = smooth(cos(.227*z-.63*u*sign+.2*v)+.12)
        color = mix(BRINDLE, MASK, .65*stripe)
        color = mix(color, BIB, smooth((-z-152+4*v+3*sign)/32))
        return (x+w*u*.001, (y-d*v)*.001, z*.001), color, bones

    seam = attach(m, rows, sign, front)
    start = len(m.vertices)
    m.shape(FORE if front else HIND, len(seam)//2, section)
    m.sleeve(seam, start, len(seam)//2, sign, front, scale=.43)
    y = .115 if front else -.122

    def pad(row, u, v):
        z, dy, w, d = row
        point = x+.001*w*u, y+.001*(dy+d*v), .001*z
        return point, mix((119, 91, 76), BIB, smooth((z+214)*.14)), paw
    m.shape([(-214, 8, 12, 13), (-211, 8, 15, 17), (-205, 7, 16, 18),
             (-198, 4, 14, 15), (-190, 0, 11, 12), (-187, -2, 9, 10)], 12, pad)
    for i in range(4):
        m.oval(paw, (x+(i-1.5)*.007, y+(.024 if i in (1, 2) else .021), -.207),
               (.0044, .0075, .007), BIB, count=7)


def fair(m):
    # Relax only the shoulder and hip transitions. The narrow flanks need
    # a smooth turn into the inner leg to avoid doubled-over skin at rest.
    vertices = np.array(m.vertices)
    x, y, z = vertices.T
    weight = np.minimum.reduce([(abs(x)-.008)*180, (.051-z)*55,
                                (z+.116)*45, (abs(y)-.035)*45, (.189-abs(y))*62])
    weight = np.clip(weight, 0, 1)[:, None]
    faces = np.array(m.triangles)
    a, b = faces.ravel(), np.roll(faces, 1, axis=1).ravel()
    degree = np.maximum(1, np.bincount(a, minlength=len(vertices)))[:, None]
    for _ in range(14):
        delta = np.zeros_like(vertices)
        np.add.at(delta, a, vertices[b]-vertices[a])
        vertices += .86*weight*delta/degree
    m.vertices = vertices.tolist()

    # Share a moving shoulder's weight across its neighbours. Preserve
    # the four strongest influences already supported by the glTF palette.
    j = np.array(m.joints)
    w = np.zeros((len(j), len(m.bones)))
    np.add.at(w, (np.arange(len(j))[:, None], j), m.weights)
    for _ in range(40):
        diff = np.zeros_like(w)
        np.add.at(diff, a, w[b]-w[a])
        w += .83*weight*diff/degree
    active = weight[:, 0] > 0
    j = np.argsort(-w[active], axis=1, kind="stable")[:, :4]
    q = np.take_along_axis(w[active], j, axis=1)
    q = np.rint(q*(255/q.sum(1, keepdims=True))).astype(int)
    q[:, 0] += 255-q.sum(1)
    for i, bones, values in zip(np.flatnonzero(active), j, q):
        m.joints[i] = tuple(bones)
        m.weights[i] = tuple(values)


def ear(m, side, sign):
    def shell(row, u, v):
        x, y, z, width, depth = row
        # Tilt the cup out, with a darker rim and fine pale inner fur.
        cup = v*depth + u*u*(4.2 if z < 110 else 2.2) - u*sign*width*.33
        pos = (x*sign+u*width)*.001, (y+cup)*.001, z*.001
        rim = mix(BRINDLE, MASK, smooth((z-76)/40))
        inner = mix((100, 59, 45), (215, 158, 131), smooth((z-80)/30))
        return pos, mix(rim, inner, smooth((v-.51)*2.2)), blend("head", side+"Ear", (z-66)/31)
    m.shape([(33, 222, 66, 16, 12), (36, 220, 76, 21, 13), (38, 216, 88, 21, 10),
             (41, 211, 101, 16, 7), (44, 208, 112, 11, 5), (47, 207, 121, 7, 3),
             (49, 208, 128, 4, 2), (49, 208, 130, 1, 1)], 16, shell)


def eye(m, s):
    # A tapered lid over an iridescent iris and a vertical daytime pupil.
    def lens(row, u, v):
        radius, depth, pigment = row
        dx = u*.009*radius
        point = (s*(.019+.43*depth)+dx, .2614+depth-.62*dx*s,
                 .065+.2*s*dx-.0064*radius*v*(1-.51*u*u))
        return point, mix(pigment, MASK, .37*smooth(v)), "head"
    m.shape([(1, -.004, LID), (1.14, .0015, LID), (1, .0034, LID),
             (.85, .0042, (157, 151, 71)), (.66, .0054, (190, 175, 95)),
             (.26, .006, (115, 129, 66))], 18, lens)
    m.oval("head", (s*.0215, .2668, .065), (.0017, .0018, .0046), (15, 16, 15), -s*.5, 8)
    m.oval("head", (s*.0205, .2687, .0675), (.001, .0008, .001), BIB, count=6)


def muzzle(m, s):
    m.oval("head", (s*.009, .274, .0385), (.0125, .010, .009), (227, 210, 178), -s*.45)
    for i in range(4):
        def filament(t, u, v):
            r = .00048*(1-.79*t)
            y = .278 + .009*sin(pi*t) - (.027-.005*i)*t*t
            z = .043 - .002*i + (.006-.008*i)*t - .011*t*t
            return (s*(.014+.069*t), y+r*u, z+s*r*v), (218, 203, 172), "head"
        m.shape([0, .23, .52, .82, 1], 5, filament)
    m.oval("head", (s*.004, .284, .049), (.0016, .0013, .0011), LID, count=6)


def face(m):
    def nose(row, u, v):
        z, w, d = row
        return (u*w, .281+v*d, z), (130, 74, 63), "head"
    m.oval("head", (0, .281, .031), (.009, .002, .0013), (94, 72, 62))
    m.oval("head", (0, .274, .0265), (.012, .008, .0051), BIB)
    m.shape([(.044, .0017, .001), (.048, .007, .004), (.051, .007, .003),
             (.052, .004, .001)], 10, nose)
    for side, s in SIDES:
        ear(m, side, s)
        eye(m, s)
        muzzle(m, s)


def tail(m):
    # Sweep the tuft along a relaxed question-mark curve with a dark tip.
    path = [(-160, 20), (-177, 23), (-194, 25), (-210, 27),
            (-225, 31), (-239, 37), (-252, 45), (-264, 55),
            (-275, 67), (-284, 80), (-292, 94), (-299, 108),
            (-306, 122), (-314, 134), (-323, 145), (-334, 155),
            (-346, 164), (-359, 170), (-373, 171), (-386, 167),
            (-396, 159), (-401, 149), (-402, 144)]

    def tube(i, u, v):
        y, z = path[i]
        a, b = path[max(0, i-1)], path[min(i+1, len(path)-1)]
        dy, dz = b[0]-a[0], b[1]-a[1]
        radius = (12.8-.15*i)*.001*(1-.78*smooth((i-19)/3))
        h = radius*v/hypot(dy, dz)
        point = radius*u, .001*y+h*dz, .001*z-h*dy
        band = .95 if i >= 20 else .91*smooth(cos(2.1*i+.48*u)+.41)
        if i < 4:
            pair = blend("hips", "tail", i/2)
        elif i < 11:
            pair = blend("tail", "tailMid", (i-4)/6)
        else:
            pair = blend("tailMid", "tailTip", (i-11)/7)
        return point, mix(BRINDLE, MASK, band), pair
    m.shape(range(len(path)), 12, tube)


def model():
    m = Coat()
    skeleton(m)
    rows = torso(m)
    for side, s in SIDES:
        for front in (True, False):
            limb(m, rows, side, s, front)
    fair(m)
    tail(m)
    face(m)
    return m.glb("cat")


if __name__ == "__main__":
    (ROOT/"cat.glb").write_bytes(model())
