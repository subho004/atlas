"""Fetch only the two model bands of the pinned Google Open Buildings Temporal release."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess
import time

CACHE = Path.home()/'.cache/atlas/temporal'
BASE = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/'
MANIFEST = BASE + 'manifests/3b_EPSG_32643_2023_06_30.json'
DIGEST = 'cd4f2f0bb0dd6eda9a8b8e3a8194b20cc9d84c7098a9a2d9a477283929bdb0cf'


def fetch(url, start, end):
    for retry in range(5):
        data = subprocess.run(['curl','-fsS','--max-time','100','-r',f'{start}-{end-1}',url],
                              capture_output=True)
        if data.returncode == 0 and len(data.stdout) == end-start:
            return data.stdout
        time.sleep(2**retry)
    raise ValueError((url,start,end))


def sources():
    CACHE.mkdir(exist_ok=True,parents=True)
    path = CACHE/'manifest.json'
    if not path.exists():
        raw = subprocess.check_output(['curl','-fsS',MANIFEST])
        if sha256(raw).hexdigest() != DIGEST:
            raise ValueError('Temporal manifest changed')
        path.write_bytes(raw)
    raw = path.read_bytes()
    if sha256(raw).hexdigest() != DIGEST:
        raise ValueError('Temporal manifest changed')
    doc = json.loads(raw)
    for src in doc['tilesets'][0]['sources']:
        t = src['affineTransform']
        x,y = t['translateX'],t['translateY']
        # Upper-left UTM origins for both overlapping 12.5 km grids over Atlas.
        if 740000 < x < 821000 and 1404000 < y < 1496000:
            yield (doc['uriPrefix']+src['uris'][0]).replace('gs://','https://storage.googleapis.com/'), x, y


def header(src):
    url,_,_ = src
    folder = CACHE/Path(url).stem
    folder.mkdir(exist_ok=True)
    f = folder/'header'
    if not f.exists():
        f.write_bytes(fetch(url,0,131072))
    data = f.read_bytes()
    if data[:4] != b'II*\0':
        raise ValueError(url)
    offset, = struct.unpack_from('<I', data, 4)
    fields = {}
    for i in range(struct.unpack_from('<H',data,offset)[0]):
        tag,typ,n,p = struct.unpack_from('<HHII',data,offset+2+12*i)
        if tag in (324,325):
            if typ!=4 or n!=3*49*49:
                raise ValueError((url,typ,n))
            fields[tag]=struct.unpack_from(f'<{n}I',data,p)
    return fields[324],fields[325]


def parts(src):
    offsets,sizes = header(src)
    start = offsets[2401]
    end = offsets[-1]+sizes[-1]
    if any(a+n!=b for a,n,b in zip(offsets[2401:],sizes[2401:],offsets[2402:])):
        raise ValueError('Unexpected band layout')
    for pos in range(start,end,8_000_000):
        yield src[0],pos,min(pos+8_000_000,end)


def receive(job):
    url,a,b = job
    folder = CACHE/Path(url).stem
    part = folder/str(a)
    if not part.exists() or part.stat().st_size != b-a:
        tmp = part.with_suffix('.tmp')
        tmp.write_bytes(fetch(url,a,b))
        tmp.replace(part)
    return part


def assemble(src):
    folder = CACHE/Path(src[0]).stem
    tif = folder/'bands.tif'
    if tif.exists():
        return
    tmp = folder/'bands.tmp'
    with tmp.open('wb') as out:
        out.write((folder/'header').read_bytes())
        for _,start,end in parts(src):
            data = (folder/str(start)).read_bytes()
            if len(data) != end-start:
                raise ValueError('Incomplete raster')
            out.seek(start)
            out.write(data)
    tmp.replace(tif)
    for _,start,end in parts(src):
        (folder/str(start)).unlink()


def band_hash(src):
    # Only the header and model bands are downloaded. Count values are never read.
    folder = CACHE/Path(src[0]).stem
    h = sha256()
    with (folder/'bands.tif').open('rb') as f:
        h.update(f.read(131072))
        for _, a, b in parts(src):
            f.seek(a)
            data = f.read(b-a)
            if len(data) != b-a:
                raise ValueError('Truncated raster')
            h.update(data)
    return h.hexdigest()


def verify_sources():
    pins = json.loads(Path(__file__).with_name('temporal-sources.json').read_bytes())
    if {Path(s[0]).stem for s in sources()} != set(pins):
        raise ValueError('Unexpected regional coverage')
    for src in sources():
        if band_hash(src) != pins[Path(src[0]).stem]:
            raise ValueError(f'Height data changed for {src[0]}')


if __name__=='__main__':
    tiles = sorted(sources(),key=lambda t: (t[2],t[1]))
    with ThreadPoolExecutor(12) as pool:
        jobs = [(s,[pool.submit(receive,p) for p in parts(s)]) for s in tiles
                if not (CACHE/Path(s[0]).stem/'bands.tif').exists()]
        for s,requests in jobs:
            for job in requests:
                job.result()
            assemble(s)
            print(s[1:],time.ctime(),flush=True)
    verify_sources()
