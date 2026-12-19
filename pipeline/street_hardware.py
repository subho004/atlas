"""Hardware mounted within the clearance envelopes of selected HSR entrances."""

from random import Random

from fixtures import CUBE

# Illustrative finishes. Geometry is measured in facade-local metres.
STEEL = ((129, 145, 147), (136, 127, 109), (86, 105, 114), (142, 143, 136),
         (102, 116, 102), (101, 115, 137))
IRON = (71, 75, 73)
RUBBER = (45, 43, 41)


def curtain(batch, frame, half, top, lift, tint):
    """Continuous pleated steel. Each strip shares its two long edges.

    U carries travel and adds ten at right vertices. V carries distance
    down from the cassette with a material tag at ten. The vertex shader
    stops each row under the sign while rows below it keep moving.
    """
    count = max(1, round(lift / .075))
    points, triangles, uv, ao = [], [], [], []
    for i in range(2 * count + 1):
        drop = lift * i / (2 * count)
        fold = i % 2
        for side in (0, 1):
            points.append(frame.point((2*side-1)*half, -.202-.017*fold, top-drop))
            uv.append((lift+10*side, 10+drop))
            ao.append((.64 + .45*fold) * (1-.21*(drop/lift)**5))
        if i:
            j = i*2
            triangles.extend((j,j+1,j-1, j,j-1,j-2))
    batch.add(points, tint, triangles, uv, ao)


def lock_rail(batch, frame, half, top, lift):
    """The lock plate, two folded pulls and weather strip move as one."""
    def bar(x, depth, drop, w, d, h, color):
        points, uv = [], []
        for z in (drop+h/2, drop-h/2):
            for i,j in ((-1,-1),(1,-1),(1,1),(-1,1)):
                points.append(frame.point(x+i*w/2, -depth+j*d/2, top-lift-z))
                uv.append((lift + (10 if i>0 else 0), 20+lift+z))
        batch.add(points, color, CUBE, uv, [.67]*4+[1]*4)

    bar(0, .211, .055, half*2-.045, .047, .13, IRON)
    bar(0, .213, .139, half*2-.08, .035, .038, RUBBER)
    for side in (-1, 1):
        bar(half*.53*side, .258, .068, .19, .064, .034, (171, 171, 160))


def shutter(tile, frame, width, height):
    # Keep the pleats outside the glazing, mullions and handles. The
    # upper 30 mm of the curtain disappear behind the existing fascia.
    top = height - .47
    lift = top - .20
    half = width/2 - .053
    if not 0 < lift < 9.8:
        raise ValueError("Shutter travel exceeds the packed vertex range")
    rng = Random(f"steel/{frame.x:.2f}/{frame.y:.2f}")
    tint = rng.choice(STEEL)
    curtain(tile.walls, frame, half, top, lift, tint)
    lock_rail(tile.walls, frame, half, top, lift)
    # Guide channels wrap both long edges with an exposed metal lip.
    for side in (-1, 1):
        x = side*(width/2-.04)
        frame.box(IRON, x, -.141, -.02, .072, .108, top)
        frame.box(tint, x, -.217, -.02, .03, .105, top)
        frame.box(tint, side*(width/2-.049), -.261, -.02, .09, .035, top)


def utility(frame, width, height, seed):
    """Conduit drops, wiring clips and switch boxes on the left jamb."""
    if width < 1.45 or seed%4 != 1 or height < 2.34:
        return
    # The left jamb is clear of the handle and the right jamb's bell.
    x = -width/2+.055
    z = 1.39+.03*(seed%7)
    cover = ((182, 175, 153), (132, 151, 158), (146, 139, 123))[seed%3]
    frame.box(cover, x, -.217, z, .132, .11, .218)
    frame.box((55, 59, 57), x, -.277, z+.105, .09, .032, .07)
    frame.box((224, 209, 178), x, -.28, z+.04, .052, .04, .034)
    # A conduit sits on a stone jamb or a plain one, as appropriate.
    d = .238 if seed%3 == 0 else .187
    frame.box(cover, x, -d, z+.21, .036, .042, height-z-.22)
    for t in (.35, .78):
        frame.box(IRON, x, -d, z+.21+t*(height-z-.22), .076, .068, .037)
