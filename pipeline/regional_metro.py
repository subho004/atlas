"""Project a pinned OSM-derived Namma Metro snapshot for station discovery."""
from collections import Counter
from difflib import SequenceMatcher
from hashlib import sha256
import json
from math import hypot, isfinite
from pathlib import Path
import sqlite3
from urllib.request import urlopen

import shapely as geo

BASE = Path(__file__).resolve().parents[1]
CACHE = Path.home() / ".cache/atlas/regional-v1/metro-b5c5a69.geojson"
SOURCE = ("https://raw.githubusercontent.com/Vonter/bmrcl-gtfs/"
          "b5c5a690bb2a3c9a7eb836119660cfee63e16e13/geojson/export.geojson")
DIGEST = "a3c208f8a9b11e711a5ebd0d8a117b8ade6e36450fffd4eefe72b2605f7a3536"
# Only full-length operating directions, excluding short runs and construction.
ROUTES = {"Yellow": (19421927, 19421944), "Green": (1798772, 7842287),
          "Purple": (1798771, 7841331)}
LINES = {f"relation/{i}": line for line, ids in ROUTES.items() for i in ids}
TRANSIT = {"train_station", "public_transit_facility_or_service",
           "travel_and_transportation", "travel_service"}
# Matching hints from nearby transit POIs in this release. They do not
# rename OSM nodes or promote station entrances to duplicate station centres.
LOCAL_LABELS = {
    "VSWA": "Sir M. Visveshwaraya", "KGWA": "Kempegowda Majestic",
    "BRCS": "Bangalore City", "MHLI": "Mahalakshmi Layout", "KRMT": "K R Market",
}
TARGET = BASE / "public/atlas/metro-stations.json"
SUPPLEMENT = BASE / "data/metro-places.json"


def snapshot():
    if CACHE.exists():
        raw = CACHE.read_bytes()
    else:
        with urlopen(SOURCE, timeout=45) as request:
            raw = request.read(1000000)
    if sha256(raw).hexdigest() != DIGEST:
        raise ValueError("Unexpected metro snapshot")
    return json.loads(raw)["features"]


def project(coords):
    lon, lat = coords
    x, y = (lon - 77.64) * 108540, (lat - 12.915) * 110640
    if not (-22528 <= x < 16384 and -12288 <= y < 24576):
        raise ValueError("Station network outside regional bounds")
    return round(x, 2), round(y, 2)


def point(feature):
    if feature["geometry"]["type"] != "Point":
        raise ValueError("Expected a station point")
    x, y = project(feature["geometry"]["coordinates"])
    return dict(x=x, y=y, source=feature["properties"]["@id"])


def key(name):
    return "".join(c for c in name.casefold() if c.isalnum()).replace("metrostation", "")


def match(properties, record, distance):
    if record["category"] not in TRANSIT or distance > 145:
        return 0
    name = record["name"].lower()
    if "metro" not in name or any(w in name for w in ("entrance", "parking", "ticket", "bus stop")):
        return 0
    if record["id"].startswith("metro-") or record.get("status") == "permanently_closed":
        return 0
    best = 0
    labels = [properties.get(field, "") for field in ("name", "alt_name", "name:en")]
    labels.append(LOCAL_LABELS.get(properties["code"], ""))
    for label in labels:
        expected, actual = key(label), key(name)
        if len(expected) < 3 or len(actual) < 3:
            continue
        ratio = SequenceMatcher(None, expected, actual).ratio()
        if len(actual) >= 6 and actual in expected:
            ratio = max(ratio, .88)
        best = max(best, ratio)
    return best - distance / 1000 if best >= .80 else 0


def resolve(db, station, properties):
    x, y = station["x"], station["y"]
    sql = """SELECT payload FROM geo CROSS JOIN sites ON sites.n=geo.n
             WHERE minX<=? AND maxX>=? AND minY<=? AND maxY>=?"""
    best = (0, "")
    for (row,) in db.execute(sql, (x+145, x-145, y+145, y-145)):
        record = json.loads(row)
        score = match(properties, record, hypot(x-record["x"], y-record["y"]))
        if score:
            best = max(best, (score, record["id"]))
    return best[1]


def supplemental(station, properties):
    aliases = [properties.get(k) for k in ("name", "name:kn", "alt_name", "alt_name:kn")]
    return dict(id=station["placeId"], name=station["name"]+" Metro Station",
                aliases=list(dict.fromkeys(a for a in aliases if a)),
                category="train_station", subcategory="metro_station",
                x=station["x"], y=station["y"], address="", locality="Bengaluru",
                sources=["OpenStreetMap/n"+station["source"].split("/")[1]],
                status="Mapped station centre")


def generate(features, db):
    stations, routes, additions = {}, [], []
    for f in features:
        p = f["properties"]
        source = p["@id"]
        if source in LINES:
            if p.get("ref") != LINES[source] or p.get("route") != "subway":
                raise ValueError("Unexpected route")
            routes.append({"line": p["ref"], "from": p["from"], "to": p["to"],
                           "source": source, "points": list(map(project, f["geometry"]["coordinates"]))})
        if p.get("railway") != "station":
            continue
        lines = sorted({r["rel"] for r in p["@relations"] if r["rel"] in ROUTES})
        if not lines:
            continue
        code = p["code"]
        if code in stations:
            raise ValueError("Duplicate station")
        station = dict(code=code, name=p["name"], lines=lines, entrances=[], **point(f))
        station["placeId"] = resolve(db, station, p)
        if not station["placeId"]:
            station["placeId"] = "metro-"+code
            additions.append(supplemental(station, p))
        stations[code] = station
    for f in features:
        p = f["properties"]
        if p.get("railway") == "subway_entrance" and p["station_code"] in stations:
            stations[p["station_code"]]["entrances"].append(dict(ref=p.get("ref", ""), **point(f)))
    network = dict(source=SOURCE, license="https://opendatacommons.org/licenses/odbl/1-0/",
                   attribution="© OpenStreetMap contributors, Vonter/bmrcl-gtfs",
                   stations=list(stations.values()), routes=routes)
    return network, additions


def check(network):
    stations = network["stations"]
    if len(stations) != 83 or len({s["placeId"] for s in stations}) != 83:
        raise ValueError("Missing or duplicate stations")
    counts = Counter(line for s in stations for line in s["lines"])
    if counts != dict(Purple=37, Green=32, Yellow=16):
        raise ValueError("Unexpected station memberships")
    if Counter(r["source"] for r in network["routes"]) != Counter(LINES.keys()):
        raise ValueError("Incomplete metro routes")
    for route in network["routes"]:
        line = geo.LineString(route["points"])
        if not isfinite(line.length) or line.length < 17000:
            raise ValueError("Invalid metro geometry")
        for station in stations:
            if route["line"] in station["lines"]:
                if geo.Point(station["x"], station["y"]).distance(line) > 180:
                    raise ValueError("Station off route "+station["name"])
    for station in stations:
        for door in station["entrances"]:
            if hypot(door["x"]-station["x"], door["y"]-station["y"]) > 350:
                raise ValueError("Entrance off site "+station["name"])


if __name__ == "__main__":
    db = sqlite3.connect((BASE/".atlas/places.sqlite").as_uri()+"?mode=ro", uri=True)
    network, additions = generate(snapshot(), db)
    check(network)
    print(len(network["stations"]), "stations", sum(len(s["entrances"]) for s in network["stations"]),
          "entrances", len(additions), "new places")
    for path, data in ((TARGET, network), (SUPPLEMENT, additions)):
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False))
        tmp.replace(path)
