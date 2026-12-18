"""Cut the round-4 art into assets/: gobboat (the goblins' own boat), forest (the beach's end: pines, the path, the cliff's end).
    .venv/bin/python ABS/shot30_assets.py"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[4] / "tools"))
from cutout_extract import key  # noqa: E402

OUT = HERE / "assets"


def keyed(n):
    rgb, al = key(np.asarray(Image.open(HERE / "art" / f"{n}.png").convert("RGB")))
    return np.dstack([rgb, (np.clip(al, 0, 1) * 255).astype(np.uint8)])


def biggest(px):
    lab, k = ndimage.label(ndimage.binary_dilation(px[..., 3] > 100, iterations=6))
    sz = ndimage.sum(px[..., 3] > 100, lab, range(1, k + 1))
    m = lab == (np.argmax(sz) + 1)
    px = px.copy()
    px[..., 3] = np.where(m, px[..., 3], 0)
    ys, xs = np.where(px[..., 3] > 30)
    return px[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


b = biggest(keyed("gobboat"))
Image.fromarray(b, "RGBA").save(OUT / "gobboat.png")
print("gobboat", b.shape)
f = keyed("forest")
Image.fromarray(f, "RGBA").save(OUT / "forest.png")
print("forest", f.shape)
