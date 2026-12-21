"""Apply HSR's conservative height estimator to full regional footprints."""
from base64 import b64encode
from functools import lru_cache
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform
import shapely as geo

from building_updates import write
from regional_refresh import STAGE
from regional_source import STEP
from roof_estimates import estimate, sample_grid
from temporal_tiles import CACHE, DIGEST, sources, verify_sources

OUTPUT = STAGE.parent/'modelled'


@lru_cache(maxsize=1)
def tiles():
    return sorted((CACHE/Path(url).stem/'bands.tif', x, y) for url,x,y in sources())


def samples(east, north):
    """Read just the intersecting blocks, resolving overlapping source grids in UTM."""
    heights = np.full(len(east), -99, dtype=np.float32)
    confidence = np.full_like(heights, -99)
    covered = np.zeros(len(east), dtype=bool)
    for path, left, top in tiles():
        if (east.max() < left or east.min() >= left+12500 or
                north.min() > top or north.max() <= top-12500):
            continue
        ids = np.flatnonzero((east >= left) & (east < left+12500) &
                             (north <= top) & (north > top-12500))
        if not len(ids):
            continue
        if not path.exists():
            raise FileNotFoundError(path)
        with rasterio.open(path) as f:
            if (f.descriptions[1:] != ('building_height','building_presence') or
                    f.crs.to_epsg() != 32643 or f.transform != rasterio.transform.from_origin(left, top, .5, .5)
                    or f.shape != (25000,25000)):
                raise ValueError(f'Unexpected temporal grid {path}')
            rows, cols = rasterio.transform.rowcol(f.transform,east[ids],north[ids])
            blocks = rows//512*49+cols//512
            order = np.argsort(blocks)
            for idx in np.split(order, np.nonzero(np.diff(blocks[order]))[0]+1):
                i,j = rows[idx[0]]//512*512, cols[idx[0]]//512*512
                block = f.read([2,3],window=((i,i+512),(j,j+512)))
                values, scores = block[:, rows[idx]-i, cols[idx]-j]
                points = ids[idx]
                # Overlapping S2 source extents can contain NoData on either side.
                take = (values >= 0) & (scores >= 0) & (scores <= 1) & (scores > confidence[points])
                heights[points[take]] = values[take]
                confidence[points[take]] = scores[take]
            covered[ids] = True
    if not covered.all():
        raise ValueError('Model tiles do not span the release')
    return heights,confidence


def protected(report, key):
    tagged = dict(report['origins'].get(key, []))
    for i, _, kind, *flag in report['changes'].get(key, []):
        tagged[i] = flag[0] if kind == 'footprint' else ('source' if kind=='height' else 'levels')
    return {i for i, origin in tagged.items() if origin != 'prior'}


def candidates(buildings, key, tagged):
    # No common source ID is available to join parts across a mesh boundary.
    i,j = map(int,key.split('_'))
    shapes = [geo.Polygon(ring) for _,ring in buildings]
    if not shapes:
        return np.array([],dtype=int), np.array([])
    west,south,east,north = geo.bounds(shapes).T
    keep = ((geo.area(shapes) >= 100) & (west > i*STEP) & (south > j*STEP) &
            (east < (i+1)*STEP) & (north < (j+1)*STEP))
    keep[list(tagged)] = False
    return np.flatnonzero(keep), np.asarray(shapes)[keep]


def refine_cell(data, key, tagged):
    buildings = data['buildings']
    if len(buildings)-len(tagged) != data['heights']['prior']:
        raise ValueError(f'Inconsistent prior count for {key}')
    eligible, polygons = candidates(buildings,key,tagged)
    bits = np.zeros(len(buildings),dtype=np.uint8)
    changed = 0
    if len(eligible):
        x,y,inside = sample_grid(polygons)
        if inside.any():
            east,north = transform(4326,32643,x[inside]/108540+77.64,y[inside]/110640+12.915)
            h,p = samples(np.asarray(east),np.asarray(north))
            start = 0
            for index,stop in zip(eligible,np.cumsum(inside.sum(axis=1))):
                value = estimate(h[start:stop],p[start:stop])
                start = stop
                if value is not None:
                    changed += int(buildings[index][0] != value)
                    buildings[index][0] = value
                    bits[index] = 1
    accepted = int(bits.sum())
    data['heights']['prior'] -= accepted
    data['heights']['satellite'] = accepted
    mask = b64encode(np.packbits(bits,bitorder='little')).decode('ascii') if accepted else ''
    return dict(satellite=accepted, evaluated=len(eligible), changed=changed), mask


def prepare(key, report):
    data = json.loads((STAGE/(key+'.json')).read_bytes())
    stats,mask = refine_cell(data, key, protected(report,key))
    write(OUTPUT/(key+'.json'),data)
    return stats,mask


def finish(report, results):
    if set(results) != set(report['cells']):
        raise ValueError('Incomplete model pass')
    report['satelliteMasks'] = {}
    report['temporal'] = dict(year=2023,manifestSha256=DIGEST)
    for key in report['cells']:
        stats,mask = results[key]
        report['cells'][key].update(stats)
        if mask:
            report['satelliteMasks'][key] = mask
    write(OUTPUT/'accuracy.json',report)


def process(key):
    return key, prepare(key, baseline())


@lru_cache(maxsize=1)
def baseline():
    return json.loads((STAGE/'accuracy.json').read_bytes())


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    verify_sources()
    OUTPUT.mkdir(exist_ok=True)
    (OUTPUT/'accuracy.json').unlink(missing_ok=True)
    report = baseline()
    with ProcessPoolExecutor(4) as pool:
        results = dict(pool.map(process,report['cells']))
    finish(report,results)
