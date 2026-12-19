"""Illustrative elevated Yellow Line using the district's pinned Overture rail segments."""
import json
from math import atan2, hypot, sin, cos
import struct
import numpy as np
import shapely as geo
from scipy.ndimage import map_coordinates, gaussian_filter1d
from prepare import rows, OUTPUT
from pilot import ROOT, loft
from rickshaw import batch, box, rod, panel

CONCRETE=(162,156,145)
LIP=(208,202,189)
DARK=(60,62,66)
SHADOW=(93,93,94)
SILVER=(202,207,207)
GOLD=(255,193,14)
GLASS=(34,52,64)
LIGHT=(255,249,199)
ROOF=(100,137,152)


def encode(meshes,nodes):
    """Single material per mesh, 32-bit elements for the long static viaduct."""
    buf=bytearray()
    views,attrs=[],[]
    def attr(data,dtype,kind,**opts):
        arr=np.asarray(data,dtype=dtype)
        views.append(dict(buffer=0,byteOffset=len(buf),byteLength=arr.nbytes))
        buf.extend(arr.tobytes())
        attrs.append(dict(bufferView=len(views)-1,count=len(arr),componentType={
            "u1":5121,"<u4":5125,"<f4":5126}[dtype],type=kind,**opts))
        return len(attrs)-1
    geometry=[]
    for mesh in meshes:
        points,faces,colors=[],[],[]
        for shade,(v,f) in mesh.items():
            faces.extend(np.array(f)+len(points))
            points.extend(v)
            colors.extend([[round(255*(c/255)**2.2) for c in shade]+[255]]*len(v))
        pos=np.array(points,dtype="<f4")
        idx=np.array(faces)
        a,b,c=pos[idx].transpose(1,0,2)
        n=np.cross(b-a,c-a)
        assert np.linalg.norm(n,axis=1).min()>0 and np.sum(a*n)>0
        normals=np.zeros_like(pos)
        for col in idx.T:
            np.add.at(normals,col,n)
        normals/=np.linalg.norm(normals,axis=1)[:,None]
        assert np.isfinite(normals).all()
        print(len(idx),"triangles",pos.min(0),pos.max(0))
        attributes=dict(POSITION=attr(pos,"<f4","VEC3",min=pos.min(0).tolist(),max=pos.max(0).tolist()),
             NORMAL=attr(normals,"<f4","VEC3"),COLOR_0=attr(colors,"u1","VEC4",normalized=True))
        prim=dict(attributes=attributes,indices=attr(idx.flatten(),"<u4","SCALAR"),material=0)
        geometry.append(dict(primitives=[prim]))
    material=dict(pbrMetallicRoughness=dict(metallicFactor=.11,roughnessFactor=.63))
    doc=dict(asset=dict(version="2.0"),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],
             meshes=geometry,nodes=nodes,materials=[material],accessors=attrs,
             bufferViews=views,buffers=[dict(byteLength=len(buf))])
    head=json.dumps(doc,separators=(",",":")).encode()
    head+=b" "*(-len(head)%4)
    return (struct.pack("<4sIII4s",b"glTF",2,28+len(head)+len(buf),len(head),b"JSON")
            +head+struct.pack("<I4s",len(buf),b"BIN\0")+buf)


def coach(cab):
    p=batch()
    loft(p,SILVER,(0,0,0),[(.58,1.23,9.72),(.88,1.42,9.81),(3.29,1.42,9.81),
         (3.61,1.36,9.72),(3.77,1.16,9.6)],36,.13)
    box(p,DARK,(0,0,.56),(2.24,16,.49))
    for y in (-6.71,6.71):
        box(p,SHADOW,(0,y,3.845),(1.88,3.79,.23))
        for j in range(-4,5):
            box(p,SILVER,(0,y+j*.34,3.97),(1.78,.16,.04))
        for j in (-1,1):
            rod(p,DARK,(-1.11,y+j*1.11,.37),(1.11,y+j*1.11,.37),.37,12)
    for s in (-1,1):
        box(p,GOLD,(s*1.426,0,1.666),(.036,18.65,.32))
        box(p,GOLD,(s*1.425,0,3.126),(.03,18.62,.11))
        box(p,GLASS,(s*1.421,0,2.452),(.035,18.63,1.205))
        for j in (-7,-2.3,2.3,7):
            box(p,DARK,(s*1.454,j,2.17),(.036,1.75,2.31))
            for k in (-1,1):
                y=j+k*.417
                box(p,SILVER,(s*1.479,y,2.17),(.025,.795,2.23))
                box(p,GLASS,(s*1.501,y,2.44),(.025,.619,1.107))
                box(p,GOLD,(s*1.501,y,1.664),(.024,.793,.32))
        for j in (-8.4,-4.6,0,4.6,8.4):
            box(p,DARK,(s*1.446,j,2.452),(.022,.104,1.205))
            box(p,(93,120,132),(s*1.446,j+.23,2.94),(.022,.336,.043))
    box(p,DARK,(0,-9.86,2.09),(2.16,.38,2.89))
    if cab:
        box(p,GOLD,(0,9.64,2.04),(2.585,.64,2.716))
        box(p,GLASS,(0,9.965,2.538),(2.34,.072,1.363))
        box(p,DARK,(0,9.97,1.364),(2.462,.12,.465))
        box(p,GOLD,(0,10.011,3.03),(.88,.034,.095))
        for s in (-1,1):
            box(p,LIGHT,(s*.874,10.04,1.394),(.412,.04,.164))
            rod(p,DARK,(s*.9,10.041,1.961),(s*.21,10.041,2.477),.024,6)
    else:
        box(p,DARK,(0,9.86,2.09),(2.16,.38,2.89))
    return p


def paths(data):
    tracks=[g for r,g in rows("segment") if g.length>2000 and r["class"]=="subway"
            and (r.get("names") or {}).get("primary","").startswith("Yellow Line")]
    assert len(tracks)==2
    tracks.sort(key=lambda t:t.coords[0][0])
    assert tracks[0].coords[0][0]==-2048 and tracks[1].coords[0][1]==-2048
    def ground(x,y):
        return float(map_coordinates(np.array(data["ground"]),[[(y+2048)/32],[(x+2048)/32]],order=1,mode="nearest")[0])
    t=np.linspace(0,1,353)
    lines=np.array([[g.interpolate(u,normalized=True).coords[0] for u in (t if i==0 else 1-t)] for i,g in enumerate(tracks)])
    center=lines.mean(axis=0)
    z=gaussian_filter1d([ground(*p) for p in center],12)+17
    lines=np.dstack((lines,np.tile(z,(2,1)))).round(3)
    center=lines.mean(axis=0)
    buildings=[geo.Polygon(b["ring"]) for b in data["buildings"]]
    forbidden=geo.STRtree(buildings+[geo.LineString(r["line"]).buffer(r["width"]/2) for r in data["roads"]])
    stations=[]
    for polygon in buildings:
        if polygon.area>3000 and all(polygon.intersects(track) for track in tracks):
            j=np.linalg.norm(center[:,:2]-np.array(polygon.centroid.coords[0]),axis=1).argmin()
            x,y,h=center[j]
            dx,dy,_=center[j+6]-center[j-6]
            stations.append([x,y,h,atan2(-dx,dy)])
    assert len(stations)==2
    stations.sort()
    # Level the railheads over each straight station footprint. Blend the
    # approach gradients to the terrain profile over the next 100 metres.
    for a,b,h,_ in stations:
        distance=np.linalg.norm(center[:,:2]-[a,b],axis=1)
        blend=np.clip((distance-80)/100,0,1)
        z=h+(z-h)*blend**2*(3-2*blend)
    lines[:,:,2]=z.round(3)
    center=lines.mean(axis=0)
    piers=[]
    last=-5
    for j in range(2,len(center)-1):
        x,y,h=center[j]
        if j-last<4 or any(hypot(a-x,b-y)<72 for a,b,*_ in stations):
            continue
        dx,dy,_=center[j+1]-center[j-1]
        for shift in (0,1,-1,2,-2,3,-3,4,-4,5,-5):
            a,b=x+shift*dy/hypot(dx,dy),y-shift*dx/hypot(dx,dy)
            if len(forbidden.query(geo.Point(a,b).buffer(1.1),predicate="intersects")):
                continue
            piers.append([a,b,ground(a,b)-.18,h-2.12])
            last=j
            break
    return dict(tracks=[lines[0].tolist(),lines[1,::-1].tolist()],stations=stations,piers=piers)


def girder(p,track,lo,hi,l,r,color):
    def edges(j):
        x,y,z=track[j]
        dx,dy,_=track[min(j+1,len(track)-1)]-track[max(0,j-1)]
        return [(x+a*dy/hypot(dx,dy),y-a*dx/hypot(dx,dy),z+h) for a,h in [(l,lo),(r,lo),(r,hi),(l,hi)]]
    a=edges(0)
    panel(p,color,a)
    for j in range(1,len(track)):
        b=edges(j)
        for k in range(4):
            panel(p,color,[a[k-1],b[k-1],b[k],a[k]])
        a=b
    panel(p,color,a[::-1])


def deck(layout):
    p=batch()
    lines=np.array(layout["tracks"])
    center=(lines[0]+lines[1,::-1])/2
    girder(p,center,-2.12,-.57,-3.25,3.25,CONCRETE)
    girder(p,center,-.62,-.197,-5.07,5.07,LIP)
    girder(p,center,-.20,-.15,-4.65,4.65,SHADOW)
    for s in (-1,1):
        girder(p,center,-.34,.83,s*4.84-.11,s*4.84+.11,CONCRETE)
        girder(p,center,.82,.91,s*4.84-.15,s*4.84+.15,LIP)
        for track in lines:
            girder(p,track,-.154,0,s*.718-.07,s*.718+.07,SILVER)
    for x,y,b,h in layout["piers"]:
        rod(p,CONCRETE,(x,y,b),(x,y,h-.62),.864,10)
        rod(p,LIP,(x,y,h-1.9),(x,y,h),.86,10,1.64)
        j=np.linalg.norm(center[:,:2]-[x,y],axis=1).argmin()
        cx,cy,_=center[j]
        box(p,CONCRETE,((cx+x)/2,(cy+y)/2,h-.36),(abs(cx-x)+2.3,abs(cy-y)+2.3,.94))
    for x,y,h,yaw in layout["stations"]:
        station=batch()
        box(station,CONCRETE,(0,0,-3.45),(17.4,137,4.75))
        for t in range(-56,57,14):
            box(station,SHADOW,(0,t,-6.58),(12,3,3.1))
        box(station,SHADOW,(0,0,-1.48),(18,142,.81))
        for s in (-1,1):
            box(station,LIP,(s*6.61,0,-.025),(4.73,140,2.1))
            box(station,GOLD,(s*4.51,0,1.051),(.31,139,.06))
            box(station,GLASS,(s*8.72,0,2.66),(.23,138,3.47))
            box(station,GOLD,(s*8.84,0,3.871),(.12,139,.55))
            for a in range(-66,67,6):
                box(station,LIP,(s*8.74,a,2.89),(.42,.4,4.9))
            for j in range(4):
                box(station,ROOF,(s*(j*2.14+1.32),0,6.81-.43*j),(2.76,145,.54))
            for a in range(-69,70,12):
                box(station,SILVER,(s*4.49,a,5.22),(9.12,.28,.32))
        for material,(v,f) in station.items():
            verts,faces=p[material]
            faces.extend(np.array(f)+len(verts))
            verts.extend((x+a*cos(yaw)-b*sin(yaw),y+a*sin(yaw)+b*cos(yaw),h+c) for a,b,c in v)
    return p


if __name__=="__main__":
    layout=paths(json.loads(OUTPUT.read_text()))
    print(layout["stations"],len(layout["piers"]))
    bridge=encode([deck(layout)],[dict(name="Yellow Line",mesh=0)])
    train=encode([coach(False),coach(True)],[dict(name=f"coach{i}",mesh=int(i in (0,5)),
          translation=[0,50-20*i,0]) for i in range(6)])
    (ROOT/"metro.json").write_text(json.dumps(layout,separators=(",",":")))
    (ROOT/"metro.glb").write_bytes(bridge)
    (ROOT/"metro-train.glb").write_bytes(train)
