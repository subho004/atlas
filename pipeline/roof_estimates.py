"""Use Google Research 2023 model heights only on sufficiently supported roofs."""
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform
import shapely as geo


def estimate(samples, presence):
    # Require broad support and reject mixed roofs or steep within-footprint variation.
    usable = (presence >= .65) & (samples >= 3) & (samples <= 150)
    valid = samples[usable]
    if len(valid) < max(9, .7 * len(samples)):
        return None
    low, mid, high = np.percentile(valid, [10, 50, 90])
    if high - low > max(4, mid * .4):
        return None
    return round(float(mid) * 2) / 2


def sample_grid(polygons):
    west, south, east, north = geo.bounds(polygons).T[:, :, None]
    u, v = np.meshgrid(np.arange(.1, 1, .2), np.arange(.1, 1, .2))
    x = west + (east - west) * u.ravel()
    y = south + (north - south) * v.ravel()
    inside = geo.contains_xy(polygons[:, None], x, y)
    return x, y, inside


def refine(buildings, path: Path):
    indices = [i for i, b in enumerate(buildings) if b['flag'] == 'prior']
    polygons = np.array([geo.Polygon(buildings[i]['ring']) for i in indices])
    # Small footprints cannot reliably be separated at Sentinel-2 resolution.
    keep = geo.area(polygons) >= 100
    polygons = polygons[keep]
    if not len(polygons):
        return
    x, y, inside = sample_grid(polygons)
    if not inside.any():
        return
    with rasterio.open(path) as f:
        if f.descriptions != ('building_height', 'building_presence') or f.crs.to_epsg() != 32643:
            raise ValueError("Expected HSR temporal height and presence crop")
        a, b = transform(4326, f.crs, x[inside] / 108540 + 77.64, y[inside] / 110640 + 12.915)
        rows, cols = rasterio.transform.rowcol(f.transform, a, b)
        if min(rows.min(), cols.min()) < 0 or rows.max() >= f.height or cols.max() >= f.width:
            raise ValueError("Incomplete height raster")
        values = f.read(1)[rows, cols]
        confidence = f.read(2)[rows, cols]
    start = 0
    for idx, stop in zip(np.asarray(indices)[keep], np.cumsum(inside.sum(axis=1))):
        value = estimate(values[start:stop], confidence[start:stop])
        if value is not None:
            buildings[idx].update(height=value, flag='satellite')
        start = stop
