"""Rebuild only regional tiles whose collision geometry differs from the staged database."""
from concurrent.futures import ProcessPoolExecutor
import gzip
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

import intelligence
import regional_mesh as mesh
from regional_refresh import STAGE
from regional_source import CELLS, GRID
from mesh import ROOT


def compile_tile(args):
    key, directory = args
    # Isolate compiler output and its metadata cache until validation succeeds.
    mesh.ROOT = directory
    mesh.OUT = directory/'regions'
    mesh.CELLS = directory/'cells'
    x,y = map(int, key.split('_'))
    record = mesh.render((x, y, STAGE, b'refresh-v1'))
    if len(record['files']) != 2 or record['counts']['triangles'] <= 0:
        raise ValueError(f'Incomplete geometry in {key}')
    if not np.isfinite(record['node']['boundingVolume']['box']).all():
        raise ValueError(f'Invalid bounds in {key}')
    return record


def publish(directory):
    for name in ('obstacles','regions','mesh-cache'):
        (directory/name).mkdir()
    (directory/'heights.raw').symlink_to(CELLS.parent/'heights.raw')
    report = json.loads((STAGE/'accuracy.json').read_bytes())
    if len(report['cells']) != len(GRID):
        raise ValueError('Incomplete change manifest')
    nodes = json.loads((mesh.OUT/'tileset.json').read_bytes())['root']['children']
    counts = json.loads((mesh.OUT/'coverage.json').read_bytes())
    records = {}
    for cluster in nodes:
        for node in cluster['children']:
            key = node['content']['uri'].removesuffix('.glb')
            records[key] = dict(node=node, counts=counts[key], key=key)
    changed = []
    for key in report['cells']:
        data = json.loads((STAGE/(key+'.json')).read_bytes())
        with gzip.open(ROOT/'obstacles'/(key+'.bin')) as f:
            actual = json.load(f)
        if actual['roads'] != data['roads'] or actual['water'] != data['water']:
            raise ValueError(f'Incompatible regional cache {key}')
        if actual['buildings'] != data['buildings']:
            changed.append(key)
        else:
            records[key]['counts']['heights'] = data['heights']
    print(len(changed), 'changed cells', flush=True)
    with ProcessPoolExecutor(5) as pool:
        for record in pool.map(compile_tile, [(k,directory) for k in changed]):
            records[record['key']] = record
    origin = mesh.OUT
    try:
        mesh.OUT = directory/'regions'
        mesh.write_index([records[f'{x}_{y}'] for x,y in sorted(GRID)])
    finally:
        mesh.OUT = origin
    grid = intelligence.generate(STAGE)
    if grid[:,:,0].max() > 255:
        raise ValueError('Building density overflow')
    (directory/'intelligence.bin').write_bytes(intelligence.encode(grid))
    # The mesh compressor checks winding and round-trips all compressed buffers.
    subprocess.run(['node', 'pipeline/mesh-compress.mjs', '--regions', '--stage',
                    str(directory/'regions')], check=True)
    for name in ('obstacles','regions'):
        for path in (directory/name).iterdir():
            shutil.copyfile(path, ROOT/name/path.name)
    shutil.copyfile(directory/'intelligence.bin', ROOT/'intelligence.bin')
    shutil.copyfile(STAGE/'accuracy.json', ROOT/'accuracy.json')


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        publish(Path(tmp))
