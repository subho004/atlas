"""Common pedestrian bind skeleton and skinning weights in hips-space metres."""
from garments import BAG, BODY, TOP, TRIM
from workwear import INSULATED, LAPTOP, EDGE, DAYPACK, ZIP, POCKET
from portraits import FACE, LOCKS


def hierarchy():
    # The original palette comes first. Authored vertices are relative to
    # these pivots, independent of which bones are inserted along the chain.
    bones = {
        "hips": (None, (0, 0, 0)),
        "chest": ("spine", (0, 0, 0)),
        "head": ("neck", (0, -.003, .528)),
    }
    sides = ((-1, "left"), (1, "right"))
    for s, side in sides:
        bones[side+"Arm"] = (side+"Clavicle", (s*.193, 0, .421))
        bones[side+"Elbow"] = (side+"Arm", (s*.193, 0, .131))
        bones[side+"Leg"] = ("hips", (s*.091, 0, 0))
        bones[side+"Knee"] = (side+"Leg", (s*.091, 0, -.430))
        bones[side+"Foot"] = (side+"Knee", (s*.091, 0, -.845))
    bones["spine"] = ("hips", (0, 0, .095))
    bones["neck"] = ("chest", (0, 0, .475))
    for s, side in sides:
        bones[side+"Clavicle"] = ("chest", (s*.039, 0, .438))
        bones[side+"Wrist"] = (side+"Elbow", (s*.193, 0, -.107))
        bones[side+"Fingers"] = (side+"Wrist", (s*.193, 0, -.186))
        bones[side+"Toe"] = (side+"Foot", (s*.091, .128, -.925))
    return bones


BONES = hierarchy()
INDEX = {name: index for index, name in enumerate(BONES)}


def smooth(start, end, x):
    t = min(1, max(0, (x-start)/(end-start)))
    return t*t*(3-2*t)


def blend(a, b, amount):
    w = round(255*amount)
    if w == 255:
        return fixed(b)
    return (INDEX[a], INDEX[b] if w else 0, 0, 0), (255-w, w, 0, 0)


def fixed(name):
    return (INDEX[name], 0, 0, 0), (255, 0, 0, 0)


def torso(style, mat, x, y, z):
    side = "left" if x < 0 else "right"
    if style == "kurta" and z < 0 and mat in (TOP, TRIM):
        ease = min(1, abs(x)*9)*min(1, -z*8)
        return blend("hips", side+"Leg", ease*194/255)
    rear = y < -.145 and (mat == LAPTOP or style in ("student", "delivery"))
    if rear or mat in (BAG, INSULATED, EDGE, DAYPACK, ZIP, POCKET):
        return fixed("chest")
    if z < .132:
        return blend("hips", "spine", smooth(.008, .132, z))
    if z < .32:
        return blend("spine", "chest", smooth(.132, .32, z))
    shoulder = smooth(.079, .18, abs(x))*smooth(.34, .46, z)
    return blend("chest", side+"Clavicle", shoulder)


def skin(name, style, mat, x, y, z):
    """Return a normalized 8-bit pair per vertex, padded for glTF VEC4."""
    if name == "chest":
        return torso(style, mat, x, y, z)
    if mat == LOCKS and style in ("kurta", "runner") and z < .59 and y < -.063:
        return blend("chest", "head", smooth(.426, .59, z))
    if name == "head" and mat in (FACE, BODY) and z < .565:
        if z < .509:
            return blend("chest", "neck", smooth(.453, .509, z))
        # Keep the protruding chin on the skull when the neck flexes.
        return blend("neck", "head", smooth(.509, .565, z+.035*smooth(.05, .095, y)))
    side = "left" if name.startswith("left") else "right"
    if name.endswith("Arm"):
        if z > .35:
            lift = smooth(.35, .47, z)*max(.35, smooth(.28, .17, abs(x)))
            return blend(name, side+"Clavicle", lift)
        if z < -.065:
            return blend(side+"Elbow", side+"Wrist", smooth(-.076, -.142, z))
        return blend(name, side+"Elbow", smooth(.206, .056, z))
    if name.endswith("Elbow") and mat == BODY:
        # All four fingers have a common knuckle arc. Only their distal
        # rings pass the opposed thumb, which stays on the palm.
        return blend(side+"Wrist", side+"Fingers", smooth(-.204, -.228, z))
    if name.endswith("Leg"):
        if z < -.20:
            return blend(name, side+"Knee", min(1, max(0, (-z-.34)/.18)))
        return blend(name, "hips", max(0, min(1, (z+.12)/.128)))
    if name.endswith("Foot"):
        # The sole contact solver samples the two rings around this hinge.
        return blend(name, side+"Toe", smooth(.094, .164, y))
    return fixed(name)
