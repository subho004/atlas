"""Validate both rigged releases and their habitat against the pinned district."""
import json
from math import dist, hypot
import unittest
import numpy as np

from birds import model
from birds_sites import support, read
from pilot import ROOT


class Birds(unittest.TestCase):
    def test_anatomy(self):
        for crow in [False, True]:
            with self.subTest(crow=crow):
                mesh = model(crow)
                self.assertTrue({"head", "neck", "tail", "leftWing", "rightWing",
                                 "leftWrist", "rightWrist", "leftFoot", "rightFoot"}
                                <= set(mesh.bones))
                xyz = np.array(mesh.vertices)
                self.assertAlmostEqual(xyz[:, 2].min(), 0, delta=.002)
                self.assertAlmostEqual(np.ptp(xyz[:, 0]), .84 if crow else .66, delta=.045)
                self.assertAlmostEqual(np.ptp(xyz[:, 1]), .42 if crow else .33, delta=.045)
                self.assertLess(len(mesh.triangles), 8700)
                self.assertTrue(np.all(np.array(mesh.weights).sum(axis=1) == 255))
                self.assertTrue(np.any(np.array(mesh.weights)[:, 1] > 0))
                self.assertLess(len(mesh.glb()), 235_000)

    def test_perches_and_corridors(self):
        fixtures = read("tiles/fixtures.json")
        data = read("data.json")
        sites = json.loads((ROOT/"bird-sites.json").read_text())
        self.assertTrue(250 < len(sites) < 4000)
        self.assertEqual(len(set(row[0] for row in sites)), len(sites))
        for fixture, x, y, z, px, py, pz in sites:
            self.assertLess(dist((px, py, pz), support(fixtures[fixture], data["ground"])), .002)
            self.assertIn(z, (0, .02, .05, .08))
            self.assertTrue(3 <= hypot(x-px, y-py) <= 7)
            self.assertLess(max(abs(x), abs(y)), 2047)


if __name__ == "__main__":
    unittest.main()
