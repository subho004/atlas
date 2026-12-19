"""Generate close-up portals registered to the street-facing bays of the base tiles."""
import io
from collections import defaultdict
from math import dist
from random import Random

import shapely as geo
from PIL import Image, ImageDraw

from fixtures import Frame
from frontages import choose, decorate, frontage_detail
from mesh_city import building
from mesh_glb import Tile


def atlas():
    """Four locally illustrated entrance finishes in a single repeating sheet."""
    image = Image.new("RGB", (1024, 512), "#292724")
    draw = ImageDraw.Draw(image)
    rng = Random(7)
    for style, color in enumerate(((141, 108, 74), (135, 75, 44), (93, 99, 96), (178, 160, 129))):
        x = 256*(style % 2)
        y = 256*(style // 2)

        def rect(a, b, c, d, shade):
            draw.rectangle((x+a, y+b, x+c, y+d), shade)

        def tone(value):
            return tuple(min(255, round(c*value)) for c in color)

        rect(4, 4, 251, 251, tone(.5))
        for i in range(9, 248, 4):
            rect(i, 7, i+2, 40, "#47606a")
            rect(i, 8, i, 40, "#849aa1")
        for start in (7, 131):
            end = start+117
            rect(start, 45, end, 248, tone(.85))
            if style == 1:
                # Bevelled timber panels, alternating heartwood and sapwood.
                for top, bottom in ((51, 153), (159, 242)):
                    rect(start+6, top, end-6, bottom, tone(.43))
                    rect(start+8, top+2, end-8, bottom-2, tone(1.34))
                    rect(start+11, top+5, end-11, bottom-5, tone(.74))
                    for j in range(start+13, end-11):
                        rect(j, top+8, j, bottom-7, tone(rng.uniform(.91,1.11)))
            elif style == 2:
                for j in range(start+5, end-6, 9):
                    rect(j, 49, j+6, 243, tone(.69))
                    rect(j, 49, j+1, 243, tone(1.31))
                for h in (72, 135, 199):
                    rect(start, h, end, h+4, tone(.46))
            else:
                for j in range(49, 242, 10):
                    rect(start+3, j, end-3, j+9, tone(.22))
                    rect(start+3, j, end-3, j+6, tone(rng.uniform(.86,1.04)))
                    rect(start+3, j, end-3, j, tone(1.21))
            for h in (52, 223):
                a = start if start == 7 else end-12
                rect(a, h, a+12, h+7, "#3b3630")
                rect(a+2, h+1, a+10, h+1, "#a19981")
        rect(131, 132, 140, 156, "#382b24")
        rect(134, 137, 137, 142, "#ceb887")
    decorate(image)
    output = io.BytesIO()
    image.save(output, "PNG", optimize=True)
    return output.getvalue()


PANELS = atlas()


def portal(tile, xy, axis, elevation, width, height, style, tint, kind=None):
    """Negative local Y is outside a counterclockwise wall."""
    if kind is not None:
        frontage_detail(tile, xy, axis, elevation, width, height, kind)
        if kind >= 0:
            return
    f = Frame(tile.plain, elevation, xy, axis)
    half = width/2
    rim = .105
    clear = half-rim
    # The face sits 3 cm off the base LOD, behind the 16 cm deep jambs.
    u,v = (style % 2)/4,(style // 2)/2
    quad = [f.point(t,-.03,z) for t,z in [(-clear,.16),(clear,.16),
                                         (clear,height-rim),(-clear,height-rim)]]
    tile.walls.add(quad,tint,uv=[(u,v+.5),(u+.25,v+.5),(u+.25,v),(u,v)],
                   ao=(.69,.69,.94,.94))
    frame = [(80,67,56),(97,66,46),(58,60,59),(155,143,123)][style]
    # Share corners around the complete profile. No back faces against the building.
    def rectangle(w, bottom, top, depth):
        return [f.point(t,-depth,z) for t,z in [(-w,bottom),(w,bottom),(w,top),(-w,top)]]

    outline = rectangle(half,-.08,height,0)
    front = rectangle(half,-.08,height,.17)
    opening = rectangle(clear,.16,height-rim,.17)
    reveal = rectangle(clear,.16,height-rim,.03)
    faces = []
    for layer in range(3):
        for i in range(4):
            a,b = layer*4+i, layer*4+(i+1)%4
            faces.extend((a,b,b+4,a,b+4,a+4))
    tile.plain.add(outline+front+opening+reveal,frame,faces,
                   ao=[.5]*4+[1]*4+[1.1]*4+[.35]*4)
    # Extrude one continuous bent pull, leaving the middle open for fingers.
    rng = Random(f"{xy[0]:.2f}/{xy[1]:.2f}")
    metal = rng.choice([(191,149,81),(184,176,155),(102,95,81),(120,127,125)])
    tall = style in (1,2)
    span = rng.choice([.23,.31,.42]) if tall else .19
    path = [(.025,0),(.109,0),(.138,.032),(.138,span-.032),
            (.109,span),(.025,span),(.025,span-.033),(.093,span-.033),
            (.103,span-.048),(.103,.048),(.093,.033),(.025,.033)]
    points = []
    for side in [-1,1]:
        for depth,along in path:
            x,z = .094+side*.021,1.12+along-span/2
            if not tall:
                x,z = along-span/2,1.06-side*.021
            points.append(f.point(x,-depth,z))
    faces = []
    for i in range(12):
        j = (i+1)%12
        faces.extend([j,i,j+12,j+12,i,i+12])
    for start,stop in [(0,1),(1,2),(2,3),(3,4),(4,5)]:
        for a,b,c in [(start,stop,11-stop),(start,11-stop,11-start)]:
            faces.extend([a,b,c,c+12,b+12,a+12])
    tile.plain.add(points,metal,faces)
    if tall and rng.random()<.74:
        # Recessed bell plate on the broad side of the jamb.
        x=half-rim/2
        f.box((56,55,51),x,-.183,1.21,.081,.04,.156)
        f.box((207,199,177),x,-.21,1.25,.044,.026,.048)
    if height>2.48 and rng.random()<.42:
        x=rng.choice([-.3,.3])*width
        f.box((56,51,46),x,-.14,height-.12,.32,.14,.108)
        f.box((252,236,176),x,-.211,height-.098,.26,.043,.064)


def bays(record, polygon, elevation, road):
    # Reuse generated UVs so changes to the procedural floor count, wall style
    # or RNG consumption cannot make the added doors drift off the base facade.
    base = Tile(0,0)
    building(base, Tile(0,0), polygon, record, elevation, road)
    for i in range(0,len(base.walls.uv),4):
        (u,v),(end,_),(_,top),_ = base.walls.uv[i:i+4]
        if v != 1:
            continue
        a,b,c,_ = base.walls.points[i:i+4]
        length = dist(a,b)
        axis = ((b[0]-a[0])/length,(b[1]-a[1])/length)
        count = round((end-u)*8)
        pitch = length/count
        lintel = a[2]+(c[2]-a[2])/round((v-top)*8)-.215
        for k in range(count):
            column = (round(u*8)+k)%8
            if column != 3 and k != count//2:
                continue
            t = (k+.5)*pitch
            xy = a[0]+axis[0]*t, a[1]+axis[1]*t
            width = pitch*(.70 if column==3 else .966)
            height = lintel-elevation(*xy)
            if height < 2.02 or width < 1.05:
                continue
            style = {0:3,2:0,3:1,4:2,6:2}[column]
            yield xy,axis,width,height,style


def entrances(data, scene):
    records = data["buildings"]
    metadata = [r for r in data["roads"] if r["width"]>=4]
    streets = geo.STRtree([path for path,w in scene.paths if w>=4])
    houses = scene.fixed.geometries[:len(records)]
    cells = defaultdict(list)
    if not len(streets):
        return cells
    centres = geo.centroid(houses)
    indices = streets.nearest(centres)
    nearby = streets.geometries[indices]
    points = geo.get_coordinates(geo.shortest_line(centres,nearby))[1::2]
    for record,poly,road,index in zip(records,houses,points,indices):
        if poly.distance(geo.Point(road)) > 21:
            continue
        for xy,axis,width,height,style in bays(record,poly,scene.height,road):
            x,y = xy
            u,v = axis
            # Exclude party walls, tight corners and adjacent trunks or poles.
            edge = geo.LineString([(x+t*u+.13*v,y+t*v-.13*u) for t in (-width/2,width/2)])
            if len(scene.fixed.query(edge,predicate="dwithin",distance=.118)):
                continue
            if len(scene.water.query(edge,predicate="intersects")):
                continue
            if any(abs(scene.height(a,b)-scene.height(x,y))>.06 for a,b in edge.coords):
                continue
            cell = (int(x//512)*512+256,int(y//512)*512+256)
            tint = Random(record["id"]).choice([(254,246,230),(202,199,190),(255,255,255)])
            street = metadata[index]
            rng = Random("front/"+str(record["id"]))
            kind = choose(rng,street.get("name",""),street["width"],dist(xy,road),
                          style!=1,width,height)
            if kind is not None:
                # Keep extended trim on accessible, unobstructed frontages only.
                margin = 1.05 if kind>=0 else .51
                reach = geo.Polygon([(x+u*t+v*d,y+v*t-u*d) for t,d in
                                     [(-width/2,.05),(width/2,.05),
                                      (width/2,margin),(-width/2,margin)]])
                if (len(scene.fixed.query(reach,predicate="intersects"))
                        or len(scene.water.query(reach,predicate="intersects"))
                        or (road[0]-x)*v-(road[1]-y)*u<margin):
                    kind = None
            cells[cell].append((xy,axis,scene.height,width,height,style,tint,kind))
    return cells
