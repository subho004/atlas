"""Low-cost inferred planting on mapped park land and clear verges."""
from math import cos, sin, hypot
from random import Random

import shapely as geo
import numpy as np
from arbor import cluster, stem


def planting(tile,ground,data,x,y):
    rng=Random(f"{x}:{y}")
    sites=[]
    for width,line,_ in data["roads"]:
        if width<5:
            continue
        for (a,b),(u,v) in zip(line,line[1:]):
            length=hypot(u-a,v-b)
            if length<18:
                continue
            dx,dy=(u-a)/length,(v-b)/length
            for i in range(0,int(length)-12,32):
                t=i+rng.uniform(7,12)
                off=rng.choice((-1,1))*(width*.5+2)
                sites.append((a+t*dx+dy*off,b+t*dy-dx*off))
    for ring in data['green']:
        poly=geo.Polygon(ring)
        w,s,e,n=poly.bounds
        if not poly.is_valid or poly.area<500:
            continue
        geo.prepare(poly)
        for _ in range(min(900,int((e-w)*(n-s)/180))):
            u,v=rng.uniform(w,e),rng.uniform(s,n)
            if geo.contains_xy(poly,u,v):
                sites.append((u,v))
    for kind,ring in data.get('fields',[]):
        if kind!='orchard':
            continue
        poly=geo.Polygon(ring)
        if not poly.is_valid:
            continue
        geo.prepare(poly)
        w,s,e,n=poly.bounds
        stride=max(10,int(((e-w)*(n-s)/1200)**.5))
        for u in range(int(w)+4,int(e),stride):
            for v in range(int(s)+4,int(n),stride):
                if geo.contains_xy(poly,u,v):
                    sites.append((u+rng.uniform(-1,1),v+rng.uniform(-1,1)))
    if not sites:
        return []
    rng.shuffle(sites)
    sites=sites[:2300]
    pts=geo.points(sites)
    fixed=geo.STRtree([geo.Polygon(r) for _,r in data['buildings']]+[geo.Polygon(r) for r in data['water']])
    roads=geo.STRtree([geo.LineString(line) for _,line,_ in data['roads']])
    blocked=set(fixed.query(pts,predicate="dwithin",distance=1.4)[0])
    idx,edges=roads.query(pts,predicate="dwithin",distance=7)
    if len(idx):
        widths=np.array([w*.5+.7 for w,*_ in data['roads']])
        blocked.update(idx[geo.distance(pts[idx],roads.geometries[edges])<widths[edges]])
    seen=set()
    trunks=[]
    for i,(u,v) in enumerate(sites):
        key=round(u/6),round(v/6)
        if i in blocked or key in seen or min(u-x,v-y,x+2048-u,y+2048-v)<1:
            continue
        seen.add(key)
        trunks.append([round(u,2),round(v,2)])
        z=ground(u,v)
        h=rng.uniform(5,12)
        stem(tile.plain,[(u,v,z-.2),(u+.2,v,z+h*.75)],[.21,.11],4,(91,0,47),u)
        color=rng.choice([(75,111,52),(57,91,56),(107,131,63),(82,120,73)])
        for j in range(4):
            a=u+2.1*j
            r=h*.16 if j else 0
            cluster(tile.plain,(u+r*cos(a),v+r*sin(a),z+h*(.9 if j else 1.07)),
                    h*rng.uniform(.21,.34),h*.29,color,a,rng)
    return trunks
