"""Wardrobe topology and fit checks independent of downloaded portraits."""
from collections import defaultdict
import unittest

import numpy as np

from people import PROFILES, assemble


def wardrobe(style):
    parts = {}

    def joint(name, offset, parent=None):
        parts[name] = defaultdict(lambda: ([], []))
        return parts[name]

    assemble(joint, {}, style)
    return parts


class GarmentTests(unittest.TestCase):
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
