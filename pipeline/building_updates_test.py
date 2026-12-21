"""Ensure changes require spatial support instead of search pin proximity."""
import json
import unittest
from pathlib import Path

import shapely as geo

from building_updates import evidence, matches, update
from prepare import OUTPUT, ring


class BuildingUpdatesTest(unittest.TestCase):
    def test_parse_heights(self):
        self.assertEqual(evidence({'height':'14.5 m','building:levels':'3'}), (14.5,'source'))
        self.assertEqual(evidence({'height':'0','building:levels':'2'}), (6,'levels'))
        for bad in ['100 ft','-1','8;15','inf','151']:
            self.assertIsNone(evidence({'height':bad}))
        self.assertIsNone(evidence({'building:levels':'2-5'}))

    def test_geometry_and_precedence(self):
        box = geo.box(0,0,10,10)
        index = geo.STRtree([box])
        self.assertEqual(matches(index, geo.box(.2,0,10,10)), 0)
        self.assertIsNone(matches(index, geo.box(1.5,0,11,10)))
        self.assertIsNone(matches(geo.STRtree([box,box]), box))
        original = dict(ring=ring(box), height=20, flag='source')
        self.assertEqual(update([original],[('way/1',box,(12,'levels'))]), [])
        self.assertEqual(original['height'], 20)

    def test_urban_vault_468_pin_is_independent(self):
        data = json.loads(OUTPUT.read_bytes())
        records = json.loads((Path(__file__).resolve().parents[1]/'data/place-supplement.json').read_bytes())
        place = next(p for p in records if p['name']=='Urban Vault 468')
        pin = geo.Point(place['x'],place['y'])
        index = geo.STRtree([geo.Polygon(b['ring']) for b in data['buildings']])
        self.assertAlmostEqual(pin.distance(index.geometries[index.nearest(pin)]), 10.37, places=2)
        counts = json.loads(OUTPUT.with_name('accuracy.json').read_bytes())['hsr']
        self.assertEqual(counts['satellite'], sum(b['flag']=='satellite' for b in data['buildings']))
