"""Sanity checks for the near vehicle release, using its actual binary streams."""
import json
import struct
import unittest

import numpy as np

from fleet import BIKES, CARS, BUSES, COMMERCIAL, ROOT
from car_panels import CUTS
from car_details import CABS, HIGH
from two_wheelers import BIKES as LOCAL_BIKES
from local_transport import TRANSPORT

BODIES = (*BIKES,*CARS,*BUSES,*COMMERCIAL,*LOCAL_BIKES,*TRANSPORT)


def decode(name, raw=None):
    raw = raw or (ROOT / f'fleet-{name}.glb').read_bytes()
    magic, version, size, n = struct.unpack_from('<4sIII',raw)
    if (magic, version, size) != (b'glTF', 2, len(raw)):
        raise ValueError("Unexpected glTF container")
    doc = json.loads(raw[20:20+n])
    stream = raw[n+28:]
    [mesh] = doc['meshes']
    [part] = mesh['primitives']

    def view(index, dtype, dim):
        acc = doc['accessors'][index]
        block = doc['bufferViews'][acc['bufferView']]
        return np.frombuffer(stream,dtype,acc['count']*(1 if acc['type']=='SCALAR' else dim),block['byteOffset']).reshape(-1,dim)
    attr=part['attributes']
    return (view(part['indices'],'<u2',3), view(attr['POSITION'],'<f4',3),
            view(attr['NORMAL'],'<f4',3), view(attr['TEXCOORD_0'],'<f4',2),
            view(attr['COLOR_0'],'u1',4))


class FleetTests(unittest.TestCase):
    def test_vehicle_geometry(self):
        for name in BODIES:
            with self.subTest(name=name):
                faces, v, normals, uv, colors = decode(name)
                self.assertLess(len(faces),7000)
                self.assertGreater(len(faces),2000)
                self.assertTrue(np.isfinite(v).all())
                self.assertTrue(np.allclose(np.linalg.norm(normals,axis=1),1))
                self.assertEqual(len(v),len(uv))
                self.assertEqual(len(v),len(colors))
                self.assertTrue(np.all(colors[:,3]==255))
                self.assertLess(faces.max(),len(v))
                # Positive oriented volume, no collapsed faces.
                a,b,c = v[faces].transpose(1,0,2)
                normals=np.cross(b-a,c-a)
                self.assertGreater((a*normals).sum(),0)
                self.assertGreater(np.linalg.norm(normals,axis=1).min(),0)
                self.assertAlmostEqual(v[:,2].min(),0)

    def test_courier_rack_and_jersey_share_dye_without_a_second_backpack(self):
        _, xyz, _, _, rgba = decode("courier")
        # fleet_parts exports its authoring colours as linear bytes.
        fabric = xyz[(rgba[:,:3] == (0,222,0)).all(axis=1)]
        shirt = fabric[fabric[:,1] > -.4]
        box = fabric[fabric[:,1] < -.43]
        self.assertGreater(np.ptp(box[:,0]),.51)
        self.assertGreater(np.ptp(box[:,2]),.48)
        self.assertGreater(np.ptp(shirt[:,0]),.58)
        dark = xyz[(rgba[:,:3] == (3,3,3)).all(axis=1)]
        straps = dark[(dark[:,2] > 1.12) & (dark[:,2] < 1.30) &
                      (dark[:,1] > -.18) & (dark[:,1] < .2)]
        self.assertEqual(len(straps),0)
        rim = dark[(dark[:,1] < -.43) & (dark[:,2] > 1.27)]
        self.assertGreater(np.ptp(rim[:,0]), np.ptp(box[:,0]))

    def test_passenger_car_details(self):
        patterns = set()
        for name in CARS:
            with self.subTest(name=name):
                _,v,_,uv,colors=decode(name)
                length,width,height=CUTS[name][:3]
                self.assertTrue((np.abs(v).max(axis=0)<=[width/2,length/2,height]).all())
                # The outer edge of each lens wraps along the quarter panel.
                lamp=v[(colors[:,0]>246)&(colors[:,1]>225)&(v[:,0]>0)]
                self.assertGreater(np.ptp(lamp[:,1]),.055)
                # Curved glass has more than just base and top planes.
                glass=v[(colors[:,0]==6)&(colors[:,1]==13)&(colors[:,2]==22)]
                self.assertGreater(len(np.unique(glass[:,2])),8)
                patterns.add((uv[:,1]>0).sum())
        self.assertGreaterEqual(len(patterns),4)

    def test_wiper_sweeps(self):
        angles = np.linspace(.08,1.60,91)
        for name in CARS:
            with self.subTest(name=name):
                _,v,_,uv,_ = decode(name)
                tags = uv[:,1] < -.5
                self.assertEqual(tags.sum(),160)
                length,width,h = CUTS[name][:3]
                w,l = width/2-.099,length/2-.047
                roof = h-(.1 if name in CABS else .04 if name in HIGH else .006)
                low = h*.595+.031-.056*.519-.17*(.034/.515)**1.64
                span = np.hypot(.327*l+.041,roof-.118-low+.022)
                for anchor,limit in [(-.09,.696),(.60,.75)]:
                    blade = tags & np.isclose(uv[:,0],anchor)
                    self.assertEqual(blade.sum(),80)
                    radii = -1-uv[blade,1]
                    self.assertAlmostEqual(radii.max(),min(w*limit,.89*span),places=6)
                    # Each ring must correspond to the distance encoded in UV0.
                    center = v[blade,0].reshape(-1,5).mean(axis=1)
                    np.testing.assert_allclose(center,anchor*w-radii[::5]*np.cos(.08),atol=1e-6)
                    # Include all intermediate joints and both reversal points.
                    x = anchor*w-radii[:,None]*np.cos(angles)
                    t = .038+radii[:,None]*np.sin(angles)/span
                    self.assertLess(t.max(),.956)
                    self.assertLess((np.abs(x)/(w*(.91-.116*t-.053*t*t))).max(),.927)

    def test_passenger_wheels_are_closed_on_the_inboard_face(self):
        for name in CARS:
            faces,v,_,uv,_=decode(name)
            for sign in (-1,1):
                for end in (-1,1):
                    wheel=(uv[:,1]>0)&(uv[:,0]*end>0)&(v[:,0]*sign>0)
                    depth=v[:,0]*sign
                    inside=wheel & (depth<depth[wheel].min()+.0001)
                    a,b,c=v[faces[inside[faces].all(axis=1)]].transpose(1,0,2)
                    area=-sign*np.cross(b-a,c-a)[:,0].sum()/2
                    self.assertGreater(area,.20,name)

    def test_wheel_contact_even_when_spun(self):
        for name in BODIES:
            with self.subTest(name=name):
                _,v,_,uv,_=decode(name)
                pivots=np.unique(uv[uv[:,1]>0],axis=0)
                self.assertEqual(len(pivots),2)
                self.assertLess(pivots[0,0],0)
                self.assertGreater(pivots[1,0],0)
                for center in pivots:
                    radial=v[(uv==center).all(axis=1),1:]-center
                    self.assertAlmostEqual(np.linalg.norm(radial,axis=1).max(),center[1],places=5)


if __name__=="__main__":
    unittest.main()
