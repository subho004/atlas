"""Separate footways from parallel traffic, including adjacent limited-access roads."""
from math import dist

import shapely as geo


def separation(width):
    # Vehicle half width, pedestrian half width, passing offset and gap.
    return 2.02 if width>=8 else 1.7 if width>=5.6 else 1.1


def road_space(traffic):
    lanes = [geo.LineString(e[3]) for e in traffic]
    margins = [separation(e[2]) for e in traffic]
    return geo.STRtree(lanes), margins


def displace(p,roads,margins):
    start = point = geo.Point(p)
    for _ in range(3):
        nearby = roads.query(point,predicate="dwithin",distance=2.08)
        deficits = [(margins[i]-point.distance(roads.geometries[i]),i) for i in nearby]
        if not deficits:
            break
        deficit,i = max(deficits)
        if deficit<0:
            break
        q = geo.shortest_line(point,roads.geometries[i]).coords[-1]
        gap = dist(point.coords[0],q)
        if gap<.01:
            break
        step = (deficit+.06)/gap
        point = geo.Point(point.x+step*(point.x-q[0]),point.y+step*(point.y-q[1]))
    if point.distance(start)>2.1:
        return p
    return round(point.x,2),round(point.y,2)


def separate(traffic,walks,fixed):
    """Shift shared points together. Omit unsafe links in both directions."""
    roads,margins = road_space(traffic)
    pieces = [geo.LineString(e[3]) for e in walks[::2]]
    affected = geo.STRtree(pieces).query(roads.geometries,predicate="dwithin",distance=margins)[1]
    moved = {}
    for i in sorted(set(affected)):
        for p in pieces[i].coords:
            if p not in moved:
                moved[p] = displace(p,roads,margins)
    retained = set()
    for i in range(0,len(walks),2):
        kind,_,width,points,_ = walks[i]
        path = [moved.get(tuple(p),tuple(p)) for p in points]
        line = geo.LineString(path)
        if line.length<.03 or any(abs(c)>2047 for p in path for c in p):
            continue
        if len(fixed.query(line,predicate="dwithin",distance=.4 if width==.8 else .6)):
            continue
        if kind!=2 and any(line.distance(roads.geometries[j])<=margins[j]
                           for j in roads.query(line,predicate="dwithin",distance=2.02)):
            continue
        if kind==2 and (dist(points[0],path[0])>1 or dist(points[-1],path[-1])>1):
            continue
        walks[i][3],walks[i+1][3] = path,path[::-1]
        retained.add(i)
    return compact(walks,retained,len(traffic))


def compact(walks,retained,offset):
    """Fill only removed slots with pairs from the tail to limit ID churn."""
    def links(i):
        return [j-offset for j in walks[i][4] if ((j-offset)&~1) in retained]
    retained = {i for i in retained if links(i+1) or (walks[i][0]!=3 and links(i))}
    limit = 2*len(retained)
    tail = iter(sorted((i for i in retained if i>=limit),reverse=True))
    order = [i if i in retained else next(tail) for i in range(0,limit,2)]
    order = [j for i in order for j in (i,i+1)]
    ids = {i:k+offset for k,i in enumerate(order)}
    result = []
    for i in order:
        result.append([*walks[i][:4],[ids[j] for j in links(i)]])
    return result
