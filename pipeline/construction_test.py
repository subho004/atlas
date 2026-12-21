"""Clearance checks against the currently packaged HSR district."""
import json
from pathlib import Path
import unittest
import shapely as geo

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'atlas'

class SiteTest(unittest.TestCase):
    def test_clearance(self):
        data = json.loads((ROOT / 'data.json').read_text())
        obstacles = [geo.Polygon(b['ring']) for b in data['buildings']]
        obstacles += [geo.Polygon(r) for k in ('parks','water') for r in data[k]]
        for layer in ('trees','poles','fixtures'):
            for x,y,*dims in json.loads((ROOT / 'tiles' / (layer+'.json')).read_text()):
                obstacles.append(geo.Point(x,y).buffer(max(dims[2:3] or [.4])))
        roads = [geo.LineString(r['line']).buffer(r['width']/2) for r in data['roads']]
        index = geo.STRtree(obstacles+roads)
        for site in json.loads(Path(__file__).with_name('construction-sites.json').read_text()):
            x,y,z=site['x'],site['y'],site['z']
            pad = geo.box(x-20,y,x+20,y+34).union(geo.box(x+9,y-2.7,x+15,y))
            self.assertFalse(len(index.query(pad,predicate='intersects')))
            self.assertLess(min(r.distance(geo.Point(x+12,y)) for r in roads),6)
            g=data['ground']
            for u in range(x-20,x+21):
                for v in range(y,y+35):
                    i,j=u//32+64,v//32+64
                    a,b=u%32/32,v%32/32
                    floor=g[j][i]*(1-max(a,b))+g[j+1][i+1]*min(a,b)+g[j+(b>=a)][i+(a>b)]*abs(a-b)
                    self.assertTrue(0<=z-floor<.60)
