"""Branching habits for inferred street planting. Distances are in metres."""
from math import sin, cos, pi, tau, hypot
from random import Random
from pathlib import Path
import json

from rooftops import bands

FORMS = json.loads(Path(__file__).with_name("tree-forms.json").read_text())


def profile(x, y):
    # Use the same rounded centimetres as trees.json and botanical.ts.
    key = abs(round(round(x, 2)*100)*73856093 + round(round(y, 2)*100)*19349663)
    return FORMS[(key // 997) % len(FORMS)], (key % 997)*tau/997


def mix(a, b, t):
    return tuple(u+(v-u)*t for u,v in zip(a,b))


def offset(p, angle, reach, rise):
    return p[0]+reach*cos(angle), p[1]+reach*sin(angle), p[2]+rise


def stem(mesh, knots, radii, n, bark, phase):
    """Taper a tube through shared, tangent-aligned rings. A zero radius ends in a point."""
    pts, faces, shade = [], [], []
    for i, (knot, radius) in enumerate(zip(knots, radii)):
        start = len(pts)
        if radius == 0:
            faces.extend(k for j in range(n) for k in (start-n+j,start-n+(j+1)%n,start))
            pts.append(knot)
            shade.append(.66)
            break
        # Keep the thinnest twig rings distinct after centimetre quantisation.
        radius = max(.012,radius)
        a,b = knots[max(i-1,0)],knots[min(i+1,len(knots)-1)]
        dx,dy,dz = (v-u for u,v in zip(a,b))
        length = hypot(dx,dy,dz)
        # Project a reference direction off the tangent. The projected
        # direction is continuous even as an upright shoot changes azimuth.
        tx,ty,tz = dx/length,dy/length,dz/length
        cx,cy = cos(phase),sin(phase)
        q=(tx*cx+ty*cy)/(1+tz)
        ux,uy,uz = cx-q*tx,cy-q*ty,-q*(1+tz)
        vx,vy,vz = ty*uz-tz*uy,tz*ux-tx*uz,tx*uy-ty*ux
        for j in range(n):
            angle = tau*j/n
            r=radius*(1+.105*sin(phase+3*angle))
            u,v = r*cos(angle),r*sin(angle)
            pts.append((knot[0]+u*ux+v*vx,knot[1]+u*uy+v*vy,knot[2]+u*uz+v*vz))
            shade.append((.62 if n>4 and i==0 else 1)*(.89+.12*sin(phase+angle*2)))
        if i:
            faces.extend(start-n+k for k in bands(n))
    if radii[-1]:
        top = len(pts)-n
        faces.extend(k for j in range(1,n-1) for k in (top,top+j,top+j+1))
    mesh.add(pts,bark,faces,ao=shade)


def cluster(mesh, tip, width, depth, color, angle, rng):
    """An independently tilted volume for each terminal spray."""
    pts, faces, shade = [], [], []
    n = 4
    for i in range(n):
        theta = angle+tau*i/n
        pts.append(offset(tip,theta,width*rng.uniform(.82,1.16),depth*rng.uniform(-.33,.33)))
        shade.append(rng.uniform(.69,1.18))
        j=(i+1)%n
        faces.extend((j,i,n,i,j,n+1))
    pts.extend([offset(tip,angle,-.08*width,-depth),offset(tip,angle,.14*width,depth)])
    mesh.add(pts,color,faces,ao=shade+[.38,1.34])


def arm(mesh, detail, start, end, angle, radius, width, depth, bark, rng, arch, leader, primary):
    """A permanent elbow carries the crown. Finer junctions stream with detail."""
    side = angle + rng.choice([-1,1])*pi/2
    rise = end[2]-start[2]
    bend = offset(mix(start,end,rng.uniform(.37,.56)),side,rng.uniform(.11,.33)*width,
                  rise*(arch + rng.uniform(-.11,.11)))
    if primary:
        # Round the exposed lower limb at the first bifurcation. The new
        # fork is also the attachment point for the adjacent crown.
        shoulder = mix(bend,start,.26)
        bend = mix(bend,end,.21)
        stem(mesh,[start,shoulder,bend,end],[radius,radius*.78,radius*.55,0],3,bark,angle)
    elif leader:
        stem(mesh,[start,bend,end],[radius,radius*.59,0],3,bark,angle)
    else:
        # Nearby lobes bifurcate above the trunk, sharing the parent's
        # existing elbow. Their visible secondary forks follow the same axis.
        radius *= .63
        stem(mesh,[start,end],[radius,0],3,bark,angle)
        bend = mix(start,end,.42)
    twig = offset(end,side,.79*width,-.13*depth)
    if rng.random()<.56:
        # A second fork bends out into a neighbouring gap in the crown.
        split = offset(mix(bend,twig,.59),angle,-.22*width,.15*depth)
        stem(detail,[bend,split,twig],[radius*.5,radius*.28,0],3,bark,side)
        stem(detail,[split,offset(end,angle,-.48*width,.24*depth)],[radius*.23,0],3,bark,angle)
    else:
        stem(detail,[bend,twig],[radius*.45,0],3,bark,angle)
    spur = offset(end,side,-.67*width,.07*depth)
    if leader:
        stem(detail,[mix(bend,end,.47),spur],[radius*.34,0],3,bark,angle)
    return bend


def trunk(mesh, detail, base, heading, radius, lean, fork, height, bark, rng):
    first = offset(base,heading,lean*.45,fork)
    last = offset(first,heading+1.21,rng.uniform(-.21,.21),height*.125)
    foot = offset(base,heading,.015,-.13)
    collar = offset(base,heading,lean*.08,radius*1.68)
    stem(mesh,[foot,first,last],[radius*1.15,radius*.85,radius*.57],5,bark,heading)
    if radius>.14:
        for i in range(3):
            a = heading+i*tau/3+rng.uniform(-.32,.32)
            root = offset(base,a,radius*rng.uniform(2.6,3.9),-.065)
            stem(detail,[collar,root],[radius*.92,0],3,bark,a)
    return first,last


def tree(mesh, detail, p, elevation):
    x,y = p.x,p.y
    rng = Random(f"{x:.2f}/{y:.2f}")
    h = rng.uniform(5.2,10)
    r = rng.uniform(.26,.44)*h
    form,heading = profile(x,y)
    base = x,y,elevation(x,y)
    radius = min(.219, (.066+.012*h)*form["girth"]*rng.uniform(.84,1.06))
    fork = h*form["fork"]*rng.uniform(.82,1.04)
    lean = .086*h*sin(heading*3.0)
    # Zero green encodes bark. The renderer supplies ridges and weathering.
    bark = (rng.randint(89,113),0,rng.randint(53,82))
    first,last = trunk(mesh,detail,base,heading,radius,lean,fork,h,bark,rng)
    spread = .97+.105*cos(heading*7)
    elbows = []
    for i,(azimuth,reach,level,width,depth) in enumerate(form["lobes"]):
        angle = heading+azimuth+.19*sin(heading*5+i)
        tip = offset(base,angle,r*reach*spread,h*level)
        tip = offset(tip,heading,lean*.68,.037*h*cos(heading*4+i*2))
        w = width*r*spread
        d = depth*h
        cluster(mesh,tip,w,d,form["color"],angle,rng)
        leader = i==0 or i==2 or i==len(form["lobes"])-1
        if leader:
            origin = first if i==0 else last
        else:
            origin = min(elbows,key=lambda e:hypot(tip[0]-e[0],tip[1]-e[1],tip[2]-e[2]))
        bend = arm(mesh,detail,origin,tip,angle,radius*rng.uniform(.52,.76),
                   w,d,bark,rng,form["arch"],leader,i==0)
        if leader:
            elbows.append(bend)
