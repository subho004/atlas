"""Infer verge lighting and overhead distribution lines along mapped roads."""
from collections import defaultdict
from math import hypot

import shapely as geo

POST = (156, 151, 140)
METAL = (87, 86, 81)
LAMP = (252, 236, 176)
WIRE = (42, 39, 37)


def beam(mesh, a, b, radius, color):

    dx, dy, _ = (v-u for u, v in zip(a, b))
    length = hypot(dx, dy) or 1
    u, v = (-dy/length, dx/length) if dx or dy else (1, 0)
    offsets = [(u*radius,v*radius,0),(-u*radius,-v*radius,0)]
    tip = (0, -radius, 0) if not dx and not dy else (0, 0, -radius)
    offsets.append(tip)
    points = [(p[0]+i,p[1]+j,p[2]+k) for p in (a,b) for i,j,k in offsets]
    mesh.add(points,color,[0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5,3,4,5])


def layout(data, trees):
    paths = [geo.LineString(row["line"]) for row in data["roads"]]
    barriers = geo.STRtree([
        *[geo.Polygon(b["ring"]) for b in data["buildings"]],
        *[geo.Polygon(r) for r in data["water"]],
        *[p.buffer(row["width"]/2) for p,row in zip(paths,data["roads"])],
    ])
    occupied = set()
    for path, road in zip(paths,data["roads"]):
        width = road["width"]
        if width < 4 or path.length < 22:
            continue
        previous = None
        for d in range(11, int(path.length)-5, 38):
            a, b = path.interpolate(d-.5), path.interpolate(d+.5)
            u,v = a.y-b.y,b.x-a.x
            x,y = a.x+u*(width/2+.46),a.y+v*(width/2+.46)
            cell = (int(x//10),int(y//10))
            if cell in occupied or max(abs(x),abs(y))>2045:
                continue
            p = geo.Point(x,y)
            if len(barriers.query(p,predicate="dwithin",distance=.26)) or len(trees.query(p,predicate="dwithin",distance=2.3)):
                continue
            occupied.add(cell)
            connected = previous if previous and hypot(previous[0]-x,previous[1]-y)<42 else None
            yield x,y,u,v,connected if width<8 else None
            previous = (x,y)


def street_furniture(data,trees):
    cells = defaultdict(list)
    positions = []
    for item in layout(data,trees):
        x,y = item[:2]
        cells[(x//512*512+256,y//512*512+256)].append(item)
        positions.append([round(x,2),round(y,2)])
    def draw(detail,elevation):
        mesh=detail.plain
        for x,y,u,v,previous in cells[detail.center[:2]]:
            z=elevation(x,y)
            beam(mesh,(x,y,z-.08),(x,y,z+8),.15,POST)
            beam(mesh,(x,y,z+6.7),(x-1.6*u,y-1.6*v,z+7.3),.052,METAL)
            beam(mesh,(x-1.45*u,y-1.45*v,z+7.3),(x-2.2*u,y-2.2*v,z+7.3),.16,LAMP)
            if previous:
                px,py=previous
                pz=elevation(px,py)
                for h in (6.1,7.85):
                    start=(x,y,z+h)
                    for f in (.25,.5,.75,1):
                        end=(x+(px-x)*f,y+(py-y)*f,z+h+(pz-z)*f-3*f*(1-f))
                        beam(mesh,start,end,.018,WIRE)
                        start=end
    return draw, positions
