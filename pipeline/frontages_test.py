"""Registration and safety checks for the close-range street layer."""
import io
import json
from math import hypot, isfinite
from random import Random
import unittest

from PIL import Image
from amenities import shop_lights
from mesh import ROOT
from entrances import PANELS, portal
from frontages import SHOPS, choose, display
from mesh_glb import Tile


def sample(kind):
    tile = Tile(0,0)
    portal(tile,(0,0),(1,0),lambda x,y: 0,3.4,2.9,2,(255,255,255),kind)
    return tile


class StreetTests(unittest.TestCase):
    def test_packed_atlas_is_small_and_separates_signs_and_glazing(self):
        self.assertEqual(Image.open(io.BytesIO(PANELS)).size,(1024,512))
        self.assertLess(len(PANELS),62000)
        for i in range(len(SHOPS)):
            panel = sample(i).walls
            self.assertGreater(len(panel.uv),8)
            offset = 5 if i >= 4 else 4
            self.assertTrue(all(.5<x<1 and .5<y-offset<1 for x,y in panel.uv[:4]))
            self.assertTrue(all(.5<x<1 and 2<y<2.5 for x,y in panel.uv[4:8]))

    def test_light_axes_only_follow_shop_bays_and_face_the_pavement(self):
        def bay(kind):
            return ((3.2094,-.5059),(-.8,.6),None,3.8,2.9,2,None,kind)
        lights = shop_lights({(0,0):[bay(None),bay(0),bay(-2)], (1,0):[bay(7)]})
        self.assertEqual(lights, [[3.209,-.506,-1.52,1.14]]*2)
        x,y,u,v = lights[0]
        tile = Tile(0,0)
        portal(tile, (x,y), (-.8,.6), lambda x,y: 0,3.8,2.9,2,(255,255,255),0)
        left,right = tile.walls.points[:2]
        # Display glazing is 45 mm outward from the wall centre plane.
        for i,(a,b) in enumerate([(x,v),(y,-u)]):
            self.assertAlmostEqual((left[i]+right[i])/2-a,.045*b/hypot(u,v))

    def test_released_light_metadata_matches_the_hsr_shop_count(self):
        data = json.loads((ROOT/"tiles/tileset.json").read_text())
        lights = data["extras"]["shopLights"]
        self.assertEqual(len(lights),2452)
        for x,y,u,v in lights:
            self.assertTrue(all(isfinite(n) for n in (x,y,u,v)))
            self.assertGreater(hypot(u,v),1.08)
            self.assertLess(max(abs(x),abs(y)),2100)

    def test_secondary_shop_tag_preserves_glass_sampling_and_hardware(self):
        for i in range(4):
            primary = sample(i).walls
            other = sample(i+4).walls
            self.assertEqual(primary.points,other.points)
            self.assertEqual(primary.uv[8:],other.uv[8:])
            for (u,v),(a,b) in zip(primary.uv[:4],other.uv[:4]):
                self.assertEqual(u,a)
                self.assertEqual(v+1,b)

    def test_window_art_matches_each_uv_slot(self):
        sheet = Image.open(io.BytesIO(PANELS))
        scenes = set()
        for i in range(4):
            x,y = 512+(i%2)*256,256+(i//2)*128
            pane = sheet.crop((x,y,x+256,y+128))
            self.assertEqual(pane.tobytes(),display(i).tobytes())
            scenes.add(pane.tobytes())
            shadows,highlights = pane.convert("L").getextrema()
            self.assertLess(shadows,70)
            self.assertGreater(highlights,200)
        self.assertEqual(len(scenes),4)

    def test_mullions_run_from_the_sill_to_the_sign(self):
        tile = sample(1)
        elevations = {round(z,2) for _,_,z in tile.plain.points[:8]}
        self.assertEqual(elevations,{.17,2.37})
        self.assertLessEqual(max(z for _,_,z in tile.plain.points),2.9+.001)

    def test_awnings_clear_the_eye_and_doors_stay_in_reach(self):
        for kind in range(-4,8):
            mesh = sample(kind)
            for _,y,z in mesh.plain.points:
                if y<-.35:
                    self.assertGreater(z,2)
            if kind<0:
                self.assertTrue(all(0<=u<=.5 for u,v in mesh.walls.uv))

    def test_shop_rules_exclude_narrow_doors_and_quiet_lanes(self):
        for seed in range(50):
            for name,gate,span in [("27th Main Road",False,3),("24th Main Road",True,1.5),("",True,3)]:
                kind = choose(Random(seed),name,5.6,6,gate,span,2.7)
                self.assertTrue(kind is None or kind<0)
        self.assertTrue(any((choose(Random(i),"27th Main Road",7,6,True,3,2.7) or -1)>0
                            for i in range(10)))


if __name__ == "__main__":
    unittest.main()
