"""Apply OSM height evidence before the older satellite fallback in the detailed core."""
import argparse
from collections import Counter
import json
from pathlib import Path

from building_updates import candidates, update, write
from prepare import OUTPUT, database
from roof_estimates import refine


def refresh(folder, crop):
    groups, sources = candidates(folder)
    data = database()
    buildings = data["buildings"]
    edits = update(buildings, groups['hsr'])
    refine(buildings, crop)
    counts = Counter(b['flag'] for b in buildings)
    if not counts['satellite']:
        raise ValueError('No usable height samples')
    summary = dict(checked=len(buildings), added=0, updated=len(edits),
                   satellite=counts['satellite'])
    write(OUTPUT, data)
    write(OUTPUT.with_name('accuracy.json'), dict(
        sourceDate='2026-12-16', osmDate=min(s['timestamp'][:10] for s in sources.values()),
        sources=sources, hsr=summary, cells={}, changes={'hsr': edits}))
    print(counts, edits, flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('folder', type=Path)
    cli.add_argument('crop', type=Path)
    args = cli.parse_args()
    refresh(args.folder, args.crop)
