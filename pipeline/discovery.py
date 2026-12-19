"""Build a deterministic, source-linked search release outside public/."""
from collections import Counter
import gzip
import json
import math
from pathlib import Path
import re

import pyarrow.parquet as pq
import shapely as geo

from discovery_map import district, footprints
from discovery_resolve import businesses, clean, labels, reconcile

SOURCE = Path.home() / ".cache/atlas/discovery-20261216/places.subset"
OUTPUT = Path(__file__).resolve().parents[1] / "data/places.ndjson.gz"


def business(raw, x, y, containing):
    names = labels(raw["names"])
    if not names:
        return None
    address = (raw["addresses"] or [{}])[0]
    refs = ["place/" + raw["id"]]
    times = []
    for s in raw["sources"] or ():
        if s.get("record_id"):
            refs.append(s["dataset"] + "/" + s["record_id"])
            if s.get("update_time"):
                times.append(s["update_time"][:10])
    brands = labels((raw.get("brand") or {}).get("names"))
    phone = {re.sub(r"\D", "", number or "")[-10:] for number in raw["phones"] or ()}
    category = raw.get("basic_category") or "place"
    detail = (raw.get("taxonomy") or {}).get("primary")
    target = dict(id=raw["id"], name=names[0], aliases=sorted(set(names + brands) - {names[0]}),
                  category=category, address=clean(address.get("freeform")),
                  locality=clean(address.get("locality")), x=x, y=y,
                  sources=list(dict.fromkeys(refs)), confidence=round(raw["confidence"], 5),
                  _phones={n for n in phone if len(n) == 10})
    optional = dict(building=containing(x, y), status=raw.get("operating_status"),
                    updated=max(times, default=None), postcode=clean(address.get("postcode")),
                    subcategory=detail if category != detail else None)
    target.update((k, v) for k, v in optional.items() if v)
    return target


def city(path):
    containing = footprints()
    columns = ["id", "geometry", "names", "addresses", "brand", "phones", "sources",
               "confidence", "basic_category", "operating_status", "taxonomy"]
    for batch in pq.ParquetFile(path).iter_batches(batch_size=4096, columns=columns):
        positions = geo.from_wkb(batch.column("geometry").to_pylist())
        xs = (geo.get_x(positions) - 77.64) * 108540
        ys = (geo.get_y(positions) - 12.915) * 110640
        for row, x, y in zip(batch.to_pylist(), xs.tolist(), ys.tolist(), strict=True):
            if not all(map(math.isfinite, (x, y))):
                raise ValueError("Non-point or invalid coordinate in source")
            item = business(row, round(x, 2), round(y, 2), containing)
            if item:
                yield item


def write(records, target):
    records.sort(key=lambda r: r["id"])
    target.parent.mkdir(exist_ok=True, parents=True)
    temp = target.with_suffix(".partial")
    try:
        with temp.open("wb") as stream, gzip.GzipFile(
                fileobj=stream, filename="", mode="wb", compresslevel=6, mtime=0) as out:
            previous = None
            for item in records:
                if item["id"] == previous:
                    raise ValueError("Duplicate place identity " + previous)
                previous = item["id"]
                row = {k: v for k, v in item.items() if not k.startswith("_")}
                line = json.dumps(row, ensure_ascii=False, separators=(",", ":"),
                                  sort_keys=True, allow_nan=False)
                out.write(line.encode("utf-8") + b"\n")
        temp.replace(target)
    finally:
        temp.unlink(missing_ok=True)


def generate(source=SOURCE, target=OUTPUT):
    pois = list(city(source))
    before = len(pois)
    points = list(businesses(pois))
    mapped = list(district())
    if not points or not all(any(r["category"] == kind for r in mapped)
                             for kind in ("building", "road", "land_use", "water")):
        raise ValueError("Missing source data")
    print(before, "business records,", len(points), "resolved sites,", len(mapped), "mapped")
    records = reconcile(points, mapped)
    write(records, target)
    print(len(records), "places,", sum("building" in r for r in records), "building links")
    print(Counter(r["status"] for r in records if "status" in r))


if __name__ == "__main__":
    generate()
