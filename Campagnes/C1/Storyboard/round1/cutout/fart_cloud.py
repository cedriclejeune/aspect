"""Shot 01's fart cloud: the first dust cloud of art/fx.png (with its little puffs), keyed and tinted a sickly
yellow-green, to assets/fart-cloud.png.

    .venv/bin/python Campagnes/C1/Storyboard/round1/cutout/fart_cloud.py
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[4] / "tools"))
from cutout_extract import key  # noqa: E402

BOX = (520, 420, 950, 710)        # fx.png px: the first cloud and its puffs
TINT = (0.84, 0.92, 0.52)         # per channel, on the grey level: yellow-green


def main():
    im = np.asarray(Image.open(HERE / "art" / "fx.png").convert("RGB").crop(BOX))
    rgb, al = key(im)
    lum = rgb.astype(np.float32).mean(2, keepdims=True)
    out = np.clip(lum * np.array(TINT) + np.array((18, 22, 0)) * (lum / 255), 0, 255)
    a = (al * 255).astype(np.uint8)
    ys, xs = np.where(a > 10)
    rgba = np.dstack([out.astype(np.uint8), a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    Image.fromarray(rgba, "RGBA").save(HERE / "assets" / "fart-cloud.png")
    print("fart cloud", rgba.shape[1], "x", rgba.shape[0])


if __name__ == "__main__":
    main()
