"""Stage pinned Overture geometry independently from the detailed HSR release."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import mmap
from pathlib import Path
from subprocess import CalledProcessError, check_output

import numpy as np
import pyarrow.parquet as pq
import shapely as geo

from life_sources import allowed
from prepare import WIDTHS, height
from sources import CACHE, RELEASE, download_footer, fetch, intersects, spans

ROOT = Path.home() / ".cache/atlas/regional-v1"
RAW = ROOT / "fringe"
CELLS = ROOT / "cells"
STEP = 2048
AREA = (77.64-16*STEP/108540, 12.915-12*STEP/110640,
        77.64+16*STEP/108540, 12.915+24*STEP/110640)
LAYERS = ("transportation/segment", "buildings/building",
          "base/water", "base/land_use", "base/land")


def parts_to_fetch(chunks, limit=393216):
    # Large contiguous column runs can exceed the upstream range timeout.
    merged = []
    for _,a,b in sorted(chunks,key=lambda c:c[1]):
        if merged and a-merged[-1][1]<32768:
            merged[-1][1]=b
        else:
            merged.append([a,b])
    for a,b in merged:
        for start in range(a,b,limit):
            yield start,min(start+limit,b)


def fetch_range(url,a,b):
    # Resume partial byte ranges only on timeouts from the pinned origin.
    block = b""
    for attempt in range(8):
        try:
            block += check_output(["curl","-fsS","--max-time","20","-r",f"{a+len(block)}-{b-1}",url])
            if len(block)!=b-a:
                raise ValueError("Truncated Parquet range")
            return block
        except (CalledProcessError,ValueError) as err:
            if isinstance(err,CalledProcessError) and err.returncode==28:
                block += err.output
            if len(block)>=b-a:
                block = b""
            if attempt==7:
                raise


def stage_file(path, fields, target):
    if target.exists():
        return
    chunks = list(spans(pq.ParquetFile(path).metadata,fields,AREA))
    if not chunks:
        return
    url = path.with_suffix(".url").read_text()
    if not url.startswith(f"https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/{RELEASE.split('/')[-1]}/"):
        raise ValueError("Unexpected download source")
    flags = [tuple(map(int,p.suffix[1:].split("-"))) for p in path.parent.glob(path.stem+".[0-9]*")]
    def retrieve(pair):
        a,b = pair
        if any(i<=a and b<=j for i,j in flags):
            return
        block = fetch_range(url,a,b)
        with path.open("r+b") as fd:
            fd.seek(a)
            fd.write(block)
        path.with_suffix(f".{a}-{b}").touch()
    with ThreadPoolExecutor(10 if target.name.startswith(("segment-","building-")) else 4) as pool:
        list(pool.map(retrieve,parts_to_fetch(chunks)))
    groups = sorted({i for i,_,_ in chunks})
    table = pq.ParquetFile(path).read_row_groups(groups,columns=fields)
    box = table["bbox"].combine_chunks()
    w,s,e,n = AREA
    selected = ((box.field("xmin").to_numpy()<e)&(box.field("ymin").to_numpy()<n)&
                (box.field("xmax").to_numpy()>=w)&(box.field("ymax").to_numpy()>=s))
    tmp = target.with_suffix(".partial")
    pq.write_table(table.filter(selected),tmp)
    tmp.replace(target)


def stage(layer):
    # A catalogue metadata request may fail independently of the cached byte ranges.
    for attempt in range(3):
        try:
            return stage_layer(layer)
        except CalledProcessError:
            if attempt == 2:
                raise


def stage_layer(layer):
    marker = RAW / (layer.split("/")[1]+".json")
    if marker.exists():
        saved = json.loads(marker.read_text())
        if (saved["release"]==RELEASE and saved["area"]==list(AREA)
                and all((RAW/name).is_file() for name in saved["files"])):
            return
        raise ValueError("Incompatible source cache, choose a new regional cache version")
    files = []
    collection = json.loads(fetch(f"{RELEASE}/{layer}/collection.json"))
    items = [link for link in collection["links"] if link["rel"] == "item"]
    for bounds, item in zip(collection["extent"]["spatial"]["bbox"][1:], items, strict=True):
        if not intersects(bounds, AREA):
            continue
        path = download_footer(item, RAW)
        kind = layer.split("/")[1]
        fields = ["geometry", "bbox", "class", "subtype"]
        if kind == "segment":
            fields += ["road_flags", "access_restrictions", "level_rules"]
        if kind == "building":
            fields = ["geometry","bbox","height","num_floors","id"]
        target = RAW / f"{kind}-{path.stem}.subset"
        stage_file(path,fields,target)
        if target.exists():
            files.append(target.name)
    if not files:
        raise ValueError("No intersecting partition for "+layer)
    temp = marker.with_suffix(".tmp")
    temp.write_text(json.dumps(dict(release=RELEASE,area=AREA,files=files)))
    temp.replace(marker)


def download():
    RAW.mkdir(exist_ok=True, parents=True)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(stage, LAYERS))


FIELDS = {"orchard", "farmland", "grassland", "scrub", "wetland"}
GREEN = {"park", "garden", "playground", "grass", "wood", "forest", "recreation_ground"}
EXCLUDE = {"is_abandoned", "is_under_construction", "is_tunnel"}
GRID = {(x,y) for x in range(-16,16) for y in range(-12,24)
        if x not in (-1,0) or y not in (-1,0)}


def preview_access(path, metadata, groups):
    """Supplement legacy sparse HSR geometry without writing to the district cache."""
    dest = ROOT / "preview-access.subset"
    if dest.exists():
        return pq.read_table(dest)
    fields = ["access_restrictions","level_rules","road_flags"]
    url = path.with_suffix(".url").read_text()
    parts = parts_to_fetch(spans(metadata, fields))
    def read(pair):
        a,b = pair
        block = fetch(url, f"{a}-{b-1}")
        if len(block)!=b-a:
            raise ValueError("Truncated access attributes")
        return a,b,block
    with path.open("rb") as fd, mmap.mmap(fd.fileno(),0,access=mmap.ACCESS_COPY) as buf:
        with ThreadPoolExecutor(4) as pool:
            for a,b,block in pool.map(read,parts):
                buf[a:b]=block
        attrs = pq.ParquetFile(buf).read_row_groups(groups,columns=fields)
    tmp = dest.with_suffix(".tmp")
    pq.write_table(attrs,tmp)
    tmp.replace(dest)
    return attrs


def load(preview=False,corridor=False):
    for layer in LAYERS:
        kind = layer.split("/")[1]
        legacy = preview or (corridor and kind!="segment")
        columns = ["geometry","bbox","class","subtype"]
        if kind == "building":
            columns = ["geometry","bbox","id","height","num_floors"]
        if not legacy and kind == "segment":
            columns += ["road_flags","access_restrictions","level_rules"]
        if legacy:
            paths = [p for p in CACHE.glob("*.parquet")
                     if f"type={kind}/" in p.with_suffix(".url").read_text()]
        else:
            marker = RAW / (kind+".json")
            paths = ([RAW/name for name in json.loads(marker.read_text())["files"]]
                     if marker.exists() else RAW.glob(kind+"-*.subset"))
        for path in sorted(paths):
            file = pq.ParquetFile(path)
            if legacy:
                groups = sorted({i for i,_,_ in spans(file.metadata,columns)})
                if not groups:
                    continue
                table = file.read_row_groups(groups,columns=columns)
                if kind=="segment":
                    attrs = preview_access(path,file.metadata,groups)
                    for name in attrs.column_names:
                        table = table.append_column(name,attrs[name])
            else:
                table = file.read(columns=columns)
            box = table["bbox"].combine_chunks()
            bounds = np.column_stack([(box.field(k).to_numpy().astype(float) - offset)*factor
                        for k,offset,factor in (("xmin",77.64,108540),("ymin",12.915,110640),
                                                ("xmax",77.64,108540),("ymax",12.915,110640))])
            yield kind, table.drop_columns(["bbox"]).combine_chunks(), bounds


def access(row):
    rules = row.get("access_restrictions") or []
    if row.get("level_rules") or any("is_bridge" in f["values"] for f in row.get("road_flags") or []):
        return 0
    return (int(allowed(rules,"motor","forward")) + 2*int(allowed(rules,"motor","backward"))
            + 4*int(allowed(rules,"foot")))


def transform(coords):
    return (coords-[77.64,12.915])*[108540,110640]


def clipped(rows, bounds, line):
    shapes = geo.transform(geo.from_wkb([r["geometry"] for r in rows]),transform)
    west,south,east,north = bounds
    mask = ~geo.is_valid(shapes)
    shapes[mask] = geo.make_valid(shapes[mask])
    areas = geo.area(shapes)
    shapes = geo.simplify(shapes,0.25)
    mask = ~geo.covered_by(shapes,geo.box(*bounds))
    shapes[mask] = geo.intersection(shapes[mask],geo.box(*bounds))
    parts,ids = geo.get_parts(geo.set_precision(shapes,0.01),return_index=True)
    keep = (geo.get_type_id(parts)==(1 if line else 3)) & ~geo.is_empty(parts)
    parts,ids = parts[keep],ids[keep]
    if not line:
        parts = geo.get_exterior_ring(geo.orient_polygons(parts))
    positions,index = geo.get_coordinates(parts,return_index=True)
    positions = positions.round(2).tolist()
    start = 0
    for i,end in zip(ids,np.cumsum(np.bincount(index))):
        if end <= start:
            continue
        coords = positions[start:end] if line else positions[start:end-1]
        start = end
        if line:
            if all(x==east for x,y in coords) or all(y==north for x,y in coords):
                continue
        elif len(coords)<3 or signed_area(coords)<=0:
            continue
        yield rows[i],coords,areas[i]


def signed_area(ring):
    return sum(x*v-y*u for (x,y),(u,v) in zip(ring,ring[1:]+ring[:1]))*0.5


def cell(sources, x, y):
    if (x,y) not in GRID:
        raise ValueError("Outside the regional grid or reserved for detailed HSR")
    box = (x*STEP,y*STEP,(x+1)*STEP,(y+1)*STEP)
    w,s,e,n = box
    result = dict(buildings=[],roads=[],roadAccess=[],green=[],water=[],
                  heights=dict(prior=0,levels=0,source=0))
    outer = not (-11<=x<8 and -6<=y<12)
    if outer:
        result["fields"] = []
    for kind,table,b in sources:
        mask = (b[:,0]<e+0.02)&(b[:,1]<n+0.02)&(b[:,2]>=w-0.02)&(b[:,3]>=s-0.02)
        rows = table.take(np.flatnonzero(mask)).to_pylist()
        if kind in ("land","land_use"):
            rows = [r for r in rows if (r["class"] or r["subtype"]) in (GREEN | FIELDS if outer else GREEN)]
        if kind=="segment":
            rows = [r for r in rows if r["subtype"]=="road" and
                    not any(EXCLUDE.intersection(flag["values"]) for flag in r.get("road_flags") or [])]
        if not rows:
            continue
        for row,coords,area in clipped(rows,box,kind=="segment"):
            if kind=="building" and area>=9:
                h,flag = height(row,area)
                result["buildings"].append([h,coords])
                result["heights"][flag]+=1
            elif kind=="segment":
                cls = row["class"] or "unknown"
                result["roads"].append([WIDTHS.get(cls,5),coords,cls])
                result["roadAccess"].append(access(row))
            elif kind=="water" and area>=30:
                result["water"].append(coords)
            elif kind in ("land_use","land"):
                tag = row["class"] or row["subtype"]
                if tag in FIELDS:
                    result["fields"].append([tag,coords])
                else:
                    result["green"].append(coords)
    return result


def generate(indices,preview=False,corridor=False):
    dest = ROOT / "preview" if preview else ROOT / "corridor" if corridor else CELLS
    dest.mkdir(parents=True,exist_ok=True)
    sources = list(load(preview,corridor))
    if not any(kind=="segment" for kind,_,_ in sources):
        raise ValueError("No segment extract found")
    region = None
    for x,y in sorted(indices,key=lambda p:(p[0]//4,p[1]//4)):
        block = (x//4,y//4)
        if region != block:
            region = block
            w,s = (v*4*STEP for v in block)
            local = []
            for kind,table,b in sources:
                ids = np.flatnonzero((b[:,0]<w+4*STEP+.02)&(b[:,1]<s+4*STEP+.02)&
                                     (b[:,2]>=w-.02)&(b[:,3]>=s-.02))
                if ids.size:
                    local.append((kind,table.take(ids),b[ids]))
        data = cell(local,x,y)
        out = dest / f"{x}_{y}.json"
        temp = out.with_suffix(".tmp")
        temp.write_text(json.dumps(data,separators=(",",":"),allow_nan=False))
        temp.replace(out)
        print(x,y,len(data["buildings"]),len(data["roads"]),flush=True)


if __name__=="__main__":
    cli = argparse.ArgumentParser()
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--preview",action="store_true",help="Partial HSR row groups only")
    mode.add_argument("--corridor",action="store_true",help="Regional roads, partial buildings and surfaces")
    cli.add_argument("--cell",action="append",nargs=2,type=int)
    cli.add_argument("--outskirts",action="store_true")
    args = cli.parse_args()
    if args.corridor:
        RAW.mkdir(exist_ok=True,parents=True)
        stage("transportation/segment")
    elif not args.preview:
        download()
    order = sorted(GRID,key=lambda p: ((p[0]+1)**2+(p[1]-1)**2,p))
    if args.outskirts:
        order = [(x,y) for x,y in order if not (-11<=x<8 and -6<=y<12)]
    generate(args.cell or order,args.preview,args.corridor)
