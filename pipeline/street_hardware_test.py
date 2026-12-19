"""Verify moving shutter geometry and packed coordinates before tile compression."""
from math import cos, sin
import unittest

import numpy as np

from fixtures import Frame
from mesh_glb import Tile
from street_hardware import shutter, utility


def fixture(yaw=0):
    tile = Tile(0, 0)
    frame = Frame(tile.plain, lambda x, y: 2.64, (15, -9), (cos(yaw), sin(yaw)))
    return tile, frame


class ShutterTests(unittest.TestCase):
    def test_quantized_corrugations_face_the_street_and_clear_the_display(self):
        for yaw in [0, .14, 1.17, 2.93, 5.65]:
            for height in [2.35, 2.74, 3.84]:
                tile, frame = fixture(yaw)
                shutter(tile, frame, 2.18, height)
                batch = tile.walls
                uv = np.asarray(batch.uv)
                self.assertEqual(len(uv), len(batch.points))
                indices = np.asarray(batch.indices).reshape(-1, 3)
                slats = indices[uv[indices[:, 0], 1] < 20]
                outward = np.array([frame.v, -frame.u, 0])
                # Check both supported tile quantization steps.
                for step in [.01, .02]:
                    xyz = np.round(np.array(batch.points)/step)*step
                    a, b, c = xyz[indices].transpose(1, 0, 2)
                    areas = np.linalg.norm(np.cross(b-a, c-a), axis=1)
                    self.assertGreater(areas.min(), 0)
                    a, b, c = xyz[slats].transpose(1, 0, 2)
                    self.assertTrue((np.cross(b-a, c-a) @ outward > 0).all())
                    depths = (xyz-frame.point(0, 0, 0)) @ outward
                    self.assertGreater(depths.min(), .175)
                    self.assertLess(depths.max(), .31)

    def test_header_collects_each_row_while_the_lower_edge_stays_rigid(self):
        tile, frame = fixture()
        shutter(tile, frame, 3.27, 3.12)
        uv = np.asarray(tile.walls.uv, dtype=np.float32)
        z = np.asarray(tile.walls.points)[:, 2] - frame.base
        travel = np.mod(uv[:, 0], 10)
        mask = uv[:, 1] < 20
        top = 3.12 - .47
        self.assertTrue(np.allclose(travel, top-.2))
        self.assertTrue(np.allclose(z + np.mod(uv[:, 1], 10), top))
        self.assertLess(z.min(), .05)
        self.assertAlmostEqual(z[mask].min(), .20)
        for opened in [0, .13, .50, .87, 1]:
            rise = travel * opened
            rise[mask] = np.minimum(uv[mask, 1]-10, rise[mask])
            moved = z + rise
            self.assertLessEqual(moved[mask].max(), top+1e-5)
            # Folded upper lip overlaps the curtain by 10 mm inside the cassette.
            self.assertLessEqual(moved.max(), top+.01001)
            self.assertAlmostEqual(np.ptp(moved[~mask]), np.ptp(z[~mask]), places=5)
            self.assertAlmostEqual(moved[~mask].max()-moved[mask].min(), .01, places=5)
            self.assertAlmostEqual(np.ptp(moved[mask]), travel[0]*(1-opened), places=5)
        self.assertGreater(moved.min(), 2.47)

    def test_unrepresentable_heights_do_not_alias_material_tags(self):
        for height in [.58, 14.9]:
            tile, frame = fixture()
            with self.assertRaises(ValueError):
                shutter(tile, frame, 2.8, height)
            self.assertFalse(tile.walls.points)

    def test_utility_box_avoids_narrow_entrances_and_mounts_on_the_left(self):
        tile, frame = fixture()
        utility(frame, 1.23, 2.85, 1)
        utility(frame, 1.55, 2.09, 1)
        self.assertFalse(tile.plain.points)
        for seed in (1, 9):
            tile, frame = fixture()
            utility(frame, 2.7, 2.85, seed)
            relative = np.array(tile.plain.points)-frame.point(0, 0, 0)
            self.assertGreater(len(relative), 8)
            self.assertLess(relative[:, 0].max(), -1.22)
            self.assertGreater(relative[:, 1].min(), -.31)
            self.assertLess(relative[:, 2].max(), 2.85)
            self.assertGreater(relative[:8, 1].max(), -.17)


if __name__ == "__main__":
    unittest.main()
