import json
import struct
import unittest

import numpy as np

from crew import ROOT, build


class CrewTest(unittest.TestCase):
    def test_gear_and_skin(self):
        raw = build()
        self.assertEqual(raw, (ROOT/'crew.glb').read_bytes())
        size = struct.unpack_from('<I', raw, 12)[0]
        doc = json.loads(raw[20:20+size])
        def read(i, dtype, columns):
            a = doc['accessors'][i]
            offset = doc['bufferViews'][a['bufferView']]['byteOffset'] + 28 + size
            return np.frombuffer(raw,dtype,count=a['count']*columns,offset=offset).reshape(-1,columns)

        face, suit, hat = doc['meshes'][0]['primitives']
        for p in (face, suit, hat):
            attr = p['attributes']
            xyz = read(attr['POSITION'],'<f4',3)
            self.assertTrue(np.isfinite(xyz).all())
            self.assertTrue(np.isfinite(read(attr['NORMAL'],'<f4',3)).all())
            self.assertLess(read(p['indices'],'<u2',1).max(), len(xyz))
        helmet = hat['attributes']
        joint = read(helmet['JOINTS_0'],'u1',4)[:,0]
        head = next(i for i,n in enumerate(doc['nodes']) if n['name']=='head')
        self.assertTrue((joint==doc['skins'][0]['joints'].index(head)).all())
        self.assertGreater(read(helmet['POSITION'],'<f4',3)[:,2].max(),.81)
        self.assertLess(read(suit['attributes']['POSITION'],'<f4',3)[:,2].min(),-.93)
