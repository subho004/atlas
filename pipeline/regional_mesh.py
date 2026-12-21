"""Emit additive regional terrain, mapped surface and footprint tiles."""
import gzip
import argparse
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
import json
from math import hypot, ceil
from pathlib import Path

import mapbox_earcut
import numpy as np
import shapely as geo
from mesh import union, ROOT
from mesh_city import WALLS, ROOFS
from mesh_glb import Tile
from regional_source import CELLS, GRID, STEP
from regional_green import planting
from park_canopy import PILOT, add_canopy, drape, terrain_faces
from rooftops import rooftop
from regional_terrain import sample, SHAPE, SOUTH, WEST

OUT = ROOT/'regions'


def terrain(tile, field, x, y):
    positions = []
    triangles = []
    for j in range(65):
        for i in range(65):
            u,v = x+i*32,y+j*32
            positions.append((u,v,field[(v-SOUTH)//32,(u-WEST)//32]/50))
            if i and j:
                k = j*65+i
                triangles.extend((k-66,k-65,k,k-66,k,k-1))
    tile.plain.add(positions,(176,162,133),triangles)


def face(ring):
    return mapbox_earcut.triangulate_float64(np.array(ring,dtype=float),np.array([len(ring)],dtype='uint32'))


def roofs(tile, ground, buildings):
    for h,ring in buildings:
        base=[ground(x,y) for x,y in ring]
        z=max(base)+h
        seed=int(ring[0][0]*79+ring[0][1]*113)
        top=[(x,y,z) for x,y in ring]
        tile.plain.add(top,ROOFS[seed%len(ROOFS)],face(ring))
        if h>=6 and seed%9==0:
            poly=geo.Polygon(ring)
            if poly.area>75 and poly.is_valid:
                rooftop(tile.plain,poly,list(zip(ring,ring[1:]+ring[:1])),z,WALLS[seed%len(WALLS)],seed)
        for i,(x,y) in enumerate(ring):
            a,b=ring[i-1]
            # A clipped footprint has no facade along the cut.
            if (a==x and x%STEP==0) or (b==y and y%STEP==0):
                continue
            low=min(base[i-1],base[i])-1
            width=max(1,round(hypot(a-x,b-y)/3))/8
            phase=(seed%8)/8
            floors=max(1,round(h/3))
            tile.walls.add([(a,b,low),(x,y,low),top[i],top[i-1]],WALLS[seed%len(WALLS)],
                           uv=[(phase,1),(phase+width,1),(phase+width,1-floors/8),(phase,1-floors/8)],
                           ao=(.55,.55,1,1))


def roads(tile, ground, paths, grid=None):
    for width, line, kind in paths:
        for (x,y),(u,v) in zip(line,line[1:]):
            length=hypot(u-x,v-y)
            if length<.1:
                continue
            dx,dy=(u-x)/length,(v-y)/length
            a,b=-dy*width/2,dx*width/2
            if grid is not None and width<4:
                ends = [(x-.2*dx,y-.2*dy),(u+.2*dx,v+.2*dy)]
                poly = geo.LineString(ends).buffer(width/2, cap_style="flat")
                drape(tile,ground,grid,poly,(193,180,159),.10)
                continue
            n=ceil(length/8)
            vertices,indices=[],[]
            for i in range(n+1):
                t=length*i/n+(-.2 if i==0 else .2 if i==n else 0)
                for side in [-1,1]:
                    p,q=x+dx*t+side*a,y+dy*t+side*b
                    vertices.append((p,q,ground(p,q)+.08))
                if i:
                    k=i*2
                    indices.extend((k-2,k,k+1,k-2,k+1,k-1))
            tile.plain.add(vertices,(91,89,85) if width>=4 else (193,180,159),indices)


def surface(tile, ground, rings, rgb, offset):
    for ring in rings:
        # Subdivide wide polygons to keep them close to terrain.
        poly=geo.Polygon(ring)
        if not poly.is_valid:
            continue
        poly=geo.segmentize(poly,24)
        triangles=geo.get_parts(geo.constrained_delaunay_triangles(poly))
        for triangle in triangles:
            coords=list(triangle.exterior.coords)[:3]
            if not triangle.exterior.is_ccw:
                coords.reverse()
            tile.plain.add([(x,y,ground(x,y)+offset) for x,y in coords],rgb,(0,1,2))


def render(args):
    i,j,source,digest=args
    key=f"{i}_{j}"
    src=source/(key+'.json')
    data=src.read_bytes()
    signature=sha256(digest+data).hexdigest()
    cache=CELLS.parent/'mesh-cache'/(key+'.meta')
    if cache.exists():
        meta=json.loads(cache.read_text())
        if meta['signature']==signature and (ROOT/'obstacles'/(key+'.bin')).exists() and all((OUT/file).exists() for file in meta['files']):
            return meta
    field=np.memmap(CELLS.parent/'heights.raw',dtype='<i2',mode='r',shape=SHAPE)
    def ground(x,y):
        return sample(field,x,y)
    x,y=i*STEP,j*STEP
    layers=json.loads(data)
    base,detail=[Tile(x+1024,y+1024) for _ in range(2)]
    terrain(base,field,x,y)
    if 'fields' in layers:
        colors={'farmland':(154,150,99),'orchard':(128,144,80),'grassland':(154,160,99),
                'scrub':(138,140,89),'wetland':(103,134,107)}
        for kind,ring in layers['fields']:
            surface(base,ground,[ring],colors[kind],.05)
    grid=terrain_faces(x,y) if (i,j) in PILOT else None
    if grid is None:
        surface(base,ground,layers['green'],(137,149,95),.09)
    else:
        for ring in layers['green']:
            drape(base,ground,grid,geo.Polygon(ring),(137,149,95),.04)
    surface(base,ground,layers['water'],(66,108,113),.14)
    roads(base,ground,(row for row in layers['roads'] if row[0]>=9))
    roads(detail,ground,(row for row in layers['roads'] if row[0]<9),grid)
    roofs(base,ground,(row for row in layers['buildings'] if row[0]>=21))
    roofs(detail,ground,(row for row in layers['buildings'] if row[0]<21))
    trees=planting(detail,ground,layers,x,y)
    if (i,j) in PILOT:
        add_canopy(detail,ground,layers,trees,x,y)
    obstacles={key:layers[key] for key in ('buildings','roads','water')}
    obstacles['trunks']=trees
    encoded=json.dumps(obstacles,separators=(',',':'),allow_nan=False).encode()
    (ROOT/'obstacles'/(key+'.bin')).write_bytes(gzip.compress(encoded,compresslevel=4,mtime=0))
    node=base.save(OUT/(key+'.glb'))
    child=detail.save(OUT/(key+'-urban.glb'))
    files=[node['content']['uri']]
    if child:
        files.append(child['content']['uri'])
        node.update(children=[child],geometricError=24,boundingVolume=union([node,child]))
    counts={k:len(layers[k]) for k in ('buildings','roads','green','water')}
    if 'fields' in layers:
        counts['fields']=len(layers['fields'])
    counts['planting']=len(trees)
    counts['heights']=layers['heights']
    counts['triangles']=sum(len(m.indices)//3 for m in (base.plain,base.walls,detail.plain,detail.walls))
    meta=dict(signature=signature,node=node,files=files,key=key,counts=counts)
    cache.write_text(json.dumps(meta))
    print(key,counts['buildings'],counts['roads'],flush=True)
    return meta


def build(source,workers):
    OUT.mkdir(exist_ok=True,parents=True)
    (CELLS.parent/'mesh-cache').mkdir(parents=True,exist_ok=True)
    (ROOT/'obstacles').mkdir(exist_ok=True)
    digest=sha256((CELLS.parent/'heights.raw').read_bytes()+b''.join(Path(__file__).with_name(f).read_bytes()
                  for f in ('regional_mesh.py','regional_green.py','mesh_glb.py','mesh_city.py','arbor.py','regional_terrain.py','rooftops.py'))).digest()
    from regional_cover import PATH, DIGEST
    if not PATH.is_file() or sha256(PATH.read_bytes()).hexdigest()!=DIGEST:
        raise ValueError("Build regional_cover.py first for the verified WorldCover subset")
    parks=sha256(digest+Path(__file__).with_name('park_canopy.py').read_bytes()+DIGEST.encode()).digest()
    args=[(i,j,source,parks if (i,j) in PILOT else digest) for i,j in sorted(GRID)]
    with ProcessPoolExecutor(workers) as pool:
        records=list(pool.map(render,args))
    write_index(records)


def write_index(records):
    nodes=[r['node'] for r in records]
    groups={}
    for record in records:
        i,j=map(int,record['key'].split('_'))
        groups.setdefault((i//4,j//4),[]).append(record['node'])
    clusters=[dict(boundingVolume=union(members),geometricError=160,children=members)
              for members in groups.values()]
    root=dict(boundingVolume=union(nodes),refine='ADD',geometricError=512,children=clusters)
    doc=dict(asset=dict(version='1.1'),geometricError=512,root=root)
    (OUT/'tileset.json').write_text(json.dumps(doc,separators=(',',':')))
    (OUT/'coverage.json').write_text(json.dumps({r['key']:r['counts'] for r in records},separators=(',',':')))


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--workers',type=int,default=4)
    cli.add_argument('--source',type=Path,default=CELLS)
    args=cli.parse_args()
    build(args.source,args.workers)
