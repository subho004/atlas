"""Validate the shipped tabby in its bind pose, including the leg openings."""
import json
import struct
import unittest

import numpy as np

from canine import skeleton as reference
from canine_mesh import Coat
from feline import ROOT, model


class FelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = (ROOT/"cat.glb").read_bytes()
        magic, version, length, n = struct.unpack_from("<4sIII", cls.data)
        assert (magic, version, length) == (b"glTF", 2, len(cls.data))
        cls.doc = json.loads(cls.data[20:20+n])
        cls.raw = cls.data[28+n:]
        [mesh] = cls.doc["meshes"]
        [cls.part] = mesh["primitives"]
        [cls.skin] = cls.doc["skins"]

    def read(self, index):
        field = self.doc["accessors"][index]
        view = self.doc["bufferViews"][field["bufferView"]]
        dtype = {5126: "<f4", 5123: "<u2", 5121: "u1"}[field["componentType"]]
        width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}[field["type"]]
        count = field["count"]*width
        self.assertEqual(view["byteLength"], count*np.dtype(dtype).itemsize)
        return np.frombuffer(self.raw, dtype, count, view["byteOffset"]).reshape(-1, width)

    def test_release_dimensions_and_skin(self):
        self.assertTrue(self.data == model(), "Regenerate with pipeline/feline.py")
        self.assertLess(len(self.data), 310000)
        attr = self.part["attributes"]
        vertices = self.read(attr["POSITION"])
        self.assertTrue(np.isfinite(vertices).all())
        bounds = self.doc["accessors"][attr["POSITION"]]
        np.testing.assert_allclose(vertices.min(0), bounds["min"])
        np.testing.assert_allclose(vertices.max(0), bounds["max"])
        np.testing.assert_allclose(np.ptp(vertices, axis=0), [.166, .690, .395], atol=.005)
        self.assertAlmostEqual(vertices[:, 2].min(), -.214)
        normal = self.read(attr["NORMAL"])
        np.testing.assert_allclose(np.linalg.norm(normal, axis=1), 1, atol=2e-6)
        joints, weights = self.read(attr["JOINTS_0"]), self.read(attr["WEIGHTS_0"])
        self.assertTrue(self.doc["accessors"][attr["WEIGHTS_0"]]["normalized"])
        self.assertTrue(np.all(weights.sum(1) == 255))
        self.assertEqual(set(joints[weights > 0]), set(range(23)))
        self.assertGreater(np.count_nonzero(weights[:, 1]), 500)

    def test_bone_compatibility_and_pads(self):
        expected = Coat()
        reference(expected)
        nodes = self.doc["nodes"]
        self.assertEqual(nodes[-1], {"name": "cat", "mesh": 0, "skin": 0})
        self.assertEqual(self.skin["joints"], list(range(23)))
        inverse = self.read(self.skin["inverseBindMatrices"]).reshape(-1, 4, 4)
        attr = self.part["attributes"]
        xyz = self.read(attr["POSITION"])
        joints = self.read(attr["JOINTS_0"])
        parents = {c: i for i, node in enumerate(nodes) for c in node.get("children", [])}
        origins = {}
        for i, joint in enumerate(expected.nodes):
            self.assertEqual(nodes[i]["name"], joint["name"])
            self.assertEqual(nodes[i].get("children"), joint.get("children"))
            origins[i] = np.array(nodes[i]["translation"]) + origins.get(parents.get(i), 0)
            basis = np.eye(4)
            basis[:3, 3] = origins[i]
            np.testing.assert_allclose(basis @ inverse[i].T, np.eye(4), atol=1e-7)
            if joint["name"].endswith("Paw"):
                sole = xyz[(joints[:, 0] == i) & (xyz[:, 2] < -.2139)]
                self.assertEqual(len(sole), 12)
                self.assertAlmostEqual(origins[i][2], -.196)
                self.assertAlmostEqual(sole[:, 0].mean(), origins[i][0])
                self.assertAlmostEqual(sole[:, 1].mean(), origins[i][1]+.008)

    def test_closed_winding_and_unfolded_shoulder_seams(self):
        points = self.read(self.part["attributes"]["POSITION"])
        faces = self.read(self.part["indices"]).reshape(-1, 3)
        self.assertTrue(8000 < len(faces) < 12500)
        self.assertEqual(len(np.unique(faces)), len(points))
        a, b, c = points[faces].transpose(1, 0, 2)
        cross = np.cross(b-a, c-a)
        self.assertGreater((a*cross).sum(), 0)
        area = np.linalg.norm(cross, axis=1)
        self.assertGreater(area.min(), 0)
        normal = cross/area[:, None]
        edges = {(u, v): k for k, f in enumerate(faces.tolist())
                 for u, v in zip(f, f[1:]+f[:1])}
        self.assertEqual(len(edges), 3*len(faces))
        for (u, v), k in edges.items():
            self.assertIn((v, u), edges)
            x, y, z = points[u]
            if .05 < abs(y) < .18 and -.12 < z < .026 and abs(x) > .01:
                self.assertGreater(float(normal[k] @ normal[edges[v, u]]), -.1)

    def test_shoulders_share_load_under_an_extended_step(self):
        attr = self.part["attributes"]
        xyz = self.read(attr["POSITION"])
        joints = self.read(attr["JOINTS_0"])
        weights = self.read(attr["WEIGHTS_0"])/255.
        inverse = self.read(self.skin["inverseBindMatrices"]).reshape(-1, 4, 4)
        bind = -inverse[:, 3, :3]
        faces = self.read(self.part["indices"]).reshape(-1, 3)
        a, b = faces.ravel(), np.roll(faces, 1, axis=1).ravel()
        rest = np.linalg.norm(xyz[b]-xyz[a], axis=1)
        for i, node in enumerate(self.doc["nodes"]):
            if not node["name"].endswith("Upper"):
                continue
            chain = [i]
            for bone in chain:
                chain.extend(self.doc["nodes"][bone].get("children", []))
            strength = (weights*np.isin(joints, chain)).sum(1)
            for angle in (-.85, .85):
                c, s = np.cos(angle), np.sin(angle)
                tilt = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
                delta = (xyz-bind[i]) @ (tilt-np.eye(3)).T
                posed = xyz+strength[:, None]*delta
                stretch = np.linalg.norm(posed[b]-posed[a], axis=1)-rest
                self.assertLess(stretch.max(), .012)
