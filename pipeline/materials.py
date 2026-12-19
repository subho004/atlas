"""Encode the six local CC0 diffuse maps. Preserve scalar data maps exactly."""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "public/atlas/materials"
MAPS = ("grass_ground", "dirty_concrete", "concrete_pavers_02", "leafy_grass", "worn_asphalt",
        "bark_brown_02")


def similarity(source, candidate):
    """Mean structural similarity in non-overlapping 8 px luma blocks."""
    def blocks(image):
        values = np.asarray(image.convert("L"), dtype=np.float32)
        h, w = values.shape
        return values.reshape(h//8, 8, w//8, 8).transpose(0, 2, 1, 3).reshape(-1, 64)

    x, y = blocks(source), blocks(candidate)
    a, b = x.mean(1), y.mean(1)
    cov = ((x-a[:, None])*(y-b[:, None])).mean(1)
    luminance = (2*a*b+2.55**2)/(a*a+b*b+2.55**2)
    detail = (2*cov+7.65**2)/(x.var(1)+y.var(1)+7.65**2)
    return float(np.mean(luminance*detail))


def encode(source, target):
    with Image.open(source) as image:
        for quality in (83, 88, 93, 97):
            image.save(target, format="WEBP", method=6, quality=quality)
            with Image.open(target) as candidate:
                if candidate.size != image.size:
                    raise ValueError(source)
                score = similarity(image, candidate)
                if score >= .96:
                    print(target.name, quality, round(score,4), target.stat().st_size)
                    return
        raise ValueError(f"Insufficient detail in {target}")


if __name__ == "__main__":
    for name in MAPS:
        encode(ROOT / f"{name}.jpg", ROOT / f"{name}.webp")
