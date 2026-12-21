"""Reconcile regional cells offline without mutating the Overture cache or search."""
import argparse
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import shutil

from functools import lru_cache
from itertools import product

import pyarrow.parquet as pq
import shapely as geo

from building_updates import candidates, matches, write
from mesh import ROOT
from prepare import height, ring
from regional_source import CELLS, GRID, RAW, RELEASE, STEP, clipped

STAGE = CELLS.parent/'reconciled'


def evidence_index():
    # Recover provenance only for records with tagged height or floors. Reuse
    # the exact clipping path used to compile the collision rings.
    marker = json.loads((RAW/'building.json').read_bytes())
    if marker['release'] != RELEASE:
        raise ValueError('Inconsistent regional source')
    groups = defaultdict(list)
    for name in marker['files']:
        for batch in pq.ParquetFile(RAW/name).iter_batches(
                columns=['id','geometry','height','num_floors','bbox']):
            mask = batch['height'].is_valid().to_numpy(zero_copy_only=False) | batch['num_floors'].is_valid().to_numpy(zero_copy_only=False)
            for row in batch.filter(mask).to_pylist():
                b = row.pop('bbox')
                for x in range(int((b['xmin']-77.64)*108540//STEP), int((b['xmax']-77.64)*108540//STEP)+1):
                    for y in range(int((b['ymin']-12.915)*110640//STEP), int((b['ymax']-12.915)*110640//STEP)+1):
                        if (x, y) in GRID:
                            groups[x,y].append(row)
    return groups


def origins(rows, x, y):
    if not rows:
        return {}
    box = (x*STEP,y*STEP,(x+1)*STEP,(y+1)*STEP)
    result = {}
    for record, coords, area in clipped(rows, box, False):
        h, flag = height(record, area)
        if flag != 'prior' and area >= 9:
            result[signature(h, coords)] = flag
    return result


def signature(h, coords):
    return h, tuple(map(tuple, coords))


@lru_cache(maxsize=12)
def street_paths(x, y):
    with gzip.open(ROOT/'region-life'/f'{x}_{y}.bin') as f:
        return geo.STRtree([geo.LineString(edge[3]) for edge in json.load(f) if len(edge[3]) >= 2])


def near_path(shape, key):
    # The regional simulation compiles paths with a 320 m halo on each side.
    i, j = map(int, key.split('_'))
    west, south, east, north = shape.bounds
    for x, y in product(range(i-1, i+2), range(j-1, j+2)):
        if ((x, y) not in GRID or west > (x+1)*STEP+322 or east < x*STEP-322 or
                south > (y+1)*STEP+322 or north < y*STEP-322):
            continue
        if len(street_paths(x, y).query(shape, predicate='dwithin', distance=1.5)):
            return True
    return False


def barriers(data):
    # Existing traffic and walking paths are protected, including offset pavements.
    edges = [geo.LineString(line).buffer(width/2+1) for width,line,_ in data['roads']]
    edges += [geo.Polygon(r) for r in data['green'] + data['water']]
    return geo.STRtree(edges)


def reconcile(data, key, ways, tags):
    buildings = data['buildings']
    count = len(buildings)
    index = geo.STRtree([geo.Polygon(r) for _,r in buildings])
    flags = [tags.get(signature(h,r), 'prior') for h,r in buildings]
    if Counter(flags) != Counter(data['heights']):
        raise ValueError(f'{key} source provenance changed')
    edits, added = [], []
    blocked = None
    for ident, shape, measure in ways:
        if len(index.query(shape, predicate='intersects')):
            if measure:
                k = matches(index, shape)
                h, flag = measure
                if k is not None and (flags[k]=='prior' or (flags[k]=='levels' and flag=='source')):
                    buildings[k][0], flags[k] = h, flag
                    edits.append([k, ident, 'height' if flag=='source' else 'levels'])
            continue
        if shape.area < 20 or shape.minimum_clearance < .2 or shape.area > 50000:
            continue
        if blocked is None:
            blocked = barriers(data)
        if len(blocked.query(shape, predicate='intersects')) or near_path(shape, key) or any(shape.intersects(s) for s in added):
            continue
        h, flag = measure or height(dict(id=ident), shape.area)
        edits.append([len(buildings), ident, 'footprint', flag])
        added.append(shape)
        buildings.append([h, ring(shape)])
        flags.append(flag)
    data['heights'] = {flag: flags.count(flag) for flag in ('prior','levels','source')}
    return edits, dict(checked=count, added=len(added), updated=len(edits)-len(added))


def stage(folder):
    groups, sources = candidates(folder)
    report = json.loads((ROOT/'accuracy.json').read_bytes())
    if sources != report['sources']:
        raise ValueError('Rebuild HSR from these same snapshots first')
    report.pop('satelliteMasks', None)
    report.pop('temporal', None)
    report.update(cells={}, changes={'hsr':report['changes']['hsr']}, origins={})
    raw = evidence_index()
    STAGE.mkdir(exist_ok=True)
    for x,y in sorted(GRID):
        key = f'{x}_{y}'
        src = CELLS/(key+'.json')
        dest = STAGE/src.name
        data = json.loads(src.read_bytes())
        tags = origins(raw[x,y], x, y)
        if tags:
            report['origins'][key] = [[i, tags[signature(h,r)]] for i,(h,r) in enumerate(data['buildings'])
                                      if signature(h,r) in tags]
        edits, summary = reconcile(data,key,groups[key],tags)
        if edits:
            write(dest, data)
            report['changes'][key] = edits
        else:
            shutil.copyfile(src, dest)
        report['cells'][key] = summary
        if len(report['cells']) % 100 == 0:
            print(len(report['cells']),len(report['changes']),flush=True)
    print(sum((Counter(s) for s in report['cells'].values()),Counter()))
    write(STAGE/'accuracy.json', report)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('folder', type=Path)
    stage(cli.parse_args().folder)
