"""Head details for the two bovid skins. All scales are in bind-pose metres."""
from math import sin

from canine_mesh import blend, mix, smooth

DARK = (32, 26, 23)
RIM = (68, 53, 42)
HIDE = (184, 173, 150)
CHESTNUT = (85, 47, 33)


def ear(m, side, s, goat):
    def ring(row, u, v):
        x, y, z, w, depth = row
        if goat:
            p = (s*x+.76*w*u+.64*s*depth*v, y+.64*s*w*u-.76*depth*v+.013*u*u, z+s*.15*w*u)
        else:
            p = (s*x, y+s*depth*u+.032*v*v, z+w*v-.018*s*u)
        lining = mix((126, 73, 62), DARK, .58*smooth(-v-.037))
        exterior = CHESTNUT if goat else HIDE
        tint = mix(exterior, lining, smooth((.81-v*v)*2)*smooth((-v if goat else u*s)*2))
        weight = (x-.051)/.038 if goat else (x-.092)/.079
        return p, tint, blend('head', side+'Ear', weight)

    rim = [
        (.054,.508,.239,.012,.013),(.074,.498,.233,.021,.014),(.089,.492,.223,.023,.015),
        (.103,.493,.205,.024,.015),(.114,.497,.188,.027,.013),(.122,.499,.162,.028,.012),
        (.128,.502,.134,.025,.009),(.131,.508,.116,.021,.007),(.132,.513,.103,.017,.006),
        (.133,.519,.092,.009,.004),(.132,.524,.087,.002,.002)
    ] if goat else [
        (.088,1.026,.183,.029,.034),(.117,1.029,.187,.030,.036),
        (.147,1.02,.195,.035,.032),(.171,1.002,.196,.046,.03),(.198,.984,.192,.058,.029),
        (.229,.97,.184,.063,.027),(.259,.958,.172,.06,.024),(.285,.949,.161,.049,.022),
        (.307,.944,.152,.036,.016),(.327,.94,.141,.019,.009),(.337,.939,.135,.003,.003)
    ]
    m.shape(rim, 16, ring)


def horn(m, s, goat):
    def ring(i, u, v):
        x, y, z, w = trace[i]
        color = mix(HIDE, DARK, .21+.79*smooth((i-1)/9))
        radius = w*(1+.03*sin(3*i))
        return (x*s+radius*u,y+radius*v,z), color, "head"
    trace = [
        (.036,.516,.253,.018),(.04,.515,.276,.022),(.044,.51,.294,.021),
        (.049,.502,.312,.020),(.054,.492,.326,.018),(.059,.482,.338,.017),
        (.064,.469,.351,.016),(.068,.452,.362,.015),(.071,.435,.371,.013),
        (.074,.417,.378,.011),(.075,.399,.384,.008),(.077,.377,.389,.002)
    ] if goat else [
        (.073,1.054,.241,.041),(.085,1.048,.272,.048),(.117,1.033,.293,.046),
        (.146,1.009,.326,.043),(.168,.983,.362,.04),(.187,.953,.408,.037),
        (.203,.92,.463,.032),(.212,.891,.521,.028),(.214,.879,.567,.021),
        (.208,.870,.608,.016),(.201,.864,.641,.009),(.191,.861,.676,.002)
    ]
    m.shape(range(len(trace)), 14, ring)


def head(m, goat):
    # The goat's neck carries the skull higher, with a steeper backward horn sweep.
    w, d, h, lift = (.51,.52,.56,.128) if goat else (1,1,1,0)

    def oval(s, x, y, z, a, b, c, color, twist=0, tilt=0, count=12):
        m.oval("head", (s*w*x,d*y,h*z+lift), (w*a,d*b,h*c), color, twist*s, count, tilt)

    for side, s in (("left", -1), ("right", 1)):
        ear(m, side, s, goat)
        horn(m, s, goat)
        # Lateral sockets and an amber iris around the horizontal pupil.
        oval(s,.124,1.126,.155,.021,.039,.029,RIM,.44)
        oval(s,.131,1.132,.153,.019,.035,.024,DARK,.44)
        oval(s,.135,1.136,.153,.018,.026,.020,(158,103,49) if goat else (89,52,29),.44)
        oval(s,.143,1.141,.153,.012,.022,.005 if goat else .012,(17,15,13),.44)
        oval(s,.153,1.145,.159,.003,.003,.003,(210,205,179),.44,count=6)
        oval(s,.121,1.111,.178,.019,.047,.014,CHESTNUT if goat else (164,153,129),.49,-.115)
        # Mouth corners turn up under the muzzle. Frame the nostrils with a soft ridge.
        oval(s,.072,1.312,-.126,.010,.039,.004,RIM,.34,.04)
        oval(s,.057,1.337,-.045,.035,.032,.022,RIM,-.57,-.56)
        oval(s,.068,1.349,-.041,.023,.024,.014,DARK,-.57,-.56)
    oval(1,0,1.329,-.074,.098,.046,.064,(66,53,45) if goat else (52,47,43),0,-.57,18)
    oval(1,0,1.352,-.126,.067,.015,.007,DARK,0,-.085,14)
    if goat:
        def beard(row, u, v):
            y, z, w = row
            return (w*u, y-w*v, z),CHESTNUT,"head"
        m.shape([(.651,.064,.021),(.653,.043,.016),(.649,.021,.015),
                 (.645,.004,.012),(.644,-.016,.008),(.651,-.037,.002)], 12, beard)
