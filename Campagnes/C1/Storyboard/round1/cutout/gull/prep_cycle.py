"""Cut the drawn flight cycle into aligned frames.

    .venv/bin/python Campagnes/C1/Storyboard/round1/cutout/gull/prep_cycle.py

art/gull-cycle.png (Qwen sheet: 9 drawings, 5 + 4, on green) and art/gull-rising.png (one in-between redrawn
afterwards: wings rising, bent at the wrist) -> frames/flap-01..08.png, frames/glide.png, frames/frames.json.
Every drawing is aligned on its beak (the centroid of the orange in the front of the bird) and scaled so the
beaks match, then all are cropped to one shared box, so swapping them never jumps.
frames.json: the shared size, the body centre (pixels from the top-left, where the sprite pivots) and the body
length beak to tail in pixels (what make_gull's SIZE stands for).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
sys.path.insert(0, str(ROOT / "tools"))
from cutout_extract import key  # noqa: E402

OUT = HERE / "frames"
# sheet pieces in reading order: 1 up, 2 sweeping down, 3 down, 4 bottom, 5 bottom (dup), 6 half up, 7 nearly up,
# 8 up, 9 glide. The cycle uses the redrawn rising pose ("R") between the bottom and the half-up drawing.
CYCLE = [1, 2, 3, 4, "R", 6, 7, 8]
GLIDE = 9
SCALE = 0.75  # the saved frames' scale


def pieces(path, min_area=20000):
    rgb, alpha = key(np.asarray(Image.open(path).convert("RGB")))
    solid = ndimage.binary_closing(alpha > 0.5, iterations=6)
    labels, n = ndimage.label(solid)
    found = []
    for i, sl in enumerate(ndimage.find_objects(labels), 1):
        if (labels[sl] == i).sum() >= min_area:
            m = ndimage.binary_dilation(labels[sl] == i, iterations=2)
            found.append((sl, np.dstack([rgb[sl], (alpha[sl] * m * 255).astype(np.uint8)])))
    h = rgb.shape[0]
    found.sort(key=lambda p: ((p[0][0].start + p[0][0].stop) // 2 // (h // 4), p[0][1].start))
    return [a for _, a in found]


def beak(a):
    r, g, b, al = (a[..., i].astype(int) for i in range(4))
    org = (al > 200) & (r > 170) & (g > 110) & (g < 200) & (b < 110) & (r - b > 90)
    org[:, : int(a.shape[1] * 0.6)] = False  # the beak, not the feet
    ys, xs = np.where(org)
    return xs.mean(), ys.mean(), xs.max() - xs.min()


def main():
    OUT.mkdir(exist_ok=True)
    sheet = pieces(HERE / "art" / "gull-cycle.png")
    rising = pieces(HERE / "art" / "gull-rising.png")
    assert len(sheet) == 9 and len(rising) == 1, (len(sheet), len(rising))
    src = {i + 1: a for i, a in enumerate(sheet)}
    src["R"] = rising[0]
    ref_w = np.median([beak(src[k])[2] for k in range(1, 10)])
    placed = {}
    for k, a in src.items():
        bx, by, bw = beak(a)
        s = SCALE * ref_w / bw if k == "R" else SCALE
        img = Image.fromarray(a, "RGBA")
        img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
        placed[k] = (img, -bx * s, -by * s)  # top-left relative to the beak
    x0 = min(o[1] for o in placed.values())
    y0 = min(o[2] for o in placed.values())
    x1 = max(o[1] + o[0].width for o in placed.values())
    y1 = max(o[2] + o[0].height for o in placed.values())
    W, H = int(x1 - x0) + 8, int(y1 - y0) + 8
    canvases = {}
    for k, (img, ox, oy) in placed.items():
        c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        c.alpha_composite(img, (round(ox - x0) + 4, round(oy - y0) + 4))
        canvases[k] = c
    # the body = what every flap drawing covers; its box centre is the pivot
    common = np.logical_and.reduce([np.asarray(canvases[k])[..., 3] > 128 for k in CYCLE])
    ys, xs = np.where(common)
    centre = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)
    for n, k in enumerate(CYCLE, 1):
        canvases[k].save(OUT / f"flap-{n:02d}.png")
    canvases[GLIDE].save(OUT / "glide.png")
    # body length, beak tip to tail: the alpha extent across the body's band, wings level (drawing 2)
    cy = int(centre[1])
    band = np.asarray(canvases[CYCLE[1]])[cy - 25:cy + 35, :, 3] > 128
    bx = np.where(band.any(0))[0]
    centre = ((bx.min() + bx.max()) / 2, centre[1])  # midway between beak tip and tail
    meta = {"size": [W, H], "body_len": int(bx.max() - bx.min()), "centre": [round(float(centre[0]), 1), round(float(centre[1]), 1)],
            "body_box": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())],
            "count": len(CYCLE)}
    (OUT / "frames.json").write_text(json.dumps(meta, indent=1))
    print(meta)


if __name__ == "__main__":
    main()
