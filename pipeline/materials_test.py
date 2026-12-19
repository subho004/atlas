import unittest
from PIL import Image
from materials import MAPS, ROOT, similarity


class SurfaceEncodingTests(unittest.TestCase):
    def test_release_matches_sources(self):
        for name in MAPS:
            with self.subTest(name=name):
                original = ROOT / f"{name}.jpg"
                encoded = ROOT / f"{name}.webp"
                self.assertLess(encoded.stat().st_size, original.stat().st_size)
                with Image.open(original) as a, Image.open(encoded) as b:
                    self.assertEqual(a.size, b.size)
                    self.assertGreaterEqual(similarity(a, b), .96)
