"""Check parked vehicle shapes with the same geometry and sizes as near tiles."""
from random import Random
import unittest

import numpy as np

from amenities import SIZES
from fixtures import Frame, car
from mesh_glb import Batch


def fixture(seed, grade=False):
    tile = Batch()
    def height(x,y):
        return (.034*x-.019*y) if grade else 0
    car(Frame(tile,height,(0,0),(1,0)),Random(seed))
    pts = np.asarray(tile.points)
    faces = np.asarray(tile.indices).reshape(-1,3)
    return pts, faces


class ParkingTests(unittest.TestCase):
    def test_parked_footprints_and_budget(self):
        for seed in range(24):
            with self.subTest(seed=seed):
                v, f = fixture(seed, True)
                self.assertLess(len(f),450)
                self.assertTrue(np.isfinite(v).all())
                self.assertTrue((np.max(abs(v),axis=0) <= SIZES["car"]).all())
                # Quantization must not collapse the door trim or the lights.
                a,b,c = np.rint(v*100)[f].transpose(1,0,2)
                n = np.cross(b-a,c-a)
                self.assertGreater((a*n).sum(),0)
                self.assertGreater(np.linalg.norm(n,axis=1).min(),0)
                clearance = v[:,2]-.034*v[:,0]+.019*v[:,1]
                contacts = np.unique(v[np.isclose(clearance,.08)],axis=0)
                self.assertEqual(len(contacts),8)
                self.assertAlmostEqual(clearance.min(),.08)
                self.assertTrue((np.ptp(contacts,axis=0)[:2] > [2,1.5]).all())

    def test_bodies_are_repeatable_and_have_distinct_windscreen_lengths(self):
        shapes = set()
        for seed in range(80):
            pts, _ = fixture(seed)
            roof = pts[pts[:,2] > pts[:,2].max()-.035]
            shapes.add(round(np.ptp(roof[:,0]),2))
        self.assertGreaterEqual(len(shapes),7)
        np.testing.assert_array_equal(fixture(33)[0],fixture(33)[0])


if __name__ == "__main__":
    unittest.main()
