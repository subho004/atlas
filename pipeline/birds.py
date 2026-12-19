"""Original house crow & rock pigeon, in metres. +Y forward and Z up."""
from math import pi, sin

import numpy as np

from canine_mesh import Coat, blend, mix
from pilot import ROOT

SLATE = (54, 60, 72)
JET = (24, 26, 35)
GRAPHITE = (41, 46, 54)
DOVE = (151, 159, 169)
NECK = (103, 100, 99)


def skeleton(m):
    m.bone("body", (0, 0, .101))
    m.bone("neck", (0, .044, .020), "body")
    m.bone("head", (0, .031, .051), "neck")
    m.bone("tail", (0, -.063, .001), "body")
    for side, sign in (("left", -1), ("right", 1)):
        m.bone(side+"Wing", (.028*sign, .032, .015), "body")
        m.bone(side+"Wrist", (.112*sign, .007, .005), side+"Wing")
        m.bone(side+"Fold", (.028*sign, .032, .015), "body")
        m.bone(side+"Fan", (0, -.006, 0), "tail")
        m.bone(side+"Shank", (.016*sign, .006, -.021), "body")
        m.bone(side+"Ankle", (0, -.023, -.038), side+"Shank")
        m.bone(side+"Foot", (0, .022, -.037), side+"Ankle")


def body(m, crow):
    base = GRAPHITE if crow else DOVE
    # Breast and throat share weighted rings, narrowing into the nape.
    rings = [
        (.052, .008, .013, .024, base),
        (.062, 0, .032, .066, base),
        (.081, -.008, .042, .091, base),
        (.105, -.004, .043, .092, base),
        (.125, .007, .041, .073, NECK if crow else (92, 99, 119)),
        (.140, .044, .032, .042, NECK if crow else (60, 63, 105)),
        (.153, .061, .025, .028, NECK if crow else (38, 109, 103)),
        (.162, .070, .021, .023, JET if crow else SLATE),
        (.182, .077, .014, .016, JET if crow else SLATE)]
    def sample(row, a, b):
        z, y, width, depth, color = row
        shade = .77 + .20*(z-.05)/.13 + .03*b
        skin = blend("body", "neck", (z-.111)/.042)
        return (a*width, y + b*depth, z), mix((0, 0, 0), color, shade), skin
    m.shape(rings, 20, sample)


def face(m, crow):
    base = JET if crow else SLATE
    m.oval("head", (0, .079, .175), (.025, .03, .026), base, count=16, tilt=-.18)
    # Slightly hooked culmen with a wider, longer bill on the crow.
    def bill(row, a, b):
        y, z, w, h = row
        return (w*a, .097+y*(1.35 if crow else 1), z-b*h), mix(SLATE, JET, .64+.33*b), "head"
    m.shape([(0,.173,.011,.010),(.014,.173,.008,.008),
             (.026,.171,.005,.005),(.034,.168,.001,.001)], 10, bill)
    for sign in (-1, 1):
        iris = (70, 50, 39) if crow else (202, 116, 48)
        for x, r, color in [(.022,.0049,iris), (.0235,.0028,(14, 10, 13))]:
            m.oval("head", (sign*x,.089,.179), (.002,r,r), color, count=8)
        m.oval("head", (sign*.0253,.090,.180), (.0005,.0007,.0007), (192,193,201), count=5)
        if not crow:
            m.oval("head", (sign*.0035,.109,.179), (.004,.007,.004), (208,208,201), count=7)


def feather(m, joint, start, end, width, color, edge):
    """Closed taper. The two vanes camber towards the shaft."""
    x, y, z = start
    dx, dy, dz = np.subtract(end, start)
    span = np.hypot(dx, dy)
    def sample(t, a, b):
        r = (.43 + .57*sin(pi*t)**.75) * (1-.85*max(0, (t-.8)*5))
        lateral = width*r*a/span
        tip = mix(color, edge, max(abs(a)*.33, min(1, max(0, (t-.73)*5))))
        return (x + dx*t - dy*lateral, y + dy*t + dx*lateral,
                z + dz*t + .003*sin(pi*t) + .00155*r*b), tip, joint
    m.shape([0, .33, .67, .88, 1], 6, sample)


def wing(m, crow, side, s):
    joint, wrist = side+"Wing", side+"Wrist"
    color, dark = (GRAPHITE, JET) if crow else (DOVE, SLATE)
    def sample(row, a, b):
        x, y, depth, height, z = row
        # Asymmetric chord camber and the rock pigeon's two dark wing bars.
        bands = x in (.093, .130) and a < .3
        tint = dark if bands else color
        return ((s*x, y + a*depth, z + s*b*height + .007*a),
                mix(tint, dark, .18-.14*s*b), blend(joint, wrist, (x-.104)/.075))
    m.shape([(.018, .012, .061, .022, .110), (.048, .008, .066, .019, .115),
             (.080, .002, .069, .016, .116), (.093, 0, .068, .015, .116),
             (.105, .000, .068, .014, .116), (.118, .001, .066, .012, .119),
             (.130, .003, .064, .011, .120), (.143, .007, .061, .009, .121),
             (.178, .017, .047, .008, .121), (.219, .032, .024, .005, .119),
             (.250, .039, .010, .002, .117)], 12, sample)
    # Primaries separate into visible fingers, especially on the crow.
    for i in range(10):
        t = i/9
        end = .325 + .014*sin(t*6.3) - .125*t**1.5
        tip = .052 - t*(.155 if crow else .144)
        feather(m, wrist, (.158*s, .043-.078*t, .121-t*.007),
                (end*s, tip, .110-.017*t), .0145 if crow else .0165, dark, JET)
    for i in range(6):
        t = i/5
        feather(m, blend(joint, wrist, t), (s*(.041+.106*t), .011, .116),
                (s*(.065+.111*t), -.093-.003*t, .095), .019, color, dark)


def folded(m, crow, side, s):
    # The stacked resting vanes share one contour. During the brief fold
    # transition, the wrist retracts behind this layer of coverts.
    color = GRAPHITE if crow else DOVE
    def sample(row, a, b):
        y, x, z, height, width, bar = row
        tint = mix(color, JET, bar)
        return ((s*(x + a*width), y, z - b*s*height),
                mix(tint, JET, .17+.17*s*b), side+"Fold")
    m.shape([(-.133, .022,.076,.002,.003,.79), (-.092,.034,.094,.014,.006,.69),
             (-.072,.036,.101,.023,.009,.13), (-.060,.038,.102,.025,.011,.82),
             (-.050,.040,.104,.027,.012,.07), (-.036,.041,.105,.029,.013,.03),
             (-.027,.042,.106,.030,.013,.79), (-.018,.042,.107,.031,.014,.03),
             (.015,.040,.109,.031,.016,0), (.039,.036,.112,.023,.014,.06),
             (.054,.032,.112,.007,.006,.17)], 14, sample)


def leg(m, crow, side, s):
    leg = GRAPHITE if crow else (157, 75, 71)
    def sample(row, a, b):
        z, y, radius, bone = row
        return (s*.016 + radius*a, y + radius*b, z), leg, side+bone
    m.shape([(.004, .005,.003,"Foot"), (.012,.002,.003,"Ankle"),
             (.041,-.017,.003,"Ankle"), (.045,-.016,.004,"Shank"),
             (.066,0,.007,"Shank"), (.085,.006,.011,"Shank")], 7, sample)
    for t in (-.60, 0, .60, pi):
        length = .009 if t == pi else .015
        m.oval(side+"Foot", (.016*s - .8*length*sin(t), .005 + .8*length*np.cos(t), .002),
               (.0017, length, .0019), leg, twist=t, count=5)


def model(crow):
    m = Coat()
    skeleton(m)
    body(m, crow)
    face(m, crow)
    for side, s in (("left", -1), ("right", 1)):
        leg(m, crow, side, s)
        wing(m, crow, side, s)
        folded(m, crow, side, s)
        for i in range(4):
            start = (.004*s*i, -.064, .100)
            tip = (s*(.006+.009*i), -.205 + .002*i, .067+.0005*i)
            feather(m, side+"Fan" if i > 0 else "tail", start, tip, .011,
                    JET if crow else SLATE, (25,25,32))
    if crow:
        m.vertices = (np.asarray(m.vertices)*1.26).tolist()
        for j, node in enumerate(m.nodes):
            node["translation"] = tuple(v*1.26 for v in node["translation"])
            m.origin[j] *= 1.26
    return m


if __name__ == "__main__":
    for is_crow in (True, False):
        name = "bird-crow" if is_crow else "bird-pigeon"
        mesh = model(is_crow)
        raw = mesh.glb(name)
        assert len(mesh.triangles) < 8700 and len(raw) < 235_000
        (ROOT/(name+".glb")).write_bytes(raw)
        print(name, len(mesh.triangles), "triangles", len(raw), "bytes")
