"""Cut shot 05's art into assets/: kback-{head,torso,arm} (art/kramus-back-{2,1}.png), archer-{draw,loosed,kneel}
(art/goblin-archers-1.png), whip.png (the beach smeared by the whip pan), gash.png.   .venv/bin/python ABS/shot05_assets.py"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[4] / "tools"))
from cutout_extract import key  # noqa: E402

OUT = HERE / "assets"


def keyed(n):
    rgb, al = key(np.asarray(Image.open(HERE / "art" / n).convert("RGB")))
    px = np.dstack([rgb, (np.clip(al, 0, 1) * 255).astype(np.uint8)])
    lab, _ = ndimage.label(ndimage.binary_closing(px[..., 3] > 128, iterations=3))
    return px, lab


def comp(px, lab, pt):
    m = lab == lab[pt[1], pt[0]]
    o = px.copy()
    o[..., 3] = o[..., 3] * ndimage.binary_dilation(m, iterations=2)
    ys, xs = np.where(o[..., 3] > 30)
    return o[ys.min():ys.max() + 1, xs.min():xs.max() + 1], (xs.min(), ys.min())


def save(n, a):
    Image.fromarray(a, "RGBA").save(OUT / f"{n}.png")
    print(n, a.shape[1::-1])


S = 2688 / 900
p2, l2 = keyed("kramus-back-2.png")
save("kback-head", comp(p2, l2, (int(147 * S), int(250 * S)))[0])
p1, l1 = keyed("kramus-back-1.png")
arm, _ = comp(p1, l1, (int(740 * S), int(260 * S)))
save("kback-arm", arm)
a2, _ = comp(p1, l1, (int(760 * S), int(400 * S)))   # the straight arm, turned round: its fist at the right end
a2 = a2[:, ::-1].copy()
cut = int(a2.shape[1] * 0.80)
fist, slv = a2.copy(), a2.copy()
fist[:, :cut, 3] = 0
slv[:, int(a2.shape[1] * 0.86):, 3] = 0
save("kback-hand2", fist)
save("kback-sleeve2", slv)


def skin(px, name):
    """The hand alone: the skin-coloured part and its outline."""
    c = px[..., :3].astype(int)
    m = (c[..., 0] > 150) & (c[..., 0] - c[..., 2] > 40) & (px[..., 3] > 100)
    lb, _ = ndimage.label(ndimage.binary_closing(m, iterations=6))
    m = lb == 1 + np.argmax(ndimage.sum(m, lb, range(1, lb.max() + 1)))
    m = ndimage.binary_fill_holes(m)
    o = px.copy()
    blue = (c[..., 2] > c[..., 0] + 8)
    o[..., 3] = o[..., 3] * (ndimage.binary_dilation(m, iterations=9) & ~blue)
    ys, xs = np.where(o[..., 3] > 40)
    save(name, o[ys.min():ys.max() + 1, xs.min():xs.max() + 1])


skin(arm, "kback-fist-r")   # back of the hand, knuckles up
skin(a2, "kback-fist-l")    # curled fingers, knuckles to the right
# sleeve segments: crayon navy cut from the big arm, capsule with the rough black outline
tex = arm[330:560, 150:330, :3]
tex = np.concatenate([tex, tex[:, ::-1]], 1)
tex = np.concatenate([tex, tex[::-1]], 0)
for n, (sw, sh, ra, rb, cuff) in {"kback-upper": (760, 330, 160, 130, False), "kback-fore": (760, 300, 140, 100, True)}.items():
    y_, x_ = np.mgrid[0:sh, 0:sw]
    q = np.clip((x_ - ra) / (sw - ra - rb), 0, 1)
    rr = ra + (rb - ra) * q
    cx_ = ra + (sw - ra - rb) * q
    wob = ndimage.gaussian_filter(np.random.default_rng(2).normal(0, 1, (sh, sw)), 14) * 60
    dist = np.hypot(x_ - cx_, y_ - sh / 2) - rr + 8 + wob * 0.12
    if cuff:
        dist = np.where(x_ > sw - rb, np.maximum(np.abs(y_ - sh / 2) - rb + 8 + wob * .12, x_ - (sw - 14)), dist)
    t_ = np.tile(tex, (sh // tex.shape[0] + 1, sw // tex.shape[1] + 1, 1))[:sh, :sw].astype(float)
    ink = np.clip((dist + 9) / 3, 0, 1)
    if cuff:
        ink = np.maximum(ink, np.clip(1 - (np.abs(x_ - (sw - 130) - wob * .2) - 3) / 2, 0, 1) * (dist < 0))
    col = t_ * (1 - ink[..., None]) + np.array([12, 12, 18]) * ink[..., None]
    al_ = np.clip(-dist / 2 + .5, 0, 1) * 255
    save(n, np.dstack([col, al_]).astype(np.uint8))
tor, (tx, ty) = comp(p1, l1, (int(430 * S), int(300 * S)))
skull = np.zeros(tor.shape[:2], bool)   # its own skull above the roll goes: the head is a piece
h, w = skull.shape
yy, xx = np.mgrid[0:h, 0:w]
X, Y = (xx + tx) / S, (yy + ty) / S
skull |= (Y < 92) & (X > 355) & (X < 488)
skull |= (X > 536) & (Y > 205)          # the right sleeve: the arm is a piece
tor[..., 3][skull] = 0
save("kback-torso", tor)
pa, la = keyed("goblin-archers-1.png")
pa[..., :3] = np.clip(pa[..., :3].astype(float) * (1.16, 1.22, 1.02), 0, 255).astype(np.uint8)  # toward the pack's brighter green
for n, pt in (("draw", (120, 780 - 530)), ("loosed", (345, 790 - 530)), ("kneel", (560, 800 - 530))):
    save(f"archer-{n}", comp(pa, la, (int(pt[0] * S), int(pt[1] * S)))[0])
g = Image.open(HERE / "render/frames-shot-02/shot-02-0430.png").convert("RGB")   # a stretch of cliff and shingle
a = np.asarray(g).astype(float)[:, 600:1000]
a = np.concatenate([a, a[:, ::-1]], 1)
a = ndimage.uniform_filter1d(a, 500, axis=1, mode="wrap")
rng = np.random.default_rng(3)
streak = ndimage.gaussian_filter(rng.normal(0, 1, (a.shape[0], 1)), (1.5, 0)) * 26
Image.fromarray(np.clip(a + streak[..., None], 0, 255).astype(np.uint8)).resize((1920, 1080)).save(OUT / "whip.png")

# the stitch: the archers' cliff starts with an edge of its own, their shingle fades into the first set's
cl = np.asarray(Image.open(OUT / "bg01-loop-cliff.png").convert("RGBA")).copy()
hh, ww = cl.shape[:2]
rg_ = np.random.default_rng(9)
edge = 150 + ndimage.gaussian_filter1d(rg_.normal(0, 1, hh), 90) * 500 + ndimage.gaussian_filter1d(rg_.normal(0, 1, hh), 16) * 22 - np.arange(hh) * 0.05
xs_ = np.arange(ww)[None]
d_ = xs_ - edge[:, None]
ink = np.clip(1 - np.abs(d_ - 5) / 6, 0, 1) * 0.95
cl[..., :3] = (cl[..., :3] * (1 - ink[..., None]) + 14 * ink[..., None]).astype(np.uint8)
shade = np.clip(1 - d_ / 170, 0, 1) * 0.28 * (d_ > 0)
cl[..., :3] = (cl[..., :3] * (1 - shade[..., None] * np.array([1.0, .9, .6]))).astype(np.uint8)
cl[..., 3] = cl[..., 3] * np.clip(d_, 0, 1)
save("bg05-cliff-edge", cl)
gr = np.asarray(Image.open(OUT / "bg01-loop-ground.png").convert("RGBA")).copy()
hh, ww = gr.shape[:2]
xs_ = np.arange(ww)[None].repeat(hh, 0)
n_ = ndimage.gaussian_filter(rg_.normal(0, 1, (hh, ww)), 12) * 12 * 70      # ragged, stone by stone
fade = np.clip((xs_ + n_ - 330) / 90, 0, 1)
fade[:674] = np.clip((xs_[:674] - 520) / 2, 0, 1)                            # the rock row starts at once, under the cliff
gr[..., 3] = gr[..., 3] * fade
save("bg05-ground-edge", gr)
