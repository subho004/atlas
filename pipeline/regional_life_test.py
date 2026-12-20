"""Regression tests for the offline regional lane compiler."""
import sqlite3
import unittest

import shapely as geo

from regional_life import Activity, build, pois


def block(mask):
    return dict(
        buildings=[], green=[], water=[],
        roads=[[8, [(3900, 100), (4000, 100)], "secondary"],
               [8, [(4000, 100), (4100, 100)], "secondary"]],
        roadAccess=[mask, mask],
    )


class RegionalLifeTests(unittest.TestCase):
    def test_continuity_and_one_way(self):
        a, b = block(1), block(1)
        a["roads"].pop()
        b["roads"].pop(0)
        a["roadAccess"].pop()
        b["roadAccess"].pop()
        lanes = build([a, b], [(3, geo.Point(-50, 0))], 4000, 100)
        self.assertEqual(len(lanes), 2)
        self.assertEqual(lanes[0][1], 3)
        self.assertEqual(lanes[0][4], [1])
        self.assertEqual(lanes[1][4], [])
        self.assertTrue(all(e[3][0][1] > 100 and e[3][0][0] > 3900 for e in lanes))
        self.assertTrue(all(len(e) == 5 for e in lanes))
        reverse = build([block(2)], [], 4000, 100)
        self.assertEqual(reverse[1][4], [0])
        self.assertTrue(all(e[3][0][1] < 100 for e in reverse))

    def test_exclusions_and_barriers(self):
        self.assertFalse(build([block(0)], [], 4000, 100))
        cell = block(7)
        ring = [(3940, 80), (3960, 80), (3960, 120), (3940, 120)]
        cell["buildings"].append([18, ring])
        edges = build([cell], [], 4000, 100)
        self.assertEqual({e[0] for e in edges}, {0, 1})
        barrier = geo.Polygon(ring)
        for kind, _, _, path, links in edges:
            self.assertFalse(geo.intersects(geo.LineString(path), barrier))
            self.assertTrue(all(edges[i][0] == kind for i in links))

    def test_modes_and_input_validation(self):
        paths = build([block(4)], [], 4000, 100)
        self.assertEqual({e[0] for e in paths}, {1})
        corrupt = block(3)
        corrupt["roadAccess"].pop()
        with self.assertRaises(ValueError):
            build([corrupt], [], 4000, 100)

    def test_georeferenced_activity(self):
        with sqlite3.connect(":memory:") as db:
            db.executescript("""
                CREATE TABLE sites(n INTEGER PRIMARY KEY,x,y,payload);
                CREATE VIRTUAL TABLE geo USING rtree(n,minX,maxX,minY,maxY);
                INSERT INTO sites VALUES(1,4000,100,'{"category":"cafe"}'),
                  (2,4000,100,'{"category":"school","status":"permanently_closed"}'),
                  (3,4000,5000,'{"category":"school"}');
                INSERT INTO geo SELECT n,x,x,y,y FROM sites;
            """)
            profile = Activity(pois(db, 4000, 100), [])
            line = geo.LineString([(-15, 0), (15, 0)])
            self.assertEqual(profile.lookup(line), 6)
            self.assertEqual(profile.lookup(line, width=9), 5)
            self.assertEqual(profile.lookup(geo.LineString([(80, 0), (95, 0)])), 0)


if __name__ == "__main__":
    unittest.main()
