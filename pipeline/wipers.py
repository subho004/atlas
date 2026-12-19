"""Tandem sweep on the curved passenger screen. UV0.y < 0 marks a moving rod."""
from math import cos, hypot, sin
from fleet_parts import PLASTIC, RUBBER
from rickshaw import batch, rod


def blades(w, l, roof, low, endpt):
    span = hypot(.327*l+.041, roof-.118-low+.022)
    # Distances on the screen run from the spindle towards the blade tip.
    for anchor, reach in [(-.09, .696), (.60, .75)]:
        end = min(w*reach, .89*span)
        def point(distance, gap):
            x = w*anchor-distance*cos(.08)
            t = .038+distance*sin(.08)/span
            f = x/(w*(.91-.116*t-.053*t*t))
            x,y,z = endpt(1,f,t)
            return x,y+.65*gap,z+.76*gap

        def link(a, b, gap, radius, colour):
            part = batch()
            rod(part, colour, point(a,gap), point(b,gap), radius, 5)
            return part, (anchor,-1-a), (anchor,-1-b)

        # A sprung arm runs above the rubber and joins halfway along it.
        for j in range(3):
            a, b = (.48*end*i/3 for i in (j,j+1))
            yield link(a,b,.032,.008,PLASTIC)
        for j in range(5):
            a,b = (.095+(end-.095)*i/5 for i in (j,j+1))
            yield link(a,b,.013,.010,RUBBER)
