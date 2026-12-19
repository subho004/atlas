"""Add a third, close-range detail level to the district tiles after mesh.py."""
from collections import defaultdict, Counter
from math import ceil, hypot
from random import Random
import json

import shapely as geo
from shapely.ops import nearest_points

import fixtures as fx
from road_details import DETAILS, utilities
from entrances import PANELS, entrances, portal
from mesh import ROOT, union
from mesh_glb import Tile
from mesh_city import elevation


def tangent(path,d):
    a,b=path.interpolate(max(0,d-.4)),path.interpolate(d+.4)
    length=a.distance(b) or 1
    return (b.x-a.x)/length,(b.y-a.y)/length


def offset(p,axis,dist):
    return p.x-axis[1]*dist,p.y+axis[0]*dist


def rectangle(origin,axis,half,depth):
    x,y=origin
    u,v=axis
    return geo.Polygon([(x+a*u-b*v,y+a*v+b*u)
                        for a,b in [(-half,-depth),(half,-depth),(half,depth),(-half,depth)]])


def close(index,shape,margin):
    return len(index.query(shape,predicate="dwithin",distance=margin))>0


SIZES={"crossing_sign":(.09,.36,2.6),"bench":(.94,.26,.92),"lantern":(.15,.15,3.54),"litter_bin":(.43,.22,.93),
       "planter":(.76,.32,.97),"cabinet":(.48,.26,1.25),"car":(2.22,.94,1.69)}


class Layout:
    def __init__(self,data,trunks,poles):
        self.height=elevation(data["ground"])
        self.paths=[(geo.LineString(r["line"]),r["width"]) for r in data["roads"]]
        self.lines=geo.STRtree([path for path,w in self.paths])
        self.water=geo.STRtree([geo.Polygon(r) for r in data["water"]])
        self.parks=geo.STRtree([geo.Polygon(r) for r in data["parks"]])
        self.fixed=geo.STRtree([*[geo.Polygon(b["ring"]) for b in data["buildings"]],
                                *(geo.points(trunks+poles) if trunks or poles else [])])
        self.roads=geo.STRtree([p.buffer(w/2,quad_segs=2) for p,w in self.paths])
        self.marked=geo.STRtree([])
        self.cells=defaultdict(list)
        self.occupied=defaultdict(list)
        self.shapes=[]
        self.counts=Counter()
        self.rng=Random(739)

    def record(self,name,xy,axis,arg=None):
        x,y=xy
        if max(abs(x),abs(y))>=2045:
            return
        cell=(int(x//512)*512+256,int(y//512)*512+256)
        self.cells[cell].append((name,xy,axis,arg,self.rng.getrandbits(32)))
        self.counts[name]+=1

    def place(self,name,xy,axis,length=None,road=None):
        if max(map(abs,xy))>=2045:
            return
        rail=name=="railing"
        half,depth,height=(length/2,.11,1.19) if rail else SIZES[name]
        shape=rectangle(xy,axis,half,depth)
        if name=="car" and close(self.marked,shape,2.3):
            return
        if close(self.fixed,shape,.28) or close(self.water,shape,.035):
            return
        if any(i!=road for i in self.roads.query(shape,predicate="dwithin",distance=.06)):
            return
        corners=list(shape.exterior.coords)[:4]
        heights=[self.height(*p) for p in corners]
        if not rail and max(heights)-min(heights)>.23:
            return
        cx,cy=[int(c//6) for c in xy]
        for i in range(cx-1,cx+2):
            for j in range(cy-1,cy+2):
                for other,kind in self.occupied[i,j]:
                    if rail and kind=="railing":
                        if other.contains(geo.Point(xy)):
                            return
                    elif shape.distance(other)<.38:
                        return
        self.occupied[cx,cy].append((shape,name))
        self.shapes.append([*[round(n,3) for n in (*xy,axis[0]*half,axis[1]*half)],depth,height])
        self.record(name,xy,axis,length)

    def banks(self):
        # Place fences on the water side of a path, leaving its full width free.
        for path,w in self.paths:
            if not close(self.water,path,26):
                continue
            sections=ceil(path.length/2.75)
            previous=None
            for i in range(sections+1):
                d=i*path.length/sections
                p=path.interpolate(d)
                bank=self.water.geometries[self.water.nearest(p)]
                q=nearest_points(p,bank)[1]
                axis=tangent(path,d)
                side=1 if (q.y-p.y)*axis[0]>(q.x-p.x)*axis[1] else -1
                distance=w/2+(.42 if w<4 else 1.1)
                if not distance+.16<p.distance(q)<(26 if w<4 else 9):
                    previous=None
                    continue
                # Stop at crossings or if a second walkway already separates
                # this path from the bank.
                if any(b!=path and b.crosses(geo.LineString([p,q]))
                       for b in self.lines.geometries[self.lines.query(geo.LineString([p,q]))]):
                    previous=None
                    continue
                point=offset(p,axis,side*distance)
                if previous:
                    x,y=previous
                    a,b=point
                    size=hypot(a-x,b-y)
                    if .6<size<4.4:
                        self.place("railing",((x+a)/2,(y+b)/2),((a-x)/size,(b-y)/size),size)
                previous=point
        for lake in self.water.geometries:
            path=lake.exterior
            for d in range(3,int(path.length),self.rng.randint(5,10)):
                p=path.interpolate(d)
                axis=tangent(path,d)
                xy=offset(p,axis,-.32 if path.is_ccw else .32)
                if not close(self.roads,p,1.35) and not close(self.fixed,p,1.3):
                    self.record("shore",xy,axis)

    def gardens(self):
        rng=self.rng
        for path,w in self.paths:
            if w>=4 or not (close(self.parks,path,4) or close(self.water,path,35)):
                continue
            for i,d in enumerate(range(6,int(path.length)-1,12)):
                p=path.interpolate(d)
                axis=tangent(path,d)
                if not (close(self.parks,p,3) or close(self.water,p,35)):
                    continue
                name=rng.choice(["bench","bench","litter_bin","planter"]) if i%2==0 else "lantern"
                for sign in (1,-1):
                    direction=tuple(sign*a for a in axis)
                    n=len(self.shapes)
                    self.place(name,offset(p,direction,w/2+.84),direction)
                    if n<len(self.shapes):
                        break
        # Also furnish smaller greens that lack mapped pedestrian paths.
        for park in self.parks.geometries:
            inner=park.buffer(-3)
            for part in geo.get_parts(inner):
                if part.is_empty or part.area<45:
                    continue
                loop=part.exterior
                for i,d in enumerate(range(3,int(loop.length),42)):
                    p=loop.interpolate(d)
                    axis=tangent(loop,d)
                    if loop.is_ccw:
                        axis=(-axis[0],-axis[1])
                    self.place(["bench","planter","lantern","litter_bin"][i%4],(p.x,p.y),axis)

    def kerbs(self):
        for index,(path,w) in enumerate(self.paths):
            if w<7:
                continue
            for side in (-1,1):
                line=path.offset_curve(side*(w/2+.09),quad_segs=2)
                for part in geo.get_parts(line):
                    # Split at terrain changes and junctions.
                    pts=list(geo.segmentize(part,8).coords)
                    for (x,y),(a,b) in zip(pts,pts[1:]):
                        size=hypot(a-x,b-y)
                        if size<1.1:
                            continue
                        span=geo.LineString([(x,y),(a,b)])
                        if close(self.marked,span,.48) or close(self.fixed,span,.18):
                            continue
                        if any(i!=index for i in self.roads.query(span,predicate="intersects")):
                            continue
                        self.record("kerb",((x+a)/2,(y+b)/2),((a-x)/size,(b-y)/size),
                                    (size,side,w>=8))

    def streets(self):
        self.crossings()
        self.kerbs()
        rng=self.rng
        for index,(path,w) in enumerate(self.paths):
            if w<4:
                continue
            for i,d in enumerate(range(rng.randrange(6,16),int(path.length)-4,rng.randrange(28,55))):
                axis=tangent(path,d)
                if (i+index)%2:
                    axis=(-axis[0],-axis[1])
                p=path.interpolate(d)
                if w>=5.6 and rng.random()<.48:
                    # A stationary car occupies the outer lane, keeping the centre clear.
                    outside=geo.Point(offset(p,axis,w/2+1.52))
                    if not close(self.roads,outside,.43) and path.interpolate(d-2).distance(path.interpolate(d+2))>3.95:
                        self.place("car",offset(p,axis,w/2-1.04),axis,road=index)
                elif rng.random()<.5:
                    kind=rng.choice(["cabinet","planter","planter"])
                    self.place(kind,offset(p,axis,w/2+1.16),axis)
                else:
                    self.record("grille",offset(p,axis,w/2-.55),axis)

        utilities(self)

    def crossings(self):
        # A marked crossing needs a genuine multi-arm junction on a wider road.
        arms=defaultdict(list)
        for path,width in self.paths:
            if width<4:
                continue
            points=list(path.coords)
            for a,b in zip(points,points[1:]):
                for p,q in ((a,b),(b,a)):
                    dx,dy=q[0]-p[0],q[1]-p[1]
                    length=hypot(dx,dy)
                    if length>.1:
                        arms[p].append((dx/length,dy/length,length,width))
        used=geo.STRtree([])
        chosen=[]
        marked=[]
        for p,branches in arms.items():
            w=max(b[3] for b in branches)
            if len(branches)<3 or w<7 or close(used,geo.Point(p),48):
                continue
            any_marked=False
            for dx,dy,length,width in branches:
                if width<5.6 or length<w/2+6:
                    continue
                xy=(p[0]+dx*(w/2+2),p[1]+dy*(w/2+2))
                if close(self.water,geo.Point(xy),width/2):
                    continue
                self.record("crossing",xy,(dx,dy),width)
                marked.append(rectangle(xy,(dx,dy),2.4,width/2+.3))
                if width>=7:
                    # Positive Y is the left verge looking away from the junction.
                    self.place("crossing_sign",offset(geo.Point(xy),(dx,dy),-(width/2+.67)),(dx,dy))
                any_marked=True
            if any_marked:
                chosen.append(geo.Point(p))
                used=geo.STRtree(chosen)

        self.marked=geo.STRtree(marked)

    def draw(self,tile):
        for name,xy,axis,arg,seed in self.cells[tile.center[:2]]:
            frame=fx.Frame(tile.plain,self.height,xy,axis)
            rng=Random(seed)
            if name=="bench":
                arg=rng.choice([(159,100,62),(131,85,51),(180,136,91)])
            if name in ("car","shore","planter"):
                arg=rng
            draw=DETAILS.get(name) or getattr(fx,name)
            if arg is None:
                draw(frame)
            else:
                draw(frame,arg)


def shop_lights(doors):
    """Wall centre and signed half-span in district metres. Outward is (v,-u)."""
    return [[round(float(n),3) for n in (x,y,u*w/2,v*w/2)]
            for cell in doors.values()
            for (x,y),(u,v),_,w,_,_,_,kind in cell
            if kind is not None and kind >= 0]


def generate(root):
    target=root/"tiles"
    def read(name):
        return json.loads((target/name).read_text())
    data=json.loads((root/"data.json").read_text())
    scene=Layout(data,read("trees.json"),read("poles.json"))
    doors=entrances(data, scene)
    print(sum(map(len,doors.values())),"portals",flush=True)
    scene.banks()
    scene.gardens()
    scene.streets()
    print(scene.counts, len(scene.shapes),"colliders",flush=True)
    doc=read("tileset.json")
    doc.setdefault("extras",{})["shopLights"]=shop_lights(doors)
    triangles=0
    for node in doc["root"]["children"]:
        name=node["content"]["uri"][:-4]
        i,j=map(int,name.split("-"))
        tile=Tile(i*512-1792,j*512-1792)
        scene.draw(tile)
        for entry in doors[tile.center[:2]]:
            portal(tile,*entry)
        triangles+=(len(tile.plain.indices)+len(tile.walls.indices))//3
        child=tile.save(target/f"{name}-near.glb", PANELS)
        if child:
            detail=node["children"][0]
            detail.update(children=[child],geometricError=2.6,boundingVolume=union([detail,child]))
            node.update(boundingVolume=union([node,detail]))
    doc["root"]["boundingVolume"]=union(doc["root"]["children"])
    (target/"tileset.json").write_text(json.dumps(doc,separators=(",",":")))
    (target/"fixtures.json").write_text(json.dumps(scene.shapes,separators=(",",":")))
    print(triangles,"extra triangles")


if __name__=="__main__":
    generate(ROOT)
