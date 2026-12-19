"""Deformation checks on the delivered GLBs, independent of renderer timing."""
import unittest

import numpy as np

from people_test import released, PROFILES, matrices


def pitch(a):
    c, s = np.cos(a), np.sin(a)
    return [[1, 0, 0], [0, c, -s], [0, s, c]]


def surface(style):
    doc, part, read = released(style)
    attr = part["attributes"]
    skin = doc["skins"][0]
    labels = [doc["nodes"][i]["name"] for i in skin["joints"]]
    xyz = read(attr["POSITION"], "<f4", 3)
    tags = read(attr["TEXCOORD_0"], "<f4", 2)[:,0]
    joints = read(attr["JOINTS_0"], "u1", 4)
    weights = read(attr["WEIGHTS_0"], "u1", 4)/255
    inv = read(skin["inverseBindMatrices"], "<f4", 16).reshape(-1, 4, 4)

    def pose(angles):
        transform = matrices(doc, angles) @ inv.transpose(0, 2, 1)
        mixed = np.einsum("ijkm,ij->ikm", transform[joints], weights)
        return np.einsum("ijk,ik->ij", mixed[:, :3], np.c_[xyz, np.ones(len(xyz))])

    return xyz, tags, pose, lambda name: (weights*(joints==labels.index(name))).sum(1)


class DeformationTests(unittest.TestCase):
    def test_conversation_moves_chin_and_lower_lip_without_dragging_nose_or_eyes(self):
        for style in PROFILES:
            with self.subTest(style=style):
                v, tags, pose, _ = surface(style)
                x,y,z = v.T
                dz = (pose({"jaw": pitch(-.088)}) - v)[:,2]
                centre = (tags==10) & (abs(x)<.014) & (y>.105)
                self.assertLess(dz[centre & (z<.578)].min(), -.004)
                self.assertLess(dz[centre & (z>.57) & (z<.587)].min(), -.003)
                self.assertLess(abs(dz[(z>.618) | (tags==11)]).max(), 1e-6)

    def test_sleeve_and_trouser_preserve_outside_radius_at_ninety_degrees(self):
        for style in PROFILES:
            with self.subTest(style=style):
                v, _, pose, weight = surface(style)
                for name, helper, z, sign in [("Knee", "Patella", -.43, -1),
                                               ("Elbow", "ElbowFold", .131, 1)]:
                    outer = (weight("right"+helper) > .60) & (sign*v[:,1]<-.026)
                    self.assertGreater(outer.sum(), 2)
                    bent = pose({"right"+name: pitch(sign*np.pi/2),
                                 "right"+helper: pitch(sign*np.pi/4)})
                    def radius(points):
                        return np.linalg.norm(points[outer,1:] - [0,z], axis=1)
                    self.assertGreater((radius(bent)/radius(v)).min(), .87)

    def test_phone_rigid_in_palm_and_digit_tips_use_separate_hinges(self):
        for style in PROFILES:
            with self.subTest(style=style):
                _, tags, _, weight = surface(style)
                self.assertGreater((tags==27).sum(), 10)
                self.assertTrue((weight("rightWrist")[tags>=27]==1).all())
                for digit in ("Thumb", "Index", "Middle", "Ring", "Little"):
                    self.assertGreater((weight("right"+digit)>.95).sum(), 4)

    def test_profiles_vary_the_eye_and_nose_landmarks_with_shaded_recesses(self):
        eyes, tips = [], []
        for style in PROFILES:
            v, tags, _, _ = surface(style)
            x, y, z = v.T
            _, part, read = released(style)
            attr = part["attributes"]
            shade = read(attr["TEXCOORD_0"], "<f4", 2)[:,1]
            tip = (tags==10) & (abs(x)<.015) & (z>.605) & (z<.648)
            tips.append(y[tip].max())
            eye = tags==11
            eyes.append(z[eye & (x>0)].mean() - z[eye & (x<0)].mean())
            nose = (tags==10) & (abs(x)<.024) & (z>.602) & (z<.623) & (y>.105)
            self.assertGreater(shade[nose].max()-shade[nose].min(), .18)
            self.assertTrue((shade[tags==10]>.2).all())
        self.assertGreater(np.ptp(tips), .005)
        self.assertGreater(np.ptp(eyes), .001)
