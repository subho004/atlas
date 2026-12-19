"""Validate the published crowd skins, rest transforms and three UV channels."""
import json
import struct
import unittest

import numpy as np

from people import PROFILES, ROOT


def released(style):
    data = (ROOT / f"people-{style}.glb").read_bytes()
    magic, version, size, n = struct.unpack_from("<4sIII", data)
    assert (magic, version, size) == (b"glTF", 2, len(data))
    doc = json.loads(data[20:20+n])
    [mesh] = doc["meshes"]
    [part] = mesh["primitives"]

    def read(index, dtype, dim):
        acc = doc["accessors"][index]
        start = doc["bufferViews"][acc["bufferView"]]["byteOffset"]
        return np.frombuffer(data, dtype, acc["count"]*dim, start+n+28).reshape(-1, dim)

    return doc, part, read


def matrices(doc, rotations):
    """Compose local glTF node transforms in hierarchy order."""
    world = {}
    def visit(index, parent):
        node = doc["nodes"][index]
        local = np.eye(4)
        local[:3, 3] = node["translation"]
        if node["name"] in rotations:
            local[:3, :3] = rotations[node["name"]]
        world[index] = parent @ local
        for child in node.get("children", []):
            visit(child, world[index])

    skin = doc["skins"][0]
    visit(skin["skeleton"], np.eye(4))
    return np.array([world[i] for i in skin["joints"]])


class PeopleTests(unittest.TestCase):
    def test_same_bone_chains_and_inverse_binds_for_every_wardrobe(self):
        baseline = None
        for style in PROFILES:
            with self.subTest(style=style):
                doc, _, read = released(style)
                skin = doc["skins"][0]
                bones = [doc["nodes"][i] for i in skin["joints"]]
                self.assertEqual(len(bones), 38)
                baseline = baseline or bones
                self.assertEqual(bones, baseline)
                names = [n["name"] for n in bones]
                self.assertEqual(len(set(names)), len(names))
                parents = {doc["nodes"][c]["name"]: n["name"]
                           for n in bones for c in n.get("children", [])}
                chains = [["hips", "spine", "chest", "neck", "head", "jaw"]]
                bind = matrices(doc, {})
                for sign, side in [(-1, "left"), (1, "right")]:
                    chains.append(["chest", *[side+k for k in
                                  ("Clavicle", "Arm", "Elbow", "Wrist", "Fingers")]])
                    chains.append(["hips", *[side+k for k in ("Leg", "Knee", "Foot", "Toe")]])
                    for bone, pivot in [("Arm", [sign*.193, 0, .421]),
                                        ("Wrist", [sign*.193, 0, -.107]),
                                        ("Knee", [sign*.091, 0, -.43]),
                                        ("Foot", [sign*.091, 0, -.845]),
                                        ("Toe", [sign*.091, .128, -.925])]:
                        np.testing.assert_allclose(bind[names.index(side+bone), :3, 3], pivot)
                    for digit in ("Index", "Middle", "Ring", "Little"):
                        chains.append([side+"Fingers", side+digit])
                    chains.extend([[side+"Wrist", side+"Thumb"], [side+"Arm", side+"ElbowFold"],
                                   [side+"Leg", side+"Patella"]])
                self.assertTrue(.19 < bind[names.index("chest"), 2, 3] < .31)
                for chain in chains:
                    self.assertEqual([parents[k] for k in chain[1:]], chain[:-1])
                np.testing.assert_allclose(bind[names.index("head"), :3, 3], [0, -.003, .528])
                inverse = read(skin["inverseBindMatrices"], "<f4", 16).reshape(-1, 4, 4)
                self.assertTrue(np.allclose(bind @ inverse.transpose(0, 2, 1), np.eye(4), atol=1e-6))

    def test_joint_flex_moves_digits_without_dragging_the_thumb_or_heel(self):
        for style in PROFILES:
            with self.subTest(style=style):
                doc, part, read = released(style)
                attr = part["attributes"]
                skin = doc["skins"][0]
                names = [doc["nodes"][i]["name"] for i in skin["joints"]]
                pos = read(attr["POSITION"], "<f4", 3)
                x, y, z = pos.T
                joints = read(attr["JOINTS_0"], "u1", 4)
                weights = read(attr["WEIGHTS_0"], "u1", 4)/255.
                tags = read(attr["TEXCOORD_0"], "<f4", 2)[:, 0]
                palette = {}
                for s, side in [(-1, "left"), (1, "right")]:
                    c, t = np.cos(.38), np.sin(.38)
                    palette[side+"Fingers"] = [[c, 0, s*t], [0, 1, 0], [-s*t, 0, c]]
                    palette[side+"Toe"] = [[1, 0, 0], [0, c, -t], [0, t, c]]
                inv = read(skin["inverseBindMatrices"], "<f4", 16).reshape(-1, 4, 4)
                pose = matrices(doc, palette) @ inv.transpose(0, 2, 1)
                weighted = np.einsum("ijkm,ij->ikm", pose[joints], weights)
                moved = np.einsum("ijk,ik->ij", weighted[:, :3], np.c_[pos, np.ones(len(pos))])
                delta = moved - pos
                for s, side in [(-1, "left"), (1, "right")]:
                    for bone in ("Wrist", "Fingers", "Toe", "Clavicle"):
                        mix = weights[joints == names.index(side+bone)]
                        self.assertGreater(((mix > 0) & (mix < 1)).sum(), 4)
                    # Running shorts leave the upper thigh exposed near the fingertips.
                    hand = (s*x > .14) & (tags == 2) & (joints[:,0] != names.index(side+"Leg"))
                    tips = hand & (z < -.235) & (z > -.275)
                    self.assertGreater(tips.sum(), 20)
                    self.assertLess((s*delta[tips, 0]).max(), -.013)
                    thumb = hand & (z < -.16) & (z > -.205) & (y > .038)
                    self.assertGreater(thumb.sum(), 5)
                    self.assertLess(np.abs(delta[thumb]).max(), 1e-6)
                    shoe = (s*x > 0) & (z < -.918)
                    self.assertGreater(delta[shoe & (y > .18), 2].min(), .017)
                    self.assertLess(np.abs(delta[shoe & (y < -.03)]).max(), 1e-6)

    def test_skinned_outsole_matches_the_walk_controller_at_heel_strike_and_toe_off(self):
        pitch = np.linspace(-.68, .20, 89)[:, None]
        c, s = np.cos(pitch), np.sin(pitch)
        # Same contact envelope as soleHeight in engine/living/biped.ts.
        ankle = np.where(pitch >= 0, .096*c+.071*s, np.maximum(
            .093867*c-.1124*s+.002133, .081612*c-.13047*s+.012088))
        for style in PROFILES:
            doc, part, read = released(style)
            attr = part["attributes"]
            names = [doc["nodes"][i]["name"] for i in doc["skins"][0]["joints"]]
            pos = read(attr["POSITION"], "<f4", 3)
            joints = read(attr["JOINTS_0"], "u1", 4)
            weights = read(attr["WEIGHTS_0"], "u1", 4)/255.
            for side in ("left", "right"):
                with self.subTest(style=style, side=side):
                    toe = names.index(side+"Toe")
                    foot = names.index(side+"Foot")
                    sole = np.isin(joints[:, 0], [foot, toe])
                    _, y, z = pos[sole].T
                    z = z+.845
                    w = (weights[sole]*(joints[sole]==toe)).sum(1)
                    rolled = y*s+z*c
                    flexed = .128*s-.080*c+(z+.080)
                    actual = np.where(pitch >= 0, rolled, rolled+w*(flexed-rolled))
                    self.assertLess(abs(actual.min(1)+ankle.ravel()).max(), 1e-6)
                    # Follow the lowest weighted vertex horizontally relative
                    # to its flat position. A stationary ankle alone fails this.
                    forward = y*c-z*s
                    bent = .128*c+.080*s+(y-.128)
                    correction = np.where(pitch >= 0, -.071*(1-c)-.096*s,
                                          .128*(1-c)-.080*s)
                    sweep = forward + correction - y
                    sweep += np.where(pitch >= 0, 0, w*(bent-forward))
                    contact = np.take_along_axis(sweep, actual.argmin(1)[:, None], axis=1)
                    self.assertLess(abs(contact).max(), .002)

    def test_released_rigs(self):
        for style in PROFILES:
            with self.subTest(style=style):
                doc, part, read = released(style)
                attr = part["attributes"]
                self.assertIn("TEXCOORD_1", attr)
                v = read(attr["POSITION"], "<f4", 3)
                normals = read(attr["NORMAL"], "<f4", 3)
                f = read(part["indices"], "<u2", 1).reshape(-1, 3)
                self.assertTrue(np.isfinite(v).all())
                self.assertTrue(np.allclose(np.linalg.norm(normals, axis=1), 1))
                self.assertLess(len(f), 27000)
                self.assertLess(f.max(), len(v))
                a,b,c = v[f].transpose(1,0,2)
                self.assertGreater((np.cross(b-a,c-a)*a).sum(), 0)
                self.assertAlmostEqual(v[:,2].min(), -.941, delta=.004)
                weights = read(attr["WEIGHTS_0"], "u1", 4)
                joints = read(attr["JOINTS_0"], "u1", 4)
                self.assertTrue((weights.sum(1)==255).all())
                self.assertTrue((joints[weights==0]==0).all())
                self.assertEqual(set(joints[weights>0]), set(range(38)))
                self.assertTrue((joints[weights[:,1]>0,0] != joints[weights[:,1]>0,1]).all())
                tags = read(attr["TEXCOORD_0"],"<f4",2)[:,0]
                uv = read(attr["TEXCOORD_1"],"<u2",2)/65535
                self.assertGreater(len(uv[tags==10]), 2000)
                self.assertLessEqual(uv[tags==10,0].max(), .501)
                self.assertGreaterEqual(uv[tags==12,0].min(), .499)
                self.assertTrue((tags==11).any())
                # Strands stay on the head, clear of the moving eyes, including on blinks.
                hairline=tags==13
                self.assertGreater(hairline.sum(),400)
                self.assertTrue((read(attr["JOINTS_0"],"u1",4)[hairline,0]==2).all())
                eye_top=v[tags==11,2].max()
                self.assertGreater(v[hairline & (abs(v[:,0])<.05),2].min(),eye_top)
                # The collar hides the cut mesh, while the shortened throat
                # still leaves the chin clear for head pitch and jaw offsets.
                chin=(tags==10) & (v[:,1]>.09) & (abs(v[:,0])<.02)
                self.assertTrue(.525 < v[chin,2].min() < .557)
                self.assertEqual(len(tags), len(v))
                keys = read(attr["TEXCOORD_2"],"<u2",2)
                hair = np.isin(tags, [12,13])
                cards = tags==12
                crown = (v[cards,2]-.66)/.105
                lift = np.clip(crown,0,1)
                lift = lift**2 * (3-2*lift)
                actual = (keys[cards].astype(float)-32768)/32767
                np.testing.assert_allclose(actual[:,0].clip(0),lift,atol=.00004)
                tail = actual[:,0]<0
                self.assertEqual(tail.any(),style in ("runner","kurta"))
                if tail.any():
                    self.assertLess(v[cards,2][tail].max(),.6)
                    self.assertLess(v[cards,1][tail].max(),-.087)
                    self.assertLess(actual[:,0].min(),-.5)
                np.testing.assert_allclose(actual[:,1],lift*np.clip(v[cards,0]/.085,-1,1),atol=.00004)
                self.assertGreater(actual[:,0].max(),.8)
                active = ~hair & np.any(keys!=32768,axis=1)
                self.assertTrue((tags[active]==10).all())
                names = [doc["nodes"][i]["name"] for i in doc["skins"][0]["joints"]]
                self.assertTrue(np.isin(joints[active,0], [2, names.index("jaw")]).all())
                lids = active & (uv[:,0] < .28)
                self.assertTrue((weights[lids,0]==255).all())
                self.assertTrue(np.isin(joints[active,1], [0, names.index("jaw")]).all())
                self.assertGreater((active & (uv[:,0]<.28)).sum(),100)
                self.assertGreater((active & (uv[:,0]>.28)).sum(),100)
                # A shared gaze offset must move both pupils in the same direction.
                for sign in (-1,1):
                    eye = (tags==11) & (v[:,0]*sign>0)
                    self.assertAlmostEqual(float(uv[eye,1].mean()),.5,delta=.07)
                    self.assertGreater(np.corrcoef(v[eye,0],uv[eye,0])[0,1],.99)
                uri = doc["images"][0]["uri"]
                self.assertEqual(uri, f"portrait-{style}.jpg")
                self.assertTrue((ROOT/uri).read_bytes().startswith(b"\xff\xd8"))
