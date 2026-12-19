"""Illustrative left-hand traffic and pedestrian graph on the Atlas ENU map."""
from collections import Counter, defaultdict
from math import dist, hypot
import json

import shapely as geo
from shapely.ops import substring

from amenities import Layout, rectangle
from mesh import ROOT
from life_sources import DISTRICT, Zones, allowed, roads
from life_paths import walks, Paths
from life_clearance import separate


def read(name):
    return json.loads((ROOT/name).read_text())


def barriers(data, trees, poles, fixtures):
    items = [geo.Polygon(r["ring"]) for r in data["buildings"]]
    items.extend(geo.Polygon(r) for r in data["water"])
    items.extend(geo.buffer(geo.points(trees+poles),.21,quad_segs=3))
    # One-metre piers plus 3 cm for polygon approximation and path rounding.
    for x,y,_,_ in read("metro.json")["piers"]:
        items.append(geo.Point(x,y).buffer(1.0 + .03))
    for x,y,u,v,depth,_ in fixtures:
        half = hypot(u,v)
        items.append(rectangle((x,y),(u/half,v/half),half,depth))
    return geo.STRtree(items)


def clear(index, line, margin):
    return not len(index.query(line,predicate="dwithin",distance=margin))


def xy(line):
    return [[x,y] for x,y in line.coords]


def lane(path, width, barriers, bike=False):
    """Left lane with narrower usable width where parked cars pinch the road."""
    trim = min(path.length*.22, max(3.2,width*.52))
    center = substring(path,trim,path.length-trim)
    trials = [(1.47,width,1.40)] if width>=8 else []
    trials += [(1.10,min(7,width),1.04),(.93,5.6,.92)]
    if bike:
        trials = [(.68,4,.57),(.23,4,.57)]
    for offset,usable,margin in trials:
        lane = geo.set_precision(center.offset_curve(offset,quad_segs=3),.01)
        if lane.geom_type!="LineString" or lane.length<1 or not lane.is_simple:
            continue
        if dist(center.coords[0],lane.coords[0])>offset+.08 or dist(center.coords[-1],lane.coords[-1])>offset+.08:
            continue
        if DISTRICT.covers(lane) and clear(barriers,lane,margin):
            return lane, usable


def direction(a,b):
    length = dist(a,b)
    return (b[0]-a[0])/length, (b[1]-a[1])/length


def turn(first, second, index):
    a,b = first[3][-2:]
    c,d = second[3][:2]
    u,v = direction(a,b)
    p,q = direction(c,d)
    if u*p+v*q < -.63:
        return False
    gap = dist(b,c)
    if gap<.04:
        return True
    dx,dy = direction(b,c)
    if min(dx*u+dy*v,dx*p+dy*q)<-.15:
        return False
    reach = gap*.38
    envelope = geo.MultiPoint([b,(b[0]+u*reach,b[1]+v*reach),
                               (c[0]-p*reach,c[1]-q*reach),c]).convex_hull
    width = min(first[2],second[2])
    return clear(index,envelope,1.4 if width>=8 else .57 if width==4 else .92)


def lanes(line,width,rules,index):
    regular, narrow = [], []
    for heading,path in (("forward",line),("backward",line.reverse())):
        if not allowed(rules,"motor",heading):
            continue
        result = lane(path,width,index)
        if result is not None:
            regular.append((path,*result))
        else:
            result = lane(path,width,index,bike=True)
            if result is not None:
                narrow.append((path,*result))
    # Bikes can use the remaining lane beside parked vehicles. If a second
    # direction cannot clear the first, keep the unobstructed direction only.
    if narrow:
        first = regular[0] if regular else narrow.pop(0)
        if not regular:
            regular.append(first)
        if narrow and narrow[0][1].distance(first[1]) >= (1.21 if first[2]==4 else 1.49):
            regular.extend(narrow)
    return regular


def traffic(roads, index, zones):
    starts = defaultdict(list)
    ends = []
    edges = []
    for line,width,name,kind,rules in roads:
        if width<5.6 or line.length<2.0:
            continue
        for path,route,usable in lanes(line,width,rules,index):
            zone = zones.lookup(route,name,width)
            starts[path.coords[0]].append(len(edges))
            ends.append(path.coords[-1])
            edge = [0,zone,usable,xy(route),[]]
            if name=="Outer Ring Road":
                edge.append(8)
            elif usable>=7 and route.distance(zones.bda)<245:
                edge.append(7)
            edges.append(edge)
    for edge,node in zip(edges,ends):
        edge[4] = [i for i in starts[node] if turn(edge,edges[i],index)]
    return edges


def generate():
    data = read("data.json")
    trees,poles = read("tiles/trees.json"),read("tiles/poles.json")
    index = barriers(data,trees,poles,read("tiles/fixtures.json"))
    segments = list(roads(data["roads"]))
    zones = Zones(data)
    edges = traffic(segments,index,zones)
    print(len(edges),"traffic edges",flush=True)
    layout = Layout(data,trees,poles)
    paths = Paths(list(walks(segments,index)),index,zones)
    print(len(paths.sections),"walk sections",flush=True)
    paths.join_walks()
    paths.zebras(layout)
    paths.shops(data,layout)
    edges.extend(separate(edges,paths.edges(len(edges)),index))
    return edges


if __name__=="__main__":
    graph = generate()
    print(Counter(e[0] for e in graph),Counter(e[1] for e in graph))
    encoded = json.dumps(graph,separators=(",",":"),allow_nan=False)
    (ROOT/"life.json").write_text(encoded)
