"""Pedestrian wardrobe in metres. Origins are the bind joints from people.py."""
from math import cos, pi, sin

import numpy as np

from pilot import loft
from rickshaw import rod

TOP, BOTTOM, BODY, TRIM, HAIR, SHOE, WHITE, BAG, DARK, GLASS = range(10)
TUCKED = ("office", "senior", "delivery")
COLLARED = (*TUCKED, "student")
# Neck half width and centre-front height. A negative power cuts a V,
# positive powers sweep a curved neckline from shoulder to centre front.
CUTS = {
    "office": (.073, .418, -1.3), "senior": (.079, .407, -1.15),
    "delivery": (.072, .432, -1.5), "student": (.066, .447, -1.25),
    "kurta": (.081, .426, 1.6), "shopper": (.091, .419, 2.25),
    "casual": (.078, .455, 2.6), "runner": (.074, .439, -1),
}


def cloth(part, mat, rings, count=20, folds=.02, phase=0):
    """Break up the section contours with diagonal tension and vertical drape."""
    vertices, _ = part[mat]
    start = len(vertices)
    loft(part, mat, (0, 0, 0), rings, count, .91)
    for i in range(start, len(vertices)):
        x, y, z = vertices[i]
        t = (i-start+.5)*2*pi/count
        tension = sin(t*3+z*40+phase)
        drape = cos(t*6-z*6+phase) + .5*sin(t*4+z*11)
        scale = 1 + folds*(.77*drape + .63*tension)
        vertices[i] = [x*scale, y*scale, z + folds*.16*sin(t*2.0+phase+z*9)]


def piping(part, mat, samples, radius):
    for a, b in zip(samples, samples[1:]):
        rod(part, mat, a, b, radius, 6)


def pelvis(hips, style, female):
    width = .175 if female else .17
    loft(hips, BOTTOM, (0, -.004, 0), [
        (-.104, .084, .063), (-.088, .123, .073), (-.073, width, .084),
        (-.039, width+.003, .101), (-.014, width, .114), (.04, .145, .092)])
    if style in TUCKED:
        loft(hips, SHOE, (0, -.006, 0), [
            (-.019, .178, .125), (-.014, .179, .126), (.013, .172, .122)], 24)
        loft(hips, DARK, (0, .119, 0), [(-.017, .023, .005), (.012, .023, .005)], 8, .32)
        for x in (-.104, .104):
            rod(hips, BOTTOM, (x, .095, -.023), (x, .089, .019), .008, 6)


def neckline(style, c, s):
    width, front, power = CUTS[style]
    # The loft straddles the centre line by half a sample.
    half = pi/32
    u = max(0, (abs(c)-sin(half))/(1-sin(half)))
    fall = (1-u)**-power if power < 0 else (max(0, s)/cos(half))**power
    drop = (.486-front)*fall if s > 0 else .004*s
    return width*c, (.066+.88*max(0, drop))*s, .486-drop


def yoke(body, style, rings):
    # Shape each row towards the cut edge. The fabric runs back inside the
    # chest at the last row, well below the throat, including during head turns.
    shoulder = [(.407, .187, .127), (.438, .185, .111), (.461, .17, .094),
                (.476, .139, .083), (.483, .096, .073), (.486, .072, .066)]
    cloth(body, TOP, rings+shoulder+[(.39, .05, .048)], 32, .014 if style == "runner" else .021)
    points = body[TOP][0]
    start = len(rings)*32
    for i in range(32):
        t = (i+.5)*pi/16
        c, s = cos(t), sin(t)
        px, py, pz = neckline(style, c, s)
        for j, (height, _, _) in enumerate(shoulder[:-1]):
            index = start+32*j+i
            x, y, z = points[index]
            k = (height-.372)/.114
            points[index] = (x+k*(px-.072*c), y+k**1.5*(py-.066*s),
                             height+k*(pz-.486)+(1-k)*(z-height))
        points[-64+i] = (px, py, pz)
    return np.array(points[:-32]).reshape(-1, 32, 3)[:, 7:9, :].mean(1)


def collar(body, style):
    # Closed strip along the cut, with a rolled outer edge and an inside
    # facing. On a shirt the stand rises behind the neck and opens in front.
    mat = TRIM if style in ("kurta", "runner", "shopper", "delivery") else TOP
    points, faces = body[mat]
    start = len(points)
    for i in range(32):
        t = (i+.5)*pi/16
        c, s = cos(t), sin(t)
        x, y, z = neckline(style, c, s)
        rise = 0
        if style in COLLARED:
            rise = (.024 if style in ("office", "senior") else .016)*min(1, (1-s)*6)
        for width, dz in [(.011, -.007), (.012, -.002), (.004, .004+rise),
                          (-.002, .002+rise), (-.002, -.006)]:
            points.append((x+c*width, y+s*width, z+dz))
        for j in range(5):
            a, b = start+5*i, start+5*((i+1)%32)
            k = (j+1)%5
            faces.extend([(a+j,b+j,b+k), (a+j,b+k,a+k)])
    if style in COLLARED:
        leaves(body, style, mat, np.array(points[start+2::5]))


def leaves(body, style, mat, crest):
    # Fold from the actual stand into a pair of thin, bowed leaves. The
    # spread points follow the chest and turn back onto the shoulders.
    tip = {"office": (.062,.119,.424), "senior": (.073,.122,.415),
           "delivery": (.054,.109,.439), "student": (.049,.104,.446)}[style]
    for side in (-1, 1):
        points = body[mat][0]
        start = len(points)
        loft(body, mat, (0, 0, 0), [(i, .5, .002) for i in range(7)], 8, .24)
        for i in range(7):
            t = i/6
            x, y, z = tip
            hem = np.array([side*(x+(.102-x)*sin(t*pi/2)),
                            y+(.021-y)*t, .481-(.481-z)*(1-t)**2])
            inside = crest[6-i if side > 0 else 9+i]-[0, 0, .002]
            for j in range(start+8*i, start+8*(i+1)):
                width, thickness, _ = points[j]
                u = .5+width*side
                crease = sin(u*pi)
                points[j] = inside*(1-u)+hem*u+[0, .006*crease, .007*crease+thickness]


def placket(body, style, front):
    # Use the actual gathered front, including the tuck at the waist.
    _, depth, height = front.T
    count, gap = (5, .079) if style in ("office", "senior") else (
        (3, .055) if style == "kurta" else (2, .052))
    bottom = .018 if count == 5 else height[-1]-gap*count
    samples = [bottom, *height[height > bottom]]
    edge = TRIM if style == "kurta" else TOP
    band = [(z, .013, .003, 0, np.interp(z, height, depth)+.001) for z in samples]
    if style == "kurta":
        band.insert(0, (bottom-.012, .001, .002, 0, np.interp(bottom-.012, height, depth)))
    loft(body, edge, (0, 0, 0), band, 8, .28)
    for i in range(count):
        z = height[-1]-.024-gap*i
        y = np.interp(z, height, depth)
        rod(body, WHITE, (0, y+.003, z), (0, y+.006, z), .005, 8)
    if style == "office":
        for s in (-1, 1):
            strap = [(.246,.008,.134),(.312,.035,.143),(.371,.057,.146),
                     (.426,.076,.117),(.465,.085,.079),(.493,.078,.024)]
            loft(body, BOTTOM, (0, 0, 0), [(z,.007,.002,s*x,y) for z,x,y in strap], 8, .35)
        loft(body, BOTTOM, (0, .133, 0), [(.16, .031, .004), (.25, .031, .004)], 10, .26)
        loft(body, WHITE, (0, .137, 0), [(.174, .027, .001), (.239, .027, .001)], 8, .23)
        rod(body, BOTTOM, (0, .138, .221), (0, .14, .221), .01, 8)
    if style == "senior":
        loft(body, TOP, (.076, 0, 0), [(.28, .034, .011, 0, .114),
             (.31, .046, .015, 0, .12), (.366, .045, .016, 0, .126)], 12, .53)
        rod(body, SHOE, (.055, .144, .337), (.055, .144, .382), .003, 6)


def pack(body, delivery):
    # Curved school bag or deeper insulated delivery pack.
    d = .115 if delivery else .078
    loft(body, BOTTOM, (0, -.096-d, 0), [
        (.046, .121, d*.87), (.069, .146, d), (.185, .149, d),
        (.357, .145, d*.97), (.411, .127, d*.89), (.434, .09, d*.64)], 16, .54)
    loft(body, TOP, (0, -.096-d*2, 0), [
        (.083, .106, .017), (.105, .122, .032), (.227, .118, .03),
        (.245, .092, .014)], 14, .54)
    piping(body, TRIM, [(-.103, -.116-d*2, .222), (-.067, -.126-d*2, .222),
           (.067, -.126-d*2, .222), (.103, -.116-d*2, .222)], .004)
    for s in (-1, 1):
        loft(body, BOTTOM, (s*.119, 0, 0), [
            (.205, .02, .011, s*.025, .088), (.302, .025, .012, 0, .115),
            (.394, .026, .013, 0, .11), (.462, .026, .015, 0, .084),
            (.487, .023, .015, 0, .04), (.495, .018, .008, 0, 0)], 10)
        piping(body, BOTTOM, [(s*.119, .025, .487), (s*.119, -.052, .478),
              (s*.108, -.14, .381)], .019)
        piping(body, BOTTOM, [(s*.144, .088, .211), (s*.171, -.014, .152),
              (s*.139, -.136, .116)], .012)


def satchel(body):
    loft(body, BAG, (.194, -.026, 0), [
        (-.122, .034, .11), (-.105, .046, .136), (.021, .049, .144),
        (.07, .035, .132), (.079, .021, .109)], 16, .62)
    for direction in (-1, 1):
        piping(body, SHOE, [(.195, -.02+.096*direction, .021), (.173, .097*direction, .268),
              (.151, .089*direction, .406), (.138, .07*direction, .463),
              (.135, 0, .482)], .008)
        rod(body, TRIM, (.241, -.02+.087*direction, .043),
            (.245, -.02+.087*direction, .043), .008, 8)


def outfit(body, style, female):
    torso = .171 if female else .18
    waist = .135 if female else .173 if style == "senior" else .153
    low = [(.004, .158, .114), (.023, .173, .124)] if style in TUCKED else [
        (-.056, .193, .144), (-.049, .194, .146), (.009, .189, .14), (.024, .183, .135)]
    if style == "kurta":
        low = [(-.318, .236, .188), (-.294, .231, .186), (-.217, .227, .181),
               (-.162, .219, .173), (-.108, .209, .162), (-.056, .198, .155),
               (.002, .185, .145), (.034, .168, .136)]
        cloth(body, TRIM, [(-.32, .238, .19), (-.312, .237, .19)], 32, .021)
    rings = low + [(.049, waist+.019, .126), (.067, waist+.014, .124),
        (.083, waist+.018, .129), (.109, waist+.007, .12), (.135, waist+.011, .122),
        (.163, waist, .113), (.22, waist+.004, .115), (.275, torso-.014, .124),
        (.326, torso, .13, 0, .01), (.372, torso+.003, .134, 0, .011)]
    front = yoke(body, style, rings)
    collar(body, style)
    if style in (*TUCKED, "kurta", "student"):
        placket(body, style, front)
    if style in ("student", "delivery"):
        pack(body, style == "delivery")
    if style == "shopper":
        satchel(body)


def sleeve(arm, s, style):
    lengths = {"runner": .152, "casual": .179, "student": .187, "delivery": .201,
               "senior": .244, "shopper": .407, "office": .449, "kurta": .465}
    length = lengths[style]
    short = length < .25
    cuff = [(-length, .059, .064), (.004-length, .061, .066), (.016-length, .061, .066),
            (.019-length, .059, .064), (.035-length, .062, .069)]
    if style in ("delivery", "student", "runner"):
        cloth(arm, TRIM, [(-length-.002, .06, .065), (.004-length, .062, .067),
              (.013-length, .062, .067)], 16, .031, s)
    if not short:
        cuff = [(-length, .046, .048), (.005-length, .048, .05), (.036-length, .05, .052),
                (.04-length, .049, .051), (.044-length, .054, .056), (.059-length, .056, .059),
                (-.337, .053, .057), (-.319, .058, .064), (-.304, .054, .058),
                (-.284, .058, .064), (-.273, .054, .058), (-.248, .058, .063), (-.191, .057, .06)]
        if style == "office":
            rod(arm, WHITE, (s*.046, 0, -.429), (s*.052, 0, -.429), .005, 8)
        if style == "kurta":
            cloth(arm, TRIM, [(-length-.002, .047, .049), (.012-length, .05, .052)], 16, .031, s)
    cloth(arm, TOP, cuff + [(-.11, .062, .07), (-.073, .063, .075),
          (-.018, .065, .084, -s*.009, 0), (.017, .059, .08, -s*.016, 0),
          (.036, .046, .061, -s*.023, 0), (.051, .029, .032, -s*.042, 0)], 16, .031, s)
    # Keep exposed elbows and wrist creases on a continuous weighted surface.
    upper = [(-.343, .045, .048), (-.303, .041, .043), (-.286, .041, .044),
             (-.256, .043, .051), (-.172, .05, .057), (-.108, .047, .055)] if short else []
    loft(arm, BODY, (0, 0, 0), [(-.622, .013, .033), (-.6, .018, .041),
         (-.56, .021, .037), (-.53, .021, .03), (-.512, .023, .03),
         (-.449, .03, .037), (-.381, .042, .048)] + upper, 14, 1)


def hand(fore, s, style):
    if s < 0 and style not in ("student", "kurta"):
        loft(fore, DARK, (0, 0, 0), [(-.224, .028, .034), (-.204, .03, .036)], 12)
        rod(fore, GLASS, (-.025, 0, -.214), (-.034, 0, -.214), .018, 12)
    # Fingers curl progressively toward the palm, with a separate opposed thumb.
    for j, length in enumerate((.056, .072, .079, .073)):
        y = (j-1.5)*.018
        loft(fore, BODY, (0, y, -.318), [
            (-length, .005, .005, -s*.029, .003),
            (-length+.011, .008, .007, -s*.02, .002),
            (-.52*length, .009, .009, -s*.009, .001), (.004, .01, .009)], 7, 1)
    piping(fore, BODY, [(-s*.007, .026, -.264), (-s*.021, .044, -.301),
           (-s*.027, .042, -.331)], .011)


def trousers(leg, knee, s, style):
    calf = [(-.832, .038, .039), (-.79, .037, .044), (-.69, .043, .054),
        (-.594, .058, .071, 0, -.013), (-.551, .063, .072, 0, -.012),
        (-.491, .058, .065), (-.448, .059, .066), (-.424, .063, .069),
        (-.402, .06, .068), (-.332, .069, .08), (-.251, .077, .091)]
    if style == "runner":
        loft(leg, BODY, (0, 0, 0), calf + [(-.18, .083, .093)], 16, 1)
        loft(knee, WHITE, (0, 0, 0), [(-.392, .043, .049), (-.329, .043, .051),
             (-.326, .045, .052), (-.312, .044, .051)], 12)
        rings = [(-.234, .089, .105), (-.222, .089, .106)]
    elif style == "kurta":
        rings = calf
    else:
        rings = [(-.843, .057, .061), (-.831, .056, .06), (-.812, .06, .067),
            (-.784, .053, .06), (-.761, .054, .061), (-.681, .056, .066),
            (-.565, .068, .077, 0, -.009), (-.5, .069, .077), (-.47, .068, .073),
            (-.445, .07, .076), (-.415, .067, .073), (-.393, .068, .076),
            (-.366, .072, .08), (-.321, .074, .083), (-.244, .083, .093)]
    cloth(leg, BOTTOM, rings + [(-.17, .089, .106), (-.106, .091, .112, 0, -.006),
          (-.058, .092, .111, 0, -.008), (.016, .08, .098)], 16, .027, s)


def footwear(foot, s, style):
    sport = style in ("runner", "student", "casual")
    # Cross sections run heel to toe. Rotate Z into Y, keeping winding and
    # matching the heel height and toe lever used by the foot placement solver.
    for sole in (True, False):
        mat = (WHITE if sport else DARK) if sole else SHOE
        vertices, _ = foot[mat]
        first = len(vertices)
        sections = [(-.071, .023, .004), (-.063, .039, .014), (-.037, .047, .027),
            (.001, .048, .033), (.038, .046, .027), (.078, .051, -.005),
            (.11, .057, -.026), (.149, .054, -.037), (.18, .037, -.041), (.193, .019, -.048)]
        profile = []
        for y, width, top in sections:
            lift = max(0, y-.139)*.23
            low, high = (-.096+lift, -.074+lift) if sole else (-.078+lift, top)
            profile.append((y, width+(.003 if sole else 0), (high-low)/2,
                            -s*max(0, y-.087)*.118, -(high+low)/2))
        loft(foot, mat, (0, 0, 0), profile, 14, .42 if sole else .69)
        for i in range(first, len(vertices)):
            x, y, z = vertices[i]
            vertices[i] = [x, z, -y]
    for y, z in ((.038, .027), (.053, .016), (.067, .005), (.081, -.005)):
        rod(foot, WHITE if sport else SHOE, (-.026, y, z-.007), (.026, y, z-.007), .004, 6)


def limbs(arm, fore, leg, knee, foot, s, style):
    sleeve(arm, s, style)
    hand(fore, s, style)
    trousers(leg, knee, s, style)
    footwear(foot, s, style)
