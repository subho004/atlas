"""Read HSR row groups from the pinned Overture STAC catalogue."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import re
import struct
import subprocess

CACHE = Path.home() / ".cache/atlas/hsr-20261216"
RELEASE = "https://stac.overturemaps.org/2026-12-16.0"
LAYERS = ["buildings/building", "transportation/segment", "base/water", "base/land_use", "base/land"]
TILE = "Copernicus_DSM_COG_10_N12_00_E077_00_DEM"
DEM_URL = f"https://copernicus-dem-30m.s3.amazonaws.com/{TILE}/{TILE}.tif"


def fetch(url, span=None):
    if not url.startswith((RELEASE+"/", "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-12-16.0/", DEM_URL)):
        raise ValueError("Invalid download URL")
    cmd = ["curl", "-fsS", "--retry", "3", "--max-time", "180"]
    if span:
        cmd += ["-r", span]
    return subprocess.check_output([*cmd, url])


def intersects(bounds):
    west, south, east, north = bounds
    return west < 77.66 and east > 77.62 and north > 12.895 and south < 12.935


def download_footer(item):
    asset = json.loads(fetch(item["href"]))["assets"]["aws"]
    url = asset["href"]
    filename = url.split("/")[-1]
    if not re.fullmatch(r"part-[a-z0-9-]+\.zstd\.parquet", filename):
        raise ValueError("Unexpected Parquet filename")
    path = CACHE / filename
    if not path.exists():
        data = fetch(url, "-262144")
        size = struct.unpack("<I", data[-8:-4])[0] + 8
        if size > len(data):
            data = fetch(url, f"-{size}")
        if data[-4:] != b"PAR1" or size > len(data):
            raise ValueError("Truncated Parquet footer")
        with path.open("wb") as f:
            f.write(b"PAR1")
            f.seek(asset["file:size"] - len(data))
            f.write(data)
    path.with_suffix(".url").write_text(url)
    print(path.name, flush=True)


def catalogue(layer):
    collection = json.loads(fetch(f"{RELEASE}/{layer}/collection.json"))
    links = [link for link in collection["links"] if link["rel"] == "item"]
    for bounds, link in zip(collection["extent"]["spatial"]["bbox"][1:], links, strict=True):
        if intersects(bounds):
            download_footer(link)


def spans(metadata, columns):
    names = [metadata.schema.column(i).path for i in range(metadata.num_columns)]
    for i in range(metadata.num_row_groups):
        group = metadata.row_group(i)
        def extent(name):
            return group.column(names.index("bbox." + name)).statistics
        if not intersects([extent("xmin").min, extent("ymin").min,
                           extent("xmax").max, extent("ymax").max]):
            continue
        for j, name in enumerate(names):
            if name.split(".")[0] not in columns:
                continue
            c = group.column(j)
            start = c.dictionary_page_offset or c.data_page_offset
            yield i, start, start + c.total_compressed_size


def select(path):
    import pyarrow.parquet as pq
    import pyarrow.compute as pc
    url = path.with_suffix(".url").read_text()
    layer = url.split("type=")[1].split("/")[0]
    out = CACHE / (layer + "-" + path.stem + ".subset")
    if out.exists():
        return
    source = pq.ParquetFile(path)
    columns = ["geometry", "bbox", "names", "class", "subtype"]
    if layer == "building":
        columns += ["id", "height", "num_floors", "sources"]
    chunks = list(spans(source.metadata, columns))
    print(layer, len(chunks), sum(b-a for _, a,b in chunks), flush=True)
    if not chunks:
        return
    parts = []
    for _, a, b in chunks:
        if parts and a - parts[-1][1] < 32768:
            parts[-1][1] = b
        else:
            parts.append([a,b])
    def download(pair):
        a,b = pair
        flag = path.with_suffix(f".{a}-{b}")
        if not flag.exists():
            data = fetch(url, f"{a}-{b-1}")
            if len(data) != b-a:
                raise ValueError("Truncated Parquet range")
            with path.open("r+b") as f:
                f.seek(a)
                f.write(data)
            flag.touch()
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(download, parts))
    table = source.read_row_groups(sorted(set(i for i,_,_ in chunks)), columns=columns)
    box = table["bbox"].combine_chunks()
    subset = table.filter(pc.and_(pc.and_(pc.less(box.field("xmin"),77.66),pc.greater(box.field("xmax"),77.62)),
                                  pc.and_(pc.less(box.field("ymin"),12.935),pc.greater(box.field("ymax"),12.895))))
    temp = out.with_suffix(".partial")
    pq.write_table(subset, temp)
    temp.replace(out)
    print(layer, len(subset), flush=True)


def extract():
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(select, sorted(CACHE.glob("*.parquet"), reverse=True)))


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    dem = CACHE / "dem.tif"
    data = dem.read_bytes() if dem.exists() else fetch(DEM_URL)
    if hashlib.sha256(data).hexdigest() != "a58736cc901e3baca38721d0dd4b1048bf2a67328592e93420c7413d5012ae02":
        raise ValueError("Unexpected DEM checksum")
    if not dem.exists():
        dem.write_bytes(data)
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(catalogue, LAYERS))
    extract()
