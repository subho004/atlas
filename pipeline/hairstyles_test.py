"""Check hair-card placement on the published walking rigs."""
import unittest
from unittest.mock import Mock, patch

import numpy as np

from garments import TOP
from neckline_test import turn
from people_test import PROFILES, released
from portraits import EYE, HAIR_BIAS, LOCKS, LOOKS, roots


class HairstyleTests(unittest.TestCase):
    def test_flyaways_ignore_transparent_card_edges(self):
        # A single card spans the hair half of the atlas. Only its left
        # half carries hair, so the second section must yield no roots.
        part = {LOCKS: ([(0,0,0),(1,0,0),(0,0,1)], [(0,1,2)])}
        uv = {LOCKS: [(.5,0),(1,0),(.5,1)]}
        mask = np.zeros((384,384), dtype="u1")
        mask[:,:192] = 255
        pack = Mock()
        pack.namelist.return_value = ["hair/test/test_diffuse.png"]
        with patch("portraits.subprocess.check_output",return_value=mask.tobytes()):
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
            for yaw,pitch in ((0,0),(.78,.18),(-.78,.18),(.78,-.18),(-.78,-.18)):
                with self.subTest(style=style,yaw=yaw,pitch=pitch):
                    x,y,z = turn(doc,read,attr,v,yaw,pitch).T
                    back = (tag==TOP)&(abs(x)<.105)&(y<0)
                    tail = (tag==LOCKS)&(z<.487)&(v[:,1]<-.075)
                    level = abs(z[back]-z[tail,None])<.012
                    self.assertTrue(level.any())
                    self.assertGreater((y[back]-y[tail,None])[level].min(),.002)
