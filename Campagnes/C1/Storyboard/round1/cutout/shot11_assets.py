"""Cut the art of shots 11-18 into assets/: boat, bell (+ bell-runes, its glow), potion-{full,open,empty}, cork, necro-* (flames, skulls, wisps, hand, soul),
purple glow/rays/ring/spark, shore.   .venv/bin/python ABS/shot11_assets.py"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[4] / "tools"))
from cutout_extract import key  # noqa: E402

OUT = HERE / "assets"


def keyed(n):
    rgb, al = key(np.asarray(Image.open(HERE / "art" / f"{n}.png").convert("RGB")))
    return np.dstack([rgb, (np.clip(al, 0, 1) * 255).astype(np.uint8)])


def crop(px):
    ys, xs = np.where(px[..., 3] > 30)
    return px[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def parts(px, n, close=12):
    lab, k = ndimage.label(ndimage.binary_dilation(px[..., 3] > 100, iterations=close))
    sz = ndimage.sum(px[..., 3] > 100, lab, range(1, k + 1))
    keep = [1 + i for i in np.argsort(sz)[::-1][:n]]
    out = []
    for i in keep:
        o = px.copy()
        o[..., 3] = o[..., 3] * (lab == i)
        ys, xs = np.where(lab == i)
        out.append(((ys.mean(), xs.mean()), crop(o)))
    return out


def save(n, a, w=None):
    im = Image.fromarray(a, "RGBA")
    if w and im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(OUT / f"{n}.png")
    print(n, im.size)


save("boat", parts(keyed("boat"), 1, 6)[0][1])
b = parts(keyed("bell"), 1, 4)[0][1]
save("bell", b)
c = b[..., :3].astype(int)
m = (c[..., 2] > 130) & (c[..., 2] - c[..., 1] > 70) & (b[..., 3] > 128)
g = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(16))
al = np.clip(np.asarray(g).astype(float) * 2.2, 0, 255)
al = np.maximum(al, m * 255.0)
gl = np.zeros_like(b)
gl[..., :3] = (190, 80, 255)
gl[m] = (235, 190, 255, 0)
gl[..., 3] = al.astype(np.uint8)
save("bell-runes", gl)
ps = sorted(parts(keyed("potion"), 4, 4), key=lambda p: p[0][1])
for (_, a), n in zip(ps, ("potion-full", "potion-open", "potion-empty", "cork")):
    save(n, a)
ns = parts(keyed("necro"), 8, 8)
rows = sorted(ns, key=lambda p: p[0][0])
top, bot = sorted(rows[:4], key=lambda p: p[0][1]), sorted(rows[4:], key=lambda p: p[0][1])
for (_, a), n in zip(top + bot, ("flame1", "flame2", "wolf", "skull", "wisp1", "wisp2", "hand", "soul")):
    save(f"necro-{n}", a)
for n in ("glow-smooth", "rays", "ring", "spark"):     # the golden light's sprites, in violet
    a = np.asarray(Image.open(OUT / f"{n}.png").convert("RGBA")).copy()
    l = a[..., :3].mean(-1, keepdims=True) / 255
    a[..., :3] = np.clip(np.array([150, 50, 240]) * (0.35 + 0.8 * l) + np.array([90, 110, 60]) * l ** 3, 0, 255).astype(np.uint8)
    Image.fromarray(a, "RGBA").save(OUT / f"{n}-violet.png")
if (HERE / "art/shore.png").exists():
    save("shore", keyed("shore"))

# ------------------------------------------------------------------ the boat's shore: a calm grey sky and sea, the water in front of the hull, rune letters, the thought bubble
from PIL import ImageDraw, ImageFont  # noqa: E402,F401

if (OUT / "shore.png").exists():
    sk = np.asarray(Image.open(OUT / "bg-sky.png").convert("RGB")).astype(float)
    l = sk.mean(-1, keepdims=True)
    cool = l * np.array([0.96, 1.0, 1.05])
    h = int(sk.shape[0] * 0.45)
    sk[:h] = (0.15 * sk + 0.85 * cool)[:h]
    Image.fromarray(np.clip(sk, 0, 255).astype(np.uint8)).save(OUT / "shore-sky.png")
w = Image.open(OUT / "wave-mid.png").convert("RGBA")          # water wedge: level top, its right end running up the shingle
W, H = 2496, 900
tile = Image.new("RGBA", (W, H))
body = w.crop((0, 200, 2496, 358))
for y in range(340, H, 150):
    tile.paste(body if (y // 150) % 2 else body.transpose(Image.FLIP_LEFT_RIGHT), (0, y))
for y in range(200, 345, 100):
    tile.paste(body, (0, y))
tile.paste(w, (0, 0), w)
a = np.asarray(tile).copy()
yy, xx = np.mgrid[0:H, 0:W]
edge = 1500 + (yy - 60) * 0.95 + 34 * np.sin(yy / 95.0) + 12 * np.sin(yy / 41.0 + 1)
out = xx > edge
foam = (np.abs(xx - edge + 34) < 34 + 14 * np.sin(yy / 53.0)) & (yy > 70)
line = (np.abs(xx - edge) < 5) & (yy > 70)
a[foam] = (240, 236, 222, 255)
a[line] = (60, 64, 62, 255)
a[out & ~line] = 0
Image.fromarray(a, "RGBA").save(OUT / "shore-sea.png")
R = {"a": [(0, 0, 0, 10), (0, 10, 5, 7), (0, 6, 5, 3)], "b": [(0, 0, 0, 10), (0, 10, 5, 7.5), (5, 7.5, 0, 5), (0, 5, 5, 2.5), (5, 2.5, 0, 0)],
     "c": [(2.5, 0, 2.5, 10), (2.5, 10, 0, 7), (2.5, 10, 5, 7)], "d": [(0, 0, 0, 10), (5, 0, 5, 10), (0, 7, 5, 4)],
     "e": [(0, 0, 0, 10), (0, 10, 5, 7), (5, 7, 0, 5), (0, 5, 5, 0)], "f": [(2.5, 0, 2.5, 10), (2.5, 5, 0, 9), (2.5, 5, 5, 9)]}
for n, seg in R.items():
    im = Image.new("L", (220, 320))
    d = ImageDraw.Draw(im)
    for x0, y0, x1, y1 in seg:
        d.line([(50 + x0 * 24, 280 - y0 * 24), (50 + x1 * 24, 280 - y1 * 24)], fill=255, width=20)
    g = np.asarray(im.filter(ImageFilter.GaussianBlur(16))).astype(float) * 1.5
    core = np.asarray(im.filter(ImageFilter.GaussianBlur(1)))
    o = np.zeros((320, 220, 4), np.uint8)
    o[..., :3] = (170, 60, 250)
    o[core > 90, :3] = (236, 196, 255)
    o[..., 3] = np.clip(np.maximum(g, core), 0, 255)
    Image.fromarray(o, "RGBA").save(OUT / f"rune-{n}.png")
B = Image.new("RGBA", (1400, 1050))
d = ImageDraw.Draw(B)
rng = np.random.default_rng(3)
lobes = [(700 + 430 * np.cos(t), 470 + 250 * np.sin(t), 190 + 25 * rng.random()) for t in np.linspace(0, 2 * np.pi, 11)[:-1]]
for grow, col in ((14, (30, 32, 30, 255)), (0, (250, 247, 238, 255))):
    for x, y, r in lobes:
        d.ellipse((x - r - grow, y - r - grow, x + r + grow, y + r + grow), fill=col)
    d.ellipse((300, 250, 1100, 690), fill=(250, 247, 238, 255))
    for x, y, r in ((420, 915, 50), (340, 1000, 30)):
        d.ellipse((x - r - grow, y - r - grow, x + r + grow, y + r + grow), fill=col)
bt = Image.open(OUT / "boat.png")
bt = bt.resize((760, round(760 * bt.height / bt.width)), Image.LANCZOS)
B.paste(bt, (320, 200), bt)
B.save(OUT / "bubble-boat.png")
