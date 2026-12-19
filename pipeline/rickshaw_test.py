"""Validate material batches, wheel pivot points and the actual rendered geometry."""
import json
import struct
import unittest

import numpy as np

from rickshaw import model, RADIUS, ROOT


class RickshawTests(unittest.TestCase):
    electric=False
    @classmethod
    def setUpClass(cls):
        cls.raw = model(electric=cls.electric)
        size = struct.unpack_from("<I",cls.raw,12)[0]
        cls.doc = json.loads(cls.raw[20:20+size])
        cls.binary = cls.raw[28+size:]

    def attr(self,index):
        a = self.doc["accessors"][index]
        view = self.doc["bufferViews"][a["bufferView"]]
        dtype = {5126:"<f4",5123:"<u2",5121:"u1"}[a["componentType"]]
        values = np.frombuffer(self.binary,dtype=dtype,offset=view["byteOffset"],
                               count=view["byteLength"]//np.dtype(dtype).itemsize)
        return values.reshape(a["count"],-1)

    def test_render_budget_and_scale(self):
        tris = draws = 0
        points = []
        self.assertEqual([n["name"] for n in self.doc["nodes"]],
                         ["body","frontWheel","leftWheel","rightWheel"])
        self.assertEqual(self.doc["nodes"][0]["children"],[1,2,3])
        for node in self.doc["nodes"]:
            for p in self.doc["meshes"][node["mesh"]]["primitives"]:
                attrs = p["attributes"]
                xyz = self.attr(attrs["POSITION"])
                points.append(xyz+node["translation"])
                if node["mesh"] == 1:
                    radii = np.linalg.norm(xyz[:,1:],axis=1)
                    self.assertAlmostEqual(radii.max(),RADIUS)
                    self.assertAlmostEqual(points[-1][:,2].min(),0)
                if p["material"]<2:
                    self.assertEqual(self.attr(attrs["COLOR_0"]).shape,(len(xyz),4))
                normals = self.attr(attrs["NORMAL"])
                np.testing.assert_allclose(np.linalg.norm(normals,axis=1),1,atol=1e-5)
                faces = self.attr(p["indices"]).reshape(-1,3)
                a,b,c = xyz[faces].transpose(1,0,2)
                self.assertGreater(np.sum(a*np.cross(b-a,c-a)),0)
                tris += len(faces)
                draws += 1
        span = np.ptp(np.vstack(points),axis=0)
        self.assertTrue(np.all(span<=[1.5,2.8,1.9]))
        self.assertTrue(np.all(span>=[1.2,2.45,1.6]))
        self.assertLess(tris,12000)
        self.assertLessEqual(draws,8)

    def test_materials(self):
        self.assertEqual(self.doc["materials"][2]["alphaMode"],"BLEND")
        self.assertEqual(self.doc["materials"][3]["emissiveFactor"][0],1)


class ElectricRickshawTests(RickshawTests):
    electric=True
    def test_dedicated_shell(self):
        self.assertNotEqual(self.raw, model())
        self.assertEqual((ROOT/"rickshaw-electric.glb").read_bytes(), self.raw)

if __name__ == "__main__":
    unittest.main()
