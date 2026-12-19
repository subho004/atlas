"""Regression checks for decorative near-LOD street details."""
import unittest

import numpy as np
import shapely as geo

from amenities import Layout
from fixtures import Frame
from mesh_glb import Batch
from mesh_city import road_layers
from road_details import cover, crossing, grille, kerb, repair, utilities


class StreetTests(unittest.TestCase):
    def setUp(self):
        self.mesh = Batch()
        self.frame = Frame(self.mesh, lambda x, y: .04*x-.012*y, (0, 0), (1, 0))

    def test_apron_protects_shop_and_keeps_road_centre(self):
        line = geo.LineString([(1289.32, -580.95), (1288.43, -402.21)])
        shop = geo.Polygon([(1287.13, -559.62), (1283.09, -559.71),
                            (1283.18, -563.67), (1287.22, -563.58)])
        paving, asphalt, _ = road_layers([line], [{"width": 7}], [shop])
        self.assertGreater(shop.intersection(line.buffer(3.5)).area, 5.7)
        self.assertAlmostEqual(geo.union_all(asphalt).distance(shop), .30, places=3)
        self.assertTrue(geo.union_all(asphalt).covers(line))
        self.assertTrue(geo.union_all(paving).contains(geo.Point(1287.34, -561.5)))

    def test_truncated_dashes_and_path_do_not_extend_into_buildings(self):
        lines = [geo.LineString([(0, y), (50, y)]) for y in (0, 12)]
        houses = [geo.box(4, -.4, 9, 1), geo.box(10, 12.6, 14, 14)]
        paving, roads, paint = road_layers(lines, [{"width": 8}, {"width": 2}], houses)
        for shape in roads+paint:
            self.assertGreaterEqual(shape.distance(geo.union_all(houses)), .299)
        self.assertTrue(geo.union_all(paving).covers(geo.Point(12, 12.45)))
        self.assertGreater(len(paint), 1)

    def test_stop_bar_on_approaching_half_for_left_hand_traffic(self):
        crossing(self.frame, 8)
        stop = [(x, y) for x, y, _ in self.mesh.points if x > 1.4]
        self.assertTrue(stop)
        self.assertTrue(all(-3.8 < y < 0 and x > 2 for x, y in stop))

    def test_flat_details_follow_sloped_asphalt_with_upward_faces(self):
        cover(self.frame)
        grille(self.frame)
        repair(self.frame, (4.5, .63, 14))
        crossing(self.frame, 7)
        p = np.asarray(self.mesh.points)
        a, b, c = p[np.array(self.mesh.indices).reshape(-1, 3)].transpose(1, 0, 2)
        self.assertTrue(np.all(np.cross(b-a, c-a)[:, 2] > 0))
        for x, y, z in p:
            self.assertTrue(.09 < z-self.frame.height(x, y) < .14)

    def test_channel_faces_the_road(self):
        kerb(self.frame, (7, -1, True))
        self.assertTrue(all(y > .09 for x, y, z in self.mesh.points[:4]))
        self.assertTrue(all(abs(y) < .1 for x, y, z in self.mesh.points[4:]))

    def test_maintenance_avoids_paths_and_preserves_collision_shapes(self):
        paths = [{"line": [(0, 0), (400, 0)], "width": 8},
                 {"line": [(0, 30), (400, 30)], "width": 2}]
        data = dict(roads=paths, buildings=[], parks=[], ground=[[0]*129]*129, water=[])
        layout = Layout(data, [], [])
        utilities(layout)
        self.assertTrue(layout.cells)
        self.assertFalse(layout.shapes)
        for group in layout.cells.values():
            for _, (_, y), *_ in group:
                self.assertTrue(.65 < abs(y) < 1.5)


if __name__ == "__main__":
    unittest.main()
