"""Pedestrian wardrobe in metres. Origins are the bind joints from people.py."""
from math import cos, pi, sin

from pilot import loft
from rickshaw import rod

TOP, BOTTOM, BODY, TRIM, HAIR, SHOE, WHITE, BAG, DARK, GLASS = range(10)
TUCKED = ("office", "senior", "delivery")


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


def collar(body, style):
    if style in TUCKED or style == "student":
        loft(body, TOP, (0, .007, 0), [
            (.46, .088, .075), (.493, .083, .072), (.518, .068, .067)], 20, .96)
        for s in (-1, 1):
            loft(body, TOP, (0, 0, 0), [
                (.444, .004, .005, s*.056, .12), (.479, .027, .015, s*.047, .094),
                (.5, .026, .02, s*.041, .077), (.518, .023, .019, s*.037, .057)], 10, .65)
    else:
        # A narrow binding follows the change in slope from shoulder to neck.
        mat = TRIM if style in ("kurta", "shopper") else TOP
        loft(body, mat, (0, .006, 0), [
            (.48, .101, .082), (.491, .094, .085), (.499, .069, .072)])


def placket(body, style, rings):
    # Follow the cotton across the chest and back into the waistband.
    front = [(z, d+(offset[-1] if offset else 0)+.002) for z, _, d, *offset in rings
             if z >= (.326 if style in ("kurta", "student") else .018)]
    edge = TRIM if style == "kurta" else TOP
    loft(body, edge, (0, 0, 0), [(z, .012, .004, 0, y) for z, y in front], 8, .41)
    previous = -.02
    for z, y in front[1:-2]:
        if z-previous < .063:
            continue
        rod(body, WHITE, (0, y+.002, z), (0, y+.007, z), .005, 8)
        previous = z
    if style == "office":
        for s in (-1, 1):
            piping(body, BOTTOM, [(s*.073, .022, .503), (s*.088, .093, .472),
                  (s*.057, .15, .366), (s*.009, .14, .244)], .005)
        loft(body, BOTTOM, (0, .14, 0), [(.16, .031, .006), (.25, .031, .006)], 10, .26)
        loft(body, WHITE, (0, .146, 0), [(.174, .027, .002), (.239, .027, .002)], 8, .23)
        rod(body, BOTTOM, (0, .148, .221), (0, .15, .221), .01, 8)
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
        (.326, torso, .13, 0, .01), (.372, torso+.003, .134, 0, .011),
        (.407, torso+.009, .127), (.438, torso+.008, .112), (.461, torso, .102),
        (.477, .144, .093), (.489, .095, .083), (.495, .062, .068)]
    cloth(body, TOP, rings, 32, .014 if style == "runner" else .021)
    collar(body, style)
    if style in (*TUCKED, "kurta", "student"):
        placket(body, style, rings)
    if style in ("student", "delivery"):
        pack(body, style == "delivery")
    if style == "shopper":
        satchel(body)


def sleeve(arm, s, style):
    short = style in ("runner", "casual", "student", "delivery", "senior")
    length = .144 if style == "runner" else .202 if short else .425 if style == "office" else .46
    cuff = [(-length, .058, .063), (.012-length, .061, .065), (.026-length, .06, .064)]
    if style in ("delivery", "student", "runner"):
        cloth(arm, TRIM, [(-length, .06, .065), (.01-length, .063, .067)], 16, .031, s)
    if not short:
        cuff = [(-length, .049, .05), (.008-length, .052, .051), (.034-length, .055, .054),
                (.04-length, .051, .052), (-.361, .057, .059), (-.331, .053, .057),
                (-.303, .057, .064), (-.273, .054, .058), (-.248, .058, .063), (-.191, .057, .06)]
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
