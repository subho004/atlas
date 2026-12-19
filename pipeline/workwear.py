"""Commuter accessories and courier equipment in the pedestrian skin."""
from math import copysign, cos, pi, sin

from garments import piping
from pilot import loft
from rickshaw import rod

CORD, BADGE, FRAMES, LAPTOP, TIE = range(14, 19)
INSULATED, JERSEY, EDGE, TAPE, DAYPACK, POCKET, ZIP, WEBBING = range(19, 27)
COMMUTERS = ("office", "senior", "casual")


def lanyard(body, style):
    # Cross the collar leaves near the shoulders. On a crew neck the tape
    # rests lower and turns around the shoulder sooner.
    upper = {
        "casual": [(.444, .071, .106), (.460, .075, .087), (.475, .080, .059), (.487, .081, .020)],
        "kurta": [(.444, .071, .091), (.460, .075, .064), (.475, .080, .037), (.484, .081, .010)],
        "shopper": [(.444, .071, .096), (.460, .075, .073), (.475, .080, .048), (.483, .081, .013)],
        "student": [(.444, .071, .107), (.461, .076, .088), (.479, .080, .065), (.493, .081, .022)],
    }.get(style, [(.444, .071, .114), (.461, .076, .096), (.479, .080, .070), (.493, .081, .022)])
    strap = [(.259, .005, .131), (.306, .022, .140), (.352, .037, .148),
             (.374, .045, .150), (.400, .054, .140), (.425, .064, .127), *upper]
    for side in (-1, 1):
        loft(body, CORD, (0, 0, 0), [(z, .007, .002, side*x, y) for z, x, y in strap], 8, .32)
        rod(body, CORD, (side*.081, strap[-1][2], strap[-1][0]-.001),
            (side*.071, -.038, .477), .005, 6)
    loft(body, CORD, (0, .131, 0), [(.240, .007, .003), (.261, .010, .004)], 8, .35)
    badge(body)


def badge(body):
    # Sleeve tilted against the upper abdomen. Embossed two-tone mark and
    # lines share that slope, preserving the border at oblique view angles.
    def panel(tag, x, low, high, width, depth, offset):
        loft(body, tag, (x, .124+offset, 0),
             [(z, width, depth, 0, .075*(z-.16)) for z in (low, high)], 8, .24)

    panel(CORD, 0, .159, .248, .031, .0035, 0)
    panel(BADGE, 0, .165, .240, .027, .001, .004)
    panel(CORD, 0, .205, .227, .010, .001, .0058)
    panel(CORD, 0, .192, .196, .018, .001, .0058)
    panel(CORD, 0, .184, .186, .012, .001, .0058)


def spectacles(head, style):
    # Hollow curved rims in head-local coordinates, open across each eye.
    # Four points at each station give the brow a slightly heavier profile.
    points, faces = head[FRAMES]
    count = 20
    power = .87 if style in ("kurta", "shopper", "casual") else .65
    for side in (-1, 1):
        first = len(points)
        for i in range(count):
            t = i*2*pi/count
            u, v = copysign(abs(cos(t))**power, cos(t)), copysign(abs(sin(t))**power, sin(t))
            width = .00165+.00045*v
            for r, depth in [(width, -.002), (width, .002), (-width, .002), (-width, -.002)]:
                x = side*.035+(.023+r)*u
                points.append((x, .125-3.3*x*x+depth, .130+(.017+r)*v))
            a, b = first+i*4, first+((i+1)%count)*4
            for j in range(4):
                k = (j+1)%4
                faces.extend([(a+j, a+k, b+k), (a+j, b+k, b+j)])
        piping(head, FRAMES, [(side*.057, .116, .138), (side*.072, .111, .138),
              (side*.084, .052, .137), (side*.086, .018, .136),
              (side*.081, -.008, .120)], .0022)
    rod(head, FRAMES, (-.014, .1245, .136), (.014, .1245, .136), .0021, 6)


def laptop_bag(body, style):
    # A slim rectangular sleeve with an outer zipped compartment and handle.
    loft(body, LAPTOP, (0, -.174, 0), [
        (.046, .123, .048), (.065, .145, .064), (.102, .149, .068),
        (.344, .144, .065), (.402, .131, .056), (.429, .107, .044),
        (.434, .082, .036)], 16, .43)
    loft(body, LAPTOP, (0, -.239, 0), [
        (.080, .107, .010), (.096, .128, .026), (.222, .126, .023),
        (.247, .106, .012)], 12, .48)
    piping(body, LAPTOP, [(-.121, -.253, .219), (-.058, -.265, .224),
           (.058, -.265, .224), (.121, -.253, .219)], .004)
    piping(body, LAPTOP, [(-.048, -.167, .421), (-.037, -.169, .455),
           (.037, -.169, .455), (.048, -.167, .421)], .007)
    for s in (-1, 1):
        shoulder_strap(body, s, style)
        piping(body, LAPTOP, [(s*.121, .023, .48), (s*.119, -.044, .475),
               (s*.104, -.146, .404)], .017)


def shoulder_strap(body, s, style, tag=LAPTOP):
    # The webbing wraps the ribcage in section. Route the right strap
    # outside the pen pocket on the short-sleeved shirt.
    start = len(body[tag][0])
    pocket = style == "senior" and s > 0
    low = .089 if style == "senior" else .065
    chest = [(.307, .150, .100), (.365, .150, .114)] if pocket else [
        (.325, .121, .128), (.365, .121, .134)]
    path = [(.214, .146, low), (.273, .146 if pocket else .130, .092 if pocket else .103),
            *chest, (.393, .126, .125), (.421, .121, .114), (.458, .121, .086),
            (.480, .121, .045), (.490, .121, .014)]
    rings = [(z, .019 if x > .14 else .024, .011, s*x, y) for z, x, y in path]
    loft(body, tag, (0, 0, 0), rings, 8, .56)
    for i, vertex in enumerate(body[tag][0][start:]):
        center = path[i//8][1]
        slope = .95 if center > .14 else .42
        vertex[1] -= slope*(abs(vertex[0])-center)
    around = [(s*.168, .069, .194), (s*.191, 0, .163)] if style == "senior" else [(s*.170, 0, .163)]
    piping(body, tag, [(s*.146, low, .219), *around, (s*.133, -.141, .114)], .011)


def necktie(body):
    # Pointed blade, taper and knot follow the button stand down to the belt.
    blade = [(.019, .002, .134), (.047, .035, .136), (.082, .034, .141),
             (.129, .031, .131), (.174, .029, .124), (.234, .026, .132),
             (.274, .025, .134), (.317, .023, .148), (.371, .020, .156),
             (.397, .018, .150), (.422, .014, .143)]
    loft(body, TIE, (0, 0, 0), [(z, w, .003, 0, y) for z, w, y in blade], 8, .40)
    loft(body, TIE, (0, 0, 0), [
        (.405, .013, .006, 0, .147), (.415, .016, .013, 0, .141),
        (.442, .026, .015, 0, .120), (.452, .022, .011, 0, .106)], 12, .53)


def insulated(body):
    # Box seams sit against the back. The front is clear of the lid and handle.
    center = (0, -.241, 0)
    loft(body, INSULATED, center, [
        (.024, .157, .129), (.043, .178, .145), (.089, .179, .146),
        (.301, .177, .145), (.373, .178, .146), (.389, .169, .139)], 24, .26)
    for tag, low, high, w, d in (
        (EDGE, .022, .052, .18, .147), (TAPE, .092, .111, .181, .148),
        (EDGE, .36, .383, .181, .148), (INSULATED, .383, .438, .182, .15),
        (EDGE, .435, .445, .181, .149)):
        loft(body, tag, center, [(low, w, d), (high, w, d)], 24, .26)
    for s in (-1, 1):
        piping(body, EDGE, [(s*.164, -.376, .041), (s*.164, -.376, .366)], .006)
        piping(body, TAPE, [(s*.12, .139, .325), (s*.12, .144, .353)], .009)
    piping(body, EDGE, [(-.073, -.24, .439), (-.055, -.24, .467),
           (.055, -.24, .467), (.073, -.24, .439)], .009)
    piping(body, EDGE, [(.075, -.39, .372), (.088, -.395, .331)], .006)


def day_pack(body):
    d = .078
    loft(body, DAYPACK, (0, -.096-d, 0), [
        (.046, .121, d*.87), (.069, .146, d), (.185, .149, d),
        (.357, .145, d*.97), (.411, .127, d*.89), (.434, .09, d*.64)], 16, .54)
    loft(body, POCKET, (0, -.096-d*2, 0), [
        (.083, .106, .017), (.105, .122, .032), (.227, .118, .03),
        (.245, .092, .014)], 14, .54)
    piping(body, ZIP, [(-.103, -.116-d*2, .222), (-.067, -.126-d*2, .222),
           (.067, -.126-d*2, .222), (.103, -.116-d*2, .222)], .004)


def handset(wrist):
    # Camera and face glass are on opposite sides. The palm faces -X.
    for tag, x, half, width, height in [(27,-.023,.004,.035,.074),
                                        (28,-.027,.0006,.032,.070),
                                        (27,-.018,.0016,.011,.014)]:
        offset = .054 if x > -.02 else 0
        loft(wrist, tag, (x, 0, -.067-offset),
             [(-height, half*.74, width*.90), (.005-height, half, width),
              (height-.005, half, width), (height, half*.74, width*.9)], 8, .22)


def workwear(parts, style):
    handset(parts["rightWrist"])
    if style in ("delivery", "student"):
        body = parts["chest"]
        insulated(body)
        day_pack(body)
        for s in (-1, 1):
            shoulder_strap(body, s, style, WEBBING)
            piping(body, WEBBING, [(s*.119, .025, .485), (s*.119, -.052, .475),
                  (s*.108, -.14, .381)], .019)
    if style not in (*COMMUTERS, "kurta", "shopper", "student"):
        return
    chest = parts["chest"]
    lanyard(chest, style)
    spectacles(parts["head"], style)
    if style in COMMUTERS:
        laptop_bag(chest, style)
    if style == "office":
        necktie(chest)
