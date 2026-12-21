"""Regional model tests require no raster downloads."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import numpy as np
from rasterio.transform import from_origin

from regional_estimates import candidates, protected, refine_cell, samples


def square(x):
    return [9, [[x,5],[x+12,5],[x+12,17],[x,17]]]


class RegionalEstimatesTest(unittest.TestCase):
    def test_tagged_and_partial_roofs_excluded(self):
        roofs = [square(i*25) for i in range(10)]
        report = dict(origins={'1_1': [[1,'source'],[2,'levels']]},
                      changes={'1_1': [[3,'way/1','height'],[4,'way/2','levels'],
                                      [5,'way/3','footprint','levels'],
                                      [9,'way/4','footprint','prior']]})
        skip = protected(report, '1_1')
        self.assertEqual(skip,{1,2,3,4,5})
        # Index 0 is clipped against the west boundary.
        idx,_ = candidates(roofs, '0_0', skip)
        self.assertEqual(idx.tolist(),[6,7,8,9])

    def test_flagging_is_independent_of_numeric_change(self):
        data = dict(buildings=[square(20),square(40),square(60)],
                    heights=dict(prior=3,levels=0,source=0))
        values = np.repeat([9.,12.,15.],25)
        scores = np.repeat([.9,.85,.25],25)
        with patch('regional_estimates.samples',return_value=(values,scores)):
            stats,mask = refine_cell(data,'0_0',set())
        self.assertEqual([b[0] for b in data['buildings']], [9,12,9])
        self.assertEqual(stats,dict(satellite=2,changed=1,evaluated=3))
        self.assertEqual(mask,'Aw==')
        self.assertEqual(data['heights'],dict(prior=1,satellite=2,levels=0,source=0))

    def test_overlap_respects_each_transform_and_nodata(self):
        with TemporaryDirectory() as d, patch('regional_estimates.tiles') as sources, \
                patch('regional_estimates.rasterio.open') as raster:
            path = Path(d)/'source'
            path.touch()
            sources.return_value = [(path,0,100),(path,1,100)]
            f = raster.return_value.__enter__.return_value
            f.descriptions = ('count','building_height','building_presence')
            f.crs.to_epsg.return_value = 32643
            f.shape = (25000,25000)
            a = np.full((2,512,512),-99.)
            b = a.copy()
            a[:,0,2] = [8,.8]
            b[:,0,1] = [13,.9]
            from unittest.mock import PropertyMock
            transforms = [from_origin(x,100,.5,.5) for x in (0,0,1,1)]
            type(f).transform = PropertyMock(side_effect=transforms)
            f.read.side_effect = [a,b]
            h,p = samples(np.array([1.,1.5]),np.array([100.,100.]))
            np.testing.assert_equal(h,[8,13])
            np.testing.assert_allclose(p,[.8,.9])

    def test_release_gate_rejects_shifted_masks_and_geometry(self):
        from copy import deepcopy
        from regional_publish import validate_model
        report = dict(cells={'1_1': dict(checked=2,added=0,satellite=1,changed=1)},
                      origins={'1_1': [[0,'source']]},changes={},
                      satelliteMasks={'1_1': 'Ag=='})
        before = dict(buildings=[square(1),square(21)],heights=dict(prior=1,source=1,levels=0))
        after = deepcopy(before)
        after['buildings'][1][0] = 15
        after['heights'].update(prior=0,satellite=1)
        validate_model('1_1',report,after,deepcopy(before))
        for invalid in ['AQ==','AA==','BA==','AgA=']:
            bad = dict(report,satelliteMasks={'1_1': invalid})
            with self.assertRaises(ValueError):
                validate_model('1_1',bad,after,deepcopy(before))
        after['buildings'][1][1][0][0] += .5
        with self.assertRaises(ValueError):
            validate_model('1_1',report,after,deepcopy(before))
