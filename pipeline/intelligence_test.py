"""Offline unit and release checks for the 128 m intelligence grid."""
import gzip
import json
import unittest

import numpy as np

from intelligence import ATLAS, SHAPE, SOUTH, WEST, add, encode, maps, parcels, poi, roads_rank


class IntelligenceTest(unittest.TestCase):
    def test_order_and_bounds(self):
        grid = np.ones(SHAPE, dtype=np.uint32)
        add(grid, WEST+128, SOUTH, 0)
        add(grid, WEST, SOUTH+128, 4)
        add(grid, WEST-1, SOUTH, 1)
        add(grid, WEST, SOUTH+576*128, 1)
        grid[-1, -1, 5] = 312
        raw = gzip.decompress(encode(grid))
        self.assertEqual(raw[8], 2)
        self.assertEqual(raw[512*8+4], 2)
        self.assertEqual(raw[-3], 255)
        self.assertEqual(sum(raw), grid.size+256)
        grid[0, 0, 3] = 101
        with self.assertRaises(ValueError):
            encode(grid)

    def test_centroid_orientation(self):
        ring = [(0, 0), (150, 0), (150, 120), (0, 120)]
        grid = np.zeros(SHAPE, dtype=np.uint32)
        parcels(grid, (ring, ring[::-1]))
        self.assertEqual(grid[192, 256, 0], 2)

    def test_overlapping_masks_and_road_priority(self):
        square = [(0, 0), (128, 0), (128, 64), (0, 64)]
        grid = np.zeros((2, 2, 8), dtype=np.uint32)
        line = [(4, 5), (180, 5)]
        maps(grid, 0, 0, [(9, line, 'primary'), (5, line, 'residential')],
             [square, square], [square])
        np.testing.assert_array_equal(grid[0, 0, 1:4], [3, 50, 50])
        self.assertEqual(grid[0, 1, 1], 3)
        self.assertEqual(grid[1].sum(), 0)
        self.assertEqual(roads_rank(7, None), 2)
        self.assertEqual(roads_rank(12, 'path'), 1)

    def test_category_and_status(self):
        self.assertEqual(poi(dict(category='library')), 4)
        self.assertEqual(poi(dict(category='grocery_store')), 5)
        self.assertIsNone(poi(dict(category='cafe', status='permanently_closed')))
        self.assertEqual(poi(dict(category='bus_station', name='BDA Bus Stop')), 7)
        self.assertIsNone(poi(dict(category='bus_station', name='Bus Stop Depot')))

    def test_shipped_version_one(self):
        raw = gzip.decompress((ATLAS/'intelligence.bin').read_bytes())
        grid = np.frombuffer(raw, dtype='uint8').reshape(SHAPE)
        np.testing.assert_array_equal(grid[244, 227], [12, 2, 46, 0, 1, 18, 1, 1])
        self.assertEqual(grid[245, 218, 2], 100)  # Cubbon Park
        self.assertEqual(grid[363, 220, 3], 100)  # Yelahanka Lake
        report = json.loads((ATLAS/'accuracy.json').read_bytes())
        added = sum(c['added'] for c in report['cells'].values())
        self.assertEqual(grid[:, :, 0].sum(), 2176122 + added + 27154)
        self.assertEqual(grid[176:208, 240:272, 0].sum(), 27154)
        self.assertEqual(grid[:, :, 6].sum(), 83)
        self.assertEqual(grid[:, :, 7].sum(), 341)

    def test_indicator_orientation_and_units(self):
        raw = gzip.decompress((ATLAS/'indicators.bin').read_bytes())
        n = SHAPE[0]*SHAPE[1]
        self.assertEqual(len(raw), 3*n)
        cover = np.frombuffer(raw, dtype='uint8', count=n).reshape(SHAPE[:2])
        density = np.frombuffer(raw, dtype='<u2', offset=n).reshape(SHAPE[:2])
        self.assertEqual(cover[245, 218], 100)  # Cubbon Park
        self.assertEqual(cover[363, 220], 0)  # Yelahanka Lake
        self.assertEqual(density[244, 227]*10, 48070)

    def test_land_and_routes(self):
        raw = gzip.decompress((ATLAS/'land.bin').read_bytes())
        cells = np.frombuffer(raw, dtype='uint8').reshape(*SHAPE[:2], 6)
        self.assertLessEqual(cells.max(), 100)
        np.testing.assert_array_equal(cells[244, 227], [0, 16, 0, 0, 0, 1])
        self.assertEqual(cells[:, :, 5].sum(), 957)
