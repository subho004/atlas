"""Join the hm08 lower neck to a collarbone panel in hips-space metres."""
import numpy as np
from garments import BODY


def cut(vertices, faces):
    # Work on the contiguous OBJ surface before UV islands split the nape.
    faces = [(g, face) for g, face in faces
             if all(vertices[i,2] >= .509 for i,_ in face)]
    edges = {(a,b) for g,p in faces if g == "body"
             for (a,_),(b,_) in zip(p,p[1:]+p[:1])}
    rim = {a:b for a,b in edges if (b,a) not in edges and vertices[a,2]<.55}
    loop = [min(rim)]
    for _ in range(len(rim)-1):
        loop.append(rim[loop[-1]])
    assert len(set(loop)) == len(rim) and rim[loop[-1]] == loop[0]
    return faces, loop


def fit_neck(part, vertices, faces, style):
    pivot = np.array([0,-.003,.528])
    xyz = vertices+pivot
    faces, edge = cut(xyz, faces)
    x,y,z = xyz[edge].T
    # The irregular cut can double back near the trapezius. Redistribute
    # samples around the contour without moving the jaw or ear attachments.
    theta = np.unwrap(np.arctan2(y+.01,x))
    padded = np.r_[theta[-1]-2*np.pi,theta,theta[0]+2*np.pi]
    theta = np.convolve(padded,[.25,.5,.25],mode="valid")
    assert np.diff(np.append(theta,theta[0]+2*np.pi)).min()>0
    c,s = np.cos(theta),np.sin(theta)
    size = {"runner":.92,"shopper":.94,"student":.91,"kurta":.93,
            "senior":1.04,"office":1.02}.get(style,1.)
    # Ease the two rows above the join into the nape. The uncut scan
    # flares out towards the shoulder blades below the base of the skull.
    nape = (xyz[:,1]<-.01) & (xyz[:,2]>=.509) & (xyz[:,2]<.57)
    radial = xyz[nape,:2]-[0,-.007]
    taper = np.clip((.57-xyz[nape,2])/.044,0,1)
    radius = np.linalg.norm(radial,axis=1)
    amount = taper*np.maximum(0,1-(.048*size)/radius)
    vertices[nape,:2] -= radial*amount[:,None]
    top = np.column_stack((.048*size*c,.047*size*s-.007,z))
    vertices[edge] = top-pivot
    points, triangles = part[BODY]
    points.extend(vertices[edge])
    # Width, front and back follow the sloping shirt opening. A paired
    # tendon descends from behind the jaw towards the sternal notch.
    for height,width,front,rear in [
        (.504,.048,.041,.053),(.484,.056,.050,.052),
        (.465,.084,.069,.056),(.452,.094,.080,.06),
        (.441,.101,.089,.063),(.431,.107,.097,.067),(.421,.113,.105,.07),
        (.405,.121,.114,.076),(.375,.13,.129,.084)]:
        x = width*c*(1+(size-1)*np.clip((height-.45)/.04,0,1))
        y = (front+rear)*.5*s+(front-rear)*.5
        throat = np.exp(-((height-.478)/.037)**2)
        tendon = np.exp(-((abs(x)-.025-.40*(height-.487))/.009)**2)
        hollow = np.exp(-(x/.013)**2-((height-.441)/.016)**2)
        clavicle = np.exp(-((height-.43-.15*abs(x))/.006)**2)
        y += np.maximum(s,0)**2*(.003*throat*tendon+.003*clavicle-.004*hollow)
        row = len(points)
        points.extend(np.column_stack((x,y,np.full_like(x,height)))-pivot)
        n = len(edge)
        for i in range(n):
            a,b = row+i,row+(i+1)%n
            triangles.extend([(a,b,b-n),(a,b-n,a-n)])
    return faces
