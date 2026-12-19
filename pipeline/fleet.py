"""Assemble local road users on the same metre scale as the street surface."""
from pilot import loft, ROOT
from car_panels import CUTS
import two_wheelers
import local_transport
from rickshaw import batch, box, cushion, rod
from fleet_parts import (PAINT, FABRIC, GLASS, RUBBER, PLASTIC, CHROME, WHEEL, HEAD,
                         TAIL, BLINK, IVORY, PLATE, BLUE, RED, plate, badge, lamps,
                         arch, mirrors, windows, vehicle, car)

BIKES=('scooter','bike','electric','courier')
CARS=tuple(CUTS)
BUSES=('airport','bus')
COMMERCIAL={'van':(4.41,1.94,2.20),'truck':(6.84,2.36,3.18),'waste':(5.15,2.24,2.64),
            'tanker':(7.48,2.44,3.06),'tipper':(6.56,2.40,2.99),'utility':(4.88,2.03,2.27),
            'ambulance':(4.82,2.03,2.39),'cargo':(3.12,1.55,1.88)}


def rider(p,kind,seat):
    """Clothed torso with articulated elbows, boots on the steps and full-face helmet."""
    skin=(124,82,59)
    jeans=(42,52,69)
    low=kind in ('scooter','electric')
    a=-.14
    lean=.048 if low else .17
    loft(p,FABRIC,(0,a,seat),[(0,.156,.123),(.09,.17,.129),(.183,.144,.111,0,.035),
        (.381,.196,.127,0,lean),(.489,.191,.112,0,lean),(.531,.112,.082,0,lean)],14,.8)
    rod(p,skin,(0,a+lean,seat+.502),(0,a+lean,seat+.61),.071)
    # Full helmet shell, visor, chin strap and rear reflector.
    q=a+lean+.041
    loft(p,PLASTIC,(0,q,seat),[(.544,.101,.132),(.578,.129,.156),
         (.74,.124,.14),(.802,.083,.096),(.818,.036,.051)],20,.73)
    cushion(p,RUBBER,(0,q+.085,seat+.676),.121,.082,.118)
    cushion(p,GLASS,(0,q+.092,seat+.676),.118,.079,.103)
    for sign in (-1,1):
        rod(p,WHEEL,(sign*.119,q+.04,seat+.67),(sign*.133,q+.04,seat+.67),.022,10)
        rod(p,PLASTIC,(sign*.132,q+.04,seat+.67),(sign*.136,q+.04,seat+.67),.012,8)
        rod(p,WHEEL,(sign*.049,q+.065,seat+.803),(sign*.03,q+.142,seat+.748),.012,7)
        rod(p,RUBBER,(sign*.046,q+.068,seat+.806),(sign*.03,q+.134,seat+.756),.009,6)
        if kind!='courier':
            rod(p,RUBBER,(sign*.14,a+lean+.112,seat+.423),(sign*.104,a+.104,seat+.207),.022,6)
            rod(p,PLASTIC,(sign*.137,a+lean+.122,seat+.414),(sign*.1,a+.113,seat+.221),.016,6)
            rod(p,RUBBER,(sign*.133,a+lean+.11,seat+.425),(sign*.146,a+lean-.056,seat+.5),.026,6)
        rod(p,PLASTIC,(sign*.26,.36,seat+.293),(sign*.28,.392,seat+.282),.049,6)
    for i in range(-1,2):
        box(p,RUBBER,(i*.022,q+.154,seat+.599),(.013,.008,.018))
    cushion(p,WHEEL,(0,q+.109,seat+.716),.104,.066,.018)
    box(p,IVORY,(0,q-.153,seat+.625),(.14,.011,.021))
    for s in (-1,1):
        rod(p,FABRIC,(s*.137,a+lean,seat+.44),(s*.22,.144,seat+.298),.068,9,.055)
        rod(p,FABRIC,(s*.22,.135,seat+.294),(s*.294,.445,1.041),.056,9,.042)
        cushion(p,skin,(s*.293,.438,1.048),.041,.052,.081)
        rod(p,jeans,(.086*s,a,seat+.052),(.166*s,.209,seat-.091),.104,10,.076)
        foot=.245 if low else .023
        rod(p,jeans,(.166*s,.203,seat-.084),(.172*s,foot,.354),.079,10,.054)
        cushion(p,PLASTIC,(.171*s,foot+.044,.321),.073,.139,.077)
        if kind!='courier':
            rod(p,RUBBER,(.13*s,a-.029,seat+.242),(.146*s,a+lean+.027,seat+.49),.038,7)
    if kind!='courier':
        cushion(p,PLASTIC,(0,a-.136,seat+.25),.151,.094,.414)
        box(p,RUBBER,(0,a-.222,seat+.179),(.217,.04,.171))
    else:
        # A pillion rack supports the insulated load. Keep the rider free
        # of a second pack and bind the reflective bands to the sleeves.
        box(p,PLASTIC,(0,-.676,seat-.044),(.48,.485,.03))
        rod(p,RUBBER,(0,.029,seat+.502),(0,.029,seat+.532),.09,16,.081)
        for s in (-1,1):
            # Helmet vent, lip and upper arm reinforcement.
            rod(p,IVORY,(s*.126,q-.011,seat+.69),(s*.107,q-.103,seat+.708),.008,7)
            rod(p,RUBBER,(s*.119,q-.011,seat+.718),(s*.105,q-.09,seat+.729),.009,7)
            rod(p,RUBBER,(s*.272,.356,1.06),(s*.28,.39,1.052),.048,10)
            loft(p,FABRIC,(s*.221,.144,seat+.298),
                 [(-.057,.018,.019),(-.039,.045,.046),(.004,.056,.056),(.034,.048,.046)],10)
        center=(0,-.681,seat)
        loft(p,FABRIC,center,[(-.024,.245,.22),(.003,.259,.237),
             (.399,.259,.237),(.449,.25,.23)],24,.21)
        for mat,z,h,w,d in (
            (RUBBER,-.009,.036,.522,.478),(IVORY,.088,.026,.524,.48),
            (RUBBER,.387,.023,.527,.485),(FABRIC,.435,.073,.529,.487),
            (RUBBER,.476,.014,.534,.492)):
            box(p,mat,(0,-.681,seat+z),(w,d,h))
        for s in (-1,1):
            rod(p,RUBBER,(s*.245,-.905,seat),(s*.245,-.905,seat+.397),.009,6)
            rod(p,RUBBER,(s*.18,-.49,seat-.04),(s*.16,-.26,seat-.092),.02,6)
            rod(p,IVORY,(s*.229,.175,seat+.287),(s*.234,.2,seat+.281),.059,9)
            box(p,IVORY,(s*.205,-.924,seat+.335),(.043,.014,.055))
            for y in (-.867,-.49):
                box(p,RUBBER,(s*.26,y,seat+.192),(.012,.022,.393))
                box(p,WHEEL,(s*.267,y,seat+.317),(.008,.035,.037))
            rod(p,RUBBER,(s*.083,-.687,seat+.479),(s*.068,-.687,seat+.51),.012,7)
        rod(p,RUBBER,(-.068,-.687,seat+.51),(.068,-.687,seat+.51),.012,7)
        box(p,RUBBER,(.127,-.928,seat+.36),(.018,.013,.054))


def bike(kind):
    p=batch()
    low=kind in ('electric','scooter')
    r=.241 if low else .291
    y=.644 if low else .71
    seat=.755 if low else .807
    for s in (-1,1):
        arch(p,0,s*y,r,r,.077)
        rod(p,WHEEL,(s*.078,y,r),(s*.09,.483,1.02),.023)
        rod(p,PLASTIC,(s*.078,-y,r),(s*.092,-.33,.645),.024)
        rod(p,PLASTIC,(s*.164,.447,1.05),(s*.349,.524,1.256),.011,6)
        cushion(p,RUBBER,(s*.337,.527,1.251),.065,.025,.083)
        box(p,BLINK,(s*.124,.623,.887),(.056,.071,.044))
        box(p,BLINK,(s*.116,-.83,.666),(.056,.067,.04))
        rod(p,PLASTIC,(s*.081,.445,1.055),(s*.113,.621,.887),.011,6)
        rod(p,PLASTIC,(s*.075,-.833,.691),(s*.115,-.827,.664),.012,6)
    rod(p,RUBBER,(-.329,.44,1.05),(.329,.44,1.05),.027)
    for s in (-1,1):
        rod(p,CHROME,(s*.24,.451,1.037),(s*.331,.502,1.018),.009,7)
        rod(p,PLASTIC,(s*.207,.443,1.044),(s*.229,.443,1.044),.042,8)
        box(p,RED,(s*.224,.463,1.071),(.013,.02,.023))
        rod(p,PLASTIC,(s*.206,.443,1.048),(s*.121,.544,.856),.009,6)
        box(p,RUBBER,(s*.17,.245 if low else .04,.284),(.124,.242,.021))
    rod(p,WHEEL,(0,.477,1.064),(0,.499,1.114),.069,13)
    box(p,PLASTIC,(0,.018,.264),(.38,.864,.072))
    rod(p,PLASTIC,(0,-.693,.306),(0,-.073,.321),.074)
    loft(p,PAINT,(0,-.37,0),[(.292,.121,.094),(.551,.177,.269),
        (seat-.043,.176,.457),(seat,.145,.389)],14,.65)
    cushion(p,RUBBER,(0,-.37,seat),.17,.421,.089)
    if low:
        loft(p,PAINT,(0,.433,0),[(.275,.19,.051),(.54,.216,.096,0,.062),
             (.808,.21,.082,0,.088),(.961,.112,.08,0,.081)],14,.58)
        cushion(p,PAINT,(0,.501,1.017),.194,.097,.158)
        cushion(p,HEAD,(0,.589,1.025),.133,.021,.089)
        if kind=='electric':
            box(p,BLUE,(0,.618,.724),(.309,.022,.051))
    else:
        box(p,WHEEL,(0,-.038,.414),(.241,.367,.24))
        for i in range(5):
            box(p,PLASTIC,(0,.075,.431+i*.032),(.288,.182,.014))
        cushion(p,PAINT,(0,.29,.697),.159,.24,.319)
        rod(p,RUBBER,(0,.457,.896),(0,.661,.925),.108,13)
        rod(p,CHROME,(0,.659,.925),(0,.682,.929),.103,18)
        rod(p,WHEEL,(0,.682,.929),(0,.689,.931),.087,18)
        rod(p,HEAD,(0,.689,.931),(0,.703,.933),.067,18)
        rod(p,HEAD,(0,.704,.933),(0,.708,.934),.058,18,.031)
        rod(p,CHROME,(.154,-.142,.291),(.178,-.839,.447),.052,9,.075)
        rod(p,RUBBER,(.178,-.839,.447),(.18,-.859,.454),.055)
    box(p,TAIL,(0,-.824,seat-.087),(.16,.042,.072))
    box(p,RUBBER,(0,-.817,.545),(.137,.059,.246))
    plate(p,-.883,.553,.201,.101)
    rider(p,kind,seat+.015)
    return vehicle(p,[(0,s*y,r,.114) for s in (-1,1)])


def bus(kind):
    p=batch()
    airport=kind=='airport'
    y=5.9 if airport else 5.35
    x=1.187 if airport else 1.17
    z=3.46 if airport else 3.3
    r=.46
    # Horizontal livery, raised AC duct, destination display and recessed glazing.
    loft(p,PAINT,(0,0,0),[(.242,x*.947,y-.123),(.343,x,y),(.891,x,y),
        (1.372,x,y-.049)],60,.106)
    windows(p,(x,-y+.036,y-.036,1.358),(x*.992,-y+.085,y-.123,z-.35),
            11 if airport else 9)
    box(p,IVORY,(0,-.028,z-.271),(x*2,y*2-.161,.191))
    cushion(p,CHROME,(0,-.414,z-.186),x*.87,y*.788,.121)
    cushion(p,IVORY,(0,-.743,z-.121),.797,2.287,.241)
    for i in range(11):
        box(p,WHEEL,(0,-1.94+i*.264,z-.011),(1.38,.113,.025))
    for s in (-1,1):
        # Semi-transparent impression through a dark rub strip and silver vent.
        for h in (.616,1.113,1.279,1.887,2.568):
            box(p,IVORY if h<1.3 else PLASTIC,(s*x,0,h),(.032,y*2-.35,.036 if h!=1.113 else .192))
        for t in (-.617,.632):
            arch(p,s*(x-.063),y*t,r,r,.122)
        box(p,PLASTIC,(s*x,-y*.849,.867),(.041,1.051,.523))
        for i in range(6):
            box(p,WHEEL,(s*(x+.023),-y*.849,.661+i*.079),(.013,.956,.023))
        lamps(p,s*y,.747,.849,.373,.192)
        plate(p,s*y,.536,.459,.125,PLATE)
        rod(p,PLASTIC,(s*.89,y-.102,2.51),(s*1.25,y-.02,2.297),.029)
        cushion(p,RUBBER,(s*1.25,y-.028,2.073),.089,.084,.419)
    for t in (y*.809,-y*.128):
        box(p,RUBBER,(-x-.015,t,1.505),(.062,1.182,2.457))
        for s in (-1,1):
            box(p,GLASS,(-x-.054,t+.277*s,1.601),(.031,.457,2.047))
    for i in range(6):
        box(p,PLASTIC,(0,y,.687+i*.058),(1.119,.036,.039))
    rod(p,PLASTIC,(0,y,1.322),(0,y-.107,z-.279),.028)
    badge(p,y-.066,z-.491,'KIA' if airport else 'BMTC',.192)
    return vehicle(p,[(s*(x-.078),t*y,r,.245) for s in (-1,1) for t in (-.617,.632)])


def hauler(kind):
    p=batch()
    l,w,h=COMMERCIAL[kind]
    y=l/2-.045
    x=w/2-.113
    cargo=kind=='cargo'
    van=kind in ('van','ambulance')
    r=.229 if cargo else .318 if van else .407
    cab=(1.14 if cargo else 1.698 if van else 1.772)
    rear=y-cab
    z=min(2.49,h-.139)
    deck=.586 if van or cargo else .838
    box(p,PLASTIC,(0,0,deck-.169),(x*1.56,y*1.991,.323))
    loft(p,PAINT,(0,y-cab/2,0),[(.32,x*.927,cab*.473),(.489,x,cab*.499),
        (.88,x,cab*.488),(z*.544,x*.972,cab*.461)],24,.22)
    windows(p,(x*.961,rear+.064,y-.087,z*.527),(x*.918,rear+.027,y-.273,z-.112),1)
    cushion(p,PAINT,(0,y-cab/2-.117,z-.058),x*.982,cab*.451,.169)
    mirrors(p,w/2-.091,y-.436,z*.71)
    for s in (-1,1):
        lamps(p,s*(y-.01),.606,x*.674,.304,.131)
        plate(p,s*y,.421,colour=PLATE if not van else IVORY)
        for t in (-.631,.621):
            if cargo and t>0:
                continue
            arch(p,s*(x-.042),t*y,r,r,.104)
    box(p,PLASTIC,(0,y-.051,.709),(.78,.127,.243))
    for i in range(4):
        box(p,RUBBER,(0,y,.627+i*.054),(.741,.021,.032))
    mid=(rear-y)/2
    # The load bed lies between the back of the cab and the rear bumper.
    span=rear+y-.08
    box(p,PLASTIC,(0,mid,deck-.041),(2*x,span,.136))
    box(p,PAINT,(0,-y+.139,.568),(x*1.86,.316,.284))
    box(p,PLASTIC,(0,-y+.072,.339),(x*1.88,.156,.127))
    box(p,PLASTIC,(0,rear,.95),(x*1.67,.222,.829))
    if kind=='tanker':
        radius=min(x*.98,(h-deck)*.468)
        rod(p,PAINT,(0,-y+.077,deck+radius),(0,rear-.09,deck+radius),radius,24)
        rod(p,IVORY,(0,-y+.055,deck+radius),(0,-y+.079,deck+radius),radius*.88,24)
        for i in range(4):
            t=-y+.246+i*(span-.49)/3
            rod(p,CHROME,(0,t,deck+radius),(0,t+.078,deck+radius),radius+.018,24)
        rod(p,PLASTIC,(0,mid,h-.244),(0,mid,h),.242,15)
    else:
        crest=h-.142 if kind=='ambulance' else h
        box(p,PAINT,(0,mid,(deck+crest)/2),(x*2,span,crest-deck))
        for s in (-1,1):
            box(p,IVORY if not van else RED,(s*x,mid,deck+.237),(.018,span,.131))
            for i in range(1,6 if not van else 2):
                t=-y+i*span/(6 if not van else 2)
                box(p,PLASTIC,(s*x,t,(deck+crest)/2),(.036,.031,crest-deck))
            if van:
                box(p,GLASS,(s*x,mid,crest-.411),(.041,span*.79,.489))
            box(p,PLASTIC,(s*x*.68,-y+.011,crest-.417),(.043,.087,.671))
        box(p,WHEEL,(0,-y+.021,(deck+crest)*.5),(.027,.044,crest-deck))
        if kind=='ambulance':
            for s in (-1,1):
                cushion(p,BLUE if s<0 else TAIL,(s*.268,.52,h-.078),.268,.103,.151)
            for s in (-1,1):
                for dy,dz in [(.22,0),(.111,.19),(-.111,.19)]:
                    rod(p,BLUE,(s*(x+.054),mid-dy,crest-.414-dz),
                        (s*(x+.054),mid+dy,crest-.414+dz),.047,6)
                for j in range(3):
                    rod(p,RED,(s*(.1+j*.181),-y,1.378),
                        (s*(.235+j*.181),-y,1.217),.039,5)
        if kind=='utility':
            for s in (-1,1):
                box(p,CHROME,(s*.237,mid,h+.012),(.049,span,.059))
            for i in range(7):
                box(p,WHEEL,(0,mid+span*(i-3)/8,h+.022),(.492,.042,.05))
    axle=[(s*(x-.062),t*y,r,.211) for s in (-1,1) for t in (-.631,.621) if not cargo or t<0]
    return vehicle(p,axle+([(0,.622*y,r,.126)] if cargo else []))


def models():
    for group,create in [(BIKES,bike), (two_wheelers.BIKES,two_wheelers.bike),
                         (CARS,car), (BUSES,bus), (COMMERCIAL,hauler),
                         (local_transport.TRANSPORT,local_transport.transport)]:
        for kind in group:
            yield kind,create(kind)


if __name__=='__main__':
    for name,data in models():
        (ROOT/f'fleet-{name}.glb').write_bytes(data)
