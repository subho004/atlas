"""Fit CC0 MakeHuman hm08 hair, eyes and face textures to the local rig."""
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np

from walker import SOURCE_SHA
from face_targets import sculpt

PACK_SHA = "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107"
FACE, EYE, LOCKS, WISP = 10, 11, 12, 13
# Source material, hairstyle, cheek width, lower jaw width, chin length
LOOKS = {
    "office": ("middleage_asian_male", "short02", 1.02, 1.12, 1.03),
    "casual": ("young_asian_male", "short04", 1.05, 1.14, .97),
    "senior": ("old_asian_male", "short04", 1.01, 1.08, 1.04),
    "delivery": ("young_caucasian_male2", "short01", .99, 1.12, .99),
    "shopper": ("middleage_asian_female", "bob02", 1.02, 1.03, .95),
    "kurta": ("young_asian_female", "ponytail01", 1, .98, .97),
    "student": ("young_caucasian_female2", "bob02", .97, 1, .94),
    "runner": ("young_asian_female", "ponytail01", 1.01, 1.03, 1.0),
}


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


def append(part, coords, src, style, motion=None):
    base, uv, faces = src
    vertices = coordinates(base, style)
    hair = motion is None
    if hair and style in ("shopper","student"):
        # Sweep the fringe away from the nearer eye.
        x,y,z = vertices.T
        sweep = np.clip((y-.085)/.044,0,1)*np.clip((.24-z)/.075,0,1)
        angle=.52*sweep*np.clip((x+.048)/.036,0,1)
        # Rotate around the skull instead of pulling the fringe through it.
        x[:],y[:] = x*np.cos(angle)+(y-.049)*np.sin(angle), .049+(y-.049)*np.cos(angle)-x*np.sin(angle)
        z += sweep*.019
        if style=="student":
            x *= -1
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


def wisps(part,coords,style):
    """Root tapered ribbons on the actual fringe and crown of each fitted hairstyle."""
    points, tris = part[LOCKS]
    vertices = np.array(points)
    # Longitudinal sections catch the silhouette even between sparse vertices.
    f = np.array(tris)
    edges = np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
    a,b = vertices[edges].transpose(1,0,2)
    centres = np.tile(vertices[f].mean(axis=1),(3,1))
    rng = np.random.default_rng(list(LOOKS).index(style))
    v,triangles = part[WISP]
    uv = coords[WISP] = []

    def ribbon(root,drift,curve,width,crown=False):
        start = len(v)
        side = np.cross(drift, [0,1,0])
        side *= width/np.linalg.norm(side)
        tone = rng.uniform(.055,.47)+(.5 if crown else 0)
        for i,t in enumerate([0,.32,.68,1]):
            center = root+t*drift+4*t*(1-t)*curve
            for sign in (-1,1):
                v.append(center+side*sign*(1-.94*t))
                uv.append((tone,t))
            if i:
                j=start+2*i
                triangles.extend([(j-2,j-1,j),(j,j-1,j+1)])

    for x in np.linspace(-.071,.071,96)+rng.uniform(-.00055,.00055,96):
        mask=(a[:,0]<=x)&(b[:,0]>x)
        lo,delta=a[mask],b[mask]-a[mask]
        path=lo+delta*((x-lo[:,0])/delta[:,0])[:,None]
        cut=.095-.04*(x/.07)**2
        front=path[(path[:,1]>cut)&(path[:,2]>.139)]
        if len(front):
            p=front[front[:,2].argmin()]
            # A short, irregular fringe follows the natural part, with
            # longer swept strands near the temples and space above the eyes.
            length=min(p[2]-.145,rng.uniform(.0025,.0069)+.0007*abs(x/.07))
            if length>.001:
                sweep=.54*np.sin(x*60+.6)+rng.uniform(-.38,.38)
                drift=np.array([sweep,.28,-1.])*length
                root=p+[-.003*sweep,-.002,.003]
                ribbon(root,drift,np.array([.0006,.0021,.0]),rng.uniform(.00036,.00091))
        if len(path) and rng.random()<.4:
            # Start within the source triangle. Shifting the root down in Z
            # can put it in air on a nearly horizontal crown.
            top=path[:,2].argmax()
            p=.81*path[top]+.19*centres[mask][top]
            rise=rng.uniform(.001,.0031)
            length=rng.uniform(.008,.021)
            ribbon(p,np.array([length,0,-1.6*x*length/.09]),
                   np.array([0,.003,rise]),rng.uniform(.00028,.00067),crown=True)


def portrait(mesh, style, pack, shapes):
    from collections import defaultdict
    part = defaultdict(lambda:([],[]))
    coords = {}
    head = sculpt(mesh[0], shapes, style)
    lids = shapes["left"]+shapes["right"]
    motion = np.column_stack((lids[:,1], lids[:,2], shapes["smile"][:,1], shapes["fold"][:,2]))
    append(part,coords,(head,*mesh[1:]),style,motion)
    append(part,coords,hairstyle(pack, LOOKS[style][1], head),style)
    wisps(part, coords, style)
    return part, coords


def atlas(pack, style, destination):
    """Pack the head crop and hair mask/shading into one mipmapped glTF image."""
    skin, hair = LOOKS[style][:2]
    with TemporaryDirectory() as temp:
        paths = []
        for prefix in [f"skins/{skin}/", f"hair/{hair}/"]:
            [file] = [f for f in pack.namelist() if f.startswith(prefix) and "diffuse" in f and f.endswith(".png")]
            path = Path(temp)/Path(file).name
            path.write_bytes(pack.read(file))
            paths.extend(["-i", str(path)])
        subprocess.run(["ffmpeg","-v","error","-y",*paths,"-filter_complex",
            "[0:v]crop=iw*.3125:ih*.3125:iw*.6875:ih*.359375,scale=384:384,format=rgb24[f];"
            "[1:v]scale=384:384,format=rgba,colorchannelmixer=rr=0:ra=1,format=rgb24[h];"
            "[f][h]hstack,format=yuvj444p", "-q:v","2", str(destination)], check=True)


def assets(path):
    with open(path, "rb") as stream:
        digest = sha256()
        for block in iter(lambda: stream.read(1<<20), b""):
            digest.update(block)
    if digest.hexdigest()!=PACK_SHA:
        raise ValueError("Expected pinned MakeHuman CC0 system pack")
    return ZipFile(path)
