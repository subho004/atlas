"""Regression checks for the ENU clipping and HSR exclusion rules."""
from subprocess import CalledProcessError
import unittest
from unittest.mock import patch

import numpy as np
import pyarrow as pa
import shapely as geo

from regional_source import GRID, STEP, access, cell, clipped, fetch_range, parts_to_fetch, signed_area


def source(kind, shape, **attributes):
    wgs = geo.transform(shape, lambda p: p / [108540, 110640] + [77.64, 12.915])
    record = {"geometry": geo.to_wkb(wgs), **attributes}
    return kind, pa.Table.from_pylist([record]), np.array([shape.bounds])


class RegionalSourceTest(unittest.TestCase):
    def test_empty_first_clip_does_not_join_remaining_footprints(self):
        rows = [source("building",geo.box(x,1,x+3,4))[1].to_pylist()[0]
                for x in (-10,1,6)]
        rings = list(clipped(rows,(0,0,10,10),False))
        self.assertEqual([len(coords) for _,coords,_ in rings],[4,4])
        self.assertEqual([signed_area(coords) for _,coords,_ in rings],[9,9])

    def test_reserved_hsr_cells_are_excluded(self):
        self.assertEqual(len(GRID), 1148)
        for index in [(-1,-1), (-1,0), (0,-1), (0,0), (-17,1), (16,0)]:
            with self.assertRaises(ValueError):
                cell([], *index)

    def test_multi_cell_polygon_is_split_without_area_or_height_loss(self):
        seam = 2 * STEP
        building = source("building", geo.box(seam-3, 10, seam+5, 20), id="test")
        left, right = [cell([building],x,0) for x in (1,2)]
        self.assertEqual(left,cell([building],1,0))
        heights = []
        for tile, expected in [(left, 30), (right, 50)]:
            self.assertEqual(tile["heights"]["prior"],1)
            h, ring = tile["buildings"][0]
            self.assertNotEqual(ring[0],ring[-1])
            self.assertEqual(signed_area(ring),expected)
            heights.append(h)
        self.assertEqual(*heights)

    def test_real_heights_have_priority_over_levels(self):
        bounds = geo.box(STEP+10,5,STEP+30,15)
        measured = source("building",bounds,height=22,num_floors=4)
        levels = source("building",bounds,num_floors=3)
        result = cell([measured,levels],1,0)
        self.assertEqual([b[0] for b in result["buildings"]],[22,9])
        self.assertEqual(result["heights"],dict(levels=1,source=1,prior=0))

    def test_road_direction_is_preserved_across_cells(self):
        seam = 2 * STEP
        road = source("segment", geo.LineString([(seam+20,5),(seam-20,5)]),
                      subtype="road", **{"class":"primary"})
        left,right = [cell([road],x,0)["roads"][0][1] for x in (1,2)]
        self.assertEqual(left[0],right[-1])
        self.assertEqual(left[0],[seam,5])
        self.assertGreater(right[0][0],left[-1][0])

    def test_boundary_road_has_single_owner(self):
        seam = 2 * STEP
        road = source("segment",geo.LineString([(seam,5),(seam,12)]),
                      subtype="road", **{"class":"service"})
        self.assertFalse(cell([road],1,0)["roads"])
        self.assertEqual(len(cell([road],2,0)["roads"]),1)

    def test_access_rules_and_grade_separation(self):
        deny = dict(access_type="denied",when=dict(mode=["vehicle"],heading="forward"))
        self.assertEqual(access(dict(access_restrictions=[deny])),6)
        self.assertEqual(access(dict(road_flags=[dict(values=["is_bridge"])])),0)

    def test_retry_resumes_after_partial_timeout(self):
        stalled = CalledProcessError(28,"curl",output=b"prefix")
        with patch("regional_source.check_output",side_effect=[stalled,b"end"]) as read:
            self.assertEqual(fetch_range("unused",10,19),b"prefixend")
            self.assertEqual(read.call_args.args[0][-2],"16-18")

    def test_large_ranges_are_split_without_holes(self):
        chunks = [(0,10,20),(1,20,60),(2,50000,50001)]
        ranges = list(parts_to_fetch(chunks,20))
        self.assertEqual(ranges,[(10,30),(30,50),(50,60),(50000,50001)])


if __name__=="__main__":
    unittest.main()
