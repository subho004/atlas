"""Small scenery meshes. Local X follows the path and positive Y points left."""
from math import cos, pi, sin

IRON = (53,61,60)
STONE = (174,168,151)
PAINT = (213,206,186)
DARK = (43,42,40)
LAMP = (252,236,176)
CUBE = (0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7)


class Frame:
    def __init__(self, mesh, height, origin, direction):
        self.mesh, self.height = mesh, height
        self.x,self.y = origin
        self.u,self.v = direction
        self.base = height(*origin)

    def xy(self,x,y):
        return self.x+self.u*x-self.v*y,self.y+self.v*x+self.u*y

    def point(self,x,y,z):
        return (*self.xy(x,y),self.base+z)

    def box(self, color, x,y,z, length,width,height, follow=False, taper=1, shift=0):
        pts = []
        for top in (0,1):
            for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                factor = (taper if top else 1)*.5
                a,b = self.xy(x+i*length*factor+shift*top,y+j*width*factor)
                pts.append((a,b,(self.height(a,b) if follow else self.base)+z+height*top))
        self.mesh.add(pts,color,CUBE,ao=[.62]*4+[1]*4)

    def panel(self,color,x,y,z,length,width):
        pts = [self.xy(x+i*length/2,y+j*width/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        self.mesh.add([(a,b,self.height(a,b)+z) for a,b in pts],color)


def railing(frame, length):
    box=frame.box
    box(STONE,0,0,-.07,length+.015,.22,.27,True)
    for z in (.42,.76,1.09):
        box(IRON,0,0,z,length+.035,.066,.064,True)
    box((169,156,125),0,0,1.154,length+.08,.079,.028,True)
    for x in (-length/2,length/2):
        box(IRON,x,0,.19,.088,.088,.98,True)
        box((131,129,120),x,0,.17,.16,.16,.15,True)


def bench(f,wood):
    # The back is on the side away from the path.
    for x in (-.69,.69):
        f.box(IRON,x,0,-.06,.105,.49,.46)
        f.box(IRON,x,.215,.39,.064,.064,.52)
    for i in range(4):
        f.box(wood,0,i*.125-.19,.40,1.88,.107,.066)
    for i in range(3):
        f.box(wood,0,.19,.53+i*.14,1.88,.075,.119)


def litter_bin(f):
    for x,col in [(-.21,(55,115,96)),(.21,(57,98,141))]:
        f.box(col,x,0,.09,.344,.38,.66,taper=1.12)
        f.box(DARK,x,0,.75,.39,.42,.06)
        f.box(col,x,0,.81,.4,.43,.11,taper=.73)
        f.box(PAINT,x,-.198,.51,.19,.025,.093)
    f.box(IRON,0,0,-.06,.07,.09,.98)
    f.box(IRON,0,0,.06,.76,.12,.05)


def lantern(f):
    f.box(IRON,0,0,-.12,.185,.185,.53,taper=.72)
    f.box(IRON,0,0,.40,.098,.098,2.53,taper=.68)
    f.box(IRON,0,0,2.93,.18,.18,.12,taper=1.63)
    f.box(LAMP,0,0,3.05,.25,.25,.32,taper=1.21)
    f.box(IRON,0,0,3.37,.45,.45,.17,taper=.13)


def cabinet(f):
    f.box(STONE,0,0,-.08,.94,.51,.24)
    f.box((132,145,134),0,0,.15,.8,.41,1.02)
    f.box((84,98,88),0,0,1.17,.87,.49,.065)
    f.box(IRON,0,-.21,.16,.02,.03,.98)
    for x in (-.205,.205):
        for i in range(4):
            f.box(IRON,x,-.211,.83+i*.052,.26,.025,.021)
    f.box((223,168,57),.21,-.212,.58,.18,.025,.135)


def blades(f,x,y,z,rng,size,count):
    for i in range(count):
        angle = i*2.4
        u,v = cos(angle),sin(angle)
        r = size*rng.uniform(.14,.59)
        a,b = x+r*u,y+r*v
        h = size*rng.uniform(.45,1.1)
        w = size*.048
        f.mesh.add([f.point(a-w*v,b+w*u,z), f.point(a+w*v,b-w*u,z),
                    f.point(a+.38*u*size,b+.38*v*size,z+h)],
                   rng.choice([(125,140,59),(142,150,72),(93,103,44),(178,159,86)]),
                   (0,1,2,2,1,0),ao=(.35,.4,1.1))


def planter(f,rng):
    f.box(rng.choice([STONE,(151,87,60),(120,110,97)]),0,0,-.04,1.38,.57,.53,taper=1.08)
    f.box((83,61,43),0,0,.49,1.35,.51,.035)
    for x in (-.47,0,.47):
        blades(f,x,0,.51,rng,.51,14)
        for j in range(3):
            f.box(rng.choice([(218,158,44),(214,108,92)]),x+j*.087,0,.83+rng.random()*.14,.09,.075,.08,taper=.62)


def shore(f,rng):
    for _ in range(rng.randint(2,5)):
        size=rng.uniform(.27,.84)
        f.box(rng.choice([(125,118,96),(111,107,91),(161,151,124)]),
              rng.uniform(-.9,.9),rng.uniform(-.28,.28),-.12,size,size*.8,size*.67,
              True,rng.uniform(.38,.8),rng.uniform(-.15,.15))
    for x in (-.5,.02,.56):
        blades(f,x,rng.uniform(-.23,.23),0,rng,rng.uniform(.37,1.31),15)


def crossing(f,width):
    count=int((width-.75)/.72)
    for i in range(count):
        f.panel(PAINT,0,(i-(count-1)*.5)*.72,.139,2.55,.37)
    f.panel(PAINT,2.21,width*.24,.141,.28,width*.46)


def grille(f):
    f.panel(DARK,0,0,.118,.84,.33)
    for i in range(7):
        f.panel((121,118,110),i*.12-.36,0,.144,.058,.305)


def wheel(f,x,y,side):
    # Two tyre rims and a recessed alloy disc around the axle.
    points,indices=[],[]
    for radius,offset in [(.303,0),(.303,.096),(.204,.104),(.183,.116)]:
        for j in range(10):
            t=j*pi/5
            points.append(f.point(x+radius*cos(t),y+side*offset,.39+radius*sin(t)))
    for i in range(30):
        b=i+1 if i%10!=9 else i-9
        indices.extend((i,b,b+10,i,b+10,i+10))
    indices.extend(v for j in range(31,39) for v in (30,j,j+1))
    if side==1:
        indices.reverse()
    f.mesh.add(points,DARK,indices)
    disc=[f.point(x+.175*cos(i*pi/5),y+side*.121,.39+.175*sin(i*pi/5)) for i in range(10)]
    f.mesh.add(disc,(165,165,157),[k for j in range(1,9) for k in ((0,j+1,j) if side>0 else (0,j,j+1))])


def car(f,rng):
    color=rng.choice([(218,219,211),(73,81,85),(191,196,191),(49,58,74),
                      (158,57,48),(238,235,220),(89,115,134)])
    length=rng.uniform(3.7,4.34)
    h=rng.choice([.53,.63,.69])
    # Continuous painted shoulder line below a narrower glazed cabin.
    f.box(DARK,0,0,.256,length-.12,1.6,.18)
    f.box(color,0,0,.4,length,1.71,.51,taper=.95)
    f.box((46,66,76),-.18,0,.903,length*.73,1.6,h,taper=.76,shift=-.15)
    f.box(color,-.33,0,.9+h,length*.57,1.26,.09,taper=.87)
    for side in (-1,1):
        for x in (-.316*length,.316*length):
            wheel(f,x,.78*side,side)
        f.box(DARK,-.27,.712*side,.91,.094,.19,h)
        f.box(color,.83,.88*side,.95,.22,.21,.13,taper=.76)
        for x in (.33,-.73):
            f.box(IRON,x,.846*side,.735,.18,.032,.04)
        for end,col in [(-1,(174,47,39)),(1,(227,224,207))]:
            f.box(col,end*length*.487,.59*side,.706,.087,.39,.12)
    f.box(DARK,length*.489,0,.522,.13,.83,.26)
    for end in (-1,1):
        f.box(PAINT,end*length*.502,0,.526,.035,.44,.11)


def kerb(f,length):
    f.box(STONE,0,0,.034,length,.19,.14,True)


def crossing_sign(f):
    f.box(IRON,0,0,-.09,.085,.085,2.6)
    for i in range(3):
        f.box((230,182,61),0,0,.25+i*.34,.095,.095,.17)
    f.box(PAINT,0,0,1.87,.068,.71,.73)
    f.box((35,79,132),0,0,1.895,.079,.66,.68)
    for side in (-1,1):
        pts=[f.point(.046*side,y,z) for y,z in [(-.29,1.96),(.29,1.96),(0,2.51)]]
        f.mesh.add(pts,PAINT,(0,1,2) if side==1 else (0,2,1))
    f.box(DARK,0,0,2.19,.11,.062,.13)
    f.box(DARK,0,0,2.337,.11,.066,.067)
    for i in (-1,1):
        f.box(DARK,0,i*.088,2.02,.11,.048,.12)
        f.box(DARK,0,i*.052,2.11,.11,.087,.043)
        f.box(DARK,0,i*.063,2.214,.11,.093,.04)
