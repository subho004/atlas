"""Produce the Atlas HSR map database in the renderer's local metric frame."""
from collections import Counter
import hashlib
import json
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import rasterio
from scipy.ndimage import grey_opening, gaussian_filter, map_coordinates
import shapely as geo
from shapely.affinity import affine_transform

from sources import CACHE

BOUNDS = geo.box(-2048, -2048, 2048, 2048)
OUTPUT = Path(__file__).resolve().parents[1] / "public/atlas/data.json"
WIDTHS = {"motorway": 12, "trunk": 10, "primary": 9, "secondary": 8,
          "tertiary": 7, "residential": 5.6, "service": 4, "living_street": 4,
          "footway": 1.8, "path": 1.6, "cycleway": 2, "pedestrian": 3, "steps": 1.5}


def rows(layer):
    for f in sorted(CACHE.glob(layer+"-*.subset")):
        for record in pq.ParquetFile(f).read().to_pylist():
            feature = geo.from_wkb(record.pop("geometry"))
            shape = affine_transform(feature, [108540, 0, 0, 110640, -77.64*108540, -12.915*110640])
            if not shape.intersects(BOUNDS):
                continue
            clipped = geo.make_valid(shape).intersection(BOUNDS).simplify(0.2)
            for part in geo.get_parts(geo.set_precision(clipped, 0.01)):
                if not part.is_empty:
                    yield record, part


def ring(shape):
    return list(geo.orient_polygons(shape).exterior.coords)[:-1]


def height(record, area):
    if 2 <= (record.get("height") or 0) <= 150:
        return round(record["height"], 2), "source"
    if 1 <= (record.get("num_floors") or 0) <= 40:
        return record["num_floors"] * 3, "levels"
    seed = hashlib.sha256(record["id"].encode()).digest()[0]
    floors = (1,1,2) if area < 45 else (2,2,3,3,3,4,4,5) if area < 500 else (2,3,4,5,6)
    return floors[seed % len(floors)] * 3, "prior"


def terrain(water):
    axis = np.linspace(-2048, 2048, 129)
    x,y = np.meshgrid(axis, axis)
    with rasterio.open(CACHE / "dem.tif") as ds:
        cols, rows = (~ds.transform) * (77.64+x/108540,12.915+y/110640)
        dem = map_coordinates(ds.read(1).astype(float), [rows-0.5, cols-0.5], order=1) - 900
    grid = gaussian_filter(grey_opening(dem, size=5), 2)
    for poly in sorted(water, key=lambda p: p.area):
        if poly.area < 500:
            continue
        mask = geo.contains_xy(poly.buffer(48), x,y)
        grid[mask] = np.median(grid[mask])
    return grid.round(2).tolist()


def database():
    buildings, roads, parks, water, trees = [], [], [], [], []
    places = {}
    def add_place(record, shape):
        name = (record.get("names") or {}).get("primary")
        if name and len(name) < 80:
            p = shape.representative_point()
            places.setdefault(name, dict(name=name, x=round(p.x, 2), y=round(p.y, 2)))
        return name or ""

    for record, shape in rows("segment"):
        if shape.geom_type != "LineString" or record["subtype"] != "road":
            continue
        name = add_place(record, shape)
        width = WIDTHS.get(record["class"], 5)
        roads.append(dict(line=list(shape.coords), width=width, name=name))

    for record, shape in rows("water"):
        if shape.geom_type == "Polygon" and shape.area > 30:
            add_place(record, shape)
            water.append(shape)

    for layer in ["land_use", "land"]:
        for record, shape in rows(layer):
            kind = record["class"] or record["subtype"]
            if shape.geom_type == "Point" and kind == "tree":
                trees.append([shape.x,shape.y])
            elif shape.geom_type == "Polygon":
                add_place(record, shape)
                if kind in {"park","garden","playground","grass","wood","forest","recreation_ground"}:
                    parks.append(ring(shape))

    for record, shape in rows("building"):
        if shape.geom_type != "Polygon" or shape.area < 9:
            continue
        add_place(record, shape)
        h, flag = height(record, shape.area)
        buildings.append(dict(id=record["id"], ring=ring(shape), height=h, flag=flag))

    return dict(buildings=buildings, roads=roads, parks=parks, water=[ring(p) for p in water],
                trees=trees, places=list(places.values()), ground=terrain(water))


if __name__ == "__main__":
    data = database()
    print({key:len(value) for key,value in data.items()})
    print(Counter(b["flag"] for b in data["buildings"]))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False))
