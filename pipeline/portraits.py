"""Fit CC0 MakeHuman hm08 hair, eyes and face textures to the local rig."""
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np

from walker import SOURCE_SHA
from face_targets import sculpt
from facial_surface import landmarks
from neckline import fit_neck
from hair_strands import LOCKS, WISP, diffuse, hair_filter, wisps

PACK_SHA = "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107"
FACE, EYE = 10, 11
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
    points = np.column_stack((x*(1-.085*throat),(z-.008)*neck-.011*load,y-.015*load))
    return landmarks(points, style)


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
    if style=="office":
        # Taper above the ears and lift the front into an off-centre part.
        side = np.clip((abs(x)-.053)/.041,0,1)
        band = np.exp(-((z-.176)/.041)**2)
        x *= 1-.085*side*band
        front = np.clip((y-.058)/.069,0,1)*band
        part = np.exp(-((x-.036+.22*(y-.108))/.009)**2)
        z += front*(.018-.011*part-.007*np.sin(47*x))
        x -= .011*front*(1-part)
        y -= .007*front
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
        centres = {}
        for group in ("helper-l-eye", "helper-r-eye"):
            ids = sorted({i for g,f in faces if g==group for i,_ in f})
            centres[group] = vertices[ids].mean(axis=0)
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
                    cx,_,cz = centres[group]
                    st = (.5+(x-cx)/.04, .5+(z-cz)/.04)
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


def portrait(mesh, style, pack, shapes):
    from collections import defaultdict
    part = defaultdict(lambda:([],[]))
    coords = {}
    head = sculpt(mesh[0], shapes, style)
    lids = shapes["left"]+shapes["right"]
    motion = np.column_stack((lids[:,1], lids[:,2], shapes["smile"][:,1], shapes["fold"][:,2]))
    append(part,coords,(head,*mesh[1:]),style,motion)
    append(part,coords,hairstyle(pack, LOOKS[style][1], head),style)
    wisps(part, coords, style, pack, LOOKS[style][1], list(LOOKS).index(style))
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
