"""Regrid historical indicators into Atlas 128 m display cells, south first."""
import gzip
from hashlib import sha256
import numpy as np
import rasterio
from rasterio.windows import from_bounds

from intelligence import ATLAS, SHAPE
from regional_cover import PATH, download
from regional_source import ROOT, AREA

POP = ROOT/'ind_ppp_2020_1km_Aggregated.tif'
DIGEST = '9d92ea28c4eb7b9e30ab944f8594a5db032ace83c598312083498bd146379fcc'


def indicators():
    download()
    if sha256(POP.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('Unexpected WorldPop release')
    rows,cols = SHAPE[:2]
    with rasterio.open(PATH) as source:
        # Equal sampling, 16 x 16 per display cell. Class 10 is tree cover.
        field=source.read(1,window=from_bounds(*AREA,transform=source.transform),
                          out_shape=(rows*16,cols*16))
        if np.any(field==0):
            raise ValueError('Missing WorldCover tile')
        trees=(field==10).reshape(rows,16,cols,16).mean((1,3))
    with rasterio.open(POP) as source:
        assert source.crs.to_epsg()==4326
        west,south,east,north=AREA
        lon=west+(np.arange(cols)+.5)*(east-west)/cols
        lat=north-(np.arange(rows)+.5)*(north-south)/rows
        t=source.transform
        assert t.a>0 and t.e<0 and t.b==t.d==0
        x=np.floor((lon-t.c)/t.a).astype(int)
        y=np.floor((lat-t.f)/t.e).astype(int)
        raw=source.read(1,window=((y.min(),y.max()+1),(x.min(),x.max()+1)),masked=True)
        counts=raw[np.ix_(y-y.min(),x-x.min())]
        # Spherical area of each geographic source pixel in square kilometres.
        edge=np.radians(t.f+t.e*y)
        area=6371.0088**2*np.radians(t.a)*(np.sin(edge)-np.sin(edge+np.radians(t.e)))
        density=np.rint(counts/area[:,None]/10)
        if not np.isfinite(density).all() or density.min()<0 or density.max()>=65535:
            raise ValueError('Population outside unsigned encoding')
        print('Density in tens range',density.min(),density.max(),'missing',np.ma.count_masked(density))
    return np.rint(trees[::-1]*100).astype('u1').tobytes()+density[::-1].filled(65535).astype('<u2').tobytes()


if __name__=='__main__':
    (ATLAS/'indicators.bin').write_bytes(gzip.compress(indicators(),mtime=0))
