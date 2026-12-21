"""Offline reconciliation. Preserve the original order of every retained building."""
from collections import defaultdict
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re

import numpy as np
import shapely as geo

from prepare import BOUNDS
from regional_source import GRID, STEP


def evidence(tags):
    metres = re.fullmatch(r'(\d+(?:\.\d+)?)\s*m?', tags.get('height', '').strip())
    if metres and 2 <= float(metres[1]) <= 150:
        return round(float(metres[1]), 2), 'source'
    levels = tags.get('building:levels', '').strip()
    if re.fullmatch(r'\d{1,2}', levels) and 1 <= int(levels) <= 40:
        return int(levels) * 3, 'levels'
    return None


def candidates(folder: Path):
    sources = {}
    ways = {}
    groups = defaultdict(list)
    for name in ('m-heights.json', 'recent.json'):
        raw = (folder/name).read_bytes()
        doc = json.loads(raw)
        date = doc['osm3s']['timestamp_osm_base']
        if (doc.get('remark') or not doc['elements'] or
                datetime.fromisoformat(date) < datetime(2026, 12, 16, tzinfo=timezone.utc)):
            raise ValueError(f'Incomplete or outdated OSM extract {name}')
        sources[name] = dict(timestamp=date, sha256=hashlib.sha256(raw).hexdigest())
        for w in doc['elements']:
            if w['type'] != 'way' or ways.setdefault(w['id'], w) != w:
                raise ValueError('Conflicting OSM snapshots')
    for ident, w in sorted(ways.items()):
        tags = w['tags']
        if (tags.get('building') in (None, 'no', 'demolished', 'roof', 'construction',
                                    'ruins', 'proposed', 'greenhouse', 'shed', 'carport')
                or 'building:part' in tags or 'demolished' in tags):
            continue
        points = [((p['lon']-77.64)*108540, (p['lat']-12.915)*110640) for p in w['geometry']]
        if len(points) < 4 or points[0] != points[-1]:
            continue
        shape = geo.Polygon(points)
        if not shape.is_valid or shape.area < 9:
            continue
        shape = geo.set_precision(shape.simplify(.2), .01)
        if shape.geom_type != 'Polygon' or shape.is_empty or shape.interiors:
            continue
        x, y = shape.centroid.coords[0]
        i, j = int(x//STEP), int(y//STEP)
        if BOUNDS.contains(shape):
            key = 'hsr'
        elif (i,j) in GRID and geo.box(i*STEP,j*STEP,(i+1)*STEP,(j+1)*STEP).contains(shape):
            key = f'{i}_{j}'
        else:
            continue  # never create a partial building on a tile seam
        groups[key].append((f'way/{ident}', shape, evidence(tags)))
    return groups, sources


def matches(index, shape):
    """Return a unique high-overlap footprint or reject an ambiguous match."""
    hits = index.query(shape, predicate='intersects')
    if not len(hits):
        return None
    others = index.geometries[hits]
    overlap = geo.area(geo.intersection(others, shape))
    ok = overlap >= .9 * np.maximum(shape.area, geo.area(others))
    if ok.sum() == 1 and overlap[~ok].sum() < shape.area * .05:
        return int(hits[ok][0])
    return None


def update(buildings, groups):
    index = geo.STRtree([geo.Polygon(b['ring']) for b in buildings])
    edits = []
    for ident, shape, measure in groups:
        if not measure:
            continue
        k = matches(index, shape)
        if k is None:
            continue
        h, flag = measure
        old = buildings[k]
        if old['flag'] == 'prior' or (old['flag'] == 'levels' and flag == 'source'):
            old.update(height=h, flag=flag)
            edits.append([k, ident, 'height' if flag == 'source' else 'levels'])
    return edits


def write(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')))
    tmp.replace(path)
