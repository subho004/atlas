"""Offline graph acceptance tests. Do not depend on downloaded data."""
import unittest

import numpy as np
from scipy.sparse.csgraph import dijkstra

from regional_routes import graph, route


class RegionalRoutesTest(unittest.TestCase):
    def test_directed_seam_retains_direction_and_cost(self):
        points, network, edges, seams = graph([
            ((0,0), [(2040,5),(2044,8),(2048,5)], "residential", 1),
            ((1,0), [(2054,5),(2048,5)], "residential", 2),
        ])
        self.assertEqual(points.tolist(), [[2040,5],[2048,5],[2054,5]])
        self.assertEqual(seams, {1:{(0,0),(1,0)}})
        lengths, previous = dijkstra(network, return_predecessors=True)
        self.assertEqual(lengths[0,2], 16)
        self.assertTrue(np.isinf(lengths[2,0]))
        self.assertEqual(route(edges, previous[0], 2), [(0,0),(1,0)])

    def test_crossings_and_near_misses_are_not_junctions(self):
        _, network, _, _ = graph([
            ((0,0), [(1,5),(20,5)], "residential", 3),
            ((0,0), [(15,1),(15,10)], "residential", 3),
            ((0,0), [(20.01,5),(21,5)], "residential", 3),
        ])
        lengths = dijkstra(network, indices=0)
        self.assertTrue(np.isinf(lengths[2:]).all())

    def test_excludes_nonmotor_routes_and_grade_separated_links(self):
        _, network, _, _ = graph([
            ((0,0), [(1,5),(5,5)], "primary", 3),
            ((0,0), [(5,5),(10,5)], "primary", 0),
            ((0,0), [(5,5),(10,5)], "service", 4),
            ((0,0), [(5,5),(10,5)], "footway", 7),
            ((0,0), [(10,5),(20,5)], "secondary", 3),
        ])
        self.assertTrue(np.isinf(dijkstra(network,indices=0)[3]))


if __name__ == "__main__":
    unittest.main()
