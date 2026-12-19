"""Original Indian street dog. The 23-joint bind pose is in metres, +Y forward."""
from math import exp, hypot, pi, sin

from canine_mesh import blend, Coat, mix, smooth
from pilot import ROOT


SIDES = [("left",-1),("right",1)]
GINGER = (181,118,71)
BUFF = (221,171,119)
CREAM = (230,203,164)
DARK = (96,57,37)
LIP = (42,30,28)


def skeleton(m):
    m.bone("hips",[0,0,0])
    m.bone("chest",[0,.125,0],"hips")
    m.bone("neck",[0,.098,.041],"chest")
    m.bone("head",[0,.120,.108],"neck")
    m.bone("tail",[0,-.264,.049],"hips")
    m.bone("tailMid",[0,-.111,.043],"tail")
    m.bone("tailTip",[0,-.032,.109],"tailMid")
    for side,s in SIDES:
        m.bone(side+"Ear",[s*.046,0,.049],"head")
        front,rear = side+"Front",side+"Rear"
        m.bone(front+"Upper",[s*.065,.080,-.010],"chest")
        m.bone(front+"Lower",[0,-.098,-.175],front+"Upper")
        m.bone(front+"Paw",[0,.093,-.212],front+"Lower")
        m.bone(rear+"Upper",[s*.068,-.195,0],"hips")
        m.bone(rear+"Lower",[0,.086,-.155],rear+"Upper")
        m.bone(rear+"Hock",[0,-.133,-.142],rear+"Lower")
        m.bone(rear+"Paw",[0,.032,-.100],rear+"Hock")


def coat(color,x,y,z):
    # A subtle change in the direction of guard hairs along the spine.
    shade = 1+.032*sin(y*173+z*63)*sin(z*289+x*378)+.022*sin(x*425-z*251+y*90)
    return tuple(c*shade for c in color)


def trunk(m):
    # Dorsal Y,Z and ventral Y,Z pairs tilt the sections through the throat.
    def section(row,u,v):
        top,h,bottom,l,w = row
        f = (v+1)*.5
        x = u*w*(1-.08*v)
        y = top*(1-f)+bottom*f
        z = h*(1-f)+l*f
        color = mix(GINGER,BUFF,smooth(v+.44))
        color = mix(color,DARK,.31*smooth(-v*1.7-.69))
        color = mix(color,CREAM,smooth((v-.58)*3.5))
        def spot(px,py,pz,sx,sy,sz):
            return exp(-((abs(x)-px)/sx)**2-((y-py)/sy)**2-((z-pz)/sz)**2)
        if top < .176:
            bones = blend("hips","chest",(y+.135)/.28)
        elif top < .290:
            bones = blend("chest","neck",(top-.176)/.114)
        else:
            bones = blend("neck","head",(top-.290)/.044)
            color = mix(color,(65,38,24),spot(.047,.415,.164,.027,.027,.023))
            color = mix(color,BUFF,.86*spot(.044,.401,.185,.033,.035,.013))
            color = mix(color,DARK,.91*smooth((y-.417)/.070))
            color = mix(color,CREAM,.66*smooth((y-.434)/.034)*smooth(v*2))
            color = mix(color,LIP,.92*spot(.028,.479,.091,.046,.046,.015))
            if .31 < v < .37 and y<.508:
                color = mix(color,LIP,smooth((y-.437)/.021))
        return (x,y,z),coat(color,x,y,z),bones
    m.shape([
        (-.290,.022,-.290,-.005,.023),(-.281,.05,-.281,-.049,.046),
        (-.262,.072,-.262,-.076,.070),(-.227,.087,-.227,-.090,.084),
        (-.191,.092,-.191,-.096,.088),(-.155,.090,-.155,-.091,.085),
        (-.115,.087,-.115,-.085,.076),(-.078,.081,-.078,-.082,.070),
        (-.04,.077,-.04,-.092,.072),(.007,.079,.007,-.112,.078),
        (.052,.087,.052,-.136,.089),(.093,.096,.093,-.152,.094),
        (.13,.101,.13,-.156,.094),(.16,.106,.16,-.154,.093),
        (.183,.107,.192,-.147,.091),(.199,.11,.222,-.134,.087),
        (.217,.116,.249,-.117,.082),(.231,.125,.275,-.091,.079),
        (.245,.14,.290,-.055,.077),(.259,.154,.303,-.017,.072),
        (.275,.174,.317,.022,.069),(.292,.194,.331,.054,.067),
        (.308,.209,.349,.066,.067),(.323,.218,.365,.075,.070),
        (.342,.222,.385,.078,.072),(.361,.220,.403,.076,.072),
        (.377,.216,.420,.075,.071),(.393,.207,.436,.073,.065),
        (.405,.197,.448,.071,.059),(.416,.181,.461,.069,.053),
        (.425,.165,.473,.068,.047),(.436,.153,.48,.067,.043),
        (.451,.143,.491,.068,.041),(.47,.136,.503,.072,.040),
        (.487,.131,.510,.077,.038),(.496,.128,.514,.084,.036),
        (.505,.126,.516,.09,.033),(.515,.117,.517,.098,.024),
    ],32,section,[t for a in (.278,.323,.366) for t in [a,pi-a]])


def ears(m,side,s):
    def fold(row,u,v):
        x,y,z,w,thick = row
        # The rim curves toward the snout, leaving a shaded cup.
        pos = (x*s+u*w,y+thick*v+.009*u*u-s*.41*u*w,z)
        color = mix((74,41,31),GINGER,smooth(-v+.7))
        color = mix(color,(68,40,34),.74*smooth((z-.217)*20))
        return pos,color,blend("head",side+"Ear",(z-.173)/.04)
    m.shape([
        (.042,.349,.166,.023,.019),(.048,.340,.186,.030,.022),
        (.055,.336,.201,.033,.018),(.061,.329,.216,.029,.014),
        (.071,.323,.232,.023,.011),(.077,.317,.249,.017,.010),
        (.080,.316,.259,.011,.007),(.079,.319,.265,.004,.003)
    ],14,fold)


def face(m):
    for side,s in SIDES:
        ears(m,side,s)
        # Lid, dark iris, a small specular dot, then a tapered lip crease.
        for dy,radius,depth,h,color in [(0,.016,.008,.010,LIP),
                                         (.002,.011,.007,.008,(97,60,31)),
                                         (.004,.006,.006,.006,(17,15,14))]:
            m.oval("head",(s*(.044+dy*.4),.419+dy*.8,.159+dy*.5),
                   (radius,depth,h),color,-s*.49,tilt=.49)
        m.oval("head",(s*.047,.426,.165),(.0017,.0017,.0017),(183,169,147),count=6)
    m.oval("head",(0,.513,.117),(.029,.019,.019),(40,32,28),count=14)
    for _,s in SIDES:
        m.oval("head",(s*.013,.528,.119),(.007,.005,.004),(18,17,17),-s*.38,8)


def tail(m):
    # A tapered curl sweeps back over the croup.
    curve = [(-.245,.043,.022),(-.267,.049,.025),(-.298,.054,.024),
             (-.330,.062,.024),(-.356,.075,.023),(-.375,.092,.022),
             (-.391,.114,.022),(-.403,.142,.022),(-.410,.17,.023),
             (-.407,.201,.024),(-.394,.227,.024),(-.374,.243,.023),
             (-.35,.246,.022),(-.328,.238,.02),(-.312,.221,.017),
             (-.309,.2,.014),(-.315,.182,.011),(-.325,.170,.005),
             (-.332,.166,.002)]
    def ring(i,u,v):
        y,z,w = curve[i]
        a,b = curve[max(0,i-1)],curve[min(len(curve)-1,i+1)]
        dy,dz = b[0]-a[0],b[1]-a[1]
        r = w*v/hypot(dy,dz)
        p = (w*u,y+r*dz,z-r*dy)
        color = mix(GINGER,BUFF,smooth(v+.3))
        color = mix(color,CREAM,smooth((i-13)/3))
        if i<3:
            bones = blend("hips","tail",i/2)
        elif i<8:
            bones = blend("tail","tailMid",(i-3)/4)
        else:
            bones = blend("tailMid","tailTip",(i-8)/3)
        return p,coat(color,*p),bones
    m.shape(range(len(curve)),12,ring)


FORE = [
    (-.171,.143,.029,.047),(-.188,.141,.027,.042),
    (-.206,.146,.026,.035),(-.226,.152,.025,.031),(-.247,.157,.023,.029),
    (-.281,.163,.019,.023),(-.313,.167,.016,.019),(-.331,.169,.016,.018),
    (-.347,.171,.019,.021),(-.362,.175,.018,.019),(-.38,.185,.017,.018),
    (-.396,.199,.021,.022)
]
HIND = [
    (-.165,-.158,.037,.067),(-.185,-.172,.033,.058),
    (-.209,-.192,.030,.048),(-.242,-.215,.023,.032),(-.268,-.234,.019,.028),
    (-.286,-.242,.019,.025),(-.30,-.242,.02,.023),(-.314,-.239,.018,.019),
    (-.339,-.231,.015,.018),(-.36,-.224,.016,.018),(-.385,-.216,.018,.019),
    (-.397,-.210,.021,.022)
]


def leg(m,side,s,front):
    x = s*(.065 if front else .068)
    link = side+("Front" if front else "Rear")
    paw = link+"Paw"
    def section(row,u,v):
        z,y,w,d = row
        p = (x+u*w,y-d*v,z)
        tint = mix(GINGER,BUFF,.38+.36*v)
        tint = mix(tint,CREAM,.87*smooth((-z-.321)/.056))
        if z > -.244 or (front and z > -.36):
            bones = blend(link+"Upper",link+"Lower",((-z-.131) if front else (-z-.108))/.097)
        elif not front and z > -.36:
            bones = blend(link+"Lower",link+"Hock",(-z-.25)/.084)
        else:
            bones = blend(link+("Lower" if front else "Hock"),paw,(-z-.368)/.041)
        return p,coat(tint,*p),bones
    start = len(m.vertices)
    lo,hi = (11,17) if front else (3,7)
    mid = (lo+hi)//2
    # The 32 radial samples plus six lip samples put the mirrored seam at 22.
    def idx(j,k):
        return 38*j+((22-k if s<0 else k)%38)
    cut = {idx(j,k) for j in range(lo,hi+1) for k in range(-2,9)}
    m.triangles = [f for f in m.triangles if not all(i in cut for i in f)]
    seam = ([idx(j,-2) for j in range(mid,lo,-1)]
          + [idx(lo,k) for k in range(-2,8)]
          + [idx(j,8) for j in range(lo,hi)]
          + [idx(hi,k) for k in range(8,-2,-1)]
          + [idx(j,-2) for j in range(hi,mid,-1)])
    if s<0:
        pivot = len(seam)//2
        seam = [seam[(pivot-i)%len(seam)] for i in range(len(seam))]
    m.shape(FORE if front else HIND,len(seam)//2,section)
    m.sleeve(seam,start,len(seam)//2,s,front)
    y = .200 if front else -.210
    def pad(row,u,v):
        z,offset,width,depth = row
        p = x+u*width,y+offset+v*depth,z-.397
        return p,mix((102,72,52),CREAM,smooth((z+.032)/.015)),paw
    m.shape([(-.033,.015,.021,.027),(-.028,.018,.026,.034),
             (-.017,.016,.029,.035),(-.002,.008,.025,.026),
             (.011,.001,.018,.018),(.018,-.005,.013,.012)],14,pad)
    for i in range(4):
        dx = (i-1.5)*.013
        ahead = .045 if i in [1,2] else .037
        m.oval(paw,(x+dx,y+ahead,-.414),(.0078,.014,.013),(222,189,150),count=7)
        m.oval(paw,(x+dx,y+ahead+.012,-.420),(.003,.005,.003),(93,75,61),count=6)


def model():
    mesh = Coat()
    skeleton(mesh)
    trunk(mesh)
    face(mesh)
    tail(mesh)
    for side,s in SIDES:
        for front in (True,False):
            leg(mesh,side,s,front)
    return mesh.glb()


if __name__ == "__main__":
    (ROOT/"canine.glb").write_bytes(model())
