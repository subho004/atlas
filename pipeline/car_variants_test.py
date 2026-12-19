"""Verify the model-space differences that survive paint choice and LOD."""
import unittest

import numpy as np

from car_panels import CUTS, passenger
from fleet_test import decode


class PassengerVariantTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        names = ["tallboy", "compact", "crossover", "mpv", "offroad", "cityev", "cab"]
        cls.parts = {k: decode(k, passenger(k)) for k in names}

    def test_passenger_bounds_and_wheel_motion(self):
        for kind, (faces, xyz, normal, uv, _) in self.parts.items():
            with self.subTest(kind=kind):
                length, width, height = CUTS[kind][:3]
                self.assertTrue((np.max(abs(xyz), axis=0) <= [width/2, length/2, height]).all())
                self.assertTrue(np.isfinite(xyz).all())
                self.assertLess(len(faces), 7000)
                self.assertTrue(np.allclose(np.linalg.norm(normal, axis=1), 1))
                a, b, c = xyz[faces].transpose(1, 0, 2)
                cross = np.cross(b-a, c-a)
                self.assertGreater((a*cross).sum(), 0)
                self.assertGreater(np.linalg.norm(cross, axis=1).min(), 0)
                r = .34 if kind in ("offroad", "crossover") else .301
                axle = .646*(length/2-.047)
                pivots = np.unique(uv[uv[:, 1] > 0], axis=0)
                np.testing.assert_allclose(pivots, [[-axle, r], [axle, r]])
                self.assertEqual((uv[:, 1] < 0).sum(), 160)

    def test_distinct_roof_profiles_and_front_lighting(self):
        rear_glass = set()
        lamps = set()
        for name, (_, xyz, _, _, rgba) in self.parts.items():
            length, width, height = CUTS[name][:3]
            glass = xyz[(rgba[:, :3] == [6, 13, 22]).all(axis=1)]
            rear_glass.add(round(float(-glass[:, 1].min()/length), 3))
            lens = xyz[(rgba[:, 0] > 246) & (rgba[:, 1] > 225) & (xyz[:, 0] > 0)]
            self.assertGreater(np.ptp(lens[:, 1]), .055)
            lamps.add((round(float(lens[:, 0].min()/width), 2),
                       round(float(lens[:, 2].max()/height), 2)))
        self.assertEqual(len(rear_glass), len(self.parts))
        self.assertEqual(len(lamps), len(self.parts))

    def test_high_brake_lamps_on_tall_rear_pillars(self):
        for kind in ("tallboy", "mpv"):
            _, xyz, _, _, rgba = self.parts[kind]
            brake = xyz[(rgba[:, :3] == [220, 2, 1]).all(axis=1)]
            self.assertGreater(np.ptp(brake[:, 2]), .35)
            self.assertTrue((brake[:, 1] < 0).all())


if __name__ == "__main__":
    unittest.main()
