"""CC0 hm08 shape deltas in the source mesh's coordinate frame."""
from hashlib import sha256
from io import BytesIO

import numpy as np

SHAPES = {
    "chin": "chin/chin-width-incr",
    "left": "expression/units/asian/eye-left-closure",
    "right": "expression/units/asian/eye-right-closure",
    "age": "head/head-age-incr",
    "oval": "head/head-oval",
    "round": "head/head-round",
    "square": "head/head-square",
    "cheek_l": "cheek/l-cheek-volume-incr",
    "smile": "mouth/mouth-angles-up",
    "fold": "mouth/mouth-laugh-lines-in",
    "nose": "nose/nose-nostrils-width-incr",
    "cheek_r": "cheek/r-cheek-volume-incr",
}
TARGET_SHA = "c4112560bf00cfd40b0d3f83a734692fe5fb2e8de108d1d78d2de0624ff83c4b"

# Local differences in bone shape, soft tissue and expression. None of the
# source targets change the seed, movement or activities assigned to a person.
HEADS = {
    "casual": dict(round=.26, chin=.41, nose=.43, cheek=.22, smile=.27),
    "office": dict(square=.42, chin=.37, age=.28, nose=.31, fold=.22),
    "runner": dict(oval=.17, chin=.04, cheek=.24, nose=.13, smile=.14),
    "shopper": dict(round=.47, cheek=.44, smile=.54, age=.29, fold=.23),
    "kurta": dict(oval=.14, cheek=.31, smile=.38, nose=.41, fold=.15),
    "senior": dict(square=.33, age=1., chin=.19, nose=.59, fold=.84),
    "delivery": dict(oval=.23, chin=.39, nose=.56, cheek=.24, age=.15),
    "student": dict(round=.31, cheek=.43, nose=.19, smile=.25),
}


def load_shapes(root, template):
    digest = sha256()
    shapes = {}
    for key, path in SHAPES.items():
        data = (root / (path + ".target")).read_bytes()
        digest.update(data)
        table = np.loadtxt(BytesIO(data))
        d = np.zeros_like(template)
        d[table[:,0].astype(int)] = table[:,1:]
        shapes[key] = d
    if digest.hexdigest()!=TARGET_SHA:
        raise ValueError("Unexpected hm08 targets")
    shapes["cheek"] = shapes["cheek_l"] + shapes["cheek_r"]
    return shapes


def sculpt(template, shapes, style):
    face = template.copy()
    for k, weight in HEADS[style].items():
        face += weight*shapes[k]
    return face
