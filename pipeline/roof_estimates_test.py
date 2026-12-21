import unittest
import numpy as np
from roof_estimates import estimate


class RoofTests(unittest.TestCase):
    def test_consistent_support(self):
        self.assertEqual(estimate(np.full(12, 11.6), np.ones(12)), 11.5)

    def test_unsupported_roofs(self):
        self.assertIsNone(estimate(np.arange(10, 30), np.ones(20)))
        self.assertIsNone(estimate(np.full(12, 10), np.full(12, .5)))
        self.assertIsNone(estimate(np.full(8, 20), np.ones(8)))
        self.assertIsNone(estimate(np.full(12, -99), np.ones(12)))
