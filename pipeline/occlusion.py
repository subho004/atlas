"""Bake a metre-scale contact shade field for ground surfaces only."""
from pathlib import Path
from random import Random
import json

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt

ROOT = Path(__file__).resolve().parents[1] / "public/atlas"


def banks(rings, size=4096):
    """One pixel per metre, north at the top. Both sides share the same edge."""
    water = Image.new("L", (size, size))
    draw = ImageDraw.Draw(water)
    for ring in rings:
        draw.polygon([(size/2+x, size/2-y) for x,y in ring], fill=1)
    wet = np.asarray(water, dtype=bool)
    if not wet.any() or wet.all():
        return np.zeros(wet.shape, dtype=np.uint8)
    distance = distance_transform_edt(wet) + distance_transform_edt(~wet)
    return np.rint(255*np.clip(1-(distance-1)/6, 0, 1)).astype(np.uint8)


def field():
    mask = Image.new("L", (4096, 4096))
    draw = ImageDraw.Draw(mask)
    data = json.loads((ROOT / "data.json").read_text())
    roads = Image.new("L", mask.size)
    verge = ImageDraw.Draw(roads)
    for road in data["roads"]:
        verge.line([(2048+x, 2048-y) for x,y in road["line"]],
                   fill=255, width=max(1,round(road["width"])), joint="curve")
    lights = np.zeros(mask.size, dtype=np.float32)
    for x,y in json.loads((ROOT / "tiles/poles.json").read_text()):
        lights[round(2048-y),round(2048+x)] = 22000
    for x,y,dx,dy,depth,height in json.loads((ROOT / "tiles/fixtures.json").read_text()):
        if height==3.54:
            lights[round(2048-y),round(2048+x)] += 10500
        if depth>.21:
            draw.line([(2048+x-dx,2048-y+dy),(2048+x+dx,2048-y-dy)],fill=205,width=max(1,round(depth*2)))
    spill = np.clip(gaussian_filter(lights, 3.8), 0, 255)
    street = gaussian_filter(np.array(roads, dtype=np.float32), 1.1)
    Image.fromarray(np.stack((street, spill, banks(data["water"])), axis=2).astype(np.uint8)).resize((2048,2048)).save(
        ROOT / "street.jpg", quality=86, subsampling=0)
    sizes = bytearray()
    for x, y in json.loads((ROOT / "tiles/trees.json").read_text()):
        rng = Random(f"{x:.2f}/{y:.2f}")
        height = rng.uniform(5.2, 10)
        sizes.extend((round(height*20), round(height*rng.uniform(.26, .44)*20)))
        draw.ellipse((2046+x, 2046-y, 2050+x, 2050-y), fill=160)
    for b in data["buildings"]:
        draw.polygon([(2048+x, 2048-y) for x, y in b["ring"]], fill=255)
    values = np.array(mask, dtype=np.float32)
    shade = gaussian_filter(values, 1.15)*.62 + gaussian_filter(values, 4)*.38
    Image.fromarray((255-shade).astype(np.uint8)).resize((2048,2048)).save(ROOT / "shade.jpg", quality=87)
    (ROOT / "sizes.bin").write_bytes(sizes)


if __name__ == "__main__":
    field()
