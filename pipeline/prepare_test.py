"""Check the prepared map before generating tiles."""
import json
import unittest

import numpy as np
import shapely as geo

from prepare import BOUNDS, OUTPUT, height


class MapTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.map = json.loads(OUTPUT.read_text())

    def test_height_sources(self):
        feature = {"id": "example", "height": 10, "num_floors": 3}
        self.assertEqual(height(feature, 150), (10, "source"))
        del feature["height"]
        self.assertEqual(height(feature, 150), (9, "levels"))
        del feature["num_floors"]
        self.assertEqual(height(feature, 150), height(feature, 150))
        self.assertEqual(height(feature, 150)[1], "prior")

    def test_rings(self):
        rings = [b["ring"] for b in self.map["buildings"]]
        polygons = [geo.Polygon(r) for r in rings + self.map["parks"] + self.map["water"]]
        self.assertTrue(np.all(geo.is_valid(polygons)))
        self.assertTrue(np.all(geo.covers(BOUNDS, polygons)))
        self.assertTrue(np.all(geo.is_ccw(geo.get_exterior_ring(polygons))))

    def test_grid(self):
        grid = np.array(self.map["ground"])
        self.assertEqual(grid.shape, (129, 129))
        self.assertTrue(np.all(np.isfinite(grid)))
        self.assertGreater(np.ptp(grid), 10)
        self.assertLess(abs(grid).max(), 150)

    def test_geography(self):
        labels = {p["name"]: geo.Point(p["x"], p["y"]) for p in self.map["places"]}
        lake = labels["Agara Lake"]
        self.assertAlmostEqual(lake.y / 110640 + 12.915, 12.92017, places=4)
        self.assertAlmostEqual(lake.x / 108540 + 77.64, 77.64182, places=4)
        self.assertTrue(any(geo.Polygon(w).contains(lake) for w in self.map["water"]))
        self.assertLess(labels["HSR Layout BDA Complex"].x, lake.x)
        self.assertLess(labels["HSR Layout BDA Complex"].y, lake.y)

    def test_coverage(self):
        self.assertGreater(len(self.map["buildings"]), 25000)
        self.assertGreater(len(self.map["roads"]), 6000)
        self.assertGreater(max(geo.Polygon(w).area for w in self.map["water"]), 100000)
        self.assertTrue(any("HSR" in p["name"] for p in self.map["places"]))


if __name__ == "__main__":
    unittest.main()
