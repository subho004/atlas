"""Validate the exported ENU meshes against the controller's site layout."""
import json
from math import cos, sin
import struct
import unittest

import numpy as np

from worksite import ROOT, building, model, yard
from worksite_plant import crane, digger, line, load, mixer


def parts(name, angles=None):
    raw = (ROOT / f"site-{name}.glb").read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20+size])

    def read(index):
        attr = doc["accessors"][index]
        offset = size + 28 + doc["bufferViews"][attr["bufferView"]]["byteOffset"]
        return np.frombuffer(raw, "<f4", attr["count"]*3, offset).reshape(-1, 3)

    def visit(i, basis, origin):
        node = doc["nodes"][i]
        origin = origin + basis @ np.asarray(node["translation"])
        t = (angles or {}).get(node["name"], 0)
        basis = basis @ np.array([[1, 0, 0], [0, cos(t), -sin(t)], [0, sin(t), cos(t)]])
        for prim in doc["meshes"][node["mesh"]]["primitives"]:
            yield read(prim["attributes"]["POSITION"]) @ basis.T + origin
        for child in node.get("children", []):
            yield from visit(child, basis, origin)

    return np.concatenate(list(visit(0, np.eye(3), np.zeros(3))))


class Worksite(unittest.TestCase):
    def test_export(self):
        assets = dict(yard=yard, crane=crane, digger=digger, mixer=mixer, line=line, load=load)
        for stage in range(4):
            assets[str(stage)] = lambda node, i=stage: building(node, i)
        for name, assemble in assets.items():
            raw = model(assemble)
            self.assertLess(len(raw), 600000)
            self.assertTrue(raw == (ROOT / f"site-{name}.glb").read_bytes(), name)
            self.assertTrue(np.isfinite(parts(name)).all())

    def test_decks(self):
        for stage, top in enumerate((.2, 9.8, 13, 13)):
            pts = parts(stage)
            self.assertTrue(np.isclose(pts[:,2], top).any())
            above = pts[pts[:,2] > top+.001]
            self.assertFalse(((abs(above[:,0]+9) <= .62) & (abs(above[:,1]-15.5) <= .45)).any())

    def test_gate_and_hooks(self):
        pts = parts("yard")
        self.assertFalse(((pts[:,2] > .05) & (abs(pts[:,0]-12) < 3)).any())
        np.testing.assert_allclose(pts.min(axis=0), (-20,-2.7,-.65), atol=.0001)
        np.testing.assert_allclose(pts.max(axis=0)[:2], (20,34), atol=.0001)
        for name, top in (("load",2.0),("line",1.0)):
            self.assertAlmostEqual(parts(name)[:,2].max(), top, delta=.02)

    def test_excavator(self):
        for boom in (0,.12,.24):
            for stick in (-.12,0,.12):
                pts = parts("digger", dict(boom=boom,stick=stick))
                self.assertAlmostEqual(pts[:,2].min(), 0, places=4)
                self.assertLess(np.linalg.norm(pts[:,:2], axis=1).max(), 3.7)
