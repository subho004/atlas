"""Single-draw vehicles. UV0 stores each wheel pivot in the longitudinal plane."""
import json
import struct
from math import cos, sin, pi

from pilot import build, loft
from rickshaw import batch, box, cushion, panel, rod

# The shader replaces these authoring colours with a seeded finish.
PAINT=(239,5,241)
FABRIC=(5,240,5)
GLASS=(41,64,83)
RUBBER=(26,28,29)
PLASTIC=(53,57,62)
CHROME=(192,198,195)
WHEEL=(118,126,131)
HEAD=(255,250,190)
TAIL=(239,24,14)
BLINK=(255,113,5)
IVORY=(224,224,213)
PLATE=(239,174,26)
BLUE=(23,91,154)
RED=(174,31,24)


def vehicle(body,wheels,tyre=None,attachments=()):
    colors=bytearray()
    pivots=bytearray()

    def assemble(node):
        vertices,faces=node("body",[0,0,0])[0]
        def add(parts,pivot=(0,0),tip=None):
            for rgb,(v,f) in parts.items():
                start=len(vertices)
                vertices.extend(v)
                faces.extend((a+start,b+start,c+start) for a,b,c in f)
                pixel=[round(255*((c/255+.055)/1.055)**2.4) for c in rgb]
                colors.extend(bytes([*pixel,255])*len(v))
                if tip is None:
                    pivots.extend(struct.pack('<ff',*pivot)*len(v))
                else:
                    # A rod has equal rings at the root and tip.
                    for tag in (pivot,tip):
                        pivots.extend(struct.pack('<ff',*tag)*(len(v)//2))
        add(body)
        for part,base,tip in attachments:
            add(part,base,tip)
        for x,y,r,w in wheels:
            p=batch()
            (tyre or wheel)(p,x,y,r,w)
            add(p,(y,r))

    raw=build(assemble,[([1,1,1],.08,.42)],False)
    n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n])
    doc['materials'][0].pop('emissiveFactor')
    binary=bytearray(raw[28+n:])
    attr=doc['meshes'][0]['primitives'][0]['attributes']
    for key,stream,typ,size in [('COLOR_0',colors,'VEC4',4),('TEXCOORD_0',pivots,'VEC2',8)]:
        attr[key]=len(doc['accessors'])
        doc['accessors'].append(dict(bufferView=len(doc['bufferViews']),count=len(stream)//size,
                                    componentType=5121 if size==4 else 5126,type=typ,normalized=size==4))
        doc['bufferViews'].append(dict(buffer=0,byteLength=len(stream),byteOffset=len(binary)))
        binary.extend(stream)
    doc['buffers'][0]['byteLength']=len(binary)
    head=json.dumps(doc,separators=(',',':')).encode()
    head+=b' '*(-len(head)%4)
    return (struct.pack('<4sIII4s',b'glTF',2,28+len(head)+len(binary),len(head),b'JSON')
            +head+struct.pack('<I4s',len(binary),b'BIN\0')+binary)


def wheel(p,x,y,r,w):
    """Tyre sidewalls, inset hub and five tapered spokes with brake disc."""
    z=r
    rod(p,RUBBER,(x-w*.48,y,z),(x+w*.48,y,z),r,24)
    for s in ([-1,1] if x==0 else [1 if x>0 else -1]):
        a=x+s*w*.47
        def disc(radius,depth,c):
            rod(p,c,(a,y,z),(a+depth*s,y,z),r*radius,20)
        disc(.73,.009,CHROME)
        disc(.66,.012,PLASTIC)
        disc(.43,.016,WHEEL)
        disc(.16,.03,CHROME)
        for i in range(5):
            t=i*2*pi/5
            rod(p,CHROME,(a+.023*s,y,z),(a+.017*s,y+.63*r*cos(t),z+.63*r*sin(t)),r*.068,5,r*.11)


def plate(p,y,z,w=.38,h=.114,colour=IVORY):
    """Registration recess with a dark two-cluster glyph treatment."""
    s=1 if y>0 else -1
    box(p,RUBBER,(0,y,z),(w+.024,.034,h+.021))
    box(p,colour,(0,y+s*.017,z),(w,.009,h))
    # A fictional series in the local two-letter layout. Tiny flush panels
    # avoid extruding hundreds of solids on each vehicle.
    for i,glyph in enumerate(("55655","25755","75557","27222","75147","11111","71717","74717")):
        for j,row in enumerate(glyph):
            for k in range(3):
                if int(row)&(4>>k):
                    a=(i*4+k-15)*(w/35)
                    x=-a*s
                    v=z+(2-j)*(h/7)
                    panel(p,RUBBER,[(x+s*dx*w/68,y+s*.024,v+dz*h/14)
                                   for dx,dz in ((1,-1),(-1,-1),(-1,1),(1,1))])
    for sign in (-1,1):
        rod(p,WHEEL,(sign*w*.475,y+s*.014,z),(sign*w*.475,y+s*.025,z),.005,5)


def badge(p,y,z,text='BMTC',height=.18):
    """Small block-letter bus destination board."""
    letters={'B':'656556','M':'577555','T':'722222','C':'344443','K':'556655',
             'I':'722227','A':'255755','X':'552255'}
    pixel=height/6
    box(p,RUBBER,(0,y,z),(pixel*(len(text)*4+2),.05,height*1.4))
    for i,letter in enumerate(text):
        for j,row in enumerate(letters[letter]):
            for k in range(3):
                if int(row)&(4>>k):
                    x=-(i*4+k-(2*len(text)-1))*pixel
                    box(p,PLATE,(x,y+.026,z+(2.5-j)*pixel),(.89*pixel,.008,.89*pixel))


def lamps(p,y,z,x,w,h):
    """Back plate with paired lamps, directional indicators and chrome reflector."""
    s=1 if y>0 else -1
    for u in (-1,1):
        cushion(p,PLASTIC,(u*x,y-s*.072,z),(w+.062)/2,.111,h+.053)
        box(p,RUBBER,(u*x,y,z),(w+.032,.056,h+.03))
        if y>0:
            box(p,WHEEL,(u*(x-w*.073),y+.026,z),(w*.79,.023,h))
            box(p,HEAD,(u*(x-w*.073),y+.041,z+h*.39),(w*.78,.011,.017))
            for i in (-1,1):
                cx=u*(x-w*.073+i*w*.186)
                r=min(h*.378,w*.156)
                rod(p,RUBBER,(cx,y+.031,z),(cx,y+.041,z),r,12)
                rod(p,CHROME,(cx,y+.042,z),(cx,y+.047,z),r*.85,12)
                rod(p,HEAD,(cx,y+.048,z),(cx,y+.052,z),r*.68,12)
        else:
            box(p,TAIL,(u*(x-w*.073),y-.026,z),(w*.79,.027,h))
            for t in (.26,-.26):
                box(p,RED,(u*(x-w*.073),y-.042,z+h*t),(w*.761,.004,.011))
        box(p,BLINK,(u*(x+w*.403),y+s*.028,z),(w*.16,.027,h))
        box(p,CHROME,(u*x,y+s*.033,z-h*.54),(w,.012,.012))


def arch(p,x,y,z,r,w):
    """Curved wheel arch painted with a shadowed inner return."""
    for j in range(12):
        a=j*pi/12
        b=(j+1)*pi/12
        def point(angle,excess,offset):
            return (x+offset,y+(r+excess)*cos(angle),z+(r+excess)*sin(angle))
        panel(p,PLASTIC,[point(a,.044,-w),point(a,.044,w),point(b,.044,w),point(b,.044,-w)])
        for s in (-1,1):
            pts=[point(a,.022,w*s),point(a,.073,w*s),point(b,.073,w*s),point(b,.022,w*s)]
            panel(p,PLASTIC,pts if s>0 else pts[::-1])


def mirrors(p,x,y,z):
    for s in (-1,1):
        rod(p,PLASTIC,(s*(x-.17),y,z-.04),(s*x,y,z),.02,6)
        cushion(p,PLASTIC,(s*x,y,z),.088,.046,.102)
        box(p,WHEEL,(s*x,y-.047,z),(.139,.009,.075))


def windows(p,bottom,top,bays):
    """Painted B pillars, raked glass and window rubbers between four corner posts."""
    def point(a,s,t):
        x,y0,y1,z=a
        return (x*s,y0+(y1-y0)*t,z)
    for s in (-1,1):
        for i in range(bays):
            a=i/bays
            b=(i+1)/bays
            face=[point(bottom,s,a),point(bottom,s,b),point(top,s,b),point(top,s,a)]
            panel(p,GLASS,face if s>0 else face[::-1])
            rod(p,PLASTIC,face[0],face[3],.036,6)
            rod(p,CHROME,face[0],face[1],.014,6)
        t=1 if s>0 else 0
        face=[point(bottom,1,t),point(bottom,-1,t),point(top,-1,t),point(top,1,t)]
        panel(p,GLASS,face if s>0 else face[::-1])
        rod(p,PLASTIC,face[0],face[1],.021,6)
        for i in (0,1):
            rod(p,PAINT,face[i],face[3-i],.044,7)
    rod(p,RUBBER,(-.54,bottom[2]+.025,bottom[3]+.017),
        (.07,bottom[2]-.05,bottom[3]+.092),.011,6)


def car(kind):
    from car_panels import passenger
    return passenger(kind)
