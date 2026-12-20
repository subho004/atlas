import unittest
import numpy as np
from regional_mesh import face, terrain, roads
from regional_terrain import SHAPE, sample, WEST, SOUTH
from mesh_glb import Tile

class Tests(unittest.TestCase):
    def test_winding_and_metric_edges(self):
        f=np.zeros(SHAPE,dtype='int16')
        f[1,1]=100
        self.assertAlmostEqual(sample(f,WEST+16,SOUTH+16),.5)
        a,b=Tile(0,0),Tile(0,0)
        terrain(a,f,WEST,SOUTH)
        terrain(b,f,WEST+2048,SOUTH)
        self.assertEqual(a.plain.points[64::65],b.plain.points[::65])
        self.assertEqual(len(a.plain.indices),6*64*64)
        for mesh in (a.plain,b.plain):
            p=np.array(mesh.points)
            u,v,w=p[np.array(mesh.indices).reshape(-1,3)].transpose(1,0,2)
            self.assertTrue(np.all(np.cross(v-u,w-u)[:,2]>0))

    def test_lines_and_concave_roofs(self):
        t=Tile(0,0)
        roads(t,lambda x,y:0,[(7,[[0,0],[0,0],[1,10]],'secondary')])
        self.assertTrue(np.isfinite(t.plain.points).all())
        self.assertEqual(len(face([[0,0],[10,0],[10,8],[5,2],[0,8]])),9)
