"""Wardrobe topology and fit checks independent of downloaded portraits."""
from collections import defaultdict
import unittest

import numpy as np

from garments import TOP, TRIM, WHITE
from people import PROFILES, assemble


def wardrobe(style):
    parts = {}

    def joint(name, offset, parent=None):
        parts[name] = defaultdict(lambda: ([], []))
        return parts[name]

    assemble(joint, {}, style)
    return parts


class GarmentTests(unittest.TestCase):
    def test_necklines_open_in_front_and_rise_towards_the_nape(self):
        # Intersect the actual surfaces with the midsagittal plane. A flat
        # cap over the neck or a floating placket would also block the throat.
        for style, height in dict(office=.418, senior=.407, delivery=.432, student=.447,
                                  kurta=.426, shopper=.419, casual=.455, runner=.439).items():
            with self.subTest(style=style):
                chest = wardrobe(style)["chest"]
                cuts = []
                for mat in (TOP, TRIM):
                    if mat not in chest:
                        continue
                    vertices, faces = chest[mat]
                    triangles = np.array(vertices)[faces]
                    a = triangles.reshape(-1, 3)
                    b = np.roll(triangles, 1, axis=1).reshape(-1, 3)
                    mask = (a[:, 0] < 0) & (b[:, 0] >= 0)
                    a, b = a[mask], b[mask]
                    cuts.extend(a + (b-a)*(-a[:, :1]/(b-a)[:, :1]))
                _, y, z = np.array(cuts).T
                self.assertAlmostEqual(z[y > .04].max(), height, delta=.006)
                self.assertGreater(z[y < -.04].max(), .486)

    def test_shirt_and_half_placket_buttons_stop_below_the_opening(self):
        for style, count in dict(office=5, senior=5, delivery=2, student=2, kurta=3).items():
            with self.subTest(style=style):
                vertices, _ = wardrobe(style)["chest"][WHITE]
                x, _, z = np.array(vertices).T
                heights = np.sort(z[np.abs(x) < .008])
                self.assertEqual(1 + (np.diff(heights) > .02).sum(), count)
                self.assertLess(heights.max(), .431)

    def test_sleeve_sections_do_not_fold_back_and_cuff_binding_covers_the_hem(self):
        lengths = []
        for style in PROFILES:
            parts = wardrobe(style)
            for side in ("left", "right"):
                with self.subTest(style=style, side=side):
                    sleeve = parts[side+"Arm"]
                    z = np.array(sleeve[TOP][0])[:, 2].reshape(-1, 16)
                    self.assertGreater(np.diff(z, axis=0).min(), 0)
                    if TRIM in sleeve:
                        edge = np.array(sleeve[TRIM][0])[:16, 2]
                        self.assertGreater((z[0]-edge).min(), .001)
                    if side == "right":
                        lengths.append(round(-z[0].mean(), 3))
        self.assertEqual(len(set(lengths)), len(PROFILES))

    def test_closed_outward_surfaces_within_mesh_budget(self):
        for style in PROFILES:
            with self.subTest(style=style):
                vertices = 0
                for part in wardrobe(style).values():
                    for v, f in part.values():
                        vertices += len(v)
                        a, b, c = np.array(v)[np.array(f)].transpose(1, 0, 2)
                        normals = np.cross(b-a, c-a)
                        self.assertGreater(np.linalg.norm(normals, axis=1).min(), 1e-10)
                        self.assertGreater((a*normals).sum(), 0)
                        edges = {(i, j) for tri in f for i, j in zip(tri, (*tri[1:], tri[0]))}
                        self.assertEqual(len(edges), len(f)*3)
                        self.assertTrue(all((j, i) in edges for i, j in edges))
                self.assertLess(vertices, 5500)

    def test_elbows_deform_across_a_continuous_section(self):
        for style in PROFILES:
            parts = wardrobe(style)
            for side in ("left", "right"):
                with self.subTest(style=style, side=side):
                    faces = [np.array(v)[np.array(f)] for v, f in parts[side+"Arm"].values()]
                    z = np.concatenate(faces)[:, :, 2]
                    crossing = (z.min(1) < -.29) & (z.max(1) > -.29)
                    self.assertGreater(crossing.sum(), 12)

    def test_heel_and_ball_are_level_with_toe_clearance(self):
        for style in PROFILES:
            parts = wardrobe(style)
            for side in ("left", "right"):
                with self.subTest(style=style, side=side):
                    shoe = np.concatenate([v for v, _ in parts[side+"Foot"].values()])
                    y, z = shoe[:, 1], shoe[:, 2]
                    self.assertAlmostEqual(z[y < -.03].min(), -.096, delta=.001)
                    self.assertAlmostEqual(z[y > .1].min(), -.096, delta=.001)
                    self.assertGreater(z[y > .18].min(), -.088)
