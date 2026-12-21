import unittest
from math import hypot

import numpy as np
from park_canopy import candidates


class GardenTest(unittest.TestCase):
    def test_infill_respects_cover_gaps_existing_trunks_paths_and_water(self):
        data = dict(green=[[(0, 0), (400, 0), (400, 300), (0, 300)]],
                    water=[[(0, 0), (160, 0), (160, 95), (0, 95)]],
                    buildings=[[8, [(180, 0), (190, 0), (190, 300), (180, 300)]]],
                    roads=[[8, [(0, 150), (400, 150)], 'path']])
        def sample():
            return candidates(data, [(210, 60)], 0, 0, lambda pts: np.less(pts[:, 0], 230))
        result = sample()
        self.assertEqual(result, sample())
        self.assertGreater(len(result), 300)
        for x, y in result:
            self.assertGreater(hypot(x-210, y-60), 4.99)
            self.assertGreater(abs(y-150), 5.49)
            self.assertTrue(x > 160 or y > 95)
            self.assertGreater(abs(x-185), 9.99)
            self.assertLess(x, 230.01)

    def test_green_and_path_follow_every_terrain_facet(self):
        import shapely as geo
        from mesh_glb import Tile
        from park_canopy import drape, terrain_faces
        from regional_mesh import roads
        from regional_terrain import WEST, SOUTH, sample
        heights = np.array([[0, 0, 0], [0, 400, 0], [0, 0, -250]])
        def ground(x,y):
            return sample(heights,x,y)
        grid = terrain_faces(WEST, SOUTH)
        grass = Tile(0,0)
        path = Tile(0,0)
        drape(grass,ground,grid,geo.box(WEST,SOUTH,WEST+64,SOUTH+64),(137,149,95),.04)
        roads(path,ground,[(2,[(WEST+2,SOUTH+15),(WEST+61,SOUTH+46)],'footway')],grid)
        for tile,offset in [(grass,.04),(path,.1)]:
            points = np.asarray(tile.plain.points)
            triangles = points[np.asarray(tile.plain.indices).reshape(-1,3)]
            self.assertGreater(len(triangles), 3)
            for tri in triangles:
                x,y,z = tri.mean(axis=0)
                self.assertAlmostEqual(z-ground(x,y),offset)
                self.assertGreater(np.cross(tri[1]-tri[0],tri[2]-tri[0])[2],0)
