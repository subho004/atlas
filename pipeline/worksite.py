"""Original demonstration yard, phased infill and plant in local ENU metres."""
import json
import struct
from random import Random

from pilot import build, ROOT
from rickshaw import box, rod, cushion

CONCRETE, STEEL, RUST, DARK, WHITE, ORANGE, YELLOW, EARTH, DUST, BLUE, GLASS, NET, WOOD, BRICK = range(14)
COLORS = [
    (162, 158, 149), (100, 108, 113), (115, 65, 42), (43, 44, 41),
    (226, 219, 199), (220, 69, 21), (235, 166, 32), (137, 100, 72),
    (170, 142, 112), (57, 103, 131), (46, 72, 80), (20, 125, 96),
    (148, 108, 67), (173, 93, 60),
]
FINISHES = [([(c/255)**2.2 for c in color], .45 if i == STEEL else .03,
             .16 if i == GLASS else .81) for i, color in enumerate(COLORS)]


def model(assemble):
    raw = build(assemble, FINISHES, lights=False)
    n = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20+n])
    fabric = doc["materials"][NET]
    fabric["alphaMode"] = "BLEND"
    fabric["pbrMetallicRoughness"]["baseColorFactor"][3] = .43
    head = json.dumps(doc, separators=(",", ":")).encode()
    head += b" "*(-len(head) % 4)
    return struct.pack("<4sIII4s", b"glTF", 2, len(raw)-n+len(head),
                       len(head), b"JSON") + head + raw[n+20:]


def yard(node):
    p = node("pad", [0, 0, 0])
    box(p, EARTH, (0, 17, -.325), (40, 34, .65))
    box(p, DUST, (12, 15, .012), (6, 30, .024))
    box(p, DUST, (12, -1.35, -.301), (5.6, 2.7, .65))
    rng = Random(172)
    for i in range(480):
        x, y = rng.uniform(-19.7, 19.7), rng.uniform(.4, 33.5)
        if not (8.8 < x < 15.2 and y < 30):
            box(p, rng.choice([RUST, WOOD, DUST]), (x, y, .003),
                (rng.uniform(.03, .46), rng.uniform(.04, .31), .006))
    for x in (11, 13):
        for i in range(80):
            box(p, EARTH, (x, .25 + i*.32, .026), (.34, .09, .006))

    # Jersey barriers with broad feet, recessed upper section and reflector band.
    for start, length in [(-20, 29), (15, 5)]:
        for i in range(length):
            x = start + i + .5
            tint = ORANGE if i % 2 else WHITE
            box(p, tint, (x, .31, .15), (.98, .57, .3))
            box(p, tint, (x, .31, .55), (.94, .28, .52))
            box(p, WHITE if i % 2 else ORANGE, (x, .31, .69), (.84, .3, .095))
    for x in (-19.9, 19.9):
        for i in range(17):
            box(p, BLUE if i % 2 else STEEL, (x, 1+2*i, 1.05), (.05, 2, 2.1))
            box(p, DARK, (x, .06+2*i, 1.1), (.12, .12, 2.2))
    box(p, STEEL, (0, 33.9, 1.05), (40, .1, 2.1))
    for x in (8.91, 15.09):
        box(p, YELLOW, (x, .32, 1.25), (.16, .16, 2.5))
        for i in range(5):
            box(p, DARK, (x, .32, .25+i*.48), (.17, .17, .2))

    box(p, WHITE, (-14, 30, 1.4), (8, 4, 2.8))
    box(p, BLUE, (-14, 30, 2.84), (8.55, 5, .12))
    for i in range(34):
        box(p, BLUE, (-18.1+i*.25, 30, 2.91), (.07, 5, .065))
    for x in (-16, -12):
        box(p, BLUE, (x, 27.97, 1.62), (1.82, .09, 1.26))
        box(p, GLASS, (x, 27.91, 1.62), (1.68, .04, 1.12))
        box(p, WHITE, (x, 27.86, 1.62), (.06, .04, 1.12))
    box(p, BLUE, (-14, 27.97, 1.1), (1, .1, 2.2))
    for i in range(7):
        for j in range(6-i//2):
            rod(p, STEEL, (-8, 28+j*.39+i*.07, .19+i*.34),
                (-2, 28+j*.39+i*.07, .19+i*.34), .185, 10)
    for x in (.5, 3, 5.5):
        for i in range(8):
            box(p, WOOD if i % 3 else DUST, (x, 29, .095+.19*i), (2.25, 3, .18))
        for y in (28, 30):
            box(p, DARK, (x, y, .77), (2.27, .04, 1.54))


def scaffold(p, height):
    for i in range(9):
        x = -15 + 2*i
        rod(p, STEEL, (x, 6, 0), (x, 6, height), .045)
        if i == 8:
            break
        for j in range(round(height/3.2)):
            z = j*3.2
            rod(p, STEEL, (x, 6, z), (x+2, 6, z+3.2), .027, 5)
            rod(p, STEEL, (x, 6, z+3.2), (x+2, 6, z), .027, 5)
            box(p, WOOD, (x+1, 6.4, z+1.54), (1.99, .72, .09))
            if i not in (2, 5) and j:
                box(p, NET, (x+1, 5.94, z+1.6), (1.99, .01, 3.15))
    for j in range(round(height/1.6)+1):
        box(p, STEEL, (-7, 6, .05+1.6*j), (16, .07, .07))


def building(node, stage):
    p = node("building", [0, 0, 0])
    levels = (0, 3, 4, 4)[stage]
    for i in range(levels+1):
        z = .1+i*3.2
        box(p, CONCRETE if stage < 3 else WHITE, (-7, 14, z), (16, 14, .2))
        if i:
            for y in (7.3, 14, 20.7):
                box(p, CONCRETE, (-7, y, z-.26), (15.9, .38, .32))
        if stage >= 2 and i < levels:
            infill(p, i, stage == 3)
    for x in (-14.75, -10.88, -7, -3.12, .75):
        for y in (7.3, 14, 20.7):
            if levels:
                box(p, CONCRETE, (x, y, levels*1.6), (.42, .45, levels*3.2))
            else:
                box(p, CONCRETE, (x, y, .44), (1.55, 1.55, .5))
                box(p, CONCRETE, (x, y, .82), (.47, .47, .58))
            if stage <= 1:
                z = levels*3.2 + (.2 if levels else 1.1)
                for u in (-.155, .155):
                    for v in (-.155, .155):
                        rod(p, RUST, (x+u,y+v,z), (x+u,y+v,z+1.85), .019, 5)
                for j in range(5):
                    for s in (-1, 1):
                        box(p, RUST, (x+.16*s, y, z+.32*j), (.02, .34, .02))
                        box(p, RUST, (x, y+.16*s, z+.32*j), (.34, .02, .02))
    if stage in (1, 2):
        scaffold(p, levels*3.2)
    if stage == 3:
        for s in (-1, 1):
            box(p, WHITE, (-7+s*7.9, 14, 13.48), (.2, 14, .96))
            box(p, WHITE, (-7, 14+s*6.9, 13.48), (15.6, .2, .96))
        box(p, WHITE, (-12, 17, 14.45), (4, 4, 2.9))
        for x in (-5, -2):
            rod(p, DARK, (x, 18, 13), (x, 18, 14.8), .91, 24)
            for j in range(6):
                rod(p, STEEL, (x,18,13.2+j*.29), (x,18,13.26+j*.29), .93, 24)


def infill(p, level, finished):
    z = .2 + level*3.2
    paint = WHITE if finished else BRICK
    for side in (-1, 1):
        y = 14+side*6.72
        for i in range(4):
            x = -12.82+3.88*i
            if not finished and level == 3 and i > 1:
                continue
            door = level == 0 and i == 2
            if not door:
                box(p, paint, (x, y, z+.42), (3.52, .22, .84))
            box(p, paint, (x, y, z+2.77), (3.52, .22, .46))
            for sign in (-1, 1):
                box(p, paint, (x+1.45*sign, y, z+1.69), (.62, .22, 1.7))
            if finished:
                box(p, GLASS, (x, y, z+1.27), (2.3, .08, 2.54))
                box(p, DARK, (x, y+side*.08, z+1.27), (.065, .045, 2.54))
                box(p, WOOD, (x, y+side*.16, z+2.55), (2.75, .76, .11))
        box(p, paint, (-7+side*7.68, 14, z+1.5), (.24, 13.2, 3))
    box(p, CONCRETE, (-7, 14, z+1.5), (7.4, .25, 3))


if __name__ == "__main__":
    from worksite_plant import crane, digger, mixer, line, load
    assets = dict(line=line, load=load, yard=yard, crane=crane, digger=digger, mixer=mixer)
    for i in range(4):
        (ROOT/f"site-{i}.glb").write_bytes(model(lambda node: building(node, i)))
    for name, assemble in assets.items():
        (ROOT/f"site-{name}.glb").write_bytes(model(assemble))
