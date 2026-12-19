"""Named map geometry in Atlas ENU, including features omitted from legacy labels."""
from collections import defaultdict
from hashlib import blake2b
import json

import shapely as geo

from discovery_resolve import key, labels
from prepare import OUTPUT, rows


def footprints():
    """Only IDs in the shipped district may be used for a scene highlight."""
    buildings = json.loads(OUTPUT.read_text(encoding="utf-8"))["buildings"]
    ids = [b["id"] for b in buildings]
    tree = geo.STRtree([geo.Polygon(b["ring"]) for b in buildings])

    def containing(x, y):
        if max(abs(x), abs(y)) <= 2048:
            hits = tree.query(geo.Point(x, y), predicate="within")
            if len(hits) == 1:
                return ids[hits[0]]
        return None
    return containing


def road_groups(lines):
    """Connected components of one name, respecting gaps between namesakes."""
    ends = [geo.Point(line.coords[i]) for line in lines for i in (0, -1)]
    index = geo.STRtree(ends)
    seen = set()
    for start in range(len(lines)):
        if start in seen:
            continue
        component = [start]
        seen.add(start)
        for i in component:
            # Clipped endpoints can be a centimetre apart after quantisation.
            for end in ends[2*i:2*i+2]:
                for j in index.query(end, predicate="dwithin", distance=.03):
                    part = int(j) // 2
                    if part not in seen:
                        component.append(part)
                        seen.add(part)
        yield sorted(component)


def fingerprint(data):
    return blake2b(data, digest_size=12).hexdigest()


def provenance(layer, raw, shape, name):
    # The pinned non-building subsets omitted upstream IDs. Label these
    # fingerprints explicitly to distinguish them from Overture GERS IDs.
    uid = raw.get("id") or "geometry-" + fingerprint(shape.wkb + name.encode())
    refs = [f"{layer}/{uid}"]
    for source in raw.get("sources") or ():
        if source.get("record_id"):
            refs.append(source["dataset"] + "/" + source["record_id"])
    return uid, refs


def feature(layer, raw, shape, names):
    uid, refs = provenance(layer, raw, shape, names[0])
    point = shape.representative_point()
    kind = raw.get("class") or raw.get("subtype")
    record = dict(id=uid, name=names[0], aliases=sorted(names[1:]),
                  x=round(point.x, 2), y=round(point.y, 2), sources=refs,
                  locality="Bengaluru", address="", category=layer, _shape=shape)
    if layer == "building":
        record["building"] = uid
    if kind and kind != layer:
        record["subcategory"] = kind
    times = [s["update_time"][:10] for s in raw.get("sources") or [] if s.get("update_time")]
    if times:
        record["updated"] = max(times)
    return record


def roads():
    namesakes = defaultdict(list)
    for raw, shape in rows("segment"):
        names = labels(raw.get("names"))
        if raw["subtype"] != "road" or shape.geom_type != "LineString" or not names:
            continue
        namesakes[key(names[0])].append(feature("segment", raw, shape, names))
    for group in namesakes.values():
        lines = [p.pop("_shape") for p in group]
        for members in road_groups(lines):
            # Snap the target to a mapped segment near the component centroid.
            centre = geo.MultiLineString([lines[i] for i in members]).centroid
            chosen = min(members, key=lambda i: (centre.distance(lines[i]), group[i]["id"]))
            point = lines[chosen].interpolate(lines[chosen].project(centre))
            record = group[chosen]
            refs = sorted({s for i in members for s in group[i]["sources"]})
            forms = {s for i in members for s in [group[i]["name"], *group[i]["aliases"]]}
            yield dict(record, category="road", sources=refs, x=round(point.x, 2),
                       y=round(point.y, 2), aliases=sorted(forms - {record["name"]}),
                       id="road-" + fingerprint("\n".join(refs).encode()))


def district():
    seen = set()
    for layer in ("building", "land_use", "land", "water"):
        for raw, shape in rows(layer):
            names = labels(raw.get("names"))
            if shape.geom_type != "Polygon" or not names:
                continue
            if layer == "building" and shape.area < 9:
                continue
            if layer == "water" and shape.area <= 30:
                continue
            item = feature(layer, raw, shape, names)
            if item["id"] not in seen:
                seen.add(item["id"])
                yield item
    yield from roads()
