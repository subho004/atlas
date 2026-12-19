"""Check the skinned canine release against the locomotion rig."""
from collections import Counter
import json
import struct
import unittest

import numpy as np

from canine import ROOT, model


class CanineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = model()
        magic, version, length, n = struct.unpack_from("<4sIII", cls.data)
        assert (magic, version, length) == (b"glTF", 2, len(cls.data))
        cls.doc = json.loads(cls.data[20:20+n])
        cls.buffer = cls.data[28+n:]
        [mesh] = cls.doc["meshes"]
        [cls.part] = mesh["primitives"]
        cls.attr = cls.part["attributes"]
        [cls.skin] = cls.doc["skins"]
        cls.nodes = {node["name"]: node for node in cls.doc["nodes"]}

    def read(self, index):
        acc = self.doc["accessors"][index]
        offset = self.doc["bufferViews"][acc["bufferView"]]["byteOffset"]
        dtype = {5126: "<f4", 5123: "<u2", 5121: "u1"}[acc["componentType"]]
        return np.frombuffer(self.buffer, dtype, offset=offset,
            count=acc["count"]*{"VEC3":3, "VEC4":4, "MAT4":16, "SCALAR":1}[acc["type"]]
        ).reshape(acc["count"], -1)

    def test_release_is_current(self):
        self.assertTrue((ROOT/"canine.glb").read_bytes() == self.data, "Run pipeline/canine.py")

    def test_feet_and_binds(self):
        inverse = self.read(self.skin["inverseBindMatrices"]).reshape(-1,4,4)
        nodes = self.doc["nodes"]
        parents = {c:i for i,node in enumerate(nodes) for c in node.get("children", [])}
        origins = {}
        for i in self.skin["joints"]:
            origin = nodes[i]["translation"] + (origins[parents[i]] if i in parents else np.zeros(3))
            origins[i] = origin
            m = np.eye(4)
            m[:3,3] = origin
            np.testing.assert_allclose(m @ inverse[i].T, np.eye(4), atol=1e-7)
        coords = self.read(self.attr["POSITION"])
        idx = self.read(self.attr["JOINTS_0"])
        for side, sign in [("left",-1),("right",1)]:
            for end, lever in [("Front", [(-.098,-.175),(.093,-.212)]),
                               ("Rear", [(.086,-.155),(-.133,-.142),(.032,-.1)])]:
                name = side + end
                parts = ["Lower","Paw"] if end == "Front" else ["Lower","Hock","Paw"]
                for segment, offset in zip(parts, lever):
                    np.testing.assert_allclose(self.nodes[name+segment]["translation"], [0,*offset])
                paw = nodes.index(self.nodes[name+"Paw"])
                foot = coords[idx[:,0] == paw] - origins[paw]
                self.assertGreater(origins[paw][0]*sign, .06)
                self.assertAlmostEqual(origins[paw][2], -.397)
                self.assertAlmostEqual(foot[:,2].min(), -.033, places=5)
                self.assertAlmostEqual(foot[:,1].max(), .062, delta=.004)

    def test_geometry_and_skin(self):
        vertices = self.read(self.attr["POSITION"])
        normals = self.read(self.attr["NORMAL"])
        weights = self.read(self.attr["WEIGHTS_0"])
        joints = self.read(self.attr["JOINTS_0"])
        faces = self.read(self.part["indices"]).reshape(-1,3)
        self.assertLess(len(faces), 12500)
        self.assertLess(len(self.data), 310000)
        self.assertTrue(np.isfinite(vertices).all())
        self.assertAlmostEqual(vertices[:,2].min(), -.43)
        self.assertTrue(.65 < np.ptp(vertices[:,2]) < .77)
        self.assertTrue(.85 < np.ptp(vertices[:,1]) < 1.01)
        self.assertTrue(.19 < np.ptp(vertices[:,0]) < .26)
        self.assertEqual(faces.max()+1, len(vertices))
        a,b,c = vertices[faces].transpose(1,0,2)
        cross = np.cross(b-a, c-a)
        self.assertGreater(np.linalg.norm(cross,axis=1).min(), 0)
        self.assertGreater((a*cross).sum(), 0)
        # Every seam, including all four shoulder and thigh openings, has
        # two adjacent triangles with opposite orientation along the edge.
        edges = Counter((i,j) for row in faces.tolist() for i,j in zip(row,row[1:]+row[:1]))
        self.assertTrue(all(count==1 and edges[j,i]==1 for (i,j),count in edges.items()))
        np.testing.assert_allclose(np.linalg.norm(normals,axis=1), 1, atol=2e-6)
        self.assertTrue(np.all(weights.sum(1) == 255))
        self.assertTrue(self.doc["accessors"][self.attr["WEIGHTS_0"]]["normalized"])
        self.assertEqual(set(joints[weights>0]), set(range(23)))
        self.assertGreater(np.count_nonzero(weights[:,1]),500)
        colors = self.read(self.attr["COLOR_0"])
        self.assertTrue(np.all(colors[:,3] == 255))
