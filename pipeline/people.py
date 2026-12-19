"""Build single-primitive pedestrian rigs from the pinned CC0 hm08 assets."""
from collections import defaultdict
import json
import struct
import sys
from math import sin, cos, exp
from pathlib import Path

import numpy as np
from pilot import ROOT
from face_targets import load_shapes
from facial_surface import cavity
from garments import TOP, BOTTOM, BODY, TRIM, pelvis, outfit, limbs
from workwear import INSULATED, JERSEY, workwear
from human_rig import BONES, INDEX, skin as skin_weights
from portraits import LOOKS, FACE, LOCKS, WISP, HAIR_BIAS, assets, atlas, head_mesh, portrait

PROFILES = tuple(LOOKS)


def assemble(node,mesh,style):
    female = style in ("kurta","runner","shopper","student")
    parts = {}
    for name, (parent, origin) in BONES.items():
        offset = np.subtract(origin, BONES[parent][1]).tolist() if parent else list(origin)
        parts[name] = node(name, offset, INDEX.get(parent))
    pelvis(parts["hips"],style,female)
    outfit(parts["chest"],style,female)
    parts["head"].update(mesh)
    for s, name in [(-1,"left"), (1,"right")]:
        limbs(parts[name+"Arm"],parts[name+"Elbow"],parts[name+"Leg"],
              parts[name+"Knee"],parts[name+"Foot"],s,style,parts,name)
    workwear(parts,style)


def cloth_uv(name, xyz, origin):
    """Wrap each cut around its own centre, meeting at the side seams."""
    x,y,z = xyz.T
    if name.endswith("Arm"):
        # A sleeve has its own grain and the seam runs along the inside arm.
        arc = .066*np.arctan2(y, abs(x-origin[0])+.001)
    elif name.endswith("Leg"):
        arc = .08*np.arctan2(x-origin[0], abs(y)+.001)
    else:
        arc = .148*np.arctan2(.78*x, abs(y)+.001)
    return np.column_stack((.5+arc, .5+.5*z))


def smooth_seams(normals, positions, materials):
    # Match lighting across the UV split at the nape and the join to BODY.
    skin = np.isin(np.asarray(materials)[:,0], [FACE, BODY]) & (positions[:,2]>.5)
    points, ids = np.unique(positions[skin], axis=0, return_inverse=True)
    merged = np.zeros_like(points)
    np.add.at(merged, ids, normals[skin])
    normals[skin] = merged[ids]


def occlusion(mat,x,y,z):
    if mat == FACE or (mat == BODY and z>.36 and abs(x)<.14):
        orbit = exp(-((abs(x)-.034)/.021)**2-((z-.658)/.012)**2)
        throat = exp(-((z-.533)/.057)**2)
        jaw = exp(-((z-.538)/.019)**2-((y-.054)/.043)**2)
        hollow = exp(-(x/.021)**2-((z-.444)/.016)**2)
        return .98 - .23*orbit - .26*throat - .19*jaw - .12*hollow
    if mat in (TOP,BOTTOM):
        crease = sin(59*z+9*x+2*cos(x*39)) * cos(27*y+z*22)
        arm = exp(-((abs(x)-.165)/.055)**2-((z-.327)/.086)**2)
        collar = exp(-((abs(x)-.063)/.042)**2-((z-.456)/.042)**2)
        return .89+.061*crease-.26*arm-.19*collar
    return .98


def model(mesh,coords,style):
    """Bind the wardrobe to one draw per person, with a runtime palette in UV0."""
    origins = np.array([pivot for _, pivot in BONES.values()])
    nodes = [dict(name=name) for name in BONES]
    parts = []
    def node(name,offset,parent=None):
        if parent is not None:
            nodes[parent].setdefault("children",[]).append(INDEX[name])
        nodes[INDEX[name]]["translation"] = offset
        parts.append(defaultdict(lambda:([],[])))
        return parts[-1]

    assemble(node,mesh,style)
    points,faces,joints,weights,uv=[],[],[],[],[]
    detail=[]
    expression=[]
    for bone,part in enumerate(parts):
        name = nodes[bone]["name"]
        for mat,(v,f) in part.items():
            base=len(points)
            # The shirt, neckline and packs are authored relative to the hips.
            # Their thoracic pivot can move without translating the rest mesh.
            xyz=np.array(v)+(0 if name=="chest" else origins[bone])
            if style=="kurta" and name=="chest" and mat in (TOP,TRIM):
                # Keep eased folds over the leading knee even at full extension.
                x,y,z=xyz.T
                ease=.029+.05*np.maximum(0,1-abs(x)/.086)
                y+=np.sign(y)*np.clip(-z/.218,0,1)*ease
            if style=="kurta" and name.endswith("Leg") and mat==BOTTOM:
                u=np.clip((xyz[:,2]+.37)/.08,0,1)
                center=origins[bone][0]
                xyz[:,0]=center+(xyz[:,0]-center)*(1-.16*u)
                xyz[:,1]*=1-.28*u
            faces.extend(np.array(f)+base)
            points.extend(xyz)
            if mat==FACE:
                expression.extend(coords["movement"])
            else:
                expression.extend([(0,0,0,0)]*len(xyz))
            if mat in coords:
                detail.extend(coords[mat])
            elif mat==INSULATED:
                # One wrap around the four panels, with its seam against the spine.
                x,y,z=xyz.T
                arc=np.arctan2(x/.178,-(y+.241)/.145)/(2*np.pi)
                detail.extend(np.column_stack((.5+arc,z)))
            elif mat in (TOP,BOTTOM):
                detail.extend(cloth_uv(name,xyz,origins[bone]))
            else:
                detail.extend((.5+x, .5+.5*z) for x,_,z in xyz)
            shirt = name=="chest" and style in ("delivery","student") and mat==TOP
            for x,y,z in xyz:
                joint, weight = skin_weights(name,style,mat,x,y,z)
                joints.append(joint)
                weights.append(weight)
                shade = HAIR_BIAS[LOOKS[style][1]]/255 if mat==LOCKS else occlusion(mat,x,y,z)
                uv.append((JERSEY if shirt else mat,shade))
    detail=np.rint(np.clip(detail,0,1)*65535)
    # Eyelid and mouth regions are disjoint. Reuse one vertex attribute for
    # both shape keys, encoded as vertical and forward displacement.
    keys=np.array(expression)
    assert not np.any(keys[:,:2]*keys[:,2:])
    expression=np.rint((keys[:,:2]+keys[:,2:])*210000)+32768
    assert expression.min()>=0 and expression.max()<=65535
    v=np.array(points,dtype="<f4")
    # The expression channel is free on hair. Store the crown falloff and
    # lateral moment so a swept part can vary without displacing the roots.
    tags = np.asarray(uv)[:,0]
    for tag, keys in ((LOCKS,coords["cards"]), (WISP,coords["roots"])):
        expression[tags==tag] = np.rint(32768+32767*np.asarray(keys))
    f=np.array(faces,dtype="<u2")
    a,b,c=v[f].transpose(1,0,2)
    normals=np.cross(b-a,c-a)
    assert len(v)<65536 and np.sum(normals*a)>0
    smooth=np.zeros_like(v)
    for column in f.T:
        np.add.at(smooth,column,normals)
    smooth_seams(smooth,v,uv)
    lengths=np.linalg.norm(smooth,axis=1)
    smooth[lengths==0]=(0,1,0)
    smooth/=np.linalg.norm(smooth,axis=1)[:,None]
    assert np.isfinite(v).all() and np.isfinite(smooth).all()
    uv=np.array(uv)
    uv[:,1]*=cavity(v,smooth,f,tags,FACE)
    binary=bytearray()
    views,attrs=[],[]
    def attr(value,kind,component=5126,**kw):
        data=np.array(value,dtype={5121:"u1",5123:"<u2",5126:"<f4"}[component])
        views.append(dict(buffer=0,byteOffset=len(binary),byteLength=data.nbytes))
        binary.extend(data.tobytes())
        binary.extend(bytes(-len(binary)%4))
        attrs.append(dict(bufferView=len(views)-1,count=len(data),componentType=component,type=kind,**kw))
        return len(attrs)-1
    bind=np.tile(np.eye(4),(len(parts),1,1))
    bind[:,3,:3]=-origins
    skin=dict(inverseBindMatrices=attr(bind,"MAT4"),joints=list(range(len(parts))),skeleton=0)
    attributes=dict(POSITION=attr(v,"VEC3",min=v.min(0).tolist(),max=v.max(0).tolist()),
         NORMAL=attr(smooth,"VEC3"),JOINTS_0=attr(joints,"VEC4",5121),
         WEIGHTS_0=attr(weights,"VEC4",5121,normalized=True),TEXCOORD_0=attr(uv,"VEC2"),
         TEXCOORD_1=attr(detail,"VEC2",5123,normalized=True),
         TEXCOORD_2=attr(expression,"VEC2",5123,normalized=True))
    primitive=dict(attributes=attributes,indices=attr(f.flatten(),"SCALAR",5123),material=0)
    nodes.append(dict(name="person",mesh=0,skin=0))
    doc=dict(asset=dict(version="2.0"),scene=0,scenes=[dict(nodes=[0,len(parts)])],skins=[skin],
         nodes=nodes,meshes=[dict(primitives=[primitive])],accessors=attrs,
         images=[dict(uri=f"portrait-{style}.jpg")],textures=[dict(source=0)],
         materials=[dict(pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.82,
              baseColorTexture=dict(index=0,texCoord=1)))],
         bufferViews=views,buffers=[dict(byteLength=len(binary))])
    head=json.dumps(doc,separators=(",",":")).encode()
    head+=b" "*(-len(head)%4)
    return (struct.pack("<4sIII4s",b"glTF",2,28+len(head)+len(binary),len(head),b"JSON")
            +head+struct.pack("<I4s",len(binary),b"BIN\0")+binary)


if __name__=="__main__":
    mesh=head_mesh(Path(sys.argv[1]).read_bytes())
    shapes=load_shapes(Path(sys.argv[3]),mesh[0])
    with assets(sys.argv[2]) as pack:
        for style in PROFILES:
            geometry=model(*portrait(mesh,style,pack,shapes),style)
            atlas(pack,style,ROOT/f"portrait-{style}.jpg")
            (ROOT/f"people-{style}.glb").write_bytes(geometry)
