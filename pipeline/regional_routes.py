"""Check regional motor connectivity offline, without changing runtime lane data."""
import argparse
from collections import defaultdict
import json
from math import dist, isfinite
from pathlib import Path
import sqlite3

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

from regional_source import CELLS, EXCLUDE, GRID, STEP, access, clipped, load

DATABASE = Path(__file__).resolve().parents[1] / ".atlas/places.sqlite"
MOTOR = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified",
         "residential", "living_street", "service"}
# Fixed IDs are test fixtures from the packaged places release.
PAIRS = [
    ("4dae8b87-9248-4103-afcc-d3941abe9003", "f427713e-4008-40f3-8817-58530ef7146f"),
    ("63d6b0e6-ebf8-4316-ac83-0bd62da14ab3", "4881ce47-6feb-4b2c-8374-06620d159b00"),
    ("5f961554-819f-4008-a799-0a1763fa45b8", "a073322f-0c66-453c-811e-50e6f86f3849"),
    ("9c069b46-e48f-49a4-9007-fa85326e2c4c", "365a231f-5f00-4bd6-8fa6-086c7546e429"),
    ("cityinfo-8d4ig27", "a2316a14-88d1-4ea7-a138-7cd89aa665cd"),
    ("95825b62-07cf-4438-a5b5-454d53ef536a", "f427713e-4008-40f3-8817-58530ef7146f"),
]


def district():
    """Restore the four reserved HSR cells from raw roads for this analysis only."""
    kind, table, bounds = next(load())
    if kind != "segment":
        raise ValueError("Missing raw road source")
    for i in (-1, 0):
        for j in (-1, 0):
            box = (i*STEP, j*STEP, (i+1)*STEP, (j+1)*STEP)
            w, s, e, n = box
            mask = ((bounds[:,0]<e+.02) & (bounds[:,1]<n+.02) &
                    (bounds[:,2]>=w-.02) & (bounds[:,3]>=s-.02))
            rows = table.take(np.flatnonzero(mask)).to_pylist()
            rows = [r for r in rows if r["subtype"]=="road" and
                    not any(EXCLUDE.intersection(f["values"]) for f in r["road_flags"] or [])]
            for row, path, _ in clipped(rows, box, True):
                yield (i,j), path, row["class"], access(row)


def segments(folder):
    yield from district()
    for x,y in sorted(GRID):
        data = json.loads((folder / f"{x}_{y}.json").read_text())
        for (_,path,kind),mask in zip(data["roads"], data["roadAccess"], strict=True):
            yield (x,y), path, kind, mask


def graph(records):
    nodes, edges = {}, {}
    seams = defaultdict(set)
    for tile, line, kind, mask in records:
        if kind not in MOTOR or not mask & 3:
            continue
        a, b = tuple(line[0]), tuple(line[-1])
        if a == b:
            continue
        u, v = [nodes.setdefault(p,len(nodes)) for p in (a,b)]
        cost = sum(dist(start,end) for start,end in zip(line,line[1:]))
        for flag,source,target in ((1,u,v),(2,v,u)):
            if mask & flag:
                pair = (source,target)
                if pair not in edges or edges[pair][0] > cost:
                    edges[pair] = (cost,tile)
        for point,node in ((a,u),(b,v)):
            if point[0] % STEP == 0 or point[1] % STEP == 0:
                seams[node].add(tile)
    starts,ends = zip(*edges)
    network = csr_matrix(([cost for cost,_ in edges.values()],(starts,ends)),
                         shape=(len(nodes),len(nodes)))
    return np.asarray(list(nodes)), network, edges, seams


def route(edges, previous, target):
    tiles = []
    while previous[target] >= 0:
        source = previous[target]
        tile = edges[source,target][1]
        if not tiles or tile!=tiles[-1]:
            tiles.append(tile)
        target = source
    return list(reversed(tiles))


def analyse(records, anchors):
    points, network, edges, seams = graph(records)
    _, labels = connected_components(network, directed=True, connection="strong")
    largest = np.flatnonzero(labels == np.bincount(labels).argmax())
    print(f"{len(points)} vertices, {len(edges)} directed arcs, {len(largest)} in largest SCC")
    matched = [tiles for tiles in seams.values() if len(tiles)>1]
    pairs = {tuple(sorted((a,b))) for tiles in matched for a in tiles for b in tiles
             if abs(a[0]-b[0])+abs(a[1]-b[1])==1}
    print(f"{len(matched)} shared seam endpoints, {len(pairs)} adjacent cell pairs")
    cells = GRID | {(-1,-1),(-1,0),(0,-1),(0,0)}
    expected = {(a,b) for a in cells for b in [(a[0]+1,a[1]),(a[0],a[1]+1)] if b in cells}
    print("No endpoint across",sorted(expected-pairs))
    unrestricted, reachable = cKDTree(points), cKDTree(points[largest])
    for pair in anchors:
        xy = [(p["x"],p["y"]) for p in pair]
        _, nearest = unrestricted.query(xy)
        gaps, local = reachable.query(xy)
        nodes = largest[local]
        lengths, previous = dijkstra(network,indices=[*nearest,*nodes],return_predecessors=True)
        print(" — ".join(p["name"] for p in pair))
        for i,j in ((0,1),(1,0)):
            nearby = lengths[i,nearest[j]]
            exact = f"{nearby/1000:.2f}" if isfinite(nearby) else "unreachable"
            connected = lengths[2+i,nodes[j]]
            steps = route(edges,previous[2+i],nodes[j])
            print(f"  {i} nearest {exact}, SCC {connected/1000:.2f}, gaps "
                  f"{gaps[i]:.1f}/{gaps[j]:.1f} m, {len(set(steps))} cells")


def anchors():
    with sqlite3.connect(f"file:{DATABASE}?mode=ro",uri=True) as db:
        for pair in PAIRS:
            records = []
            for key in pair:
                row = db.execute("SELECT payload FROM sites WHERE id=?",(key,)).fetchone()
                if not row:
                    raise ValueError("Missing place fixture "+key)
                records.append(json.loads(row[0]))
            yield records


if __name__=="__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--source",type=Path,default=CELLS)
    analyse(segments(cli.parse_args().source),anchors())
