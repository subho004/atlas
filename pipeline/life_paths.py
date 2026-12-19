"""Trace bidirectional verges, mapped footways, zebra crossings and shop approaches."""
from collections import defaultdict
from math import ceil, dist

import shapely as geo
from shapely.ops import substring

from entrances import entrances
from life_sources import DISTRICT, allowed


def free_sections(path,index):
    """Clip blocked parts, preserving the shape of the walk instead of crossing lots."""
    if not DISTRICT.covers(path):
        path = path.intersection(DISTRICT)
    close = index.query(path,predicate="dwithin",distance=.66)
    if len(close):
        barrier = geo.union_all(geo.buffer(index.geometries[close],.69,quad_segs=4))
        path = path.difference(barrier)
    for part in geo.get_parts(path):
        if part.geom_type not in {"LineString","LinearRing"} or part.length < 3:
            continue
        simple = geo.set_precision(part.simplify(.05),.01)
        if simple.geom_type=="LineString" and simple.length>3:
            yield simple


def detour(path, obstacles):
    """Round obstructions onto the outer shoulder, at most .86 m from the verge."""
    ids = obstacles.query(path,predicate="dwithin",distance=.70)
    if not len(ids) or not path.is_ring:
        return path
    blocked = geo.union_all(geo.buffer(obstacles.geometries[ids],.79,quad_segs=3))
    blocked = blocked.intersection(path.buffer(.86,quad_segs=3))
    ring = geo.Polygon(path)
    shape = ring.difference(blocked) if geo.is_ccw(path) else ring.union(blocked)
    largest = max(geo.get_parts(shape),key=lambda p:p.area,default=None)
    return largest.exterior if largest and largest.geom_type=="Polygon" else path


def walks(roads, obstacles):
    verges = []
    for line,width,_,kind,rules in roads:
        if not allowed(rules,"foot") or kind in {"motorway","trunk"}:
            continue
        if width<4:
            for path in free_sections(line,obstacles):
                yield path,width
        else:
            verges.append(line.buffer(width/2+.62,quad_segs=3))
    # The outside boundary of the combined street surface follows both
    # sidewalks around junction corners without walking across side streets.
    curb = geo.orient_polygons(geo.union_all(verges,grid_size=.01))
    for path in geo.get_parts(curb.boundary):
        if path.length>9:
            for section in free_sections(detour(path,obstacles).simplify(.10),obstacles):
                yield section,1.2


def snap(point,index,radius,exclude=None):
    found = index.query(geo.Point(point),predicate="dwithin",distance=radius)
    options = []
    for i in found:
        if i==exclude:
            continue
        path = index.geometries[i]
        d = path.project(geo.Point(point))
        x,y = path.interpolate(d).coords[0]
        xy = round(x,2),round(y,2)
        options.append((dist(point,xy),i,d,xy))
    return min(options,default=None)


class Paths:
    def __init__(self,sections,obstacles,zones):
        self.sections = sections
        self.obstacles = obstacles
        self.zones = zones
        self.index = geo.STRtree([path for path,_ in sections])
        self.cuts = defaultdict(set)
        self.links = []
        self.seen = set()

    def connect(self,a,b,kind,width,zone=None):
        if a is None or b is None or a[-1]==b[-1]:
            return
        key = tuple(sorted((a[-1],b[-1])))
        if key in self.seen:
            return
        line = geo.LineString([a[-1],b[-1]])
        if line.length<.12 or not DISTRICT.covers(line):
            return
        if len(self.obstacles.query(line,predicate="dwithin",distance=.41)):
            return
        for _,i,d,_ in (a,b):
            if i is not None:
                self.cuts[i].add(d)
        self.links.append((kind,zone or self.zones.lookup(line),width,line))
        self.seen.add(key)

    def join_walks(self):
        for i,(path,width) in enumerate(self.sections):
            if path.is_ring or width==1.2:
                continue
            for d in (0,path.length):
                point = path.interpolate(d).coords[0]
                self.connect((0,i,d,point),snap(point,self.index,4,i),1,1.2)

    def zebras(self,layout):
        layout.crossings()
        for cell in layout.cells.values():
            for name,(x,y),(u,v),width,_ in cell:
                if name!="crossing":
                    continue
                # Approach on the far side of the painted stripes, beside the signpost.
                a,b = [snap((x+u*1.23-v*t,y+v*1.23+u*t),self.index,1.55)
                       for t in (width/2+.62,-width/2-.62)]
                if a and b and width-.5<dist(a[-1],b[-1])<width+3:
                    self.connect(a,b,2,2)

    def shops(self,data,layout):
        for cell in entrances(data,layout).values():
            for (x,y),(u,v),*_,kind in cell:
                if kind is None or kind<0:
                    continue
                door = (round(x+.85*v,2),round(y-.85*u,2))
                nearby = snap(door,self.index,6)
                if not nearby or nearby[0]<.5:
                    continue
                a,b = nearby[-1]
                if (a-x)*v-(b-y)*u<1:
                    continue
                zone = 6 if kind in (0,3,5,7) else 1
                self.connect(nearby,(0,None,0,door),3,.9,zone)

    def segments(self):
        for i,(path,width) in enumerate(self.sections):
            cuts = sorted({0,*self.cuts[i],path.length})
            for a,b in zip(cuts,cuts[1:]):
                steps = ceil((b-a)/55)
                for j in range(steps):
                    start = a+(b-a)*j/steps
                    end = a+(b-a)*(j+1)/steps
                    piece = geo.set_precision(substring(path,start,end),.01)
                    if piece.length>.02:
                        yield 1,self.zones.lookup(piece),width,piece
        yield from self.links

    def edges(self,offset):
        starts = defaultdict(list)
        edges = []
        for kind,zone,width,piece in self.segments():
            if len(self.obstacles.query(piece,predicate="dwithin",distance=.60)):
                width = .8
            points = list(piece.coords)
            for path in (points,points[::-1]):
                starts[path[0]].append(len(edges))
                edges.append([kind,zone,width,path,[]])
        for i,edge in enumerate(edges):
            for other in starts[edge[3][-1]]:
                if other!=(i^1) or (edge[0]==3 and i%2==0):
                    edge[4].append(offset+other)
        # Tiny sidewalk islands terminate in both directions. Keep only
        # connected links and their approach/exit edges.
        wanted = [i for i,e in enumerate(edges) if e[4] or edges[i^1][4]]
        lookup = {i+offset:j+offset for j,i in enumerate(wanted)}
        for i in wanted:
            edges[i][4] = [lookup[j] for j in edges[i][4]]
        return [edges[i] for i in wanted]
