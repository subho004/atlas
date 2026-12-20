"""Mapped land use and metro corridor cells. Overlapping uses remain independent."""
import gzip
import json

import numpy as np
import pyarrow.parquet as pq
import shapely as geo
from rasterio.features import rasterize
from rasterio.transform import Affine

from intelligence import ATLAS, SHAPE, WEST, SOUTH, STEP
from regional_source import AREA, RAW, RELEASE, transform

CLASSES = [('residential',), ('commercial', 'retail'), ('industrial', 'works'),
           ('farmland', 'farmyard', 'orchard'), ('construction',)]


def generate():
    manifest = json.loads((RAW/'land_use.json').read_bytes())
    if manifest['release'] != RELEASE or tuple(manifest['area']) != AREA:
        raise ValueError('Land use release mismatch')
    table = pq.read_table([str(RAW/p) for p in manifest['files']])
    rows, cols = SHAPE[:2]
    grid = np.zeros((rows, cols, len(CLASSES)+1), dtype='uint8')
    labels = table['class'].to_numpy()
    shapes = geo.transform(geo.from_wkb(table['geometry'].to_pylist()), transform)
    invalid = ~geo.is_valid(shapes)
    shapes[invalid] = geo.make_valid(shapes[invalid])
    for i, classes in enumerate(CLASSES):
        polygons = shapes[np.isin(labels, classes)]
        mask = rasterize(((g, 1) for g in polygons), (rows*16, cols*16),
                         transform=Affine(8, 0, WEST, 0, 8, SOUTH), dtype='uint8')
        grid[:, :, i] = np.rint(mask.reshape(rows, 16, cols, 16).mean((1, 3))*100)
    routes = json.loads((ATLAS/'metro-stations.json').read_bytes())['routes']
    grid[:, :, -1] = rasterize(
        [({'type': 'LineString', 'coordinates': r['points']}, 1) for r in routes],
        (rows, cols), transform=Affine(STEP, 0, WEST, 0, STEP, SOUTH),
        all_touched=True, dtype='uint8')
    return grid


if __name__ == '__main__':
    grid = generate()
    print('Nonempty cells', (grid > 0).sum((0, 1)))
    (ATLAS/'land.bin').write_bytes(gzip.compress(grid.tobytes(), mtime=0))
