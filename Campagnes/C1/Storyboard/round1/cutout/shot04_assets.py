"""Shot 04's light: assets/{glow,rays,ring,spark}.png, drawn in code.   .venv/bin/python ABS/shot04_assets.py"""
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

OUT = Path(__file__).resolve().parent / "assets"
N = 800
yy, xx = np.mgrid[0:N, 0:N]
r = np.hypot(xx - N / 2, yy - N / 2) / (N / 2)
rng = np.random.default_rng(4)
grain = 0.82 + 0.18 * ndimage.gaussian_filter(rng.normal(0, 1, (N, N)), 1.2) / 0.25
grain = np.clip(grain, 0.5, 1.1)


def save(name, rgb, a):
    px = np.zeros((N, N, 4), np.uint8)
    px[..., :3] = rgb
    px[..., 3] = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(px, "RGBA").save(OUT / f"{name}.png")


save("glow", (255, 214, 110), np.clip(1 - r, 0, 1) ** 1.6 * 0.85 * grain)
save("glow-smooth", (255, 206, 96), np.clip(1 - r, 0, 1) ** 1.4)
save("ring", (255, 226, 140), np.exp(-((r - 0.9) / 0.035) ** 2) * grain + 0.28 * np.clip(r, 0, 1) ** 3 * (r < 0.9))
im = Image.new("L", (N, N), 0)
d = ImageDraw.Draw(im)
random.seed(4)
for k in range(18):  # crayon rays, long and short
    a = 2 * np.pi * k / 18 + random.uniform(-.05, .05)
    l, w = (0.98 if k % 2 else 0.72) * N / 2, random.uniform(.028, .05)
    p = lambda ang, rad: (N / 2 + rad * np.cos(ang), N / 2 + rad * np.sin(ang))  # noqa: E731
    d.polygon([p(a - w, l * .3), p(a, l), p(a + w, l * .3)], fill=255)
save("rays", (255, 222, 120), np.asarray(im) / 255 * grain * 0.9)
im = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
d.polygon([(100, 6), (118, 82), (194, 100), (118, 118), (100, 194), (82, 118), (6, 100), (82, 82)], fill=(255, 238, 170, 255), outline=(150, 96, 20, 255), width=7)
im.save(OUT / "spark.png")
