"""Check the public regional release without access to the source cache."""
import gzip
import json
import unittest

import numpy as np
from PIL import Image
from mesh import ROOT
from regional_source import GRID
from regional_terrain import SHAPE


class RegionalReleaseTest(unittest.TestCase):
    def test_tile_graph_and_collision_pairs(self):
        path = ROOT/'regions'
        release = json.loads((path/'tileset.json').read_bytes())
        names = set()
        for cluster in release["root"]["children"]:
            for base in cluster["children"]:
                key = base["content"]["uri"].removesuffix(".glb")
                self.assertNotIn(key,names)
                names.add(key)
                detail, = base["children"]
                self.assertEqual(detail["content"]["uri"],key+"-urban.glb")
                for tile in (base,detail):
                    with (path/tile["content"]["uri"]).open("rb") as file:
                        self.assertEqual(file.read(4),b"glTF")
                    self.assertTrue(np.isfinite(tile["boundingVolume"]["box"]).all())
                for layer in ("region-life","obstacles"):
                    with (ROOT/layer/(key+".bin")).open("rb") as file:
                        self.assertEqual(file.read(2),b"\x1f\x8b")
        self.assertEqual(names,{f"{x}_{y}" for x,y in GRID})
        self.assertEqual(names,set(json.loads((path/'coverage.json').read_bytes())))

    def test_field_encoding_and_cover(self):
        raw = gzip.decompress((ROOT/'regional-height.bin').read_bytes())
        field = np.frombuffer(raw,dtype='<i2').reshape(SHAPE).cumsum(axis=1)
        self.assertLess(abs(field).max(),32767)
        # Check both signs and detect wrapped summation on the high ridge.
        self.assertGreater(field.max(),20000)
        self.assertLess(field.min(),-9000)
        with Image.open(ROOT/'regional-cover.webp') as cover:
            self.assertEqual(cover.size,(2048,2048))
            self.assertGreater(cover.getextrema()[0][1],220)
