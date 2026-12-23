"""A compact height and surface field for approximate reflected views."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import maximum_filter

from mesh_city import elevation

ROOT = Path(__file__).resolve().parents[1] / 'public/atlas'


def skyline(data, trunks, sizes, size=2048):
    """Two metres per pixel. Pack roof altitude, surface category and shade."""
    assert len(sizes)==len(trunks)*2
    z=elevation(data["ground"])
    image=Image.new("RGB",(size,size))
    draw=ImageDraw.Draw(image)

    def uv(x,y):
        return (size+x)/2, (size-y)/2

    def code(h):
        return min(255,max(0,round((h+32)*2)))

    for i,(x,y) in enumerate(trunks):
        a,b=uv(x,y)
        r=sizes[2*i+1]/40
        top=code(z(x,y)+sizes[2*i]/20)
        draw.ellipse((a-r,b-r,a+r,b+r),fill=(top,96,115+i%61))

    for item in sorted(data["buildings"], key=lambda b:b["height"]):
        ring=item["ring"]
        h=max(z(x,y) for x,y in ring)+item["height"]
        tint=125+sum(item["id"].encode())%106
        draw.polygon([uv(x,y) for x,y in ring],fill=(code(h),255,tint))

    # The red channel is an upper bound over neighbouring samples. Linear
    # filtering of the other channels provides fractional coverage at edges.
    values=np.array(image)
    values[:,:,0]=maximum_filter(values[:,:,0],size=3)
    return Image.fromarray(values)


if __name__=="__main__":
    data=json.loads((ROOT/'data.json').read_text())
    trees=json.loads((ROOT/'tiles/trees.json').read_text())
    skyline(data,trees,(ROOT/'sizes.bin').read_bytes()).save(ROOT/'skyline.webp',lossless=True,exact=True,quality=100,method=6)
