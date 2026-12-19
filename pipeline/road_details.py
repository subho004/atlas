"""Illustrative road maintenance and junction detail, in path-local metres."""
from math import ceil, cos, pi, sin
from random import Random

import shapely as geo

from fixtures import DARK, PAINT

# Asphalt sits 8 cm above the DEM. Keep surface details just above it,
# allowing for 1 cm vertex quantization in the district's near tiles.
SURFACE = .098


def crossing(f, width):
    """Looking along an outward arm, the inbound lane lies on the right."""
    count = int((width-.8)/.72)
    for i in range(count):
        y = (i-(count-1)*.5)*.72
        f.panel(PAINT, 0, y, .126, 2.55, .39)
    span = width/2-.51
    # Leave the kerb stripe and the centre-line clear. The stop bar precedes
    # the crossing for traffic approaching the junction from positive local X.
    for i in range(2):
        y = -.13-(i+.5)*span/2
        f.panel(PAINT, 2.27, y, SURFACE, .34, span/2)
    if width >= 7:
        for i in range(5):
            y = -.23-i*(span-.2)/4
            f.panel((225, 186, 92), 2.63, y, SURFACE, .11, .11)


def kerb(f, args):
    """Separated concrete runs, with a shallow gutter on the carriageway side."""
    length, side, painted = args
    count = max(1, ceil(length/2.15))
    step = length/count
    f.panel((72, 70, 63), 0, -side*.16, SURFACE, length, .125)
    for i in range(count):
        x = (i+.5)*step-length/2
        # Continuous paint alignment across successive line segments.
        colour = (168, 161, 144)
        if painted:
            colour = (57, 55, 49) if i%2 else (208, 196, 166)
        f.box(colour, x, 0, .035, step-.018, .19, .14, follow=True)


def cover(f):
    """Circular cast iron rim and inset centre with two lifting slots."""
    for radius, colour, z in [(.398, DARK, SURFACE), (.34, (113, 109, 99), .115)]:
        circle = [f.xy(radius*cos(t*pi/6), radius*sin(t*pi/6)) for t in range(12)]
        f.mesh.add([(x, y, f.height(x, y)+z) for x, y in circle], colour,
                   [k for i in range(1, 11) for k in (0, i, i+1)])
    for side in (-1, 1):
        f.panel(DARK, side*.23, 0, .132, .06, .13)
    for y in (-.12, 0, .12):
        f.panel((74, 71, 65), 0, y, .132, .27, .033)


def repair(f, args):
    """An uneven utility trench patch with a narrow tar seam on each side."""
    length, width, seed = args
    rng = Random(seed)
    rows = ceil(length/1.2)
    colour = rng.choice([(62, 62, 60), (78, 76, 70), (111, 109, 101)])
    for row in range(rows):
        x = length*((row+.5)/rows-.5)
        size = length/rows
        f.panel(colour, x, 0, SURFACE, size, width)
        for side in (-1, 1):
            edge = rng.uniform(.041, .092)
            f.panel((47, 46, 43), x, side*(width+edge)*.5, SURFACE, size, edge)


def grille(f):
    """Gutter inlet with a concrete surround and slotted cast cover."""
    f.panel((135, 129, 115), 0, 0, SURFACE, 1.02, .435)
    f.panel(DARK, 0, 0, .115, .89, .34)
    for i in range(7):
        f.panel((106, 100, 88), i*.12-.36, 0, .131, .058, .305)


def utilities(layout):
    # Use an independent sequence so adding flat details cannot move other
    # fixtures or change any previously generated collision footprints.
    rng = Random(8438)
    for i, (path, width) in enumerate(layout.paths):
        if width < 4:
            continue
        for d in range(rng.randrange(11, 38), int(path.length)-7, rng.randrange(39, 70)):
            a, b = path.interpolate(d-3), path.interpolate(d+3)
            chord = a.distance(b)
            if chord < 5.96:
                continue
            u, v = (b.x-a.x)/chord, (b.y-a.y)/chord
            p = path.interpolate(d)
            side = rng.choice([-1, 1])
            offset = side*rng.uniform(.68, min(1.46, width/2-.85))
            xy = p.x-v*offset, p.y+u*offset
            patch = rng.random() < .39
            if patch:
                length, breadth = rng.uniform(1.6, 5.6), rng.uniform(.44, .86)
                arg = (length, breadth, rng.getrandbits(32))
                radius = length/2+.6
            else:
                arg, radius = None, .62
            point = geo.Point(xy)
            if any(index != i for index in layout.roads.query(point, predicate="dwithin", distance=radius)):
                continue
            if any(len(tree.query(point, predicate="dwithin", distance=radius))
                   for tree in (layout.water, layout.fixed, layout.marked)):
                continue
            layout.record("repair" if patch else "cover", xy, (u, v), arg)


DETAILS = {"cover": cover, "repair": repair, "crossing": crossing,
           "kerb": kerb, "grille": grille}
