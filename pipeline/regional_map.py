"""Rasterize the same source layers as the Fly map. All positions are ENU."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw
from regional_source import CELLS, GRID
from regional_terrain import WEST,NORTH,EAST,SOUTH
from mesh import ROOT

SCALE = 12

def draw_map(source):
    image = Image.new("RGB",((EAST-WEST)//SCALE,(NORTH-SOUTH)//SCALE),"#182328")
    brush=ImageDraw.Draw(image)
    def path(points):
        return [((x-WEST)/SCALE,(NORTH-y)/SCALE) for x,y in points]
    def draw(green,water,roads):
        for ring in green:
            brush.polygon(path(ring),fill="#2e5045")
        for ring in water:
            brush.polygon(path(ring),fill="#326485")
        for width,line,*_ in sorted(roads,key=lambda row:row[0]):
            if width>=5:
                brush.line(path(line),fill="#adbbc4" if width>=9 else "#647580" if width>=7 else "#35434d",
                           width=3 if width>=9 else 2 if width>=7 else 1)
    for i,j in sorted(GRID):
        cell=json.loads((source/f'{i}_{j}.json').read_bytes())
        for kind,ring in cell.get('fields',[]):
            brush.polygon(path(ring),fill="#374433" if kind=="farmland" else "#344b3f")
        draw(cell['green'],cell['water'],cell['roads'])
    data=json.loads((ROOT/'data.json').read_bytes())
    draw(data['parks'],data['water'],[(r['width'],r['line']) for r in data['roads']])
    image.save(ROOT/'regional-map.webp',lossless=True,exact=True,quality=100,method=6)

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--source',type=Path,default=CELLS)
    draw_map(cli.parse_args().source)
