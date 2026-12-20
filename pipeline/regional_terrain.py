"""Build one compact, edge-matched regional height field in the HSR projection."""
from hashlib import sha256
import gzip
import json
import subprocess

import numpy as np
import rasterio
from scipy.ndimage import gaussian_filter, grey_opening, map_coordinates

from sources import CACHE, DEM_URL
from regional_source import ROOT

WEST, SOUTH, EAST, NORTH = -16*2048, -12*2048, 16*2048, 24*2048
STEP = 32
SHAPE = ((NORTH-SOUTH)//STEP+1, (EAST-WEST)//STEP+1)


def terrain(bounds=(WEST, SOUTH, EAST, NORTH)):
    west, south, east, north = bounds
    x, y = np.meshgrid(np.arange(west, east+1, STEP), np.arange(south, north+1, STEP))
    lat = 12.915+y/110640
    raw = np.zeros_like(lat)
    for path, mask in [(CACHE/'dem.tif', lat < 13), (ROOT/'north.tif', lat >= 13)]:
        if not mask.any():
            continue
        with rasterio.open(path) as ds:
            assert ds.crs.to_epsg()==4326
            cols, rows = (~ds.transform)*(77.64+x[mask]/108540, lat[mask])
            raw[mask] = map_coordinates(ds.read(1), [rows-.5,cols-.5], mode="nearest", order=1)-900
    if not np.isfinite(raw).all() or raw.min() < -500 or raw.max()>900:
        raise ValueError("Missing or invalid elevation")
    grid = gaussian_filter(grey_opening(raw, size=5), 2)
    district = json.load(open('public/atlas/data.json'))['ground']
    delta = np.maximum(abs(x),abs(y))-2048
    edge = np.array(district)[(y//STEP+64).clip(0,128),(x//STEP+64).clip(0,128)]
    blend = np.clip(delta/160, 0, 1)
    scaled = np.rint(50*(edge+(grid-edge)*blend))
    if abs(scaled).max()>32767:
        raise ValueError(f'Height overflow {scaled.min()} to {scaled.max()}')
    return scaled.astype('<i2')


def sample(grid,x,y):
    u, v = (x-WEST)/STEP, (y-SOUTH)/STEP
    i,j = max(0,min(int(u),grid.shape[1]-2)), max(0,min(int(v),grid.shape[0]-2))
    a,b = min(1,max(0,u-i)), min(1,max(0,v-j))
    return (int(grid[j,i])*(1-max(a,b)) + int(grid[j+1,i+1])*min(a,b) +
            int(grid[j+(b>a),i+(a>b)])*abs(a-b))/50


if __name__ == "__main__":
    path = ROOT/'north.tif'
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        subprocess.run(['curl','-fsSL','--retry','3',DEM_URL.replace('N12','N13'),'-o',str(path)],check=True)
    if sha256(path.read_bytes()).hexdigest()!="3bacdbc63c1a0b95f570893578ed4a6b93c9e5ed2d6783f9caf6fc5bdd43c1f1":
        raise ValueError("Unexpected N13 DEM checksum")
    data = terrain()
    assert data.shape == SHAPE
    print(data.shape, data.min(), data.max())
    data.tofile(ROOT/"heights.raw")
    # Adjacent samples are correlated. Preserve the first value of each row.
    data[:,1:]=np.diff(data,axis=1)
    with open("public/atlas/regional-height.bin","wb") as output:
        output.write(gzip.compress(data.tobytes(),compresslevel=5,mtime=0))
