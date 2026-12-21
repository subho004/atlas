"""Additional inferred crowns for the central Bengaluru park pilot.

Only seed mapped green polygons that also intersect tree pixels in the pinned
2021 WorldCover raster. The cells bound the pilot, not the park outlines.
"""
from math import cos, sin, tau
from random import Random

import numpy as np
import shapely as geo

from arbor import cluster, stem

PILOT = {(-3, 3), (-3, 1)}


def candidates(data, trunks, x, y, tree_mask):
    # Jittered strata keep gaps between trunks even at the tile cap.
    rng = Random(f"canopy:{x}:{y}")
    rings = [geo.Polygon(r) for r in data["green"]]
    parks = [p for p in rings if p.is_valid and p.area >= 20000]
    if not parks:
        return []
    park = geo.union_all(parks)
    geo.prepare(park)
    sites = [(x+i+rng.uniform(-1.4, 1.4), y+j+rng.uniform(-1.4, 1.4))
             for i in range(6, 2043, 8) for j in range(6, 2043, 8)]
    coords = np.asarray(sites)
    coords = coords[geo.contains_xy(park, *coords.T)]
    if not len(coords):
        return []
    coords = coords[tree_mask(coords)]
    pts = geo.points(coords)
    blockers = [geo.Polygon(r) for _, r in data["buildings"]]
    blockers.extend(geo.Polygon(r) for r in data["water"])
    blocked = set(geo.STRtree(blockers).query(pts, predicate="dwithin", distance=5)[0])
    if trunks:
        blocked.update(geo.STRtree(geo.points(trunks)).query(pts, predicate="dwithin", distance=5)[0])
    paths = [geo.LineString(line) for _, line, _ in data["roads"]]
    if paths:
        radii = np.array([width/2+1.5 for width, *_ in data["roads"]])
        idx, road = geo.STRtree(paths).query(pts, predicate="dwithin", distance=max(radii))
        blocked.update(idx[geo.distance(pts[idx], np.array(paths)[road]) <= radii[road]])
    safe = [(round(float(u), 2), round(float(v), 2)) for i, (u, v) in enumerate(coords)
            if i not in blocked]
    rng.shuffle(safe)
    return safe[:3200]


def add_canopy(tile, ground, data, trunks, x, y):
    import rasterio
    from regional_cover import PATH

    with rasterio.open(PATH) as raster:
        def mask(points):
            lon = 77.64 + points[:, 0]/108540
            lat = 12.915 + points[:, 1]/110640
            return np.fromiter((v[0] == 10 for v in raster.sample(zip(lon, lat))), dtype=bool)

        sites = candidates(data, trunks, x, y, mask)
    rng = Random(f"crown:{x}:{y}")
    bark = (91, 0, 47)
    colors = [(60, 102, 53), (82, 108, 47), (57, 94, 56), (93, 125, 63)]
    for u, v in sites:
        z = ground(u, v)
        h = rng.uniform(8.5, 16)
        spread = rng.uniform(3.7, 5.8)
        fork = (u+.18, v-.14, z+h*.53)
        stem(tile.plain, [(u, v, z-.2), fork], [.27, .17], 4, bark, u)
        color = rng.choice(colors)
        for j in range(3):
            a = u+j*tau/3+rng.uniform(-.31, .31)
            r = spread*rng.uniform(.33, .55)
            tip = (u+r*cos(a), v+r*sin(a), z+h*rng.uniform(.77, .95))
            stem(tile.plain, [fork, tip], [.125, .045], 3, bark, a)
            cluster(tile.plain, tip, spread*.74, h*.22, color, a, rng)
        cluster(tile.plain, (u, v, z+h), spread*.71, h*.18, color, u, rng)
    trunks.extend(sites)


def terrain_faces(x, y):
    """Index the same southwest-to-northeast split used by regional_terrain.sample."""
    cells = []
    for a in range(x, x+2048, 32):
        for b in range(y, y+2048, 32):
            cells.extend(([(a,b), (a+32,b), (a+32,b+32)],
                          [(a,b), (a+32,b+32), (a,b+32)]))
    return geo.STRtree(geo.polygons(cells))


def drape(tile, ground, grid, poly, rgb, offset):
    """Clip against the actual height facets, including the polygon interior."""
    if not poly.is_valid or poly.is_empty:
        return
    faces = grid.geometries.take(grid.query(poly, predicate="intersects"))
    clipped = geo.intersection(faces, poly)
    for tri in geo.get_parts(geo.constrained_delaunay_triangles(clipped)):
        vertices = list(tri.exterior.coords)[:3]
        if not tri.exterior.is_ccw:
            vertices.reverse()
        tile.plain.add([(u,v,ground(u,v)+offset) for u,v in vertices],rgb,(0,1,2))
