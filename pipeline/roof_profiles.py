"""Join Atlas place-index categories to release footprints for inferred rooftop use.

Run after place-index.mjs and regional_mesh.py on the same pinned data release.
The export includes only ENU vertex keys and coarse types, never POI identities.
"""
from collections import Counter, defaultdict
import gzip
import json
from math import floor
from pathlib import Path
import sqlite3

import shapely as geo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/features/atlas/engine/roof-profiles.json"
TYPES = {
    "office": ("corporate_or_business_office", "government_office", "shopping_mall",
               "coworking_space"),
    "institution": ("hospital", "specialty_hospital", "elementary_school",
                    "high_school", "middle_school", "college_university", "educational_facility"),
    "industry": ("manufacturer", "industrial_facility_or_service"),
    "apartment": ("condominium", "apartment"),
}
USE = {category: kind for kind, categories in TYPES.items() for category in categories}
MIN_AREA = {"office": 240, "institution": 180, "industry": 360, "apartment": 130}


def hints(db):
    for x, y, category in db.execute("""
        SELECT x, y, json_extract(payload, '$.category') FROM sites
        WHERE coalesce(json_extract(payload, '$.confidence'), 1) >= 0.65
    """):
        if category in USE:
            yield x, y, USE[category]


def rings():
    atlas = ROOT / "public/atlas"
    for item in json.loads((atlas / "data.json").read_bytes())["buildings"]:
        yield item["ring"]
    for path in sorted((atlas / "obstacles").glob("*.bin")):
        with gzip.open(path) as stream:
            for _, ring in json.load(stream)["buildings"]:
                yield ring


def profiles(points, buildings):
    # Index candidates by occupied cells, then require strict polygon containment.
    bins = defaultdict(list)
    for x, y, kind in points:
        bins[floor(x / 32), floor(y / 32)].append((x, y, kind))
    found = {}
    seen = set()
    for ring in buildings:
        x, y = ring[0]
        # Mirror JavaScript Math.round even for negative half-centimetres.
        key = f"{floor(x * 100 + .5)},{floor(y * 100 + .5)}"
        if key in seen:
            found.pop(key, None)
            continue
        seen.add(key)
        xx, yy = zip(*ring)
        left, right, bottom, top = min(xx), max(xx), min(yy), max(yy)
        if (right - left) * (top - bottom) < 130:
            continue
        candidates = [(a, b, kind)
                      for i in range(floor(left / 32), floor(right / 32) + 1)
                      for j in range(floor(bottom / 32), floor(top / 32) + 1)
                      for a, b, kind in bins.get((i, j), ())
                      if left < a < right and bottom < b < top]
        if not candidates:
            continue
        poly = geo.Polygon(ring)
        if not poly.is_valid:
            continue
        kinds = {kind for a, b, kind in candidates if geo.contains_xy(poly, a, b)}
        if len(kinds) == 1:
            kind = kinds.pop()
            if poly.area >= MIN_AREA[kind]:
                found[key] = kind
    return found


if __name__ == "__main__":
    db = sqlite3.connect(f"file:{ROOT}/.atlas/places.sqlite?mode=ro", uri=True)
    try:
        result = profiles(hints(db), rings())
    finally:
        db.close()
    if not result:
        raise ValueError("No roof profiles found; check the prepared release")
    OUT.write_text(json.dumps(result, sort_keys=True, indent=2) + "\n")
    print(len(result), Counter(result.values()))
