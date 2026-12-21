"""Atlas intelligence v1. Derived from the 2026-12-16.0 district, regional
cells and Places, plus bmrcl-gtfs b5c5a69. See data/README.md for notices.
Rows run north from the southwest ENU origin. Each pixel holds eight bytes.
"""
import gzip
import json
from math import floor
from pathlib import Path
import re

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import Affine

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'public' / 'atlas'
CELLS = Path.home() / '.cache/atlas/regional-v1/cells'
STEP = 128
WEST, SOUTH = -32768, -24576
SHAPE = (576, 512, 8)
AMENITIES = set("""
    school preschool college_university education library museum government_office
    police_station fire_station post_office hospital health_care community_center
    social_or_community_service place_of_learning
""".split())
COMMERCE = set("""
    shopping shopping_mall restaurant cafe coffee_shop fast_food_restaurant
    casual_eatery hotel bar corporate_or_business_office
""".split())
STOP = re.compile(r'bus (stand|stop|station|terminus|terminal)|busstop', re.I)


def add(grid, x, y, channel):
    i, j = floor((x-WEST)/STEP), floor((y-SOUTH)/STEP)
    if 0 <= i < SHAPE[1] and 0 <= j < SHAPE[0]:
        grid[j, i, channel] += 1


def poi(p):
    if p.get('status', '').endswith('closed'):
        return None
    category = p['category']
    if (p.get('subcategory') or category) == 'bus_station':
        if STOP.search(p['name']) and 'depot' not in p['name'].lower():
            return 7
    if category in AMENITIES:
        return 4
    if category in COMMERCE or category.endswith('_store'):
        return 5
    return None


def roads_rank(width, tag):
    if tag is None:  # HSR keeps widths assigned in prepare.WIDTHS.
        return 3 if width >= 9 else 2 if width >= 7 else 1
    kind = tag.removesuffix('_link')
    if kind in ('motorway', 'trunk', 'primary'):
        return 3
    return 2 if kind in ('secondary', 'tertiary') else 1


def parcels(grid, rings):
    # Regional polygons are already clipped at 2048 m boundaries. Count parts,
    # without assuming equal heights or adjacent edges imply one building.
    for ring in rings:
        area = sx = sy = 0
        # Shift before taking cross products. Slivers near the outer edge
        # otherwise lose precision when large coordinate products cancel.
        ox, oy = ring[-1]
        u = v = 0
        for east, north in ring:
            x, y = east-ox, north-oy
            cross = u*y-v*x
            area += cross
            sx += (u+x)*cross
            sy += (v+y)*cross
            u, v = x, y
        if abs(area) < 1e-6:
            raise ValueError('Zero-area building')
        add(grid, ox+sx/(3*area), oy+sy/(3*area), 0)


def maps(target, west, south, roads, green, water):
    size = len(target)
    # Draw low ranks first. all_touched counts road centreline intersections.
    lines = [({'type': 'LineString', 'coordinates': line}, roads_rank(width, tag))
             for width, line, tag in roads]
    if lines:
        target[:, :, 1] = rasterize(sorted(lines, key=lambda item: item[1]),
                                    (size, size), all_touched=True, dtype='uint8',
                                    transform=Affine(STEP, 0, west, 0, STEP, south))
    for channel, rings in ((2, green), (3, water)):
        if not rings:
            continue
        # Sample the union at 4 m pixel centres. Separate masks so overlapping
        # park and water polygons do not erase one another.
        polygons = [{'type': 'Polygon', 'coordinates': [ring]} for ring in rings]
        mask = rasterize(polygons, (size*32, size*32), dtype='uint8',
                         transform=Affine(4, 0, west, 0, 4, south))
        cover = mask.reshape(size, 32, size, 32).mean(axis=(1, 3))
        target[:, :, channel] = np.rint(cover*100)


def generate(cells=CELLS):
    grid = np.zeros(SHAPE, dtype=np.uint32)
    hsr = json.loads((ATLAS/'data.json').read_bytes())
    parcels(grid, (b['ring'] for b in hsr['buildings']))
    maps(grid[176:208, 240:272], -2048, -2048,
         ((r['width'], r['line'], None) for r in hsr['roads']), hsr['parks'], hsr['water'])
    for j in range(-12, 24):
        for i in range(-16, 16):
            if i in (-1, 0) and j in (-1, 0):
                continue
            cell = json.loads((cells/f'{i}_{j}.json').read_bytes())
            parcels(grid, (ring for _, ring in cell['buildings']))
            y, x = (j+12)*16, (i+16)*16
            maps(grid[y:y+16, x:x+16], i*2048, j*2048,
                 cell['roads'], cell['green'], cell['water'])
    with gzip.open(ROOT/'data/places.ndjson.gz') as source:
        for line in source:
            p = json.loads(line)
            channel = poi(p)
            if channel is not None:
                add(grid, p['x'], p['y'], channel)
    stations = json.loads((ATLAS/'metro-stations.json').read_bytes())['stations']
    for p in stations:
        add(grid, p['x'], p['y'], 6)
    if grid[:, :, 6].sum() != len(stations):
        raise ValueError('Metro station outside coverage')
    return grid


def encode(grid):
    if (grid.shape != SHAPE or grid.dtype != np.uint32 or
            grid[:, :, 1].max() > 3 or grid[:, :, 2:4].max() > 100 or
            not grid.sum(axis=(0, 1)).all()):
        raise ValueError('Invalid intelligence v1 channels')
    return gzip.compress(grid.clip(max=255).astype('uint8').tobytes(), mtime=0)


if __name__ == '__main__':
    data = generate()
    encoded = encode(data)
    print('v1 gzip bytes', len(encoded), 'sums', data.sum(axis=(0, 1)),
          'max', data.max(axis=(0, 1)), 'clamped', (data > 255).sum(axis=(0, 1)))
    (ATLAS/'intelligence.bin').write_bytes(encoded)
