"""Check both navigation modes against all shipped colliders, including junctions."""
from collections import Counter
from math import dist
import unittest

import numpy as np
import shapely as geo

from life_clearance import road_space
from life import allowed, barriers, read, turn


class LifeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.edges = read("life.json")
        cls.lines = np.asarray([geo.LineString(e[3]) for e in cls.edges])
        cls.fixed = barriers(read("data.json"),read("tiles/trees.json"),
                             read("tiles/poles.json"),read("tiles/fixtures.json"))

    def test_restrictions(self):
        denied = [{"access_type":"denied","when":{"heading":"backward"}}]
        self.assertTrue(allowed(denied,"motor","forward"))
        self.assertFalse(allowed(denied,"motor","backward"))
        self.assertTrue(allowed(denied,"foot"))
        closed = [{"access_type":"denied","when":{"mode":["motor_vehicle"]}}]
        self.assertFalse(allowed(closed,"motor","forward"))
        self.assertTrue(allowed(closed,"foot"))

    def test_clearance(self):
        self.assertLessEqual(np.abs(geo.bounds(self.lines)).max(),2047)
        margins = [(.4 if e[2]==.8 else .6) if e[0] else
                   1.39 if e[2]>=8 else .56 if e[2]==4 else .91 for e in self.edges]
        collisions = self.fixed.query(self.lines,predicate="dwithin",distance=margins)
        self.assertEqual(len(collisions[0]),0)

    def test_sidewalks_clear_motor_lanes(self):
        lanes,margins = road_space([edge for edge in self.edges if edge[0]==0])
        paths = geo.STRtree([line for edge,line in zip(self.edges,self.lines) if edge[0] in (1,3)])
        blocked = paths.query(lanes.geometries,predicate="dwithin",distance=margins)
        self.assertEqual(len(blocked[0]),0)

    def test_continuity(self):
        for edge,line in zip(self.edges,self.lines):
            kind,zone,width,points,links = edge[:5]
            self.assertIn(kind,range(4))
            self.assertIn(zone,range(7))
            self.assertGreater(width,0)
            self.assertGreater(line.length,0)
            for j in links:
                target = self.edges[j]
                self.assertEqual(kind==0,target[0]==0)
                if kind:
                    self.assertEqual(points[-1],target[3][0])
                else:
                    self.assertTrue(turn(edge,target,self.fixed))
                    self.assertLess(dist(points[-1],target[3][0]),15)

    def test_coverage(self):
        count = Counter(e[0] for e in self.edges if e[4])
        self.assertGreater(count[0],4000)
        self.assertGreater(count[1],5000)
        self.assertGreater(count[2],120)
        self.assertGreater(count[3],50)
        self.assertEqual({e[1] for e in self.edges},set(range(7)))
        self.assertTrue(all(e[2]>=7 and e[0]==0 for e in self.edges if len(e)>5))
        self.assertEqual({e[5] for e in self.edges if len(e)>5},{7,8})
        for p in [(1298,-561),(174,-49),(55,-431),(-275,-139),(527,241)]:
            nearby = np.where(geo.distance(self.lines,geo.Point(p))<100)[0]
            self.assertTrue(any(self.edges[i][0]==1 and self.edges[i][4] for i in nearby))
            self.assertTrue(any(self.edges[i][0]==0 and self.edges[i][4] for i in nearby))


if __name__=="__main__":
    unittest.main()
