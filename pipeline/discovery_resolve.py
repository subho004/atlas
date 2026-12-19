"""Resolve likely duplicates, preserving separate numbered and co-located branches."""
from collections import defaultdict
from difflib import SequenceMatcher
from math import floor, hypot
import re
import unicodedata

# A contact can also appear in the source's freeform address or display name.
CONTACT = re.compile(
    r"https?://\S+|[\w.+-]+@[\w.-]+\.\w+|(?:ph(?:one)?\s*no|mob(?:ile)?)[:. -]*\d{10,}"
    r"|(?<!\d)(?:(?:\+?91|0)[ .-]*)?[6-9](?:[ .-]*\d){9}(?!\d)", re.I)
ADDRESS_WORD = re.compile(r"\b(rd|st|blr|bangalore|no)\b[.]?", re.I)
ADDRESS_ALIAS = {"rd": "road", "st": "street", "blr": "bengaluru",
                 "bangalore": "bengaluru", "no": ""}


def clean(value):
    return " ".join(CONTACT.sub(" ", value or "").split()).strip(", ")


def key(label):
    text = unicodedata.normalize("NFKC", label).casefold()
    return "".join(c for c in text if c.isalnum() or unicodedata.category(c).startswith("M"))


def address_key(address):
    return key(ADDRESS_WORD.sub(lambda m: ADDRESS_ALIAS[m[1].lower()], address))


def labels(names):
    """Flatten Overture's common (including Kannada) and alternate forms."""
    if not names:
        return []
    values = [names.get("primary")]
    values.extend(value for _, value in names.get("common") or [])
    values.extend(rule.get("value") for rule in names.get("rules") or [])
    return list(dict.fromkeys(s for s in map(clean, values) if s))


def equivalent(a, b):
    """Name and distance alone are insufficient, even in the same mall."""
    if a["category"] != b["category"] or a.get("status") != b.get("status"):
        return False
    if any(a.get(k) and b.get(k) and a[k] != b[k]
           for k in ("postcode", "building")):
        return False
    if hypot(a["x"] - b["x"], a["y"] - b["y"]) > 20:
        return False
    contact = bool(a["_phones"] and b["_phones"] and a["_phones"] & b["_phones"])
    name, other = key(a["name"]), key(b["name"])
    if not name or (name != other and not contact):
        return False
    if re.findall(r"\d+", a["name"]) != re.findall(r"\d+", b["name"]):
        return False
    if name != other and SequenceMatcher(None, name, other).ratio() < .92:
        return False
    left, right = address_key(a["address"]), address_key(b["address"])
    if left and right:
        # Removing punctuation alone would make plot 15/15 equal to 1515.
        if left != right or re.findall(r"\d+", a["address"]) != re.findall(r"\d+", b["address"]):
            return False
    # Suppliers sometimes reclassify a POI. Their IDs also span branches,
    # so only override the subtype veto for a confirmed site and address.
    if name == other and left and left == right and a["x"] == b["x"] and a["y"] == b["y"]:
        if any(not ref.startswith("place/") and ref in b.get("sources", ())
               for ref in a.get("sources", ())):
            return True
    if a.get("subcategory") and b.get("subcategory") and a["subcategory"] != b["subcategory"]:
        return False
    precise = left and left == right and len(left) >= 8 and any(c.isdigit() for c in left)
    return bool((name == other and contact) or (precise and (name == other or contact)))


def combine(target, other):
    """Do not chain geometry or phone proximity through a cluster."""
    aliases = [*target["aliases"], other["name"], *other["aliases"]]
    target["aliases"] = sorted(set(aliases) - {target["name"]})
    target["sources"] = list(dict.fromkeys(target["sources"] + other["sources"]))
    # The most precise known mapped type wins over a generic POI or heritage
    # label on an apartment complex, and over a park marker inside a lake.
    if target["category"] == "place" or other["category"] == "water" or (
            target["category"] == "historic_site"
            and other.get("subcategory") in {"residential", "apartments", "commercial"}):
        target["category"] = other["category"]
        target.pop("subcategory", None)
    # A footprint association is valid only at the retained point's coordinates.
    for field in ("address", "locality", "postcode", "subcategory", "updated"):
        if not target.get(field) and other.get(field):
            target[field] = other[field]
    if target.get("subcategory") == target["category"]:
        del target["subcategory"]


def businesses(records):
    # Strongest evidence first. Each candidate probes at most nine 20 m cells.
    grid = defaultdict(list)
    records.sort(key=lambda r: (-r["confidence"], r["id"]))
    for row in records:
        x, y = floor(row["x"] / 20), floor(row["y"] / 20)
        matches = [b for i in range(x - 1, x + 2) for j in range(y - 1, y + 2)
                   for b in grid.get((i, j), ()) if equivalent(row, b)]
        if len(matches) == 1:
            combine(matches[0], row)
        else:
            grid[x, y].append(row)
            yield row


def compatible(point, area):
    """Same-name facilities on a campus can represent different destinations."""
    kind = point["category"]
    physical = area.get("subcategory")
    if area.get("building") and point.get("building") != area["building"]:
        return False
    if kind in {"parking", "atm", "bus_stop", "parking_garage"}:
        return physical == kind
    if area["category"] == "water":
        return kind in {"water", "park", "lake", "place", physical}
    if physical in {"park", "garden"}:
        return kind in {"park", "garden", "place", "land_use"}
    return True


def reconcile(points, mapped):
    """A same-name polygon must contain exactly one corresponding site."""
    from shapely import Point
    local = defaultdict(list)
    for row in points:
        if max(abs(row["x"]), abs(row["y"])) <= 2048:
            local[key(row["name"])].append(row)
    for row in mapped:
        shape = row.pop("_shape", None)
        if shape is None:
            points.append(row)
            continue
        name = key(row["name"])
        matches = [p for p in local[name]
                   if compatible(p, row) and shape.covers(Point(p["x"], p["y"]))]
        if name and len(matches) == 1:
            combine(matches[0], row)
        else:
            points.append(row)
            local[name].append(row)
    return points
