"""Low-cost kerbside fleet. +X follows the parking lane, +Y faces the verge."""
from math import cos, pi, sin

TYRE=(34,34,34)
TRIM=(54,59,63)
LENS=(229,231,211)
STOP=(182,40,37)
GLASS=(49,68,80)
CHROME=(172,175,169)
PAINT=((218,219,211),(73,81,85),(191,196,191),(49,58,74),(158,57,48),
       (238,235,220),(89,115,134),(214,214,209),(84,95,91),(39,42,46))

# Length, half-width, roof height, shoulder, rear glass bottom/top and
# front glass bottom/top as fractions of the half-length, tyre radius.
BODIES={
    'compact':   (3.83,.825,1.49,.88,.876,.581,.526,.192,.296),
    'tallboy':   (3.64,.779,1.60,.94,.920,.815,.590,.296,.288),
    'sedan':     (4.30,.847,1.46,.89,.694,.397,.491,.160,.308),
    'crossover': (3.94,.846,1.59,.965,.856,.642,.509,.202,.341),
    'mpv':       (4.31,.835,1.605,.968,.911,.772,.559,.237,.318),
    'cityev':    (3.72,.806,1.526,.91,.887,.668,.555,.231,.301),
    'cab':       (4.13,.817,1.51,.88,.728,.380,.524,.183,.296),
}


def strip(n,loop=False):
    for i in range(n if loop else n-1):
        j=(i+1)%n
        yield from (i,j,j+n,i,j+n,i+n)


def wheel(add,x,side,w,r):
    """Ten tread facets have a bottom vertex at the sampled asphalt height."""
    y=w+.025
    def ring(offset,radius):
        return [(x+radius*sin(i*pi/5),side*(y+offset),r-radius*cos(i*pi/5))
                for i in range(10)]
    inner,outer,rim=ring(-.158,r),ring(0,r),ring(.016,r*.614)
    reverse=side>0
    indices=tuple(strip(10,True))
    add(TYRE,inner+outer,indices,reverse)
    add(TYRE,outer+rim,indices,reverse)
    fan=[i for j in range(1,9) for i in (0,j,j+1)]
    add(TYRE,inner,fan,not reverse)
    center=(x,side*(y+.028),r)
    for i,color in enumerate((CHROME,(91,95,96))):
        sectors=[k for j in range(i,10,2) for k in (10,j,(j+1)%10)]
        add(color,rim+[center],sectors,reverse,ao=[.75]*10+[1.31])
    add(CHROME,[(x+u,side*(y+.044),r+v) for u,v in
                ((0,-.071),(.066,0),(0,.071),(-.066,0))],reverse=reverse)


def hull(add,l,w,belt,color):
    """Chamfered sills and rolled shoulders with a dipped nose."""
    corners=[(l,-.78*w),(l,.78*w),(l-.156,w),(-l+.146,w),
             (-l,.791*w),(-l,-.791*w),(-l+.146,-w),(l-.156,-w)]
    def ring(xscale,yscale,z,drop):
        return [(x*xscale,y*yscale,z-drop*x/l) for x,y in corners]
    floor=ring(.972,.921,.174,0)
    sill=ring(.997,.976,.298,0)
    hip=ring(1,1,belt-.127,.046)
    shoulder=ring(.989,.937,belt,.044)
    edge=tuple(strip(8,True))
    add(TRIM,floor+sill,edge)
    add(color,sill+hip,edge,ao=[.55]*8+[.97]*8)
    add(color,hip+shoulder,edge,ao=[.96]*8+[1.11]*8)
    cap=[i for j in range(1,7) for i in (0,j,j+1)]
    add(color,shoulder,cap)
    add(TYRE,floor,cap,True)


def cabin(add,kind,l,w,belt,h,back,rear,front,top,color,roof):
    """Separate door lights and end screens beneath a thin crowned roof."""
    for s in (-1,1):
        a,b=-back*l,front*l
        c,d=-rear*l,top*l
        posts=[(a,c),(a+.123,c+.15)]
        if kind in ('tallboy','mpv'):
            posts.extend([(a+.429,c+.343),(a+.493,c+.407)])
        posts.extend([(-.189,-.217),(-.115,-.143),(b-.089,d-.078),(b,d)])
        for i,((x,u),(y,v)) in enumerate(zip(posts,posts[1:])):
            mat=color if i in (0,len(posts)-2) else GLASS if i%2 else TRIM
            add(mat,[(x,s*.927*w,belt-.044*x/l),(y,s*.927*w,belt-.044*y/l),
                     (v,s*.768*w,h-.068),(u,s*.768*w,h-.068)],reverse=s>0,
                ao=(.62,.62,1.18,1.18))
        x,u=(b,d) if s>0 else (a,c)
        edge=[(x,j*.927*w,belt-.044*x/l) for j in (-1,1)]
        crest=[(u,j*.768*w,h-.068) for j in (-1,1)]
        add(GLASS,edge+crest[::-1],reverse=s<0,ao=(.62,.62,1.22,1.22))
        if s<0:
            # The raised stop lamp and pillar clusters stay on the glass.
            def rear_light(lo,hi,start,stop):
                lights=[]
                for t,y in ((start,lo),(start,hi),(stop,hi),(stop,lo)):
                    lights.append((x+(u-x)*t-.021,w*y*(.927-.159*t),
                                   (belt-.044*x/l)*(1-t)+(h-.068)*t))
                add(STOP,lights,reverse=True)
            rear_light(-.21,.21,.842,.917)
            if kind in ('mpv','tallboy'):
                rear_light(-.998,-.871,.046,.954)
                rear_light(.871,.998,.046,.954)
    lower=[(x,y*w*.768,h-.068) for x,y in ((c,-1),(d,-1),(d,1),(c,1))]
    upper=[(x,y*w*.726,h) for x,y in ((c+.06,-1),(d-.064,-1),(d-.064,1),(c+.06,1))]
    add(roof,lower+upper,tuple(strip(4,True)))
    add(roof,upper)


def finish(add,kind,l,w,belt,color,r):
    sign=(236,171,32) if kind=='cab' else (36,139,84) if kind=='cityev' else LENS
    for s in (-1,1):
        def end(c,a,b,z,t,offset=.012):
            add(c,[(s*(l+offset),y,h) for y,h in ((a,z),(b,z),(b,t),(a,t))], reverse=s<0)
        def side(c,a,b,z,t):
            add(c,[(x,s*(w+.012),h) for x,h in ((a,z),(b,z),(b,t),(a,t))],reverse=s>0)
        for direction in (-1,1):
            wheel(add,direction*l*.65,s,w,r)
        end(TRIM,-.516,.516,.265,.474)
        end(sign,-.218,.218,.331,.452,.033)
        if s>0:
            half=.543 if kind in ('mpv','cab') else .398
            cut={'compact':1.23,'crossover':.97,'sedan':.78}.get(kind,.63)
            base=belt-.288 if kind in ('cityev','crossover') else .476
            add(TYRE,[(l+.012,y,h) for y,h in
                ((-half*cut,base),(half*cut,base),(half,belt-.227),(-half,belt-.227))])
            end((66,153,188) if kind=='cityev' else CHROME,-half,half,belt-.225,belt-.196)
            if kind in ('mpv','sedan','cab'):
                for i in range(2):
                    z=base+.027+i*.055
                    end(CHROME,-half*.704,half*.704,z,z+.023,.033)
        else:
            end(STOP if kind in ('cityev','crossover') else CHROME,-.505,.505,belt-.145,belt-.114)
            end(TRIM,-.12,.12,belt-.219,belt-.172)
        for a,b in [(-.183,-.132),(-.102,-.077),(-.05,.023),(.073,.165)]:
            end((86,87,80),a,b,.366,.417,.052)
        for step in (-1,1):
            # A lens wraps onto the tapered quarter panel.
            z=belt-.212-.052*s
            h=.076 if kind in ('cityev','crossover') else .121
            row=[(s*(l+.032),step*w*.6), (s*(l+.023),step*w*.79),
                 (s*(l-.147),step*(w+.016)),(s*(l-.286),step*(w+.016))]
            heights=(.66,1,.826,.322)
            add(LENS if s>0 else STOP,[(x,y,z+dz*heights[i]+i*.02) for dz in (0,h)
                for i,(x,y) in enumerate(row)],tuple(strip(4)),s*step<0,
                ao=(.4,.5,.42,.42,1,1.14,1,1))
            x=step*.515
            end(TYRE if s>0 else STOP,x-.077,x+.077,.314,.388,.031)
            if kind=='crossover' and s>0:
                end(LENS,x-.042,x+.042,.402,.471,.035)
        for x in (-.69,.021):
            side(CHROME,x,x+.146,belt-.208,belt-.164)
        side(TRIM,-.172,-.144,.306,belt-.102)
        if kind=='cab':
            side(sign,-.415*l,.415*l,.54,.615)
        if kind=='crossover':
            side(TRIM,-.65*l+r,.65*l-r,.221,.292)
        # The mirror connects to the base of the A-pillar.
        pts=[(.62+dx,s*y,belt+z) for z in (.035,.135)
             for dx,y in [(-.048,.76*w),(.052,.76*w),(.066,.929),(-.05,.91)]]
        add(color,pts,tuple(strip(4,True)),s<0)
        add(TRIM,pts[4:],reverse=s<0)


def parked(f,rng):
    kind=rng.choices(tuple(BODIES),weights=(23,17,12,22,10,8,8))[0]
    length,w,h,belt,back,rear,front,top,r=BODIES[kind]
    l=length/2
    color=rng.choice((PAINT[0],PAINT[5])) if kind=='cab' else rng.choice(PAINT)
    roof=TRIM if kind in ('crossover','cityev','compact') and rng.random()<.68 else color

    # Fit the road plane at the four wheel patches. This keeps the roof
    # rigid as the plate tilts with the local longitudinal and lateral grade.
    ax,ay=l*.65,w-.054
    def height(x,y):
        return f.height(*f.xy(x,y))
    a,b,c,d=[height(x,y) for x in (-ax,ax) for y in (-ay,ay)]
    dx=(c+d-a-b)/(4*ax)
    dy=(b+d-a-c)/(4*ay)
    base=(a+b+c+d)*.25+.08
    h=min(h,1.684+f.base-base-l*abs(dx)-w*abs(dy))
    def add(mat,points,indices=(0,1,2,0,2,3),reverse=False,ao=()):
        world=[(*f.xy(x,y),base+x*dx+y*dy+z if z else height(x,y)+.08) for x,y,z in points]
        f.mesh.add(world,mat,indices[::-1] if reverse else indices,ao=ao)

    hull(add,l,w,belt,color)
    cabin(add,kind,l,w,belt,h,back,rear,front,top,color,roof)
    finish(add,kind,l,w,belt,color,r)
