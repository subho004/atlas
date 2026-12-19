"""Generate an original three-wheeler, Z up, positive Y forward, in metres."""
from collections import defaultdict
import json
from math import cos, sin, pi
import struct

import numpy as np

from pilot import build, loft, ROOT

# Colours in sRGB. Per-vertex colour keeps moving parts to one primitive each.
PAINT = (19,132,76)
BONNET = (21,147,87)
GOLD = (250,177,20)
CANVAS = (238,188,63)
PIPING = (166,106,27)
RUBBER = (32,32,31)
TRIM = (45,47,43)
LEATHER = (65,51,39)
ALLOY = (178,185,176)
STEEL = (106,117,116)
GLASS = (132,184,202)
MIRROR = (110,158,179)
LAMP = (255,239,186)
BRAKE = (222,46,26)
INDICATOR = (255,142,23)
SKIN = (144,85,55)
SHIRT = (200,175,131)
KHAKI = (131,110,80)
HAIR = (41,33,28)
RADIUS = .215
WHEELS = {"frontWheel":[0,1.,RADIUS],"leftWheel":[-.556,-.88,RADIUS],
          "rightWheel":[.556,-.88,RADIUS]}


def batch():
    return defaultdict(lambda:([],[]))


def box(part, color, center, size):
    x,y,z = center
    a,b,c = (v/2 for v in size)
    pts = [(x+i*a,y+j*b,z+k*c) for k in (-1,1)
           for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    for face in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
        panel(part,color,[pts[i] for i in face])


def panel(part,color,pts):
    vertices,faces=part[color]
    i=len(vertices)
    vertices.extend(pts)
    faces.extend([(i,i+1,i+2),(i,i+2,i+3)])


def rod(part,color,start,end,radius,sides=8,tip=None):
    delta=np.subtract(end,start)
    axis=delta/np.linalg.norm(delta)
    tangent=np.cross(axis,[0,0,1] if abs(axis[2])<.95 else [0,1,0])
    tangent/=np.linalg.norm(tangent)
    second=np.cross(axis,tangent)
    vertices,faces=part[color]
    k=len(vertices)
    for p,r in ((start,radius),(end,tip or radius)):
        for i in range(sides):
            t=2*pi*i/sides
            vertices.append(p+r*(cos(t)*tangent+sin(t)*second))
    for i in range(sides):
        a,b=k+i,k+(i+1)%sides
        faces.extend([(a,b,b+sides),(a,b+sides,a+sides)])
    for i in range(1,sides-1):
        faces.extend([(k,k+i+1,k+i),(k+sides,k+sides+i,k+sides+i+1)])


def cushion(part,color,center,w,d,h):
    loft(part,color,center,[(-h*.5,w*.91,d*.85),(-h*.32,w,d),(.28*h,w,d),
                            (.5*h,w*.91,d*.89)],12,.45)


def wheel(part):
    """Rounded tyre shoulder, steel rim, recessed hub, nuts and air holes."""
    vertices,faces=part[RUBBER]
    sections=[(-.053,.113),(-.059,.157),(-.046,.202),(-.028,.215),
              (.028,.215),(.046,.202),(.059,.157),(.053,.113)]
    n=24
    for side,(x,r) in enumerate(sections):
        for i in range(n):
            angle=2*pi*i/n
            vertices.append((x,r*cos(angle),r*sin(angle)))
            j=side*n+i
            k=side*n+(i+1)%n
            if side:
                faces.extend([(j-n,k-n,k),(j-n,k,j)])
    rod(part,ALLOY,(-.056,0,0),(.056,0,0),.128,24)
    for s in (-1,1):
        rod(part,STEEL,(s*.055,0,0),(s*.059,0,0),.098,16)
        rod(part,ALLOY,(s*.058,0,0),(s*.078,0,0),.071,12,.051)
        rod(part,TRIM,(s*.076,0,0),(s*.083,0,0),.032,10)
        for i in range(6):
            t = i*pi/3
            for radius,color,width,x in [(.084,TRIM,.012,.059),(.045,STEEL,.008,.078)]:
                y,z=radius*cos(t),radius*sin(t)
                rod(part,color,(s*x,y,z),(s*(x+.005),y,z),width,6)


def mudguard(part,x,y,half):
    """A pressed arch wrapping the upper third of each tyre."""
    def row(i):
        angle=(i/12-.5)*pi*.91
        return [(x+j*half,y+r*sin(angle),RADIUS+r*cos(angle))
                for j,r in [(-1,.24),(-1,.257),(-.65,.277),(.65,.277),(1,.257),(1,.24)]]
    for i in range(12):
        a,b=row(i),row(i+1)
        for j in range(5):
            panel(part,BONNET if j in (1,2,3) else RUBBER,[a[j],a[j+1],b[j+1],b[j]])


def chassis(p, electric=False):
    box(p,TRIM,(0,-.23,.254),(.934,1.75,.12))
    box(p,PAINT,(0,.092,.341),(1.20,1.336,.085))
    box(p,PAINT,(0,-.878,.341),(.92,.604,.085))
    box(p,RUBBER,(0,.05,.393),(1.15,1.33,.025))
    box(p,TRIM,(0,-.88,.222),(1.12,.082,.087))
    box(p,TRIM,(0,.25,.50),(.48,.32,.195))
    box(p,PAINT,(0,-.731,.54),(1.21,.724,.198))
    cushion(p,LEATHER,(0,-.682,.687),.577,.231,.117)
    cushion(p,LEATHER,(0,-.935,.914),.574,.086,.463)
    cushion(p,TRIM,(0,.264,.652),.279,.219,.117)
    cushion(p,TRIM,(0,.075,.892),.257,.061,.425)
    for s in (-1,1):
        mudguard(p,.562*s,-.88,.114)
        box(p,PAINT,(.592*s,-.888,.722),(.074,.771,.472))
        box(p,TRIM,(.632*s,-.877,.922),(.018,.78,.045))
        box(p,ALLOY,(.634*s,-.889,.828),(.014,.708,.013))
        box(p,PAINT,(.601*s,-.083,.309),(.1,1.067,.087))
        box(p,ALLOY,(.652*s,-.084,.307),(.007,1.05,.019))
        rod(p,TRIM,(.58*s,.035,.372),(.58*s,.035,1.623),.019)
        rod(p,STEEL,(.576*s,-.58,.91),(.576*s,-.58,1.61),.013)
        for z in (.747,.899):
            rod(p,TRIM,(.576*s,.035,z),(.576*s,.699,z),.013)
    box(p,PAINT,(0,-1.185,.635),(1.22,.226,.648))
    box(p,TRIM,(0,-1.307,.34),(1.29,.08,.082))
    box(p,ALLOY,(0,-1.35,.356),(1.255,.009,.022))
    for s in (-1,1):
        box(p,RUBBER,(s*.506,-1.302,.606),(.112,.031,.223))
        box(p,BRAKE,(s*.506,-1.321,.58),(.089,.024,.135))
        box(p,INDICATOR,(s*.506,-1.321,.681),(.089,.024,.05))
    box(p,TRIM,(0,-1.302,.667),(.738,.01,.33))
    box(p,BONNET,(0,-1.307,.667),(.725,.014,.317))
    for s in (-1,1):
        for z in (.538,.798):
            rod(p,STEEL,(.342*s,-1.314,z),(.342*s,-1.32,z),.01,6)
        for i in range(6):
            rod(p,STEEL,(s*.629,-.79-i*.081,.959),(s*.641,-.79-i*.081,.959),.007,6)
    if electric:
        # The battery sits under the floor. A flush hatch replaces the engine vents.
        box(p,TRIM,(0,-.22,.188),(.864,1.22,.11))
        box(p,ALLOY,(0,-1.32,.774),(.695,.015,.023))
        cushion(p,TRIM,(0,-1.323,.731),.105,.019,.046)
        box(p,TRIM,(-.256,-1.323,.624),(.113,.02,.127))
        box(p,BONNET,(-.256,-1.336,.624),(.098,.012,.109))
    else:
        for i in range(6):
            box(p,TRIM,(0,-1.32,.56+i*.041),(.606,.019,.018))
    box(p,GOLD,(0,-1.318,.442),(.286,.025,.105))
    for i in range(8):
        box(p,TRIM,((i-3.5)*.031,-1.334,.44),(.014,.01,.051 if i%3 else .036))
    if not electric:
        rod(p,TRIM,(.314,-1.16,.242),(.302,-1.368,.204),.024)


def cabin(p, electric=False):
    # Front cowling with recessed sides and a rolled waist seam.
    loft(p,PAINT,(0,.762,0),[(.323,.428,.121),(.415,.52,.16),
          (.548,.577,.21),(.824,.603,.281),(.98,.60,.294)],24,.51)
    loft(p,GOLD,(0,.762,0),[(.97,.605,.299),(1.04,.604,.301),(1.115,.587,.286)],24,.51)
    loft(p,TRIM,(0,.762,0),[(1.10,.592,.29),(1.13,.59,.284)],24,.51)
    # Curved wraparound screen and wiper.
    def arc(i,z):
        t=(i/16-.5)*pi
        return (.58*sin(t),.767+.275*cos(t)-.181*(z-1.105),z)
    for i in range(16):
        panel(p,GLASS,[arc(i,1.12),arc(i,1.627),arc(i+1,1.627),arc(i+1,1.12)])
    for i in (0,16):
        rod(p,GOLD,arc(i,1.075),arc(i,1.668),.044)
        rod(p,TRIM,arc(i,1.103),arc(i,1.644),.033)
    rod(p,TRIM,(0,1.076,1.066),(.09,.974,1.556),.009)
    rod(p,TRIM,(.048,1.028,1.295),(.165,.952,1.586),.012)
    for s in (-1,1):
        rod(p,TRIM,(.56*s,.811,1.344),(.68*s,.715,1.437),.014)
        rod(p,TRIM,(.68*s,.73,1.44),(.68*s,.69,1.44),.069,12)
        rod(p,MIRROR,(.68*s,.69,1.44),(.68*s,.683,1.44),.058,12)
        box(p,TRIM,(.318*s,1.038,.882),(.18,.055,.076))
        box(p,INDICATOR,(.318*s,1.074,.882),(.132,.022,.043))
        rod(p,STEEL,(.086*s,1,.214),(.086*s,.847,.703),.021)
    box(p,GOLD,(-.239,1.041,.77),(.248,.059,.088))
    for i in range(8):
        box(p,TRIM,(-.239+(i-3.5)*.026,1.073,.77),(.012,.009,.045 if i%3 else .033))
    mudguard(p,0,1,.105)
    if electric:
        for sign in (-1,1):
            x=sign*.338
            cushion(p,TRIM,(x,.983,.696),.15,.061,.173)
            box(p,STEEL,(x,1.044,.703),(.225,.014,.108))
            box(p,LAMP,(x,1.054,.717),(.185,.011,.061))
            box(p,LAMP,(x,1.054,.665),(.166,.011,.01))
            rod(p,ALLOY,(sign*.51,.878,.57),(sign*.2,.987,.537),.014)
        box(p,TRIM,(0,1.038,.875),(.433,.045,.064))
        box(p,ALLOY,(0,1.061,.875),(.383,.005,.012))
        box(p,TRIM,(0,.99,.52),(.437,.047,.059))
    else:
        for j in range(5):
            box(p,RUBBER,(0,1.006+j*.014,.604+j*.063),(.145,.042,.031))
        rod(p,TRIM,(0,.966,.535),(0,1.182,.556),.067,18,.102)
        rod(p,ALLOY,(0,1.181,.556),(0,1.204,.558),.103,20,.094)
        rod(p,LAMP,(0,1.203,.558),(0,1.223,.56),.083,20,.076)
    box(p,TRIM,(0,.53,1.077),(.702,.134,.077))
    rod(p,TRIM,(0,.54,.52),(0,.453,1.03),.039)
    rod(p,ALLOY,(-.34,.453,1.019),(.34,.453,1.019),.015)
    for s in (-1,1):
        rod(p,RUBBER,(s*.182,.453,1.019),(s*.329,.453,1.019),.023)
    rod(p,TRIM,(0,.525,1.1),(0,.457,1.117),.069,14)
    rod(p,ALLOY,(0,.456,1.117),(0,.445,1.118),.055,14)
    box(p,TRIM,(-.406,.475,1.098),(.144,.102,.126))
    box(p,LAMP,(-.406,.42,1.1),(.093,.008,.037))


def roof(p):
    # Folded canvas over the tubular rear frame.
    for s in (-1,1):
        loft(p,CANVAS,(.589*s,-.991,0),[(.934,.043,.286),(1.62,.031,.263),
                                      (1.692,.021,.228)],12,.35)
        box(p,PIPING,(.632*s,-.99,.957),(.013,.527,.017))
        rod(p,PIPING,(.616*s,-.718,.947),(.604*s,-.736,1.634),.013)
        box(p,CANVAS,(s*.452,-1.242,1.266),(.3,.069,.629))
        rod(p,TRIM,(.3*s,-1.263,1.205),(.3*s,-1.263,1.505),.019)
    box(p,CANVAS,(0,-1.24,1.075),(.618,.076,.255))
    box(p,CANVAS,(0,-1.24,1.573),(.618,.076,.131))
    box(p,GLASS,(0,-1.238,1.35),(.604,.01,.301))
    for z in (1.205,1.496):
        box(p,TRIM,(0,-1.264,z),(.628,.024,.031))
    loft(p,RUBBER,(0,-.168,0),[(1.576,.657,1.163),(1.611,.663,1.169)],32,.27)
    loft(p,CANVAS,(0,-.168,0),[(1.601,.659,1.167),(1.649,.666,1.171),
        (1.718,.633,1.145),(1.766,.547,1.024),(1.784,.429,.946)],32,.3)
    for s in (-1,1):
        rod(p,PIPING,(.657*s,-1.125,1.633),(.657*s,.797,1.633),.008)
    for y in (-.912,.023,.72):
        rod(p,PIPING,(-.508,y,1.758),(.508,y,1.758),.007)


def metal_roof(p):
    # Hard top, wide gasketed rear window, rain gutters and half doors.
    loft(p,TRIM,(0,-.17,0),[(1.59,.66,1.17),(1.62,.663,1.17)],28,.24)
    loft(p,GOLD,(0,-.17,0),[(1.615,.664,1.164),(1.703,.661,1.166),
                            (1.766,.597,1.103),(1.779,.495,.928)],28,.21)
    for x in (-.36,-.18,0,.18,.36):
        box(p,GOLD,(x,-.16,1.78),(.048,1.7,.016))
    box(p,PAINT,(0,-1.244,1.033),(1.213,.077,.185))
    box(p,GOLD,(0,-1.246,1.576),(1.228,.088,.109))
    box(p,GLASS,(0,-1.272,1.327),(.993,.016,.444))
    for z in (1.12,1.534):
        box(p,TRIM,(0,-1.288,z),(1.024,.026,.039))
    for sign in (-1,1):
        box(p,GOLD,(sign*.552,-1.252,1.332),(.124,.083,.47))
        box(p,TRIM,(sign*.49,-1.286,1.323),(.029,.033,.416))
        box(p,BONNET,(sign*.622,-.918,1.009),(.06,.753,.135))
        box(p,GLASS,(sign*.606,-.934,1.32),(.016,.54,.49))
        for y in (-1.207,-.656):
            rod(p,GOLD,(sign*.609,y,1.041),(sign*.604,y,1.643),.034)
        box(p,TRIM,(sign*.652,-.963,1.067),(.016,.654,.017))
        box(p,GOLD,(sign*.636,-.206,.583),(.04,.541,.422))
        box(p,BONNET,(sign*.649,-.207,.571),(.024,.525,.365))
        box(p,TRIM,(sign*.663,-.21,.793),(.032,.563,.041))
        box(p,ALLOY,(sign*.666,-.326,.713),(.013,.143,.031))
        box(p,TRIM,(sign*.662,-.234,1.617),(.023,1.971,.016))


def driver(p):
    """A seated driver in a khaki uniform, wrists aligned with the grips."""
    loft(p,SHIRT,(0,.248,0),[(.709,.161,.122),(.863,.155,.117),
         (1.079,.195,.128,0,.023),(1.133,.159,.111,0,.027),
         (1.158,.072,.073,0,.032)],12)
    rod(p,SKIN,(0,.274,1.123),(0,.309,1.247),.057)
    loft(p,SKIN,(0,.31,0),[(1.193,.047,.065,0,.031),(1.238,.081,.094),
          (1.332,.091,.108),(1.388,.075,.091)],12)
    loft(p,HAIR,(0,.298,0),[(1.305,.093,.072,0,-.022),
          (1.365,.097,.117),(1.412,.083,.102),(1.434,.049,.065)],12)
    rod(p,SKIN,(0,.405,1.302),(0,.432,1.273),.013,6,.017)
    rod(p,HAIR,(-.033,.411,1.256),(.033,.411,1.256),.008,6)
    for s in (-1,1):
        rod(p,SKIN,(.076*s,.307,1.278),(.096*s,.307,1.316),.018,6)
        rod(p,HAIR,(.02*s,.416,1.316),(.053*s,.405,1.318),.006,6)
        rod(p,SHIRT,(.146*s,.264,1.075),(.224*s,.30,.921),.075,9,.069)
        rod(p,SKIN,(.214*s,.292,.951),(.245*s,.345,.907),.054)
        rod(p,SKIN,(.245*s,.345,.907),(.246*s,.436,1.013),.053,9,.032)
        cushion(p,SKIN,(.248*s,.451,1.019),.05,.043,.086)
        rod(p,KHAKI,(.079*s,.241,.762),(.176*s,.483,.707),.095,10,.076)
        rod(p,KHAKI,(.176*s,.483,.722),(.182*s,.468,.482),.073,9,.058)
        cushion(p,LEATHER,(.181*s,.478,.454),.064,.123,.089)


FINISHES = [
    ([1,1,1],.08,.54), ([1,1,1],.6,.26), ([.32,.58,.68],.18,.11),
    ([1,.87,.58],0,.24), ([1,.15,.03],0,.28)
]


def model(electric=False):
    """Batch by finish and add linear vertex colours to the shared GLB layout."""
    colours = defaultdict(bytearray)
    def merge(source,target,mesh):
        for color,(points,faces) in source.items():
            mat = 0 if mesh else {ALLOY:1,STEEL:1,MIRROR:1,GLASS:2,LAMP:3,BRAKE:4}.get(color,0)
            v,f = target[mat]
            start = len(v)
            v.extend(points)
            f.extend((a+start,b+start,c+start) for a,b,c in faces)
            if mat<2:
                rgb = [round(255*((c/255+.055)/1.055)**2.4) for c in color]
                colours[mesh,mat].extend(bytes([*rgb,255])*len(points))

    def assemble(node):
        p = batch()
        chassis(p,electric)
        cabin(p,electric)
        (metal_roof if electric else roof)(p)
        driver(p)
        merge(p,node("body",[0,0,0]),0)
        w = batch()
        wheel(w)
        merge(w,node("frontWheel",WHEELS["frontWheel"],0),1)

    raw = build(assemble,FINISHES,lights=False)
    n = struct.unpack_from("<I",raw,12)[0]
    doc = json.loads(raw[20:20+n])
    binary = bytearray(raw[n+28:])
    for i,mesh in enumerate(doc["meshes"]):
        for primitive in mesh["primitives"]:
            stream = colours.get((i,primitive["material"]))
            if not stream:
                continue
            primitive["attributes"]["COLOR_0"] = len(doc["accessors"])
            doc["accessors"].append(dict(bufferView=len(doc["bufferViews"]),count=len(stream)//4,
                                        componentType=5121,type="VEC4",normalized=True))
            doc["bufferViews"].append(dict(buffer=0,byteLength=len(stream),byteOffset=len(binary)))
            binary.extend(stream)
    materials = doc["materials"]
    for m in materials:
        del m["emissiveFactor"]
    materials[2].update(doubleSided=True,alphaMode="BLEND")
    materials[2]["pbrMetallicRoughness"]["baseColorFactor"][3] = .22
    materials[3]["emissiveFactor"] = [1,.87,.57]
    materials[4]["emissiveFactor"] = [.55,.018,.002]
    for name in ("leftWheel","rightWheel"):
        doc["nodes"][0]["children"].append(len(doc["nodes"]))
        doc["nodes"].append(dict(name=name,translation=WHEELS[name],mesh=1))
    doc["buffers"][0]["byteLength"] = len(binary)
    head = json.dumps(doc,separators=(",",":")).encode()
    head += b" "*(-len(head)%4)
    return (struct.pack("<4sIII4s",b"glTF",2,28+len(head)+len(binary),len(head),b"JSON")
            +head+struct.pack("<I4s",len(binary),b"BIN\0")+binary)


if __name__ == "__main__":
    (ROOT/"rickshaw.glb").write_bytes(model())
    (ROOT/"rickshaw-electric.glb").write_bytes(model(True))
