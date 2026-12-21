"""Clip height and presence from the June 2023 Google Open Buildings Temporal release.

Run from a clean directory with rasterio.
"""
from pathlib import Path
import rasterio
from rasterio.transform import from_origin
from rasterio.windows import Window

BASE = "https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3bae4_2023_06_30/"
TILES = ("tile_ydbp6MFK7Vw.tif", "tile_uFgpTUI6ToU.tif")
# 4300m square around the HSR origin, allowing for differences in projection.
X, Y = 784324, 1431362
PIXELS = 8600

def clip():
    target = Path("hsr.tif")
    grid = from_origin(X, Y, .5, .5)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY=4), rasterio.open(
        "tmp.tif", "w", driver="GTiff", width=PIXELS, height=PIXELS, count=2,
        crs="EPSG:32643", transform=grid, nodata=-99., dtype="float32",
        tiled=True, compress="deflate", blockxsize=512, blockysize=512, interleave="band"
    ) as out:
        out.descriptions = ("building_height", "building_presence")
        previous = 0
        for tile in TILES:
            path = "/vsicurl/" + BASE + tile
            with rasterio.open(path) as src:
                assert src.crs == out.crs and src.res == (.5,.5) and src.descriptions[1:] == out.descriptions
                top, left = src.index(X, Y)
                assert src.xy(top, left, offset="ul") == (X, Y)
                start, end = max(0, -left), min(PIXELS, src.width-left)
                assert start == previous and end > start and 0 <= top <= src.height - PIXELS
                previous = end
                for row in range(0, PIXELS, 512):
                    height = min(512, PIXELS-row)
                    data = src.read([2,3], window=Window(left+start,top+row,end-start,height))
                    out.write(data, window=Window(start,row,end-start,height))
        assert previous == PIXELS
    Path("tmp.tif").replace(target)

if __name__ == "__main__":
    clip()
