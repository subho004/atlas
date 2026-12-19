"""Read the pinned Overture release used by prepare.py, including access rules."""
from concurrent.futures import ThreadPoolExecutor
import mmap

import pyarrow.parquet as pq

import shapely as geo
from shapely.affinity import affine_transform

from prepare import BOUNDS, rows
from sources import CACHE, fetch, spans

DISTRICT = geo.box(-2047,-2047,2047,2047)


def attributes(path):
    """Fill extra columns of the sparse Parquet file in a private memory mapping."""
    columns = ["access_restrictions","road_flags","level_rules"]
    source = path.with_name(path.stem.removeprefix("segment-")+".parquet")
    url = source.with_suffix(".url").read_text()
    chunks = list(spans(pq.ParquetFile(source).metadata, columns))
    parts = []
    for _,a,b in chunks:
        if parts and a-parts[-1][1] < 32768:
            parts[-1][1] = b
        else:
            parts.append([a,b])
    def download(pair):
        a,b = pair
        block = fetch(url,f"{a}-{b-1}")
        if len(block) != b-a:
            raise ValueError("Incomplete segment attributes")
        return a,b,block

    with source.open("rb") as stream, mmap.mmap(stream.fileno(),0,access=mmap.ACCESS_COPY) as buf:
        with ThreadPoolExecutor(4) as pool:
            for a,b,block in pool.map(download,parts):
                buf[a:b] = block
        groups = sorted(set(i for i,_,_ in chunks))
        table = pq.ParquetFile(buf).read_row_groups(groups,columns=["geometry",*columns])
        return {row.pop("geometry"):row for row in table.to_pylist()}


def roads(records):
    """Preserve prepare.rows order and verify every projected segment."""
    index = 0
    for path in sorted(CACHE.glob("segment-*.subset")):
        attrs = attributes(path)
        for row in pq.ParquetFile(path).read().to_pylist():
            if row["subtype"] != "road":
                continue
            raw = row["geometry"]
            line = affine_transform(geo.from_wkb(raw), [108540,0,0,110640,-77.64*108540,-12.915*110640])
            clipped = geo.make_valid(line).intersection(BOUNDS).simplify(.2)
            for part in geo.get_parts(geo.set_precision(clipped,.01)):
                if part.is_empty or part.geom_type != "LineString":
                    continue
                record = records[index]
                index += 1
                assert geo.equals_exact(part,geo.LineString(record["line"]),0)
                rules = attrs[raw]
                flags = {f for flag in rules["road_flags"] or [] for f in flag["values"]}
                if flags & {"is_abandoned","is_under_construction","is_tunnel","is_bridge"}:
                    continue
                if rules["level_rules"]:
                    continue
                yield part,record["width"],record["name"],row["class"],rules["access_restrictions"] or []
    assert index == len(records)


def allowed(rules, mode, heading=None):
    """Conservatively omit restricted segments, including partial restrictions."""
    applicable = {"vehicle","motor_vehicle","car"} if mode=="motor" else {"foot"}
    for rule in rules:
        when = rule["when"] or {}
        if rule["access_type"]!="denied":
            continue
        if when.get("mode") and applicable.isdisjoint(when["mode"]):
            continue
        if when.get("heading") and when["heading"] != heading:
            continue
        return False
    return True


class Zones:
    """Land use and building categories near each link, with named activity corridors."""
    def __init__(self, data):
        groups = {1:[],2:[],3:[],4:[geo.Polygon(r) for r in data["parks"]],6:[]}
        classes = {"retail":1,"commercial":1,"office":2,"industrial":2,"school":3,
                   "college":3,"kindergarten":3,"university":3,"education":3}
        for layer in ("land_use","building"):
            for row,poly in rows(layer):
                name = (row["names"] or {}).get("primary","").lower()
                zone = classes.get(row["class"])
                if any(w in name for w in ("restaurant","coffee","pizza","food park","café","bakery")):
                    zone = 6
                elif "bda complex" in name:
                    zone = 1
                elif "school" in name:
                    zone = 3
                if zone:
                    groups[zone].append(poly)
        self.areas = [(zone,geo.STRtree(groups[zone]),radius)
                      for zone,radius in ((6,38),(3,24),(2,24),(4,6),(1,18))]
        self.bda = geo.Point(-275.44,-139.24)

    def lookup(self, line, name="", width=0):
        if width>=9:
            return 5
        mid = line.interpolate(.5,normalized=True)
        for zone,areas,radius in self.areas:
            if len(areas.query(mid,predicate="dwithin",distance=radius)):
                return zone
        if mid.distance(self.bda)<98 or name.startswith(("27th Main","19th Main","17th Cross")):
            return 1
        return 5 if width>=7 else 0
