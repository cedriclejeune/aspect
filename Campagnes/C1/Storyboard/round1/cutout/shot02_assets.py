"""Cut shot 02's art: assets/sea-rock.png (art/sea-rock-1.png) and the three wave bands, joined end to end so they tile
(assets/wave-{wash,mid,big}.png, art/wave-bands-2.png).   .venv/bin/python ABS/shot02_assets.py"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[4] / "tools"))
from cutout_extract import key  # noqa: E402

JOIN = 160  # columns a band's end shares with its start


def keyed(name):
    rgb, al = key(np.asarray(Image.open(HERE / "art" / name).convert("RGB")))
    return np.dstack([rgb, (np.clip(al, 0, 1) * 255).astype(np.uint8)])


def crop(px):
    a = px[..., 3] > 128
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    return px[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]


rock = keyed("sea-rock-1.png")
lab, _ = ndimage.label(rock[..., 3] > 128)
big = lab == 1 + np.argmax(ndimage.sum(rock[..., 3] > 128, lab, range(1, lab.max() + 1)))
rock[..., 3] = rock[..., 3] * ndimage.binary_dilation(big, iterations=2)
rock = crop(rock)
Image.fromarray(rock, "RGBA").save(HERE / "assets/sea-rock.png")
print("sea-rock", rock.shape)

sheet = keyed("wave-bands-2.png")
# the sheet's green is dull and tints the soft edges and the water: no pixel greener than its blue or red; edges in 2 px
sheet[..., 1] = np.minimum(sheet[..., 1], np.maximum(sheet[..., 0], sheet[..., 2]))
hard = ndimage.binary_erosion(sheet[..., 3] > 200, iterations=2)
sheet[..., 3] = (ndimage.gaussian_filter(hard.astype(float), 0.8) * 255).astype(np.uint8)

# the crashes: shot 00's splashes without the sand line under them, edges despilled
for n in (1, 2):
    px = np.asarray(Image.open(HERE / f"assets/sea-splash{n}.png").convert("RGBA")).copy()
    px[..., 1] = np.minimum(px[..., 1], np.maximum(px[..., 0], px[..., 2]))
    Image.fromarray(px[:int(px.shape[0] * 0.80)], "RGBA").save(HERE / f"assets/sea-crash{n}.png")
for name, y0, y1 in (("wash", 130, 338), ("mid", 530, 945), ("big", 1090, 1445)):
    b = crop(sheet[y0:y1])[:, 14:-14].astype(float)
    if name != "wash":  # flat bottom, its worn edge off
        b = b[:-30]
    else:               # the tan sand line off
        b = b[:-22]
    n = b.shape[1]
    t = np.linspace(0, 1, JOIN)[None, :, None]
    # premultiplied crossfade of the end into the start
    p = b.copy()
    p[..., :3] *= p[..., 3:] / 255
    joint = p[:, n - JOIN:] * (1 - t) + p[:, :JOIN] * t
    p = np.concatenate([joint, p[:, JOIN:n - JOIN]], 1)
    p[..., :3] = np.where(p[..., 3:] > 0, p[..., :3] / np.maximum(p[..., 3:], 1) * 255, 0)
    tiles = globals().setdefault("tiles", {})
    tiles[name] = np.clip(p, 0, 255).astype(np.uint8)

# the wash stands on open water: the mid band's body (its rows without crests) continued under the foam
w = min(t.shape[1] for t in tiles.values())
body = tiles["mid"][-170:-20, :w]
under = np.concatenate([body, body[::-1], body], 0)
wash = tiles["wash"][:, :w].astype(float)
pad, LAP = 330, 42
xs_ = np.arange(w) * 2 * np.pi / w  # whole waves across the tile: the foam's lower edge uneven, and still tiling
edge = wash.shape[0] - 16 + 7 * np.sin(5 * xs_) + 5 * np.sin(13 * xs_ + 1) + 4 * np.sin(31 * xs_ + 2)
wash[..., 3] *= np.clip(edge[None] - np.arange(wash.shape[0])[:, None], 0, 1)
full = np.zeros((wash.shape[0] + pad, w, 4))
full[wash.shape[0] - LAP:] = under[:pad + LAP]
full[wash.shape[0] - LAP:, :, 3] = 255
# water starts under the foam (inside the drawing), the foam's own lower edge showing over it
a = full[:wash.shape[0]]
al = wash[..., 3:] / 255
full[:wash.shape[0]] = np.where(a[..., 3:] > 0, np.dstack([wash[..., :3] * al + a[..., :3] * (1 - al), np.full(al.shape, 255.)]), wash)
tiles["wash"] = full.astype(np.uint8)
for name, t in tiles.items():
    Image.fromarray(t, "RGBA").save(HERE / f"assets/wave-{name}.png")
    print(name, t.shape)

# the cut: blood (prompts/blood.txt), the two raw ends of the goblin, the sweep of the blade
from PIL import ImageDraw, ImageFilter  # noqa: E402

bl = keyed("blood.png")
lab, _ = ndimage.label(ndimage.binary_closing(bl[..., 3] > 128, iterations=10))
boxes = {i + 1: (sl[1].start, sl[0].start) for i, sl in enumerate(ndimage.find_objects(lab)) if (lab[sl] == i + 1).sum() > 250}


def blood(name, area):
    """The components whose top-left corner lies in AREA (x0, y0, x1, y1), as one piece."""
    ids = [i for i, (x, y) in boxes.items() if area[0] <= x < area[2] and area[1] <= y < area[3]]
    px = bl.copy()
    px[..., 3] = px[..., 3] * ndimage.binary_dilation(np.isin(lab, ids), iterations=2)
    out = crop(px)
    Image.fromarray(out, "RGBA").save(HERE / f"assets/blood-{name}.png")
    print("blood", name, out.shape)


blood("spray1", (150, 60, 880, 660))
blood("spray2", (885, 60, 1630, 660))
blood("spray3", (1631, 160, 2500, 660))
blood("drop1", (300, 740, 480, 800)), blood("drop2", (500, 780, 700, 850)), blood("drop3", (1400, 850, 1600, 950))
blood("puddle1", (150, 1150, 600, 1250)), blood("puddle2", (1060, 1150, 1500, 1250))

end = Image.new("RGBA", (800, 320))
d = ImageDraw.Draw(end)
d.ellipse((10, 10, 790, 310), fill=(140, 16, 28, 255), outline=(28, 16, 18, 255), width=20)
d.ellipse((110, 70, 690, 250), fill=(176, 34, 44, 255))
d.ellipse((350, 110, 450, 200), fill=(240, 228, 205, 255), outline=(60, 20, 20, 255), width=10)
end.save(HERE / "assets/cut-end.png")

S2 = 1200  # the sweep: a crescent of a circle round the blade's pivot (image centre), thick where the blade ends
yy, xx = np.mgrid[0:S2, 0:S2]
dx, dy = xx - S2 / 2, S2 / 2 - yy
rad, ang = np.hypot(dx, dy) / (S2 / 2), np.degrees(np.arctan2(dy, dx))
A0, A1 = -35, 150   # degrees: blade's end and start
u = np.clip((A1 - ang) / (A1 - A0), 0, 1)
inside = (ang > A0) & (ang < A1) & (rad < 0.985) & (rad > 0.985 - 0.16 * u ** 1.3)
a = ndimage.gaussian_filter(inside.astype(float), 1.5) * (0.25 + 0.75 * u)
Image.fromarray(np.dstack([np.full((S2, S2, 3), 248, np.uint8), (a * 255).astype(np.uint8)]), "RGBA").save(HERE / "assets/slash-arc.png")

# Zug's bow without its string (drawn apart when he draws), and an arrow
bow = np.asarray(Image.open(HERE.parents[4] / "rules/art/characters/cutout/zug-side/pieces/bow.png").convert("RGBA")).copy()
h, w = bow.shape[:2]
rows = np.where((bow[..., 3] > 100).any(1))[0]
y0, y1 = rows[0], rows[-1]
left = lambda y: np.where(bow[y, :, 3] > 100)[0][0]  # noqa: E731  the string is the leftmost ink
xa, xb = left(y0 + 120), left(y1 - 120)
string_x = lambda y: xa + (xb - xa) * (y - y0 - 120) / (y1 - y0 - 240)  # noqa: E731
for y in range(y0 + 40, y1 - 10):
    xs = np.where(bow[y, :, 3] > 20)[0]
    runs = np.split(xs, np.where(np.diff(xs) > 3)[0] + 1)
    if len(runs) > 1:  # string and wood apart on this row
        bow[y, runs[0], 3] = 0
    elif abs(xs[0] - string_x(y)) < 14:
        bow[y, :int(string_x(y)) + 10, 3] = 0
Image.fromarray(bow, "RGBA").save(HERE / "assets/zug-bow.png")
print("bow string", (string_x(y0), y0), (string_x(y1), y1))
arrow = Image.new("RGBA", (1000, 90))
d = ImageDraw.Draw(arrow)
d.line((20, 45, 940, 45), fill=(30, 20, 14, 255), width=20)
d.line((20, 45, 940, 45), fill=(150, 108, 62, 255), width=9)
d.polygon(((925, 15), (996, 45), (925, 75)), fill=(110, 116, 122, 255), outline=(26, 26, 28, 255))
for s in (-1, 1):
    d.polygon(((10, 45), (40, 45 + 38 * s), (170, 45 + 38 * s), (200, 45)), fill=(226, 222, 208, 255), outline=(30, 24, 20, 255))
d.line((10, 45, 210, 45), fill=(30, 20, 14, 255), width=12)
arrow.save(HERE / "assets/zug-arrow.png")
