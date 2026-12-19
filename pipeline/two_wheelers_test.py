"""Check the GLB consumed by the wheel rig, including contact and shader tags."""
import unittest
import numpy as np

from fleet_test import decode
from two_wheelers import BIKES, bike


def paint(c):
    return np.array([round(255*((x/255+.055)/1.055)**2.4) for x in c])


class TwoWheelerTests(unittest.TestCase):
    def test_chassis(self):
        self.assertEqual(BIKES, ('commuter', 'roadster', 'sport', 'retro', 'stepthrough', 'esport'))
        for i, name in enumerate(BIKES):
            with self.subTest(name=name):
                f, v, n, uv, rgba = decode(name, bike(name))
                self.assertTrue(2000 < len(f) < 7000)
                self.assertTrue(np.isfinite(v).all())
                self.assertTrue(np.allclose(np.linalg.norm(n, axis=1), 1))
                self.assertTrue((np.abs(v).max(axis=0) <= [.425, 1.075 if i<3 else .96, 1.68]).all())
                a,b,c = v[f].transpose(1,0,2)
                normals = np.cross(b-a,c-a)
                self.assertGreater(np.linalg.norm(normals,axis=1).min(),0)
                self.assertGreater((a*normals).sum(),0)
                y,r = (.71,.291) if i<3 else (.644,.241)
                np.testing.assert_allclose(np.unique(uv,axis=0),[[-y,r],[0,0],[y,r]])
                body = f[(uv[f[:,0],1] == 0)]
                centres = v[body].mean(axis=1)
                for axle in (-y,y):
                    tire = v[np.isclose(uv[:,0], axle)]
                    self.assertAlmostEqual(tire[:,2].min(), 0)
                    radii = np.linalg.norm(tire[:,1:]-[axle,r],axis=1)
                    self.assertAlmostEqual(radii.max(), r, places=6)
                    # Probe the central sweep to catch intrusions from the
                    # battery deck, under-seat panels and front apron.
                    near = centres[np.abs(centres[:,0]) < .041]
                    distances = np.linalg.norm(near[:,1:]-[axle,r],axis=1)
                    self.assertGreater(distances.min(), r-.003)

    def test_lights_and_silhouettes(self):
        from fleet_parts import BLINK, PAINT, FABRIC, HEAD, TAIL
        roofs = []
        for name in BIKES:
            _, v, _, _, rgba = decode(name, bike(name))
            def material(tag):
                return v[(rgba[:,:3]==paint(tag)).all(axis=1)]
            self.assertGreater(material(HEAD)[:,1].min(), .4, name)
            self.assertLess(material(TAIL)[:,1].max(), -.58, name)
            for x in (-1,1):
                for y in (-1,1):
                    lamps = material(BLINK)
                    self.assertTrue(((x*lamps[:,0]>.08)&(y*lamps[:,1]>.4)).any(), name)
            self.assertGreater(material(FABRIC)[:,2].max(),1.16,name)
            # Distinct painted silhouettes even with the same finish and rider.
            body = material(PAINT)
            cells = set(map(tuple, np.rint(body[:,1:]*10).astype(int)))
            for old in roofs:
                self.assertGreater(len(cells ^ old), 9, name)
            roofs.append(cells)


if __name__ == '__main__':
    unittest.main()
