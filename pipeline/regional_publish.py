"""Rebuild only regional tiles whose collision geometry differs from the staged database."""
from concurrent.futures import ProcessPoolExecutor
from base64 import b64decode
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
from regional_estimates import OUTPUT, protected
from regional_source import CELLS, GRID
from mesh import ROOT


def compile_tile(args):
    key, directory, source = args
    # Isolate compiler output and its metadata cache until validation succeeds.
    mesh.ROOT = directory
    mesh.OUT = directory/'regions'
    mesh.CELLS = directory/'cells'
    x,y = map(int, key.split('_'))
    record = mesh.render((x, y, source, b'refresh-v1'))
    if len(record['files']) != 2 or record['counts']['triangles'] <= 0:
        raise ValueError(f'Incomplete geometry in {key}')
    if not np.isfinite(record['node']['boundingVolume']['box']).all():
        raise ValueError(f'Invalid bounds in {key}')
    return record


def initialize(directory):
    for name in ('obstacles','regions','mesh-cache'):
        (directory/name).mkdir()
    (directory/'heights.raw').symlink_to(CELLS.parent/'heights.raw')


def validate_model(key, report, data, original):
    """Reject stale index masks and geometry drift before any release files change."""
    before = [[height, ring] for height, ring in original['buildings']]
    after = data['buildings']
    row = report['cells'][key]
    size = len(before)
    if len(after) != size or size != row['checked'] + row['added']:
        raise ValueError(f'Footprint inventory changed in {key}')
    mask = b64decode(report['satelliteMasks'].get(key,''), validate=True)
    if mask and len(mask) != (size+7)//8:
        raise ValueError(f'Invalid satellite mask length in {key}')
    indices = np.flatnonzero(np.unpackbits(np.frombuffer(mask, dtype='uint8'),bitorder='little'))
    if len(indices) != row['satellite'] or (len(indices) and indices[-1] >= size):
        raise ValueError(f'Invalid satellite mask in {key}')
    if protected(report,key).intersection(indices):
        raise ValueError(f'Satellite estimate overrides tagged measurement in {key}')
    expected = dict(original['heights'], satellite=len(indices))
    expected['prior'] -= len(indices)
    if expected != data['heights']:
        raise ValueError(f'Inconsistent heights in {key}')
    changed = 0
    for i in indices:
        h = after[i][0]
        if not 3 <= h <= 150 or h * 2 != int(h * 2):
            raise ValueError(f'Invalid estimate in {key}')
        changed += int(before[i][0] != h)
        before[i][0] = h
    if dict(original, buildings=before, heights=expected) != data or changed != row['changed']:
        raise ValueError(f'Unexpected geometry or attribute changes in {key}')


def publish(directory, source):
    report = json.loads((source/'accuracy.json').read_bytes())
    baseline = json.loads((STAGE/'accuracy.json').read_bytes())
    if any(report[k] != baseline[k] for k in ('sources','origins','changes','hsr')):
        raise ValueError('Reconcile the current OSM release before publishing')
    if set(report['cells']) != {f'{x}_{y}' for x,y in GRID}:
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
        data = json.loads((source/(key+'.json')).read_bytes())
        validate_model(key, report, data, json.loads((STAGE/(key+'.json')).read_bytes()))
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
        for record in pool.map(compile_tile, [(k,directory,source) for k in changed]):
            records[record['key']] = record
    origin = mesh.OUT
    try:
        mesh.OUT = directory/'regions'
        mesh.write_index([records[f'{x}_{y}'] for x,y in sorted(GRID)])
    finally:
        mesh.OUT = origin
    grid = intelligence.generate(source)
    if grid[:,:,0].max() > 255:
        raise ValueError('Building density overflow')
    (directory/'intelligence.bin').write_bytes(intelligence.encode(grid))
    # The mesh compressor checks winding and round-trips all compressed buffers.
    subprocess.run(['node', 'pipeline/mesh-compress.mjs', '--regions', '--stage',
                    str(directory/'regions')], check=True)
    for key in changed:
        obstacle = directory/'obstacles'/(key+'.bin')
        with gzip.open(obstacle) as f:
            compiled = json.load(f)
        staged = json.loads((source/(key+'.json')).read_bytes())
        if compiled['buildings'] != staged['buildings'] or records[key]['counts']['heights'] != staged['heights']:
            raise ValueError(f'Stale geometry for {key}')
    for key in changed:
        shutil.copyfile(directory/'obstacles'/(key+'.bin'), ROOT/'obstacles'/(key+'.bin'))
        for name in records[key]['files']:
            shutil.copyfile(directory/'regions'/name, ROOT/'regions'/name)
    for name in ('coverage.json','tileset.json','atlas-*.png'):
        for path in (directory/'regions').glob(name):
            shutil.copyfile(path, ROOT/'regions'/path.name)
    shutil.copyfile(directory/'intelligence.bin', ROOT/'intelligence.bin')
    shutil.copyfile(source/'accuracy.json', ROOT/'accuracy.json')


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        initialize(Path(tmp))
        publish(Path(tmp), OUTPUT)
