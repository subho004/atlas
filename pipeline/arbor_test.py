"""Tree growth invariants across the two additive city levels."""
from math import dist
import unittest
from unittest.mock import patch

import numpy as np
from shapely import Point

import arbor
from mesh_glb import Batch


class ArborTest(unittest.TestCase):
    def grow(self, x, y):
        base, detail = Batch(), Batch()
        arbor.tree(base, detail, Point(x, y), lambda u, v: 11)
        return base, detail

    def test_seeded_replay_and_species(self):
        self.assertEqual(arbor.profile(-1337.43, 1623.91)[0]["name"], "mast tree")
        self.assertEqual(arbor.profile(-1887.14, 220.02)[0]["name"], "rain tree")
        for a,b in zip(self.grow(975.95,-1260.90), self.grow(975.95,-1260.90)):
            self.assertEqual(a.points,b.points)
            self.assertEqual(a.colors,b.colors)
            self.assertEqual(a.indices,b.indices)

    def test_every_crown_has_live_wood_in_the_distant_mesh(self):
        names = set()
        for i in range(96):
            x,y = -.13*i, 33.73*i-1200
            form, _ = arbor.profile(x, y)
            names.add(form["name"])
            with patch.object(arbor, "cluster", wraps=arbor.cluster) as cluster:
                base, detail = self.grow(x, y)
            wood = {p for p,(col,_) in zip(base.points,base.colors) if not col[1]}
            self.assertEqual(cluster.call_count, len(form["lobes"]))
            for call in cluster.call_args_list:
                self.assertIn(call.args[1], wood)
            self.assertLess(min(p[2] for p in wood), 11)
            self.assertLessEqual(len(base.indices)//3, 102)
            self.assertLessEqual(len(detail.indices)//3, 90)
            for batch in (base,detail):
                pts = np.asarray(batch.points)
                self.assertTrue(np.isfinite(pts).all())
                self.assertLess(max(dist((x,y), p[:2]) for p in pts), 8.3)
                self.assertEqual(len(pts),len(batch.colors))
                tri = np.asarray(batch.indices).reshape(-1,3)
                a,b,c = pts[tri].transpose(1,0,2)
                self.assertTrue((np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-8).all())
        self.assertEqual(len(names),6)

    def test_stem_winding_and_taper(self):
        batch=Batch()
        arbor.stem(batch, [(0,0,0),(0,0,2),(0,0,3)],[.2,.11,0],5,(100,0,63),0)
        p = np.asarray(batch.points)
        a,b,c = p[np.asarray(batch.indices).reshape(-1,3)].transpose(1,0,2)
        self.assertTrue((np.sum(np.cross(b-a,c-a)[:,:2]*a[:,:2],axis=1)>0).all())
        self.assertLess(np.linalg.norm(p[5,:2]),np.linalg.norm(p[0,:2]))


if __name__=="__main__":
    unittest.main()
