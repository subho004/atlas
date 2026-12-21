"""Articulated plant. Each child frame starts at its own mechanical pivot."""
from worksite import (CONCRETE, STEEL, RUST, DARK, WHITE, ORANGE, YELLOW,
                      GLASS, WOOD, BRICK, box, rod, cushion)


def crane(node):
    p = node("tower", [0, 0, 0])
    box(p, CONCRETE, (0,0,.33), (3.2,3.2,.66))
    for s in (-1, 1):
        for t in (-1, 1):
            box(p, YELLOW, (.85*s,.85*t,11.5), (.14,.14,23))
        for i in range(12):
            z = i*1.85+.64
            k = .85 if i%2 else -.85
            rod(p,YELLOW,(k,.85*s,z),(-k,.85*s,z+1.85),.058,5)
            rod(p,YELLOW,(.85*s,k,z),(.85*s,-k,z+1.85),.058,5)
            box(p,YELLOW,(0,.85*s,z),(1.8,.1,.1))
            box(p,YELLOW,(.85*s,0,z),(.1,1.8,.1))
    rod(p,DARK,(0,0,22.6),(0,0,23.02),1.25,24)
    q = node("jib", [0,0,23], 0)
    for s in (-1,1):
        box(q,YELLOW,(4,s*.65,.08),(20,.13,.16))
        rod(q,YELLOW,(0,s*.8,0),(0,0,4.5),.095)
        for i in range(-6,14):
            for x in (i,i+1):
                rod(q,YELLOW,(x,.65*s,.08),(i+.5,0,1.27),.047,5)
        for x in (-5, 10, 13.5):
            rod(q,DARK,(0,s*.08,4.44),(x,s*.08,1.26),.027,5)
    # Underslung runway with flanges below the truss cross ties.
    box(q,STEEL,(7.5,0,.025),(11,.27,.05))
    box(q,DARK,(7.5,0,.105),(11,.06,.155))
    box(q,YELLOW,(4,0,1.27),(20,.13,.14))
    for i in range(5):
        box(q,CONCRETE,(-5.73+i*.45,0,-.6),(.43,1.56,2.15))
    box(q,YELLOW,(.4,-1.22,-.12),(1.84,1.16,2.05))
    box(q,GLASS,(.51,-1.27,.08),(1.67,1.12,1.34))
    box(q,WHITE,(.4,-1.22,.91),(1.94,1.28,.1))
    for i in range(20):
        box(q,STEEL,(i-5.5,0,.08),(.06,1.28,.06))


def digger(node):
    p = node("tracks", [0,0,0])
    for s in (-1,1):
        x = s*.78
        box(p,DARK,(x,0,.31),(.41,2.35,.59))
        for i in range(5):
            y = i*.56-1.12
            rod(p,DARK,(x-.22,y,.33),(x+.22,y,.33),.31,14)
            rod(p,STEEL,(x-.23,y,.33),(x+.23,y,.33),.21,14)
            rod(p,YELLOW,(x-.24,y,.33),(x+.24,y,.33),.1,12)
        for i in range(16):
            for z in (.033,.63):
                box(p,STEEL,(x,i*.15-1.1,z),(.47,.116,.066))
    box(p,DARK,(0,0,.52),(1.4,1.88,.42))
    rod(p,STEEL,(0,0,.68),(0,0,.86),.65,16)
    q = node("turret", [0,0,.85], 0)
    cushion(q,YELLOW,(0,-.27,.31),1,1.25,.7)
    box(q,YELLOW,(0,-.96,.77),(1.81,.8,.6))
    for i in range(7):
        box(q,DARK,(0,-1.371,.61+i*.05),(1.47,.026,.027))
    rod(q,DARK,(.6,-1,1.02),(.6,-1,1.55),.064)
    box(q,GLASS,(-.51,.24,1.21),(.83,1.3,1.42))
    for x in (-.94,-.08):
        for y in (-.41,.2,.89):
            box(q,DARK,(x,y,1.21),(.059,.06,1.45))
    box(q,YELLOW,(-.51,.24,1.96),(.97,1.43,.1))
    a = node("boom", [.32,.6,.66], 1)
    for start,end in [((0,0,0),(0,.84,1.48)),((0,.84,1.48),(0,2,1.75))]:
        rod(a,YELLOW,start,end,.22,6)
    rod(a,DARK,(0,.71,1.69),(0,1.72,1.98),.082)
    rod(a,STEEL,(0,1.72,1.98),(0,2.17,2.08),.045)
    rod(a,DARK,(0,.41,-.21),(0,.8,.68),.105)
    rod(a,STEEL,(0,.8,.68),(0,1.04,1.36),.06)
    b = node("stick", [0,2,1.75], 2)
    rod(b,YELLOW,(0,.17,.33),(0,.14,-2.6),.165,6)
    rod(b,DARK,(0,-.12,-.2),(0,-.15,-1.47),.08)
    rod(b,STEEL,(0,-.15,-1.47),(0,.06,-2.53),.046)
    for part,y,z in ((a,0,0),(b,0,0),(b,.14,-2.58)):
        rod(part,DARK,(-.25,y,z),(.25,y,z),.087)
    box(b,STEEL,(0,.35,-2.72),(.86,.18,.65))
    box(b,RUST,(0,.01,-3),(.86,.84,.11))
    for s in (-1,1):
        box(b,STEEL,(s*.41,.13,-2.75),(.065,.56,.49))
    for i in range(5):
        box(b,DARK,(-.36+i*.18,-.48,-3.04),(.08,.24,.105))


def mixer(node):
    p = node("stand", [0,0,0])
    for s in (-1,1):
        x = .51*s
        rod(p,DARK,(x-.08,-.48,.25),(x+.08,-.48,.25),.25,16)
        rod(p,STEEL,(x-.09,-.48,.25),(x+.09,-.48,.25),.13,12)
        for y,z in ((-.48,.25),(.54,.05)):
            rod(p,ORANGE,(x,y,z),(x,0,1.15),.05)
        rod(p,STEEL,(x,-.48,.25),(x,.54,.05),.043)
    rod(p,DARK,(-.6,-.48,.25),(.6,-.48,.25),.056)
    box(p,ORANGE,(0,-.62,.72),(.76,.33,.45))
    q = node("drum", [0,0,1.18], 0)
    rod(q,YELLOW,(0,-.5,0),(0,-.15,0),.32,22,.5)
    rod(q,YELLOW,(0,-.15,0),(0,.25,0),.5,22)
    rod(q,YELLOW,(0,.25,0),(0,.59,0),.5,22,.32)
    rod(q,DARK,(0,.59,0),(0,.598,0),.28,22)
    rod(q,STEEL,(0,-.14,0),(0,-.05,0),.52,22)
    for s in (-1,1):
        box(q,ORANGE,(s*.5,.09,0),(.06,.24,.06))


def load(node):
    p = node("pallet", [0,0,0])
    for x in (-.5,0,.5):
        box(p,WOOD,(x,0,.05),(.12,.87,.1))
    box(p,WOOD,(0,0,.13),(1.2,.87,.06))
    for i in range(4):
        for j in range(5):
            for k in range(4):
                box(p,BRICK if (i+j+k)%3 else RUST,((i-1.5)*.282,(j-2)*.154,.22+k*.12),(.273,.15,.114))
    for x in (-.58,.58):
        for y in (-.435,.435):
            rod(p,DARK,(x,y,.1),(0,0,2),.018)


def line(node):
    rod(node("cable",[0,0,0]),DARK,(0,0,0),(0,0,1),.022)
