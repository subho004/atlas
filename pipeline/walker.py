"""Build a clothed hiker with a CC0 MakeHuman head and jointed outdoor gear."""
from hashlib import sha256
from math import cos,sin,pi
from pathlib import Path
import sys

from pilot import build, loft, shell, ROOT

# MakeHuman base.obj at a8bc2d54ff0ac92e78ff71431b1023eda42bf482.
SOURCE_SHA="8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c"
COAT,PANTS,BOOT,TRIM,SCARF,SKIN,HAIR,GLASS,LEATHER,METAL=range(10)
FINISHES=[
    ([.044,.074,.092],0,.89),([.055,.052,.05],0,.87),([.019,.017,.015],0,.61),
    ([.54,.43,.236],.28,.46),([.36,.061,.023],0,.87),([.38,.179,.086],0,.73),
    ([.018,.011,.009],0,.96),([.013,.034,.048],.57,.15),([.152,.071,.034],.08,.66),
    ([.193,.206,.219],.76,.26)]


def face(head,source):
    assert sha256(source).hexdigest()==SOURCE_SHA
    vertices,faces=head[SKIN]
    points=[]
    lookup={}
    group=""
    for row in source.decode().splitlines():
        tokens=row.split()
        if not tokens:
            continue
        if tokens[0]=="v":
            x,y,z=map(float,tokens[1:4])
            points.append((-x*.105,(z-.16)*.105,(y-5.9)*.105))
        if tokens[0]=="g":
            group=tokens[1]
        if group!="body" or tokens[0]!="f":
            continue
        ids=[int(token.split("/")[0])-1 for token in tokens[1:]]
        if any(points[k][2]<-.016 or abs(points[k][0])>.14 for k in ids):
            continue
        for k in ids:
            if k not in lookup:
                lookup[k]=len(vertices)
                vertices.append(points[k])
        for i in range(1,len(ids)-1):
            faces.append((lookup[ids[0]],lookup[ids[i]],lookup[ids[i+1]]))
    for s in (-1,1):
        shell(head,GLASS,s*.036,.139,.144,.037,.018,.047)
        shell(head,BOOT,s*.077,.074,.146,.005,.067,.009)
    shell(head,BOOT,0,.147,.15,.019,.009,.008)
    shell(head,HAIR,0,-.036,.152,.091,.087,.146)
    loft(head,HAIR,(0,0,0),[(.175,.093,.116),(.211,.094,.119),(.247,.081,.106),
                              (.27,.053,.082),(.282,.014,.02)],28,.93)
    for i in range(39):
        t=i*2*pi/39
        shell(head,HAIR,.084*cos(t),.103*sin(t),.202+.008*cos(t*9),.014,.018,.061)
    shell(head,HAIR,0,.119,.081,.029,.009,.009)


def fabric(part,mat,x,y,z,profile):
    # Break up the outline with elliptical folds and offset seams.
    points,_=part[mat]
    start=len(points)
    count=32
    loft(part,mat,(x,y,z),profile,count,.89)
    for i in range(start,len(points)):
        a,b,c=points[i]
        t=(i-start)%count*2*pi/count
        ripple=1+.036*cos(t*6+5*c)+.017*sin(t*9-21*c)
        points[i]=[x+(a-x)*ripple,y+(b-y)*ripple,c+.006*sin(3*t+c*22)]


def jacket(body):
    fabric(body,COAT,0,0,0,[(-.115,.167,.126),(-.083,.185,.131),(-.061,.167,.119),
        (.035,.17,.126),(.063,.182,.133),(.085,.169,.126),(.108,.179,.131),(.13,.162,.124),
        (.19,.169,.126),(.232,.168,.122),(.298,.191,.132),(.391,.216,.14),(.457,.233,.129),
        (.505,.19,.114),(.534,.102,.094)])
    shell(body,BOOT,0,.127,.20,.008,.011,.581)
    shell(body,SCARF,0,0,.527,.127,.124,.113)
    shell(body,SCARF,0,.022,.557,.126,.115,.055)
    shell(body,BOOT,0,-.126,.286,.156,.082,.42)
    fabric(body,LEATHER,0,-.175,.265,[(-.205,.126,.064),(-.168,.159,.084),(-.052,.152,.086),
        (.081,.154,.081),(.138,.146,.08),(.192,.124,.058)])
    shell(body,PANTS,0,-.246,.202,.118,.035,.179)
    shell(body,LEATHER,0,-.26,.255,.116,.024,.052)
    shell(body,TRIM,0,-.286,.257,.037,.005,.021)
    for s in (-1,1):
        shell(body,BOOT,s*.125,.108,.32,.035,.03,.344,.65,(s*.022,-.032))
        shell(body,METAL,s*.13,.131,.32,.027,.013,.046)
        shell(body,BOOT,s*.146,-.02,.48,.032,.117,.087)
        shell(body,BOOT,s*.088,-.247,.377,.015,.018,.178)
        shell(body,TRIM,s*.088,-.266,.343,.019,.008,.027)
        shell(body,COAT,s*.162,-.159,.182,.033,.049,.157)
        shell(body,METAL,s*.162,-.159,.292,.024,.027,.065)


def arm(upper,fore,s):
    fabric(upper,COAT,0,0,0,[(-.328,.07,.074),(-.292,.067,.068),(-.271,.08,.073),
        (-.25,.068,.064),(-.224,.072,.069),(-.15,.073,.082),(-.08,.084,.093),
        (-.028,.088,.098),(.025,.077,.08),(.06,.048,.049)])
    shell(upper,LEATHER,s*.074,0,-.109,.014,.039,.077)
    fabric(fore,COAT,0,0,0,[(-.267,.046,.046),(-.231,.061,.059),(-.214,.053,.05),
        (-.19,.064,.059),(-.12,.06,.063),(-.065,.069,.074),(-.021,.065,.068),(.02,.061,.064)])
    shell(fore,BOOT,0,0,-.257,.053,.055,.064)
    shell(fore,LEATHER,0,0,-.333,.036,.051,.117)
    for i in range(4):
        shell(fore,BOOT,0,(i-1.5)*.02,-.407,.022,.01,.084-.007*abs(i-2))
    shell(fore,BOOT,-s*.024,.047,-.357,.018,.018,.076)


def legs(thigh,shin,foot,s):
    fabric(thigh,PANTS,0,0,0,[(-.476,.066,.079),(-.419,.079,.087),(-.397,.066,.081),
        (-.371,.077,.087),(-.341,.076,.084),(-.191,.088,.097),(-.067,.104,.119),(.04,.096,.108)])
    shell(thigh,PANTS,s*.081,-.008,-.236,.019,.074,.162)
    shell(thigh,BOOT,s*.1,-.008,-.18,.006,.068,.026)
    fabric(shin,PANTS,0,0,0,[(-.401,.053,.06),(-.381,.068,.071),(-.362,.062,.065),
        (-.34,.075,.071),(-.30,.062,.068),(-.21,.067,.076),(-.149,.076,.083),
        (-.117,.065,.074),(-.084,.078,.079),(-.052,.069,.072),(.02,.065,.072)])
    shell(foot,LEATHER,0,0,.018,.063,.081,.139)
    shell(foot,BOOT,0,.061,-.073,.068,.145,.046)
    shell(foot,LEATHER,0,.06,-.034,.066,.142,.075,1)
    for i in range(4):
        shell(foot,BOOT,0,.069+i*.017,.018-i*.007,.047,.005,.008)


def hiker(node,source):
    hips=node("hips",[0,0,0])
    shell(hips,PANTS,0,0,-.026,.173,.121,.163)
    jacket(node("chest",[0,0,0],0))
    face(node("head",[0,0,.547],1),source)
    for i,(s,name) in enumerate([(-1,"left"),(1,"right")]):
        first=3+5*i
        arm(node(name+"Arm",[s*.218,0,.437],1),node(name+"Elbow",[0,0,-.29],first),s)
        legs(node(name+"Leg",[s*.093,0,0],0),node(name+"Knee",[0,0,-.43],first+2),
             node(name+"Foot",[0,0,-.415],first+3),s)


if __name__=="__main__":
    source=Path(sys.argv[1]).read_bytes()
    (ROOT/"walker.glb").write_bytes(build(lambda node:hiker(node,source),FINISHES,False))
