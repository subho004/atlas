"""Bake clear short hops between a foraging patch and a real fixture in fixtures.py."""
from collections import defaultdict
import json
from math import cos, floor, hypot, sin
from random import Random

import shapely as geo

from amenities import rectangle
from mesh_city import elevation
from pilot import ROOT


def read(path):
    return json.loads((ROOT/path).read_text())


def support(item, grid):
    x, y, u, v, depth, height = item
    half = hypot(u, v)
    if (depth, height) == (.26, .92):  # centre of the bench backrest
        a, b = x - .19*v/half, y + .19*u/half
        z = elevation(grid)
        return a, b, .929 + z(x, y) - z(a, b)
    if (depth, height) == (.11, 1.19):  # fence cap follows the ground
        return x, y, 1.182
    if (depth, height) == (.22, .93):  # one of two lids
        return x + .21*u/half, y + .21*v/half, .92
    if (depth, height) == (.26, 1.25):
        return x, y, 1.235
    return None


def layers(data):
    # Mirror mesh_city. Reject patches straddling different surfaces.
    roads, shoulder, walking = [], [], []
    for row in data["roads"]:
        path = geo.LineString(row["line"])
        w = row["width"]
        bed = path.buffer(w/2, quad_segs=2, join_style="mitre")
        (walking if w < 3 else roads).append(bed)
        if w >= 4:
            shoulder.append(path.buffer(w/2 + (1.3 if w >= 6 else .93),
                                        quad_segs=2, join_style="mitre"))
    parks = [geo.Polygon(ring) for ring in data["parks"]]
    return roads, [(geo.STRtree(items), z) for items, z in
                   [(walking, .08), (shoulder, .05), (parks, .02)]]


def surface(layers, patch):
    for index, height in layers:
        hit = index.query(patch, predicate="intersects")
        if len(hit):
            if any(geo.covers(index.geometries[hit], patch)):
                return height
            return None
    return 0


def obstacles(fixtures, data, roads):
    walls = []
    for x, y, u, v, depth, _ in fixtures:
        half = hypot(u, v)
        walls.append(rectangle((x, y), (u/half, v/half), half, depth))
    walls.extend(roads)
    walls.extend(geo.Polygon(r["ring"]) for r in data["buildings"])
    walls.extend(geo.Polygon(r) for r in data["water"])
    walls.extend(geo.buffer(geo.points(read("tiles/poles.json")), .23))
    walls.extend(geo.buffer(geo.points(read("tiles/trees.json")), 1.15))
    for x, y, _, _ in read("metro.json")["piers"]:
        walls.append(geo.Point(x, y).buffer(1.04))
    return geo.STRtree(walls)


def find(i, perch, axis, barriers, floors, occupied):
    px, py, pz = perch
    u, v = axis
    rng = Random(9237 + i)
    for k in range(16):
        angle = rng.uniform(-1.07, 1.07)
        d = rng.uniform(3.6, 6.6) * (1 if k%2 else -1) / hypot(u, v)
        x = px + d*(v*cos(angle) - u*sin(angle))
        y = py - d*(u*cos(angle) + v*sin(angle))
        if max(abs(x), abs(y)) >= 2046:
            continue
        path = geo.LineString([(px, py), (x, y)])
        # Half-span of a crow, steering margin and rounding at either end.
        hits = barriers.query(path, predicate="dwithin", distance=.84)
        if len(hits) != 1 or hits[0] != i:
            continue
        if any(path.distance(other) < 1.8 for other in occupied):
            continue
        z = surface(floors, geo.Point(x, y).buffer(.43))
        if z is not None:
            return [i, round(x, 3), round(y, 3), z,
                    round(px, 3), round(py, 3), round(pz, 4)], path
    return None


def sites():
    data, fixtures = read("data.json"), read("tiles/fixtures.json")
    roads, floors = layers(data)
    barriers = obstacles(fixtures, data, roads)
    occupied = defaultdict(list)
    # Stable order and spacing in metres, independent of the active camera.
    order = list(range(len(fixtures)))
    Random(782).shuffle(order)
    for i in order:
        item = fixtures[i]
        perch = support(item, data["ground"])
        if not perch:
            continue
        a, b = (floor(v/16) for v in perch[:2])
        near = [p for u in range(a-1, a+2) for v in range(b-1, b+2)
                for p in occupied[u, v]]
        if any(hypot(item[0]-p.coords[0][0], item[1]-p.coords[0][1]) < 9 for p in near):
            continue
        pair = find(i, perch, item[2:4], barriers, floors, near)
        if pair:
            row, path = pair
            occupied[a, b].append(path)
            yield row


if __name__ == "__main__":
    release = sorted(sites())
    assert 250 < len(release) < 4000
    (ROOT/"bird-sites.json").write_text(json.dumps(release, separators=(",", ":")))
    print("Supported sites", len(release))
