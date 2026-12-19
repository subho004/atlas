"""Create HSR terrain and procedural meshes in the local east/north/up frame."""
from math import dist
from random import Random

import mapbox_earcut
import numpy as np
import shapely as geo

from arbor import tree
from fixtures import Frame
from street import street_furniture
from rooftops import bands, rooftop
from mesh_facades import frontage, projections, wall_section

WALLS = [(238,225,187), (235,221,209), (248,239,211), (218,222,198), (209,207,196),
         (233,208,184), (240,189,156), (197,213,203), (233,232,217), (233,203,170)]
ROOFS = [(194,180,157), (196,185,171), (219,211,197), (179,164,148), (219,211,186),
         (195,187,179), (167,159,151), (186,167,143), (224,217,201), (160,151,136),
         (168,107,81), (196,148,112), (231,224,214), (184,178,173)]


def triangulate(poly):
    rings = [poly.exterior, *poly.interiors]
    ends = np.cumsum([len(r.coords)-1 for r in rings], dtype="uint32")
    xy = np.concatenate([r.coords[:-1] for r in rings])
    indices = mapbox_earcut.triangulate_float64(xy, ends)
    a,b,c = xy[indices.reshape(-1,3)].transpose(1,0,2)
    ab,ac = b-a,c-a
    area = (ab[:,0]*ac[:,1] - ab[:,1]*ac[:,0]).sum()/2
    assert abs(area-poly.area) < 1e-4
    return xy.tolist(), indices


def polygons(shape):
    if shape.geom_type == "Polygon":
        if shape.area > .01:
            yield shape
    elif hasattr(shape, "geoms"):
        for part in shape.geoms:
            yield from polygons(part)


def parapet(mesh, ring, height, top, wall):
    """Miter the concrete cap at each corner, limiting spikes at tight turns."""
    n = len(ring)
    inset = []
    for i, (x,y) in enumerate(ring):
        a,b = ring[i-1], ring[(i+1)%n]
        d,e = dist(a,(x,y)),dist(b,(x,y))
        if min(d,e) < .44:
            return
        ux,uy = (x-a[0])/d,(y-a[1])/d
        vx,vy = (b[0]-x)/e,(b[1]-y)/e
        width = .18/max(.65,1+ux*vx+uy*vy)
        inset.append((x-(uy+vy)*width,y+(ux+vx)*width))
    points = [(*p,z) for path,z in [(ring,height),(ring,top),(inset,top),(inset,height)]
              for p in path]
    faces = [i+j*n for j in range(3) for i in bands(n)]
    mesh.add(points,wall,faces,ao=[.80]*n+[1.09]*n+[.92]*n+[.48]*n)


# Station footprints from the pinned Overture release beneath the two Yellow
# Line platforms. Retain both envelopes for navigation and street exclusions.
STATIONS = {"3487f961-cc49-4ec4-bed9-466a3e24c4e4", "8bf03ab4-092d-4484-84e8-e1d3b87772d3"}


def concourse(tile, detail, ring, indices, low, high):
    """Glazed lower station podium. No residential UVs or rooftop fixtures."""
    concrete, frame = (181,177,166), (70,78,80)
    yellow, glass = (248,186,24), (44,70,81)
    tile.plain.add([(*p,high) for p in ring],(134,135,131),indices)
    for a,b in zip(ring,ring[1:]+ring[:1]):
        length=dist(a,b)
        axis=((b[0]-a[0])/length,(b[1]-a[1])/length)
        face=Frame(tile.plain,lambda x,y:high,a,axis)
        trim=Frame(detail.plain,lambda x,y:high,a,axis)
        for bottom,top,color in [(low,high-5.35,glass),(high-5.35,high-4.65,concrete),
                                 (high-4.65,high-.83,glass),(high-.83,high,concrete)]:
            tile.plain.add([(*a,bottom),(*b,bottom),(*b,top),(*a,top)],color,ao=(.65,.65,1,1))
        face.box(yellow,length/2,0,-4.85,length,.18,.27)
        face.box(frame,length/2,0,-.16,length,.17,.16)
        bays=round(length/7)
        pitch=length/bays
        for j in range(bays):
            x=j*pitch
            face.box(concrete,x+.24,.12,low-high,.48,.42,high-low)
            for k in (1,2,3):
                u=x+.24+k*pitch/4
                trim.box(frame,u,0,low-high,.086,.13,high-low-5.36)
                trim.box(frame,u,0,-4.53,.086,.13,3.68)
            trim.box(frame,x+pitch/2,0,-2.22,pitch,.13,.105)
            if j%5==2:
                # Glazed double entry with a yellow fascia above head clearance.
                mid=x+pitch/2+.24
                trim.box(frame,mid,0,-5.64,pitch-.6,.64,.24)
                trim.box(yellow,mid,-.32,-5.59,pitch-.6,.06,.11)
                for side in (-1,1):
                    trim.box(concrete,mid+.14*side,-.086,-7.26,.043,.06,.64)
            else:
                for k in range(4):
                    trim.box(frame,x+pitch/2,0,-5.62-k*.14,pitch-.4,.12,.069)


def building(tile, detail, poly, data, elevation, road=None):
    rng = Random(data["id"])
    wall, roof = rng.choice(WALLS), rng.choice(ROOFS)
    ring, indices = triangulate(geo.orient_polygons(poly))
    levels = [elevation(*p) for p in ring]
    low = min(levels)-.15
    high = max(levels)+data["height"]
    if data["id"] in STATIONS:
        return concourse(tile,detail,ring,indices,low,high)
    tile.plain.add([(*p,high) for p in ring],roof,indices)
    floors = max(1,round((high-low)/3))
    sides = list(zip(ring,ring[1:]+ring[:1]))
    front = frontage(sides, road)
    rng_style = Random("style/"+str(data["id"]))
    finish = rng_style.choice([(165,104,76),(129,121,114),(239,236,222),(176,186,180),(203,159,112)])
    projections(detail.plain, front, low, high, floors, wall, rng)
    for a,b in sides:
        if dist(a,b) < .02:
            continue
        verts = [(*a,low),(*b,low),(*b,high),(*a,high)]
        # Keep some party walls blank. Vary the adjacent return walls independently.
        street = (a,b)==front
        finish_color = finish if not street and rng_style.random()<.26 else wall
        if dist(a,b)<2 or (not street and rng_style.random()<.24):
            tile.plain.add(verts,finish_color,ao=(.41,.41,1,1))
        else:
            wall_section(tile.walls,a,b,low,high,floors,street,finish_color,rng)
    if floors >= 2 and poly.area>45:
        parapet(detail.plain,ring,high,high+rng.choice([.58,.79,.87]),wall)
    if floors >= 3:
        rooftop(detail.plain,poly,sides,high,wall,data["id"])


def canopy(data,roads,parks,buildings):
    """Seeded infill constrained to park interiors and clear roadside verges."""
    rng = Random(42)
    candidates = [geo.Point(p) for p in data["trees"]]
    for park in parks:
        x,y,u,v = park.bounds
        for _ in range(int((u-x)*(v-y)/100)):
            p = geo.Point(rng.uniform(x,u),rng.uniform(y,v))
            if park.contains(p):
                candidates.append(p)
    for path,record in zip(roads,data["roads"]):
        if record["width"] < 4:
            continue
        for d in range(rng.randrange(2,20),int(path.length),rng.randrange(22,38)):
            a,b = path.interpolate(d-.5),path.interpolate(d+.5)
            r = (record["width"]/2+1.7)*rng.choice([1,-1])
            candidates.append(geo.Point(a.x+(a.y-b.y)*r,a.y+(b.x-a.x)*r))
    barriers = geo.STRtree([*buildings,*(geo.Polygon(r) for r in data["water"]),
                            *(line.buffer(row["width"]/2) for row,line in zip(data["roads"],roads))])
    return [p for p in candidates if len(barriers.query(p,predicate="dwithin",distance=1))==0]


def road_edges(shape, pavement):
    # Inset below the surface boundary so joining roads interrupt the paint.
    inside = shape.buffer(-.16, quad_segs=1, join_style="mitre")
    core = shape.buffer(-.27, quad_segs=1, join_style="mitre")
    stripes = geo.difference(geo.make_valid(inside), geo.make_valid(core), grid_size=.001)
    return geo.intersection(stripes.buffer(0), pavement, grid_size=.001).buffer(0)


def elevation(heights):
    def z(x,y):
        def cell(n):
            return min(128,max(0,(n+2048)/32))
        u,v = cell(x),cell(y)
        i,j = min(int(u),127), min(int(v),127)
        s,t = u-i,v-j
        a,b = heights[j][i:i+2]
        c,d = heights[j+1][i:i+2]
        return a*(1-max(s,t))+b*max(s-t,0)+c*max(t-s,0)+d*min(s,t)

    return z


def road_layers(roads, records, houses):
    """Leave a paved apron at the facade where estimated street widths run wide."""
    exclusion = geo.STRtree(geo.buffer(houses, .30, join_style="mitre", mitre_limit=2))
    shoulders, asphalt, markings = [], [], []
    for path, row in zip(roads, records):
        width = row["width"]
        bed = path.buffer(width/2, quad_segs=2, join_style="mitre")
        nearby = exclusion.query(bed, predicate="intersects")
        if len(nearby):
            mask = geo.union_all(exclusion.geometries[nearby], grid_size=.001)
            bed = geo.difference(bed, mask, grid_size=.001)
            if width < 4:
                # Paths lack a shoulder. Fill only the cut edge with paving.
                shoulders.append(geo.intersection(path.buffer(width/2, quad_segs=2,
                                                 join_style="mitre"), mask, grid_size=.001))
        if width >= 4:
            # Keep the original paved underlay continuous beneath the cut.
            radius = width/2 + (1.3 if width >= 6 else .93)
            shoulders.append(path.buffer(radius, quad_segs=2, join_style="mitre"))
        asphalt.extend(polygons(bed))
        if width >= 8:
            for s in range(3, int(path.length)-6, 10):
                dash = geo.LineString([path.interpolate(s), path.interpolate(s+4)])
                stripe = dash.buffer(.12, cap_style="flat")
                markings.extend(polygons(geo.intersection(stripe, bed, grid_size=.001)))
    return shoulders, asphalt, markings


class City:
    def __init__(self, data):
        self.z = elevation(data["ground"])
        self.records = data["buildings"]
        self.houses = [geo.Polygon(b["ring"]) for b in self.records]
        roads = [geo.LineString(r["line"]) for r in data["roads"]]
        parks = [geo.Polygon(r) for r in data["parks"]]
        trees = canopy(data,roads,parks,self.houses)
        self.trees = geo.STRtree(trees)
        self.street, self.poles = street_furniture(data, self.trees)
        self.buildings = geo.STRtree([b.centroid for b in self.houses])
        print(len(self.houses),"buildings",len(roads),"roads",len(trees),"trees",flush=True)
        streets = geo.STRtree([path for path,row in zip(roads,data["roads"]) if row["width"]>=4])
        centres = self.buildings.geometries
        if len(centres) and len(streets):
            nearby = streets.geometries[streets.nearest(centres)]
            self.road_points = geo.get_coordinates(geo.shortest_line(centres,nearby))[1::2]
        else:
            self.road_points = [None]*len(centres)
        shoulders,asphalt,markings = road_layers(roads,data["roads"],self.houses)
        self.layers = [(geo.STRtree(shapes),col,offset) for shapes,col,offset in [
            (parks,(137,149,95),.02),(shoulders,(193,180,159),.05),
            (asphalt,(91,89,85),.08),(markings,(230,224,195),.11)]]

    def terrain(self,mesh,x,y):
        sw,se,ne,nw = (x,y),(x+32,y),(x+32,y+32),(x,y+32)
        mesh.add([(*p,self.z(*p)) for p in (sw,se,ne,nw)],(176,162,133))
        square = geo.box(x,y,x+32,y+32)
        near = geo.box(x-.5,y-.5,x+32.5,y+32.5)
        pavement = None
        for index,col,offset in self.layers:
            ids = index.query(near)
            if not len(ids):
                continue
            shape = geo.union_all(index.geometries[ids])
            if offset == .05:
                pavement = shape
            if offset == .08 and pavement is not None:
                border = road_edges(geo.intersection(shape,near,grid_size=.001), pavement)
                self.drape(mesh, border, (213,206,186), .105, sw,se,ne,nw)
            self.drape(mesh, shape, col, offset, sw,se,ne,nw)

    def drape(self,mesh,shape,col,offset,sw,se,ne,nw):
        if shape.geom_type == "GeometryCollection":
            shape = shape.buffer(0)
        for tri in ((sw,se,ne),(sw,ne,nw)):
            clipped = geo.intersection(shape,geo.Polygon(tri), grid_size=.001)
            for poly in polygons(clipped):
                ring,idx = triangulate(poly)
                mesh.add([(*p,self.z(*p)+offset) for p in ring],col,idx)

    def draw(self,tile,detail):
        self.street(detail, self.z)
        x,y,_ = tile.center
        bounds = geo.box(x-256,y-256,x+256,y+256)
        for i in range(x-256,x+256,32):
            for j in range(y-256,y+256,32):
                self.terrain(tile.plain,i,j)
        for index in sorted(self.buildings.query(bounds)):
            poly = self.houses[index]
            if poly.centroid.x < x+256 and poly.centroid.y < y+256:
                building(tile,detail,poly,self.records[index],self.z,self.road_points[index])
        for index in sorted(self.trees.query(bounds)):
            p = self.trees.geometries[index]
            if p.x < x+256 and p.y < y+256:
                tree(tile.plain,detail.plain,p,self.z)
