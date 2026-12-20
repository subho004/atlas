"""Export the complete HSR stop exclusion set from the same layout as near tiles."""
import json
from math import hypot

from amenities import Layout
from mesh import ROOT

TARGET = ROOT.parents[1]/"src/features/atlas/engine/living/painted-crossings.json"


def crossings():
    # Layout.place checks trees and poles for sign posts. Stripe placement
    # depends only on roads and water. Keep even disconnected paint.
    scene = Layout(json.loads((ROOT/"data.json").read_text()), [], [])
    scene.crossings()
    records = []
    for cell in scene.cells.values():
        for name, (x, y), (u, v), width, _ in cell:
            if name != "crossing":
                continue
            if not (max(abs(x), abs(y)) < 2045 and 5.6 <= width <= 12
                    and abs(hypot(u, v)-1) < 1e-6):
                raise ValueError("Crossing outside indexed bounds")
            records.append([round(x*100), round(y*100), round(u*10000),
                            round(v*10000), round(width*10)])
    if not records or len(records) != scene.counts["crossing"]:
        raise ValueError("Incomplete paint index")
    return sorted(records)


if __name__ == "__main__":
    rows = crossings()
    TARGET.write_text("[\n  " + ",\n  ".join(map(json.dumps, rows)) + "\n]\n")
    print(len(rows), "painted crossings")
