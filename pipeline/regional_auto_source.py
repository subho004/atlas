"""Join the pinned Overture connector references to source road geometries."""
from math import dist
import json

import pyarrow.parquet as pq
import shapely as geo

from regional_routes import MOTOR
from regional_source import EXCLUDE, RAW, access, stage_file, transform


def parts(path, references):
    # Overture at values are normalized along the original polyline.
    # Match to an actual source vertex and reject ambiguous alignment.
    if len(references) < 2 or references[0]["at"] != 0 or references[-1]["at"] != 1:
        return
    previous = 0
    if len(references) > 2:
        lengths = [0.]
        for a, b in zip(path, path[1:]):
            lengths.append(lengths[-1] + dist(a,b))
    for a, b in zip(references, references[1:]):
        last = len(path)-1
        if b["at"] < 1:
            target = b["at"] * lengths[-1]
            last = min(range(previous+1, len(path)), key=lambda i: abs(lengths[i]-target), default=-1)
            if last < 0 or abs(lengths[last]-target) > 0.75:
                return
        if last > previous:
            yield (a["connector_id"], b["connector_id"]), path[previous:last+1]
        previous = last


def records():
    for name in json.loads((RAW/"segment.json").read_text())["files"]:
        f = RAW/name
        source = RAW/(f.stem.removeprefix("segment-")+".parquet")
        cache = RAW/("connectors-"+name)
        stage_file(source, ["connectors", "bbox"], cache)
        base = pq.ParquetFile(f).read()
        attrs = pq.ParquetFile(cache).read()
        if not base["bbox"].equals(attrs["bbox"]):
            raise ValueError("Connector and geometry rows do not match")
        data = base.append_column("connectors", attrs["connectors"])
        for batch in data.to_batches(max_chunksize=8192):
            rows = [r for r in batch.to_pylist() if r["subtype"] == "road" and r["class"] in MOTOR
                    and not any(EXCLUDE.intersection(flag["values"]) for flag in r["road_flags"] or [])]
            shapes = geo.transform(geo.from_wkb([r["geometry"] for r in rows]), transform)
            for row, shape in zip(rows, shapes):
                rules = access(row)
                if not rules & 3:
                    continue
                for ids, path in parts(list(shape.coords), row["connectors"] or []):
                    if all(-32768 < x < 32768 and -24576 < y < 49152 for x,y in path):
                        yield ids, path, row["class"], rules
