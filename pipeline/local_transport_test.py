"""Verify the dimensions, wheel rig and shader contracts on generated GLBs."""
import unittest

import numpy as np

from fleet_test import decode
from local_transport import TRANSPORT, transport


# Collision length, mirror width, clearance height, wheelbase and loaded tyre radius.
LIMITS = {
    'ebus': (12.06, 2.84, 3.43, 6.30, .48),
    'school': (6.44, 2.42, 2.81, 3.30, .36),
    'minitruck': (3.84, 1.80, 2.05, 2.10, .265),
    'pickup': (5.40, 2.04, 2.08, 3.20, .356),
    'carrier': (3.16, 1.60, 1.82, 2.216, .23),
}


class LocalTransportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.models = {kind: decode(kind, transport(kind)) for kind in TRANSPORT}

    def test_geometry_and_budget(self):
        self.assertEqual(set(self.models), set(LIMITS))
        for kind, (faces, xyz, normals, uv, colors) in self.models.items():
            with self.subTest(kind=kind):
                self.assertTrue(2000 <= len(faces) < 7000, len(faces))
                self.assertTrue(np.isfinite(xyz).all())
                self.assertTrue(np.allclose(np.linalg.norm(normals, axis=1), 1))
                self.assertEqual(len(colors), len(xyz))
                self.assertEqual(len(uv), len(xyz))
                a, b, c = xyz[faces].transpose(1, 0, 2)
                cross = np.cross(b-a, c-a)
                self.assertGreater((a*cross).sum(), 0)
                self.assertGreater(np.linalg.norm(cross, axis=1).min(), 0)
                length, width, height = LIMITS[kind][:3]
                bounds = np.abs(xyz).max(axis=0)
                self.assertTrue((bounds <= [width/2, length/2, height]).all(), bounds)
                self.assertTrue((bounds >= np.array([width/2, length/2, height])*.92).all(), bounds)
                self.assertAlmostEqual(xyz[:, 2].min(), 0.)

    def test_contact_and_axles(self):
        for kind, (_, xyz, _, uv, _) in self.models.items():
            with self.subTest(kind=kind):
                wheelbase, radius = LIMITS[kind][3:]
                back, front = np.unique(uv[uv[:, 1] > 0], axis=0)
                self.assertAlmostEqual(float(front[0]-back[0]), wheelbase, places=5)
                for pivot in (back, front):
                    tyre = xyz[(uv == pivot).all(axis=1)]
                    self.assertAlmostEqual(pivot[1], radius)
                    radial = np.linalg.norm(tyre[:, 1:]-pivot, axis=1)
                    self.assertAlmostEqual(radial.max(), radius, places=5)
                    central = kind == 'carrier' and pivot[0] > 0
                    self.assertEqual(np.abs(tyre[:, 0]).max() < .2, central)

    def test_paint_glass_headlamps_brake_and_turn_channels(self):
        for kind, (_, xyz, _, _, colors) in self.models.items():
            with self.subTest(kind=kind):
                r, g, b = colors[:, :3].T
                self.assertTrue(((r > 200) & (b > 200) & (g < 10)).any())
                self.assertTrue((colors[:, :3] == (6, 13, 22)).all(axis=1).any())
                self.assertGreater(xyz[(r > 246) & (g > 230), 1].min(), 0)
                self.assertLess(xyz[(r > 212) & (r < 237) & (g < 6) & (b < 6), 1].max(), 0)
                blink = xyz[(r > 247) & (g < 56) & (b < 10), :2]
                self.assertEqual(len(np.unique(np.sign(blink), axis=0)), 4)


if __name__ == '__main__':
    unittest.main()
