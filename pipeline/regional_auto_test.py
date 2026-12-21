import unittest

import numpy as np
from regional_auto import pack


def segment(path, mask=3, kind="residential"):
    return (tuple(path[0]), tuple(path[-1])), path, kind, mask


class PassengerAutoTests(unittest.TestCase):
    def test_shared_intersection_is_not_implied_by_a_bend(self):
        roads = [segment([[0, 0], [20, 0], [40, 0]]),
                 segment([[20, 0], [20, 10]])]
        words = np.frombuffer(pack(roads), "<i4")
        self.assertEqual(tuple(words[1:3]), (3, 4))
        self.assertEqual(words[3:9].tolist(), [0, 0, 2000, 0, 4000, 0])

    def test_one_way_and_access(self):
        origin, a, b, c = [0, 0], [20, 0], [20, 10], [2, 3]
        roads = [segment([origin, a], 1), segment([a, b], 1), segment([origin, b], 2),
                 segment([origin, c], 4), segment([a, c], kind="motorway"),
                 segment([b, c], kind="path"), segment([a, c], 1)]
        words = np.frombuffer(pack(roads), "<u4")
        self.assertEqual(tuple(words[1:3]), (3, 3))
        self.assertEqual((words[-3:] & 0xffffff).tolist(), [1, 2, 0])

    def test_interior_connector_splits_the_road_only_at_an_explicit_reference(self):
        from regional_auto_source import parts
        path = [(0, 0), (7, 0), (10, 0), (10, 10)]
        refs = [{"connector_id": i, "at": at} for i, at in enumerate([0, .5, 1])]
        self.assertEqual(list(parts(path, refs)), [((0, 1), path[:3]), ((1, 2), path[2:])])

    def test_distinct_connectors_at_same_position_stay_separate(self):
        roads = [((1, 2), [[0, 0], [20, 0]], "residential", 3),
                 ((3, 4), [[20, 0], [20, 10]], "residential", 3)]
        self.assertEqual(np.frombuffer(pack(roads), "<u4")[1], 2)

    def test_release_clearance_in_dense_districts_and_across_borders(self):
        import gzip
        import shapely as geo
        from regional_auto import OUTPUT, decode
        from regional_auto_clearance import obstacles
        xy, a, b, widths = decode(gzip.decompress(OUTPUT.read_bytes()))
        xy = xy / 100
        lo = np.minimum(xy[a], xy[b]) - 3
        hi = np.maximum(xy[a], xy[b]) + 3
        for key in ("-6_1", "-6_2", "-2_0", "6_4", "hsr"):
            x,y = (-1,-1) if key=="hsr" else map(int, key.split("_"))
            size = 2 if key=="hsr" else 1
            mask = ((lo[:,0] <= (x+size)*2048) & (hi[:,0] >= x*2048) &
                    (lo[:,1] <= (y+size)*2048) & (hi[:,1] >= y*2048))
            self.assertGreater(int(mask.sum()), 0)
            paths = geo.linestrings(xy[np.column_stack((a[mask], b[mask]))])
            width = widths[mask]
            offset = np.select([width == 30, width == 45, width >= 80, width >= 56],
                               [0., .45, 1.47, 1.1], default=.85)
            for shapes, radius in obstacles(key):
                (idx, _), gaps = geo.STRtree(shapes).query_nearest(
                    paths, max_distance=3, return_distance=True, all_matches=False)
                self.assertTrue(np.all(gaps >= offset[idx] + radius + .75), key)
