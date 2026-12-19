"""Fit the throat to the moving head and the shirt on each published pedestrian."""
import unittest

import numpy as np
from people_test import PROFILES, matrices, released
from garments import BODY
from portraits import FACE


def turn(doc, read, attr, v, yaw, pitch):
    def rotation(fraction):
        a, b = fraction*yaw, fraction*pitch
        c, s = np.cos(a), np.sin(a)
        return np.array([[c,-s,0],[s,c,0],[0,0,1]]) @ np.array([
            [1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]])

    local = matrices(doc, {"neck": rotation(.36), "head": rotation(.64)})
    bind = read(doc["skins"][0]["inverseBindMatrices"], "<f4", 16).reshape(-1,4,4)
    transform = local @ bind.transpose(0,2,1)
    bones = read(attr["JOINTS_0"], "u1", 4)
    w = read(attr["WEIGHTS_0"], "u1", 4)/255
    skin = np.einsum("ij,ijkl->ikl", w, transform[bones])
    return np.einsum("ijk,ik->ij", skin[:, :3], np.column_stack((v,np.ones(len(v)))))


class NecklineTests(unittest.TestCase):
    def test_nape_stays_in_the_collar_and_throat_extends_into_the_shirt(self):
        for style in PROFILES:
            with self.subTest(style=style):
                doc,part,read = released(style)
                attr = part["attributes"]
                v = read(attr["POSITION"],"<f4",3)
                x,y,z = v.T
                tag = read(attr["TEXCOORD_0"],"<f4",2)[:,0]
                skin = np.isin(tag,[BODY, FACE]) & (abs(x)<.145)
                throat = skin & (abs(x)<.019) & (y>.09) & (z>.38) & (z<.425)
                self.assertGreater(throat.sum(),4)
                for yaw,pitch in ((0,0),(-.78,.18),(.78,-.18)):
                    pos = turn(doc,read,attr,v,yaw,pitch)
                    nape = skin & (z>.479) & (z<.504) & (y<0)
                    self.assertGreater(nape.sum(),12)
                    radius = np.linalg.norm(pos[nape,:2],axis=1)
                    self.assertLess(radius.max(),.065)
                    self.assertLess(np.abs(pos[throat]-v[throat]).max(),1e-6)
