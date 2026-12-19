"""Read the emitted GLBs and validate the shared rig and each cloven sole."""
from collections import Counter
import json
import struct
import unittest

import numpy as np

from bovid import model, ROOT
from canine import skeleton
from canine_mesh import Coat


class BovidTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.models = {species: model(species) for species in ("goat", "cow")}

    def test_unsupported_species(self):
        with self.assertRaises(ValueError):
            model("dog")

    def test_current_release(self):
        for species, data in self.models.items():
            self.assertTrue((ROOT/(species+".glb")).read_bytes() == data, "Run pipeline/bovid.py")

    def load(self, data):
        magic, version, length, n, tag = struct.unpack_from("<4sIII4s", data)
        self.assertEqual((magic, version, length, tag), (b"glTF", 2, len(data), b"JSON"))
        doc = json.loads(data[20:20+n])
        [mesh] = doc["meshes"]
        [part] = mesh["primitives"]
        [skin] = doc["skins"]

        def read(index):
            field = doc["accessors"][index]
            view = doc["bufferViews"][field["bufferView"]]
            dtype = {5126:"<f4",5123:"<u2",5121:"u1"}[field["componentType"]]
            width = {"SCALAR":1,"VEC3":3,"VEC4":4,"MAT4":16}[field["type"]]
            count = field["count"]*width
            self.assertEqual(np.dtype(dtype).itemsize*count, view["byteLength"])
            return np.frombuffer(data, dtype, count, 28+n+view["byteOffset"]).reshape(-1,width)
        attrs = {k: read(v) for k,v in part["attributes"].items()}
        return doc, attrs, read(part["indices"]).reshape(-1,3), read(skin["inverseBindMatrices"])

    def test_hierarchy_and_hooves(self):
        reference = Coat()
        skeleton(reference)
        for species, data in self.models.items():
            with self.subTest(species=species):
                doc, attr, _, inverse = self.load(data)
                nodes = doc["nodes"]
                self.assertEqual(nodes[-1]["name"], species)
                self.assertEqual(doc["skins"][0]["joints"], list(range(23)))
                parents = {child:i for i,node in enumerate(nodes) for child in node.get("children", [])}
                origins = {}
                hip, depth = (.56,.041) if species == "goat" else (1.,.088)
                for i, expected in enumerate(reference.nodes):
                    self.assertEqual(nodes[i]["name"], expected["name"])
                    self.assertEqual(nodes[i].get("children"), expected.get("children"))
                    origin = np.array(nodes[i]["translation"])+origins.get(parents.get(i), 0)
                    origins[i] = origin
                    world = np.eye(4)
                    world[:3,3] = origin
                    np.testing.assert_allclose(world @ inverse[i].reshape(4,4).T, np.eye(4), atol=1e-7)
                    if expected["name"].endswith("Paw"):
                        self.assertAlmostEqual(origin[2], depth-hip)
                        sole = attr["POSITION"][(attr["JOINTS_0"][:,0] == i)
                                              & (attr["POSITION"][:,2] < -hip+.0001)]
                        self.assertEqual(len(sole), 24)
                        self.assertEqual((sole[:,0] < origin[0]).sum(), 12)
                self.assertAlmostEqual(attr["POSITION"][:,2].min(), -hip, places=6)

    def test_topology_weights_and_bounds(self):
        for species, data in self.models.items():
            with self.subTest(species=species):
                _, attr, faces, _ = self.load(data)
                p, w, j = attr["POSITION"], attr["WEIGHTS_0"], attr["JOINTS_0"]
                self.assertLess(len(data), 320000)
                self.assertTrue(9000 < len(faces) < 13500)
                self.assertTrue(np.isfinite(p).all())
                expected = [.33,1.20,.95] if species == "goat" else [.68,2.22,1.68]
                np.testing.assert_allclose(np.ptp(p, axis=0), expected, atol=.04)
                np.testing.assert_allclose(np.linalg.norm(attr["NORMAL"],axis=1), 1, atol=2e-6)
                self.assertEqual(len(p), faces.max()+1)
                self.assertTrue(np.all(w.sum(1) == 255))
                self.assertEqual(set(j[w>0]), set(range(23)))
                self.assertGreater(np.count_nonzero(w[:,1]), 500)
                self.assertTrue(np.all(attr["COLOR_0"][:,3] == 255))
                a,b,c = p[faces].transpose(1,0,2)
                cross = np.cross(b-a, c-a)
                self.assertGreater(np.linalg.norm(cross,axis=1).min(), 0)
                self.assertGreater((a*cross).sum(), 0)
                edges = Counter((i,j) for f in faces.tolist() for i,j in zip(f, f[1:]+f[:1]))
                self.assertTrue(all(count==1 and edges[j,i]==1 for (i,j),count in edges.items()))
