"""Build a directed passenger-auto network from the staged regional road release."""
from array import array
import gzip
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components

from prepare import WIDTHS
from regional_routes import MOTOR
from regional_auto_source import records
from regional_auto_clearance import clearance

OUTPUT = Path(__file__).resolve().parents[1] / "public/atlas/auto-roads.bin"


def graph(records):
    # Join only matching connector IDs in the uncropped source. An interior
    # bend retains a private vertex even if another road passes through it.
    junctions = {}
    positions, sources, targets, widths = array("i"), array("I"), array("I"), bytearray()

    def point(p, endpoint):
        index = len(positions) // 2
        xy = tuple(round(n * 100) for n in p)
        if endpoint is not None and junctions.setdefault(endpoint, index) != index:
            found = junctions[endpoint]
            if tuple(positions[found*2:found*2+2]) != xy:
                raise ValueError("Connector coordinate mismatch")
            return found
        positions.extend(xy)
        return index

    for ends, path, kind, mask in records:
        if kind not in MOTOR or kind == "motorway" or not mask & 3 or len(path) < 2:
            continue
        width = round(WIDTHS.get(kind, 5) * 10)
        a = point(path[0], ends[0])
        for i, p in enumerate(path[1:], 1):
            b = point(p, ends[1] if i == len(path) - 1 else None)
            if a != b:
                for flag, start, end in ((1, a, b), (2, b, a)):
                    if mask & flag:
                        sources.append(start)
                        targets.append(end)
                        widths.append(width)
            a = b
    xy = np.frombuffer(positions, dtype=np.int32).reshape(-1, 2)
    return xy, np.asarray(sources), np.asarray(targets), np.frombuffer(widths, np.uint8)


def clear_graph(xy, sources, targets, widths, measure=clearance):
    size = len(xy)
    pairs, inv = np.unique(np.minimum(sources, targets).astype(np.int64)*size +
                           np.maximum(sources, targets), return_inverse=True)
    margin = measure(xy, pairs//size, pairs%size)[inv]
    shift = np.where(widths >= 80, 1.47, np.where(widths >= 56, 1.10, .85))
    narrowed = np.where(margin >= .85+shift, widths, np.where(margin >= 1.30, 45, 30))
    keep = (margin >= .85) & np.any(xy[sources] != xy[targets], axis=1)
    return xy, sources[keep], targets[keep], narrowed[keep]


def pack(records, physical=False):
    raw = encode(*graph(records))
    if not physical:
        return raw
    return encode(*clear_graph(*decode(raw)))


def decode(raw):
    _, count, n = np.frombuffer(raw, "<u4", 3).tolist()
    xy = np.frombuffer(raw, "<i4", count*2, 12).reshape(-1, 2).copy()
    offsets = np.frombuffer(raw, "<u4", count+1, 12+8*count)
    links = np.frombuffer(raw, "<u4", n, 16+12*count)
    sources = np.repeat(np.arange(count), np.diff(offsets))
    return xy, sources, links & 0xffffff, links >> 24


def encode(xy, sources, targets, widths):
    size = len(xy)
    network = csr_matrix((np.ones(len(widths), np.uint8), (sources, targets)), shape=(size, size))
    _, labels = connected_components(network, directed=True, connection="strong")
    keep = labels == np.bincount(labels).argmax()
    retained = keep[sources] & keep[targets]
    index = np.cumsum(keep) - 1
    start, end = index[sources[retained]], index[targets[retained]]
    lanes = widths[retained].astype(np.int64)
    order = np.argsort(start, kind="stable")
    coords = xy[keep]
    count = len(coords)
    if not (1 < count < 2**24) or np.any(np.abs(coords) > 5_000_000):
        raise ValueError("Invalid auto graph bounds")
    offsets = np.r_[0, np.cumsum(np.bincount(start, minlength=count))]
    if np.any(np.diff(offsets) < 1) or np.any(start == end):
        raise ValueError("Invalid adjacency in connected graph")
    header = np.asarray([0x41555431, count, len(order)], "<u4")
    edges = end[order] | (lanes[order] << 24)
    return b"".join((header.tobytes(), coords.astype("<i4").tobytes(),
                     offsets.astype("<u4").tobytes(), edges.astype("<u4").tobytes()))


if __name__ == "__main__":
    raw = pack(records(), physical=True)
    payload = gzip.compress(raw, compresslevel=6, mtime=0)
    if len(payload) >= 25 * 1024**2:
        raise ValueError("Auto release exceeds static asset limit")
    print("vertices and arcs", np.frombuffer(raw, "<u4", count=3)[1:], "bytes", len(raw), len(payload))
    OUTPUT.write_bytes(payload)
