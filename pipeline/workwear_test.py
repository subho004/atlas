"""Fit tests on the generated workwear in bind space, without external assets."""
import unittest

import numpy as np

from garments_test import wardrobe
from people import PROFILES
from human_rig import INDEX
from people_test import released
from workwear import (CORD, BADGE, FRAMES, LAPTOP, TIE, INSULATED, JERSEY,
                      EDGE, TAPE, DAYPACK, POCKET, ZIP, WEBBING)


def triangles(mesh):
    vertices, faces = mesh
    return np.array(vertices)[faces]


def front(surface, x, z):
    """Nearest Y where a camera ray looking back along -Y hits the mesh."""
    a, b, c = surface.transpose(1, 0, 2)
    d, e = b-a, c-a
    area = d[:, 0]*e[:, 2] - d[:, 2]*e[:, 0]
    area[abs(area) < 1e-12] = np.nan
    u = ((x-a[:, 0])*e[:, 2] - (z-a[:, 2])*e[:, 0])/area
    v = ((z-a[:, 2])*d[:, 0] - (x-a[:, 0])*d[:, 2])/area
    hit = (u >= 0) & (v >= 0) & (u+v <= 1)
    return (a[:, 1]+u*d[:, 1]+v*e[:, 1])[hit].max(initial=-np.inf)


class WorkwearTests(unittest.TestCase):
    def test_switchable_parts_have_separate_tags_and_the_right_joints(self):
        for style in PROFILES:
            with self.subTest(style=style):
                parts = wardrobe(style)
                active = style in ("casual", "office", "senior", "kurta", "shopper", "student")
                self.assertEqual(FRAMES in parts["head"], active)
                self.assertNotIn(FRAMES, parts["chest"])
                for tag in (CORD, BADGE):
                    self.assertEqual(tag in parts["chest"], active)
                self.assertEqual(LAPTOP in parts["chest"], style in ("casual", "office", "senior"))
                self.assertEqual(TIE in parts["chest"], style == "office")

    def test_the_two_box_rigs_ship_both_packs_and_fixed_print_panels(self):
        for style in PROFILES:
            with self.subTest(style=style):
                _, part, read = released(style)
                attr = part["attributes"]
                tags = read(attr["TEXCOORD_0"], "<f4", 2)[:, 0]
                carrier = style in ("student", "delivery")
                for mat in (INSULATED, JERSEY, EDGE, TAPE, DAYPACK, POCKET, ZIP, WEBBING):
                    self.assertEqual(np.any(tags == mat), carrier)
                if not carrier:
                    continue
                xyz = read(attr["POSITION"], "<f4", 3)
                uv = read(attr["TEXCOORD_1"], "<u2", 2)/65535
                joints = read(attr["JOINTS_0"], "u1", 4)
                weights = read(attr["WEIGHTS_0"], "u1", 4)
                box = tags == INSULATED
                self.assertTrue((joints[box, 0] == INDEX["chest"]).all())
                self.assertTrue((weights[box, 0] == 255).all())
                self.assertLess(xyz[box,1].max(), -.085)
                self.assertGreater(np.ptp(xyz[box,0]), .34)
                self.assertGreater(np.ptp(xyz[box,1]), .28)
                np.testing.assert_allclose(uv[box,1],xyz[box,2],atol=.00001)
                self.assertLess(np.max(abs(xyz[tags==JERSEY,0])),.2)
                self.assertGreater(np.ptp(uv[box,0]), .75)

    def test_rims_surround_both_eyes_without_occluding_them(self):
        for style in PROFILES:
            head = wardrobe(style)["head"]
            if FRAMES not in head:
                continue
            with self.subTest(style=style):
                frame = triangles(head[FRAMES])
                for s in (-1, 1):
                    for x in (.025, .035, .045):
                        self.assertEqual(front(frame, s*x, .130), -np.inf)
                    for z in (.113, .147):
                        self.assertGreater(front(frame, s*.035, z), .110)
                self.assertGreater(front(frame, 0, .136), .120)
                self.assertLess(frame[:, :, 1].min(), 0)

    def test_badge_face_and_both_ends_of_each_ribbon_clear_the_shirt(self):
        for style in PROFILES:
            chest = wardrobe(style)["chest"]
            if BADGE not in chest:
                continue
            with self.subTest(style=style):
                shirt = np.concatenate([triangles(mesh) for tag, mesh in chest.items() if tag < CORD])
                panel, strap = triangles(chest[BADGE]), triangles(chest[CORD])
                for s in (-1, 1):
                    for z in (.173, .230):
                        x = s*.020
                        self.assertGreater(front(panel, x, z), front(strap, x, z))
                        self.assertGreater(front(strap, x, z), front(shirt, x, z))
                    for x, z in ((.012, .28), (.043, .37), (.071, .444)):
                        y = front(strap, s*x, z)
                        self.assertGreater(y, front(shirt, s*x, z))
                        self.assertLess(y-front(shirt, s*x, z), .025)

    def test_tie_covers_buttons_and_reaches_the_throat(self):
        chest = wardrobe("office")["chest"]
        shirt = np.concatenate([triangles(mesh) for tag, mesh in chest.items() if tag < CORD])
        tie = triangles(chest[TIE])
        for z in np.linspace(.042, .419, 40):
            self.assertGreater(front(tie, 0, z), front(shirt, 0, z))
        self.assertGreater(front(tie, 0, .446), .105)
        self.assertLess(tie[:, :, 2].min(), .025)

    def test_laptop_sleeve_stays_on_the_back_with_two_front_straps(self):
        for style in ("office", "senior", "casual"):
            with self.subTest(style=style):
                chest = wardrobe(style)["chest"]
                shirt = np.concatenate([triangles(mesh) for tag, mesh in chest.items() if tag < CORD])
                pack = triangles(chest[LAPTOP])
                self.assertLess(front(pack, 0, .2), -.095)
                self.assertGreater(front(pack, 0, .2), -.130)
                for s in (-1, 1):
                    for x, z in ((.146, .218), (.126, .393), (.121, .458)):
                        self.assertGreater(front(pack, s*x, z), front(shirt, s*x, z))


if __name__ == "__main__":
    unittest.main()
