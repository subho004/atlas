"""Check both travel directions against the actual Walk obstacle release."""
import gzip
import json
from pathlib import Path

import numpy as np
import shapely as geo

ROOT = Path(__file__).resolve().parents[1]/"public/atlas"


def obstacles(key):
    if key == "hsr":
        data = json.loads((ROOT/"data.json").read_text())
        rings = [b["ring"] for b in data["buildings"]]
        trees = json.loads((ROOT/"tiles/trees.json").read_text())
        poles = json.loads((ROOT/"tiles/poles.json").read_text())
        fixtures = json.loads((ROOT/"tiles/fixtures.json").read_text())
        piers = json.loads((ROOT/"metro.json").read_text())["piers"]
        for x, y, dx, dy, depth, _ in fixtures:
            ratio = depth / np.hypot(dx, dy)
            rings.append([(x+a*dx-b*dy*ratio, y+a*dy+b*dx*ratio)
                          for a,b in ((-1,-1), (1,-1), (1,1), (-1,1))])
        for points, radius in ((piers, 1.), (poles, .19), (trees, .19)):
            x, y = np.asarray(points).T[:2]
            yield geo.box(x-radius, y-radius, x+radius, y+radius), 0.
        trees = []
    else:
        with gzip.open(ROOT/"obstacles"/(key+".bin")) as stream:
            data = json.load(stream)
        rings = [b[1] for b in data["buildings"]]
        trees = data["trunks"]
    rings += data["water"]
    if rings:
        lengths = np.array([len(r) for r in rings])
        xy = np.array([p for ring in rings for p in ring])
        yield geo.polygons(geo.linearrings(xy, indices=np.repeat(np.arange(len(rings)), lengths))), 0.
    if trees:
        yield geo.points(trees), .2


def clearance(xy, sources, targets):
    vertices = np.column_stack((sources,targets))
    lines = xy[vertices]/100
    lo = np.floor((lines.min(axis=1)-3)/2048).astype(int)
    hi = np.floor((lines.max(axis=1)+3)/2048).astype(int)
    indices = {}
    for i, ((a,b),(c,d)) in enumerate(zip(lo.tolist(),hi.tolist())):
        for x in range(max(a,-16),min(c+1,16)):
            for y in range(max(b,-12),min(d+1,24)):
                key = "hsr" if x in (-1,0) and y in (-1,0) else f"{x}_{y}"
                indices.setdefault(key, []).append(i)
    # Move a shared centreline within the mapped road corridor. Process each
    # cell locally, then perform a final pass with its neighbours fixed.
    origin = xy.copy()
    for key, ids in indices.items():
        ids = np.asarray(ids)
        trees = [(geo.STRtree(shapes),radius) for shapes,radius in obstacles(key)]
        move(xy, origin, vertices[ids], trees)
    lines = xy[vertices]/100
    margins = np.full(len(lines), 3.)
    for key, ids in indices.items():
        ids = np.asarray(ids)
        paths = geo.linestrings(lines[ids])
        for shapes, radius in obstacles(key):
            (a,b), distance = geo.STRtree(shapes).query_nearest(paths, max_distance=3,
                    return_distance=True, all_matches=False)
            np.minimum.at(margins, ids[a], distance-radius)
    return margins


def move(xy, origin, edges, trees):
    for attempt in range(4):
        if not len(edges):
            break
        paths = geo.linestrings(xy[edges]/100)
        changed = []
        for tree, radius in trees:
            (a,b), distances = tree.query_nearest(paths, max_distance=1.+radius,
                    return_distance=True, all_matches=False)
            good = (distances > 0) & (distances < .92+radius)
            a, b = a[good], b[good]
            if not len(a):
                continue
            points = geo.get_coordinates(geo.shortest_line(tree.geometries[b],paths[a])).reshape(-1,2,2)
            delta = (points[:,1]-points[:,0])*((1.0+radius)/distances[good]-1)[:,None]
            nodes = edges[a].ravel()
            proposal = xy[nodes]+np.repeat(np.rint(delta*100).astype(int),2,axis=0)
            allowed = np.sum((proposal-origin[nodes])**2,axis=1)<=150**2
            xy[nodes[allowed]]=proposal[allowed]
            changed.append(a)
        if not changed:
            break
        edges = edges[np.unique(np.concatenate(changed))]
