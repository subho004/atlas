"""Check hair-card placement on the published walking rigs."""
import unittest
from unittest.mock import Mock, patch

import numpy as np

from garments import TOP
from neckline_test import turn
from people_test import PROFILES, released
from portraits import EYE, HAIR_BIAS, LOOKS
from hair_strands import LOCKS, WISP, roots


def attached(roots, triangles):
    """Each root lies on a swept hair card, within the quantisation tolerance."""
    epsilon = .00001
    lo = triangles.min(axis=1)-epsilon
    hi = triangles.max(axis=1)+epsilon
    for p in roots:
        patch = triangles[((lo<=p)&(hi>=p)).all(axis=1)]
        a,b,c = patch.transpose(1,0,2)
        normal = np.cross(b-a,c-a)
        size = np.linalg.norm(normal,axis=1)
        plane = abs(((p-a)*normal).sum(1)) <= size*epsilon
        inside = plane & (size>1e-12)
        for u,v in ((a,b),(b,c),(c,a)):
            area = (np.cross(v-u,p-u)*normal).sum(1)
            inside &= area >= -epsilon*size*np.linalg.norm(v-u,axis=1)
        if not inside.any():
            return False
    return True


class HairstyleTests(unittest.TestCase):
    def test_flyaway_roots_follow_their_cards_at_full_lift_and_sweep(self):
        for style in PROFILES:
            with self.subTest(style=style):
                _,part,read = released(style)
                attr = part["attributes"]
                tag = read(attr["TEXCOORD_0"],"<f4",2)[:,0]
                f = read(part["indices"],"<u2",1).reshape(-1,3)
                cards = f[tag[f[:,0]]==LOCKS]
                v = read(attr["POSITION"],"<f4",3)
                lift,slope = ((read(attr["TEXCOORD_2"],"<u2",2).astype(float)-32768)/32767).T
                lift = lift.clip(0)
                swept = v+np.column_stack((.014*lift,.006*lift,.014*lift-.009*slope))
                strands = swept[tag==WISP].reshape(-1,6,3)
                self.assertTrue(attached(strands[:,:2].mean(axis=1),swept[cards]))

    def test_flyaways_ignore_transparent_card_edges(self):
        # A single card spans the hair half of the atlas. Only its left
        # half carries hair, so the second section must yield no roots.
        part = {LOCKS: ([(0,0,0),(1,0,0),(0,0,1)], [(0,1,2)])}
        uv = {LOCKS: [(.5,0),(1,0),(.5,1)]}
        mask = np.zeros((384,384), dtype="u1")
        mask[:,:192] = 255
        pack = Mock()
        pack.namelist.return_value = ["hair/test/test_diffuse.png"]
        with patch("hair_strands.subprocess.check_output",return_value=mask.tobytes()):
            (_, opaque), (_, bare) = roots(part,uv,pack,"test",[.25,.75])
        self.assertEqual(len(opaque),1)
        self.assertEqual(len(bare),0)

    def test_silhouettes_differ_and_locks_clear_the_eyes(self):
        silhouettes = set()
        for style in PROFILES:
            with self.subTest(style=style):
                _,part,read = released(style)
                attr = part["attributes"]
                pos = read(attr["POSITION"],"<f4",3)
                tag,bias = read(attr["TEXCOORD_0"],"<f4",2).T
                locks = pos[tag==LOCKS]
                silhouettes.add(tuple(np.rint(np.ptp(locks,axis=0)*100)))
                expected = HAIR_BIAS[LOOKS[style][1]]
                np.testing.assert_allclose(bias[tag==LOCKS]*255,expected,atol=.001)
                x,y,z = locks.T
                fringe = z[(abs(x)<.05)&(y>.084)]
                self.assertGreater(fringe.min(), pos[tag==EYE,2].max()+.002)
        self.assertEqual(len(silhouettes),len(PROFILES))

    def test_tied_ends_stay_outside_the_shirt_while_turning(self):
        for style in ("kurta","runner"):
            doc,part,read = released(style)
            attr = part["attributes"]
            v = read(attr["POSITION"],"<f4",3)
            tag = read(attr["TEXCOORD_0"],"<f4",2)[:,0]
            swing = (32768.-read(attr["TEXCOORD_2"],"<u2",2)[:,0]).clip(0)/32767
            for yaw,pitch in ((0,0),(.78,.18),(-.78,.18),(.78,-.18),(-.78,-.18)):
                with self.subTest(style=style,yaw=yaw,pitch=pitch):
                    x,y,z = turn(doc,read,attr,v,yaw,pitch).T
                    x += swing*np.copysign(.022,yaw)
                    y -= .006*swing
                    back = (tag==TOP)&(abs(x)<.105)&(y<0)
                    tail = (tag==LOCKS)&(z<.487)&(v[:,1]<-.075)
                    level = abs(z[back]-z[tail,None])<.012
                    self.assertTrue(level.any())
                    self.assertGreater((y[back]-y[tail,None])[level].min(),.002)
