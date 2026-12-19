"""Terraces must fit the roof and navigation envelope after tile quantization."""
import unittest

import numpy as np
import shapely as geo
from shapely.affinity import rotate

from mesh_glb import Batch
from rooftops import rooftop


def render(poly, seed):
    ring = list(poly.exterior.coords)
    batch = Batch()
    rooftop(batch,poly,list(zip(ring,ring[1:])),7.15,(207,203,189),seed)
    return batch


class TerraceTests(unittest.TestCase):
    def test_repeatable_and_bounded(self):
        poly = geo.box(-15,-10,15,10)
        first = render(poly,1)
        self.assertEqual(first.points,render(poly,1).points)
        counts = [len(render(poly,i).points) for i in range(100)]
        self.assertGreater(len(set(counts)),3)
        self.assertLessEqual(max(counts),100)
        self.assertFalse(render(geo.box(0,0,2,8),1).points)

    def test_concave_footprints_and_winding(self):
        footprint = geo.box(-14,-11,13,10).difference(geo.box(-7,-14,5,3))
        drawn = 0
        for seed in range(64):
            poly = rotate(footprint,seed*7)
            batch = render(poly,seed)
            if not batch.points:
                continue
            drawn += 1
            points = np.rint(np.array(batch.points)*50)/50
            self.assertTrue(np.isfinite(points).all())
            self.assertLessEqual(points[:,2].max(),7.15+3.7)
            self.assertGreaterEqual(points[:,2].min(),7.15-.011)
            triangles = points[np.array(batch.indices).reshape(-1,3)]
            a,b,c = triangles.transpose(1,0,2)
            normals = np.cross(b-a,c-a)
            self.assertTrue((np.linalg.norm(normals,axis=1)>0).all())
            self.assertGreaterEqual(normals[:,2].min(),-1e-8)
            hulls = geo.convex_hull(geo.multipoints(triangles[:,:,:2]))
            self.assertTrue(geo.contains(poly,hulls).all())
        self.assertGreater(drawn,12)


if __name__ == "__main__":
    unittest.main()
