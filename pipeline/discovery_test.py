"""Regression cases from the December 2026 Overture release."""
from collections import Counter
import gzip
import json
import math
import unittest

import shapely as geo

from discovery import OUTPUT
from discovery_map import road_groups
from discovery_resolve import clean, compatible, equivalent
from prepare import OUTPUT as MAP


class IdentityTests(unittest.TestCase):
    def test_branches_contacts_and_category(self):
        def row(name, address, category="event_or_party_service", phones=()):
            return dict(name=name, address=address, category=category,
                        x=539.38, y=96.52, _phones=phones)
        first = row("Urban Vault", "1515, 19th Main Rd")
        self.assertTrue(equivalent(first, row("UrbanVault", "1515 19th Main Road")))
        self.assertFalse(equivalent(first, row("Urban Vault", "780 19th Main Rd")))
        self.assertFalse(equivalent(first, row("Urban Vault", "15/15 19th Main Rd")))
        self.assertFalse(equivalent(first, row("Urban Vault 477", first["address"])))
        self.assertFalse(equivalent(first, row("Urban Vault", first["address"], "restaurant")))
        self.assertFalse(equivalent(first, dict(first, status="permanently_closed")))
        self.assertFalse(equivalent(first, dict(first, x=650.0)))
        self.assertFalse(equivalent(first, dict(first, address="")))
        self.assertTrue(equivalent(dict(first, _phones={"same"}),
                                   dict(first, _phones={"same"}, address="")))
        self.assertFalse(equivalent(dict(first, _phones={"same"}),
                                    dict(first, _phones={"same"}, address="780 19th Main Rd")))

    def test_shared_supplier_needs_independent_geographic_and_address_evidence(self):
        first = dict(name="Amontron", category="restaurant", subcategory="bangladeshi_restaurant",
                     address="57/11, 7th Main Road", x=-3553.03, y=-846.88, _phones=set(),
                     sources=["place/one", "meta/213835842445986"])
        second = dict(first, subcategory="indian_restaurant", name="AMONTRON",
                      address="57/11 7th Main Rd", sources=["place/two", "meta/213835842445986"])
        self.assertTrue(equivalent(first, second))
        for change in [dict(name="Amontron 2"), dict(category="bar"), dict(x=-3553.02),
                       dict(address="5711 7th Main Rd"), dict(address="57/11 7th Cross"),
                       dict(sources=["place/two", "other/213835842445986"]),
                       dict(sources=["place/one"])]:
            with self.subTest(change=change):
                self.assertFalse(equivalent(first, dict(second, **change)))

    def test_campus_facilities_remain_separate(self):
        area = dict(category="land_use", subcategory="college")
        self.assertFalse(compatible(dict(category="parking"), area))
        self.assertTrue(compatible(dict(category="college"), area))
        self.assertFalse(compatible(dict(category="building", building="other"),
                                    dict(category="building", building="first")))

    def test_published_labels_exclude_contact_details(self):
        self.assertEqual(clean(" 468  19th Main +91 98765 43210 "), "468 19th Main")
        self.assertEqual(clean("HSR 560102"), "HSR 560102")
        self.assertEqual(clean("Inn@Silicon Valley"), "Inn@Silicon Valley")
        self.assertEqual(clean("Shop contact@example.test"), "Shop")
        self.assertEqual(clean("೨೪ನೇ ಮುಖ್ಯ ರಸ್ತೆ"), "೨೪ನೇ ಮುಖ್ಯ ರಸ್ತೆ")

    def test_contiguous_fragments_and_disjoint_namesakes(self):
        pieces = [geo.LineString([(0, 0), (9, 0)]),
                  geo.LineString([(19, 0), (9, 0)]),
                  geo.LineString([(2, 10), (7, 10)])]
        self.assertEqual(sorted(map(sorted, road_groups(pieces))), [[0, 1], [2]])


class PublishedSearchTests(unittest.TestCase):
    def test_real_branches_and_merged_evidence(self):
        scene = json.loads(MAP.read_text(encoding="utf-8"))
        missing = {p["name"] for p in scene["places"]}
        shapes = {b["id"]: geo.Polygon(b["ring"]) for b in scene["buildings"]}
        names, ids = Counter(), set()
        with gzip.open(OUTPUT, "rt", encoding="utf-8") as src:
            for line in src:
                item = json.loads(line)
                missing.difference_update([item["name"], *item["aliases"]])
                names[item["name"].casefold()] += 1
                self.assertTrue(math.isfinite(item["x"]) and math.isfinite(item["y"]))
                if "building" in item:
                    shape = shapes[item["building"]]
                    self.assertLessEqual(shape.distance(geo.Point(item["x"], item["y"])), .01)
                if item["name"] == "Amontron":
                    self.assertEqual(item["id"], "37ce66ab-a311-4ad8-8f4a-c1c6ff9c5d72")
                    self.assertIn("place/8ede5a48-cdc4-4b78-b04d-daad689aba73", item["sources"])
                    self.assertEqual(item["sources"].count("meta/213835842445986"), 1)
                if item["id"] == "937762e2-8d93-4e79-84e7-6c4554882ec9":
                    self.assertIn("place/9d7a037f-1182-4be9-ad09-6c3972a61e9b", item["sources"])
                self.assertNotIn(item["id"], ids)
                ids.add(item["id"])
                self.assertTrue(item["sources"])
                self.assertFalse(any(k.startswith("_") or k == "phones" for k in item))
                if item["id"] == "4503b63c-2754-4f22-a966-e1bc4667061b":
                    self.assertEqual(item["building"], "d5083171-f79f-4086-9de3-4cb1816229b3")
                    self.assertIn("1515", item["address"])
                    self.assertIn("building/" + item["building"], item["sources"])
        self.assertIn("4503b63c-2754-4f22-a966-e1bc4667061b", ids)
        self.assertIn("937762e2-8d93-4e79-84e7-6c4554882ec9", ids)
        self.assertFalse(missing)
        self.assertGreaterEqual(names["urban vault"], 4)
        self.assertEqual(names["amontron"], 1)
        self.assertEqual(names["cadd nest digital"], 1)
        self.assertEqual(names["altius realty"], 2)
        self.assertTrue(names["urban vault 477"])
        self.assertTrue(names["urbanvault hsr layout 1781"])
        self.assertTrue(names["shakuntala devi international institute of management sciences and preuniversity"])
        self.assertGreater(len(ids), 220000)
        self.assertGreater(names["1st main road"], 1)


if __name__ == "__main__":
    unittest.main()
