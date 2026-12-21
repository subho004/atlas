"""Cross-check published geometry against the matching evidence release."""
from base64 import b64decode
from collections import Counter
import gzip
import json
import math
import unittest
from unittest.mock import patch

import shapely as geo

from mesh import ROOT
from regional_refresh import reconcile
from regional_source import GRID


class RegionalRefreshTest(unittest.TestCase):
    def test_preserve_originals_and_reject_conflicts(self):
        data = dict(buildings=[[9, [[1,1],[6,1],[6,6],[1,6]]]],
                    roads=[[6, [[12,0],[12,20]], 'residential']], green=[], water=[],
                    heights=dict(prior=1,levels=0,source=0))
        ways = [('way/1',geo.box(5,5,10,10),None),
                ('way/2',geo.box(9,2,14,8),None),
                ('way/3',geo.box(19,2,26,9),(12,'levels'))]
        with patch('regional_refresh.near_path',return_value=False):
            edits, summary = reconcile(data,'1_1',ways,{})
        self.assertEqual(edits, [[1,'way/3','footprint','levels']])
        self.assertEqual(summary, dict(checked=1,added=1,updated=0))
        self.assertEqual(data['buildings'][0][0],9)

    def test_release(self):
        report = json.loads((ROOT/'accuracy.json').read_bytes())
        coverage = json.loads((ROOT/'regions/coverage.json').read_bytes())
        self.assertEqual(set(report['cells']), {f'{i}_{j}' for i,j in GRID})
        for key, row in report['cells'].items():
            edits = report['changes'].get(key,[])
            flags = dict(report['origins'].get(key,[]))
            self.assertEqual(len(edits),row['added']+row['updated'])
            self.assertEqual(len(edits),len({e[0] for e in edits}))
            count = row['checked'] + row['added']
            self.assertEqual(coverage[key]['buildings'],count)
            if edits:
                with gzip.open(ROOT/'obstacles'/(key+'.bin')) as f:
                    records = json.load(f)['buildings']
                self.assertEqual(len(records),count)
                for i, way, kind, *origin in edits:
                    self.assertRegex(way, r'^way/[0-9]+$')
                    h, ring = records[i]
                    self.assertTrue(math.isfinite(h) and 2 <= h <= 150)
                    self.assertEqual(i >= row['checked'], kind=='footprint')
                    if kind=='footprint':
                        poly = geo.Polygon(ring)
                        self.assertTrue(poly.is_valid and poly.exterior.is_ccw)
                        flags[i] = origin[0]
                    else:
                        flags[i] = 'source' if kind=='height' else 'levels'
            if 'satelliteMasks' in report:
                encoded = report['satelliteMasks'].get(key)
                accepted = row['satellite']
                self.assertLessEqual(accepted, row['evaluated'])
                self.assertLessEqual(row['changed'], accepted)
                self.assertEqual(bool(encoded), bool(accepted))
                if encoded:
                    bits = b64decode(encoded, validate=True)
                    self.assertEqual(len(bits), (count+7)//8)
                    self.assertEqual(sum(b.bit_count() for b in bits), accepted)
                    self.assertFalse(int.from_bytes(bits, 'little') >> count)
                    for i in range(count):
                        if bits[i//8] & (1 << (i%8)):
                            self.assertEqual(flags.get(i, 'prior'), 'prior')
                            flags[i] = 'satellite'
            counts = Counter(flags.values())
            counts['prior'] += count - len(flags)
            self.assertEqual(counts,Counter(coverage[key]['heights']),key)
