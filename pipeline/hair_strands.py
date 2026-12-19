"""Fitted hair-card opacity and flyaways in head-local metres."""
import subprocess
import numpy as np

LOCKS, WISP = 12, 13


def crown(points, tied):
    """The crown and free ends use disjoint parts of the same signed key."""
    x,y,z = np.asarray(points).T
    height = np.clip((z-.132)/.105,0,1)
    lift = height*height*(3-2*height)
    fall = np.clip((.071-z)/.25,0,1)*np.clip((-y-.085)/.045,0,1) if tied else 0
    return np.column_stack((lift-fall*fall*(3-2*fall),lift*np.clip(x/.085,-1,1)))


def diffuse(pack, prefix):
    [file] = [f for f in pack.namelist() if f.startswith(prefix) and "diffuse" in f and f.endswith(".png")]
    return pack.read(file)


def hair_filter(hair):
    # Recover strand contrast in the very dark curl and plait textures
    # before JPEG quantisation. The red channel holds the strand mask.
    channels = {"afro01":"ra=1.6:gr=2", "braid01":"ra=1:gg=2"}.get(hair,"ra=1")
    return f"scale=384:384,format=rgba,colorchannelmixer=rr=0:{channels},format=rgb24"


def roots(part, coords, pack, hair, samples):
    """Intersect longitudinal sections with opaque portions of the hair cards."""
    raw = subprocess.check_output(["ffmpeg","-v","error","-i","pipe:0","-vf",
        hair_filter(hair)+",extractplanes=r","-pix_fmt","gray","-f","rawvideo","pipe:1"],
        input=diffuse(pack, f"hair/{hair}/"))
    opacity = np.frombuffer(raw, "u1").reshape(384,384)
    points, tris = part[LOCKS]
    # Interpolate both position and crown coefficients on the same triangle.
    # Computing the nonlinear falloff again at the root detaches swept strands.
    coords["cards"] = crown(points,hair in ("braid01","ponytail01"))
    vertices = np.column_stack((points,coords["cards"],coords[LOCKS]))
    f = np.array(tris)
    edges = np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
    a,b = vertices[edges].transpose(1,0,2)
    centres = np.tile(vertices[f].mean(axis=1),(3,1))
    for x in samples:
        mask=(a[:,0]<=x)&(b[:,0]>x)
        lo,delta=a[mask],b[mask]-a[mask]
        path=lo+delta*((x-lo[:,0])/delta[:,0])[:,None]
        # Move just inside the triangle, then sample its interpolated UV.
        path=.86*path+.14*centres[mask]
        u,v=np.clip((path[:,5:]-[.5,0])*[768,384],0,383).astype(int).T
        yield x,path[opacity[v,u]>196,:5]


def wisps(part,coords,style,pack,hair,seed):
    """Root tapered ribbons on the fringe, temples and crown."""
    rng = np.random.default_rng(seed)
    v,triangles = part[WISP]
    uv = coords[WISP] = []
    keys = coords["roots"] = []

    def ribbon(root,drift,curve,width,normal=(0,1,0)):
        start = len(v)
        side = np.cross(drift, normal)
        side *= width/np.linalg.norm(side)
        tone = rng.uniform(.055,.47)+(.5 if normal[1]==0 else 0)
        for i,t in enumerate([0,.46,1]):
            center = root[:3]+t*drift+4*t*(1-t)*curve
            for sign in (-1,1):
                v.append(center+side*sign*(1-.94*t))
                uv.append((tone,t))
                keys.append(root[3:])
            if i:
                j=start+2*i
                triangles.extend([(j-2,j-1,j),(j,j-1,j+1)])

    samples=np.linspace(-.09,.09,155)+rng.uniform(-.00048,.00048,155)
    for x,path in roots(part,coords,pack,hair,samples):
        cut=.095-.04*(x/.07)**2
        front=path[(path[:,1]>cut)&(path[:,2]>.149)]
        if len(front):
            p=front[front[:,2].argmin()]
            # A short, irregular fringe follows the natural part, with
            # longer swept strands near the temples and space above the eyes.
            length=min(p[2]-.146,rng.uniform(.003,.008)+.0007*abs(x/.07))
            sweep=.54*np.sin(x*60+.6)+rng.uniform(-.38,.38)
            drift=np.array([sweep,.26,-1.])*length
            ribbon(p,drift,np.array([.0006,.0018,.0]),rng.uniform(.00024,.00052))
            # A finer adjacent fibre diverges from the same rooted lock.
            if rng.random()<.65:
                offset=np.array([np.sign(x)*.0019,.0016,.0012])
                ribbon(p,drift*.78+offset,np.array([-.0006,.0016,0]),.00022)
        if abs(x)>.067:
            side=path[(path[:,1]>.0)&(path[:,2]<.159)&(abs(path[:,0])>.065)]
            if len(side):
                p=side[side[:,1].argmax()]
                length=rng.uniform(.008,.020)
                s=np.sign(x)
                ribbon(p,np.array([s*.001,-.3*length,-length]),
                       np.array([s*.003,.002,.0]),.00062,(s,0,0))
        if len(path) and rng.random()<.4:
            p=path[path[:,2].argmax()]
            rise=rng.uniform(.001,.0039)
            length=rng.uniform(.008,.021)
            back=style in ("runner","senior","delivery")
            drift=np.array([.18,-1.,-.17] if back else [1.,-.21,-1.6*x/.09])
            ribbon(p,drift*length,np.array([0,.003,rise]),rng.uniform(.00028,.00067),(0,0,1))
