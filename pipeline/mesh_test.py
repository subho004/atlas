"""Geometry regression tests and structural checks for the generated tiles."""
import json
import struct
import unittest

import numpy as np
import shapely as geo

from amenities import Layout, rectangle, close
from street import layout
from entrances import entrances, portal
from mesh import ROOT
from mesh_city import STATIONS, building, triangulate, City, road_edges
from mesh_facades import frontage
from mesh_glb import Tile
from occlusion import banks


class GeometryTests(unittest.TestCase):
    def test_bank_fades_on_both_sides_of_north_shore(self):
        mask = banks([[(-10,2),(10,2),(10,20),(-10,20)]], 48)
        self.assertEqual((mask[22,24],mask[23,24]),(255,255))
        self.assertTrue(0 < mask[19,24] == mask[26,24] < 255)
        self.assertEqual((mask[15,24],mask[30,24]),(0,0))
        self.assertFalse(banks([],48).any())

    def test_doorway_has_reveal_threshold_and_clearance(self):
        tile = Tile(0,0)
        portal(tile,(0,0),(1,0),lambda x,y: 0,2,2.5,1,(255,255,255))
        self.assertEqual(len(tile.walls.points),4)
        self.assertEqual(len(tile.walls.uv),4)
        self.assertEqual({round(y,2) for x,y,z in tile.walls.points},{-.03})
        self.assertEqual(min(z for x,y,z in tile.walls.points),.16)
        self.assertEqual(min(y for x,y,z in tile.plain.points[:16]),-.17)
        self.assertLess(max(abs(y) for x,y,z in tile.plain.points),.35)
        self.assertTrue(all(0<=v<=1 for uv in tile.walls.uv for v in uv))

    def test_pull_has_finger_clearance_and_outward_winding(self):
        for style in range(4):
            tile=Tile(0,0)
            portal(tile,(0,0),(1,0),lambda x,y: 0,2,2.5,style,(255,255,255))
            pts=np.array(tile.plain.points[16:40])
            self.assertGreater(-pts[8,1]-.03,.06)
            triangles=np.array(tile.plain.indices[72:72+44*3]).reshape(-1,3)-16
            edges={(a,b) for tri in triangles for a,b in zip(tri,np.roll(tri,-1))}
            self.assertEqual(len(edges),132)
            self.assertTrue(all((b,a) in edges for a,b in edges))
            a,b,c=pts[triangles].transpose(1,0,2)
            self.assertGreater(np.sum(a*np.cross(b,c)),0)
            self.assertGreater(min(y for x,y,z in tile.plain.points),-.25)

    def test_doorways_skip_party_walls(self):
        def house(x):
            return {"ring":list(geo.box(x,0,x+8,8).exterior.coords),
                    "height":9, "id":str(x)}
        data={"roads":[{"line":[(20,-2),(20,10)],"width":6}],
              "buildings":[house(0)],"parks":[],"water":[],"ground":[[0]*129]*129}
        def xs():
            cells=entrances(data,Layout(data,[],[]))
            return {round(p[0]) for p,*_ in cells[(256,256)]}
        self.assertEqual(xs(),{8})
        data["buildings"].append(house(8))
        self.assertEqual(xs(),{16})

    def test_path_rails_follow_water_and_leave_side_paths_open(self):
        data = {"roads":[{"line":[[0,0],[50,0]],"width":1.8},
                         {"line":[[25,0],[25,4]],"width":1.8}],
                "buildings":[],"parks":[],"ground":[[0]*129]*129,
                "water":[list(geo.box(-15,5,60,40).exterior.coords)]}
        layout = Layout(data,[],[])
        layout.banks()
        self.assertGreater(layout.counts["railing"],6)
        for x,y,u,v,depth,height in layout.shapes:
            self.assertGreater(y,0)
            shape=rectangle((x,y),(u,v),1,depth/(u*u+v*v)**.5)
            self.assertFalse(close(layout.roads,shape,0))
            self.assertFalse(close(layout.water,shape,0))

    def test_parking_excludes_marked_crossings(self):
        scene=Layout({"roads":[{"line":[[0,0],[50,0]],"width":8},
                               {"line":[[0,0],[-50,0]],"width":8},
                               {"line":[[0,0],[0,50]],"width":8}],
                      "buildings":[],"ground":[[0]*129]*129,"water":[],"parks":[]},[],[])
        scene.crossings()
        self.assertEqual(scene.counts["crossing"],3)
        scene.place("car",(7,3),(1,0),road=0)
        self.assertEqual(scene.counts["car"],0)
        scene.place("car",(21,3),(1,0),road=0)
        self.assertEqual(scene.counts["car"],1)

    def test_poles_clear_of_trees_buildings_and_water(self):
        data = {"roads":[{"line":[[0,0],[170,0]],"width":6}],
                "buildings":[{"ring":list(geo.box(47,3,51,10).exterior.coords)}],
                "water":[list(geo.box(84,3,90,10).exterior.coords)]}
        trees = geo.STRtree([geo.Point(11,4)])
        poles = list(layout(data,trees))
        self.assertEqual(len(poles),2)
        self.assertTrue(all(x > 90 and y > 3 for x,y,*_ in poles))
        self.assertEqual(poles[1][-1], poles[0][:2])

    def test_courtyard(self):
        shape = geo.box(0,0,8,8).difference(geo.box(1,1,7,7))
        points,indices = triangulate(shape)
        self.assertEqual(len(points),8)
        self.assertEqual(len(indices),24)

    def test_station_footprints_keep_their_roof_height_without_housing_or_portals(self):
        for key in STATIONS:
            base,detail=Tile(0,0),Tile(0,0)
            building(base,detail,geo.box(0,0,140,29),{"id":key,"height":9},lambda x,y: 2)
            self.assertFalse(base.walls.uv)
            self.assertTrue(detail.plain.points)
            self.assertEqual(max(z for x,y,z in base.plain.points+detail.plain.points),11)
            self.assertTrue(any(color==(248,186,24) for color,_ in base.plain.colors))

    def test_facade_and_roof_clearance(self):
        footprint = geo.box(0, 0, 12, 9)
        for i in range(12):
            base,detail = Tile(0,0),Tile(0,0)
            building(base,detail,footprint,{"id":str(i), "height":42},lambda x,y: 0)
            uv = np.array(base.walls.uv)
            self.assertEqual(len(uv), len(base.walls.points))
            self.assertTrue((uv[:,1]>=0).all())
            self.assertEqual(uv[:,1].max(), 1)
            self.assertLessEqual(max(p[2] for p in detail.plain.points), 42+3.7)
            self.assertTrue(any(42.5 < p[2] < 43 for p in detail.plain.points))

    def test_markings_follow_merged_junction(self):
        asphalt = geo.union_all([geo.box(-8,-2,8,2), geo.box(-2,-8,2,8)])
        paint = road_edges(asphalt, asphalt.buffer(1))
        self.assertTrue(paint.contains(geo.Point(5,1.8)))
        self.assertFalse(paint.intersects(geo.box(-1.5,-2.1,1.5,2.1)))

    def test_frontage_faces_road_and_projects_above_walker(self):
        footprint = geo.box(0,0,12,9)
        ring = list(footprint.exterior.coords)
        road = (16,4)
        self.assertEqual(frontage(list(zip(ring,ring[1:])),road),((12,0),(12,9)))
        base,detail = Tile(0,0),Tile(0,0)
        building(base,detail,footprint,{"id":"street","height":9},lambda x,y: 0, road)
        outside = [z for x,y,z in detail.plain.points if x > 12]
        self.assertGreater(min(outside),2.5)
        self.assertLess(max(outside),9.1)

    def test_ground_height_matches_split(self):
        city = City({"ground":[[0,1],[2,4]],"buildings":[],"roads":[],
                     "trees":[],"parks":[],"water":[]})
        self.assertEqual(city.z(-2032,-2032),2)
        self.assertEqual(city.z(-2040,-2032),1.5)
        self.assertEqual(city.z(-2032,-2040),1.25)

    def check_tile(self, node):
        def extent(n):
            box = np.asarray(n["boundingVolume"]["box"])
            return box[:3]-box[[3,7,11]],box[:3]+box[[3,7,11]]
        lo,hi = extent(node)
        for child in node.get("children",[]):
            a,b = extent(child)
            self.assertTrue((a>=lo-1e-6).all() and (b<=hi+1e-6).all())
            self.check_tile(child)
        if "content" not in node:
            return
        raw = (ROOT/"tiles"/node["content"]["uri"]).read_bytes()
        magic,version,total,size,kind = struct.unpack("<4sIII4s",raw[:20])
        self.assertEqual((magic,version,total,kind),(b"glTF",2,len(raw),b"JSON"))
        doc=json.loads(raw[20:20+size])
        self.assertEqual(doc["buffers"][0]["byteLength"],len(raw)-28-size)
        for accessor in doc["accessors"]:
            view = doc["bufferViews"][accessor["bufferView"]]
            if "byteStride" in view:
                self.assertEqual(view["byteStride"] % 4, 0)
                self.assertEqual(view["byteStride"]*accessor["count"], view["byteLength"])
        transform=doc["nodes"][0]
        for prim in doc["meshes"][0]["primitives"]:
            positions=doc["accessors"][prim["attributes"]["POSITION"]]
            for key in ("min","max"):
                xyz=np.array(positions[key])*transform["scale"]+transform["translation"]
                local=xyz[[0,2,1]]*[1,-1,1]
                self.assertTrue((local>=lo).all() and (local<=hi).all())

    def test_all_64_cells(self):
        tiles = json.loads((ROOT/"tiles/tileset.json").read_text())
        self.assertEqual(len(tiles["root"]["children"]),64)
        near=[n["children"][0]["children"][0] for n in tiles["root"]["children"]]
        self.assertEqual(len({n["content"]["uri"] for n in near}),64)
        self.assertTrue(all(n["content"]["uri"].endswith("-near.glb") for n in near))
        self.check_tile(tiles["root"])


if __name__ == "__main__":
    unittest.main()
