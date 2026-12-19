"""Fetch Bengaluru Places separately so the render pipeline stays district sized."""
import json
from pathlib import Path

import pyarrow.parquet as pq

from sources import RELEASE, download_footer, fetch, intersects, select

CITY = (77.44, 12.81, 77.77, 13.13)
CACHE = Path.home() / ".cache/atlas/discovery-20261216"
COLUMNS = ["names", "id", "geometry", "addresses", "basic_category", "confidence",
           "operating_status", "phones", "websites", "taxonomy", "brand", "bbox", "sources"]


def extract():
    CACHE.mkdir(exist_ok=True, parents=True)
    output = CACHE / "places.subset"
    if not output.exists():
        collection = json.loads(fetch(f"{RELEASE}/places/place/collection.json"))
        boxes = collection["extent"]["spatial"]["bbox"][1:]
        items = [link for link in collection["links"] if link["rel"] == "item"]
        shards = [item for bounds, item in zip(boxes, items, strict=True) if intersects(bounds, CITY)]
        if len(shards) != 1 or not shards[0]["href"].endswith("/00012/00012.json"):
            raise ValueError("Unexpected Bengaluru partition for pinned release")
        part = download_footer(shards[0], CACHE)
        select(part, area=CITY, fields=COLUMNS, output=output)
    file = pq.ParquetFile(output)
    if file.metadata.num_rows != 224478 or not set(COLUMNS).issubset(file.schema_arrow.names):
        raise ValueError("Incomplete Bengaluru release")
    return output


if __name__ == "__main__":
    print(extract())
