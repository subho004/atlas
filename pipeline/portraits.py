"""Fit CC0 MakeHuman hm08 hair, eyes and face textures to the local rig."""
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np

from walker import SOURCE_SHA
from face_targets import sculpt
from neckline import fit_neck

PACK_SHA = "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107"
FACE, EYE, LOCKS, WISP = 10, 11, 12, 13
# Source material, hairstyle, cheek width, lower jaw width, chin length
LOOKS = {
    "office": ("middleage_asian_male", "short02", 1.02, 1.12, 1.03),
    "casual": ("young_asian_male", "afro01", 1.05, 1.14, .97),
    "senior": ("old_asian_male", "short04", 1.01, 1.08, 1.04),
    "delivery": ("young_caucasian_male2", "short01", .99, 1.12, .99),
    "shopper": ("middleage_asian_female", "bob02", 1.02, 1.03, .95),
    "kurta": ("young_asian_female", "braid01", 1, .98, .97),
    "student": ("young_caucasian_female2", "short03", .97, 1, .94),
    "runner": ("young_asian_female", "ponytail01", 1.01, 1.03, 1.0),
}

# Median encoded brightness of the opaque strands after the atlas transform.
HAIR_BIAS = {"short01": 28, "short02": 61, "short03": 47, "short04": 36,
             "afro01": 29, "bob02": 147, "braid01": 23, "ponytail01": 56}


def surface(source, groups=None):
    vertices, uv, polygons = [], [], []
    group = None
    for row in source.decode().splitlines():
        fields = row.split()
        if not fields:
            continue
        if fields[0] == "v":
            vertices.append(list(map(float, fields[1:4])))
        elif fields[0] == "vt":
            uv.append(list(map(float, fields[1:3])))
        elif fields[0] == "g":
            group = fields[1]
        elif fields[0] == "f" and (groups is None or group in groups):
            face = [tuple(int(n)-1 for n in item.split("/")[:2]) for item in fields[1:]]
            polygons.append((group,face))
    return np.array(vertices), np.array(uv), polygons


def head_mesh(source):
    if sha256(source).hexdigest() != SOURCE_SHA:
        raise ValueError("Expected pinned hm08 base.obj")
    vertices, uv, polygons = surface(source, {"body","helper-l-eye","helper-r-eye"})
    head = [(g,p) for g,p in polygons if all(vertices[i,1] >= 5.12 and abs(vertices[i,0]) < 1.06 for i,_ in p)]
    return vertices, uv, head


def hairstyle(pack, name, base):
    prefix = f"hair/{name}/{name}"
    _, uv, faces = surface(pack.read(prefix+".obj"))
    scale = np.ones(3)
    weights = []
    for line in pack.read(prefix+".mhclo").decode().splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0].endswith("_scale"):
            k = "xyz".index(fields[0][0])
            i, j = map(int, fields[1:3])
            scale[k] = abs(base[i,k]-base[j,k])/float(fields[3])
        if fields[0].isdigit():
            weights.append(list(map(float, fields)))
    w = np.array(weights)
    points = (base[w[:,:3].astype(int)] * w[:,3:6,None]).sum(1) + w[:,6:]*scale
    # Prevent scalp breaks when the top layers separate at oblique angles.
    origin = np.array([0,7.45,.48])
    points += (points-origin)*[.015,.026,.013]
    return points, uv, faces


def coordinates(base, style):
    _,_,width,jaw,length = LOOKS[style]
    x,y,z = (base-[0,5.9,.16]).T * .105
    lower = np.clip((.14-y)/.09,0,1)
    front = np.clip((z-.045)/.065,0,1)
    # Apply the same continuous warp to the sockets, eyes and hair attachments.
    x = -x*(width+(jaw-width)*lower*front)
    y = .145+(y-.145)*(.94+(length-1)*lower*front)
    # Keep the neck continuous with the jaw, then bury the clavicle inside
    # the shirt. The lower rings are weighted to the torso rather than the head.
    collar = np.clip((.026-y)/.046,0,1)
    y -= .023 * collar + collar*np.maximum(0,abs(x)-.05)*.6
    neck = 1 - (.13 if style in ("shopper","kurta","student","runner") else .04)*collar
    width = .044 if style in ("shopper","kurta","student","runner") else .051
    nape = np.clip((.027-y)/.052,0,1)
    tapered = width + .014*np.tanh(np.maximum(abs(x)*neck-width,0)/.03)
    x = np.sign(x)*np.minimum(abs(x)*neck, tapered+.044*(1-nape))
    # Recess the head over the shoulders, keeping the base in the collar.
    # A smooth load on the upper neck avoids a hard step on a head turn.
    load = np.clip((y+.03)/.066,0,1)
    load = load*load*(3-2*load)
    throat = np.exp(-((y-.003)/.031)**2)
    return np.column_stack((x*(1-.085*throat),(z-.008)*neck-.011*load,y-.015*load))


def fit_hair(vertices, base, style):
    """Leave room for the fringe over the brow and the tied ends over the back."""
    x,y,z = vertices.T
    # The facial taper at the jaw would flatten hair outside the cheeks.
    spread = -base[:,0]*.105*LOOKS[style][2]
    x += (spread-x)*np.clip((abs(spread)-.075)/.024,0,1)*.68
    if style in ("shopper","student","kurta"):
        sweep = np.clip((y-.072)/.052,0,1)*np.clip((.246-z)/.085,0,1)
        angle = .54*sweep*np.clip((x+.053)/.047,0,1)
        x[:],y[:] = x*np.cos(angle)+(y-.043)*np.sin(angle), .043+(y-.043)*np.cos(angle)-x*np.sin(angle)
        z += sweep*.026
        y -= sweep*.008
    if style=="shopper":
        # Break the uniform hem of the bob into longer, wavy cheek pieces.
        lower = np.clip((.183-z)/.133,0,1)
        x += lower*.008*np.sin(64*z+33*y)
        z -= lower*(.017+.009*np.sin(72*y+18*x))
    if style=="kurta":
        tie = np.clip((.057-z)/.132,0,1)
        y -= .071*tie
        x += .038*tie
        z += .26*np.maximum(0,-z)
    if style=="runner":
        ends = np.clip((.149-z)/.251,0,1)*np.clip((-y-.044)/.033,0,1)
        y -= .058*ends
        z += .059*ends


def append(part, coords, src, style, motion=None):
    base, uv, faces = src
    vertices = coordinates(base, style)
    hair = motion is None
    if not hair:
        faces = fit_neck(part,vertices,faces,style)
    else:
        fit_hair(vertices,base,style)
        if style=="student":
            vertices[:,0] *= -1
            faces = [(g,p[::-1]) for g,p in faces]
    lookup = {}
    for group, face in faces:
        tag = LOCKS if hair else FACE if group=="body" else EYE
        points, triangles = part[tag]
        ids = []
        for i,j in face:
            key = (tag,i,j)
            if key not in lookup:
                x,y,z = vertices[i]
                u,v = uv[j]
                if tag==FACE:
                    # Disconnected mouth and ear islands lie outside the facial crop.
                    st = ((u-.6875)/.625, (.640625-v)/.3125)
                    if not (.001<st[0]<.499 and .001<st[1]<.999):
                        st = (.465,.25)
                elif tag==EYE:
                    width = LOOKS[style][2]
                    st = (.5+(x/width-np.copysign(.032,x))/.04, .5+(z-.13)/.04)
                else:
                    st = (.5+.5*u, 1-v)
                lookup[key] = len(points)
                points.append((x,y,z))
                coords.setdefault(tag,[]).append(st)
                if tag==FACE:
                    coords.setdefault("movement",[]).append(motion[i])
            ids.append(lookup[key])
        for k in range(1,len(ids)-1):
            triangles.append((ids[0],ids[k],ids[k+1]))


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
    vertices = np.column_stack((points,coords[LOCKS]))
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
        u,v=np.clip((path[:,3:]-[.5,0])*[768,384],0,383).astype(int).T
        yield x,path[opacity[v,u]>168,:3]


def wisps(part,coords,style,pack):
    """Root tapered ribbons on the fringe, temples and crown."""
    rng = np.random.default_rng(list(LOOKS).index(style))
    v,triangles = part[WISP]
    uv = coords[WISP] = []

    def ribbon(root,drift,curve,width,normal=(0,1,0)):
        start = len(v)
        side = np.cross(drift, normal)
        side *= width/np.linalg.norm(side)
        tone = rng.uniform(.055,.47)+(.5 if normal[1]==0 else 0)
        for i,t in enumerate([0,.32,.68,1]):
            center = root+t*drift+4*t*(1-t)*curve
            for sign in (-1,1):
                v.append(center+side*sign*(1-.94*t))
                uv.append((tone,t))
            if i:
                j=start+2*i
                triangles.extend([(j-2,j-1,j),(j,j-1,j+1)])

    samples=np.linspace(-.09,.09,142)+rng.uniform(-.00055,.00055,142)
    for x,path in roots(part,coords,pack,LOOKS[style][1],samples):
        cut=.095-.04*(x/.07)**2
        front=path[(path[:,1]>cut)&(path[:,2]>.149)]
        if len(front):
            p=front[front[:,2].argmin()]
            # A short, irregular fringe follows the natural part, with
            # longer swept strands near the temples and space above the eyes.
            length=min(p[2]-.146,rng.uniform(.0025,.0089)+.0007*abs(x/.07))
            sweep=.54*np.sin(x*60+.6)+rng.uniform(-.38,.38)
            drift=np.array([sweep,.14,-1.])*length
            ribbon(p,drift,np.array([.0006,.0018,.0]),rng.uniform(.00036,.00081))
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


def portrait(mesh, style, pack, shapes):
    from collections import defaultdict
    part = defaultdict(lambda:([],[]))
    coords = {}
    head = sculpt(mesh[0], shapes, style)
    lids = shapes["left"]+shapes["right"]
    motion = np.column_stack((lids[:,1], lids[:,2], shapes["smile"][:,1], shapes["fold"][:,2]))
    append(part,coords,(head,*mesh[1:]),style,motion)
    append(part,coords,hairstyle(pack, LOOKS[style][1], head),style)
    wisps(part, coords, style, pack)
    return part, coords


def atlas(pack, style, destination):
    """Pack the head crop and hair mask/shading into one mipmapped glTF image."""
    skin, hair = LOOKS[style][:2]
    with TemporaryDirectory() as temp:
        paths = []
        for folder,key in [("skins",skin), ("hair",hair)]:
            path = Path(temp)/(folder+".png")
            path.write_bytes(diffuse(pack, f"{folder}/{key}/"))
            paths.extend(["-i", str(path)])
        subprocess.run(["ffmpeg","-v","error","-y",*paths,"-filter_complex",
            "[0:v]crop=iw*.3125:ih*.3125:iw*.6875:ih*.359375,scale=384:384,format=rgb24[f];"
            f"[1:v]{hair_filter(hair)}[h];"
            "[f][h]hstack,format=yuvj444p", "-q:v","2", str(destination)], check=True)


def assets(path):
    with open(path, "rb") as stream:
        digest = sha256()
        for block in iter(lambda: stream.read(1<<20), b""):
            digest.update(block)
    if digest.hexdigest()!=PACK_SHA:
        raise ValueError("Expected pinned MakeHuman CC0 system pack")
    return ZipFile(path)
