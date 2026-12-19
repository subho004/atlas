"""Generate local ENU 3D Tiles 1.1 from the prepared HSR database."""
from pathlib import Path
import json

import numpy as np

from mesh_city import City
from mesh_glb import Tile

ROOT = Path(__file__).resolve().parents[1]/"public/atlas"


def union(nodes):
    boxes = np.array([n["boundingVolume"]["box"] for n in nodes])
    half = boxes[:,[3,7,11]]
    lo, hi = (boxes[:,:3]-half).min(axis=0), (boxes[:,:3]+half).max(axis=0)
    return dict(box=[*((lo+hi)/2),*np.diag((hi-lo)/2).flatten()])


def generate(data, target):
    city = City(data)
    target.mkdir(parents=True, exist_ok=True)
    trunks = [(round(p.x,2), round(p.y,2)) for p in city.trees.geometries
              if -2048 <= p.x < 2048 and -2048 <= p.y < 2048]
    (target/"poles.json").write_text(json.dumps(city.poles, separators=(",",":")))
    (target/"trees.json").write_text(json.dumps(trunks, separators=(",",":")))
    nodes = []
    triangles = 0
    for i in range(8):
        for j in range(8):
            x,y = i*512-1792,j*512-1792
            tile,details = Tile(x,y),Tile(x,y)
            city.draw(tile,details)
            triangles += sum(len(batch.indices)//3 for batch in [tile.plain,tile.walls,details.plain])
            node = tile.save(target/f"{i}-{j}.glb")
            props = details.save(target/f"{i}-{j}-detail.glb")
            if props:
                node.update(children=[props], geometricError=8,boundingVolume=union([node,props]))
            nodes.append(node)
        print("column",i+1,"of 8",flush=True)
    root = dict(boundingVolume=union(nodes),geometricError=512,refine="ADD",children=nodes)
    doc = dict(asset=dict(version="1.1"),geometricError=512,root=root)
    (target/"tileset.json").write_text(json.dumps(doc,separators=(",",":")))
    print(triangles,"triangles")


if __name__=="__main__":
    generate(json.loads((ROOT/"data.json").read_text()),ROOT/"tiles")
