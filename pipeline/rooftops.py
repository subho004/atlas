"""Inferred domestic rooftop equipment in local metres, under the 3.7 m clearance."""
from math import cos, dist, pi, sin
from random import Random

import shapely as geo


def bands(count):
    """Join two counterclockwise rings with outward-facing triangles."""
    for i in range(count):
        j = (i+1) % count
        yield from (i, j, count+i, j, count+j, count+i)


def cistern(mesh, x, y, z, radius, height, color):
    # Recess the lid inside a sloping moulded shoulder.
    circle = [(cos(pi*i/4), sin(pi*i/4)) for i in range(8)]
    rings = [(radius, z), (radius, z+height-.14), (.56*radius, z+height)]
    points = [(x+r*u, y+r*v, h) for r,h in rings for u,v in circle]
    indices = list(bands(8)) + [i+8 for i in bands(8)]
    indices += [i for j in range(17,23) for i in (16,j,j+1)]
    mesh.add(points, color, indices, ao=[.51]*8+[1]*8+[.72]*8)


def collector(mesh, x, y, z, count, rng):
    """South-facing rack. Each module is a metre wide with a shared metal frame."""
    width = count/2
    def corners(w, depth, lift=0, offset=0):
        return [(x+offset+a,y+b,z+.57+.32*b+lift)
                for a,b in [(-w,-depth),(w,-depth),(w,depth),(-w,depth)]]
    top = corners(width,1)
    mesh.add([(a,b,z) for a,b,_ in top]+top, (109,112,111), bands(4),
             ao=[.44]*4+[.76]*4)
    mesh.add(top,(201,204,198))
    cells = rng.choice([(51,75,95),(62,83,109),(40,58,76)])
    for i in range(count):
        mesh.add(corners(.47,.94,.045,i+.5-width),cells,ao=[.65,.65,1,1])


def rooftop(mesh, poly, sides, z, wall, seed):
    rng = Random("terrace/"+str(seed))
    a,b = max(sides, key=lambda pair: dist(*pair))
    length = dist(a,b)
    u,v = (b[0]-a[0])/length, (b[1]-a[1])/length
    p = poly.representative_point()
    # Try an off-centre staircase first. The complete cap fits a 2.3 m disk.
    offset = rng.choice([-1,1])*min(.23*length,6)
    boundary = poly.boundary
    for shift in (offset, -offset, 0):
        x,y = p.x+u*shift,p.y+v*shift
        q = geo.Point(x,y)
        if poly.contains(q) and q.distance(boundary)>2.65:
            break
    else:
        return
    def local(i,j,h):
        return (x+i*u-j*v, y+i*v+j*u, z+h)

    w = rng.choice([1.2,1.45,1.65])
    d = rng.choice([1.05,1.24])
    h = rng.choice([2.25,2.35,2.4])
    corners = [(-w,-d),(w,-d),(w,d),(-w,d)]
    for first,second in zip(corners,corners[1:]+corners[:1]):
        mesh.add([local(*first,0),local(*second,0),local(*second,h),local(*first,h)],
                 wall,ao=[.52,.52,.89,.89])
    mesh.add([local(i*1.08,j*1.08,h) for i,j in corners],(203,195,179))
    mesh.add([local(i,-d-.04,k) for i,k in [(-.46,0),(.46,0),(.46,2),(-.46,2)]],
             (91,83,73),ao=[.54,.54,1,1])
    color = rng.choice([(57,60,59),(46,45,43),(201,199,189),(78,75,73),(49,48,46),
                        (213,172,81),(52,59,66),(219,213,191)])
    if w>1.4 and rng.random()<.42:
        for i in (-.67,.67):
            cistern(mesh,*local(i,0,h),.58,1.18,color)
    else:
        cistern(mesh,*local(0,0,h),.73,rng.choice([1.08,1.23]),color)

    if rng.random() < .55:
        count = rng.choice([2,3,4])
        # Inset the entire rack from the parapet and the staircase disk.
        candidates = [(0,-3.75),(0,3.75),(2.75+count/2,0),(-2.75-count/2,0)]
        rng.shuffle(candidates)
        for dx,dy in candidates:
            cx,cy = x+dx,y+dy
            margin = count/2+.4
            if poly.contains(geo.box(cx-margin,cy-1.4,cx+margin,cy+1.4)):
                collector(mesh,cx,cy,z,count,rng)
                break
