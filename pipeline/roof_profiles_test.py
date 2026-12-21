import sqlite3
import unittest

from roof_profiles import hints, profiles


class RoofProfileTests(unittest.TestCase):
    def test_requires_interior_not_nearby_or_in_concavity(self):
        ring = [(-10, -10), (20, -10), (20, 0), (0, 0), (0, 20), (-10, 20)]
        points = [(8, 8, "industry"), (0, 15, "institution"), (-10.1, 2, "office")]
        self.assertFalse(profiles(points, [ring]))
        points.append((-5, 5, "apartment"))
        self.assertEqual(profiles(points, [ring]), {"-1000,-1000": "apartment"})

    def test_rejects_tiny_mixed_and_duplicate_keys(self):
        ring = [(0, 0), (50, 0), (50, 50), (0, 50)]
        tiny = [(0, 0), (10, 0), (10, 10), (0, 10)]
        points = [(5, 5, "office"), (33, 33, "office")]
        self.assertEqual(profiles(points, [ring]), {"0,0": "office"})
        self.assertFalse(profiles(points, [tiny]))
        self.assertFalse(profiles(points, [tiny, ring]))
        self.assertFalse(profiles(points, [ring, tiny]))
        self.assertFalse(profiles(points + [(6, 5, "institution")], [ring]))

    def test_poi_hints_exclude_weak_and_unrelated_categories(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("CREATE TABLE sites(x,y,payload)")
        db.executemany("INSERT INTO sites VALUES(1,2,?)", [
            ('{"category":"manufacturer","confidence":0.2}',),
            ('{"category":"shopping"}',),
            ('{"category":"hospital","confidence":0.8}',),
        ])
        self.assertEqual(list(hints(db)), [(1, 2, "institution")])
