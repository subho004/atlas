"""Project ESA WorldCover v200 classes onto the Atlas terrain texture."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from math import ceil, floor

from PIL import Image
import numpy as np
import rasterio
from rasterio.windows import from_bounds

from regional_source import ROOT, AREA, fetch_range, parts_to_fetch

URL = ("https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
       "ESA_WorldCover_10m_2021_v200_N12E075_Map.tif")
DIGEST = "d28930c3b9376d09ac8585cace329763c99b883aece36d804a9d9f6ac458730b"
PATH = ROOT/'cover.tif'


def download():
    if PATH.exists() and sha256(PATH.read_bytes()).hexdigest()==DIGEST:
        return
    ROOT.mkdir(exist_ok=True,parents=True)
    header=fetch_range(URL,0,196608)
    with PATH.open('wb') as file:
        file.write(header)
        file.truncate(127650362)
    # Only inspect the directory. Rasterio reads the requested window below.
    limit=Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS=36000**2
    try:
        with Image.open(PATH) as image:
            assert image.size==(36000,36000)
            width=image.tag_v2[322]
            offsets,sizes=image.tag_v2[324],image.tag_v2[325]
            step=image.width/3
            data=[]
            for row in range(floor((15-13.37)*step/width),ceil((15-12.68)*step/width)):
                for col in range(floor((77.32-75)*step/width),ceil((77.96-75)*step/width)):
                    i=row*ceil(image.width/width)+col
                    data.append((i,offsets[i],offsets[i]+sizes[i]))
    finally:
        Image.MAX_IMAGE_PIXELS=limit

    def get(part):
        a,b=part
        block=fetch_range(URL,a,b)
        with PATH.open('r+b') as file:
            file.seek(a)
            file.write(block)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(get,parts_to_fetch(data)))
    if sha256(PATH.read_bytes()).hexdigest()!=DIGEST:
        raise ValueError("Unexpected WorldCover subset")


def render():
    download()
    with rasterio.open(PATH) as source:
        assert source.crs.to_epsg()==4326
        field=source.read(1,window=from_bounds(*AREA,transform=source.transform),
                          out_shape=(8192,8192))
    # Subpixel vegetation mix only. Mapped water and built geometry take priority.
    weight=np.zeros(256,dtype=np.uint8)
    weight[[10,20,30,40,90,95,100]]=[255,178,150,112,196,245,110]
    texture=Image.fromarray(weight[field]).resize((2048,2048),Image.Resampling.BOX)
    texture.save("public/atlas/regional-cover.webp",quality=88,method=6)


if __name__=="__main__":
    render()
