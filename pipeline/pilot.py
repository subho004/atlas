"""Build the original Kestrel flight suit as a jointed, Z-up local GLB."""
from collections import defaultdict
import json
from math import pi, sin, cos
from pathlib import Path
import struct

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "public/atlas"
# Linear reflectance, metalness and roughness.
FINISHES = [
    ([.034,.055,.079],.52,.39), ([.68,.76,.79],.58,.27),
    ([.92,.19,.027],.35,.31), ([.012,.016,.023],.1,.68),
    ([.16,.22,.26],.85,.23), ([.02,.28,.43],.22,.19),
    ([.23,.8,1],0,.19), ([.006,.042,.073],.8,.12),
]
NAVY, IVORY, ORANGE, RUBBER, STEEL, BLUE, LIGHT, GLASS = range(8)


def loft(part, material, center, rings, count=20, power=.74):
    """Join rings of superellipses. Positive Z goes from boots toward helmet."""
    vertices, triangles = part[material]
    x,y,z = center
    start = len(vertices)
    def profile(a):
        return np.sign(a)*abs(a)**power
    for h,w,d,*offset in rings:
        dx,dy = offset or (0,0)
        for i in range(count):
            t = (i+.5)*2*pi/count
            vertices.append([x+dx+w*profile(cos(t)),y+dy+d*profile(sin(t)),z+h])
    last = start + (len(rings)-1)*count
    for level in range(start,last,count):
        for i in range(count):
            a,b = level+i,level+(i+1)%count
            triangles.extend([(a,b,b+count),(a,b+count,a+count)])
    for i in range(1,count-1):
        triangles.extend([(start,start+i+1,start+i),(last,last+i,last+i+1)])


def shell(part, mat, x,y,z,w,d,h, taper=.86, offset=(0,0)):
    loft(part,mat,(x,y,z),[
        (-h*.5,w*taper*.77,d*.78),(-h*.44,w*taper,d*.96),
        (h*.32,w,d,*offset),(h*.46,w*.96,d*.93,*offset),
        (h*.5,w*.72,d*.73,*offset)])


def nozzle(part,x,y,z,r):
    for i,(mat,w) in enumerate([(STEEL,1),(RUBBER,.87),(BLUE,.73),(LIGHT,.53)]):
        h=r*(.62 if not i else .09)
        loft(part,mat,(x,y,z-i*r*.07),[(0,r*w,r*w),(h,r*w*1.04,r*w*1.04)],24,1)


def suit(body,head):
    shell(body,RUBBER,0,0,.24,.216,.136,.62)
    shell(body,NAVY,0,0,.413,.255,.164,.32,.72)
    shell(body,STEEL,0,0,.57,.142,.125,.066)
    shell(body,NAVY,0,0,.013,.172,.117,.19)
    for i in range(3):
        shell(body,STEEL if i==0 else NAVY,0,0,.09+i*.075,.181+i*.009,.141,.091)
    shell(head,RUBBER,0,0,.026,.091,.088,.132)
    loft(head,IVORY,(0,0,0),[(.04,.075,.093),(.105,.129,.14),(.21,.126,.145),
                            (.266,.105,.115),(.29,.072,.082),(.299,.037,.043)])
    shell(head,GLASS,0,.06,.163,.131,.115,.129)
    shell(head,STEEL,0,.117,.089,.082,.043,.045)
    shell(head,BLUE,0,.172,.189,.093,.004,.008)
    shell(head,NAVY,0,-.089,.128,.099,.067,.117)
    shell(head,LIGHT,0,-.154,.147,.063,.005,.012)
    shell(head,ORANGE,0,-.127,.213,.025,.017,.062)
    shell(body,RUBBER,0,-.14,.34,.165,.082,.44)
    shell(body,STEEL,0,-.217,.365,.075,.046,.386)
    for i in range(7):
        shell(body,NAVY,0,-.263,.26+i*.031,.059,.009,.019)
    for s in [-1,1]:
        shell(head,STEEL,.119*s,0,.14,.024,.057,.104)
        shell(body,IVORY,s*.12,.121,.447,.109,.062,.185,.68)
        shell(body,STEEL,s*.092,.179,.466,.074,.019,.068,.7)
        shell(body,LIGHT,s*.092,.196,.478,.062,.005,.011)
        shell(body,ORANGE,s*.079,.148,.324,.061,.016,.041)
        shell(body,ORANGE,s*.123,-.21,.357,.064,.075,.403)
        shell(body,NAVY,s*.123,-.212,.254,.07,.08,.17)
        shell(body,LIGHT,s*.123,-.293,.274,.041,.006,.017)
        for row in range(3):
            shell(body,STEEL,s*.123,-.283,.431+row*.025,.039,.006,.013)
        shell(body,IVORY,s*.123,-.286,.36,.048,.008,.023)
        nozzle(body,s*.123,-.214,.125,.061)
        # Swept dorsal stabilisers and contrasting leading edges.
        for mat,w,dy in [(IVORY,.115,0),(ORANGE,.025,-.012)]:
            base=.21 if mat==IVORY else .302
            shell(body,mat,s*base,-.175+dy,.44,w,.034,.369,.46,(s*.115,-.052))


def limbs(arm,leg,s):
    shell(arm,RUBBER,0,0,-.24,.074,.08,.545)
    shell(arm,IVORY,0,0,-.012,.123,.138,.183,.88)
    shell(arm,STEEL,s*.108,0,-.026,.019,.092,.08)
    shell(arm,ORANGE,0,0,-.106,.096,.104,.045)
    shell(arm,NAVY,0,0,-.19,.088,.094,.138)
    shell(arm,STEEL,0,-.045,-.295,.073,.056,.107)
    shell(arm,IVORY,0,.009,-.437,.09,.097,.236,.67)
    shell(arm,NAVY,0,-.072,-.412,.049,.022,.159,.6)
    shell(arm,LIGHT,0,-.095,-.397,.012,.006,.086)
    shell(arm,STEEL,0,.01,-.566,.066,.077,.058)
    shell(arm,RUBBER,0,.02,-.63,.063,.063,.126)
    for j in range(4):
        shell(arm,NAVY,(j-1.5)*.027,.021,-.689,.013,.045,.074)
    shell(arm,STEEL,-s*.055,.054,-.617,.022,.03,.071)
    shell(leg,RUBBER,0,0,-.405,.098,.102,.845,.69)
    shell(leg,NAVY,0,0,-.209,.114,.122,.334,.77)
    shell(leg,IVORY,s*.078,-.022,-.217,.042,.104,.247,.73)
    shell(leg,STEEL,0,-.113,-.178,.067,.016,.113)
    for i in range(3):
        shell(leg,RUBBER,0,-.129,-.207+i*.023,.052,.005,.012)
    shell(leg,ORANGE,0,0,-.346,.096,.11,.035)
    shell(leg,STEEL,0,.062,-.426,.089,.076,.146)
    shell(leg,IVORY,0,0,-.639,.094,.116,.315,.7)
    shell(leg,NAVY,0,-.082,-.646,.068,.052,.27,.76)
    shell(leg,ORANGE,0,-.132,-.614,.019,.009,.145)
    shell(leg,STEEL,0,0,-.813,.078,.089,.084)
    shell(leg,NAVY,0,.065,-.897,.09,.161,.141)
    nozzle(leg,0,-.009,-.978,.072)


def assemble_pilot(node):
    suit(node("body",[0,0,0]),node("head",[0,0,.58],0))
    for index,(s,name) in enumerate([(-1,"left"),(1,"right")]):
        arm=node(name+"Arm",[s*.296,0,.49],0)
        leg=node(name+"Leg",[s*.116,0,0],0)
        limbs(arm,leg,s)
        jet=node(name+"Jet",[0,-.009,-.983],3+3*index)
        for mat,r,h in [(BLUE,.049,.49),(LIGHT,.043,.29)]:
            loft(jet,mat,(0,0,0),[(-h,.001,.001),(-h*.29,r*.57,r*.57),(0,r,r)],16,1)


def build(assemble=assemble_pilot,finishes=FINISHES,lights=True):
    binary=bytearray()
    views,attrs,nodes,meshes=[],[],[],[]
    def attr(a,kind):
        views.append(dict(buffer=0,byteLength=a.nbytes,byteOffset=len(binary)))
        binary.extend(a.tobytes())
        binary.extend(bytes(-len(binary)%4))
        attr=dict(bufferView=len(views)-1,count=len(a),type=kind,
                  componentType=5123 if kind=="SCALAR" else 5126)
        if kind=="VEC3":
            attr.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        attrs.append(attr)
        return len(attrs)-1

    def node(name,xyz,parent=None):
        item=dict(name=name,translation=xyz,mesh=len(nodes),children=[])
        if parent is not None:
            nodes[parent]["children"].append(len(nodes))
        nodes.append(item)
        part=defaultdict(lambda:([],[]))
        meshes.append(part)
        return part

    assemble(node)
    for n in nodes:
        if not n["children"]:
            del n["children"]
    def primitive(mat,data):
        vertices,faces=data
        v=np.array(vertices,dtype="<f4")
        f=np.array(faces,dtype="<u2")
        a,b,c=v[f].transpose(1,0,2)
        normals=np.cross(b-a,c-a)
        length=np.linalg.norm(normals,axis=1)
        assert length.min()>0 and np.isfinite(v).all() and len(v)<65536
        assert np.sum(a*normals)>0
        smooth=np.zeros_like(v)
        for i in f.T:
            np.add.at(smooth,i,normals/length[:,None])
        smooth/=np.linalg.norm(smooth,axis=1)[:,None]
        return dict(material=mat,indices=attr(f.flatten(),"SCALAR"),
                    attributes=dict(POSITION=attr(v,"VEC3"),NORMAL=attr(smooth,"VEC3")))
    materials=[dict(pbrMetallicRoughness=dict(baseColorFactor=[*rgb,1],metallicFactor=m,
                  roughnessFactor=r),emissiveFactor=([.55,1,1] if lights and i==LIGHT else
                  [.01,.32,.83] if lights and i==BLUE else [c*.16 for c in rgb]))
               for i,(rgb,m,r) in enumerate(finishes)]
    geometry=[dict(primitives=[primitive(m,data) for m,data in part.items()]) for part in meshes]
    doc=dict(asset=dict(version="2.0"),scene=0,scenes=[dict(nodes=[0])],
             meshes=geometry,nodes=nodes,materials=materials,accessors=attrs,
             bufferViews=views,buffers=[dict(byteLength=len(binary))])
    head=json.dumps(doc,separators=(",",":")).encode()
    head+=b" "*(-len(head)%4)
    print(sum(len(f) for part in meshes for v,f in part.values()),"triangles")
    return (struct.pack("<4sIII4s",b"glTF",2,28+len(head)+len(binary),len(head),b"JSON")
            +head+struct.pack("<I4s",len(binary),b"BIN\0")+binary)


if __name__=="__main__":
    (ROOT/"pilot.glb").write_bytes(build())
