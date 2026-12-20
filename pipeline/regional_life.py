"""Generate an independent street simulation graph for each regional cell."""
import gzip
import argparse
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from itertools import product
from pathlib import Path
import json
import sqlite3

import shapely as geo

from life import ROOT, traffic
from life_clearance import separate
from life_paths import Paths, walks
from regional_source import CELLS, STEP

OUTPUT = ROOT / "region-life"
DATABASE = ROOT.parents[1] / ".atlas/places.sqlite"
# Recenter each batch so the HSR lane and verge builders work in their
# established collision envelope. The halo exceeds the 186 m walking radius.
RADIUS = STEP // 2 + 320
CLIP = geo.box(-RADIUS, -RADIUS, RADIUS, RADIUS)
TYPES = {
    1: "shopping fashion_and_apparel_store grocery_store supermarket electronics_store market",
    2: "corporate_or_business_office office_and_professional coworking_space software_company business_center",
    3: "school college university kindergarten place_of_learning specialty_school elementary_school high_school",
    4: "park dog_park national_park playground",
    6: "cafe restaurant casual_eatery bakery coffee_shop fast_food_restaurant",
}
CATEGORIES = {kind: key for key, values in TYPES.items() for kind in values.split()}


def pois(db, cx, cy):
    sql = """SELECT x,y,json_extract(payload,'$.category'),
                    json_extract(payload,'$.subcategory')
             FROM geo CROSS JOIN sites ON sites.n=geo.n
             WHERE minX<=? AND maxX>=? AND minY<=? AND maxY>=?
             AND json_extract(payload,'$.status') IS NOT 'permanently_closed'"""
    d = RADIUS + 60
    for x, y, category, subcategory in db.execute(sql, (cx+d, cx-d, cy+d, cy-d)):
        zone = CATEGORIES.get(subcategory) or CATEGORIES.get(category)
        if zone:
            yield zone, geo.Point(x-cx, y-cy)


class Activity:
    # The HSR traffic builder checks distance to BDA to tag local airport
    # services. Never promote a regional road to an airport route by proximity.
    bda = geo.Point(100000, 100000)

    def __init__(self, places, green):
        groups = {zone: [] for zone in TYPES}
        groups[4].extend(green)
        for zone, point in places:
            groups[zone].append(point)
        self.areas = [(key, geo.STRtree(groups[key]), radius)
                      for key, radius in ((3, 32), (4, 9), (6, 29), (2, 28), (1, 23))
                      if groups[key]]

    def lookup(self, line, name="", width=0):
        if width >= 9:
            return 5
        mid = line.interpolate(.5, normalized=True)
        for key, tree, radius in self.areas:
            if len(tree.query(mid, predicate="dwithin", distance=radius)):
                return key
        return 5 if width >= 7 else 0


def local(points, cx, cy):
    if (not points or min(p[0] for p in points) > cx+RADIUS+25
            or max(p[0] for p in points) < cx-RADIUS-25
            or min(p[1] for p in points) > cy+RADIUS+25
            or max(p[1] for p in points) < cy-RADIUS-25):
        return []
    return [(x-cx, y-cy) for x, y in points]


def segments(cell, cx, cy):
    for (width, path, kind), mask in zip(cell["roads"], cell["roadAccess"], strict=True):
        if not mask:
            continue
        coords = local(path, cx, cy)
        if len(coords) < 2:
            continue
        rules = []
        for flag, heading in ((1, "forward"), (2, "backward")):
            if not mask & flag:
                rules.append(dict(access_type="denied", when=dict(mode=["vehicle"], heading=heading)))
        if not mask & 4:
            rules.append(dict(access_type="denied", when=dict(mode=["foot"])))
        clipped = geo.LineString(coords).intersection(CLIP)
        for part in geo.get_parts(geo.set_precision(clipped, .01)):
            if part.geom_type == "LineString" and part.length > .1:
                yield geo.set_precision(part, 0), width, "", kind, rules


def build(cells, places, cx, cy):
    fixed, green, roads = [], [], {}
    for cell in cells:
        for layer, target in (("buildings", fixed), ("water", fixed), ("green", green)):
            for item in cell[layer]:
                ring = local(item[1] if layer == "buildings" else item, cx, cy)
                if len(ring) >= 3:
                    poly = geo.Polygon(ring)
                    target.append(poly if poly.is_valid else geo.make_valid(poly))
        for row in segments(cell, cx, cy):
            roads[row[0]] = row
    zones = Activity(places, green)
    obstacles = geo.STRtree(fixed)
    lanes = traffic(roads.values(), obstacles, zones)
    paths = Paths(list(walks(roads.values(), obstacles)), obstacles, zones)
    paths.join_walks()
    lanes.extend(separate(lanes, paths.edges(len(lanes)), obstacles))
    for edge in lanes:
        edge[3] = [[round(x+cx, 2), round(y+cy, 2)] for x, y in edge[3]]
        if any(i < 0 or i >= len(lanes) or bool(lanes[i][0]) != bool(edge[0]) for i in edge[4]):
            raise ValueError("Invalid link")
    return lanes


def neighbours(x, y):
    for dx, dy in product(range(-1, 2), repeat=2):
        source = CELLS / f"{x+dx}_{y+dy}.json"
        if source.exists():
            yield json.loads(source.read_bytes())


def generate(key):
    x, y = key
    cx, cy = x*STEP + STEP//2, y*STEP + STEP//2
    db = sqlite3.connect(DATABASE.as_uri() + "?mode=ro", uri=True)
    try:
        activities = list(pois(db,cx,cy))
        # Station entrances provide destinations for commuter foot traffic.
        stations=json.loads((ROOT/'metro-stations.json').read_bytes())['stations']
        for station in stations:
            for door in station['entrances']:
                dx,dy=door['x']-cx,door['y']-cy
                if max(abs(dx),abs(dy))<RADIUS+60:
                    activities.append((2,geo.Point(dx,dy)))
        edges = build(neighbours(x,y), activities, cx, cy)
    finally:
        db.close()
    path = OUTPUT / f"{x}_{y}.bin"
    if not edges:
        if path.exists():
            raise ValueError(f"Refusing to overwrite {path} with empty graph")
        return key, 0, 0, {}
    encoded = json.dumps(edges, separators=(",", ":"), allow_nan=False)
    temp = path.with_suffix(".tmp")
    temp.write_bytes(gzip.compress(encoded.encode(),compresslevel=4,mtime=0))
    temp.replace(path)
    return key, len(edges), len(encoded), dict(Counter(edge[1] for edge in edges))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    area = parser.add_mutually_exclusive_group()
    area.add_argument("--bounds", type=int, nargs=4, default=(-3, -1, 1, 4))
    area.add_argument("--all", action="store_true")
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--outskirts",action="store_true",help="Include the previous perimeter to refresh neighbour halos")
    args = parser.parse_args()
    west, south, east, north = (-16, -12, 15, 23) if args.all or args.outskirts else args.bounds
    keys = [(x, y) for x, y in product(range(west, east+1), range(south, north+1))
            if not (-1 <= x <= 0 and -1 <= y <= 0) and (CELLS/f"{x}_{y}.json").exists()]
    if args.outskirts:
        keys = [(x,y) for x,y in keys if not (-10<=x<7 and -5<=y<11)]
    if not keys:
        parser.error("No regional source cells in bounds")
    keys.sort(key=lambda a:(a[0]**2+a[1]**2,a))
    OUTPUT.mkdir(exist_ok=True)
    with ProcessPoolExecutor(args.workers) as pool:
        for key, count, size, zones in pool.map(generate, keys):
            print(f"cell={key} edges={count} bytes={size} zones={zones}", flush=True)
