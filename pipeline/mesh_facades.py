"""Local building details inferred from adjacent roads and HSR streetscape references."""
from math import dist


ACCENTS = [(166, 97, 77), (161, 149, 139), (129, 112, 104), (223, 212, 186),
           (201, 168, 121), (120, 112, 107), (223, 221, 212), (207, 144, 104)]


def frontage(sides, road):
    """Choose a substantial wall whose outward normal faces a nearby road."""
    if road is None:
        return max(sides, key=lambda pair: dist(*pair))

    def score(side):
        a, b = side
        length = dist(a, b)
        if length < 2:
            return -1000
        x = road[0] - (a[0]+b[0])*.5
        y = road[1] - (a[1]+b[1])*.5
        d = max(.1, (x*x+y*y)**.5)
        alignment = (x*(b[1]-a[1])-y*(b[0]-a[0]))/(length*d)
        return alignment * 7 - d + min(length, 10)*.44

    return max(sides, key=score)


def projections(mesh, edge, low, high, levels, wall, rng):
    a,b = edge
    w = dist(a,b)
    step = (high-low)/levels
    if w < 3 or step < 2.72:
        return
    ux, uy = (b[0]-a[0])/w, (b[1]-a[1])/w
    accent = rng.choice(ACCENTS)
    trim = (240,236,221)

    def point(t,d,z):
        return (a[0]+t*ux+d*uy, a[1]+t*uy-d*ux, z)

    def slab(left,right,depth,z,h,color):
        pts = [point(t,d,level) for level in (z,z+h)
               for t,d in [(left,0),(left,depth),(right,depth),(right,0)]]
        mesh.add(pts, color, (0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,
                              4,5,6,4,6,7,3,2,1,3,1,0), ao=[.64]*4+[1]*4)

    def rail(l,r,z1,z2):
        mesh.add([point(l,depth,z1),point(r,depth,z1),point(r,depth,z2),
                  point(l,depth,z2)],(53,49,47))

    # Wide entrance lintel and a contrasting strip of cladding.
    shade = rng.choice([.39,.51,.68])
    slab(.02,w-.02,shade,low+step-.19,.19,accent)
    if levels == 1:
        return
    balcony = w >= 4.5 and rng.random() < .71
    depth = rng.uniform(.73,1.07) if balcony else .31
    span = min(w-.38,rng.uniform(3.2,6.5))
    left = .19 if rng.random()<.5 else w-span-.19
    right = left+span
    slab(.03 if left>.2 else w-.44,.44 if left>.2 else w-.03,
         .23,low+step,high-low-step,accent)
    solid = rng.random() < .35
    if balcony and rng.random()<.48:
        # A vertical concrete fin at one end frames the balcony stack.
        side = left if left < .2 else right-.19
        slab(side,side+.19,depth+.04,low+step,high-low-step,accent)
    for i in range(1,levels):
        z = low+step*i
        if balcony:
            slab(left,right,depth,z,.19,trim if i%2 else wall)
            if solid:
                mesh.add([point(t,depth,h) for t,h in [(left,z+.19),(right,z+.19),
                          (right,z+.72),(left,z+.72)]],accent)
            else:
                rail(left,right,z+.19,z+.51)
            for delta in (.68,.86,1.05):
                rail(left,right,z+delta,z+delta+.047)
            for t in (left,(left+right)/2,right-.05):
                rail(t,t+.05,z+.5,z+1.05)
        # Sunshade over the top storey, or lintels over a recessed front.
        if not balcony or i==levels-1:
            slab(left,right,depth,z+step-.24,.16,accent)


def wall_section(batch, a, b, low, high, floors, entrance, wall, rng):
    bays = max(1, round(dist(a,b)/rng.uniform(2.45,4.35)))
    start = rng.choice([0,2,4,6]) if entrance else rng.randrange(8)
    u = (start-bays//2)/8
    end = u+bays/8
    v = 1 if entrance else .875
    for first in range(0,floors,7):
        last = min(first+7,floors)
        start_z = low+(high-low)*first/floors
        end_z = low+(high-low)*last/floors
        section = [(*a,start_z),(*b,start_z),(*b,end_z),(*a,end_z)]
        top = v-(last-first)/8
        lower = .59+.41*first/floors
        upper = .59+.41*last/floors
        batch.add(section,wall,uv=[(u,v),(end,v),(end,top),(u,top)],ao=(lower,lower,upper,upper))
        v = .875
