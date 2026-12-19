"""Guard separate city and district source extents."""
import unittest

from discovery_source import CITY, COLUMNS
from sources import intersects


class ExtentTests(unittest.TestCase):
    def test_outside_hsr_kept_in_city(self):
        koramangala = (77.614, 12.936, 77.615, 12.937)
        self.assertFalse(intersects(koramangala))
        self.assertTrue(intersects(koramangala, CITY))
        self.assertFalse(intersects([77.8, 13.2, 78, 14], CITY))
        self.assertTrue(set(["names", "addresses", "id", "sources", "geometry"]) <= set(COLUMNS))
